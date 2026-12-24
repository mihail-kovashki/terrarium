# Bonsai

MiKo's idea, 2026-12-24: a bonsai is an open terrarium of a sort, so the game could grow in that direction. This is a proposal with a first version to try, behind the switch `bonsai`. Nothing here is agreed yet.

**In short:** it fits, and the hard part works. A tree can be made of branches that a player cuts and bends, and it grows on from there. It gives the game something that jars lack: a reason to do a little with your hands each time you return.

![One young tree, shaped in two ways](pr/bonsai.jpg)

The shapes in the picture were cut by a script that made six visits, nine days apart. They show what the tree can become, not how the tools feel in the hand.

Players see the tree grow only in its own time. To try things out, `bonsai.html?try=hurry` shows "+ 1 day" and "+ 1 week" beside the tools.

## How it plays

**The first five minutes.** The first tree was shaped once and then left alone for three months, so its shape is there to be found. Its top has shot up far above the crown and glows a little, and a line says that a click there cuts it off. Two more branches hide the trunk, and the tree asks for these next. A click anywhere on what glows takes all of it, so nobody has to aim at their first cut. After three cuts, wherever they were, it asks for nothing more. Whoever began before there was a first tree gets it as their next. After that, a new tree is a young one with too many branches, and you look for the tree in it yourself. Shears open over the place under the pointer, what would fall lights up, and a line says how long it took to grow. A click closes them, slower through thick wood, and the branch drops into the tray. Cutting away shows the trunk, which is a pleasure at once and needs no waiting.

**The next day.** Pale green shoots stand where you cut. When you come back, what came of your work is lit once, with one line: the shoots at a cut, or the wire that came off and left the branch as you bent it. When neither happened, it may be a branch or the trunk that got clearly thicker. After some seconds it is gone, and nothing is said when there is nothing to tell (`src/bonsai/news.ts`).

**The tenth visit.** The crown is denser where you clipped it, the trunk is a little thicker, and the cuts have healed. You shorten what grew too long, or change your mind about a branch. **Its story** shows how it came to be.

**Its story.** A row of small pictures shows the tree as it came, after each time you worked on it, and today, from the side that you look at it from. Clicking one shows that day large. All of them can be saved side by side as one picture, or the whole life can be watched from the first shoot.

![The first tree as it came, after each of three cuts, and three weeks later](pr/bonsai-story.jpg)

| Tool | What it does |
|---|---|
| Cut | Takes a branch off at that place. New shoots come from the cut. Close to the trunk, the branch goes for good, and the line says so before |
| Clip | A stroke over the leaves shortens the twigs, which then grow denser |
| Wire | Bends a branch. It gives way slowly, thick wood more slowly than thin, so it wants a patient hand. The copper wire comes off by itself after twelve days, and the branch stays |

What is lit shines through leaves and shears, and exactly that falls. It stays lit until the pointer is clearly on something else.

With a finger, holding a branch shows the shears a little above the finger. Sliding moves them, lifting cuts, and a second finger calls it off. A tap shorter than half a second only shows what would fall, and a second tap cuts it. A finger never takes a shoot too small to be seen beside it, but the wood that carries it. To cut a single thin twig, come closer with two fingers first. Two fingers always look around and never work on the tree. With Wire, a tap lights the branch that would bend and leaves it lit. Holding there bends that one, and another tap chooses anew, because under a finger nobody sees which branch they hit.

![Shears over a branch, a branch being bent, and the same on a phone](pr/bonsai-tools.jpg)

## How the tree answers

MiKo asked whether a bonsai should want a firm hand, as real ones do: cut in the right places, or it does not get bushy, and it overgrows. It fits, as long as neglect only makes a wilder tree and never a dead one.

![One tree over four months: left alone, its tips taken, and cut back hard](pr/bonsai-tended.jpg)

