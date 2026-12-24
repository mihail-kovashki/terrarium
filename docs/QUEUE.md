# The merge queue

Put the label `queued` on a pull request that is ready, and start the queue in case it is idle:

```
gh api -X POST repos/mihail-kovashki/terrarium/actions/workflows/queue.yml/dispatches -f ref=main
```

That is the same as **Run workflow** on the page of the workflow `Queue`, and does no harm while it is busy. The workflow then does the rest:

1. It takes the pull requests that got the label first, up to four, and merges them one after the other with main as main is now, on a trial branch (`queue/trial`). One that conflicts only with the others here waits for the next round.
2. It runs all checks on that. When a pull request has all of main in it and its own checks have passed, it goes in alone and they are not run again.
3. If they pass, exactly what was checked becomes main, and GitHub shows the pull requests as merged. Then come the next.
4. If four don't pass together, nobody is blamed yet: it goes on with two at a time, and then with one, until the last of them has had its turn. The branch `queue/fewer` remembers that. Only one that fails alone is taken out.

While it is busy it goes from one to the next without a pause. When it was idle and nobody started it, a timer should notice a new label. GitHub runs timers when it has time for them, which can take long.

No check can hold the queue for ever: tests and the smoke test fail after 8 minutes, and every job ends after 15. A job that is ended like that counts as stopped by hand, and then the queue waits until it is started again.

There is no need to bring a branch up to date with main while it waits.

## When it can't merge

It takes the label off, says why in a comment, and goes on with the next. That happens when there is a conflict with main, when the checks fail, or when the pull request changes something in `.github`, which has to be looked at and merged by hand. Once it is solved, put the label back. It then waits at the end.

A push while it is being checked is fine: it is checked again as it is now. When it was checked together with others, they don't wait for that: what was checked goes in, and the pull request stays open and in the queue with what is new. To hold it back instead, take the label off.

## What it never does

- It merges nothing without the label, no drafts, and nothing from another repository.
- It never pushes to the branch of a pull request.
- What a pull request brings runs only in the checks, which can read the repository and change nothing.

## To stop it

Take the label off a pull request to keep that one out, even while it is being checked. To stop the whole queue, open Actions, Queue, and choose Disable workflow. When something happens that it doesn't expect, it stops by itself and leaves main alone. Run workflow on the same page starts it again, and so does the timer, every ten minutes, unless the workflow is disabled.

`DRY=1 node scripts/queue.mjs pick` says whose turn it is, and changes nothing.
