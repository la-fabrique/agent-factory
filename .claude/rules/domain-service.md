---
paths:
  - "packages/factory-api/**"
---

# Archétype domain-service : surfaces d'API et hexagone par module métier

Archétype des API (TypeScript). Deux racines séparent ce qui expose le service de ce qu'il fait : `api/` (les surfaces d'exposition : REST pour une UI, MCP pour un agent) et `modules/` (le métier, découpé par module, puis en hexagone : le domaine au centre, les cas d'usage autour, les adapters sortants à l'extérieur). Les dépendances vont toujours vers le centre.

```
src/
├─ main.ts                      racine de composition : lit la configuration, crée les clients,
│                               construit les adapters, les passe aux cas d'usage, branche les surfaces
├─ shared/                      noyau partagé pur (type Json, erreurs de base)
├─ api/                         surfaces d'exposition (adapters entrants)
│   ├─ http/                    serveur HTTP commun, dispatch, /health
│   ├─ rest/                    routes /api/* ; index.ts : handlers exportés
│   └─ mcp/                     serveur MCP /mcp et ses tools ; index.ts : handler exporté
└─ modules/
    └─ <module>/
        ├─ domain/              règles métier pures : aucune bibliothèque, aucune entrée-sortie
        ├─ application/         cas d'usage ; ports.ts : interfaces des dépendances extérieures
        ├─ adapters/            implémentations des ports (base, LLM, registre, Docker Agent)
        └─ index.ts             API publique du module, seul point d'entrée depuis api/ et les autres modules

   api/rest, api/mcp ──▶ modules/<module>/index.ts ──▶ application ──▶ domain ──▶ shared
                                         adapters ──── implémente ports.ts ──┘
```

## Où mettre le code

| Je veux… | Je l'écris dans… |
|---|---|
| une règle métier (calcul, validation, transition d'état) | `src/modules/<module>/domain/` + test sans base de données |
| un enchaînement (lire, décider, écrire, tracer) | `src/modules/<module>/application/` |
| accéder à la base, au LLM, au registre, au réseau | un port dans `application/ports.ts`, son implémentation dans `adapters/` |
| lancer un agent produit (conteneur, sandbox) | un adapter dans `adapters/`, derrière un port : le domaine ne lance aucun process |
| une route REST | `src/api/rest/<ressource>-routes.ts`, qui appelle un cas d'usage, exportée par `src/api/rest/index.ts` |
| un tool MCP | `src/api/mcp/`, qui appelle un cas d'usage |
| un comportement commun à REST et MCP | un cas d'usage dans `src/modules/`, appelé par les deux surfaces |
| un paramètre de configuration | `src/main.ts`, passé au constructeur de l'adapter ou du handler |
| utiliser un module | ce que son `index.ts` exporte, rien d'autre |

## Règles vérifiées (dependency-cruiser, `scripts/architecture/depcruise/domain-service.cjs`)

- `domain-is-pure` : `domain/` n'importe que son propre domaine, `src/shared/` et des modules Node sans entrée-sortie (`crypto`, `assert`, `util`, `buffer`).
- `application-uses-ports` : `application/` n'importe ni `adapters/` ni bibliothèque d'infrastructure.
- `shared-is-pure` : `src/shared/` n'importe ni module métier, ni surface d'API, ni bibliothèque.
- `module-public-api` : un module n'importe un autre module que par son `index.ts`.
- `modules-ignore-api` : `src/modules/` n'importe rien de `src/api/`.
- `api-uses-module-public-api` : `src/api/` n'importe un module que par son `index.ts`.
- `api-surfaces-independent` : `rest/` et `mcp/` ne s'importent pas entre elles ; seul `src/api/http/index.ts` leur est commun.
- `infrastructure-in-adapters` : les bibliothèques de la liste `INFRA` (base, HTTP, OIDC, client LLM, MCP, YAML, OpenTelemetry) et les modules Node d'entrée-sortie (`child_process`, `fs`, `http`, `net`, `os`…) seulement dans `modules/<module>/adapters/`, `api/` et `main.ts`.
- `configuration-in-main` : seul `src/main.ts` importe `src/config.ts`.

Tests : chaque règle du domaine et chaque cas d'usage a un test `node --test` qui tourne sans base, avec des adapters en mémoire. Les parcours HTTP et base de données sont couverts par les scénarios Cucumber de `dev-test-agent`. Ce qu'un scénario ne peut pas provoquer (transaction coupée, deux services en même temps, contrat de vues) se teste sur un PostgreSQL jetable : `test/postgres-*.test.ts`, sautés sans `TEST_DATABASE_URL`, lancés par `npm run factory-api:db-test`.

## Modèle C4

Chaque surface (`src/api/rest`, `src/api/mcp`) et chaque module métier (`src/modules/<module>`) est un component du container. `src/api/http` et `src/shared`, sans component, sont rattachés par `code.transverse`.
