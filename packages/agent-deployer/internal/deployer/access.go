package deployer

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"maps"
	"slices"
)

// ToolAccess is what the agent receives of the access the IT entered for its company tools, and nothing of the other
// tools. Its digest tells a running agent whose access the IT has replaced since it started.
type ToolAccess struct {
	Env    map[string]string
	Digest string
}

// ToolAccess reads the access at each start: a value the IT replaced reaches the agent at its next publication.
func (s *Secrets) ToolAccess(ctx context.Context, tools []string) (ToolAccess, error) {
	env := map[string]string{}
	owners := map[string]string{}
	for _, tool := range tools {
		access, err := s.vault.CompanyToolAccess(ctx, tool)
		if err != nil {
			return ToolAccess{}, fmt.Errorf("the access of the tool %s: %w", tool, err)
		}
		for variable, value := range access {
			if other, taken := owners[variable]; taken && other != tool {
				return ToolAccess{}, fmt.Errorf("the tools %s and %s both need the variable %s", other, tool, variable)
			}
			owners[variable] = tool
			env[variable] = value
		}
	}
	return ToolAccess{Env: env, Digest: digestOf(env)}, nil
}

// A runtime may show the digest to whoever runs it, who can read the agent's environment anyway.
func digestOf(env map[string]string) string {
	if len(env) == 0 {
		return ""
	}
	hash := sha256.New()
	for _, variable := range slices.Sorted(maps.Keys(env)) {
		fmt.Fprintf(hash, "%s=%s\n", variable, env[variable])
	}
	return hex.EncodeToString(hash.Sum(nil))
}
