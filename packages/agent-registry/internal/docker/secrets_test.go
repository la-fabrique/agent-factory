package docker

import (
	"context"
	"fmt"
	"strings"
	"sync"
	"testing"

	"github.com/agentregistry-dev/agentregistry/pkg/types"
)

type fakeVault struct {
	mu     sync.Mutex
	tokens map[string]string
	writes int
}

func (v *fakeVault) WriteAgentToken(_ context.Context, agent, token string) error {
	v.mu.Lock()
	defer v.mu.Unlock()
	v.tokens[agent] = token
	v.writes++
	return nil
}

func (v *fakeVault) DeleteAgentToken(_ context.Context, agent string) error {
	v.mu.Lock()
	defer v.mu.Unlock()
	delete(v.tokens, agent)
	return nil
}

type declaredKey struct {
	agent, keyHash string
	models         []string
}

type fakeLLMKeys struct {
	mu       sync.Mutex
	keys     map[string]declaredKey
	declared int
}

func (k *fakeLLMKeys) Declare(_ context.Context, agent, keyHash string, models []string) (string, error) {
	k.mu.Lock()
	defer k.mu.Unlock()
	k.declared++
	id := fmt.Sprintf("key-%d", k.declared)
	k.keys[id] = declaredKey{agent: agent, keyHash: keyHash, models: models}
	return id, nil
}

func (k *fakeLLMKeys) IDsOf(_ context.Context, agent string) ([]string, error) {
	k.mu.Lock()
	defer k.mu.Unlock()
	var ids []string
	for id, key := range k.keys {
		if key.agent == agent {
			ids = append(ids, id)
		}
	}
	return ids, nil
}

func (k *fakeLLMKeys) Revoke(_ context.Context, id string) error {
	k.mu.Lock()
	defer k.mu.Unlock()
	delete(k.keys, id)
	return nil
}

type secretsFixture struct {
	engine  *fakeEngine
	apiURL  string
	vault   *fakeVault
	llmKeys *fakeLLMKeys
}

func newSecretsFixture(t *testing.T) *secretsFixture {
	engine, server := newFakeEngine(t)
	return &secretsFixture{
		engine:  engine,
		apiURL:  server.URL,
		vault:   &fakeVault{tokens: map[string]string{}},
		llmKeys: &fakeLLMKeys{keys: map[string]declaredKey{}},
	}
}

func (f *secretsFixture) adapter() *Adapter { return New(f.vault, f.llmKeys) }

func securedDeployment() *types.DeploymentRecord {
	return leaveDeployment(map[string]any{
		"token":  map[string]any{"env": "AGUI_TOKEN"},
		"llmKey": map[string]any{"env": []any{"ANTHROPIC_API_KEY"}, "models": []any{"claude-haiku-5-5"}},
	})
}

func (f *secretsFixture) apply(deployment *types.DeploymentRecord) error {
	_, err := f.adapter().Apply(context.Background(), types.ApplyInput{Target: leaveAgent(), Deployment: deployment, Runtime: dockerRuntime(f.apiURL)})
	return err
}

func (f *secretsFixture) createdEnv() map[string]string {
	env := map[string]string{}
	for _, entry := range f.engine.created["Env"].([]any) {
		name, value, _ := strings.Cut(entry.(string), "=")
		env[name] = value
	}
	return env
}

func TestGivesTheNewContainerATokenStoredInTheVaultAndAKeyDeclaredForItsModels(t *testing.T) {
	f := newSecretsFixture(t)
	if err := f.apply(securedDeployment()); err != nil {
		t.Fatalf("Apply: %v", err)
	}

	env := f.createdEnv()
	if token := f.vault.tokens["leave"]; token == "" || env["AGUI_TOKEN"] != token {
		t.Errorf("AGUI_TOKEN = %q, vault agent-tokens/leave = %q: want the same token", env["AGUI_TOKEN"], token)
	}
	key := f.llmKeys.keys["key-1"]
	if key.agent != "leave" || key.keyHash != hashOfKey(env["ANTHROPIC_API_KEY"]) || key.models[0] != "claude-haiku-5-5" {
		t.Errorf("declared key = %+v, want the hash of the container's key, for leave and claude-haiku-5-5", key)
	}
	if env["LLM_API_KEY"] != "k1" {
		t.Errorf("the Deployment's own variables are lost: %v", env)
	}
}

func TestKeepsTheSecretsOfAnUnchangedDeployment(t *testing.T) {
	f := newSecretsFixture(t)
	for range 2 {
		if err := f.apply(securedDeployment()); err != nil {
			t.Fatalf("Apply: %v", err)
		}
	}

	if f.llmKeys.declared != 1 || f.vault.writes != 1 {
		t.Errorf("keys declared = %d, tokens written = %d, want 1 each", f.llmKeys.declared, f.vault.writes)
	}
}

func TestRotatesTheSecretsWhenTheDeploymentChangesAndRevokesThePreviousKey(t *testing.T) {
	f := newSecretsFixture(t)
	if err := f.apply(securedDeployment()); err != nil {
		t.Fatalf("Apply: %v", err)
	}
	first := f.vault.tokens["leave"]
	changed := securedDeployment()
	changed.Spec.Env["DEFINITION_DIGEST"] = "sha256:2"
	if err := f.apply(changed); err != nil {
		t.Fatalf("Apply: %v", err)
	}

	if _, kept := f.llmKeys.keys["key-2"]; len(f.llmKeys.keys) != 1 || !kept {
		t.Errorf("keys left = %v, want only key-2", f.llmKeys.keys)
	}
	if f.vault.tokens["leave"] == first {
		t.Error("the token was not drawn again for the new container")
	}
}

func TestAFailedStartLeavesNeitherContainerNorSecrets(t *testing.T) {
	f := newSecretsFixture(t)
	f.engine.stops = true

	if err := f.apply(securedDeployment()); err == nil {
		t.Fatal("Apply succeeded, want an error so that the registry retries")
	}
	if len(f.engine.containers) != 0 || len(f.llmKeys.keys) != 0 || len(f.vault.tokens) != 0 {
		t.Errorf("left: containers %v, keys %v, tokens %v", f.engine.containers, f.llmKeys.keys, f.vault.tokens)
	}
}

func TestRemoveRevokesTheKeysAndDeletesTheToken(t *testing.T) {
	f := newSecretsFixture(t)
	if err := f.apply(securedDeployment()); err != nil {
		t.Fatalf("Apply: %v", err)
	}
	deployment := securedDeployment()
	deployment.Spec.TargetRef.Name = "leave"

	if _, err := f.adapter().Remove(context.Background(), types.RemoveInput{Deployment: deployment, Runtime: dockerRuntime(f.apiURL)}); err != nil {
		t.Fatalf("Remove: %v", err)
	}
	if len(f.llmKeys.keys) != 0 || len(f.vault.tokens) != 0 {
		t.Errorf("left: keys %v, tokens %v", f.llmKeys.keys, f.vault.tokens)
	}
}

func TestRefusesToStartAnAgentThatAsksForATokenWithoutAVault(t *testing.T) {
	f := newSecretsFixture(t)
	_, err := New(nil, f.llmKeys).Apply(context.Background(), types.ApplyInput{Target: leaveAgent(), Deployment: securedDeployment(), Runtime: dockerRuntime(f.apiURL)})

	if err == nil || !strings.Contains(err.Error(), "no vault") {
		t.Errorf("err = %v, want no vault configured", err)
	}
	if len(f.llmKeys.keys) != 0 {
		t.Errorf("keys left = %v, want the drawn key revoked", f.llmKeys.keys)
	}
}
