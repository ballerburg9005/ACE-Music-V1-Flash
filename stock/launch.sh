#!/usr/bin/env bash
# Launch the installed stock Flash runtime, independently of the caller's Python.
set -eu
script_dir=$(cd -- "$(dirname -- "$0")" && pwd)
base="${ACE_FLASH_DIR:-/mnt/2/ACE-Flash}"
cd -- "$base"
bin="$PWD/.local/bin/acemusic"
if [[ ${1:-} == --original ]]; then
    bin="$bin.original"
    shift
fi
[[ -x "$bin" ]] || { echo "Missing installed executable: $bin" >&2; exit 1; }
mkdir -p tmp .cache songs
# Keep a system PATH and the user's uv location, excluding Conda and Python overrides.
clean=(/usr/bin/env -i HOME="$PWD" USER="${USER:-$(id -un)}" LANG=C.UTF-8
    PATH="$PWD/.local/bin:$HOME/.local/bin:/usr/local/bin:/usr/bin:/bin"
    TMPDIR="$PWD/tmp" XDG_CACHE_HOME="$PWD/.cache" XDG_DATA_HOME="$PWD/.local/share"
    UV_CACHE_DIR="$PWD/.cache/uv" HF_HOME="$PWD/.cache/huggingface"
    PYTHONFAULTHANDLER=1 RUST_BACKTRACE=1)
for key in ACE_STOCK_LM CUDA_VISIBLE_DEVICES NVIDIA_VISIBLE_DEVICES XDG_RUNTIME_DIR; do
    if [[ -v "$key" ]]; then clean+=("$key=${!key}"); fi
done
echo "Testing $bin outside Conda"
"${clean[@]}" "$bin" --version
if [[ ${1:-} == --check ]]; then
    df -h / "$PWD"
    "${clean[@]}" "$bin" hardware
    exit
fi
for folder in lm dit decoder; do
    [[ -d "models/$folder" ]] || { echo "Check $PWD/models/$folder before starting." >&2; exit 1; }
done
echo "Starting BF16 service in $PWD"
exec "${clean[@]}" /usr/bin/python3 "$script_dir/unified.py" "$bin" serve --models "$PWD/models" --out "$PWD/songs" --precision bf16 "$@"
