# Tools for building a jar

What the player can do with their hands, and what is planned. MiKo asked for more variety and more precision in the tools on 2026-12-23.

**The rule for all of them:** the bar stays as calm as it was. Someone who only wants to place things never has to see a number, and precision is always one step away. Every tool works with undo, nothing it does can be spoiled by growth, and everything it changes is saved.

| | Tools | State |
|---|---|---|
| Ground | Pull, raise, lower, smooth, level, slope and terrace, with size and strength | Built |
| Layers | Pour or paint soil, sand, white sand, red clay, gravel, pebbles and charcoal, paint moss and short grass, and dig down to what lies below | Built |
| Sand art | Pour layers of gravel, charcoal, moss, soil and coloured sand at the glass, and draw in them with a stick, by hand or in a pattern that repeats evenly all around. Behind the switch `layers` | Trying out |
| Aquarium | A long glass tank instead of the jar, chosen when starting a new one, with a few small fish. Behind the switch `tank` | Trying out |
| Water | A level, set with a slider beside the brushes, from a small pool to a full jar. Behind the switch `water` | Trying out |
| Mister | Spray the glass and the leaves, and wipe the glass with a finger. Fine dew gathers by itself in the morning. Behind the switch `dew` | Trying out |
| By hand | Tweezers that plant, turn and press in with one press, a spoon that carries ground, a rake that draws lines in it, and the mister as a bottle one can see. Behind the switch `hands` | Trying out |
| Views | The whole jar, front, above and close-up, a double click to look closer, and views to come back to | Built |
| Pictures | Soft focus, frames, a postcard with name and age, large files | Built |
| Pose | Tilt freely, bury and lift | Built |
| Exactness | Nudge with the arrow keys, and numbers for place, turn, tilt, height and size | Built |
| Precise tools | Flat views, a grid, snapping, measuring and planning. Off at first | Built |
| Several at once | Choose several things, copy them, and keep them together as a group | Built |
| Scatter | Small stones, leaves, needles, twigs, bark, acorns, petals and shells with a brush, and sweeping them away | Built |
| Moss | Let it grow over rocks and wood | Built |
| Plants | Lean them, and cut them to a ball, dome, cone or flat top, which they keep as they grow | Built |
| History | Redo, and a list of steps to go back to | Built |

## First impression

A new player sees five brushes (pull, dig, pour, paint and scatter). The button with three dots shows raise, smooth and flatten, and flatten holds level, slope and terrace. Sweeping is among the things to scatter.

A thing that was just put down has only its ring. A click on it, or resting the pointer there for a moment, brings its bar with turn, size and remove, and trim once a plant has something to cut. The three dots show the other tools with their names. They stay open for whoever opens them, and keys work either way.

The ways to look at a jar are behind one button, with the camera beside it. Redo and the list of steps appear once there is something in them.

## The bench (being tried, `?try=bench`)

One tray at the bottom shows everything as pictures, and drawers change what lies in it:

| Drawer | What is in it |
|---|---|
| Plant | What suits the landscape. **See all** opens the whole collection, in a few families |
| Ground | The six tools that do most of the work, drawn as real ones: spoon, rake, pull, smooth, pour and layers. **More** shows the others beside them, and a key takes any of them in hand. What a tool needs to know, such as which sand, shows above the tray, and only while that tool is in hand. The spoon shows just the chosen material until it is pressed, and all eleven tools fit beside the drawers from 1280 pixels up |
| Water | The mister and the height of the water. It is there when one of them is |
| Time | The hour, the season and growing ahead |

The corner on the left has the jar's picture and name, which lead to the shelf, new jars and landscapes. The picture is copied from the jar whenever it comes to rest. Its name can be written in the menu there, and is offered once, on the first return to a jar without one. **Watch it grow** lies beside Save and Film when a picture is taken. The one on the right has the views, the camera and the settings: sound, precise tools, keys, how fast it grows, and experiments. All keys work as before, and the drawers follow them.

## Ground

`S` opens the brushes. `1` to `8` choose one, and `[` and `]` change its size. Shift smooths with any brush but Path, and Alt swaps raising and digging.

Pour adds a layer on top, and every layer shows through the glass. Paint changes only the surface and leaves the height alone. Dig, smooth, level, slope and terrace cut into the layers and uncover what lies below, while pull and raise carry them along. A new material is one line in `src/materials.ts`.

