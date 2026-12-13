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

A fresh Dancecore preset targets seven minutes (3:30 at double speed). Choose 6, 7, 8 minutes or Auto, or enter a custom target in Advanced. A shorter maximum still wins. Existing duration choices and loaded cover lengths are respected. Use New lyrics to redraw a draft after changing length. Long drafts alternate a second hook, MC verses, breaks and choruses. Section tags and production notes guide Flash without fixing exact times.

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

## Portrait layout and Classic trance

In portrait windows at least 800 CSS pixels wide, Compose and Library share the top row and scroll independently. Current Song spans both columns below. Narrow phones and landscape windows keep their existing layout.

Open Dancecore, choose Juno + 303 or Peak time, and enable **Use four-part A minor score in Flash**. A fresh song uses the ABC score in place of automatic notation. Clear any cover reference and leave key and metre blank or set A minor and 4/4. Blank tempo and length use 130 BPM and 420 seconds. Short songs compress the buildup. Next theme cycles through three motifs. Save ABC downloads their notation.

The first lead plays alone, a syncopated answer enters after a quarter of the build, the high counterline at halfway and a sustained fourth part at the peak. Each line stays active thereafter. Choose 32, 64 or 96 bars. At 130 BPM and 2× tape speed, 64 bars take about 59 seconds. The octave-down option affects the written synth parts and local synth WAV. It cannot correct the pitch of generated vocals.

Drumless asks Flash for a pulsing arrangement with no percussion. Its wording is applied at submission. Model adherence varies. **Render synth WAV** runs separately in a browser worker and always produces only the synth parts at source speed. It uses detuned saw and pulse waves, resonant filtering, stereo modulation, echo and quarter-note volume ducking. This is an original synth arrangement, independent of the generated song. Click the resulting download link or use the audio preview. Seven minutes at 48 kHz stereo, 16-bit uses about 81 MB.

Run `node stock/test_trance.cjs` to check the bar counts, octave transposition and pumping envelope.

## Sound selection and text length

The highlighted button shows the current sound. The label includes the Supersaw variant, identifies edited descriptions and remembers the last selection after a reload. Keep draft controls only the lyrics.

The counter below Lyrics includes submission cues and the exact-caption marker. Flash accepts up to 4096 combined characters. The model's caption and lyric headers also need room. Auto-fit on send shortens generated instructions first, then removes extra whitespace or duplicate line pairs within generated choruses if needed. Pinned or edited lyrics stay intact. Fit text applies available reductions to the visible fields, including edited drafts. Undo fit restores those fields until you edit them again. If there is still an overage, the meter reports how many characters to remove before starting a job.
