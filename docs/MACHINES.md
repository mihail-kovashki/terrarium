# Which machine does what

Agreed with the owner on 2026-12-24. Two machines never do the same job, and never work on the same branch.

| Machine | Its work |
|---|---|
| **Mac** | Designing models live in Blender, landscapes, editing tools and all measuring of frame times. The owner plays here |
| **Windows PC** | Heavy Blender jobs that run from a script, such as large renders and batches of new models |
| **Cloud** | Most of the other code. No Blender |

## Taking turns

- A job for the Mac or the PC is a GitHub issue with the label `mac` or `pc` before it starts. Only that machine takes it.
- Branches from the PC start with `claude/pc-`. No machine pushes to a branch of another.
- Only one machine at a time has an open pull request that adds or rebuilds models, because they all change `src/sim/models.json` and `src/sim/footprints.json`.
- Every job starts from the newest `main` and ends in a pull request with the label `queued`. [QUEUE.md](QUEUE.md) has the rest.

## Models are not the same from both

The same script gives a slightly different mesh on the PC than on the Mac, with other seams in its texture. It looks like nothing but rounding: the surfaces lie within a hundredth of the model's size of each other, and moving the detailed model by the smallest possible amount on the PC changes the seams just as much. `DECISIONS.md` has the measurements.

Still, a finished model is only built again on the machine that made it, so that nothing in a saved jar changes. The pull request that adds models says which machine that was.

## On the PC

- The owner and another project use it too. Stay inside the project's folder, and don't stop programs you didn't start.
- One heavy job at a time. Look at the graphics card and the free memory first, wait if the card is busy, and leave several GB of the 16 free.
- `python assets-src/build.py` builds one model at a time there, and waits by itself while less than 4 GB of memory is free, or while the processor or the graphics card is busy. It says so when it waits. `assets-src/windows.py` has the limits.
- Use Blender through background scripts. The owner has to start its MCP by hand.
- Ubuntu 24.04 (WSL) is ready and may be used. It is shared with the other project, so never reset or reconfigure it, and leave the other project's folder in it alone. It may take up to 6 GB of memory, so count on that. That limit is in `.wslconfig`, which stays as it is.
- Node.js and `gh` are in `.tools/` in the project's folder, which Git ignores there. The Node.js installed in Windows is older and belongs to other projects, so leave it as it is.
- Before a big update, and after any change to a large shader, run `npm run build` and `npm run first-visit` there, and `npm run first-visit edge`. It plays first visits in new browser profiles and fails when the first picture takes too long or something halts the game. Only Windows shows this, and only on a first visit.
- The graphics card is stronger than the Mac's. Frame times from it say nothing about a weak computer.
