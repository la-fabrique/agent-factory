package docker

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"maps"
	"slices"
	"strings"

	"github.com/agentregistry-dev/agentregistry/pkg/api/v1alpha1"
)

const (
	// The stack scripts remove the containers carrying this label: Compose does not know them.
	deploymentLabel = "ai-build.published-agent"
	projectLabel    = "ai-build.project"
	// The registry re-applies a Deployment on every resync: an unchanged one keeps its running container.
	specHashLabel = "ai-build.spec-hash"
	// The container's own LLM key: every other key of the agent is revoked once it answers.
	llmKeyLabel = "ai-build.llm-key-id"
)

// workload is what the adapter starts for one Deployment.
type workload struct {
	name string
	// The agent's registry name: whoever calls it finds its token under this name.
	agent     string
	host      string
	image     string
	env       map[string]string
	endpoints []v1alpha1.AgentEndpoint
	config    deploymentConfig
}

// hostOf is the name under which the agent answers on the runtime network.
func hostOf(deploymentName string) string {
	return "agent-" + deploymentName
}

func (w workload) endpointURLs() []v1alpha1.DeploymentEndpoint {
	var endpoints []v1alpha1.DeploymentEndpoint
	for _, endpoint := range w.endpoints {
		path := endpoint.Path
		if !strings.HasPrefix(path, "/") {
			path = "/" + path
		}
		endpoints = append(endpoints, v1alpha1.DeploymentEndpoint{
			Protocol: endpoint.Protocol,
			URL:      fmt.Sprintf("http://%s:%d%s", w.host, endpoint.Port, path),
		})
	}
	return endpoints
}

// specHash tells whether a running container still matches the Deployment. It leaves out the secrets: an unchanged
// Deployment keeps its container, and the secrets it was given.
func (w workload) specHash(runtime runtimeConfig) (string, error) {
	return hashOf(w.containerSpec(runtime, w.env, nil))
}

// startedSpec is the spec of a new container: the Deployment's, its secrets added.
func (w workload) startedSpec(runtime runtimeConfig, hash string, granted grant) map[string]any {
	env := map[string]string{}
	maps.Copy(env, w.env)
	maps.Copy(env, granted.env)
	labels := map[string]string{specHashLabel: hash}
	if granted.keyID != "" {
		labels[llmKeyLabel] = granted.keyID
	}
	return w.containerSpec(runtime, env, labels)
}

// containerSpec hardens every agent the same way: non-root (image user), read-only root, no capability.
func (w workload) containerSpec(runtime runtimeConfig, env, extraLabels map[string]string) map[string]any {
	labels := map[string]string{deploymentLabel: w.name, projectLabel: runtime.Project}
	maps.Copy(labels, extraLabels)
	return map[string]any{
		"Image":        w.image,
		"Env":          envList(env),
		"ExposedPorts": exposedPorts(w.endpoints),
		"Labels":       labels,
		"HostConfig": map[string]any{
			"ReadonlyRootfs": true,
			"CapDrop":        []string{"ALL"},
			"SecurityOpt":    []string{"no-new-privileges:true"},
			"Tmpfs":          tmpfs(w.config.Tmpfs),
			"Mounts":         mounts(w.config.Mounts),
			"NetworkMode":    runtime.Network,
		},
		"NetworkingConfig": map[string]any{
			"EndpointsConfig": map[string]any{runtime.Network: map[string]any{"Aliases": []string{w.host}}},
		},
	}
}

func hashOf(spec map[string]any) (string, error) {
	encoded, err := json.Marshal(spec)
	if err != nil {
		return "", fmt.Errorf("encode container spec: %w", err)
	}
	sum := sha256.Sum256(encoded)
	return hex.EncodeToString(sum[:]), nil
}

func envList(env map[string]string) []string {
	list := make([]string, 0, len(env))
	for _, key := range slices.Sorted(maps.Keys(env)) {
		list = append(list, key+"="+env[key])
	}
	return list
}

func exposedPorts(endpoints []v1alpha1.AgentEndpoint) map[string]struct{} {
	ports := map[string]struct{}{}
	for _, endpoint := range endpoints {
		ports[fmt.Sprintf("%d/tcp", endpoint.Port)] = struct{}{}
	}
	return ports
}

func tmpfs(paths map[string]string) map[string]string {
	all := map[string]string{"/tmp": ""}
	maps.Copy(all, paths)
	return all
}

func mounts(volumes []volumeMount) []map[string]any {
	list := make([]map[string]any, 0, len(volumes))
	for _, volume := range volumes {
		mount := map[string]any{"Type": "volume", "Source": volume.Volume, "Target": volume.Target, "ReadOnly": true}
		if volume.Subpath != "" {
			mount["VolumeOptions"] = map[string]any{"Subpath": volume.Subpath}
		}
		list = append(list, mount)
	}
	return list
}
