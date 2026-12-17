#!/bin/sh
# The container runtime Docker Agent's eval calls: the docker CLI, but each evaluated agent runs like a published one.
# eval bind-mounts the agent's folder from a host path the evaluator does not have, joins the default network, where the
# agent reaches neither the LLM nor the company's MCP servers, and runs privileged. Here the folder comes from the
# definitions volume, read-only, on the agents network, without any privilege.
#   DEFINITIONS_DIR     where the evaluator sees the definitions volume
#   DEFINITIONS_VOLUME  the name of that volume for Docker
#   EVALUATION_NETWORK  the network of the published agents
set -eu

if [ "${1:-}" != run ]; then exec docker "$@"; fi
shift

# Folder of the definitions volume as a mount of its subpath; any other host path is refused.
mount_of() {
    source=${1%%:*}
    rest=${1#*:}
    target=${rest%%:*}
    subpath=${source#"$DEFINITIONS_DIR"/}
    if [ "$subpath" = "$source" ] || [ -z "$subpath" ]; then
        echo "evaluation: host path $source refused, only folders of $DEFINITIONS_DIR are mounted" >&2
        exit 1
    fi
    echo "type=volume,src=$DEFINITIONS_VOLUME,volume-subpath=$subpath,dst=$target,readonly"
}

first=1
expects=''
# After the image, every argument is the agent's: a question may well read "-v".
image_seen=0
for arg do
    if [ "$first" = 1 ]; then
        set -- run --network "$EVALUATION_NETWORK" --cap-drop ALL --security-opt no-new-privileges --read-only \
            --tmpfs /tmp --tmpfs /root --tmpfs /working_dir
        first=0
    fi
    if [ "$image_seen" = 1 ]; then set -- "$@" "$arg"; continue; fi
    case "$expects" in
    volume) set -- "$@" --mount "$(mount_of "$arg")"; expects=''; continue ;;
    value) set -- "$@" "$arg"; expects=''; continue ;;
    esac
    case "$arg" in
    --privileged) ;;
    -v | --volume) expects=volume ;;
    --name | -e | --env | --entrypoint) set -- "$@" "$arg"; expects=value ;;
    -*) set -- "$@" "$arg" ;;
    *) set -- "$@" "$arg"; image_seen=1 ;;
    esac
done
exec docker "$@"
