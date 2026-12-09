package docker

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"

	"github.com/agentregistry-dev/agentregistry/pkg/api/v1alpha1"
	"github.com/agentregistry-dev/agentregistry/pkg/types"
)

// fakeEngine answers the few Docker Engine endpoints the adapter calls and records what it was asked.
type fakeEngine struct {
	mu         sync.Mutex
	images     map[string]bool
	containers map[string]*fakeContainer
	calls      []string
	created    map[string]any
	pullError  string
	health     string // health status reported once started; "" means the image has no healthcheck
	stops      bool
}

type fakeContainer struct {
	labels  map[string]string
	running bool
}

func newFakeEngine(t *testing.T) (*fakeEngine, *httptest.Server) {
	fake := &fakeEngine{images: map[string]bool{}, containers: map[string]*fakeContainer{}}
	server := httptest.NewServer(http.HandlerFunc(fake.serve))
	t.Cleanup(server.Close)
	return fake, server
}

func (f *fakeEngine) serve(w http.ResponseWriter, r *http.Request) {
	f.mu.Lock()
	defer f.mu.Unlock()
	path := r.URL.Path
	f.calls = append(f.calls, r.Method+" "+path)
	switch {
	case r.Method == http.MethodGet && strings.HasPrefix(path, "/images/"):
		if !f.images[strings.TrimSuffix(strings.TrimPrefix(path, "/images/"), "/json")] {
			w.WriteHeader(http.StatusNotFound)
		}
	case r.Method == http.MethodPost && path == "/images/create":
		if f.pullError != "" {
			_, _ = w.Write([]byte(`{"error":"` + f.pullError + `"}` + "\n"))
			return
		}
		f.images[r.URL.Query().Get("fromImage")] = true
	case r.Method == http.MethodPost && path == "/containers/create":
		var spec map[string]any
		_ = json.NewDecoder(r.Body).Decode(&spec)
		f.created = spec
		labels := map[string]string{}
		for key, value := range spec["Labels"].(map[string]any) {
			labels[key] = value.(string)
		}
		name := r.URL.Query().Get("name")
		f.containers[name] = &fakeContainer{labels: labels}
		_ = json.NewEncoder(w).Encode(map[string]string{"Id": name})
	case r.Method == http.MethodPost && strings.HasSuffix(path, "/start"):
		f.containers[strings.TrimSuffix(strings.TrimPrefix(path, "/containers/"), "/start")].running = !f.stops
	case r.Method == http.MethodGet && strings.HasSuffix(path, "/json"):
		container, ok := f.containers[strings.TrimSuffix(strings.TrimPrefix(path, "/containers/"), "/json")]
		if !ok {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		state := map[string]any{"Running": container.running}
		if f.health != "" {
			state["Health"] = map[string]string{"Status": f.health}
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"State": state, "Config": map[string]any{"Labels": container.labels}})
	case r.Method == http.MethodDelete:
		delete(f.containers, strings.TrimPrefix(path, "/containers/"))
	default:
		w.WriteHeader(http.StatusNotImplemented)
	}
}

func (f *fakeEngine) count(call string) int {
	f.mu.Lock()
	defer f.mu.Unlock()
	n := 0
	for _, c := range f.calls {
		if c == call {
			n++
		}
	}
	return n
}

func dockerRuntime(apiURL string) *v1alpha1.Runtime {
	return &v1alpha1.Runtime{
		Metadata: v1alpha1.ObjectMeta{Name: "docker"},
		Spec:     v1alpha1.RuntimeSpec{Type: RuntimeType, Config: map[string]any{"apiUrl": apiURL, "network": "agents", "project": "ai-build", "startTimeoutSeconds": 1}},
	}
}

func leaveAgent() *v1alpha1.Agent {
	return &v1alpha1.Agent{
		Metadata: v1alpha1.ObjectMeta{Name: "leave"},
		Spec: v1alpha1.AgentSpec{Source: &v1alpha1.AgentSource{
			Image:     "ghcr.io/acme/produced-agent:1.0.0",
			Endpoints: []v1alpha1.AgentEndpoint{{Protocol: v1alpha1.AgentProtocolAGUI, Port: 8084, Path: "/ag-ui"}},
		}},
	}
}

