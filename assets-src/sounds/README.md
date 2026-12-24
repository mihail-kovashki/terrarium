# Recordings of leaves and waves

`cut.sh` makes `public/sounds/leaves.mp3` and `public/sounds/waves.mp3` from three recordings. They are too large to keep here, so download them from their pages in [docs/ASSETS.md](../../docs/ASSETS.md) and name them by number, such as `0659.mp3`.

`moments.sh` makes `public/sounds/night.mp3` and `public/sounds/cloth.mp3` from two more.

`hand.py` makes `public/sounds/hand.mp3` from five more, listed there as well, and prints where each part is for `src/app/handSounds.ts`.

`water.py` makes `rain.mp3`, `stream.mp3`, `waterfall.mp3` and `underwater.mp3` in `public/sounds/` from seven more. It looks for files whose names begin with `water-1` (rain on banana leaves), `water-2` (drops on raspberry leaves), `water-3` (small stream), `water-5` (small dam), `water-6` (small waterfall), `water-7` (underwater ambience) and `water-8` (underwater).