Scatter strews small things, and sweep takes them away again. They lie on rocks and wood as well as on the ground, and follow both. A jar holds up to 1,500. A new kind is one line in `src/scatters.ts` and a shape in `src/render/scatter.ts`.

With the experiment on, Water sets how high the water stands. Pressing the ground down then makes a pond, and leaving a hill makes an island. Water lilies float on it, and a ring spreads when something lands in it.

## By hand

With the switch `hands` on, tweezers hold whatever plant is in hand. A click plants as always. Pressing and holding sets it down, dragging sideways then turns it, dragging down presses it into the ground, dragging up draws it larger, and letting go is the end of it. The plant goes into a small hollow: the loose earth lies around it for as long as it is held, and rolls back to the stem when it is let go. Moss, floating plants and the ground under water have no hollow. `-` and `=` set the size of what is in hand, and `,` and `.` turn it, as they do in the jar. With Shift, the next one comes in the same size. Rocks and wood follow the same press without tweezers. They have a weight: the heavier one is, the more it stays behind the hand and leans, it drops when it is let go and works itself into the earth, crumbs hop out from under it, and the plants beside it tremble. A pebble weighs nothing. Beside the jar, a drag still turns the view.

The spoon is the first of the brushes. Dragging carries a spoonful from one place to another, a click adds one of the chosen material, and letting go beside the ground takes it out of the jar. Each is one step to undo. For whole hills the other brushes are quicker.

**Path**, behind the switch `path` and beside the rake, wears a way into moss and grass under the hand, a little deeper each time over. In sand and snow it leaves a track. Shift wipes a path away without touching the one next to it, and undo takes back one way there or back at a time. Left alone, a path slowly grows over from its edges.

The rake follows the pointer as if on a short string, which rounds off its way, and slides around stones, so that lines run around them in rings. Working on the ground wipes the lines away there. Moss and gravel don't take them. A press that misses the ground by a few pixels, with the rake or any brush, still begins there instead of turning the jar.

With `dew` on as well, a glass spray bottle stands beside the pointer while Mist is chosen. Its trigger goes in and the cloud leaves its spout while one presses. It stays to the right of what it wets, so that it never covers it. With Shift, for the finger that wipes, it is put away.

With a finger, everything held stands a little above it, or the hand would cover it. There is nothing to hover with, so a finger with a plant first looks for the place, and lifting it plants. Turning and burying are then in the plant's own bar. The spoon digs right where the finger touches and rises from there, as does a thing that is picked up again, so nothing jumps. A tap brings a spoonful to the spot that was tapped. A second finger calls off what the first one is doing, as Escape does.

## Views

`H` shows the whole jar, `V` the front, `T` from above and `F` goes closer to what is chosen. A double click looks closer at that spot, and beside the jar it goes back to the whole. Dragging with the right button moves sideways. The bookmark keeps the present view as a number to come back to, and a right click on the number forgets it.

## Pictures

`P` or the camera hides everything but the jar. A click in the jar sets what is sharp, and the slider how soft the rest is. It opens as a postcard with the jar's name and age, and can also be a square or a portrait. The whole jar is fitted into the frame. A drag on the jar turns it, a drag beside it moves the picture, and Light sets the hour. How soft the rest is, no frame, films and copying are behind More. It is saved 3,840 pixels long (2,880 on a phone), whatever the size of the window, copied for pasting, or sent where the browser can share files.

With the switch `film` on, Film stands beside Save. It makes a silent clip that loops: one slow turn, a day, or a year where the landscape has seasons. The clip has the shape of the chosen frame and is saved as an MP4, 1,080 pixels across. `Esc` stops it.

## Things in the jar

The bar above a chosen thing has turn, size, trim and remove, and behind More a second row: tilt or bury, moss for what is no plant, another shape and copy. Drag a button, or click it for sliders. Tilting follows the screen: to the right tips it to the right, and down tips it towards you. Burying and lifting has a slider beside those for tilting, and Page Up and Page Down. "Let it rest" in the numbers panel undoes tilting and lifting.

Moss grows over rocks and wood as far as its slider says: first on top and in the hollows, then down the sides.

Trim also opens five shapes: as it likes, ball, dome, cone and flat. A plant grows until it fills its shape, and the slider sets how large that is. A tree keeps its trunk and only its crown is cut.

