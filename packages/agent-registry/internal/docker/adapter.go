// Package docker is the runtime of the agents the registry deploys on a Docker host: one hardened container per
// Deployment, started through the Docker Engine API. The registry deploys; Docker runs.
package docker

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"time"

	"github.com/agentregistry-dev/agentregistry/pkg/api/v1alpha1"
	"github.com/agentregistry-dev/agentregistry/pkg/types"
)

// RuntimeType is the value of a Runtime's spec.type that selects this adapter.
const RuntimeType = "Docker"

const pollInterval = 500 * time.Millisecond

// Same registration as the registry's built-in runtimes: a Runtime of an unknown type is refused when applied.
func init() {
	v1alpha1.KnownRuntimeTypes[RuntimeType] = struct{}{}
}

type Adapter struct {
	client  *http.Client
	vault   Vault
	llmKeys LLMKeys
}

// New takes the vault and the LLM key registry from the registry's own configuration, never from a Runtime: whoever
// reads the registry reads every Runtime's spec. Either may be nil when no Deployment asks for that secret.
func New(vault Vault, llmKeys LLMKeys) *Adapter {
	return &Adapter{client: http.DefaultClient, vault: vault, llmKeys: llmKeys}
}

func (a *Adapter) Type() string { return RuntimeType }

func (a *Adapter) SupportedTargetKinds() []string { return []string{v1alpha1.KindAgent} }

// Apply waits for the container to answer before returning: the agent is offered in the chat only once Ready, and
// the adapter has no other way to write the status later. A start that fails is an error, not a Ready=False result:
// the registry records the input of a result as applied and never tries it again, while it retries an error.
func (a *Adapter) Apply(ctx context.Context, in types.ApplyInput) (*types.ApplyResult, error) {
	runtime, err := runtimeConfigOf(in.Runtime)
	if err != nil {
		return notReady("InvalidRuntime", err.Error()), nil
	}
	work, err := workloadOf(in)
	if err != nil {
		return notReady("InvalidDeployment", err.Error()), nil
	}
	if err := a.deploy(ctx, runtime, work); err != nil {
		return nil, fmt.Errorf("deploy %s: %w", work.name, err)
	}
	endpoints := work.endpointURLs()
	return &types.ApplyResult{
		Conditions: []v1alpha1.Condition{condition("Ready", v1alpha1.ConditionTrue, "Running", "the agent's container answers")},
		Runtime:    &v1alpha1.DeploymentRuntimeStatus{ResourceID: work.config.Revision, Endpoint: endpoints[0].URL, Endpoints: endpoints},
	}, nil
}

// deploy keeps a running container that matches the Deployment, with its secrets; any other is replaced by one with
// fresh secrets. The agent's other LLM keys are revoked only once its container answers.
func (a *Adapter) deploy(ctx context.Context, runtime runtimeConfig, work workload) error {
	engine := a.engineFor(runtime)
	name := runtime.containerName(work.host)
	hash, err := work.specHash(runtime)
	if err != nil {
		return err
	}
	current, err := engine.inspectContainer(ctx, name)
	if err != nil && !errors.Is(err, errNotFound) {
		return err
	}
	if current == nil || !current.State.Running || current.Config.Labels[specHashLabel] != hash {
		if err := a.replace(ctx, engine, name, work, runtime, hash); err != nil {
			return err
		}
	} else if err := waitHealthy(ctx, engine, name, runtime.startTimeout()); err != nil {
		return err
	}
	current, err = engine.inspectContainer(ctx, name)
	if err != nil {
		return err
	}
	return a.revokeKeysExcept(ctx, work.agent, current.Config.Labels[llmKeyLabel])
}

// A container that does not start is removed with its secrets: a retry starts from nothing and draws new ones.
func (a *Adapter) replace(ctx context.Context, engine *engine, name string, work workload, runtime runtimeConfig, hash string) error {
	if err := engine.ensureImage(ctx, work.image); err != nil {
		return err
	}
	if err := engine.removeContainer(ctx, name); err != nil {
		return err
	}
	granted, err := a.grant(ctx, work)
	if err != nil {
		return err
	}
	if err := start(ctx, engine, name, work.startedSpec(runtime, hash, granted), runtime.startTimeout()); err != nil {
		return errors.Join(err, engine.removeContainer(ctx, name), a.withdraw(ctx, work, granted))
	}
	return nil
}

func start(ctx context.Context, engine *engine, name string, spec map[string]any, timeout time.Duration) error {
	id, err := engine.createContainer(ctx, name, spec)
	if err != nil {
		return err
	}
	if err := engine.startContainer(ctx, id); err != nil {
		return err
	}
	return waitHealthy(ctx, engine, name, timeout)
}

