package deployer

import (
	"context"
	"errors"
	"slices"
	"sync"
	"testing"
	"time"
)

type fakeRuntime struct {
	mu        sync.Mutex
	running   map[string]Instance
	started   []Workload
	failStart error
}

func (f *fakeRuntime) Host(agent string) string { return "agent-" + agent }

func (f *fakeRuntime) Start(_ context.Context, w Workload) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.started = append(f.started, w)
	delete(f.running, w.Name)
	if f.failStart != nil {
		return f.failStart
	}
	f.running[w.Name] = Instance{Revision: w.Revision, Endpoint: "http://agent-" + w.Name + ":8084/ag-ui"}
	return nil
}

func (f *fakeRuntime) Remove(_ context.Context, agent string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	delete(f.running, agent)
	return nil
}

func (f *fakeRuntime) Instance(_ context.Context, agent string) (Instance, bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	instance, found := f.running[agent]
	return instance, found, nil
}

func (f *fakeRuntime) Running(context.Context) (map[string]Instance, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.running, nil
}

type fakeCatalog struct {
	mu       sync.Mutex
	owners   map[string]Owner
	declared []Listing
}

func (f *fakeCatalog) OwnerOf(_ context.Context, name string) (Owner, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.owners[name], nil
}

func (f *fakeCatalog) Declare(_ context.Context, agent Listing) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.declared = append(f.declared, agent)
	f.owners[agent.Name] = Factory
	return nil
}

func (f *fakeCatalog) Withdraw(_ context.Context, name string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	delete(f.owners, name)
	return nil
}

type fakeVault struct {
	mu     sync.Mutex
	tokens map[string]string
}

func (f *fakeVault) WriteAgentToken(_ context.Context, agent, token string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.tokens[agent] = token
	return nil
}

func (f *fakeVault) DeleteAgentToken(_ context.Context, agent string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	delete(f.tokens, agent)
	return nil
}

type fakeKeys struct {
	mu   sync.Mutex
	next int
	keys map[string]string // id -> agent
}

func (f *fakeKeys) Declare(_ context.Context, agent, _ string, _ []string) (string, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.next++
	id := string(rune('a' + f.next))
	f.keys[id] = agent
	return id, nil
}

func (f *fakeKeys) IDsOf(_ context.Context, agent string) ([]string, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	var ids []string
	for id, owner := range f.keys {
		if owner == agent {
			ids = append(ids, id)
		}
	}
	return ids, nil
}

func (f *fakeKeys) Revoke(_ context.Context, id string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	delete(f.keys, id)
	return nil
}

type fixture struct {
	deployer *Deployer
	runtime  *fakeRuntime
	catalog  *fakeCatalog
	vault    *fakeVault
	keys     *fakeKeys
}

func newFixture() fixture {
	f := fixture{
		runtime: &fakeRuntime{running: map[string]Instance{}},
		catalog: &fakeCatalog{owners: map[string]Owner{}},
		vault:   &fakeVault{tokens: map[string]string{}},
		keys:    &fakeKeys{keys: map[string]string{}},
	}
	f.deployer = New(f.runtime, f.catalog, NewSecrets(f.vault, f.keys), Config{LLMBaseURL: "http://llm:8080", DeployTimeout: time.Minute})
	return f
}

func supportRh(revision string) Deployment {
	return Deployment{
		Name: "support-rh", Revision: revision, Image: "produced-agent:dev",
		Package: Package{Reference: "support-rh", Digest: "sha256:1"},
		Entry:   Entry{Protocol: "ag-ui", Port: 8084, Path: "/ag-ui"},
		Groups:  []string{"human-resources"},
		LLM:     LLM{Provider: "anthropic", Models: []string{"claude-haiku-5-5"}},
		Tools:   []string{"rh-documents"},
	}
}

func (f fixture) deployAndWait(t *testing.T, deployment Deployment) Status {
	t.Helper()
	if _, err := f.deployer.Deploy(context.Background(), deployment); err != nil {
		t.Fatalf("Deploy: %v", err)
	}
	for range 200 {
		status, err := f.deployer.Status(context.Background(), deployment.Name)
		if err != nil {
			t.Fatalf("Status: %v", err)
		}
		if status != nil && status.State != Starting {
			return *status
		}
		time.Sleep(5 * time.Millisecond)
	}
	t.Fatalf("the agent is still starting")
	return Status{}
}