**Scissors**, behind the switch `scissors`, cut a plant where one likes. `X` takes them in hand, or Trim and then "Snip by hand". What would fall lights up under the pointer, a click cuts it, and a stroke that begins on a plant clips whatever it passes. A drag beside the plants still turns the jar. A finger taps once to see what would fall and again to cut it, or holds, looks for the place and lifts. What was cut slowly grows back, a short tip in a day or two and most of a frond in two to three weeks. Undo takes back a whole stroke. Trunks and thick cushions are too much for them.

- **Several:** Shift and a click adds one, Shift and a drag draws a frame, and `⌘A` chooses everything. They then move, turn, tilt and grow together
- **Copies:** `⌘D`, or drag with Alt. A copy looks and grows the same
- **More of the same:** hold Shift while placing, and the next one is in hand at once. `R` swaps something for another of its kind in the same place, and gives what is still in the hand another shape or pose
- **Between jars:** `⌘C`, `⌘X` and `⌘V` also work from one jar to the next
- **Groups:** `G` keeps things together or takes them apart. `⌘` and a click picks one out of its group
- **Nudging:** the arrow keys move 2 mm, with Shift 1 cm and with Alt half a millimetre. Page Up and Page Down lift and bury, `,` and `.` turn, `<` and `>` tip, `-` and `=` change the size
- **Numbers:** `E` opens the precise tools described below, with a grid of centimetres on the ground. One unit of the jar is 10 cm
- **Laying out:** with several chosen, `E` opens ways to arrange them instead: in a line, in a ring, further apart, closer together, facing outwards, or each varied a little

## Undo and keys

Beside undo there is redo, and a list of everything done on this visit. Clicking any step goes there and back again. `?` shows every key.

## Precise tools

They are off until someone chooses "Precise tools" under Jar or presses `E`, and stay on from then.

- **Flat views** from above, the front and the side, without perspective, so that what looks in line is in line
- **Snap** keeps dragged things to half centimetres and turns them in steps of 15°
- **Shape** gives a stone, a piece of wood or an ornament exactly the shape one wants, such as tall or flat. With something in hand it chooses the shape of what is put down next. "Any" is where it starts, and new things come as a different one each time
- **Measure** draws a line between two points and says how long it is and how much it rises. With two things chosen, the distance between them shows by itself
- **Plan** marks what is put down instead of placing it. Then all of it can be planted at once, as one step. The plan stays in this browser

## The shelf

`L`, "Your other jars" among the buttons of "Start a new jar", or "Your shelf" under Jar, shows all jars side by side as they look today. A click opens one, its paper label can be written on, and the empty place at the end starts a new jar.

"Save all jars" under Jar puts every jar in one file, and "Open a copy" brings them to the shelf in another browser or on another computer. No jar that is there already is ever replaced.

## Giving a jar

Behind the switch `gift`. "Give this jar to somebody" under Jar makes a link that opens the jar for somebody else, wrapped in a cloth, with a name and a line if you like. Whoever has it can change it and choose "Send it back". It comes back as the same jar and says what was done to it. It takes the place of yours only if you left yours alone, and "Keep mine as well" gets yours back. If both were changed, you have both.

## What a jar remembers

Behind the switch `remember` (Time, "Still being tried"). "What it remembers" under Jar shows the jar as it was after its first day, a week, a month and each year, and today, always from the same side. Every page has room for a few words. The arrow keys turn the pages and Escape closes them. What is written today moves to the next page when the jar gets there.

## By touch and by keyboard

- **One finger** drags things, works with a brush and turns the jar from an empty spot. A thing out of the bar hangs a little above the finger. Swiping along the bar scrolls it, and pulling upwards takes something out
- **Two fingers** turn and zoom, and take back what the first one had just begun
- **Wiping the glass:** the mister has two buttons, Spray and Wipe. With a keyboard, Shift wipes too
- **A long press** adds a thing to what is chosen, as Shift does. On the number of a kept view it forgets the view
- **Keyboard:** `N` and Shift with `N` go from thing to thing, and the arrows then move it. With nothing chosen they turn the jar, and `-` and `=` zoom. Among the brushes, the arrows move the brush and Space works with it. What was done or chosen is said to a screen reader
- Where drawing can't keep up, it becomes a little less sharp: after about a second on a phone or tablet, and after three on a computer
