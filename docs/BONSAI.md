# Bonsai

MiKo's idea, 2026-12-24: a bonsai is an open terrarium of a sort, so the game could grow in that direction. This is a proposal with a first version to try, behind the switch `bonsai`. Nothing here is agreed yet.

**In short:** it fits, and the hard part works. A tree can be made of branches that a player cuts and bends, and it grows on from there. It gives the game something that jars lack: a reason to do a little with your hands each time you return.

![One young tree, shaped in two ways](pr/bonsai.jpg)

The shapes in the picture were cut by a script that made six visits, nine days apart. They show what the tree can become, not how the tools feel in the hand.

## How it plays

**The first five minutes.** You get a young tree that was left alone for six weeks, so it has too many branches. You look for the tree in it. What would fall lights up under the pointer, a click cuts it, and it drops into the tray. Cutting away shows the trunk, which is a pleasure at once and needs no waiting.

**The next day.** Pale green shoots stand where you cut.

**The tenth visit.** The crown is denser where you clipped it, the trunk is a little thicker, and the cuts have healed. You shorten what grew too long, or change your mind about a branch. **Watch its life** shows how it came to be.

| Tool | What it does |
|---|---|
| Cut | Takes a branch off at that place. New shoots come from the cut. Close to the trunk, the branch goes for good |
| Clip | A stroke over the leaves shortens the twigs, which then grow denser |
| Wire | Bends a branch. The copper wire comes off by itself after twelve days, and the branch stays |

## How it stays calm

- **Nothing can go wrong.** No watering, no illness, no wrong cut. A fifth of the trunk always stays and sprouts again, and undo takes back any step, also after a reload.
- **Growth never undoes a shape.** Wood grows only at its tips, so nothing ever moves. A cut branch makes up for part of what went, never for all of it.
- **Staying away costs nothing.** The tree grows a little past its shape and then rests.
- **No score for a good tree,** and no styles to complete.

## What it shares with the jars

The tray is a vessel like the others, only of clay and open. So the soil, moss, stones, shadows and light come from the jars without changes. What is new is the tree: its seed, its age and a list of what was done to it and when. The shape is worked out from those, as for every other plant.

The tree is a kind of its own because the trees in the jars are finished shapes. Their branches have no lasting names, so a cut could not be remembered.

## Not good yet

- **Only looked at in still pictures and driven by a script.** Nobody has held the shears yet. Whether Clip and Wire feel good is the first thing to find out.
- **Speed is not measured on the Mac.** Working out the tree takes 15 to 55 ms on a cloud machine. That happens while it is being cut or bent or while growth is played, and not while one only looks.
- **The bark is blotchy up close,** and the tray is a stand-in.
- **There is one kind of tree.** It behaves like a Chinese elm, because elms sprout readily after a cut.
- **An old clip is forgotten when the same twig is clipped again,** to keep the save small. Watch its life then shows that twig without the earlier one. In a test with twenty full clippings the save grew to about 200 KB, against 8 KB for a jar, so it needs a shorter way of writing before it joins the shelf.
- **No sound,** and it can't be saved to a file.

## If MiKo likes it

1. **Feel first.** MiKo plays it on the Mac, and the shears, the falling branch and the wire are improved until they are a pleasure.
2. **Into the game.** The tray becomes a vessel in **Start a new jar**, and the tree something placed in it. Then moss, stones, the rake, seasons, day and night and photos work in it too. This needs one change to the save format.
3. **More trees and trays.** A maple for its autumn, a pine with needles in pads, a cherry for its blossom. Each needs its own way of answering a cut. Three trays from Blender: a shallow oval, a deep square and a rough slab of stone.
4. **Later:** roots over a rock, a small forest in one tray, silver dead wood.

I would do step 1 now and leave the rest until the jars are one game, as [ROADMAP.md](ROADMAP.md) proposes. A second kind of terrarium should not arrive before the first is finished.
