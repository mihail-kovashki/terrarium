# Bold ideas

What could turn a pleasant jar into something people love and come back to, without breaking the calm. Written on 2026-12-23. Nothing here is a commitment, and MiKo decides what stays.

**The test for every idea:** would it still be nice if the player never came back? If it only works by making them feel they are missing something, it is not for this game. No timers, collections to complete, streaks, needs or rewards.

## Picked to try first

### 1. The day in the jar

The jar follows the player's own clock. Morning is pale and low, noon is clear, evening is gold, and night is deep blue with a little moonlight and a few fireflies. Someone who opens the game before bed sees a different jar than at lunch. This gives a reason to come back that asks nothing of anyone.

Built, and waiting for MiKo to see it: `?try=day`, with a slider for the hour under **Time**. `npm run pictures -- --view=hour=23` takes pictures of any hour.

### 2. Still water

Water has a level, and the ground can rise above it. Pulling the soil down makes a pond, and leaving a hill makes an island. The shaping tool gets a second meaning without a new rule. About 25 of the hundred landscapes need water.

### 3. Visitors (being tried, `?try=visitors`)

Small creatures move in quietly. A snail crosses the moss, a beetle rests on a log, a moth comes at night. What visits depends on what is planted. They are never fed, never leave because of the player and never touch the arrangement. The best moment is noticing one that was not there before.

### 4. Watch it grow

A jar already knows every plant's seed and age, so its whole life can be drawn again from planting to today, in about fifteen seconds. It costs little, needs no new save data and may be the thing people want to show to others.

## Good, and later

- **A shelf by the window.** All of a player's jars in a row, each alive and at its own age. With a hundred landscapes this becomes the front door of the game. Issue #41 is the first step.
- **Photo and postcard.** Hide the interface, choose the focus and the blur, and save a picture with the jar's name and age.
- **A film of your own jar.** Being tried behind the switch `film`: a slow turn, a day or a year in a few seconds, to keep or send.
- **Mist and touch.** Breathing on the glass, drawing on it with a finger, a spray bottle that leaves drops. Useless and lovely.
- **Real tools.** Long tweezers, a small brush, a spoon and a rake, each with its own feel and sound. More precision for those who want it, and nothing they have to learn.
- **Weather.** Rain on the glass, first snow, fog in the morning. Best after the day in the jar, because it uses the same light.
- **A jar as a gift.** Send a jar as a file or link. It opens with its real age and keeps growing at the other person's place.
- **Notes under the jar.** A small paper label with a name and a date, in the player's words.
- **A quiet sound of place** for each landscape, off by default.

## How experiments work

- Each has a name in `src/app/tryouts.ts`. It is off until switched on under **Time → Try**, or with `?try=water` in the address. The choice is remembered in the browser. `?try=` with nothing turns all of them off.
- With the switch off, the game looks and behaves exactly as before.
- Whatever an experiment adds to the save has to open with the switch off, and in both directions nothing may move or be lost.
- Particles and movement keep the jar from resting. Draw them at a low rate, and stop when the page is hidden or the player prefers reduced motion.
