# Flash with Remix and Dancecore

Stop any existing Flash service. Keep both directories. ACE-Flash holds the installed runtime, models and songs. ACE-Remix contains the launcher and controls.

```sh
cd /mnt/2/ACE-Remix && git pull --ff-only && bash stock/launch.sh
```

Open http://127.0.0.1:23765/ and hard-refresh once. Ignore the internal port printed by the Rust service. No bookmarklet, separate studio process or Conda activation is needed. Disable any old Dancecore userscript. New compositions default to 30 editable DiT steps. Warmup and recalled settings can still show 15. Use Remix to load the selected song into A or B. Legacy ACE-Step generation requires its own service.

## Tape playback

Use Tape next to the bottom play button for 100–300% playback. Pitch rises with speed. Click the percentage to return to 100%. The browser remembers tape speed and buffer settings. Live autoplay queues 90 seconds of listening time before starting and after a stall. At 170% this needs 153 seconds of source audio, at 250% it needs 225. Choose Full song to wait until generation finishes, or Off to start at the first complete decoder window. A finite buffer can still empty if generation is slow. Manual play and stored recordings bypass the initial queue. Downloads remain at the original speed. For a sped-up WAV open Remix, load the current song into A and use the tape export.

## Dancecore

Try **Peak time** for a hard-trance opening or **Juno + 303** for chorus chords and a sliding resonant sequence. The presets ask the model to keep the beat under successive layers. Original BANGER keeps its own description. In Remix, **Continuous drive** preserves the source rhythm and **Peak drive** adds a synthesized beat. See [Remix](../remix/README.md).

A fresh Dancecore preset targets 5:30 (2:45 at double speed). Choose 6, 7, 8 minutes or Auto, or enter a custom target in Advanced. A shorter maximum still wins. Existing duration choices and loaded cover lengths are respected. Use New lyrics to redraw a draft after changing length. Long drafts alternate a second hook, MC verses, breaks and choruses. Section tags and production notes guide Flash without fixing exact times.

For audible edits on an existing song, open Remix, send the current song to A and select Switchback under Build → drop. Check the source tempo and offset. Preview a transition and render the WAV. These edits only affect the Remix render.

Afterhours adds late-night club cues. Supersaw anthem cycles through three lead and bass arrangements. The vocal version requests a smoky low alto and gravelly MC. Tape speed raises both voices, especially above 200%. Original BANGER preserves the original description and unchecks the bias. Use New lyrics for fresh English or German club lines. Clear old drafts first if they came from a previous session.

Leave lyrics blank for an editable English template draft. Select Deutsch for German lyrics or Instrumental when empty to skip generation. New lyrics changes the hook and verses. Selecting a preset refreshes untouched drafts unless Keep draft is checked. Edited words are protected. Each language has 16 hook pairs. Recent selections are tracked by index in this browser to reduce repeats. A chorus repeats within its own song. Turn on Dancecore and pick Supersaw anthem, Rubber donk or Rave siren. The preset replaces the description and sets 130 BPM in 4/4. You can edit it or undo the preset. Switching off Dancecore alone changes sampling.

On a matching managed Flash installation, presets also enable Keep exact sound prompt. This sends the editable description through planning to music and audio generation. It cannot guarantee an instrument or timing. A compatible worker uses the checkout's LM code in the installed runtime. To use the original planner, run `ACE_STOCK_LM=1 bash stock/launch.sh`. Unrecognized installations use the original planner automatically.

Try the same caption, lyrics, duration and seed twice. Change only the switch. Music uses 1.15 instead of the stock 1.20 repetition penalty, retaining the existing window (50 by default). This modestly reduces suppression of recent token repeats. It may help a riff recur or make loops worse. Listen for repeated stutters and a static arrangement. It cannot force a genre, a regular kick, or specific transitions. The Music stage is skipped when you generate only a score. Repetition control is disabled at zero window.

Switch off to restore the prior penalty. Changing the penalty manually, recalling different sampling settings or clicking Reset can supersede the switch. Stock Reset restores all stock sampling values. No settings are persisted by the switch.

## Launch diagnostics

Run `bash stock/launch.sh` from the checkout. Defaults to /mnt/2/ACE-Flash. Set ACE_FLASH_DIR to use another installation. The script passes a clean environment to the stock executable. It excludes Conda, system Python overrides, custom library paths and OpenSSL settings, retains device selection, and sets Python fault reporting. It also excludes custom proxy and authentication variables. Intended for a fully installed local service. It does not edit any binary, models or songs.

Use `bash stock/launch.sh --check` for version, disk space and hardware checks without starting the service. If you have a known-good executable backed up as .local/bin/acemusic.original, use `bash stock/launch.sh --original` to try that file in place without overwriting anything. Do not run two copies at once. A successful check does not test model loading.

Run `python -m unittest discover -s stock` from the repository root. The form test needs Playwright, Chromium on PATH and PyYAML.

### Recover from the previous DiT binary edit

Stop the service and run python3 stock/recover.py from the checkout. It checks the installed executable byte for byte against the known erroneous edit of the original backup. It refuses unrelated files. It tests a copy of the backup with --version, keeps the damaged executable in a separate directory, then replaces the installed executable with a fresh copy of the backup. No models, environments or songs are changed.

## Portrait layout and FL Studio extras

In portrait windows at least 800 CSS pixels wide, Compose and Library share the top row and scroll independently. Current Song spans both columns below. Narrow phones and landscape windows keep their existing layout.

Dancecore lets Flash write its own song. The fixed four-part A minor score, global octave instruction and synthetic theme generator have been removed. For a fresh composition leave Reference empty. Request fewer drums is optional and may still generate drums. Leave it unchecked for a full bassline and beat.

In Dancecore, expand **FL Studio · extra parts from a finished song**. Select a finished take and check its source BPM. Build extras reads the audio locally and estimates strong midrange pitches twice per beat. It creates two short answering patterns as MIDI tracks and a separate stereo synth WAV with rhythmic ducking. This is approximate pitch tracking, especially for vocals, chords, noisy material or a drifting beat. It does not isolate stems or change your song. Preview the mix with the main player paused and use the extra level slider to compare. Clear extras stops preview, cancels work and removes the local links.

Import the original and extra WAV at the same start point and apply matching tape speed in FL Studio. The MIDI is at source tempo and uses separate channels for the two parts. Choose your own synths and edit any stray notes. The octave checkbox only lowers these exports and never affects Flash, the original audio, the normal download or the vocals. Enable before building extras if planning to pitch the WAVs up with 2× tape playback. Tape playback still raises the whole mix as usual.

Run `node stock/test_trance.cjs` for pitch detection, MIDI and separate WAV checks.

## Sound selection and text length

The highlighted button shows the current sound. The label includes the Supersaw variant, identifies edited descriptions and remembers the last selection after a reload. Keep draft controls only the lyrics.

The counter below Lyrics includes submission cues and the exact-caption marker. Flash accepts up to 4096 combined characters. The model's caption and lyric headers also need room. Auto-fit on send shortens generated instructions first, then removes extra whitespace or duplicate line pairs within generated choruses if needed. Pinned or edited lyrics stay intact. Fit text applies available reductions to the visible fields, including edited drafts. Undo fit restores those fields until you edit them again. If there is still an overage, the meter reports how many characters to remove before starting a job.
