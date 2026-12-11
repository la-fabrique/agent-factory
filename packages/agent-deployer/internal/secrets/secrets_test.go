package secrets

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
)

type recorded struct {
	method, path, vaultToken, body string
}

func recordingServer(t *testing.T, answer func(w http.ResponseWriter, r *http.Request)) (*httptest.Server, *[]recorded) {
	var calls []recorded
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		calls = append(calls, recorded{r.Method, r.URL.Path, r.Header.Get("X-Vault-Token"), string(body)})
		answer(w, r)
	}))
	t.Cleanup(server.Close)
	return server, &calls
}

func TestWritesTheTokenUnderTheAgentsNameWithTheVaultCredential(t *testing.T) {
	server, calls := recordingServer(t, func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusNoContent) })
	vault, _ := NewVault(server.URL, "registry-credential")

	if err := vault.WriteAgentToken(context.Background(), "leave", "t1"); err != nil {
		t.Fatalf("WriteAgentToken: %v", err)
	}
	want := recorded{http.MethodPut, "/v1/agent-tokens/leave", "registry-credential", `{"token":"t1"}`}
	if (*calls)[0] != want {
		t.Errorf("call = %+v, want %+v", (*calls)[0], want)
	}
}

func TestReportsAVaultRefusal(t *testing.T) {
	server, _ := recordingServer(t, func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusForbidden) })
	vault, _ := NewVault(server.URL, "wrong")

	if err := vault.DeleteAgentToken(context.Background(), "leave"); err == nil {
		t.Error("DeleteAgentToken succeeded, want the refusal")
	}
}

func TestDeclaresTheKeyHashForTheAgentAndItsModels(t *testing.T) {
	server, calls := recordingServer(t, func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write([]byte(`{"resources":[{"id":"key-1","value":{}}]}`))
	})
	keys, _ := NewLLMKeys(server.URL)

	id, err := keys.Declare(context.Background(), "leave", "sha256:abc", []string{"claude-haiku-5-5"})
	if err != nil || id != "key-1" {
		t.Fatalf("Declare = %q, %v; want key-1", id, err)
	}
	var sent keyResources
	_ = json.Unmarshal([]byte((*calls)[0].body), &sent)
	value := sent.Resources[0].Value
	if (*calls)[0].path != "/api/config/resources/llm.apiKey" || value.KeyHash != "sha256:abc" || value.Metadata["agent"] != "leave" || value.AllowedModels[0] != "claude-haiku-5-5" {
		t.Errorf("sent %s to %s", (*calls)[0].body, (*calls)[0].path)
	}
}

func TestFindsOnlyTheKeysOfTheAgent(t *testing.T) {
	server, _ := recordingServer(t, func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write([]byte(`{"resources":[{"id":"a","value":{"metadata":{"agent":"leave"}}},{"id":"b","value":{"metadata":{"agent":"other"}}}]}`))
	})
	keys, _ := NewLLMKeys(server.URL)

	ids, err := keys.IDsOf(context.Background(), "leave")
	if err != nil || len(ids) != 1 || ids[0] != "a" {
		t.Errorf("IDsOf = %v, %v; want [a]", ids, err)
	}
}

func TestRevokingAnUnknownKeySucceeds(t *testing.T) {
	server, _ := recordingServer(t, func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusNotFound) })
	keys, _ := NewLLMKeys(server.URL)

	if err := keys.Revoke(context.Background(), "gone"); err != nil {
		t.Errorf("Revoke: %v, want nil", err)
	}
}

func TestReadsTheLatestAccessOfACompanyTool(t *testing.T) {
	server, calls := recordingServer(t, func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write([]byte(`{"data":{"data":{"PAYROLL_KEY_RO":"k1"},"metadata":{"version":2}}}`))
	})
	vault, _ := NewVault(server.URL, "deployer-credential")

	access, err := vault.CompanyToolAccess(context.Background(), "leave-balances")
	if err != nil || access["PAYROLL_KEY_RO"] != "k1" || len(access) != 1 {
		t.Fatalf("CompanyToolAccess = %v, %v; want PAYROLL_KEY_RO=k1", access, err)
	}
	if got := (*calls)[0]; got.method != http.MethodGet || got.path != "/v1/company-tools/data/leave-balances" || got.vaultToken != "deployer-credential" {
		t.Errorf("call = %+v", got)
	}
}

func TestACompanyToolThatNeedsNoAccessHasNone(t *testing.T) {
	server, _ := recordingServer(t, func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusNotFound) })
	vault, _ := NewVault(server.URL, "deployer-credential")

	access, err := vault.CompanyToolAccess(context.Background(), "rh-documents")
	if err != nil || len(access) != 0 {
		t.Errorf("CompanyToolAccess = %v, %v; want no access", access, err)
	}
}

func TestReportsAVaultThatRefusesToGiveTheAccess(t *testing.T) {
	server, _ := recordingServer(t, func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusForbidden) })
	vault, _ := NewVault(server.URL, "wrong")

	if _, err := vault.CompanyToolAccess(context.Background(), "leave-balances"); err == nil {
		t.Error("CompanyToolAccess succeeded, want the refusal")
	}
}