func TestRunsTheAgentWithItsSecretsThenOffersItInTheChat(t *testing.T) {
	f := newFixture()

	status := f.deployAndWait(t, supportRh("r1"))

	if status.State != Ready || status.ServedRevision != "r1" {
		t.Fatalf("status = %+v, want ready at r1", status)
	}
	env := f.runtime.started[0].Env
	if env["AGUI_TOKEN"] != f.vault.tokens["support-rh"] || env["ANTHROPIC_API_KEY"] == "" || env["ANTHROPIC_BASE_URL"] != "http://llm:8080" {
		t.Errorf("env = %v: the agent must get the vault's token, its own key and the LLM's address", env)
	}
	declared := f.catalog.declared[0]
	if declared.Endpoint.Host != "agent-support-rh" || !slices.Equal(declared.Groups, []string{"human-resources"}) {
		t.Errorf("declared = %+v", declared)
	}
}

func TestKeepsTheRunningAgentWhenTheRevisionIsUnchanged(t *testing.T) {
	f := newFixture()
	f.deployAndWait(t, supportRh("r1"))
	token := f.vault.tokens["support-rh"]

	f.deployAndWait(t, supportRh("r1"))

	if len(f.runtime.started) != 1 || f.vault.tokens["support-rh"] != token {
		t.Errorf("started %d times, token changed: %v; want one start and the same token", len(f.runtime.started), f.vault.tokens["support-rh"] != token)
	}
	if len(f.catalog.declared) != 2 {
		t.Errorf("declared %d times, want the declaration renewed", len(f.catalog.declared))
	}
}

func TestANewRevisionRevokesThePreviousKeyOnceTheAgentAnswers(t *testing.T) {
	f := newFixture()
	f.deployAndWait(t, supportRh("r1"))

	f.deployAndWait(t, supportRh("r2"))

	if ids, _ := f.keys.IDsOf(context.Background(), "support-rh"); len(ids) != 1 {
		t.Errorf("keys of the agent = %v, want only the new one", ids)
	}
}

func TestAnAgentThatDoesNotStartLeavesNothingBehind(t *testing.T) {
	f := newFixture()
	f.runtime.failStart = errors.New("the agent's container stopped while starting")

	status := f.deployAndWait(t, supportRh("r1"))

	if status.State != Failed || status.Reason == "" {
		t.Fatalf("status = %+v, want failed with its reason", status)
	}
	if len(f.vault.tokens) != 0 || len(f.keys.keys) != 0 || len(f.catalog.declared) != 0 {
		t.Errorf("left behind: tokens %v, keys %v, declared %v", f.vault.tokens, f.keys.keys, f.catalog.declared)
	}
}

func TestNeverRunsAnAgentTheFactoryDidNotPublish(t *testing.T) {
	f := newFixture()
	f.catalog.owners["support-rh"] = Other

	_, err := f.deployer.Deploy(context.Background(), supportRh("r1"))

	if !errors.Is(err, ErrNotOurs) {
		t.Fatalf("err = %v, want ErrNotOurs", err)
	}
	if err := f.deployer.Remove(context.Background(), "support-rh"); !errors.Is(err, ErrNotOurs) {
		t.Errorf("Remove: err = %v, want ErrNotOurs", err)
	}
}

func TestRefusesAnAgentThatRequiresAMissingGuarantee(t *testing.T) {
	f := newFixture()
	deployment := supportRh("r1")
	deployment.RequiredGuarantees = []string{"limitedEgress"}

	if _, err := f.deployer.Deploy(context.Background(), deployment); !errors.Is(err, ErrGuarantee) {
		t.Fatalf("err = %v, want ErrGuarantee", err)
	}
}

func TestRefusesAWorkspaceReferenceOutsideItsFolder(t *testing.T) {
	f := newFixture()
	deployment := supportRh("r1")
	deployment.Package.Reference = "../conges-paie"

	if _, err := f.deployer.Deploy(context.Background(), deployment); !errors.Is(err, ErrInvalid) {
		t.Fatalf("err = %v, want ErrInvalid", err)
	}
}

func TestRemovingTheAgentStopsItAndErasesItsSecrets(t *testing.T) {
	f := newFixture()
	f.deployAndWait(t, supportRh("r1"))

	if err := f.deployer.Remove(context.Background(), "support-rh"); err != nil {
		t.Fatalf("Remove: %v", err)
	}

	status, _ := f.deployer.Status(context.Background(), "support-rh")
	if status != nil || len(f.vault.tokens) != 0 || len(f.keys.keys) != 0 || f.catalog.owners["support-rh"] != NoOne {
		t.Errorf("status %v, tokens %v, keys %v, owner %v: want nothing left", status, f.vault.tokens, f.keys.keys, f.catalog.owners["support-rh"])
	}
}
