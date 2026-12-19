---
paths:
  - "packages/agent-deployer/**"
---

# Archétype go-service : binaire Go

Le seul usage de Go : les agent deployers, un code commun à tous les runtimes. Le reste du backend est en TypeScript.

```
cmd/<package>/main.go     racine de composition : lit la configuration, assemble les dossiers de internal/
internal/<dossier>/       une responsabilité (contrat, cœur, runtime, client d'un système), avec ses tests
go.mod, go.sum            versions de Go et des dépendances épinglées, tous deux commités
```

## Règles

- Le cœur (`internal/deployer`) ne dépend d'aucun runtime ni système que par ses interfaces ; un
  nouveau runtime est un nouveau dossier, le cœur ne change pas.
- Une dépendance tirée d'un fork passe par un `replace` épinglé sur un commit, retiré dès que le changement est
  publié en amont.
- `gofmt`, `go vet` et `go test ./...` passent sans erreur.
- Une erreur se renvoie avec son contexte (`fmt.Errorf("…: %w", err)`), jamais ignorée ; pas de `panic` hors de
  `main`.
- Taille des fichiers : 300 lignes, 500 pour un fichier de test.