| What growers say | In the tree |
|---|---|
| The tip holds back the buds behind it. Without it the next one breaks first, then a few more, and these [hold the rest back again](https://evergreengardenworks.com/pruning2.htm) | A tip cut wakes the buds just behind it. The shoot at the cut is the strongest and comes first, the others later and smaller |
| [Regular pruning](https://bonsaiempire.com/basics/styling/pruning) makes the crown dense | Each round of cuts gives finer wood and smaller leaves |
| Big cuts give [new buds inside](https://bonsaitonight.com/2016/03/25/cutting-back-a-japanese-maple/) the tree | The harder the cut, the further back buds wake |
| What grows most [thickens fastest](https://bonsai4me.com/developing-deciduous-bonsai-branch-structures-part-1/) | Wood that runs freely gets up to a third thicker and keeps that when it is cut. So thickness comes from the time before a hard cut, and not from the cut itself |
| Growth goes to the top and the outside, and inner branches die in the end | Left alone for months, the top runs on and leaves inside thin out. Here the twigs stay, and any cut on that branch or the trunk brings their leaves back in two weeks |

When the shears rest at a place, faint green points show where buds would wake. A tip shows a row of them close behind, and a cut near the trunk only the few that are left there. It is a hint and not advice.

## A maple through the year

![The same maple in spring, summer, autumn and winter](pr/bonsai-maple.jpg)

A new tree is an elm or a maple. The elm is green all year, and every tree from before there was a choice is one. The maple opens its leaves in spring, turns red and sheds them in autumn, and stands bare in winter, when every cut that was ever made can be seen. A script cut the one in the picture: 344 cuts on six visits.

The season follows the rule of the jars. The player picks it with one of four buttons, it is summer until they do, and it is kept in the browser beside the tree. The year only goes on, never back, because leaves do not fall upwards.

Growers do different things in each season, so the tree answers by the season that a cut is made in. No season is a wrong one, and only the maple does this.

| Season | What growers say | In the tree |
|---|---|---|
| Spring | New shoots come fast | As an elm answers |
| Summer | Trimming [brings buds close to the trunk](https://www.bonsaigalinou.com/en/blog-module?id=42) and keeps growth compact | Shoots are about a quarter shorter, with smaller leaves that stand closer |
| Autumn | [Leave it alone](https://www.bonsaigalinou.com/en/blog-module?id=42), it is storing strength for spring | The same answer as in spring, about a week later |
| Winter | The time for big cuts, because every branch can be seen | Shoots are longer, and even a lighter cut wakes buds all the way back |

**How it is drawn.** The shape of the tree is the same all year. Each leaf carries where its foot is and when its turn comes, and the graphics card opens, reddens and drops it. So a season costs nothing to work out, and no wood moves. Fallen leaves and snow belong to the season, as in the jars, and are never saved. How a kind of tree differs is in `src/sim/bonsai/kinds.ts`, the leaves in `src/bonsai/year.ts`.

## The worst that can be done to it

An elm and a maple were cut in the worst ways a script could think of, and looked at after 2, 6 and 12 weeks. A trunk cut to a stump, and branches cut to stubs, already gave good trees. Two ways were dead ends: with every branch taken off at the trunk, a bare pole stood there for months, and branches without a twig stayed bare except at their tips.

![An elm and a maple that lost every branch](pr/bonsai-recovers.jpg)

Real elms and maples shoot from old wood after such a loss, and now these do too. When hardly any branch is left, up to eight buds wake along the trunk within about a week, and a branch that lost all its twigs does the same. Which of the shoots stay is the next decision. A tree with a real crown left on top keeps its bare trunk, because that is a shape one may want, and one side can stay empty for the same reason.

What woke is written into the save beside the cut (`src/sim/bonsai/sprout.ts`), and undo takes back both. So a tree that was stripped before this change stays as it was until its next hard cut.

## A pine, and silver wood

![Four pictures of one pine: candles in spring, its top cut off and stripped in summer, the wood paler in autumn, and silver under snow in winter](pr/bonsai-pine.jpg)

The third tree is for somebody who has one already. It answers in another way, so a decision on it is final:

- **Bare wood never sprouts.** A cut where there are needles brings two shoots, as on the others. A cut further in leaves dead wood, and above the last green branch the trunk dies too. The line below the tree says so before the cut.
- **Dead wood is the best part of it.** Pointing at it with **Cut** takes off its bark, all of one piece at once. It is the colour of fresh wood at first, turns silver in about five weeks and stays. A streak of bare wood runs down the trunk below it. It can be cut shorter later.
- **Clipping makes the pads dense.** In spring that shortens the candles, and in summer it brings a second set with shorter needles. In autumn it takes about ten days to answer, and in winter two weeks.
- **It keeps its needles.** Snow lies on them in winter. Its bark breaks into plates, which get rougher for most of a year.
- **There is no dead end.** The shears refuse the last of its green, and Undo takes back everything else. One branch on a torn silver stump is the worst that can be made of it, and it still looks like a tree on a cliff.

What growers say, and what this follows: pines bud only near the tips and are not cut back to older growth, and candles are shortened by half to two thirds before the needles open ([University of Wisconsin](https://hort.extension.wisc.edu/articles/pruning-evergreens)). Taking the candles off in early summer brings a second flush with shorter needles ([Bonsai Tonight](https://bonsaitonight.com/2016/07/22/decandling-black-pine-bonsai-overview/)). Stripped branches and trunks, called jin and shari, belong to conifers, and the sun bleaches them ([Bonsai Empire](https://bonsaiempire.com/basics/styling/deadwood)). Real ones bleach more slowly, and are helped with lime sulphur.

A pine that is clipped for months has about 70,000 triangles, as many as a new maple. The bark costs more in the shader than that of the others, and nobody has timed it on a real graphics card yet.

## A cherry, and planning two cuts ahead

![The same cherry in spring four times: left alone, clipped in winter, then clipped in summer and full of flowers, and clipped again just before spring](pr/bonsai-cherry.jpg)

All four pictures show one tree on the same day. What differs is only when it was clipped. So a cut on a cherry pays off weeks later:

- **Short twigs flower, long shoots hardly do.** A tree that was never cut puts its strength into length and has a few flowers.
- **In summer** a cut brings short shoots, and after about five weeks they are full of flower buds.
- **In winter** a cut brings strong long shoots with hardly a flower. That builds the shape. Clipped in the next summer, they flower too.
- **Buds that are cut off are gone.** The line below the tree counts them before a cut, and in winter they show as red points on the bare twigs. Whoever clips just before spring sees a bare tree, until the next buds have set.
- **Coming back says when they have set.** The flowers open in spring, before the leaves have grown, and the petals lie around the pot.

What this follows: cherries carry their flower buds on spurs, cutting in summer takes strength from a tree, and shortening shoots in winter brings growth instead of flowers ([Oregon State University](https://extension.oregonstate.edu/catalog/pub/pnw-667-cherry-training-systems), written about orchards). Plants that flower in spring make their buds from midsummer on, and cutting them in autumn or winter takes the flowers away ([Colorado State University](https://extension.colostate.edu/resource/pruning-flowering-shrubs/)). Growers cut hard right after the flowers have fallen ([Bonsai4me](https://bonsai4me.com/?p=1612)). Real spurs need a year or more, and here it takes weeks.

In full flower it has about 100,000 triangles, more than any other tree here. Nobody has timed it on a real graphics card yet.

## A pot, and roots at the surface

![An elm as it comes and after three repottings, with its roots at the surface, and four trees in other pots: bare clay, a white oval, a deep green square and a dark round one](pr/bonsai-pots.jpg)

**Repot** shows the player's own tree in five pots. A click puts it there at once, and another click changes that again. Only the last choice of one visit counts, so trying pots leaves no trace in the story, and Undo takes the tree back to the pot from before.

- **The pot is a matter of taste.** It changes nothing about how the tree grows, and the lines under the pictures only say what growers often do.
- **The fresh soil is for the roots.** Each repotting shows a little more of them: at once a little, and the rest within about five weeks. The moss goes from the foot of the trunk, and roots run down over it and on over the soil. This works three times, at least 30 days apart. More often does no harm and nothing else.
- **Any season will do,** and the same pot can be chosen again.

What growers say: a pot is often about as deep as the trunk is thick, conifers often stand in earthy colours and flowering trees in glazed ones ([Bonsai Direct](https://www.bonsaidirect.co.uk/blog/bonsai-tree-care/bonsai-pots/what-is-the-rule-for-bonsai-pots/)). A tree is repotted every one to five years at the end of winter, and is weaker for some weeks after ([Bonsai4me](https://bonsai4me.com/repotting-and-root-pruning-bonsai-part-1/)). Here there is no wrong time and no weakness, because nothing may go wrong. That three repottings bring the roots to the surface is our own shortcut for what takes growers many years.

A repotting is a deed like a cut, so the save has version 6. The pots are in `src/sim/bonsai/tray.ts` (their size) and `src/bonsai/pot.ts` (their look), the roots in `src/sim/bonsai/roots.ts`. The five pots are made in code. The soil is at the same height in all of them, and a deeper pot stands lower instead, so the tree never moves.

## Two trees raised by hand

![An elm and a maple: where leaves were wanted before the first cut, and after 12 weeks](pr/bonsai-raised.jpg)

On 2026-12-24 an elm was raised with the mouse and a maple with an emulated finger at phone size, 12 weeks each, with a shape in mind before the first cut. The elm got its shape: a long low arm to the left, a bare trunk on the right, a small crown. The maple got its two open arms, but its middle filled up again after each thinning and stayed busier than planned.

- **A cut close to the trunk left a stub that nobody could see,** and the branch came back within two weeks. A branch begins in the middle of the trunk, but one sees it only from the bark on. Now such a cut takes the whole branch (`wholeUpTo` in `src/sim/bonsai/tree.ts`).
- **One could not tell what would fall.** The choice jumped between a large branch and a shoot two pixels away, and small pieces hid behind the shears.
- **A finger caught shoots as thin as a hair.** Now it takes at least what is 24 pixels long.
- **Where leaves hide the foot of a branch,** turning the tray is still the way to it.
- **Bending the trunk** had to draw the whole tree for every picture. While the hand moves, what stands on the trunk is only carried along, and it is drawn exactly when the hand lets go. That takes about a third of the time.

## How it stays calm

- **Nothing can go wrong.** No watering, no illness, no wrong cut. A fifth of the trunk always stays and sprouts again, and undo takes back any step, also after a reload.
- **Growth never undoes a shape.** Wood grows only at its tips, so nothing ever moves, and no wood ever goes by itself. A cut branch makes up for part of what went, never for all of it.
- **Staying away costs nothing.** After months the tree is wilder and a little bare inside, never ill. One cut turns that around, and what ran on has made the wood stronger.
- **No score for a good tree,** and no styles to complete.

## What it shares with the jars

The tray is a vessel like the others, only of clay and open. So the soil, moss, stones, shadows and light come from the jars without changes. What is new is the tree: its seed, its age and a list of what was done to it and when. The shape is worked out from those, as for every other plant.

The tree is a kind of its own because the trees in the jars are finished shapes. Their branches have no lasting names, so a cut could not be remembered.

## Your trees

![Trees on the shelf](pr/bonsai-shelf.jpg)

MiKo chose on 2026-12-24 that trees are neighbours of the jars. They stand on the same shelf at the same scale, each in its own season, with a name one can change. Opening one leads to its page and its own tools, and **Back to the shelf** returns to where it stands. A new tree begins there too, beside a new jar. The first one is the same for everybody, and after that there is an elm or a maple.

The one that was tended last is kept under `terrarium.bonsai`, all others as a list of saves under `terrarium.bonsai.shelf`, where they grow on (`src/app/trees.ts`). None is ever thrown away except one that came today and was never touched, as with a jar. When the browser has no room left, nothing changes. What stands beside a tree, such as its name, goes by its `id`, because the first tree has the same seed for everybody.

With day and night on, the tray is lit by the same hour as the jars. Its story and the shelf show it by day. **Save all jars and trees** puts everything into one file, and opening it brings the trees back beside those that are there. An older game reads only the jars in it.

Saved jars know nothing of all this. If it is liked, a tree could later be tended with the jars' own tools, as a vessel among the others.

## How it looks

![Before and now](pr/bonsai-looks.jpg)

The pot is made in code: blue glaze that ran in the kiln, pale where it is thin, on a foot of bare clay and a low walnut stand. It is a little narrower than the crown, as growers like it.

The tree is one piece of wood. A branch begins as a ring on the bark of the trunk and flows out of it, so there is no seam where the hand works most. The trunk widens into roots that reach into the soil, and moss climbs them. Twigs spread out flat, so every branch carries a pad with air around it. Pads get denser with every tip cut. Where a branch was taken off at the trunk, the wound is pale at first and closes over in some months.

## The first tree

It is a save like any other, written into `src/sim/bonsai/first.ts`. A script made it from seed 1: it cut the trunk at 0.7 and three branches at their foot, trimmed the rest on six visits towards six flat pads, and left two branches in front of the trunk alone. If growing changes, the test for its three wishes says whether it still works, but look at it too.

## Not good yet

- **Nobody has held the shears yet.** The tools were tried with a mouse and an emulated finger that a program moved. How they feel is for a real hand to say.
- **Speed has to be measured again on the Mac.** There, bending took 23 ms for each picture and 84 ms with a very dense tree. Since then only the bent branch is worked out anew, which takes about a sixth of the time of the whole tree, and the whole tree takes a little over half of what it took. Flowing branches and denser pads cost some of what was won.
- **Leaves are flat,** so the camera stops a little further away than in a jar.
- **There are two kinds of tree.** One behaves like a Chinese elm, because elms sprout readily after a cut, and the other is a Japanese maple. The maple has more triangles than the elm, 50,000 to 80,000 against 30,000 to 56,000, and was not timed on the Mac yet.
- **An old clip is forgotten when the same twig is clipped again,** to keep the save small. Its story then shows that twig without the earlier one. After twenty full clippings a save has about 40 KB, against 8 to 15 KB for a jar. An ordinary tree needs far less.
- **No sound.**

## If MiKo likes it

1. **Feel first.** MiKo plays it on the Mac, and the shears, the falling branch and the wire are improved until they are a pleasure.
2. **Into the game.** It stands on the shelf now. A next step would be one set of tools: the tray becomes a vessel in **Start a new jar**, and the tree something placed in it. Then moss, stones, the rake, seasons, day and night and photos work in it too. This needs one change to the save format.
3. **More trees and pots.** Each tree needs its own way of answering a cut. A rough slab of stone, from Blender.
4. **Later:** roots over a rock, a small forest in one tray.

I would do step 1 now and leave the rest until the jars are one game, as [ROADMAP.md](ROADMAP.md) proposes. A second kind of terrarium should not arrive before the first is finished.
