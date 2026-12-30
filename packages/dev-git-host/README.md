# dev-git-host

Simulated git host, for the scenarios only: it holds the repositories of the company, at
`https://git.dev.internal/company/<name>`, behind the part of GitHub's API the factory calls (`/api/v3/`, as on GitHub
Enterprise Server). Each one opens to its own token only. Any other address leads to no repository (404).

At start, it makes its certificate and writes it to `/certificates/git-host.pem`, which its clients must trust.

Control routes, on port 8080:

- `GET /health`;
- `PUT /backup-repositories/<name>`: an empty repository, `{ "token": "<the token that opens it>" }`;
- `GET /backup-repositories/<name>`: `{ "defaultBranch", "branches": { "<branch>": { "<path>": "<base64>" } }, "pullRequests" }`;
- `PATCH /backup-repositories/<name>`: adds `files` (`{ "<path>": "<base64>" }`) to the `branch`, the default one
  without it, created from the default one when missing; changes the `token`, or stops answering (`silent`);
- `POST /backup-repositories/<name>/merge`: merges the pull request of the branch `{ "head": "<branch>" }`;
- `DELETE /backup-repositories`: no repository any more.
