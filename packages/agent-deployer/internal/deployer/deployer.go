// Package deployer is the runtime-neutral core of every agent deployer: it draws the agent's secrets, has the runtime
// run the agent, and declares it in the agent registry once it answers. Only starting and stopping differ by runtime.
package deployer

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"sync"
	"time"
)

type Config struct {
	Guarantees Guarantees
	// The platform's LLM, which accepts only the keys declared in the LLM key registry.
	LLMBaseURL string
	// Bounds a whole start: pulling the image, starting the agent and declaring it.
	DeployTimeout time.Duration
}

type Deployer struct {
	runtime Runtime
	catalog Catalog
	secrets *Secrets
	config  Config

	mu sync.Mutex
	// One lock per agent: a deletion waits for a start of the same agent to end.
	locks map[string]*sync.Mutex
	// Only the agents being started or that failed: a running agent's state is read from the runtime.
	pending map[string]Status
}

func New(runtime Runtime, catalog Catalog, secrets *Secrets, config Config) *Deployer {
	return &Deployer{runtime: runtime, catalog: catalog, secrets: secrets, config: config, locks: map[string]*sync.Mutex{}, pending: map[string]Status{}}
}

func (d *Deployer) Guarantees() Guarantees { return d.config.Guarantees }

// Deploy answers at once; the agent's state then moves from starting to ready or failed.
func (d *Deployer) Deploy(ctx context.Context, deployment Deployment) (Status, error) {
	if err := deployment.validate(); err != nil {
		return Status{}, err
	}
	if missing := d.config.Guarantees.missing(deployment.RequiredGuarantees); len(missing) > 0 {
		return Status{}, fmt.Errorf("%w: %v", ErrGuarantee, missing)
	}
	if err := d.checkOurs(ctx, deployment.Name); err != nil {
		return Status{}, err
	}
	served, _, err := d.runtime.Instance(ctx, deployment.Name)
	if err != nil {
		return Status{}, err
	}
	status := Status{Name: deployment.Name, State: Starting, ServedRevision: served.Revision}
	d.setPending(status)
	go d.run(deployment)
	return status, nil
}

// run keeps a container that already serves the revision: only its declaration is renewed (groups, tools).
func (d *Deployer) run(deployment Deployment) {
	ctx, cancel := context.WithTimeout(context.Background(), d.config.DeployTimeout)
	defer cancel()
	unlock := d.lock(deployment.Name)
	defer unlock()
	if err := d.runLocked(ctx, deployment); err != nil {
		slog.Warn("the agent is not running", "agent", deployment.Name, "error", err)
		d.setPending(Status{Name: deployment.Name, State: Failed, Reason: err.Error()})
		return
	}
	d.clearPending(deployment.Name)
}

func (d *Deployer) runLocked(ctx context.Context, deployment Deployment) error {
	served, found, err := d.runtime.Instance(ctx, deployment.Name)
	if err != nil {
		return err
	}
	var granted Grant
	if !found || served.Revision != deployment.Revision {
		if granted, err = d.start(ctx, deployment); err != nil {
			return errors.Join(err, d.withdrawDeclaration(ctx, deployment.Name))
		}
	}
	if err := d.catalog.Declare(ctx, d.listingOf(deployment)); err != nil {
		return errors.Join(err, d.removeAll(ctx, deployment.Name))
	}
	if granted.KeyID != "" {
		return d.secrets.RevokeKeysExcept(ctx, deployment.Name, granted.KeyID)
	}
	return nil
}

// A start that fails leaves neither the container nor its secrets: a retry draws new ones.
func (d *Deployer) start(ctx context.Context, deployment Deployment) (Grant, error) {
	granted, err := d.secrets.Grant(ctx, deployment.Name, deployment.LLM.Models)
	if err != nil {
		return Grant{}, err
	}
	if err := d.runtime.Start(ctx, d.workloadOf(deployment, granted)); err != nil {
		return Grant{}, errors.Join(err, d.secrets.Withdraw(ctx, deployment.Name, granted))
	}
	return granted, nil
}

// The produced-agent image serves AG-UI behind this token, which the chat reads in the vault.
const tokenVariable = "AGUI_TOKEN"

