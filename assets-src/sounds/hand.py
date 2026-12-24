"""Cuts public/sounds/hand.mp3, what the hand tools sound like, from the recordings in README.md.

    python3 assets-src/sounds/hand.py <folder with the recordings>

Needs numpy and ffmpeg. It prints where everything is, for STROKES and TOUCHES in src/app/handSounds.ts.
"""

import subprocess
import sys
from pathlib import Path

import numpy as np

RATE = 44100
FROM = Path(sys.argv[1])
TO = Path(__file__).parents[2] / "public/sounds/hand.mp3"
# Around each part, so that the little an MP3 shifts in time is never heard.
MARGIN = 0.1
LOUD = 0.1


def cut(name, start, end, filters="anull"):
    done = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", FROM / f"{name}.mp3", "-af", f"aformat=channel_layouts=mono,aresample={RATE},{filters}", "-f", "f32le", "-"],
        capture_output=True, check=True,
    )
    return np.frombuffer(done.stdout, np.float32)[int(start * RATE):int(end * RATE)].astype(float)


def loudness(sound, seconds):
    """How loud it is around each moment."""
    n = int(seconds * RATE)
    window = np.hanning(n) / np.hanning(n).sum()
    padded = np.pad(sound**2, n, mode="reflect")
    return np.sqrt(np.convolve(padded, window, "same")[n:-n] + 1e-9)


def even(sound, how=0.7):
    """Takes out most of the strokes of the hand that was recorded. The player's own hand brings them back."""
    return sound / loudness(sound, 0.15) ** how


def melt(pieces, seconds=0.12):
    """Puts pieces after each other, each melting into the next."""
    n = int(seconds * RATE)
    comes = np.sin(np.linspace(0, np.pi / 2, n))
    whole = pieces[0]
    for piece in pieces[1:]:
        whole = np.concatenate([whole[:-n], whole[-n:] * comes[::-1] + piece[:n] * comes, piece[n:]])
    return whole


def round_and_round(sound, seconds=0.3):
    """Makes the end run into the beginning."""
    n = int(seconds * RATE)
    comes = np.sin(np.linspace(0, np.pi / 2, n))
    return np.concatenate([sound[-n:] * comes[::-1] + sound[:n] * comes, sound[n:-n]])


def without_squeaks(sound, size=2048):
    """Lowers whatever rings out above the frequencies beside it, so that the cloth stays and the squeak goes."""
    hop, window = size // 4, np.hanning(size)
    out = np.zeros(len(sound) + size)
    for at in range(0, len(sound) - size, hop):
        parts = np.fft.rfft(sound[at:at + size] * window)
        size_of = np.abs(parts) + 1e-9
        beside = np.median(np.lib.stride_tricks.sliding_window_view(np.pad(size_of, 30, mode="reflect"), 61), axis=1)
        out[at:at + size] += np.fft.irfft(parts * np.minimum(1, beside / size_of)) * window
    return out[:len(sound)] / 1.5


def strip(pieces, how=0.7):
    bed = round_and_round(melt([even(piece, how) for piece in pieces]))
    bed *= LOUD / np.sqrt(np.mean(bed**2))
    # Single grains that stand out would click.
    return np.tanh(bed / 0.5) * 0.5


def take(sound, comes=0.008, goes=0.08):
    sound = sound.copy()
    a, b = int(comes * RATE), int(goes * RATE)
    sound[:a] *= np.linspace(0, 1, a)
    sound[-b:] *= np.linspace(1, 0, b) ** 2
    return np.tanh(sound * LOUD * 1.6 / loudness(sound, 0.06).max() / 0.7) * 0.7


sand = "highpass=f=160,equalizer=f=470:t=q:w=1.5:g=-5"
raked = "highpass=f=250,lowpass=f=6000"
garden = "highpass=f=900:p=2,highpass=f=700"
earth = "highpass=f=90"
# A rake catches and lets go, and made even it is only a hiss, so it keeps more of its strokes.
# Where the cloth moves over the glass.
cloths = [(1.6, 2.0), (3.15, 3.45), (6.5, 6.85), (7.3, 7.6), (9.5, 9.75), (12.3, 12.7), (15.05, 15.4), (15.9, 16.2), (17.5, 17.85), (18.5, 18.8)]
bottle = "highpass=f=700:p=2"
stone = "highpass=f=45,lowpass=f=1500"

STROKES = {
    "sand poured": strip([cut("627070", 12, 16, sand), cut("627070", 27.5, 31.5, sand)]),
    "soil poured": strip([cut("260130", 3.4, 6.4, earth), cut("260130", 17.3, 20.6, earth)]),
    "sand raked": strip([cut("511743", 45, 52, garden)], 0.3),
    "soil raked": strip([cut("260130", 13, 19.5, raked)], 0.45),
    "cloth": strip([without_squeaks(cut("0689", a - 0.05, b + 0.05, "highpass=f=220"))[2200:-2200] for a, b in cloths]),
}
TOUCHES = {
    "plant": [take(cut("260130", at, at + 0.42, "highpass=f=70,lowpass=f=5000"), 0.03, 0.2) for at in (13.35, 13.95, 15.05, 15.6, 16.05)],
    "stone": [take(cut("325268", a, b, stone), 0.004, 0.15) for a, b in ((0.99, 1.4), (2.52, 2.76), (2.76, 3.02))],
    "spray": [take(cut("212178", a, b, bottle), 0.02, 0.1) for a, b in ((0.62, 1.0), (1.58, 1.86), (3.15, 3.5), (4.12, 4.55), (5.8, 6.2))],
}

margin = int(MARGIN * RATE)
parts, at = [], 0


def lay(sound, goes_round):
    """Adds a part and says where it is."""
    global at
    around = (sound[-margin:], sound[:margin]) if goes_round else (np.zeros(margin),) * 2
    parts.extend([around[0], sound, around[1]])
    start = at + margin
    at += len(sound) + 2 * margin
    return round(start / RATE, 3), round((start + len(sound)) / RATE, 3)


for name, bed in STROKES.items():
    print(name, lay(bed, True))
for name, takes in TOUCHES.items():
    print(name, [lay(one, False) for one in takes])

subprocess.run(
    ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-ar", str(RATE), "-c:a", "libmp3lame", "-b:a", "80k", "-map_metadata", "-1", "-fflags", "+bitexact", TO],
    input=np.clip(np.concatenate(parts), -0.98, 0.98).astype(np.float32).tobytes(), check=True,
)
