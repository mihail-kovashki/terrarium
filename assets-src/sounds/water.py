"""Cuts the sounds of water, public/sounds/{rain,stream,waterfall,underwater}.mp3, from the recordings in README.md.

    python3 assets-src/sounds/water.py <folder with the recordings>

Needs numpy and ffmpeg.

Water that runs evenly is hard to tell from the noise of an empty channel. What makes it water are
the drops and gurgles, each at a pitch of its own. So every pitch is made quieter while nothing
happens there, and what sticks out stays as it is.
"""

import subprocess
import sys
from pathlib import Path

import numpy as np

RATE = 44100
FROM = Path(sys.argv[1])
TO = Path(__file__).parents[2] / "public/sounds"
LENGTH = 45
LOUD = 0.1
SIZE, STEP = 1024, 256


def cut(name, start, seconds, filters="anull", channels=1):
    done = subprocess.run(
        ["ffmpeg", "-v", "error", "-ss", str(start), "-t", str(seconds), "-i", next(FROM.glob(f"{name}*.mp3")),
         "-af", f"aresample={RATE},aformat=channel_layouts={'mono' if channels == 1 else 'stereo'},{filters}", "-f", "f32le", "-"],
        capture_output=True, check=True,
    )
    return np.frombuffer(done.stdout, np.float32).reshape(-1, channels).T.astype(float)


def smooth(values, axis):
    """Each with its neighbours, so that no single pitch rings by itself."""
    return (np.roll(values, 1, axis) + 2 * values + np.roll(values, -1, axis)) / 4


def lively(sides, how, least=0.25):
    """Makes the lulls of every pitch quieter, down to `least`. With `how` at 1 they are twice as deep in dB."""
    window = np.sqrt(np.hanning(SIZE + 1)[:-1])
    padded = np.pad(sides, ((0, 0), (SIZE, SIZE)))
    count = (padded.shape[1] - SIZE) // STEP
    frames = np.stack([padded[:, i * STEP:i * STEP + SIZE] * window for i in range(count)], axis=1)
    pitches = np.fft.rfft(frames, axis=2)
    # Both sides together, so that nothing jumps from one to the other.
    power = (np.abs(pitches) ** 2).mean(axis=0)
    power = smooth(smooth(smooth(power, 0), 1), 1) + 1e-12
    usual = np.percentile(power, 80, axis=0)
    gain = np.clip((power / usual) ** (how / 2), least, 1)
    frames = np.fft.irfft(pitches * smooth(gain, 0), SIZE, axis=2) * window
    out = np.zeros_like(padded)
    for i in range(count):
        out[:, i * STEP:i * STEP + SIZE] += frames[:, i]
    return out[:, SIZE:SIZE + sides.shape[1]] / (SIZE / STEP / 2)


def at(sound, loud=LOUD):
    return sound * loud / np.sqrt((sound**2).mean())


def around(sound, first):
    """The same recording from another moment on, its end melting into its beginning."""
    n, soft = int(first * RATE), RATE
    ramp = np.sin(np.linspace(0, np.pi / 2, soft))
    middle = sound[:, -soft:] * ramp[::-1] + sound[:, :soft] * ramp
    return np.concatenate([sound[:, n:-soft], middle, sound[:, soft:n]], axis=1)


def wide(left, right, over=0.3):
    """Two recordings with one microphone, one more on the left and the other on the right."""
    n = min(left.shape[1], right.shape[1])
    left, right = left[0, :n], right[0, :n]
    return np.stack([left + over * right, right + over * left])


def mix(*sounds):
    n = min(sound.shape[1] for sound in sounds)
    return sum(sound[:, :n] for sound in sounds)


def save(name, sound, rate):
    sound = at(sound)
    # Only the strongest drops are held back a little.
    sound = np.where(np.abs(sound) > 0.5, np.sign(sound) * (0.5 + 0.3 * np.tanh((np.abs(sound) - 0.5) / 0.3)), sound)
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "2", "-i", "-", "-c:a", "libmp3lame", "-b:a", f"{rate}k",
         "-map_metadata", "-1", "-fflags", "+bitexact", TO / f"{name}.mp3"],
        input=sound.T.astype(np.float32).tobytes(), check=True,
    )


# A light rain on banana leaves, from a part without birds, and close in front single drops on raspberry
# leaves. Those are a short recording, so they come twice, the second time from the other side.
bed = lively(cut("water-1", 522, LENGTH, "highpass=f=150,treble=g=-4:f=5000:w=0.6", 2), 0.8)
drops = lively(cut("water-2", 0, 24, "highpass=f=250:p=2", 2), 1.6, 0.03)
save("rain", mix(at(bed), at(np.concatenate([drops, drops[::-1]], axis=1), 0.05)), 80)

# A thin brook over stones, without the rumble below it.
save("stream", lively(cut("water-3", 40, LENGTH, "highpass=f=220,treble=g=-5:f=4500:w=0.6", 2), 0.9), 80)

# A small waterfall, softer above, and the weight of a mill dam far behind it.
fall = lively(cut("water-6", 0, LENGTH, "highpass=f=200:p=2,highshelf=g=-9:f=2600:w=0.6"), 0.9)
dam = cut("water-5", 0, LENGTH, "highpass=f=70,lowpass=f=420:p=2", 2)
save("waterfall", mix(at(wide(fall, around(fall, 21))), at(dam, 0.022)), 80)

# The hum of a slow river, with its bubbles brought forward because small speakers hardly play a hum,
# and quietly in it a real recording from below a waterfall.
hum = cut("water-7", 176, LENGTH, "highpass=f=50,bass=g=-7:f=170:w=0.7,highshelf=g=9:f=450:w=0.6", 2)
below = lively(cut("water-8", 4, LENGTH, "highpass=f=180,lowpass=f=700:p=2"), 1.2)
save("underwater", mix(at(hum), at(wide(below, around(below, 19)), 0.045)), 64)
