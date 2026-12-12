"""Borrow pitches without replacing the new song's note lengths or rests."""
import random
import re

# Flash/SheetSage lead sheets: leave chord symbols, decorations, inline
# metadata and lyric lines opaque. Do not try to parse arbitrary polyphony.
TOKEN = re.compile(r'"[^"]*"|![^!]*!|\[[^\]]*\]|\{[^}]*\}|(?P<note>[_=^]*[A-Ga-g][,\x27]*)')
PITCH = re.compile(r"([A-Ga-g])([,']*)")
LETTERS = "CDEFGAB"


def pitch(token):
    letter, marks = PITCH.search(token).groups()
    return LETTERS.index(letter.upper()) + 7 * (
        int(letter.islower()) + marks.count("'") - marks.count(",")
    )


def spell(n):
    octave, i = divmod(n, 7)
    if octave <= 0:
        return LETTERS[i] + "," * -octave
    return LETTERS[i].lower() + "'" * (octave - 1)


def bars(abc):
    """Yield line number, voice, section, offset and bar. Skip header and comments."""
    voice, section, body = "main", "", False
    for i, line in enumerate(abc.splitlines()):
        stripped = line.strip()
        if not body:
            body = stripped.startswith("K:")
            continue
        if stripped.startswith("%"):
            section = stripped.lower()
        elif stripped.startswith("V:"):
            voice = stripped[2:].strip().split(" ")[0].lower()
        elif not re.match(r"^[a-zA-Z]:", stripped):
            for part in re.finditer(r'(?:"[^"]*"|[^"|%])+', line.split("%", 1)[0]):
                yield i, voice, section, part.start(), part.group()


def notes(bar):
    return [t for t in TOKEN.finditer(bar) if t["note"]]


def pool(abc, role):
    groups = {}
    for _, voice, _, _, bar in bars(abc):
        seq = [pitch(t[0]) for t in notes(bar)]
        if seq:
            groups.setdefault(voice, []).append(seq)
    if not groups:
        raise ValueError("No usable melody in the reference. Try a stem or another track.")
    match = "ins|bass|riff" if role == "riff" else "voc|mel"
    key = next((v for v in groups if re.search(match, v)), next(iter(groups)))
    return groups[key], key


def transform(data):
    """Apply reference A/B intervals relative to each new bar's first pitch."""
    lines = data["draft"].splitlines()
    rng = random.Random(int(data["seed"]))
    role = data["role"]
    a, va = pool(data["a"], role)
    b, vb = pool(data["b"], role) if data.get("b") else (a, va)
    start = int(data["start"]) - 1
    count = int(data["length"])
    if start < 0 or start >= len(a) or count < 1:
        raise ValueError(f"Reference A has {len(a)} nonempty melody bars. Adjust the start.")
    a = a[start:start + count]
    b_start = int(data.get("bStart") or 1) - 1
    if data.get("b") and not 0 <= b_start < len(b):
        raise ValueError(f"Reference B has {len(b)} sounding bars. Adjust B start.")
    b = b[b_start:b_start + count] if data.get("b") else a
    edits, used, eligible = {}, [0, 0], 0
    target_voices = {v for _, v, _, _, bar in bars(data["draft"]) if notes(bar)}
    if not target_voices:
        raise ValueError("Empty draft score. Regenerate with a different seed.")
    target = next((v for v in sorted(target_voices) if re.search("voc|mel", v)), sorted(target_voices)[0])
    if data.get("destination") == "instrument":
        target = next((v for v in sorted(target_voices) if re.search("ins|bass|riff", v)), None)
        if not target:
            raise ValueError("No instrumental voice in this draft. Choose vocal / main.")
    rows = [row for row in bars(data["draft"]) if row[1] == target]
    scope = data["scope"]
    hook = r"(?<!pre[ -])(?<!pre)(?:chorus|hook|refrain|drop)"
    marker = hook if scope == "hook" else r"verse|strophe"
    estimated = scope != "all" and not any(re.search(marker, r[2]) for r in rows)
    labels = []
    if estimated:
        parts = re.split(r"(?m)^\s*\[([^\]\n]+)\]\s*", data["lyrics"])
        for title, words in zip(parts[1::2], parts[2::2]):
            labels.extend([title.lower()] * (len(words.splitlines()) or 2))
        if not any(re.search(marker, t) for t in labels):
            raise ValueError("Add the selected section tag to Lyrics or choose All sections.")
    last = None
    phase = 0
    for number, (i, voice, section, offset, bar) in enumerate(rows):
        if estimated:
            section = labels[number * len(labels) // len(rows)]
        if last != section:
            phase = 0
            last = section
        if scope != "all" and not re.search(marker, section):
            continue
        positions = notes(bar)
        if len(positions) < 2:
            continue
        # Key choices to the bar within a hook, independent of verse lengths.
        chooser = rng
        if data.get("lockHook") and re.search(hook, section):
            chooser = random.Random(f"{data['seed']}:hook:{phase}")
        which = int(bool(data.get("b")) and chooser.random() < data["blend"] / 100)
        source = (a, b)[which]
        index = phase % len(source)
        phase += 1
        eligible += 1
        if chooser.random() < data["shuffle"] / 100:
            index = chooser.randrange(len(source))
        melody = source[index]
        anchor = pitch(positions[0][0])
        changed = False
        for j, t in enumerate(positions):
            if not j or bar[:t.start()].rstrip().endswith("-") or re.match(r"[0-9/]*-", bar[t.end():]):
                continue
            old = pitch(t[0])
            k = round(j * (len(melody) - 1) / (len(positions) - 1))
            interval = max(-10, min(10, melody[k] - melody[0]))
            new = round(old + (anchor + interval - old) * data["strength"] / 100)
            if new != old:
                edits.setdefault(i, []).append((offset+t.start(), offset+t.end(), spell(new)))
                changed = True
        used[which] += int(changed)
    if not eligible:
        raise ValueError("No matching multi-note bars. Try All sections or a different voice.")
    for i, replacements in edits.items():
        for lo, hi, note in reversed(replacements):
            lines[i] = lines[i][:lo] + note + lines[i][hi:]
    return dict(estimated=estimated, abc="\n".join(lines), changed=used, eligible=eligible, voices=[va, vb], target=target)
