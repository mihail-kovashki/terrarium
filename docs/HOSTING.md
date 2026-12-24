# Setup day: a place for friends

For the owner, on the day a frozen version goes online. Nothing here happens by itself, and nothing in this repository publishes anything. Checked against the documentation of both hosts on 24 December 2026.

## First, the address

**Jars belong to the exact address.** Somebody who opens the game at another address finds an empty shelf there, even if it is the same game.

The owner decided on 24 December 2026 to stay with a free address for now, and perhaps to buy a domain later. So friends start at `NAME.vercel.app`, and the jars can move once (see **Moving house** below). The friends' first version needs nothing special for that. What matters is how the old address is treated:

- **Keep the project on Vercel for good,** also after a move. Only a page at the old address can reach the jars there. If the project is deleted or renamed, they are out of reach.
- **Send friends one address,** and don't change it while they play without moving house.

## Which host

**Vercel, for a handful of friends.** You have an account there, a folder is put online by dragging it into the browser, and it is free for personal use that earns nothing. A first visit loads about 1.7 MB, and 100 GB a month are free, so friends come nowhere near it.

Cloudflare is the better place once strangers play: visits to files are free without a limit there. It needs a new account and the terminal. Going there later is a move to another address, like any other.

## Before either

1. Say yes to `WHOLE_GAME` in `src/app/release.ts` (see `docs/RELEASE.md`), or ask Claude to change it.
2. Choose the name in the address. Below it is `NAME`.
3. In the Terminal, in the folder of the game, on main and up to date:

   ```
   npm run freeze -- friends-1 https://NAME.vercel.app/
   ```

   On Cloudflare, do its first two steps before this, and give the address they lead to. It should be the right one, because a link in a chat finds its picture there. It takes a few minutes, and the game is then in `frozen/friends-1`.

## Vercel

1. Open [vercel.com/drop](https://vercel.com/drop) and sign in.
2. Drag the folder `frozen/friends-1` from the Finder onto the page.
3. Choose your team, enter `NAME` as the project's name, and press **Deploy**.
4. Open the project, then **Settings**, then **Domains**. The address for friends is the short one there, `NAME.vercel.app`. Longer ones with more words or letters in them lead to the same game, but jars made there are kept apart, so never send those.
5. Ask the address whether all is right:

   ```
   npm run hosted -- friends-1 https://NAME.vercel.app/
   ```

**A mended version:** freeze `friends-2`, open the same project in the dashboard, and drag `frozen/friends-2` onto it. Dropping it on vercel.com/drop again would make a new project with a new address. Then ask `npm run hosted` again.

Don't rename the project or connect it to GitHub. A new name can change the address, and once connected, every change on main could go to friends.

## Cloudflare

1. Make a free account on [dash.cloudflare.com](https://dash.cloudflare.com/sign-up).
2. In the dashboard open **Workers & Pages**. Beside **Your subdomain**, choose the second part of the address with **Change**. It holds for everything you put there, so it should not change again.
3. In the Terminal, in the folder of the game:

   ```
   npx wrangler login
   npx wrangler deploy --name NAME --assets frozen/friends-1 --compatibility-date 2026-12-24
   ```

   The first one opens the browser, where you press **Allow**. The second one says the address at the end: `https://NAME.SUBDOMAIN.workers.dev`. That is the one for `npm run freeze` as well.
4. `npm run hosted -- friends-1 https://NAME.SUBDOMAIN.workers.dev/`

**A mended version:** the same `deploy` line with `frozen/friends-2`, and the same `NAME`.

## Moving house

For the day the game gets a domain of its own. The old address then shows one small page with a button. It opens the new address, hands over all jars, trees, names and settings, and says goodbye only when the new one has confirmed that they are kept there. It goes from page to page inside the friend's browser, without a server or an account.

1. In `scripts/hosting.mjs`, add the old address to `MOVED_FROM`, such as `["https://NAME.vercel.app"]`, and merge that. The new place takes jars from nowhere else. Leave it there for good, because a friend may come back after a year.
2. Freeze the next version with the new address: `npm run freeze -- friends-3 https://jars.your-domain.example/`
3. Put it online as a **new project**, with another name, and add the domain there under **Settings**, **Domains**. Don't add it to the old project, because both addresses would then show the same pages. Ask `npm run hosted -- friends-3 https://jars.your-domain.example/`.
4. Rehearse it on this computer: `npm run try-moving`
5. Build the page for the old address: `npm run moving -- https://jars.your-domain.example/`
6. Move your own jars first. Open the old project in the dashboard, drag `frozen/moving` onto it, open the old address and press the button.
7. Tell friends to open their old address once, in the browser they play in. Links with a jar in them that were sent before still work, because the page sends them on.

If something is wrong, drag the last version onto the old project again. The old jars were never touched.

What a friend may meet:

- **The new page is closed too early, or doesn't answer.** The old one says that nothing is lost and offers another try, and also a file with everything that the Jar menu at the new address opens.
- **There are jars at the new address already.** They stay as they are, and the others join them on the shelf. Where both know a name or a setting, the new address keeps its own. If nobody has done anything there yet, everything is as it was at the old one.
- **It is done twice.** Each jar comes only once, even if it has changed at the new address since. What was done at the old one in between comes as a jar of its own.
- **There is no room.** Then nothing is changed at the new address, and both pages say so.

`npm run try-moving` tries all of this between two addresses on this computer. The handing over also worked in WebKit, on which Safari is built. Not tried yet: a real host, a phone, and the game opened from an icon on a phone's home screen, which keeps its own jars. The file is the way out there.

## What `npm run hosted` asks

It only reads. It says `ok` or `FAIL` to each of these, and why:

| It asks whether | When it fails |
| --- | --- |
| the page opens for anybody, and stays at this address | On Vercel, look under **Settings**, **Deployment Protection**: it should be **Standard Protection** or off. A detour to another address means that jars would be kept there |
| it is this version, with all its files | Put the folder online again. Right after an update, wait a minute first |
| browsers keep files as long as they should, and search engines are asked to stay away | The host did not read `vercel.json` or `_headers` in the folder. On Vercel, use the terminal once: `npx vercel deploy --cwd frozen/friends-1 --project NAME --prod`. Uploads that way may have at most 100 MB, and a version has about 60 |
| a missing file is reported as missing | The host shows the front page in its place. Look for a rule for "single-page applications" and switch it off |
| a link in a chat shows its picture | The version was frozen with another address. The game works, and the next version can have the right one |

## What the folder brings along

`npm run freeze` writes this into each version, from `scripts/hosting.mjs`:

- **`vercel.json` and `_headers`** say how long a browser keeps each file without asking. Small pictures: a day. The code: an hour, though its names change with its content and it could be kept for ever. But Cloudflare gives the same rule to a file that is missing, so a browser that asks in the moment of an update would remember that gap for as long. Everything else, above all the page and the models: it asks each time, and loads only what changed.
- **The code of the version before,** if its folder is still in `frozen/`. A page that was open during the update finds the parts it still wants.
- **"Not for search engines",** in both files and in the pages. This only asks them to stay away. Whoever has the address can open the game. `SEARCHABLE` in the same file ends it once the owner says so.

Cloudflare's rules were tried with its own local server. Vercel has none that works without an account, so there `npm run hosted` is the first real test.
