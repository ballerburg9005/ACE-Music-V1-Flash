#!/bin/sh
# Use Flash's existing CUDA environment with the matching fork LM source.
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
export PYTHONPATH="$root"
export PYTHONNOUSERSITE=1
exec "$ACE_REMIX_PYTHON" -P "$@"
