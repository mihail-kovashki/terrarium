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

The same script gives a slightly different mesh on the PC than on the Mac, with other seams in its texture. So a finished model is only built again on the machine that made it, and the pull request that adds models says which one that was. `DECISIONS.md` has the measurements.

`assets-src/build.py` does not run on Windows yet, because it uses `fcntl`, `nice` and the load average. Until it does, the PC can run the script of a single family, and the list and the checks have to be made on the Mac.

## On the PC

- The owner and another project use it too. Stay inside the project's folder, and don't stop programs you didn't start.
- One heavy job at a time. Look at the graphics card and the free memory first, wait if the card is busy, and leave several GB of the 16 free.
- Use Blender through background scripts. The owner has to start its MCP by hand.
- Ubuntu (WSL) belongs to the other project's setup. Don't use it until the owner says it is ready, and never reinstall, reset or reconfigure it. It may take up to 6 GB of memory once it runs, so count on that. Ask the owner before changing that limit, which is in `.wslconfig`.
- Node.js and `gh` are in `.tools/` in the project's folder, which Git ignores there. The Node.js installed in Windows is older and belongs to other projects, so leave it as it is.
- The graphics card is stronger than the Mac's. Frame times from it say nothing about a weak computer.