func leaveDeployment(runtimeConfig map[string]any) *types.DeploymentRecord {
	return &types.DeploymentRecord{Deployment: &v1alpha1.Deployment{
		Metadata: v1alpha1.ObjectMeta{Name: "leave"},
		Spec:     v1alpha1.DeploymentSpec{Env: map[string]string{"LLM_API_KEY": "k1"}, RuntimeConfig: runtimeConfig},
	}}
}

func applyLeave(t *testing.T, apiURL string, deployment *types.DeploymentRecord) *types.ApplyResult {
	t.Helper()
	result, err := New(nil, nil).Apply(context.Background(), types.ApplyInput{Target: leaveAgent(), Deployment: deployment, Runtime: dockerRuntime(apiURL)})
	if err != nil {
		t.Fatalf("Apply: %v", err)
	}
	return result
}

func readyOf(t *testing.T, result *types.ApplyResult) v1alpha1.Condition {
	t.Helper()
	if len(result.Conditions) != 1 || result.Conditions[0].Type != "Ready" {
		t.Fatalf("conditions = %+v, want one Ready condition", result.Conditions)
	}
	return result.Conditions[0]
}

func TestPullsTheImageStartsTheAgentAndPublishesItsAgUiAddress(t *testing.T) {
	fake, server := newFakeEngine(t)
	result := applyLeave(t, server.URL, leaveDeployment(nil))

	if got := readyOf(t, result); got.Status != v1alpha1.ConditionTrue {
		t.Fatalf("Ready = %+v, want True", got)
	}
	if want := "http://agent-leave:8084/ag-ui"; result.Runtime.Endpoint != want || result.Runtime.Endpoints[0].Protocol != v1alpha1.AgentProtocolAGUI {
		t.Errorf("runtime = %+v, want AGUI at %s", result.Runtime, want)
	}
	if !fake.images["ghcr.io/acme/produced-agent:1.0.0"] {
		t.Error("the missing image was not pulled")
	}
	if fake.containers["ai-build-agent-leave"] == nil || !fake.containers["ai-build-agent-leave"].running {
		t.Error("container ai-build-agent-leave is not running")
	}
}

func TestHardensTheContainerAndPassesTheDeploymentEnvironment(t *testing.T) {
	fake, server := newFakeEngine(t)
	mounts := []any{map[string]any{"volume": "definitions", "subpath": "leave", "target": "/definitions"}}
	applyLeave(t, server.URL, leaveDeployment(map[string]any{"mounts": mounts}))

	host := fake.created["HostConfig"].(map[string]any)
	if host["ReadonlyRootfs"] != true || host["NetworkMode"] != "agents" {
		t.Errorf("HostConfig = %+v, want a read-only root on network agents", host)
	}
	if caps := host["CapDrop"].([]any); len(caps) != 1 || caps[0] != "ALL" {
		t.Errorf("CapDrop = %v, want [ALL]", caps)
	}
	mount := host["Mounts"].([]any)[0].(map[string]any)
	if mount["ReadOnly"] != true || mount["Source"] != "definitions" || mount["Target"] != "/definitions" {
		t.Errorf("mount = %+v, want definitions read-only on /definitions", mount)
	}
	if env := fake.created["Env"].([]any); len(env) != 1 || env[0] != "LLM_API_KEY=k1" {
		t.Errorf("Env = %v, want [LLM_API_KEY=k1]", env)
	}
}

func TestKeepsTheRunningContainerWhenTheDeploymentIsUnchanged(t *testing.T) {
	fake, server := newFakeEngine(t)
	applyLeave(t, server.URL, leaveDeployment(nil))
	applyLeave(t, server.URL, leaveDeployment(nil))

	if n := fake.count("POST /containers/create"); n != 1 {
		t.Errorf("containers created = %d, want 1", n)
	}
}

func TestReplacesTheContainerWhenTheDeploymentChanges(t *testing.T) {
	fake, server := newFakeEngine(t)
	applyLeave(t, server.URL, leaveDeployment(nil))
	changed := leaveDeployment(nil)
	changed.Spec.Env["LLM_API_KEY"] = "k2"
	applyLeave(t, server.URL, changed)

	if n := fake.count("POST /containers/create"); n != 2 {
		t.Errorf("containers created = %d, want 2", n)
	}
}

