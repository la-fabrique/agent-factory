# Built by scripts/docker-agent-build.sh: the Docker Agent that runs the definitions checks them.
FROM ai-build-docker-agent:dev AS docker-agent

FROM node:24.11-alpine
COPY --from=docker-agent /docker-agent /usr/local/bin/docker-agent
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
RUN mkdir /definitions && chown node /definitions
USER node
ENV DOCKER_AGENT_BINARY=/usr/local/bin/docker-agent DEFINITIONS_DIR=/definitions PORT=8080
EXPOSE 8080
CMD ["node", "src/main.ts"]
