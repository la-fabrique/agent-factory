---
paths:
  - "packages/factory-ui/**"
  - "packages/evaluator-ui/**"
---

# Archétype web-app : feature slices

Le code est découpé par fonctionnalité vue par l'utilisateur, avec trois couches qui ne dépendent que vers le bas.

```
src/
├─ main.tsx                     point d'entrée
├─ app/                         routeur, providers (session), mise en page globale : câblage seulement
├─ features/<feature>/
│   ├─ ui/                      composants de la fonctionnalité
│   ├─ model/                   hooks et état (brouillon, chargement), testables sans navigateur
│   └─ index.ts                 API publique (la page exportée au routeur)
└─ shared/
    ├─ api/                     client HTTP : seul endroit où fetch est appelé ; types du contrat
    ├─ ui/                      composants purement présentationnels (Choice, Steps, ConfirmDialog…)
    └─ model/                   libellés, formatage, types métier partagés, session

   app ──▶ features ──▶ shared          une feature n'importe pas l'intérieur d'une autre
```

## Où mettre le code

| Je veux… | Je l'écris dans… |
|---|---|
| un écran ou un parcours | `src/features/<feature>/`, branché sur une route dans `src/app/` |
| un appel à l'API | une fonction de `src/shared/api/`, appelée depuis un hook de `model/` |
| une logique d'état non triviale | un hook dans `features/<feature>/model/`, pas dans le composant |
| un composant réutilisé par deux features | `src/shared/ui/`, sans appel à l'API ni accès à la session |
| un libellé, un formatage | `src/shared/model/` |

## Règles vérifiées

- dependency-cruiser (`scripts/architecture/depcruise/web-app.cjs`) : `shared-does-not-depend-on-features`, `features-do-not-depend-on-app`, `feature-public-api`, `shared-ui-is-presentational`.
- Biome : `fetch` interdit hors de `src/shared/api/` (override de `biome.json` sur `packages/*-ui/` : une web-app se nomme `<nom>-ui`).
