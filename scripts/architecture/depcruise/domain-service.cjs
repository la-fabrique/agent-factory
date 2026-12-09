const base = require('./base.cjs');

// Node modules without I/O, so allowed in the domain and the shared core.
const PURE_CORE = '^(node:)?(crypto|assert|assert/strict|util|buffer)$';
// Infrastructure libraries and Node modules that spawn processes or do I/O: adapters and composition root only.
const INFRA = [
    '^node_modules/(pg|better-sqlite3|fastify|@fastify/[^/]+|undici|jose|openid-client|openai|@modelcontextprotocol/[^/]+|yaml|@opentelemetry/[^/]+)/',
    '^(node:)?(child_process|fs|fs/promises|http|https|net|os)$'
];

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
    ...base,
    forbidden: [
        ...base.forbidden,
        {
            name: 'domain-is-pure',
            severity: 'error',
            comment:
                "Le domaine n'importe que son propre domaine et src/shared/ : aucune bibliothèque, aucune entrée-sortie. Besoin d'une donnée extérieure : la passer en paramètre depuis le cas d'usage.",
            from: { path: '^src/modules/([^/]+)/domain/' },
            to: { pathNot: ['^src/modules/$1/domain/', '^src/shared/', PURE_CORE] }
        },
        {
            name: 'application-uses-ports',
            severity: 'error',
            comment:
                "Un cas d'usage ne connaît pas les adapters ni les bibliothèques d'infrastructure : déclarer une interface dans src/modules/<module>/application/ports.ts, l'implémenter dans src/modules/<module>/adapters/, la câbler dans src/main.ts.",
            from: { path: '^src/modules/([^/]+)/application/' },
            to: { pathNot: ['^src/modules/$1/(application|domain)/', '^src/shared/', '^src/modules/[^/]+/index\\.ts$', PURE_CORE] }
        },
        {
            name: 'shared-is-pure',
            severity: 'error',
            comment: "src/shared/ est le noyau partagé pur : il n'importe aucun module métier, aucune surface d'API ni aucune bibliothèque.",
            from: { path: '^src/shared/' },
            to: { pathNot: ['^src/shared/', PURE_CORE] }
        },
        {
            name: 'module-public-api',
            severity: 'error',
            comment:
                "Un module n'utilise un autre module que par son src/modules/<module>/index.ts. Exporter l'élément voulu depuis cet index, ou le descendre dans src/shared/ s'il est vraiment commun.",
            from: { path: '^src/modules/([^/]+)/' },
            to: { path: '^src/modules/[^/]+/', pathNot: ['^src/modules/$1/', '^src/modules/[^/]+/index\\.ts$'] }
        },
        {
            name: 'modules-ignore-api',
            severity: 'error',
            comment:
                "Le métier ne connaît pas ses surfaces d'exposition : src/modules/ n'importe rien de src/api/. Une route ou un tool appelle un cas d'usage, jamais l'inverse.",
            from: { path: '^src/modules/' },
            to: { path: '^src/api/' }
        },
        {
            name: 'api-uses-module-public-api',
            severity: 'error',
            comment:
                "Une surface d'API (REST, MCP) n'utilise un module que par son src/modules/<module>/index.ts : exporter le cas d'usage voulu depuis cet index.",
            from: { path: '^src/api/' },
            to: { path: '^src/modules/', pathNot: '^src/modules/[^/]+/index\\.ts$' }
        },
        {
            name: 'api-surfaces-independent',
            severity: 'error',
            comment:
                "REST et MCP sont deux surfaces indépendantes : chacune n'importe que son dossier et src/api/http/ (serveur commun). Un comportement commun aux deux est un cas d'usage, dans src/modules/.",
            from: { path: '^src/api/([^/]+)/' },
            to: { path: '^src/api/', pathNot: ['^src/api/$1/', '^src/api/http/index\\.ts$'] }
        },
        {
            name: 'infrastructure-in-adapters',
            severity: 'error',
            comment:
                "Les bibliothèques d'infrastructure (base, HTTP, OIDC, client LLM, MCP, YAML, OpenTelemetry) et les modules Node d'entrée-sortie (child_process, fs, http…) ne s'utilisent que dans src/modules/<module>/adapters/, src/api/ (surfaces d'exposition) ou src/main.ts (câblage). Ailleurs : passer par un port.",
            from: { path: '^src/', pathNot: ['^src/modules/[^/]+/adapters/', '^src/api/', '^src/main\\.ts$'] },
            to: { path: INFRA }
        },
        {
            name: 'configuration-in-main',
            severity: 'error',
            comment:
                "Seule la racine de composition (src/main.ts) lit la configuration : un module reçoit ses paramètres à la construction de ses adapters, il n'importe pas src/config.ts.",
            from: { path: '^src/', pathNot: '^src/main\\.ts$' },
            to: { path: '^src/config\\.ts$' }
        }
    ]
};
