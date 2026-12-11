FROM node:24.11-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
USER node
# Docker lets an unprivileged user listen below 1024: the tool's address has no port, as the IT prepared it.
ENV PORT=80
EXPOSE 80
CMD ["node", "src/server.ts"]
