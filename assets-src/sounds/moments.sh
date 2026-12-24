#!/bin/sh
# Makes public/sounds/night.mp3 and public/sounds/cloth.mp3, one for each moment that has a sound of its own.
#
#     sh assets-src/sounds/moments.sh <folder with 1880.mp3 and 481075.mp3>
#
# docs/ASSETS.md says where the recordings are from.
set -e
from=$1
to="$(dirname "$0")/../../public/sounds"

# Eleven even seconds of crickets. They were recorded close by, so what is sharp in them is taken back.
ffmpeg -v error -y -ss 250 -t 11 -i "$from/1880.mp3" -af "highpass=f=200,highshelf=f=5500:g=-9,volume=-3dB,aresample=44100" -c:a libmp3lame -b:a 96k -map_metadata -1 -fflags +bitexact "$to/night.mp3"

# Two movements that melt into one long slide: it opens softly, slides for two seconds and comes to rest.
# The room it was recorded in is taken out, and so are the sudden tugs. It is a preview of low quality, but there is little above 7000 Hz in soft cloth.
clean="highpass=f=260,highpass=f=200,afftdn=nr=18:nf=-58,lowpass=f=7000,treble=g=4:f=2500:w=0.6,volume=40dB,compand=attacks=0.01:decays=0.25:points=-80/-90|-50/-52|-34/-32|-24/-28|-10/-25|0/-24"
ffmpeg -v error -y -i "$from/481075.mp3" -filter_complex \
  "[0]$clean,asplit[a][b];[a]atrim=start=33.95:end=36.2,asetpts=PTS-STARTPTS,afade=t=in:d=0.5,afade=t=out:st=1.15:d=1.1:curve=qsin[open];[b]atrim=start=10.45:end=12.75,asetpts=PTS-STARTPTS,afade=t=in:d=1.1:curve=qsin,afade=t=out:st=1.05:d=1.25:curve=qsin,adelay=1150[slide];[open][slide]amix=inputs=2:normalize=0,volume=6dB" \
  -ac 1 -ar 44100 -c:a libmp3lame -b:a 64k -map_metadata -1 -fflags +bitexact "$to/cloth.mp3"
