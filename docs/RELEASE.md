# A version for friends

Friends keep one version while main moves on. It gets a name with a number, such as `friends-1`, and never changes. Its name is shown under Settings, and also when the game can't start.

## Before the first one

In `src/app/release.ts`, `WHOLE_GAME` is `false`: the plain address opens the game with its experiments off. Setting it to `true` makes the plain address the whole game, with everything that is not marked `apart` in `src/app/tries/`, and with no word about trying. That one line waits for the owner's yes.

Until then `?game=whole` shows exactly what friends would get, and afterwards `?game=before` still shows the other one. What is `apart` stays behind `?try=`, in both.

## Freezing one

On a commit of main that was played and is good, with nothing uncommitted:

```
npm run freeze -- friends-1
```

It installs exactly the listed packages, runs all checks and the smoke test, builds the game into `frozen/friends-1`, and marks the commit with a tag of that name. If something fails, there is no tag and no folder. Nothing leaves the computer: pushing the tag (`git push origin friends-1`) and putting the folder online are steps of their own, and the owner decides about them.

A link in a chat shows the name, one sentence and a picture (`public/link.jpg`). Chats fetch a picture only from a full address, so the address has to be known when the version is made: `npm run freeze -- friends-1 https://where-it-will.be/`. It is only written into the page. Without it everything works, and links show the sentence alone.

The folder is the whole game, and says itself how it wants to be served. `docs/HOSTING.md` has the steps for putting it online, and `npm run hosted -- friends-1 https://where-it-is.example/` asks an address whether it is served right. It needs no server of its own, only a place for files, and works at any address, also below another page. Opening `index.html` from the disk does not work, because browsers load no modules from there. To look at it: `npx vite preview --outDir frozen/friends-1`.

## Mending one

Only what is broken is mended while friends play. Start a branch from the tag (`git switch -c mend friends-1`), bring in the one fix, and freeze it as `friends-2`. Put it at the same address, because jars are kept for each address and don't move by themselves (`docs/HOSTING.md` says how they can). Keep the folder of the version before it in `frozen/`: the new one takes along what open pages may still want from it, and it can be put back at any time, or be built again from its tag.

## Jars and versions

- The whole game and the game with its experiments off share one save format. A jar goes from either to the other, and stands as it was left. The smoke test checks it.
- A newer version opens every older jar, from the browser or from a file. `tests/saves` has one of each.
- An older version can't read a jar that a newer format wrote. As long as `SAVE_VERSION` is the same in both, jars go both ways. Once main raises it, a jar saved there no longer opens in the friends' version, though the Jar menu keeps a copy from before the update. So a mended version should not raise it, and the friends' address should never show main, or going back would leave their jars unreadable.

## The day after an update

Rehearsed on 24 December 2026 with two frozen versions at one address, several jars and one that came in a link, from the first version to the second, back and forward again. No jar was lost or changed. What makes it safe:

- **Keep the names of models and sounds.** A page can stay open while the version changes. The files of the game itself are named anew each time, so without the folder of the version before, the old ones are gone. The small parts that a page needs later are therefore fetched as soon as the jar is showing. Models and sounds are fetched when they are wanted, by names that stay.
- A page that the browser had kept may ask for files that are gone. It then loads once more by itself, and says so only if that doesn't help.
- An open page notices when another one saves the jar, puts work of its own on the shelf and loads the newer version.
- Should an older version ever meet a jar in a newer format, it says that the jar is kept and shows an empty one. The jar is on the shelf again once the newer version is back.
- `npm run smoke` checks the first two.
