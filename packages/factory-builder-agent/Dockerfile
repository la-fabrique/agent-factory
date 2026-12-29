# Built by scripts/docker-agent-build.sh at a pinned commit: the AG-UI server is not in a Docker release yet.
FROM ai-build-docker-agent:dev AS docker-agent

# The assistant, served over AG-UI to the company's chat.
FROM debian:bookworm-slim
# HTTPS to the real LLM and to the git repositories; git and jq for the command that reads them.
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates git jq && rm -rf /var/lib/apt/lists/* \
    && groupadd -g 1000 docker-agent && useradd -u 1000 -g docker-agent -M -s /usr/sbin/nologin docker-agent
COPY --from=docker-agent /docker-agent /docker-agent
COPY bin/read-agent-folder /usr/local/bin/read-agent-folder
COPY factory-builder-agent.yaml /agents/factory-builder-agent.yaml
# One skill per build step, loaded by Docker Agent from the home of the user it runs as.
COPY skills/ /home/docker-agent/.agents/skills/
USER docker-agent
ENV TELEMETRY_ENABLED=false
# serve ag-ui has no native environment variable for its token, hence the shell and --auth-token: the chat reads the
# same token in the vault. The YAML cannot opt in to the autonomous safety, only --safety can.
# The endpoint alone exports nothing: Docker Agent sends its OpenTelemetry traces only with --otel.
# It fixes service.name and names the span after the agent's key in the YAML, often "root": only a resource attribute
# tells the agents apart. It comes last, so that it wins over the same key in OTEL_RESOURCE_ATTRIBUTES.
ENTRYPOINT ["/bin/sh", "-c", "export OTEL_RESOURCE_ATTRIBUTES=\"${OTEL_RESOURCE_ATTRIBUTES:+$OTEL_RESOURCE_ATTRIBUTES,}agent_factory.agent.name=factory-builder-agent\"; exec /docker-agent serve ag-ui /agents/factory-builder-agent.yaml --listen 0.0.0.0:8084 --safety autonomous --auth-token \"$FACTORY_BUILDER_AGENT_TOKEN\" ${OTEL_EXPORTER_OTLP_ENDPOINT:+--otel} --session-db /data/session.db --working-dir /work --data-dir /data --cache-dir /data/cache --config-dir /data/config"]
