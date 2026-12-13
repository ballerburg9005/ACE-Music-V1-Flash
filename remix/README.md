# Remix for ACE Music

For the integrated interface, [launch Flash](../stock/README.md) and click **Remix** at http://127.0.0.1:23765/.

For standalone use, run `python3 remix/studio.py` from the repo and open http://127.0.0.1:23880 in a current Firefox or Chromium. Only the Python standard library is required. No Rust rebuild, changes to the installed binary, additional weights or new Python environment. Uses the default local ports. Keep this terminal running.

## Start with an existing recording

Choose a file or drag one into A.

**Continuous drive** layers upper-frequency echoes, rolls and open hats over the recording. **Peak drive** adds synthesized kick and hats on the source grid. Both bypass the silence, reverse cuts, bass cut and extra volume pumping. Check the original BPM and offset, then compare Hear selected build with Hear original at speed. Lower reinforcement if the kicks clash. For a sliding resonant synth line, choose the original key’s root before tape speedup. The sequence uses fifths and octaves and does not follow key changes. Leave the root off for drums alone. Render A + builds creates a separate WAV. These effects run in Remix only.

Use **Hands Up** for regular builds, **Staircase** for progressively closer drops, or **Finale** for a longer crescendo. Enter the recording's original BPM or estimate it. The estimator folds low-frequency transients onto an integer beat grid, biased toward dance tempos. Check the kick alignment, particularly on intros, swing, half-time beats and tempo changes. It cannot identify the musical downbeat reliably. The offset moves the entire grid in seconds.

**Hear selected build** previews a transition. Pick it in the graph or the menu. Enter an individual length, break or intensity to override the global controls. Reset this drop clears only that transition. Switching pattern clears individual edits. **Hear original at speed** compares the same passage at the same tempo. **Render A → WAV** processes the loaded audio in your browser and adds a 48 kHz stereo 24-bit take. No model needs to be running. A stays unchanged. Custom drop positions are elapsed 4/4 bars from the grid offset. At 150 BPM, 16 bars means 25.6 seconds into the input. Speed 125% moves that drop to 20.48 seconds and raises the pitch with the tempo.

- Climb increases successive build intensity. At zero every build is equally strong.
- Pump ducks the signal periodically, preserving the beat onset. The filter progressively removes lows. The noise sweep and subdividing percussion roll lead into the chosen gap. The original low end comes back on the downbeat. A thin source stays thin.
- Optional vocal lift repeats a short slice from the first audible sound at or after the selected start in B at increasing pitch and rate. Use an isolated, trimmed vocal. This samples real audio from B. It cannot isolate vocals from a mix.
- **Include build instructions** also describes the arrangement to the selected model. The prompt is approximate. For beat placement use the audio pass on the returned take. The processing acts on the full mix, including vocals. Preview before exporting. Long recordings and multiple takes consume browser memory. Download keepers before reloading.

## Download and revisit a take

Use **Download latest take** at the top or the download link on any take. The two reference decks each have an original download link. **Tape speed** controls playback of A from 60% to 300% with tempo and pitch linked. Send a take to A to try it there. **Download A at speed** makes a stereo 48 kHz, 24-bit WAV without requiring BPM, effects or a model. At 300% the length is one third and pitch frequencies triple. The separate build render includes both speed and effects.

Use the saved settings panel to keep named lyrics and controls in this browser. File names are reminders only. Reselect the original files after a reload. Restore on a take can also bring back its references while this tab remains open.

## Write new words

Use the section buttons and type your lyrics. **Repeat chorus** copies the most recent chorus to the end. No syllable timestamps needed. The tags are model cues and cannot guarantee verbatim singing or perfectly timed transitions.

### Flash on 127.0.0.1:23765

Leave the stock Flash service running. Set up SheetSage2 in the stock UI for external audio, subject to its separate license. Choose an existing library recording or a local file. Flash uploads files to its local library. Generating makes a score-only draft with the new words, then a second session with the modified score. Both stay in Flash history. Start with **Parody hook**, a verse and a chorus. **Dance riff** borrows instrumental movement when available. The default is 30 DiT steps here.

Contour transfer follows the donor's diatonic pitch offsets from the first note of each bar, resampled to the number of notes in the new phrase. It keeps the draft's note lengths, rests, opening pitches and chord symbols. It does not clone timbre, bass synthesis, groove or chromatic inflection. Primarily designed for Flash's simple ABC voices. If no donor voice matches, the first sounding voice is used. Select the first sounding bar independently in A and B, the phrase length and the probability of taking each bar from B. Shuffle draws within those phrases. There is no literal audio mixing in this mode.

Repeat the same donor pattern reuses the choice of source and shuffled phrase positions across hooks while keeping the new rhythm. Reapply to draft edits the original score with updated borrowing controls. This does not call the model or use new reference files. It overwrites manual score changes.

Section comments in the generated score select the destination. Missing labels trigger a visible estimate by lyric line counts. Unlabelled instrumental breaks, ties and unusual notation may need manual review. Score review pauses before rendering. Edit the ABC and click **Render this score** to use the original draft settings. If no pitches change, choose another source or phrase, or render the draft as is.

### ACE-Step 1.5 on 127.0.0.1:8001

Use the old checkout's local API with no API key. For example, with XL Turbo already installed:

```sh
cd /mnt/2/ACE-Step-1.5 && ACESTEP_CONFIG_PATH=acestep-v15-xl-turbo ACESTEP_INIT_LLM=false uv run --no-sync acestep-api --host 127.0.0.1 --port 8001
```

Use your installed checkpoint name. The 8-step starting point is for Turbo. With a single 3090 stop Flash before loading 1.5. The companion page stays open across service changes. Choose library tracks while Flash is running so their audio is cached in the tab.

- **Free timing** sends A as the style reference for text-to-music, without source timing. B is unused. Start here for completely different German lyrics. Set a duration and BPM. Empty lyrics work best with an explicit instrumental description.
- **Audio remix** sends A as source and optional B as style reference. Feed a bass stem, vocal stem or prior take to either slot. Cover strength controls how long source codes influence denoising. Keep A audio controls source initialization. High values can preserve old words and timing. Try Loose remix before increasing either. These are native 1.5 controls.
- Use **3 variations** for consecutive seeds and **→ A** or **→ B** on the best take to iterate. Restore returns generation controls and donors. Stop halts further submissions and requests a Flash stop when possible. A submitted 1.5 job may keep running.

## Checks

From this directory run `python3 -m unittest` and `node test_build.js`. The optional browser test requires Playwright with Chromium on PATH and free ports 23765, 23880 and 8001. It uses simulated model APIs and a synthetic audio fixture. No generated music or listening quality is validated by these tests.
