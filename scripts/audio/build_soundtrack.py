#!/usr/bin/env python3
"""Render the 5 full multi-section 1848 Hungarian soundtrack loops for Márciusi Szikra.

Uses FluidSynth + GeneralUser-GS.sf2 (cached on /Volumes/BlackPasspo/agent_cache/soundfonts)
and ffmpeg with 2-pass loop tail-folding so reverb decays seamlessly across the loop point.

All melodies are original multi-track arrangements of public-domain Hungarian traditional
and 1848-era tunes:
  1. pilvax_cafe     — Lassú verbunkos / A csitári hegyek alatt (24 bars @ 88 BPM)
  2. pest_march      — Kossuth Lajos azt üzente / Verbunkos       (32 bars @ 116 BPM)
  3. tactical_battle — Rákóczi-induló / Friss csárdás             (24 bars @ 132 BPM)
  4. revolution_boss — Bánk bán / Hunyadi-inspired E-minor storm  (24 bars @ 144 BPM)
  5. victory_fanfare — Celebratory D-major Kossuth-nóta triumph   (16 bars @ 120 BPM)
"""
from __future__ import annotations

import subprocess
from pathlib import Path

import mido
from mido import Message, MetaMessage, MidiFile, MidiTrack

ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "public" / "assets" / "audio"
CACHE_DIR = Path("/Volumes/BlackPasspo/agent_cache/soundfonts")
SF2_PATH = CACHE_DIR / "GeneralUser-GS.sf2"
TPB = 480

NOTE = {
    "C2": 36, "C#2": 37, "D2": 38, "Eb2": 39, "E2": 40, "F2": 41, "F#2": 42, "G2": 43, "G#2": 44, "A2": 45, "Bb2": 46, "B2": 47,
    "C3": 48, "C#3": 49, "D3": 50, "Eb3": 51, "E3": 52, "F3": 53, "F#3": 54, "G3": 55, "G#3": 56, "A3": 57, "Bb3": 58, "B3": 59,
    "C4": 60, "C#4": 61, "D4": 62, "Eb4": 63, "E4": 64, "F4": 65, "F#4": 66, "G4": 67, "G#4": 68, "A4": 69, "Bb4": 70, "B4": 71,
    "C5": 72, "C#5": 73, "D5": 74, "Eb5": 75, "E5": 76, "F5": 77, "F#5": 78, "G5": 79, "G#5": 80, "A5": 81, "Bb5": 82, "B5": 83,
    "C6": 84, "C#6": 85, "D6": 86, "Eb6": 87, "E6": 88, "F6": 89, "F#6": 90, "G6": 91,
}
# Enharmonic aliases for sharp/flat spelling
for _oct in range(2, 7):
    if f"Eb{_oct}" in NOTE:
        NOTE[f"D#{_oct}"] = NOTE[f"Eb{_oct}"]
    if f"Bb{_oct}" in NOTE:
        NOTE[f"A#{_oct}"] = NOTE[f"Bb{_oct}"]
    if f"C#{_oct}" in NOTE:
        NOTE[f"Db{_oct}"] = NOTE[f"C#{_oct}"]
    if f"F#{_oct}" in NOTE:
        NOTE[f"Gb{_oct}"] = NOTE[f"F#{_oct}"]
    if f"G#{_oct}" in NOTE:
        NOTE[f"Ab{_oct}"] = NOTE[f"G#{_oct}"]

CHORDS = {
    "D":    [50, 54, 57, 62],
    "Dm":   [50, 53, 57, 62],
    "Dm/F": [53, 57, 62, 65],
    "D7":   [50, 54, 57, 60],
    "Em":   [52, 55, 59, 64],
    "E7":   [52, 56, 59, 62],
    "E":    [52, 56, 59, 64],
    "Edim": [52, 55, 58, 61],
    "F":    [53, 57, 60, 65],
    "F#m":  [54, 57, 61, 66],
    "G":    [55, 59, 62, 67],
    "Gm":   [55, 58, 62, 67],
    "A":    [52, 57, 61, 64],
    "A7":   [49, 55, 57, 61],
    "Am":   [52, 57, 60, 64],
    "Bb":   [53, 58, 62, 65],
    "Bm":   [50, 54, 59, 62],
    "B7":   [51, 57, 59, 63],
    "C":    [48, 52, 55, 60],
    "C7":   [52, 55, 58, 60],
    "Cm":   [48, 51, 55, 60],
}

BASS_ROOT = {
    "D":    (38, 45),
    "Dm":   (38, 45),
    "Dm/F": (41, 45),
    "D7":   (38, 45),
    "Em":   (40, 47),
    "E7":   (40, 47),
    "E":    (40, 47),
    "Edim": (40, 46),
    "F":    (41, 48),
    "F#m":  (42, 49),
    "G":    (43, 38),
    "Gm":   (43, 38),
    "A":    (45, 40),
    "A7":   (45, 40),
    "Am":   (45, 40),
    "Bb":   (46, 41),
    "Bm":   (47, 42),
    "B7":   (47, 42),
    "C":    (48, 43),
    "C7":   (48, 43),
    "Cm":   (48, 43),
}