func TestGivesBackTheRevisionOnceItsContainerAnswersWithoutReplacingAnUnchangedOne(t *testing.T) {
	fake, server := newFakeEngine(t)
	applyLeave(t, server.URL, leaveDeployment(map[string]any{"revision": "r1"}))
	result := applyLeave(t, server.URL, leaveDeployment(map[string]any{"revision": "r2"}))

	if got := result.Runtime.ResourceID; got != "r2" {
		t.Errorf("status.runtime.resourceId = %q, want r2", got)
	}
	if n := fake.count("POST /containers/create"); n != 1 {
		t.Errorf("containers created = %d, want 1", n)
	}
}

func applyLeaveError(t *testing.T, apiURL string) error {
	t.Helper()
	_, err := New(nil, nil).Apply(context.Background(), types.ApplyInput{Target: leaveAgent(), Deployment: leaveDeployment(nil), Runtime: dockerRuntime(apiURL)})
	return err
}

func TestFailsSoThatTheRegistryRetriesWhenTheContainerNeverBecomesHealthy(t *testing.T) {
	fake, server := newFakeEngine(t)
	fake.health = "starting"

	if err := applyLeaveError(t, server.URL); err == nil || !strings.Contains(err.Error(), "does not answer") {
		t.Errorf("err = %v, want a start timeout", err)
	}
}

func TestFailsSoThatTheRegistryRetriesWhenTheContainerStopsWhileStarting(t *testing.T) {
	fake, server := newFakeEngine(t)
	fake.stops = true

	if err := applyLeaveError(t, server.URL); err == nil || !strings.Contains(err.Error(), "stopped") {
		t.Errorf("err = %v, want a stopped container", err)
	}
}

func TestFailsWhenTheImageCannotBePulled(t *testing.T) {
	fake, server := newFakeEngine(t)
	fake.pullError = "manifest unknown"

	if err := applyLeaveError(t, server.URL); err == nil || !strings.Contains(err.Error(), "manifest unknown") {
		t.Errorf("err = %v, want the pull failure", err)
	}
}

func TestRefusesAnAgentWithoutImage(t *testing.T) {
	_, server := newFakeEngine(t)
	agent := leaveAgent()
	agent.Spec.Source.Image = ""

	result, err := New(nil, nil).Apply(context.Background(), types.ApplyInput{Target: agent, Deployment: leaveDeployment(nil), Runtime: dockerRuntime(server.URL)})
	if err != nil {
		t.Fatalf("Apply: %v", err)
	}
	if got := readyOf(t, result); got.Status != v1alpha1.ConditionFalse || got.Reason != "InvalidDeployment" {
		t.Errorf("Ready = %+v, want False/InvalidDeployment", got)
	}
}

func TestRefusesARuntimeWithoutNetwork(t *testing.T) {
	runtime := dockerRuntime("http://docker-proxy:2375")
	delete(runtime.Spec.Config, "network")

	result, err := New(nil, nil).Apply(context.Background(), types.ApplyInput{Target: leaveAgent(), Deployment: leaveDeployment(nil), Runtime: runtime})
	if err != nil {
		t.Fatalf("Apply: %v", err)
	}
	if got := readyOf(t, result); got.Reason != "InvalidRuntime" {
		t.Errorf("Ready = %+v, want InvalidRuntime", got)
	}
}

func TestRemoveDeletesTheContainerAndToleratesAMissingOne(t *testing.T) {
	fake, server := newFakeEngine(t)
	applyLeave(t, server.URL, leaveDeployment(nil))
	remove := types.RemoveInput{Deployment: leaveDeployment(nil), Runtime: dockerRuntime(server.URL)}

	for range 2 {
		if _, err := New(nil, nil).Remove(context.Background(), remove); err != nil {
			t.Fatalf("Remove: %v", err)
		}
	}
	if len(fake.containers) != 0 {
		t.Errorf("containers left = %v", fake.containers)
	}
}

func TestRemoveSucceedsWithARuntimeItCannotRead(t *testing.T) {
	remove := types.RemoveInput{Deployment: leaveDeployment(nil), Runtime: &v1alpha1.Runtime{}}

	if _, err := New(nil, nil).Remove(context.Background(), remove); err != nil {
		t.Errorf("Remove: %v, want nil so that the Deployment can be deleted", err)
	}
}
