# Instructions

## Échanges

- Une question à la fois. Réponses honnêtes, esprit critique.
- Court : la réponse d'abord, rien qui n'ait été demandé. Vaut aussi pour les ADR, les specs et les règles.
- Mots simples ; termes techniques en anglais tels quels, aucun vocabulaire inventé.
- Explique un écart, une option ou une décision par un exemple concret déroulé pas à pas (« Paul crée l'agent support RH »), avec un schéma ASCII (`┌─┐│└┘`, `──▶`), 100 colonnes max, jamais de Mermaid. Diagramme à conserver : dans le modèle C4 (`design/architecture/workspace.json`, skill `c4-design`).

## Choix techniques

- Point d'entrée : `design/vision.md`. Un besoin hors de son périmètre se signale avant d'écrire.
- La vision reste fonctionnelle et générale : ce que fait la plateforme et chacun de ses outils (assistant,
  factory, évaluation, déploiement), jamais un détail de fonctionnement (règle de publication, choix de
  groupes…) ni une technologie, un format ou un protocole (ni YAML, ni MCP, ni Docker Agent). Le détail
  va dans la roadmap et les épiques, le technique dans `design/architecture/`.
- Runtime : Docker Agent seul. Capacités natives d'abord, en citant la page de sa documentation ; version épinglée.
- Systèmes extérieurs par standards seulement : LLM par API compatible Anthropic (Messages) ou OpenAI (Chat Completions), outils MCP (HTTP streamable) choisis dans le registre MCP.
- Outils natifs de Docker Agent (`shell`, `filesystem`…) autorisés par défaut dans un YAML produit ; un agent produit ne tourne que dans un conteneur isolé (sandbox), jamais sur l'hôte.
- Backend en TypeScript (archétype `domain-service`), sauf quand une bibliothèque Go impose Go (registre d'agents bâti sur agentregistry) et pour les agent deployers (Go, un code commun à tous les runtimes).

## Architecture (`design/architecture/`)

- Modèle C4 en JSON (`workspace.json`), écrit, validé et rendu en `workspace.html` par le skill `c4-design` (plugin `c4-architecture`, scope projet). Un ADR par fichier Markdown dans `decisions/`, au format du skill `c4-adr`. Modèle, ADR et rapports de drift s'écrivent en anglais, même si l'échange est en français.
- Une décision qui change ne se réécrit pas : un nouvel ADR remplace l'ancien (`superseded`), skill `c4-adr`. Seule exception, sur demande explicite de l'utilisateur : compacter les ADR (fusion des remplacés, renumérotation), skill `compact-adrs`. Écarts modèle ↔ code et ADR ↔ modèle : skill `c4-drift`.

## Code

- Tout en anglais (identifiants, fichiers, dossiers, scripts npm, services Docker, images, commits, commentaires), doc comprise (`README.md`, `docs/`) et `design/` (vision, roadmap, specs, scénarios, ADR, modèle C4). Nos échanges restent en français.
- `README.md` est la page de présentation du projet (marketing) ; la doc développeur est dans `docs/development.md`.
- Le code fait foi : un commentaire dit seulement le *pourquoi* (contrainte, choix non évident), jamais le *quoi* ni le *comment* que le code révèle. Il est autoportant : compréhensible sans ouvrir un autre document.
- Aucune référence aux ADR (ADR-…, H…, X…, R…, P…) ni dans les commentaires, ni dans les messages renvoyés (erreurs, logs, réponses d'API, sorties de scripts).
- Jamais de mention de Claude ni de Claude Code (`Co-Authored-By`, « Generated with ») dans les commits, PR, issues et commentaires.
- Commande récurrente : script dans `package.json` ; au-delà d'une ligne, logique dans `scripts/`. Un script utilisé par un seul skill va dans `.claude/skills/<skill>/scripts/`, un hook Claude Code dans `.claude/hooks/` ; un script obsolète (aucun appelant) se supprime.
- Non-régression : passage ciblé pendant le travail (`npm run stack:verify -- <épique>`, puis `stack:verify:failed`), scénarios API seulement ; un seul passage complet, quand le ciblé est vert, à la clôture d'une épique ou à la demande. La CI (`npm run ci:check`, `npm run ci:stack`) passe tout : scénarios complets, `@slow` et preuves navigateur `@e2e`.
- Avant d'ajouter une fonction : chercher par intention dans le package (synonymes, couche équivalente, fichier hérité) si elle existe déjà. Annoncer les candidats trouvés.
