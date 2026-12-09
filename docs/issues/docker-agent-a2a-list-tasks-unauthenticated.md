# Issue to open on docker/docker-agent

English text, ready to paste into an issue of the upstream repository. On our side, we wait for a released version
that fixes the defect. Until then, the 4 `@e2e` chat scenarios that reload the history fail (names as in the
French specs):

- « Marie relit une conversation archivée » ;
- « Marie désarchive une conversation, qui revient dans la liste » ;
- « Marie rouvre une conversation depuis la page » ;
- « Une longue conversation revient entière ».

---

**Title:** `serve a2a`: `ListTasks` always fails with `unauthenticated` when `--auth-token` is set

## Summary

With `docker agent serve a2a --auth-token <token>`, a client presenting the right bearer token can send messages
(`SendMessage`, `SendStreamingMessage`), but `ListTasks` always answers `UNAUTHENTICATED`. The bearer middleware
checks the token but never sets a user on the A2A call context, and the SQLite task store refuses to list tasks for
an empty user. A client therefore cannot reload the history of a conversation by `contextId`.

## Version

Built from `main` at `v1.165.0-65-gefecb52b4` (`efecb52b4`, 2026-11-26), with `github.com/a2aproject/a2a-go/v2 v2.6.0`.

## Steps to reproduce

1. Start the server:

   ```sh
   docker agent serve a2a agent.yaml --listen 0.0.0.0:8080 --auth-token secret --session-db /data/session.db
   ```

2. Send a message with the token: it succeeds and returns a task with a `contextId`.
3. List the tasks of that context with the same token:

   ```sh
   curl -s http://localhost:8080/invoke \
     -H 'Authorization: Bearer secret' -H 'A2A-Version: 1.0' -H 'Content-Type: application/json' \
     -d '{"jsonrpc":"2.0","id":1,"method":"ListTasks","params":{"contextId":"<contextId>","pageSize":10}}'
   ```

## Expected

The tasks of the context, created by the same authenticated client.

## Actual

```json
{"jsonrpc":"2.0","id":1,"error":{"code":-31401,"message":"failed to list tasks: unauthenticated",
 "data":[{"@type":"type.googleapis.com/google.rpc.ErrorInfo","domain":"a2a-protocol.org","reason":"UNAUTHENTICATED"}]}}
```

The `contextId` makes no difference: the call is refused before any lookup.

## Analysis

- `pkg/a2a/server.go`: `bearerAuthMiddleware` wraps `httpsec.BearerAuth(token)`. It rejects a wrong token, but does not
  attach any identity to the request.
- `pkg/a2a/server.go:176`: the task store is built with `a2asrv.NewTaskStoreAuthenticator()`. It returns
  `callCtx.User.Name`, which is empty since nothing sets `CallContext.User` for incoming requests. The only
  assignment, at `server.go:232`, is for abandoned tasks.
- `pkg/a2a/a2astore/tasks.go`, `List`: `if user == "" || err != nil { return nil, a2a.ErrUnauthenticated }`.
  `Create` and `Update` accept the empty user, so tasks are stored with the owner `""` and can never be listed.

## Suggested fix

When `--auth-token` is set and the token matches, set a stable user on the call context, for example with a
`CallInterceptor` that assigns `callCtx.User` a fixed name such as `bearer`. `ListTasks` then returns the tasks
created with that token. Without `--auth-token`, keep the current behaviour or use a fixed anonymous user, consistently
for `Create`, `Get` and `List`.
