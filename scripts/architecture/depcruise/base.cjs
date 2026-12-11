const { lstatSync } = require('node:fs');
const { join } = require('node:path');

// dependency-cruiser runs from the package folder: paths are relative to it.
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
    forbidden: [
        {
            name: 'no-circular',
            severity: 'error',
            comment: 'Dépendance circulaire : extraire la partie commune dans un module que les deux importent, ou inverser la dépendance par un port.',
            from: {},
            to: { circular: true }
        },
        {
            name: 'no-unresolvable',
            severity: 'error',
            comment: 'Import introuvable : chemin faux, extension .ts/.tsx manquante, ou dépendance absente du package.json du package.',
            from: {},
            to: { couldNotResolve: true }
        },
        {
            name: 'no-cross-package',
            severity: 'error',
            comment:
                "Chaque package est déployé seul : il n'importe jamais le code d'un autre package. Partager un contrat passe par un artefact généré (OpenAPI), pas par un import.",
            from: {},
            to: { path: '^\\.\\./' }
        },
        {
            name: 'no-production-to-test',
            severity: 'error',
            comment: "Le code de production n'importe pas le code de test : déplacer l'élément partagé dans src/.",
            from: { path: '^src/' },
            to: { path: '^(test|e2e)/' }
        }
    ],
    options: {
        doNotFollow: { path: 'node_modules' },
        // A git worktree may link node_modules to the main checkout's: resolved to their real path, its dependencies
        // would look like imports of another package. Elsewhere links are resolved, so that a package linked into
        // node_modules is still seen as another package.
        preserveSymlinks: lstatSync(join(__dirname, '../../../node_modules')).isSymbolicLink(),
        tsPreCompilationDeps: true,
        enhancedResolveOptions: {
            extensions: ['.ts', '.tsx', '.js', '.mjs'],
            exportsFields: ['exports'],
            conditionNames: ['import', 'browser', 'node', 'default']
        }
    }
};
