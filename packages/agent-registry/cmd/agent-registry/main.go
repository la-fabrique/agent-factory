// The agent registry: agentregistry, started with the extensions it needs and nothing else.
// Its configuration (database, address…) is read by agentregistry itself from its environment variables.
package main

import (
	"context"
	"log/slog"
	"net"
	"os"
	"time"

	"github.com/agentregistry-dev/agentregistry/pkg/api/v1alpha1"
	"github.com/agentregistry-dev/agentregistry/pkg/registry"
	"github.com/agentregistry-dev/agentregistry/pkg/types"

	"github.com/deka/ai-build/agent-registry/internal/agentauth"
	"github.com/deka/ai-build/agent-registry/internal/docker"
	"github.com/deka/ai-build/agent-registry/internal/external"
	"github.com/deka/ai-build/agent-registry/internal/secrets"
)

func main() {
	// The runtime image has no shell nor curl: the container healthcheck calls the binary itself.
	if len(os.Args) > 2 && os.Args[1] == "healthcheck" {
		if _, err := net.DialTimeout("tcp", os.Args[2], 2*time.Second); err != nil {
			slog.Error("healthcheck failed", "error", err)
			os.Exit(1)
		}
		return
	}
	vault, llmKeys, err := secretKeepers()
	if err != nil {
		slog.Error("invalid secrets configuration", "error", err)
		os.Exit(1)
	}
	externalRuntime, dockerRuntime := external.New(), docker.New(vault, llmKeys)
	err = registry.App(context.Background(), types.AppOptions{
		DeploymentAdapters: map[string]types.DeploymentAdapter{
			externalRuntime.Type(): externalRuntime,
			dockerRuntime.Type():   dockerRuntime,
		},
		Prepares: map[string]types.Prepare{v1alpha1.KindAgent: agentauth.Check},
	})
	if err != nil {
		slog.Error("failed to start the agent registry", "error", err)
		os.Exit(1)
	}
}

// The Docker runtime's secrets go to the company's vault (OPENBAO_URL, OPENBAO_TOKEN) and LLM key registry
// (LLM_KEY_REGISTRY_URL). Either is optional: a Deployment that asks for its secret is then refused.
func secretKeepers() (docker.Vault, docker.LLMKeys, error) {
	var vault docker.Vault
	var llmKeys docker.LLMKeys
	if address := os.Getenv("OPENBAO_URL"); address != "" {
		client, err := secrets.NewVault(address, os.Getenv("OPENBAO_TOKEN"))
		if err != nil {
			return nil, nil, err
		}
		vault = client
	}
	if address := os.Getenv("LLM_KEY_REGISTRY_URL"); address != "" {
		client, err := secrets.NewLLMKeys(address)
		if err != nil {
			return nil, nil, err
		}
		llmKeys = client
	}
	return vault, llmKeys, nil
}
