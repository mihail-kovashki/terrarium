# Terrarium

A calm browser game about building a small terrarium in a glass jar and coming back to find it has grown a little. Nothing can go wrong in it: no death, timers, scores or streaks.

![Seventy-one landscapes, each in its own jar](docs/pr/seventy-one.jpg)

## Play

You need Node 20.11.1 or newer.

```
npm install
npm run dev
```

The browser opens by itself. Choose a landscape, shape the ground, put plants, rocks and wood in, and leave it alone for a while. It saves itself in the browser, and **Jar** can save a copy to a file.

Under **Time** there is a way to let days pass at once, and a list of experiments to try, such as water, day and night, and visitors. They are off until you switch them on.

## Work on it

| | |
|---|---|
| `npm run check` | types, tests and build |
| `npm run smoke` | plays the built game for a moment in a real browser, and measures the first download |
| `npm run play:random` | plays whole games at random with every experiment on, and checks undo, redo and saving. Run it after large changes |
| `npm run pictures` | takes a picture of every landscape into `pictures/` |

`npm run smoke`, `npm run play:random` and `npm run pictures` need Playwright, which is not among the game's own packages.

- [`docs/BRIEF.md`](docs/BRIEF.md): what the game should be. Start here
- [`docs/LANDSCAPES.md`](docs/LANDSCAPES.md), [`docs/MODELS.md`](docs/MODELS.md) and [`docs/TOOLS.md`](docs/TOOLS.md): what is built and what is planned
- [`docs/STYLE.md`](docs/STYLE.md): colours, sizes and budgets
- [`docs/DECISIONS.md`](docs/DECISIONS.md): why things are the way they are
- [`docs/IDEAS.md`](docs/IDEAS.md): ideas and experiments
- [`CLAUDE.md`](CLAUDE.md): the rules the code keeps, and how work is done
