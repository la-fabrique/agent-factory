// The agent registry: agentregistry, started with the extensions it needs and nothing else.
// Its configuration (database, address…) is read by agentregistry itself from its environment variables.
package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net"
	"os"
	"time"

	"github.com/agentregistry-dev/agentregistry/pkg/api/v1alpha1"
	"github.com/agentregistry-dev/agentregistry/pkg/registry"
	"github.com/agentregistry-dev/agentregistry/pkg/types"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/deka/ai-build/agent-registry/internal/access"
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
	if err := run(context.Background()); err != nil {
		slog.Error("failed to start the agent registry", "error", err)
		os.Exit(1)
	}
}

func run(ctx context.Context) error {
	issuer := os.Getenv("AGENT_REGISTRY_OIDC_ISSUER")
	if issuer == "" {
		return errors.New("AGENT_REGISTRY_OIDC_ISSUER is required: every call to the registry carries a Keycloak token")
	}
	audience := os.Getenv("AGENT_REGISTRY_OIDC_AUDIENCE")
	if audience == "" {
		audience = "agent-registry"
	}
	vault, llmKeys, err := secretKeepers()
	if err != nil {
		return fmt.Errorf("invalid secrets configuration: %w", err)
	}
	// The same database as agentregistry's: the access rules read who each agent is meant for.
	db, err := pgxpool.New(ctx, os.Getenv("AGENT_REGISTRY_DATABASE_URL"))
	if err != nil {
		return fmt.Errorf("open the registry database: %w", err)
	}
	defer db.Close()
	rules := access.NewRules(db)
	externalRuntime, dockerRuntime := external.New(), docker.New(vault, llmKeys)
	return registry.App(ctx, types.AppOptions{
		DeploymentAdapters: map[string]types.DeploymentAdapter{
			externalRuntime.Type(): externalRuntime,
			dockerRuntime.Type():   dockerRuntime,
		},
		Prepares:      map[string]types.Prepare{v1alpha1.KindAgent: allOf(agentauth.Check, access.CheckGroups)},
		AuthnProvider: access.NewAuthn(ctx, issuer, audience),
		Authorizers:   rules.Authorizers(),
		ListFilters:   rules.ListFilters(),
	})
}

// allOf runs the checks of an agent in order: the first refusal wins.
func allOf(checks ...types.Prepare) types.Prepare {
	return func(ctx context.Context, obj v1alpha1.Object) error {
		for _, check := range checks {
			if err := check(ctx, obj); err != nil {
				return err
			}
		}
		return nil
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
