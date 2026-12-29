# dev-git-host

Simulated git host, for the scenarios only: it serves Paul's repository at `https://git.dev.internal/paul/agents.git`,
with git's own server (`git http-backend`). The same repository answers over http, so that a client that must not read
it that way has something to read. Any other address leads to no repository (404).

At start, it makes its certificate and writes it to `/certificates/git-host.pem`, which its clients must trust.

It also holds the repositories of the backups, at `https://git.dev.internal/company/<name>`, behind the part of GitHub's
API the factory calls (`/api/v3/`, as on GitHub Enterprise Server). Each one opens to its own token only.

Control routes, on port 8080:

- `GET /health`;
- `PUT /repository`: replaces Paul's repository, `{ "defaultBranch": "main", "branches": { "main": { "<path>": "<base64>" } } }`,
  or makes it unreadable, `{ "state": "private" | "silent" }`;
- `DELETE /repository`: no repository any more, and no request received;
- `GET /requests`: `{ "count": 0 }`, the git requests received since the last `DELETE /repository`;
- `PUT /backup-repositories/<name>`: an empty repository, `{ "token": "<the token that opens it>" }`;
- `GET /backup-repositories/<name>`: `{ "defaultBranch", "branches": { "<branch>": { "<path>": "<base64>" } }, "pullRequests" }`;
- `PATCH /backup-repositories/<name>`: adds `files` (`{ "<path>": "<base64>" }`) to the default branch, changes the
  `token`, or stops answering (`silent`);
- `POST /backup-repositories/<name>/merge`: merges the pull request of the branch `{ "head": "<branch>" }`;
- `DELETE /backup-repositories`: no repository of the backups any more.
