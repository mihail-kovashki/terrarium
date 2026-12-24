# Secrets

> **Spoilers.** This page says what some landscapes keep to themselves. MiKo wants to find these alone, so don't name them in posts to MiKo, in the titles or pictures of pull requests, or anywhere in the game.
>
> If something here looks like a fault while you play, it is meant to be there.

Written on 2026-12-24. Each of the twelve landscapes in "Start here" can keep one thing that shows only to those who stay or come back.

## Rules

- **True to the hour, the date or the jar's age.** Whoever waits for it can work it out.
- **Never announced.** No notice, no sentence on return, no entry in what the jar remembers.
- **Nothing is saved.** It all follows from the clock and the jar.
- **It costs nothing while it isn't happening,** and in every other landscape nothing is even made.
- **Never in older jars.** Each belongs to a landscape by its name in the save, and all twelve names are new.
- **The player's jar comes first.** If the ring was taken apart or the deep hole filled in, nothing happens there.
- With reduced motion nothing flashes or circles. It is there, and still.

## The twelve

| Landscape | Name in the save | What happens | When | Status |
|---|---|---|---|---|
| White atoll | `blue-hole` | Something large that glows faintly comes up in the deep hole, turns once, and sinks | From 21:30 to 4:30, every 14 minutes on the clock, for 48 seconds | Built |
| Lighthouse rock | `lighthouse-dusk` | Another light answers far out on the horizon, with two flashes every nine seconds. Only while a lighthouse stands in the jar | From 20:00 to 5:30 | Built |
| Mushroom hollow | `fairy-ring` | The ring has a gap at the front. One more toadstool grows and closes it, and then the middle glows brighter | After the jar's 7th day, over two days | Built |
| Sunken reef | `blue-reef` | The corals let go of their eggs, and pink specks rise through the water. Real reefs do this | From 20:30 to 23:30, in the four nights or so around and after the full moon | Built |
| Floating islands | `island-above` | The chimney of the little house smokes, and its window goes dark | From 6:30 to 9:00, and from 23:00 to 6:00 | Built |
| Northern lights | `aurora-camp` | A shooting star, and the tent glows from inside | Once in every five minutes, or every 40 seconds from 11 to 13 August and 12 to 14 December when there are many, and from 0:06 to 2:36 | Built |
| Greenhouse | `winter-garden` | Footprints in the snow, up to the door and not back | From 6:00 to 11:00 on every third day. From 9:30 new snow covers them | Built |
| Waterfall gorge | `maple-falls` | A rainbow in the spray | In the morning sun, for an hour or two | Idea |
| Red canyon | `canyon-river` | The tall cactus opens its flowers, which real ones do at night | At night | Idea |
| Moonlit dunes | `stranded-ship` | The mist rises, and the ship floats and rocks | Around midnight, for an hour | Idea |
| Mossy forest | `mossy-forest` | Two eyes look out from between the far trees, blink, and are gone | Late at night | Idea |
| Blossom hill | `blossom-cloud` | The big moon is the real one and shows tonight's phase | Always | Idea. At new moon the picture would lose its moon |

## Where they are

- When each happens: `src/sim/secrets.ts`, with tests in `tests/secrets.test.ts`.
- What it looks like: `src/app/extras/secrets.ts`.
- The switch is `secrets`, which is part of `together`.

To see one now, set the hour with the slider under Time. The deep hole, the far light and the moon follow the real clock beside that, and the ring follows the jar's age.
