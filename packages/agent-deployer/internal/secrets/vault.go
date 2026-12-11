// Package secrets holds the clients of the company's systems that keep a running agent's secrets: the vault where
// whoever calls the agent reads its token and where the IT enters the access of the company tools, and the LLM key
// registry that tells the LLM which keys to accept.
package secrets

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
)

// Vault writes agent tokens to OpenBao, under the kv v1 mount agent-tokens: agent-tokens/<agent>, field "token". It
// reads the access of a company tool under the kv v2 mount company-tools: one field per variable of the tool.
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
	response, err := v.call(ctx, http.MethodPut, body, "agent-tokens", agent)
	if err != nil {
		return err
	}
	return response.Body.Close()
}

// Deleting a token that does not exist succeeds: kv v1 answers 204 either way.
func (v *Vault) DeleteAgentToken(ctx context.Context, agent string) error {
	response, err := v.call(ctx, http.MethodDelete, nil, "agent-tokens", agent)
	if err != nil {
		return err
	}
	return response.Body.Close()
}

// CompanyToolAccess is the latest version the IT entered. A tool that needs no access has none in the vault: the
// factory has already refused an agent whose tool lacks the access it needs.
func (v *Vault) CompanyToolAccess(ctx context.Context, tool string) (map[string]string, error) {
	response, err := v.call(ctx, http.MethodGet, nil, "company-tools", "data", tool)
	if errors.Is(err, errNotFound) {
		return map[string]string{}, nil
	}
	if err != nil {
		return nil, err
	}
	defer response.Body.Close()
	var secret struct {
		Data struct {
			Data map[string]string `json:"data"`
		} `json:"data"`
	}
	if err := json.NewDecoder(response.Body).Decode(&secret); err != nil {
		return nil, fmt.Errorf("read the access of the tool %s: %w", tool, err)
	}
	return secret.Data.Data, nil
}

var errNotFound = errors.New("not in the vault")

// call leaves the body of a successful answer to the caller.
func (v *Vault) call(ctx context.Context, method string, body []byte, path ...string) (*http.Response, error) {
	target := v.baseURL.JoinPath(append([]string{"v1"}, path...)...)
	request, err := http.NewRequestWithContext(ctx, method, target.String(), bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	request.Header.Set("X-Vault-Token", v.token)
	request.Header.Set("Content-Type", "application/json")
	response, err := v.client.Do(request)
	if err != nil {
		return nil, fmt.Errorf("vault unreachable: %w", err)
	}
	if response.StatusCode == http.StatusNotFound && method == http.MethodGet {
		response.Body.Close()
		return nil, errNotFound
	}
	if response.StatusCode/100 != 2 {
		defer response.Body.Close()
		detail, _ := io.ReadAll(io.LimitReader(response.Body, 512))
		return nil, fmt.Errorf("vault refused %s %s (HTTP %d): %s", method, target.Path, response.StatusCode, bytes.TrimSpace(detail))
	}
	return response, nil
}
