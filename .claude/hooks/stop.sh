#!/usr/bin/env bash
# Single safety net before the agent hands back, whatever tool wrote the files (Edit, Write or Bash).
# Exit code 2 hands stderr back to the agent. Only one retry: once relaunched by this hook (stop_hook_active), the
# agent hands back and the human gets the result through systemMessage.
set -uo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
active=$(node -e 'const i = JSON.parse(require("node:fs").readFileSync(0, "utf8")); console.log(i.stop_hook_active ? "1" : "0")')

failures=""
warnings=""

changed=$(git -C "$root" status --porcelain --untracked-files=all | cut -c4- | sed 's/.* -> //')

# Remaining errors are reported by check:changed.
while IFS= read -r file; do
    [ -f "$root/$file" ] || continue
    case "$file" in
        packages/*.ts | packages/*.tsx | packages/*.mjs) "$root/node_modules/.bin/biome" check --write "$root/$file" >/dev/null 2>&1 ;;
        packages/*.go) gofmt -w "$root/$file" >/dev/null 2>&1 ;;
    esac
done <<<"$changed"

# Only failing packages go back to the agent, to keep its context short.
only_failures() { awk '/^==> /{header=$0; next} /^  ✓/{next} /^ /{if (header != "") {print header; header=""}} {print}'; }
if ! out=$(node "$root/scripts/architecture/check.mjs" --changed 2>&1); then
    failures+="Vérifications d'architecture (npm run check:changed) :"$'\n'"$(echo "$out" | only_failures | head -n 120)"$'\n'
fi

# Files reserved to the human (permissions.deny in .claude/settings.json): an Edit(...) rule does not see Bash.
reserved=$(echo "$changed" | grep -E '(^|/)(architecture-baseline\.json|\.dependency-cruiser-known-violations\.json)$|^design/vision\.md$|^"?POC[^/]*\.md"?$' | tr '\n' ' ')
[ -n "$reserved" ] && warnings+="Fichiers réservés à l'humain modifiés depuis le dernier commit : $reserved"

# JSON on stdout is the only channel read when the hook exits with 0.
notify() { node -e 'console.log(JSON.stringify({ systemMessage: process.argv[1] }))' "$1"; }
done_sound() { (pw-play --volume 0.3 "$root/.claude/sounds/peon-travail-termine.mp3" >/dev/null 2>&1 &); }

if [ -z "$failures" ]; then
    [ -n "$warnings" ] && notify "$warnings"
    done_sound
    exit 0
fi
if [ "$active" = "1" ]; then
    notify "Vérifications toujours en échec à la fin de la tâche : $(echo "$failures" | head -n 20) $warnings"
    done_sound
    exit 0
fi
printf "Vérifications en échec : corriger avant de terminer (ne pas modifier les listes de référence).\n%s%s\n" "$failures" "$warnings" >&2
exit 2
