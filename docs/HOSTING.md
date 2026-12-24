# Setup day: a place for friends

For the owner, on the day a frozen version goes online. Nothing here happens by itself, and nothing in this repository publishes anything. Checked against the documentation of both hosts on 24 December 2026.

## First, the address

**Jars belong to the exact address.** Somebody who opens the game at another address finds an empty shelf there, even if it is the same game. So choose the address once, and don't change it while friends play.

- **If you own a domain already,** a part of it such as `jars.your-domain.example` is best. The host can then change later while the jars stay.
- **If not,** the free address of the host is fine for a handful of friends. Moving elsewhere later means that each of them saves a copy of a jar in the Jar menu and opens it at the new address.

## Which host

**Vercel, for a handful of friends.** You have an account there, a folder is put online by dragging it into the browser, and it is free for personal use that earns nothing. A first visit loads about 1.7 MB, and 100 GB a month are free, so friends come nowhere near it.

Cloudflare is the better place once strangers play: visits to files are free without a limit there. It needs a new account and the terminal. With an address of your own, going there later loses no jars.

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
5. With a domain of your own, add it on the same page and send friends only that one.
6. Ask the address whether all is right:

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
4. With a domain of your own, open the Worker, then **Settings**, **Domains & Routes**, **Add**, **Custom Domain**. The domain has to be managed by Cloudflare for that.
5. `npm run hosted -- friends-1 https://NAME.SUBDOMAIN.workers.dev/`

**A mended version:** the same `deploy` line with `frozen/friends-2`, and the same `NAME`.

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
