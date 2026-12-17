FROM node:24.11-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
RUN mkdir /evaluations && chown node /evaluations
USER node
ENV EVALUATIONS_DIR=/evaluations PORT=8080
EXPOSE 8080
CMD ["node", "src/main.ts"]
