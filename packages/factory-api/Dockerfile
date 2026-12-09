# Built by scripts/docker-agent-build.sh: the Docker Agent that runs the definitions checks them.
FROM ai-build-docker-agent:dev AS docker-agent

FROM node:24.11-alpine
# Docker Agent's eval builds and runs each evaluation case with the docker CLI.
RUN apk add --no-cache docker-cli
COPY --from=docker-agent /docker-agent /usr/local/bin/docker-agent
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY bin ./bin
RUN mkdir /definitions && chown node /definitions
USER node
ENV DOCKER_AGENT_BINARY=/usr/local/bin/docker-agent DEFINITIONS_DIR=/definitions PORT=8080 \
    EVALUATION_CONTAINER_RUNTIME=/app/bin/evaluation-container-runtime.sh
EXPOSE 8080
CMD ["node", "src/main.ts"]