func (d *Deployer) workloadOf(deployment Deployment, granted Grant) Workload {
	provider := providerVariables[deployment.LLM.Provider]
	return Workload{
		Name:      deployment.Name,
		Revision:  deployment.Revision,
		Image:     deployment.Image,
		Workspace: deployment.Package.Reference,
		Port:      deployment.Entry.Port,
		Path:      deployment.Entry.Path,
		Env: map[string]string{
			"AGENT_NAME":        deployment.Name,
			"DEFINITION_DIGEST": deployment.Package.Digest,
			provider.baseURL:    d.config.LLMBaseURL,
			provider.key:        granted.LLMKey,
			tokenVariable:       granted.Token,
		},
	}
}

func (d *Deployer) listingOf(deployment Deployment) Listing {
	return Listing{
		Name:   deployment.Name,
		Groups: deployment.Groups,
		Tools:  deployment.Tools,
		Endpoint: Endpoint{
			Host: d.runtime.Host(deployment.Name), Port: deployment.Entry.Port, Path: deployment.Entry.Path, Protocol: "AGUI",
		},
	}
}

// Status is nil for an agent this deployer neither runs nor starts.
func (d *Deployer) Status(ctx context.Context, name string) (*Status, error) {
	served, found, err := d.runtime.Instance(ctx, name)
	if err != nil {
		return nil, err
	}
	if pending, ok := d.pendingOf(name); ok {
		pending.ServedRevision = served.Revision
		return &pending, nil
	}
	if !found {
		return nil, nil
	}
	status := readyStatus(name, served)
	return &status, nil
}

func (d *Deployer) List(ctx context.Context) ([]Status, error) {
	running, err := d.runtime.Running(ctx)
	if err != nil {
		return nil, err
	}
	d.mu.Lock()
	defer d.mu.Unlock()
	statuses := make([]Status, 0, len(running)+len(d.pending))
	for name, pending := range d.pending {
		pending.ServedRevision = running[name].Revision
		statuses = append(statuses, pending)
	}
	for name, instance := range running {
		if _, ok := d.pending[name]; !ok {
			statuses = append(statuses, readyStatus(name, instance))
		}
	}
	return statuses, nil
}

func readyStatus(name string, instance Instance) Status {
	return Status{Name: name, State: Ready, ServedRevision: instance.Revision, Endpoint: instance.Endpoint}
}

// Remove stops the agent, withdraws it from the chat and erases its secrets; nothing to do when it is not there.
func (d *Deployer) Remove(ctx context.Context, name string) error {
	if !namePattern.MatchString(name) {
		return fmt.Errorf("%w: agent name %q", ErrInvalid, name)
	}
	if err := d.checkOurs(ctx, name); err != nil {
		return err
	}
	unlock := d.lock(name)
	defer unlock()
	if err := d.removeAll(ctx, name); err != nil {
		return err
	}
	d.clearPending(name)
	return nil
}

func (d *Deployer) removeAll(ctx context.Context, name string) error {
	if err := d.runtime.Remove(ctx, name); err != nil {
		return err
	}
	return errors.Join(d.withdrawDeclaration(ctx, name), d.secrets.Erase(ctx, name))
}

func (d *Deployer) withdrawDeclaration(ctx context.Context, name string) error {
	owner, err := d.catalog.OwnerOf(ctx, name)
	if err != nil || owner != Factory {
		return err
	}
	return d.catalog.Withdraw(ctx, name)
}

func (d *Deployer) checkOurs(ctx context.Context, name string) error {
	owner, err := d.catalog.OwnerOf(ctx, name)
	if err != nil {
		return err
	}
	if owner == Other {
		return ErrNotOurs
	}
	return nil
}

func (d *Deployer) lock(name string) func() {
	d.mu.Lock()
	lock, ok := d.locks[name]
	if !ok {
		lock = &sync.Mutex{}
		d.locks[name] = lock
	}
	d.mu.Unlock()
	lock.Lock()
	return lock.Unlock
}

func (d *Deployer) setPending(status Status) {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.pending[status.Name] = status
}

func (d *Deployer) clearPending(name string) {
	d.mu.Lock()
	defer d.mu.Unlock()
	delete(d.pending, name)
}

func (d *Deployer) pendingOf(name string) (Status, bool) {
	d.mu.Lock()
	defer d.mu.Unlock()
	status, ok := d.pending[name]
	return status, ok
}
