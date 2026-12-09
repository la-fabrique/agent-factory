// Package secrets holds the clients of the company's systems that keep a deployed agent's secrets: the vault where
// whoever calls the agent reads its token, and the LLM key registry that tells the LLM which keys to accept.
package secrets

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
)

// Vault writes agent tokens to OpenBao, under the kv v1 mount agent-tokens: agent-tokens/<agent>, field "token".
type Vault struct {
	baseURL *url.URL
	token   string
	client  *http.Client
}

func NewVault(baseURL, token string) (*Vault, error) {
	parsed, err := url.ParseRequestURI(baseURL)
	if err != nil {
		return nil, fmt.Errorf("vault address: %w", err)
	}
	return &Vault{baseURL: parsed, token: token, client: http.DefaultClient}, nil
}

func (v *Vault) WriteAgentToken(ctx context.Context, agent, token string) error {
	body, err := json.Marshal(map[string]string{"token": token})
	if err != nil {
		return fmt.Errorf("encode the token of %s: %w", agent, err)
	}
	return v.call(ctx, http.MethodPut, agent, body)
}

// Deleting a token that does not exist succeeds: kv v1 answers 204 either way.
func (v *Vault) DeleteAgentToken(ctx context.Context, agent string) error {
	return v.call(ctx, http.MethodDelete, agent, nil)
}

func (v *Vault) call(ctx context.Context, method, agent string, body []byte) error {
	target := v.baseURL.JoinPath("v1", "agent-tokens", agent)
	request, err := http.NewRequestWithContext(ctx, method, target.String(), bytes.NewReader(body))
	if err != nil {
		return err
	}
	request.Header.Set("X-Vault-Token", v.token)
	request.Header.Set("Content-Type", "application/json")
	response, err := v.client.Do(request)
	if err != nil {
		return fmt.Errorf("vault unreachable: %w", err)
	}
	defer response.Body.Close()
	if response.StatusCode/100 != 2 {
		detail, _ := io.ReadAll(io.LimitReader(response.Body, 512))
		return fmt.Errorf("vault refused %s agent-tokens/%s (HTTP %d): %s", method, agent, response.StatusCode, bytes.TrimSpace(detail))
	}
	return nil
}
