package docker

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
)

// Vault keeps the token each agent requires from its callers.
type Vault interface {
	WriteAgentToken(ctx context.Context, agent, token string) error
	DeleteAgentToken(ctx context.Context, agent string) error
}

// LLMKeys tells the LLM which keys to accept, and for which models.
type LLMKeys interface {
	Declare(ctx context.Context, agent, keyHash string, models []string) (string, error)
	IDsOf(ctx context.Context, agent string) ([]string, error)
	Revoke(ctx context.Context, id string) error
}

// grant is what a new container receives: its secrets as variables, and the id of its LLM key.
type grant struct {
	env   map[string]string
	keyID string
}

// grant draws the secrets a deployment asks for. Drawn per container, they live only in it, in the vault (the
// token) and as a hash in the LLM key registry (the key).
func (a *Adapter) grant(ctx context.Context, w workload) (grant, error) {
	granted := grant{env: map[string]string{}}
	if request := w.config.LLMKey; request != nil {
		if a.llmKeys == nil {
			return granted, errors.New("the deployment asks for an LLM key, but no LLM key registry is configured")
		}
		key := drawSecret()
		id, err := a.llmKeys.Declare(ctx, w.agent, hashOfKey(key), request.Models)
		if err != nil {
			return granted, fmt.Errorf("declare the LLM key: %w", err)
		}
		granted.keyID = id
		for _, name := range request.Env {
			granted.env[name] = key
		}
	}
	if request := w.config.Token; request != nil {
		if a.vault == nil {
			return granted, errors.Join(errors.New("the deployment asks for a token, but no vault is configured"), a.revokeKey(ctx, granted))
		}
		token := drawSecret()
		if err := a.vault.WriteAgentToken(ctx, w.agent, token); err != nil {
			return granted, errors.Join(fmt.Errorf("store the token: %w", err), a.revokeKey(ctx, granted))
		}
		granted.env[request.Env] = token
	}
	return granted, nil
}

// withdraw undoes a grant whose container did not start: a retry draws new secrets.
func (a *Adapter) withdraw(ctx context.Context, w workload, granted grant) error {
	err := a.revokeKey(ctx, granted)
	if w.config.Token != nil && a.vault != nil {
		err = errors.Join(err, a.vault.DeleteAgentToken(ctx, w.agent))
	}
	return err
}

func (a *Adapter) revokeKey(ctx context.Context, granted grant) error {
	if granted.keyID == "" || a.llmKeys == nil {
		return nil
	}
	return a.llmKeys.Revoke(ctx, granted.keyID)
}

// revokeKeysExcept is called once the container that holds the kept key answers: until then, the previous container
// still served with its own key.
func (a *Adapter) revokeKeysExcept(ctx context.Context, agent, kept string) error {
	if a.llmKeys == nil {
		return nil
	}
	ids, err := a.llmKeys.IDsOf(ctx, agent)
	if err != nil {
		return fmt.Errorf("list the LLM keys of %s: %w", agent, err)
	}
	for _, id := range ids {
		if id != kept {
			if err := a.llmKeys.Revoke(ctx, id); err != nil {
				return fmt.Errorf("revoke a previous LLM key of %s: %w", agent, err)
			}
		}
	}
	return nil
}

// erase removes every secret of a removed agent.
func (a *Adapter) erase(ctx context.Context, agent string) error {
	err := a.revokeKeysExcept(ctx, agent, "")
	if a.vault != nil {
		err = errors.Join(err, a.vault.DeleteAgentToken(ctx, agent))
	}
	return err
}

// 32 random bytes, base64url without padding: safe in a variable, a header and a URL.
func drawSecret() string {
	secret := make([]byte, 32)
	// crypto/rand.Read never fails: it crashes the program instead of returning weak bytes.
	_, _ = rand.Read(secret)
	return base64.RawURLEncoding.EncodeToString(secret)
}

// The LLM key registry identifies a key by this hash, never by the key itself.
func hashOfKey(key string) string {
	sum := sha256.Sum256([]byte(key))
	return "sha256:" + hex.EncodeToString(sum[:])
}
