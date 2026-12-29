# dev-git-host

Simulated git host, for the scenarios only: it serves Paul's repository at `https://git.dev.internal/paul/agents.git`,
with git's own server (`git http-backend`). The same repository answers over http, so that a client that must not read
it that way has something to read. Any other address leads to no repository (404).

At start, it makes its certificate and writes it to `/certificates/git-host.pem`, which its clients must trust.

Control routes, on port 8080:

- `GET /health`;
- `PUT /repository`: replaces Paul's repository, `{ "defaultBranch": "main", "branches": { "main": { "<path>": "<base64>" } } }`,
  or makes it unreadable, `{ "state": "private" | "silent" }`;
- `DELETE /repository`: no repository any more, and no request received;
- `GET /requests`: `{ "count": 0 }`, the git requests received since the last `DELETE /repository`.
