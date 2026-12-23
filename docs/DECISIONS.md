# Decisions

Technical choices worth remembering, newest last. Anything that changes feel, scope or art direction is the owner's to decide.

## Vite 6 and Vitest 4, not the latest

Vite 8 and Vitest 5 need a newer Node than the 20.11.1 that is the default on the owner's Mac. The brief asks for `npm install` and `npm run dev` to be enough, so we use the newest versions that run there. `package-lock.json` has to be made with npm 11 or later, because npm 10 fails when it works out Vitest's dependencies from nothing. Installing from the lockfile works with both.

## An unreadable save is copied to its own key

A save that cannot be read, including one from a newer version of the game, is copied to `terrarium.unreadable.<time>` before a fresh jar starts. If the copy fails, that visit is not saved, so the original is never overwritten.

## The camera position is saved with the jar

It makes coming back feel like returning to the same spot, and it is part of the versioned save.

## Shaping the soil is a tool you switch on

With it off, dragging anywhere turns the camera. With it on, dragging on the soil shapes it and dragging anywhere else still turns the camera. A drag moves the ground with the pointer, and slopes are kept gentle enough that the soil never forms spikes.

## Undo steps record only what they changed

Each step knows how to take back its own change, instead of restoring a copy of the whole jar. Growth that happened in between is therefore kept.