class Score:
    def __init__(self, bpm: int, bars: int):
        self.bpm = bpm
        self.bars = bars
        self.events: list[tuple[int, int, int, float, float, int]] = []  # ch, prog, note, start, dur, vel
        self.ch_meta: dict[int, tuple[int, int, int, int]] = {}  # ch -> (prog, pan, vol, reverb)

    def setup(self, ch: int, prog: int, pan: int = 64, vol: int = 100, reverb: int = 50) -> None:
        self.ch_meta[ch] = (prog, pan, vol, reverb)

    def note(self, ch: int, n: int | str, start: float, dur: float, vel: int = 85) -> None:
        midi = NOTE[n] if isinstance(n, str) else int(n)
        prog = self.ch_meta.get(ch, (0, 64, 100, 50))[0]
        self.events.append((ch, prog, max(0, min(127, midi)), float(start), max(0.05, float(dur)), max(1, min(127, int(vel)))))

    def phrase(
        self,
        ch: int,
        bar_start: int,
        notes: list[tuple[str | None, float, float]],
        transpose: int = 0,
        vel_base: int = 90,
        legato: float = 0.92,
    ) -> None:
        t = bar_start * 4.0
        for n, dur, rv in notes:
            if n is not None:
                pos = t % 4.0
                accent = 7 if pos < 0.08 else (3 if abs(pos - 2.0) < 0.08 else 0)
                self.note(ch, NOTE[n] + transpose, t, dur * legato, int(vel_base * rv + accent))
            t += dur

    def render_seamless_mp3(self, out_path: Path, eq_filter: str = "equalizer=f=3200:t=q:w=1.2:g=1.4") -> float:
        loop_beats = self.bars * 4.0
        sec_per_beat = 60.0 / self.bpm
        loop_sec = loop_beats * sec_per_beat

        mid = MidiFile(ticks_per_beat=TPB)
        meta = MidiTrack()
        meta.append(MetaMessage("set_tempo", tempo=mido.bpm2tempo(self.bpm), time=0))
        meta.append(MetaMessage("time_signature", numerator=4, denominator=4, time=0))
        mid.tracks.append(meta)

        # Export 2 consecutive passes so pass-1 reverb rings seamlessly into pass-2 start!
        by_ch: dict[int, list[tuple[int, float, float, int]]] = {}
        for pass_idx in (0, 1):
            offset = pass_idx * loop_beats
            for ch, _prog, midi_note, start, dur, vel in self.events:
                by_ch.setdefault(ch, []).append((midi_note, start + offset, dur, vel))

        total_ticks = int(round(loop_beats * 2 * TPB))
        for ch in sorted(by_ch):
            tr = MidiTrack()
            prog, pan, vol, reverb = self.ch_meta.get(ch, (0, 64, 100, 50))
            if ch != 9:
                tr.append(Message("program_change", channel=ch, program=prog, time=0))
                tr.append(Message("control_change", channel=ch, control=10, value=pan, time=0))
            tr.append(Message("control_change", channel=ch, control=7, value=vol, time=0))
            tr.append(Message("control_change", channel=ch, control=91, value=reverb, time=0))

            msgs: list[tuple[int, int, Message]] = []
            for midi_note, start, dur, vel in by_ch[ch]:
                on_t = int(round(start * TPB))
                off_t = int(round((start + dur) * TPB))
                msgs.append((on_t, 1, Message("note_on", channel=ch, note=midi_note, velocity=vel, time=0)))
                msgs.append((off_t, 0, Message("note_off", channel=ch, note=midi_note, velocity=0, time=0)))
            msgs.sort(key=lambda x: (x[0], x[1]))

            prev = 0
            for tick, _, msg in msgs:
                tr.append(msg.copy(time=max(0, tick - prev)))
                prev = tick
            tr.append(MetaMessage("end_of_track", time=max(0, total_ticks - prev)))
            mid.tracks.append(tr)

        tmp_mid = CACHE_DIR / f"_tmp_{out_path.stem}.mid"
        tmp_wav = CACHE_DIR / f"_tmp_{out_path.stem}.wav"
        try:
            mid.save(str(tmp_mid))
            subprocess.run(
                [
                    "fluidsynth", "-ni", "-g", "0.85", "-R", "1", "-C", "1",
                    "-r", "44100", "-F", str(tmp_wav), str(SF2_PATH), str(tmp_mid),
                ],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            # Slice exact pass 2 [loop_sec, 2*loop_sec] for seamless looping!
            af = f"loudnorm=I=-16:TP=-1.5:LRA=11,{eq_filter}"
            subprocess.run(
                [
                    "ffmpeg", "-y", "-i", str(tmp_wav),
                    "-ss", f"{loop_sec:.6f}", "-t", f"{loop_sec:.6f}",
                    "-af", af,
                    "-codec:a", "libmp3lame", "-b:a", "96k", "-ar", "44100",
                    str(out_path),
                ],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
        finally:
            tmp_mid.unlink(missing_ok=True)
            tmp_wav.unlink(missing_ok=True)

        return loop_sec


# =====================================================================
# 1. PILVAX KÁVÉHÁZ — Warm coffeehouse lassú verbunkos / A csitári hegyek alatt
#    24 bars @ 88 BPM (~65.5s)
# =====================================================================
def build_pilvax_cafe() -> Score:
    s = Score(bpm=88, bars=24)
    s.setup(0, 71, pan=54, vol=98, reverb=64)   # Clarinet
    s.setup(1, 40, pan=74, vol=96, reverb=68)   # Solo Violin
    s.setup(2, 15, pan=38, vol=90, reverb=72)   # Cimbalom / Dulcimer
    s.setup(3, 0,  pan=68, vol=82, reverb=60)   # Warm Grand Piano
    s.setup(4, 49, pan=78, vol=68, reverb=76)   # Slow Strings
    s.setup(5, 42, pan=56, vol=94, reverb=58)   # Solo Cello

    csitari_a = [
        # Bar 0: Dm -> Bb (gentle rubato coffeehouse contour)
        ("A4", 1.0, 0.90), ("D5", 1.5, 1.00), ("C5", 0.5, 0.85), ("Bb4", 1.0, 0.92),
        # Bar 1: Gm -> A7
        ("A4", 0.75, 0.88), ("G4", 0.25, 0.80), ("F4", 1.0, 0.86), ("E4", 1.5, 0.84), (None, 0.5, 0.0),
        # Bar 2: F -> C
        ("F4", 1.0, 0.92), ("A4", 1.0, 0.95), ("C5", 1.5, 1.02), ("Bb4", 0.5, 0.86),
        # Bar 3: Dm -> A7
        ("A4", 1.0, 0.94), ("G4", 0.5, 0.84), ("F4", 0.5, 0.82), ("E4", 1.5, 0.85), (None, 0.5, 0.0),
        # Bar 4: Dm -> Gm
        ("A4", 0.5, 0.86), ("D5", 1.0, 1.00), ("F5", 1.5, 1.05), ("E5", 0.5, 0.90), ("D5", 0.5, 0.88),
        # Bar 5: Bb -> C7
        ("D5", 1.0, 0.94), ("C5", 1.0, 0.88), ("Bb4", 1.0, 0.86), ("A4", 0.5, 0.82), ("G4", 0.5, 0.80),
        # Bar 6: Gm -> A7
        ("F4", 0.75, 0.88), ("G4", 0.25, 0.80), ("A4", 1.0, 0.92), ("G4", 0.5, 0.84), ("F4", 0.5, 0.82), ("E4", 1.0, 0.85),
        # Bar 7: Dm resolve
        ("D4", 2.5, 0.92), (None, 1.5, 0.0),
    ]

    csitari_b = [
        # Bar 8: F -> C (hopeful glow of Pilvax lamps)
        ("C5", 1.5, 0.94), ("D5", 0.5, 0.86), ("E5", 1.0, 0.98), ("F5", 1.0, 1.02),
        # Bar 9: Bb -> F
        ("D5", 1.5, 0.95), ("C5", 0.5, 0.84), ("A4", 2.0, 0.90),
        # Bar 10: Gm -> Dm
        ("Bb4", 1.0, 0.94), ("A4", 0.5, 0.84), ("G4", 0.5, 0.82), ("F4", 1.0, 0.88), ("D4", 1.0, 0.85),
        # Bar 11: E7 -> A7
        ("E4", 1.0, 0.88), ("G#4", 0.5, 0.82), ("B4", 0.5, 0.86), ("A4", 1.5, 0.90), (None, 0.5, 0.0),
        # Bar 12: Dm -> Gm
        ("A4", 0.5, 0.88), ("D5", 1.0, 1.00), ("G5", 1.5, 1.05), ("F5", 0.5, 0.90), ("E5", 0.5, 0.88),
        # Bar 13: F -> Bb
        ("F5", 1.0, 1.00), ("E5", 0.5, 0.86), ("D5", 0.5, 0.84), ("D5", 1.5, 0.92), (None, 0.5, 0.0),
        # Bar 14: Gm -> A7
        ("Bb4", 0.75, 0.92), ("A4", 0.25, 0.82), ("G4", 1.0, 0.88), ("F4", 0.5, 0.84), ("E4", 0.5, 0.82), ("C#5", 1.0, 0.92),
        # Bar 15: A7 -> Dm
        ("D5", 2.5, 0.96), (None, 1.5, 0.0),
    ]

    prog_a = [
        ("Dm", "Bb"), ("Gm", "A7"), ("F", "C"), ("Dm", "A7"),
        ("Dm", "Gm"), ("Bb", "C7"), ("Gm", "A7"), ("Dm", "Dm"),
    ]
    prog_b = [
        ("F", "C"), ("Bb", "F"), ("Gm", "Dm"), ("E7", "A7"),
        ("Dm", "Gm"), ("F", "Bb"), ("Gm", "A7"), ("Dm", "A7"),
    ]
    prog = prog_a + prog_b + prog_a

    # A1: Clarinet intimate solo
    s.phrase(0, 0, csitari_a, vel_base=82, legato=0.96)
    # B: Violin joins with warm phrasing, clarinet rests then echoes softly
    s.phrase(1, 8, csitari_b, vel_base=86, legato=0.96)
    # A2: Violin + clarinet duet (violin upper, clarinet lower 3rd/warm harmony)
    s.phrase(1, 16, csitari_a, vel_base=84, legato=0.96)
    s.phrase(0, 16, [
        ("F4", 2.5, 0.65), ("G4", 1.5, 0.64),
        ("D4", 2.0, 0.62), ("C#4", 1.5, 0.60), (None, 0.5, 0.0),
        ("A4", 2.0, 0.66), ("G4", 2.0, 0.64),
        ("F4", 2.0, 0.64), ("E4", 1.5, 0.62), (None, 0.5, 0.0),
        ("F4", 1.5, 0.65), ("Bb4", 2.5, 0.68),
        ("Bb4", 2.0, 0.66), ("G4", 2.0, 0.64),
        ("D4", 2.0, 0.64), ("C#4", 2.0, 0.62),
        ("D4", 2.5, 0.68), (None, 1.5, 0.0),
    ], vel_base=66, legato=0.96)

    for bar, (c1, c2) in enumerate(prog):
        t0 = bar * 4.0
        sec = bar // 8
        for half, ch_name in enumerate([c1, c2]):
            v = CHORDS[ch_name]
            root, _ = BASS_ROOT[ch_name]
            # Warm arpeggiated piano (coffeehouse accompaniment)
            pat = [(0.0, v[0], 46), (0.5, v[1], 40), (1.0, v[2], 42), (1.5, v[3], 44)]
            for off, n, vel in pat:
                s.note(3, n, t0 + half * 2.0 + off, 0.95, vel + (6 if sec == 1 else 0))
            # Soft cimbalom sparkle (sparser in A1, shimmering in B/A2)
            arp_notes = [v[0] + 12, v[2] + 12, v[1] + 12, v[3] + 12]
            if sec == 0:
                s.note(2, arp_notes[0], t0 + half * 2.0, 0.9, 36)
                s.note(2, arp_notes[3], t0 + half * 2.0 + 1.0, 0.9, 34)
            else:
                for i, an in enumerate(arp_notes):
                    s.note(2, an, t0 + half * 2.0 + i * 0.5, 0.72, 42 + (4 if i == 0 else 0))
            # Sustained slow strings pad
            if sec >= 1 or bar >= 4:
                for sn in v[:3]:
                    s.note(4, sn, t0 + half * 2.0, 1.92, 34 if sec == 0 else 44)
            # Solo cello gentle bass line
            s.note(5, root, t0 + half * 2.0, 1.85, 62 if sec == 0 else 70)

    return s


# =====================================================================
# 2. PEST MARCH — Kossuth Lajos azt üzente + Verbunkos (32 bars @ 116 BPM)
# =====================================================================
def build_pest_march() -> Score:
    s = Score(bpm=116, bars=32)
    s.setup(0, 71, pan=54, vol=108, reverb=48)  # Clarinet
    s.setup(1, 40, pan=72, vol=110, reverb=54)  # Violin
    s.setup(2, 15, pan=40, vol=94,  reverb=60)  # Cimbalom
    s.setup(3, 48, pan=84, vol=90,  reverb=56)  # Strings / kontra
    s.setup(4, 42, pan=60, vol=102, reverb=44)  # Cello
    s.setup(5, 47, pan=50, vol=92,  reverb=58)  # Timpani
    s.setup(9, 0,  pan=64, vol=96,  reverb=38)  # Drums

    kossuth_a = [
        ("A4", 0.5, 0.95), ("D5", 1.5, 1.05), ("D5", 0.75, 0.92), ("E5", 0.25, 0.85), ("F5", 1.0, 1.04),
        ("F5", 0.5, 0.92), ("E5", 0.5, 0.88), ("D5", 1.0, 0.98), ("C#5", 0.5, 0.86), ("D5", 0.5, 0.90), ("E5", 1.0, 0.95),
        ("G5", 1.5, 1.06), ("F5", 0.5, 0.94), ("E5", 1.0, 0.96), ("D5", 1.0, 0.92),
        ("E5", 0.75, 1.00), ("C#5", 0.25, 0.82), ("A4", 1.5, 0.95), (None, 0.5, 0.0), ("A4", 0.5, 0.84), ("Bb4", 0.5, 0.88),
        ("C5", 1.0, 1.00), ("C5", 0.5, 0.88), ("F5", 1.5, 1.06), ("E5", 1.0, 0.95),
        ("D5", 0.75, 0.98), ("C5", 0.25, 0.84), ("D5", 1.0, 1.00), ("A4", 1.0, 0.92), ("Bb4", 0.5, 0.86), ("A4", 0.5, 0.84),
        ("G4", 0.75, 0.94), ("A4", 0.25, 0.84), ("Bb4", 1.0, 0.98), ("A4", 0.75, 0.96), ("G4", 0.25, 0.82), ("F4", 0.5, 0.88), ("E4", 0.5, 0.84),
        ("D4", 1.5, 1.02), ("F4", 0.5, 0.86), ("A4", 1.0, 0.94), (None, 1.0, 0.0),
    ]
    verbunkos_b = [
        ("C5", 1.5, 0.94), ("A4", 0.5, 0.82), ("F5", 1.5, 1.04), ("E5", 0.5, 0.86),
        ("D5", 1.0, 0.96), ("F5", 0.5, 0.90), ("E5", 0.5, 0.86), ("C5", 2.0, 0.92),
        ("A4", 0.5, 0.84), ("D5", 1.5, 1.02), ("C5", 0.5, 0.88), ("Bb4", 0.5, 0.86), ("G4", 1.0, 0.90),
        ("A4", 1.5, 0.96), ("G#4", 0.5, 0.82), ("A4", 2.0, 0.94),
        ("F5", 1.0, 1.05), ("E5", 0.5, 0.90), ("D5", 0.5, 0.88), ("D5", 1.0, 0.96), ("F5", 1.0, 1.04),
        ("G5", 0.75, 1.08), ("F5", 0.25, 0.86), ("E5", 1.0, 0.96), ("C5", 1.0, 0.90), ("D5", 0.5, 0.88), ("E5", 0.5, 0.90),
        ("F5", 1.0, 1.04), ("D5", 0.5, 0.90), ("B4", 0.5, 0.86), ("E5", 1.5, 1.06), ("D5", 0.5, 0.88),
        ("C#5", 1.0, 1.02), ("E5", 1.0, 1.04), ("A5", 1.5, 1.10), (None, 0.5, 0.0),
    ]

    prog_a = [("Dm", "Dm"), ("Dm", "Gm"), ("Gm", "Gm"), ("A7", "A7"), ("Bb", "C7"), ("F", "Dm"), ("Gm", "A7"), ("Dm", "A7")]
    prog_b = [("F", "F"), ("Bb", "C7"), ("Dm", "Gm"), ("A7", "A7"), ("F", "Bb"), ("C7", "F"), ("Gm", "E7"), ("A7", "A7")]
    prog_a3 = [("Dm", "Dm"), ("Dm", "Gm"), ("Gm", "Gm"), ("A7", "A7"), ("Bb", "C7"), ("F", "Dm"), ("Gm", "A7"), ("Dm", "Dm")]
    full_prog = prog_a + prog_a + prog_b + prog_a3

    s.phrase(0, 0, kossuth_a, vel_base=90)
    s.phrase(1, 8, kossuth_a, vel_base=96)
    s.phrase(0, 8, [
        ("F4", 2.0, 0.72), ("A4", 2.0, 0.76), ("Bb4", 2.0, 0.74), ("G4", 2.0, 0.72),
        ("Bb4", 2.0, 0.76), ("A4", 2.0, 0.74), ("G4", 2.0, 0.76), ("E4", 2.0, 0.70),
        ("F4", 2.0, 0.76), ("G4", 2.0, 0.74), ("A4", 2.0, 0.78), ("F4", 2.0, 0.74),
        ("E4", 2.0, 0.76), ("C#4", 2.0, 0.72), ("D4", 3.0, 0.78), (None, 1.0, 0.0),
    ], vel_base=74)
    s.phrase(1, 16, verbunkos_b, vel_base=92)
    s.phrase(0, 16, verbunkos_b, transpose=-5, vel_base=58)
    s.phrase(1, 24, kossuth_a, transpose=12, vel_base=92)
    s.phrase(0, 24, kossuth_a, vel_base=94)

    for bar, (c1, c2) in enumerate(full_prog):
        sec = bar // 8
        t0 = bar * 4.0
        c_vel = 52 if sec == 0 else (66 if sec == 1 else (56 if sec == 2 else 74))
        for half, ch_name in enumerate([c1, c2]):
            v = CHORDS[ch_name]
            if sec == 2:
                arp = [v[0] + 12, v[1] + 12, v[2] + 12, v[3] + 12, v[2] + 12, v[1] + 12, v[3] + 12, v[2] + 12]
                for i, n in enumerate(arp):
                    s.note(2, n, t0 + half * 2.0 + i * 0.25, 0.42, c_vel + (8 if i in (0, 4) else -6))
            else:
                pat = [(0.0, v[0] + 12, 1.0), (0.5, v[2] + 12, 0.8), (1.0, v[1] + 12, 0.88), (1.5, v[3] + 12, 0.85)]
                if bar % 4 == 3 and half == 1:
                    pat = [(0.0, v[0] + 12, 0.9), (0.25, v[1] + 12, 0.85), (0.5, v[2] + 12, 0.92), (0.75, v[3] + 12, 0.95),
                           (1.0, v[2] + 12, 0.88), (1.25, v[1] + 12, 0.82), (1.5, v[2] + 12, 0.92), (1.75, v[3] + 12, 0.98)]
                for off, n, rv in pat:
                    s.note(2, n, t0 + half * 2.0 + off, 0.36, int(c_vel * rv))

        if sec == 2:
            for half, ch_name in enumerate([c1, c2]):
                for n in CHORDS[ch_name]:
                    s.note(3, n, t0 + half * 2.0, 1.92, 52)
                s.note(4, BASS_ROOT[ch_name][0], t0 + half * 2.0, 1.9, 62)
            if bar in (16, 20):
                s.note(5, 41, t0, 0.9, 52)
            if bar == 23:
                for i in range(16):
                    s.note(9, 38, t0 + i * 0.25, 0.14, 34 + i * 4)
                s.note(5, 45, t0 + 2.0, 1.0, 68)
                s.note(5, 45, t0 + 3.0, 0.9, 78)
        else:
            chop_vel = 48 if sec == 0 else (62 if sec == 1 else 70)
            for beat in range(4):
                for n in CHORDS[c1 if beat < 2 else c2]:
                    s.note(3, n, t0 + beat + 0.5, 0.34, chop_vel)
            if sec == 3:
                for half, ch_name in enumerate([c1, c2]):
                    s.note(3, CHORDS[ch_name][0], t0 + half * 2.0, 1.85, 58)
                    s.note(3, CHORDS[ch_name][1], t0 + half * 2.0, 1.85, 50)
            b_vel = 68 if sec == 0 else (80 if sec == 1 else 88)
            for half, ch_name in enumerate([c1, c2]):
                root, fifth = BASS_ROOT[ch_name]
                s.note(4, root, t0 + half * 2.0, 0.78, b_vel)
                s.note(4, fifth, t0 + half * 2.0 + 1.0, 0.68, int(b_vel * 0.85))
            sn_vel = 42 if sec == 0 else (58 if sec == 1 else 68)
            s.note(9, 38, t0 + 0.0, 0.16, sn_vel)
            s.note(9, 38, t0 + 1.0, 0.16, int(sn_vel * 0.72))
            s.note(9, 38, t0 + 1.75, 0.14, int(sn_vel * 0.56))
            s.note(9, 38, t0 + 2.0, 0.16, int(sn_vel * 0.95))
            s.note(9, 38, t0 + 3.0, 0.16, int(sn_vel * 0.78))
            s.note(9, 38, t0 + 3.5, 0.14, int(sn_vel * 0.65))
            if sec >= 1:
                s.note(9, 38, t0 + 3.75, 0.14, int(sn_vel * 0.72))
            if sec == 3 or (sec == 1 and bar % 2 == 0):
                r0 = BASS_ROOT[c1][0]
                s.note(5, r0 if r0 >= 36 else r0 + 12, t0, 0.85, 62 if sec == 1 else 76)
            if bar in (7, 15, 31):
                for i in range(8):
                    s.note(9, 38, t0 + 2.0 + i * 0.25, 0.12, 48 + i * 6)
    return s


# =====================================================================
# 3. TACTICAL BATTLE — Rákóczi-induló & Friss csárdás (24 bars @ 132 BPM)
# =====================================================================
def build_tactical_battle() -> Score:
    s = Score(bpm=132, bars=24)
    s.setup(0, 40, pan=62, vol=110, reverb=46)  # Lead Violin
    s.setup(1, 56, pan=44, vol=88,  reverb=52)  # Trumpet (martials!)
    s.setup(2, 15, pan=36, vol=94,  reverb=50)  # Cimbalom
    s.setup(3, 48, pan=82, vol=92,  reverb=48)  # String Ensemble
    s.setup(4, 43, pan=58, vol=104, reverb=40)  # Contrabass / Cello
    s.setup(5, 47, pan=48, vol=98,  reverb=52)  # Timpani
    s.setup(9, 0,  pan=64, vol=100, reverb=34)  # Military snare

    # Rákóczi March iconic rhythmic drive in D minor / D Hungarian minor
    rakoczi_a = [
        # Bar 0: Dm
        ("D5", 0.5, 1.05), ("D5", 0.25, 0.88), ("E5", 0.25, 0.90), ("F5", 0.5, 1.06), ("D5", 0.5, 0.96), ("A4", 1.0, 1.02), ("D5", 1.0, 0.98),
        # Bar 1: Gm -> A7
        ("G5", 0.75, 1.08), ("F5", 0.25, 0.90), ("E5", 0.5, 0.96), ("D5", 0.5, 0.92), ("C#5", 1.0, 1.00), ("A4", 1.0, 0.92),
        # Bar 2: Dm -> Bb
        ("F5", 0.5, 1.04), ("G5", 0.5, 1.00), ("A5", 1.0, 1.12), ("G5", 0.5, 0.96), ("F5", 0.5, 0.92), ("E5", 0.5, 0.90), ("D5", 0.5, 0.92),
        # Bar 3: A7
        ("E5", 0.5, 1.00), ("C#5", 0.5, 0.92), ("A4", 1.5, 1.00), ("G#4", 0.25, 0.84), ("A4", 0.25, 0.88), ("C#5", 0.5, 0.94), ("E5", 0.5, 0.98),
        # Bar 4: Dm -> Gm
        ("F5", 0.75, 1.06), ("E5", 0.25, 0.90), ("D5", 0.5, 0.96), ("F5", 0.5, 0.98), ("G5", 1.0, 1.08), ("Bb5", 1.0, 1.12),
        # Bar 5: Dm -> A7
        ("A5", 0.75, 1.10), ("G5", 0.25, 0.92), ("F5", 0.5, 0.96), ("E5", 0.5, 0.94), ("F5", 0.5, 0.96), ("D5", 0.5, 0.94), ("C#5", 1.0, 1.00),
        # Bar 6: Bb -> A7 (Hungarian minor G# flare!)
        ("D5", 0.5, 1.02), ("F5", 0.5, 1.00), ("G#5", 0.75, 1.10), ("A5", 0.25, 0.95), ("G#5", 0.5, 1.02), ("F5", 0.5, 0.94), ("E5", 0.5, 0.92), ("C#5", 0.5, 0.90),
        # Bar 7: Dm cadence
        ("D5", 1.5, 1.08), ("A4", 0.5, 0.90), ("D5", 1.0, 1.04), (None, 1.0, 0.0),
    ]
    csardas_b = [
        # Bar 8: F -> C (heroic charge!)
        ("A5", 0.5, 1.06), ("G5", 0.5, 0.96), ("F5", 0.5, 0.98), ("E5", 0.5, 0.92), ("F5", 1.0, 1.04), ("C5", 1.0, 0.94),
        # Bar 9: Bb -> F
        ("D5", 0.5, 1.00), ("F5", 0.5, 1.02), ("Bb5", 1.0, 1.10), ("A5", 1.0, 1.02), ("F5", 1.0, 0.94),
        # Bar 10: Gm -> Dm
        ("G5", 0.5, 1.04), ("F5", 0.5, 0.94), ("E5", 0.5, 0.94), ("D5", 0.5, 0.92), ("D5", 1.0, 1.00), ("A4", 1.0, 0.92),
        # Bar 11: E7 -> A7
        ("B4", 0.5, 0.96), ("D5", 0.5, 1.00), ("G#5", 1.0, 1.08), ("A5", 1.5, 1.10), (None, 0.5, 0.0),
        # Bar 12: Dm -> Gm
        ("F5", 0.5, 1.06), ("D5", 0.5, 0.96), ("A4", 0.5, 0.92), ("D5", 0.5, 0.98), ("G5", 0.5, 1.06), ("Bb5", 0.5, 1.08), ("A5", 0.5, 1.04), ("G5", 0.5, 0.98),
        # Bar 13: Dm -> Bb
        ("F5", 0.5, 1.04), ("E5", 0.5, 0.94), ("D5", 0.5, 0.96), ("F5", 0.5, 0.98), ("Bb5", 1.0, 1.10), ("A5", 1.0, 1.02),
        # Bar 14: Gm -> A7 (friss run!)
        ("G5", 0.25, 0.96), ("F5", 0.25, 0.92), ("E5", 0.25, 0.90), ("D5", 0.25, 0.92), ("C#5", 0.5, 1.00), ("E5", 0.5, 1.02),
        ("A5", 0.5, 1.08), ("G5", 0.5, 0.98), ("F5", 0.5, 0.94), ("E5", 0.5, 0.92),
        # Bar 15: A7 drive back into Rákóczi A
        ("A5", 1.0, 1.12), ("E5", 0.5, 0.96), ("C#5", 0.5, 0.94), ("A4", 1.5, 1.00), (None, 0.5, 0.0),
    ]

    prog_a = [("Dm", "Dm"), ("Gm", "A7"), ("Dm", "Bb"), ("A7", "A7"), ("Dm", "Gm"), ("Dm", "A7"), ("Bb", "A7"), ("Dm", "A7")]
    prog_b = [("F", "C"), ("Bb", "F"), ("Gm", "Dm"), ("E7", "A7"), ("Dm", "Gm"), ("Dm", "Bb"), ("Gm", "A7"), ("A7", "A7")]
    prog = prog_a + prog_b + prog_a

    # Violin leads throughout; Trumpet punches heroically in A1/B/A2!
    s.phrase(0, 0, rakoczi_a, vel_base=98)
    s.phrase(0, 8, csardas_b, vel_base=96)
    s.phrase(0, 16, rakoczi_a, transpose=0, vel_base=104)

    # Trumpet heroic fanfare hits & doubling in A2
    s.phrase(1, 0, [
        ("D4", 1.0, 0.85), ("F4", 1.0, 0.88), ("A4", 1.5, 0.94), (None, 0.5, 0.0),
        ("G4", 1.0, 0.88), ("E4", 1.0, 0.84), ("A4", 1.5, 0.94), (None, 0.5, 0.0),
        ("F4", 1.0, 0.86), ("A4", 1.0, 0.92), ("Bb4", 1.5, 0.94), (None, 0.5, 0.0),
        ("A4", 1.5, 0.92), (None, 0.5, 0.0), ("C#5", 1.0, 0.94), (None, 1.0, 0.0),
        ("D5", 1.5, 0.96), (None, 0.5, 0.0), ("Bb4", 1.5, 0.94), (None, 0.5, 0.0),
        ("A4", 1.0, 0.92), ("F4", 1.0, 0.88), ("E4", 1.5, 0.92), (None, 0.5, 0.0),
        ("F4", 1.0, 0.90), ("G#4", 1.0, 0.96), ("A4", 1.5, 0.98), (None, 0.5, 0.0),
        ("D5", 1.5, 1.02), (None, 2.5, 0.0),
    ], vel_base=78)
    s.phrase(1, 16, rakoczi_a, transpose=-12, vel_base=82)

    for bar, (c1, c2) in enumerate(prog):
        t0 = bar * 4.0
        sec = bar // 8
        for half, ch_name in enumerate([c1, c2]):
            v = CHORDS[ch_name]
            root, fifth = BASS_ROOT[ch_name]
            # Fast driving cimbalom ostinato (8th-note alternating chords!)
            for i in range(8):
                cn = v[(i * 2) % 4] + 12
                s.note(2, cn, t0 + half * 2.0 + i * 0.25, 0.28, 62 + (12 if i in (0, 4) else 0))
            # Sharp off-beat esztam strings
            s.note(3, v[0], t0 + half * 2.0 + 0.5, 0.26, 70)
            s.note(3, v[1], t0 + half * 2.0 + 0.5, 0.26, 66)
            s.note(3, v[2], t0 + half * 2.0 + 0.5, 0.26, 64)
            s.note(3, v[0], t0 + half * 2.0 + 1.5, 0.26, 72)
            s.note(3, v[1], t0 + half * 2.0 + 1.5, 0.26, 68)
            s.note(3, v[2], t0 + half * 2.0 + 1.5, 0.26, 66)
            # Driving bass pulse
            s.note(4, root, t0 + half * 2.0, 0.45, 92)
            s.note(4, fifth, t0 + half * 2.0 + 1.0, 0.45, 84)
            # Timpani accents
            s.note(5, root if root >= 36 else root + 12, t0 + half * 2.0, 0.6, 76 if sec == 2 else 66)

        # Driving military snare + bass drum (36)
        s.note(9, 36, t0 + 0.0, 0.16, 86)
        s.note(9, 36, t0 + 2.0, 0.16, 80)
        for off, vel in [(0.0, 62), (0.5, 48), (1.0, 68), (1.25, 46), (1.5, 56), (2.0, 66), (2.5, 52), (3.0, 72), (3.5, 58), (3.75, 62)]:
            s.note(9, 38, t0 + off, 0.12, vel + (8 if sec == 2 else 0))
        if bar in (7, 15, 23):
            for i in range(8):
                s.note(9, 38, t0 + 2.0 + i * 0.25, 0.11, 56 + i * 6)
    return s


# =====================================================================
# 4. REVOLUTION BOSS — Symphonic E-Hungarian-minor battle (24 bars @ 144 BPM)
# =====================================================================
def build_revolution_boss() -> Score:
    s = Score(bpm=144, bars=24)
    s.setup(0, 40, pan=64, vol=110, reverb=52)  # Violin lead
    s.setup(1, 60, pan=42, vol=98,  reverb=60)  # French Horn
    s.setup(2, 57, pan=84, vol=88,  reverb=58)  # Trombone stabs
    s.setup(3, 15, pan=34, vol=96,  reverb=54)  # Cimbalom fury
    s.setup(4, 48, pan=74, vol=96,  reverb=56)  # Dramatic Strings
    s.setup(5, 43, pan=56, vol=108, reverb=42)  # Bass
    s.setup(6, 47, pan=46, vol=104, reverb=58)  # Timpani
    s.setup(9, 0,  pan=64, vol=104, reverb=38)  # Drums

    # E Hungarian Minor: E F# G A# B C D# E
    boss_a = [
        ("E5", 0.5, 1.08), ("G5", 0.5, 1.04), ("A#5", 0.5, 1.12), ("B5", 1.0, 1.16), ("G5", 0.5, 1.02), ("E5", 1.0, 1.04),
        ("C6", 0.75, 1.15), ("B5", 0.25, 1.00), ("A#5", 0.5, 1.08), ("G5", 0.5, 1.02), ("F#5", 1.0, 1.04), ("D#5", 1.0, 1.02),
        ("E5", 0.5, 1.06), ("B5", 0.5, 1.12), ("E6", 1.0, 1.18), ("D#6", 0.5, 1.10), ("B5", 0.5, 1.04), ("A#5", 0.5, 1.04), ("G5", 0.5, 1.00),
        ("F#5", 1.0, 1.08), ("D#5", 0.5, 0.98), ("B4", 1.5, 1.02), (None, 1.0, 0.0),
        ("G5", 0.5, 1.08), ("A#5", 0.5, 1.10), ("B5", 0.5, 1.14), ("C6", 0.5, 1.12), ("B5", 1.0, 1.10), ("G5", 1.0, 1.02),
        ("F#5", 0.5, 1.04), ("E5", 0.5, 1.02), ("D#5", 0.5, 1.04), ("F#5", 0.5, 1.06), ("B5", 1.5, 1.14), (None, 0.5, 0.0),
        ("C6", 0.5, 1.12), ("B5", 0.5, 1.08), ("A#5", 0.5, 1.08), ("G5", 0.5, 1.04), ("F#5", 0.5, 1.06), ("D#5", 0.5, 1.02), ("E5", 0.5, 1.06), ("B4", 0.5, 1.00),
        ("E5", 2.0, 1.16), (None, 2.0, 0.0),
    ]
    boss_b = [
        # Tense orchestral bridge (bars 8..15)
        ("B4", 1.5, 0.96), ("C5", 0.5, 0.94), ("B4", 1.0, 1.00), ("A4", 1.0, 0.94),
        ("G4", 1.5, 0.96), ("F#4", 0.5, 0.92), ("E4", 2.0, 0.98),
        ("F#4", 1.0, 0.98), ("A4", 1.0, 1.00), ("B4", 1.0, 1.04), ("D#5", 1.0, 1.08),
        ("E5", 1.5, 1.10), ("D#5", 0.5, 1.00), ("B4", 2.0, 1.02),
        ("C5", 1.0, 1.04), ("E5", 1.0, 1.08), ("G5", 1.5, 1.12), ("F#5", 0.5, 1.04),
        ("B5", 1.5, 1.16), ("A#5", 0.5, 1.08), ("G5", 1.0, 1.06), ("F#5", 1.0, 1.04),
        ("E5", 0.5, 1.08), ("F#5", 0.5, 1.08), ("G5", 0.5, 1.10), ("A#5", 0.5, 1.14), ("B5", 2.0, 1.18),
        ("D#5", 0.5, 1.06), ("F#5", 0.5, 1.10), ("B5", 1.0, 1.14), ("B5", 1.5, 1.18), (None, 0.5, 0.0),
    ]

    prog_a = [("Em", "Em"), ("C", "B7"), ("Em", "B7"), ("B7", "B7"), ("Em", "C"), ("B7", "B7"), ("C", "B7"), ("Em", "B7")]
    prog_b = [("Am", "Am"), ("Em", "Em"), ("B7", "B7"), ("Em", "Em"), ("C", "C"), ("B7", "B7"), ("Em", "B7"), ("B7", "B7")]
    prog = prog_a + prog_b + prog_a

    s.phrase(0, 0, boss_a, vel_base=102)
    s.phrase(0, 8, boss_b, vel_base=94)
    s.phrase(0, 16, boss_a, vel_base=108)

    # French Horn majestic counterline & trombone doom hits
    s.phrase(1, 0, [
        ("E4", 2.0, 0.96), ("G4", 2.0, 0.94), ("C4", 2.0, 0.94), ("B3", 2.0, 0.98),
        ("E4", 2.0, 0.96), ("F#4", 2.0, 0.96), ("B3", 3.0, 0.98), (None, 1.0, 0.0),
        ("G4", 2.0, 0.98), ("C4", 2.0, 0.94), ("F#4", 2.0, 0.98), ("B4", 1.5, 1.04), (None, 0.5, 0.0),
        ("C5", 2.0, 1.00), ("B4", 2.0, 1.02), ("E4", 2.5, 1.08), (None, 1.5, 0.0),
    ], vel_base=86)
    s.phrase(1, 16, boss_a, transpose=-12, vel_base=86)

    for bar, (c1, c2) in enumerate(prog):
        t0 = bar * 4.0
        sec = bar // 8
        for half, ch_name in enumerate([c1, c2]):
            v = CHORDS[ch_name]
            root, fifth = BASS_ROOT[ch_name]
            # Furious cimbalom 16th-note pulse in A sections, 8ths in bridge
            if sec == 1:
                for i in range(4):
                    s.note(3, v[i % 4] + 12, t0 + half * 2.0 + i * 0.5, 0.42, 58)
                for sn in v:
                    s.note(4, sn, t0 + half * 2.0, 1.9, 60)
                s.note(5, root, t0 + half * 2.0, 1.8, 82)
            else:
                for i in range(8):
                    s.note(3, v[(i * 3) % 4] + 12, t0 + half * 2.0 + i * 0.25, 0.24, 68 + (10 if i in (0, 4) else 0))
                # Driving tremolo-like repeated string stabs
                for b in (0.0, 0.5, 1.0, 1.5):
                    for sn in v[:3]:
                        s.note(4, sn, t0 + half * 2.0 + b, 0.30, 68 if b in (0.0, 1.0) else 56)
                # Trombone heavy downbeat punch
                s.note(2, root + 12, t0 + half * 2.0, 0.6, 86 if sec == 2 else 74)
                # Relentless bass gallop
                for off in (0.0, 0.5, 1.0, 1.5):
                    s.note(5, root if off < 1.0 else fifth, t0 + half * 2.0 + off, 0.36, 96 if off in (0.0, 1.0) else 80)
            # Timpani thunder
            s.note(6, root if root >= 36 else root + 12, t0 + half * 2.0, 0.55, 86 if sec != 1 else 62)

        # Percussion cadence
        if sec == 1:
            s.note(9, 36, t0, 0.16, 76)
            s.note(9, 38, t0 + 2.0, 0.14, 58)
            if bar == 15:
                for i in range(16):
                    s.note(9, 38, t0 + i * 0.25, 0.12, 40 + i * 5)
        else:
            for off in (0.0, 1.0, 2.0, 2.5, 3.0):
                s.note(9, 36, t0 + off, 0.14, 92 if off in (0.0, 2.0) else 76)
            for off in (0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 3.75):
                s.note(9, 38, t0 + off, 0.11, 68 if off in (1.0, 3.0) else 52)
    return s


# =====================================================================
# 5. VICTORY FANFARE — D-major Kossuth-nóta & Theater Triumph (16 bars @ 120 BPM)
# =====================================================================
def build_victory_fanfare() -> Score:
    s = Score(bpm=120, bars=16)
    s.setup(0, 56, pan=52, vol=104, reverb=62)  # Trumpet fanfare
    s.setup(1, 40, pan=72, vol=104, reverb=64)  # Violin soaring
    s.setup(2, 73, pan=42, vol=92,  reverb=68)  # Flute shimmer
    s.setup(3, 15, pan=34, vol=90,  reverb=68)  # Cimbalom sparkle
    s.setup(4, 48, pan=80, vol=94,  reverb=66)  # Strings warm pad
    s.setup(5, 42, pan=58, vol=98,  reverb=54)  # Cello
    s.setup(6, 47, pan=50, vol=96,  reverb=64)  # Timpani
    s.setup(9, 0,  pan=64, vol=88,  reverb=46)  # Snare & crash

    fanfare_a = [
        ("D5", 0.5, 1.05), ("A4", 0.5, 0.94), ("D5", 0.5, 1.02), ("F#5", 0.5, 1.08), ("A5", 1.5, 1.15), ("G5", 0.5, 0.96),
        ("F#5", 1.0, 1.06), ("D5", 0.5, 0.96), ("E5", 0.5, 0.94), ("F#5", 1.5, 1.06), (None, 0.5, 0.0),
        ("G5", 0.75, 1.08), ("F#5", 0.25, 0.92), ("E5", 0.5, 0.96), ("D5", 0.5, 0.94), ("E5", 1.0, 1.02), ("A4", 1.0, 0.92),
        ("B4", 0.5, 0.96), ("D5", 0.5, 1.00), ("F#5", 1.0, 1.06), ("E5", 1.5, 1.04), (None, 0.5, 0.0),
        ("A5", 1.0, 1.14), ("F#5", 0.5, 1.02), ("D5", 0.5, 0.96), ("G5", 1.0, 1.08), ("B5", 1.0, 1.14),
        ("A5", 0.75, 1.12), ("G5", 0.25, 0.94), ("F#5", 0.5, 1.02), ("E5", 0.5, 0.98), ("D5", 1.5, 1.08), (None, 0.5, 0.0),
        ("E5", 0.5, 1.00), ("F#5", 0.5, 1.04), ("G5", 0.5, 1.08), ("A5", 0.5, 1.12), ("A5", 1.0, 1.10), ("C#6", 1.0, 1.16),
        ("D6", 2.5, 1.18), (None, 1.5, 0.0),
    ]
    prog_a = [("D", "D"), ("D", "Bm"), ("G", "A"), ("G", "A"), ("D", "G"), ("D", "D"), ("Em", "A"), ("D", "D")]
    prog_b = [("G", "D"), ("A", "D"), ("Bm", "F#m"), ("G", "A"), ("D", "G"), ("Bm", "Em"), ("A", "A"), ("D", "A")]
    prog = prog_a + prog_b

    # Pass A: Trumpet fanfare + Flute shimmer + Violin doubling
    s.phrase(0, 0, fanfare_a, vel_base=92)
    s.phrase(1, 0, fanfare_a, vel_base=96)
    s.phrase(2, 0, fanfare_a, vel_base=70)
    # Pass B: Soaring celebratory violin & flute reprise (warm theater glow)
    s.phrase(1, 8, [
        ("B5", 1.0, 1.06), ("G5", 0.5, 0.94), ("D5", 0.5, 0.92), ("A5", 1.5, 1.10), ("F#5", 0.5, 0.98),
        ("E5", 0.75, 1.00), ("A5", 0.25, 0.94), ("G5", 0.5, 0.98), ("E5", 0.5, 0.92), ("F#5", 1.5, 1.06), (None, 0.5, 0.0),
        ("D5", 0.5, 0.96), ("F#5", 0.5, 1.02), ("B5", 1.0, 1.10), ("A5", 1.0, 1.04), ("F#5", 1.0, 0.96),
        ("G5", 1.0, 1.04), ("B5", 0.5, 1.08), ("G5", 0.5, 0.96), ("A5", 1.5, 1.10), (None, 0.5, 0.0),
        ("F#5", 0.75, 1.06), ("G5", 0.25, 0.94), ("A5", 1.0, 1.10), ("B5", 1.0, 1.12), ("G5", 1.0, 1.02),
        ("F#5", 1.0, 1.04), ("D5", 0.5, 0.96), ("B4", 0.5, 0.92), ("E5", 1.0, 1.02), ("G5", 1.0, 1.06),
        ("A5", 0.5, 1.08), ("G5", 0.5, 0.98), ("F#5", 0.5, 1.00), ("E5", 0.5, 0.96), ("A5", 1.5, 1.12), ("C#6", 0.5, 1.12),
        ("D6", 2.0, 1.18), ("A5", 1.0, 1.00), (None, 1.0, 0.0),
    ], vel_base=98)
    s.phrase(2, 8, [
        ("D6", 2.0, 0.78), ("D6", 2.0, 0.80), ("C#6", 2.0, 0.76), ("D6", 2.0, 0.80),
        ("D6", 2.0, 0.78), ("C#6", 2.0, 0.76), ("B5", 2.0, 0.76), ("C#6", 2.0, 0.80),
        ("D6", 2.0, 0.80), ("D6", 2.0, 0.80), ("D6", 2.0, 0.78), ("B5", 2.0, 0.76),
        ("C#6", 2.0, 0.80), ("E6", 2.0, 0.84), ("D6", 2.5, 0.86), (None, 1.5, 0.0),
    ], vel_base=72)

    for bar, (c1, c2) in enumerate(prog):
        t0 = bar * 4.0
        for half, ch_name in enumerate([c1, c2]):
            v = CHORDS[ch_name]
            root, fifth = BASS_ROOT[ch_name]
            for sn in v:
                s.note(4, sn, t0 + half * 2.0, 1.92, 58)
            for i in range(4):
                s.note(3, v[i % 4] + 12, t0 + half * 2.0 + i * 0.5, 0.55, 60 + (6 if i == 0 else 0))
            s.note(5, root, t0 + half * 2.0, 0.9, 84)
            s.note(5, fifth, t0 + half * 2.0 + 1.0, 0.85, 76)
        if bar in (0, 7, 8, 15):
            s.note(9, 49, t0, 1.2, 68)  # Crash cymbal!
        s.note(6, BASS_ROOT[c1][0] if BASS_ROOT[c1][0] >= 36 else BASS_ROOT[c1][0] + 12, t0, 0.8, 74)
        s.note(9, 38, t0 + 1.0, 0.14, 52)
        s.note(9, 38, t0 + 3.0, 0.14, 56)
        if bar in (7, 15):
            for i in range(6):
                s.note(9, 38, t0 + 2.0 + i * 0.33, 0.12, 46 + i * 7)
    return s


def main() -> None:
    if not SF2_PATH.exists():
        raise FileNotFoundError(f"SoundFont missing at {SF2_PATH}")
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    CACHE_DIR.mkdir(parents=True, exist_ok=True)

    builders = [
        ("pilvax_cafe",     build_pilvax_cafe,     "equalizer=f=2800:t=q:w=1.2:g=1.2"),
        ("pest_march",      build_pest_march,      "equalizer=f=3200:t=q:w=1.2:g=1.5"),
        ("tactical_battle", build_tactical_battle, "equalizer=f=3500:t=q:w=1.2:g=1.5"),
        ("revolution_boss", build_revolution_boss, "equalizer=f=3500:t=q:w=1.2:g=1.6"),
        ("victory_fanfare", build_victory_fanfare, "equalizer=f=3000:t=q:w=1.2:g=1.3"),
    ]

    total_bytes = 0
    for name, fn, eq in builders:
        out_mp3 = OUT_DIR / f"{name}.mp3"
        loop_sec = fn().render_seamless_mp3(out_mp3, eq)
        size = out_mp3.stat().st_size
        total_bytes += size
        vd = subprocess.run(
            ["ffmpeg", "-i", str(out_mp3), "-af", "volumedetect", "-f", "null", "-"],
            capture_output=True, text=True
        )
        mean_v = next((ln.strip() for ln in vd.stderr.splitlines() if "mean_volume" in ln), "?")
        max_v = next((ln.strip() for ln in vd.stderr.splitlines() if "max_volume" in ln), "?")
        print(f"  {name:16s} loopSec={loop_sec:6.3f}s  size={size // 1024:4d} KB  {mean_v}  {max_v}")
    print(f"Total soundtrack size: {total_bytes / (1024 * 1024):.2f} MB")


if __name__ == "__main__":
    main()
