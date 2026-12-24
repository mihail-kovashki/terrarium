#!/bin/sh
# Cuts the sounds of the game from the recordings in README.md.
#
#   sh assets-src/sounds/cut.sh <folder with the recordings>
#
# The recordings are too large for the repository. README.md says where they are.
set -e
from=$1
to=$(dirname "$0")/../../public/sounds
mp3="-ar 44100 -c:a libmp3lame -b:a 80k -map_metadata -1 -fflags +bitexact"

# Leaves: one tree on the left and another on the right, from two parts of a recording with one microphone.
# The rumble of the wind in the microphone goes, the rustling comes forward, and the lulls are quieter than they were.
one="highpass=f=320:p=2,highpass=f=200,treble=g=5:f=2200:w=0.6,volume=8dB,compand=attacks=0.25:decays=0.7:points=-80/-100|-46/-56|-34/-38|-24/-24|-10/-10|0/-3"
ffmpeg -v error -y -ss 66 -t 46 -i "$from/0659.mp3" -ss 18 -t 46 -i "$from/0659.mp3" -filter_complex \
  "[0]aformat=channel_layouts=mono,$one[a];[1]aformat=channel_layouts=mono,$one[b];[a][b]amerge,pan=stereo|c0=0.9*c0+0.2*c1|c1=0.2*c0+0.9*c1,lowpass=f=12000,volume=4dB,alimiter=limit=0.8:level=0" $mp3 "$to/leaves.mp3"

# Waves: small ones on sand, played slower so that they are larger, with the surf of the Atlantic far behind them.
ffmpeg -v error -y -ss 96 -t 42 -i "$from/1446.mp3" -ss 20 -t 52 -i "$from/0698.mp3" -filter_complex \
  "[0]aresample=44100,asetrate=35280,aresample=44100,highpass=f=70,treble=g=3:f=2500:w=0.6,compand=attacks=0.2:decays=0.9:points=-80/-92|-40/-46|-26/-28|-12/-13|0/-5[near];[1]aresample=44100,lowpass=f=700,highpass=f=60,volume=-13dB[far];[near][far]amix=inputs=2:normalize=0:duration=first,volume=-1dB,alimiter=limit=0.8:level=0" $mp3 "$to/waves.mp3"
