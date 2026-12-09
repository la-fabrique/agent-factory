package docker

import (
	"encoding/json"
	"fmt"
	"net/url"
	"strings"
	"time"

	"github.com/agentregistry-dev/agentregistry/pkg/api/v1alpha1"
)

const defaultStartTimeout = 60 * time.Second

// runtimeConfig is the Runtime's spec.config: where the Docker Engine API answers and where the agents run.
type runtimeConfig struct {
	APIURL string `json:"apiUrl"`
	// The agents join this network under their host name: whoever chats with them must be on it too.
	Network string `json:"network"`
	// Prefixes the container names and labels them, so that two stacks on one Docker host stay apart.
	Project             string `json:"project"`
	StartTimeoutSeconds int    `json:"startTimeoutSeconds"`
}

// deploymentConfig is the Deployment's spec.runtimeConfig.
type deploymentConfig struct {
	Mounts []volumeMount `json:"mounts"`
	// The root filesystem is read-only: each writable folder the agent needs is a tmpfs, path to mount options.
	Tmpfs map[string]string `json:"tmpfs"`
	// Secrets the registry draws for each new container, never written in the Deployment: whoever reads the
	// registry reads its spec.
	Token  *tokenRequest  `json:"token"`
	LLMKey *llmKeyRequest `json:"llmKey"`
	// Chosen by whoever applies the Deployment and given back in status.runtime.resourceId once a container serves
	// it: the Ready condition alone cannot tell the container that answers now from the one replaced. Changing it
	// alone keeps the container and its secrets.
	Revision string `json:"revision"`
}

// tokenRequest asks for a token that the agent requires from its callers; they read it in the vault.
type tokenRequest struct {
	Env string `json:"env"`
}

// llmKeyRequest asks for a key the LLM accepts for these models only, given in each variable of Env.
type llmKeyRequest struct {
	Env    []string `json:"env"`
	Models []string `json:"models"`
}

// volumeMount is always read-only: a deployed agent reads its files, it never writes them back.
type volumeMount struct {
	Volume  string `json:"volume"`
	Subpath string `json:"subpath"`
	Target  string `json:"target"`
}

func runtimeConfigOf(runtime *v1alpha1.Runtime) (runtimeConfig, error) {
	var config runtimeConfig
	if runtime == nil {
		return config, fmt.Errorf("no runtime")
	}
	if err := decode(runtime.Spec.Config, &config); err != nil {
		return config, fmt.Errorf("runtime %s spec.config: %w", runtime.Metadata.Name, err)
	}
	if _, err := url.ParseRequestURI(config.APIURL); err != nil {
		return config, fmt.Errorf("runtime %s spec.config.apiUrl: %w", runtime.Metadata.Name, err)
	}
	if strings.TrimSpace(config.Network) == "" {
		return config, fmt.Errorf("runtime %s spec.config.network is required", runtime.Metadata.Name)
	}
	return config, nil
}

func (c runtimeConfig) startTimeout() time.Duration {
	if c.StartTimeoutSeconds <= 0 {
		return defaultStartTimeout
	}
	return time.Duration(c.StartTimeoutSeconds) * time.Second
}

func (c runtimeConfig) containerName(host string) string {
	if c.Project == "" {
		return host
	}
	return c.Project + "-" + host
}

func deploymentConfigOf(runtimeConfig map[string]any) (deploymentConfig, error) {
	var config deploymentConfig
	if err := decode(runtimeConfig, &config); err != nil {
		return config, fmt.Errorf("spec.runtimeConfig: %w", err)
	}
	for _, mount := range config.Mounts {
		if mount.Volume == "" || !strings.HasPrefix(mount.Target, "/") {
			return config, fmt.Errorf("spec.runtimeConfig.mounts: each mount needs a volume and an absolute target")
		}
	}
	if config.Token != nil && config.Token.Env == "" {
		return config, fmt.Errorf("spec.runtimeConfig.token.env is required")
	}
	if config.LLMKey != nil && (len(config.LLMKey.Env) == 0 || len(config.LLMKey.Models) == 0) {
		return config, fmt.Errorf("spec.runtimeConfig.llmKey needs env and models")
	}
	return config, nil
}

func decode(raw map[string]any, into any) error {
	encoded, err := json.Marshal(raw)
	if err != nil {
		return err
	}
	return json.Unmarshal(encoded, into)
}
