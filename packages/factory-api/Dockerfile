# The same version as the assistant's and the published agents' image: the Docker Agent that runs the definitions checks
# them.
FROM docker/docker-agent:1.174.0 AS docker-agent

FROM node:24.11-alpine
COPY --from=docker-agent /docker-agent /usr/local/bin/docker-agent
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
USER node
ENV DOCKER_AGENT_BINARY=/usr/local/bin/docker-agent PORT=8080
EXPOSE 8080
CMD ["node", "src/main.ts"]
