"""Restore a local backup only for the known broken DiT patch."""
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path


def recover(root):
    folder = root / ".local/bin"
    current = folder / "acemusic"
    backup = folder / "acemusic.original"
    for path in (current, backup):
        if path.is_symlink() or not path.is_file():
            raise SystemExit(f"Expected a regular file at {path}. Nothing changed.")
    original = backup.read_bytes()
    installed = current.read_bytes()
    if installed == original:
        print("Already identical to acemusic.original.")
        return
    # Compare against the erroneous substitution in memory only.
    expected, count = re.subn(rb'(name="steps"[^>]*?value=")15"', rb'\g<1>30\\"', original)
    if count != 1 or installed != expected:
        raise SystemExit("Different executable or edit. Nothing changed.")
    print("Confirmed extra byte in the DiT field. Testing backup…", flush=True)
    env = {"PATH":"/usr/local/bin:/usr/bin:/bin", "HOME":str(root), "LANG":"C.UTF-8"}
    with tempfile.TemporaryDirectory(dir=folder) as tmp:
        candidate = Path(tmp) / "acemusic"
        shutil.copy2(backup, candidate)
        if candidate.read_bytes() != original:
            raise SystemExit("Backup changed while reading. Nothing changed.")
        subprocess.run([candidate, "--version"], cwd=root, env=env, check=True, timeout=30)
        if current.read_bytes() != installed:
            raise SystemExit("Installation changed while testing. Nothing changed.")
        saved = Path(tempfile.mkdtemp(prefix="before-recovery-", dir=folder)) / "acemusic.broken"
        shutil.copy2(current, saved)
        os.replace(candidate, current)
        print(f"Restored original executable. Previous file preserved at {saved}")


if __name__ == "__main__":
    recover(Path(os.environ.get("ACE_FLASH_DIR", "/mnt/2/ACE-Flash")).resolve())
