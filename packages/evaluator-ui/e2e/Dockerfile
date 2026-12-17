# Image version must match @playwright/test pinned in package.json.
FROM mcr.microsoft.com/playwright:v1.65.1-noble
# Same layout as the repository: playwright.config.ts reads the epics from ../../design/epics (mounted by compose.yml).
WORKDIR /app/packages/evaluator-ui
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY playwright.config.ts ./
COPY e2e ./e2e
ENTRYPOINT ["npm", "run", "e2e", "--"]