// A Runtime this adapter cannot read never started a container: there is nothing to remove, and an error would keep
// the Deployment from ever being deleted.
func (a *Adapter) Remove(ctx context.Context, in types.RemoveInput) (*types.RemoveResult, error) {
	removed := &types.RemoveResult{
		Conditions: []v1alpha1.Condition{condition("Ready", v1alpha1.ConditionFalse, "Removed", "the agent's container is removed")},
	}
	runtime, err := runtimeConfigOf(in.Runtime)
	if err != nil || in.Deployment == nil || in.Deployment.Deployment == nil {
		return removed, nil
	}
	name := in.Deployment.Metadata.Name
	if err := a.engineFor(runtime).removeContainer(ctx, runtime.containerName(hostOf(name))); err != nil {
		return nil, fmt.Errorf("remove %s: %w", name, err)
	}
	if err := a.erase(ctx, in.Deployment.Spec.TargetRef.Name); err != nil {
		return nil, fmt.Errorf("remove the secrets of %s: %w", name, err)
	}
	return removed, nil
}

// Logs needs the Runtime to reach the engine, and LogsInput does not carry it: the log stream stays on the Docker
// host (docker logs).
func (a *Adapter) Logs(_ context.Context, _ types.LogsInput) (<-chan types.LogLine, error) {
	return nil, errors.New("the Docker runtime does not stream logs through the registry: read them on the Docker host")
}

func (a *Adapter) engineFor(runtime runtimeConfig) *engine {
	base, _ := url.Parse(runtime.APIURL + "/")
	return &engine{baseURL: base, client: a.client}
}

func workloadOf(in types.ApplyInput) (workload, error) {
	agent, ok := in.Target.(*v1alpha1.Agent)
	if !ok {
		return workload{}, fmt.Errorf("target is a %T, only agents are supported", in.Target)
	}
	if in.Deployment == nil || in.Deployment.Deployment == nil {
		return workload{}, errors.New("no deployment")
	}
	if agent.Spec.Source == nil || agent.Spec.Source.Image == "" {
		return workload{}, fmt.Errorf("agent %s has no spec.source.image", agent.Metadata.Name)
	}
	endpoints := servedEndpoints(agent.Spec.Source.Endpoints)
	if len(endpoints) == 0 {
		return workload{}, fmt.Errorf("agent %s declares no endpoint with a port", agent.Metadata.Name)
	}
	config, err := deploymentConfigOf(in.Deployment.Spec.RuntimeConfig)
	if err != nil {
		return workload{}, err
	}
	name := in.Deployment.Metadata.Name
	return workload{
		name:      name,
		agent:     agent.Metadata.Name,
		host:      hostOf(name),
		image:     agent.Spec.Source.Image,
		env:       in.Deployment.Spec.Env,
		endpoints: endpoints,
		config:    config,
	}, nil
}

// An endpoint without a port is skipped: an image declares the ports it listens on, there is no default.
func servedEndpoints(declared []v1alpha1.AgentEndpoint) []v1alpha1.AgentEndpoint {
	var served []v1alpha1.AgentEndpoint
	for _, endpoint := range declared {
		if endpoint.Port != 0 {
			served = append(served, endpoint)
		}
	}
	return served
}

// An image without a healthcheck is taken as up once running.
func waitHealthy(ctx context.Context, engine *engine, name string, timeout time.Duration) error {
	deadline := time.Now().Add(timeout)
	for time.Now().Before(deadline) {
		inspect, err := engine.inspectContainer(ctx, name)
		if err != nil {
			return err
		}
		state := inspect.State
		if !state.Running {
			return errors.New("the agent's container stopped while starting")
		}
		if state.Health == nil || state.Health.Status == "healthy" {
			return nil
		}
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-time.After(pollInterval):
		}
	}
	return fmt.Errorf("the agent does not answer after %s", timeout)
}

func notReady(reason, message string) *types.ApplyResult {
	return &types.ApplyResult{Conditions: []v1alpha1.Condition{condition("Ready", v1alpha1.ConditionFalse, reason, message)}}
}

func condition(kind string, status v1alpha1.ConditionStatus, reason, message string) v1alpha1.Condition {
	return v1alpha1.Condition{Type: kind, Status: status, Reason: reason, Message: message, LastTransitionTime: time.Now().UTC()}
}

var _ types.DeploymentAdapter = (*Adapter)(nil)
