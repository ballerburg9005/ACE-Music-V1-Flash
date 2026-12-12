# Stock Flash tools

These work with the installed ACE Music V1 Flash UI. No server patch, proxy, new models or Python environment.

## Dancecore experiment

Open bookmark.html locally from this folder. Drag **ACE Dancecore** to your bookmarks toolbar. With the stock page open, use the bookmark to open Advanced settings and add the switch. After a refresh, use the bookmark again. Alternatively install dancecore.user.js in a userscript manager for automatic insertion on the stock loopback address.

Try the same caption, lyrics, duration and seed twice. Change only the switch. Music uses 1.15 instead of the stock 1.20 repetition penalty, retaining the existing window (50 by default). This modestly reduces suppression of recent token repeats. It may help a riff recur or make loops worse. Listen for repeated stutters and a static arrangement. It cannot force a genre, a regular kick, or specific transitions. The Music stage is skipped when you generate only a score. Repetition control is disabled at zero window.

Switch off to restore the prior penalty. Changing the penalty manually, recalling different sampling settings or clicking Reset can supersede the switch. Stock Reset restores all stock sampling values. No settings are persisted by the switch.

## Launch diagnostics

Run `bash stock/launch.sh` from the checkout. Defaults to /mnt/2/ACE-Flash. Set ACE_FLASH_DIR to use another installation. The script passes a clean environment to the stock executable. It excludes Conda, system Python overrides, custom library paths and OpenSSL settings, retains device selection, and sets Python fault reporting. It also excludes custom proxy and authentication variables. Intended for a fully installed local service. It does not edit any binary, models or songs.

Use `bash stock/launch.sh --check` for version, disk space and hardware checks without starting the service. If you have a known-good executable backed up as .local/bin/acemusic.original, use `bash stock/launch.sh --original` to try that file in place without overwriting anything. Do not run two copies at once. A successful check does not test model loading.

Run `python -m unittest discover -s stock` from the repository root. The form test needs Playwright, Chromium on PATH and PyYAML.

### Recover from the previous DiT binary edit

Stop the service and run python3 stock/recover.py from the checkout. It checks the installed executable byte for byte against the known erroneous edit of the original backup. It refuses unrelated files. It tests a copy of the backup with --version, keeps the damaged executable in a separate directory, then replaces the installed executable with a fresh copy of the backup. No models, environments or songs are changed.

Use the updated bookmark or userscript to select **Default to 30 DiT steps** independently of the sampling toggle. Replace an older bookmark by dragging the new one from bookmark.html. The preference applies when this browser script runs with the normal 15-step default.
