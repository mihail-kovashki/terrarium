# Safari

On an iPhone nearly every browser runs on Safari's engine, WebKit, so a friend with one will see this and nothing else.

On 2026-12-24 the friends' version (`?game=whole`) was played in the Mac's own WebKit (macOS 27.2.1, M-series graphics, 1366 × 820, an empty profile), beside Chromium with the same steps. That is Safari's engine and not Safari: its settings, its windows and its rules for storage weren't part of it.

## What was found

| | In WebKit |
|---|---|
| First minute, planting, spoon, rake, path, pull, smooth, pour, layers, undo | Same picture as in Chromium, 57 to 61 frames a second |
| Sound of the place and of the hand | Heard inside the page, about as loud. Nobody listened to it |
| Shelf by day and in the evening | Same picture, and smooth |
| Picture and postcard | Saved, 4108 × 3020 |
| Films | **Mended (#391).** No other program could open their sound, and they looked pale |
| A gift there and back (`&try=gift`) | Works, and the jar is known again |
| Coming back the next evening | Works, but the first six seconds ran at 40 to 57 frames a second, and at 61 in Chromium. Other work was running on the Mac, so this is to be measured again before anything is changed |
| First stroke with Path | Stands still once for about 0.2 seconds, 0.1 in Chromium |

Sending and copying were only checked up to the point where the page hands something to the browser.

## Two minutes in Safari itself

In a private window, so that no jar of your own is touched. Open the game with `?game=whole&try=gift`.

1. Choose **A planted jar**, plant a fern, and listen: is there a quiet forest, and a sound when the fern goes in?
2. Pinch on the trackpad over the jar. The jar should come closer, and not the whole page.
3. Press the camera, then **More**, then **Copy**, and paste into Notes. Is it the picture?
4. **More**, **Film**, **A slow turn**, **Save**. Open the file from Downloads: does it have sound, and the colours of the jar?
5. In the menu with the jar's name: **Show or give**, **Give this jar to somebody**, **Copy the link**. Open it in a new private window.

On an iPhone the same, and also: does **Send** open the sheet with Photos in it, and does the sound stay off when the phone is on silent?

Not to be seen in two minutes: Safari clears what a page has kept after a week of use without a visit.

## Testing in WebKit on somebody's Mac

- Never while its owner is at it or people sleep nearby. A hidden test window took the focus, and macOS beeped for every key that nothing took.
- Press keys inside the page, not through the system, and make sure that the window can never take the focus.
- Mute the page. Replace `navigator.share` and the clipboard, which belong to the owner.
