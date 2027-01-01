# Made assets

Things, places and people built in code for levels, after photographs, drawings and plans. A level names one `made:ID`, the asset gallery shows it under *Built for levels*, and [`assets/heritage/CREDITS.md`](../../../assets/heritage/CREDITS.md) credits what it follows. Nothing is copied from a picture: an asset takes shapes, proportions and colours.

| File | What it holds |
| --- | --- |
| [`contract.ts`](contract.ts) | What an asset says of itself: its pieces, states, body and credits |
| [`kit.ts`](kit.ts) | The pieces everything is built from |
| [`growing.ts`](growing.ts), [`branches.ts`](branches.ts) | How trees grow, and dead branches in a heap that can be alive |
| [`surfaces.ts`](surfaces.ts) | What things are made of: colours and grain, by name |
| [`growing.ts`](growing.ts) | What grows: stems, branches, leaves, and snow on them |
| [`stones.ts`](stones.ts) | Field stones to sit, kneel or step on, and the grass round them |
| [`deadwood.ts`](deadwood.ts) | Dead boughs for a heap |
| [`eyes.ts`](eyes.ts) | A pair of pale round eyes, open or shut: the only sign of a devil in disguise |
| [`things/`](things/) | Things and places, one file a group |
| [`figures/`](figures/) | People, one file each: [`src/lib/figures/`](../figures/) builds and moves them |
| [`catalogue.ts`](catalogue.ts) | Finds them all, and builds each once |
| [`place.ts`](place.ts) | Puts one in a level |
| [`moving.ts`](moving.ts) | Takes its parts from one state's places to the next's, and stirs them there |
| [`cover.ts`](cover.ts) | What of it hides Elli from the camera, for her glow |
| [`credits.ts`](credits.ts) | Writes their part of the credits |
| [`review.ts`](review.ts) | Reads the review page's address |

[`src/world/made/`](../../world/made/) draws them.

## Adding a thing or a place

Add it to its group's file in `things/`, or start a file whose default export is a list. Nothing else has to know of it.

- **One origin.** It stands on the ground at y 0, in the middle of its base. Its front faces +z. Something long that Elli carries lies along x.
- **Real sizes, in metres.** Elli is 1.15 m tall, a woman about 1.6 m and a man about 1.7 m.
- **Pieces, each with its grain.** The kit makes each piece along its own length, so grain runs along a board however it lies, and no two boards look alike. Make a piece at the origin, then `put` it in place.
- **States are poses.** A `state` says where named parts go, so a lid turns on its hinge and a bench comes apart without being rebuilt. A pose with an `arc` goes over what is in its way, that far off the straight line. The first state is how it starts. Its `seconds` are for every part, and `takes` gives a part its own, as a gate that drops at once and the water behind it that settles slowly. `waits` has a part set off later than the rest, so that one thing happens after another. A level can use state names of its own, which show the first.
- **A part can have a way of its own.** `goes` says where a part is as it comes into a state, by the state it comes from, where straight there and eased won't do: the rail of `lane-rail` goes up past the high fork and then into it, and drops out of it with a bounce. An `arc` is enough for what goes over something once.
- **A state can stir.** `stirs` keeps named parts moving a little while a state lasts, as a breath or a shaken bough, and none of its boxes. `blink` draws a pair of eyes down for a moment, at uneven times. Under reduced motion they hold still, so the poses have to say it by themselves.
- **She can turn a part.** `cranked` names a part that goes round with her hands as she bores (`gesture: "bore"`), about a line of its own, once round in all, so that it then lies as its state has it. `auger-standing` is one.
- **It can come apart into many pieces.** `swarm` is a crowd of them, of a few kinds, each going its own way: say where each is in every state (`at`), when each sets off (`comes`), and the states they are `shownIn` or go on `moving` in. Living things don't go straight to their next place, whichever way they look: `goes` gives each a way of its own there, as a duck that turns and swims bill first, and it starts where the piece was even if the thing itself was put up to 8 m off. All of a kind are drawn at once, so the 57 planks of `seat-for-six` cost three draws, and nobody walks into any of them. A thing may be nothing but a swarm, as `flock-of-ducks` is. Keep what the tale needs clear of them in a test, as [`seat.test.ts`](seat.test.ts) does with those who sit there.
- **A body in boxes.** `body` is what Elli walks into and stands on. Leave out what she passes under or through. A slope, an edge she can catch and water go there too, as a place's ground, and then the place turns by quarters only. Ground that is dug, as a pond's, brings its own square of ground flush with y 0, and a level leaves a hole there. What she carries has one box round it, and her hands hold its sides, or a handle where `hands` says. A tool with a long handle says so with `haft`, and she carries it by her side in one hand.
- **Its own surfaces.** A level shows a thing as it is built, not muted as the cast is. A surface that `fades` thins out by its pieces' tone, so that turf at a thing's edge passes into the ground it lies in. Embers and flames glow but light nothing: the level's light `sources` do that ([level contract](../level/README.md)).
- **Light by itself.** A surface that `lightens` is only light, laid over whatever is behind it, as a window's on snow or the panes it comes through: its pieces' tone says how much falls where. A pose's `light` dims it, from 1 to 0, and a level's `glowsWith` ties it to a light source, as [`light.ts`](things/light.ts) is used. It lights nothing, not even whoever stands in it, so a level sets a source there too.
- **Water that moves.** A surface with `water` ripples and glitters by itself, the way it runs, as the brook's and the mill pond's do. Under reduced motion it holds still. It is made in [`water.ts`](../../world/made/water.ts).
- **Few parts and surfaces.** Each surface of each part is drawn by itself. Its shadow costs one more for the part, not for each surface ([`castTogether.ts`](../../world/castTogether.ts)).
- **Credits.** List each reference followed, with what was taken from it, then what was changed and what was guessed. Say when a picture's page states no licence. Leave out pictures that were only looked at.

Then bring the credits up to date and run the tests:

```bash
CREDITS=write npx vitest run src/lib/made
```

## Adding a person

A person is one plain object, `design`, in a file of its own in `figures/`. Everything that shows is built in code from it by [`src/lib/figures/`](../figures/): no mesh comes from the shared body file, only the skeleton's turns and its clips. Start from the nearest of those there.

| Part of `design` | What it says |
| --- | --- |
| `build` | Proportions in metres: height, how many heads tall, shoulders, hips, limbs, belly, and how bent the back (`stoop`) and the knees (`knees`) are. Somebody very old can have a `hump`, a head that hangs before it (`droop`), and a long `nose` and `chin` ([`frame.ts`](../figures/frame.ts)) |
| `wears` | Pieces, each with its surface and cut: `head` and `hands` too, so another body can have others, as the devil has ([`wood.ts`](../figures/wood.ts), [`clothes.ts`](../figures/clothes.ts), [`headwear.ts`](../figures/headwear.ts)). Whole garments are in [`wardrobe.ts`](../figures/wardrobe.ts). A `fullBeard` hangs by joints of its own ([`beard.ts`](../figures/beard.ts)) |
| `hangs` | How low the longest cloth below the belt ends, and how wide. All of it follows one net, which hangs clear of the legs, from the belt or, with `straight`, from the chest. A `heavy` cloak falls flat over someone lying down ([`hang.ts`](../figures/hang.ts)) |
| `manner` | How they go: step, sway, arms, toes, lean, with `flat` a shuffle, and with `bent` bent low as they run ([`tables.ts`](../figures/tables.ts)) |
| `moves` | `MAN`, `WOMAN` or their own: postures at moments, written in arm and leg lengths, so one fits anybody ([`moves.ts`](../figures/moves.ts), [`childMoves.ts`](../figures/childMoves.ts), [`oldMoves.ts`](../figures/oldMoves.ts), [`courtMoves.ts`](../figures/courtMoves.ts), [`strongMoves.ts`](../figures/strongMoves.ts), [`deadMoves.ts`](../figures/deadMoves.ts), [`shirtMoves.ts`](../figures/shirtMoves.ts), [`fireMoves.ts`](../figures/fireMoves.ts), [`houseMoves.ts`](../figures/houseMoves.ts)) |
| `stick` | A stick or staff of their own, which stands on the ground every second step ([`held.ts`](../figures/held.ts)) |
| `armed` | A rifle on the left shoulder whenever it isn't in the hands |
| `trail`, `scale` | A beard that trails along the ground ([`trail.ts`](../figures/trail.ts)), and how much smaller than their build somebody tiny is made |

- **A new garment** is a function in `clothes.ts` or `headwear.ts` that lays rows of points round the body and says which bones each follows, listed in `PIECES` in [`person.ts`](../figures/person.ts). Rows go down and points go from the front to the left, or the cloth is inside out.
- **A body of wood** is hard: each limb is one piece that turns whole with its bone, with a burl over each joint. `bole`, `boughs`, `rootLegs` and `stalk` take the place of a person's trunk, arms, legs and head. Every further `stalk` with an `at` is one more head. Clothes go over any of them.
- **Walking, running, standing and leaping** come from the shared clips and need nothing. `speed` sets the pace, and a movement with `arms` goes on while they walk.
- **Sitting** is on a seat 0.45 m high whose front edge is at the person's place: the hips are behind it, and the feet before it. Put the person 0 to 5 cm in front of a bench's front edge, with their back to the bench. A movement's `seat` can say another height: the king's is 0.5 m. One marked `seated` begins on the seat, with nobody sitting down in it.
- **What is held and laid down.** A posture has a stick in the hand with `stick`, or lying by itself with `laid`. A movement that needs both hands leaves both out, and the stick is gone while it lasts.
- **Going under a load** in a way of its own is a movement's `goes`: bent, with shorter steps, the arms as its first posture has them. `lifted` gathers up a long robe.
- **Carrying in a shirt front.** `gathered` takes up the front of what hangs below the belt by its hem, in either hand or both, so the fold is the shirt the person wears. Give the net rows enough for it with `fine` in `hangs`. What lies in it is a thing between the palms: `coals-in-shirt`, borne by `bear-shirt`.
- **What a movement needs in the hands,** an axe or a shovel, comes with it and shows only then. What they carry or lift is not there: a level puts it in the hands' place. `load` in a posture says how much lies on a tool, as coals on the shovel. With `waits`, a bowl stands on the table until the hands are on it, so a level can hide its own as the movement begins and show it again as it ends. With `takes`, bread is in the hand only from that moment on. Where a table, a latch or a rail has to be is written beside each movement, in metres from the person's place.
- **Lying and falling** are on the ground along the way they face, the hips at their place and the feet the way they face. A movement that doesn't loop ends in a pose that is held.
- **A scene's cast.** The walk's scenes cast some of them by words, in the table at the top of [`casting.ts`](../casting.ts), which repeats each one's height. A test holds the two together.
- **Outline first.** In a level a person is one dark tone, so tell people apart by headgear, hem, width and gait.
- **Plain clothes.** No pattern, ornament or jewellery: Seto dress is living heritage.

## Looking at one

`?made=ID` shows an asset from several sides at once. Several ids stand in a row, and `all` is everything.

| Address | Shows |
| --- | --- |
| `views=three,front,back,left,right,top,iso,lane` | Those sides, a pane each. `iso` and `lane` stand where a level's cameras do |
| `look=game&time=night` | A level's light, at a time of day |
| `show=open,shut` | States or movements, a row of panes each |
| `frames=6`, `at=0.5` | A movement's moments in a row, or one of them |
| `turn=90` | Everything turned to face along the row. With `views=front` it shows a movement from the side |
| `elli`, `elli=holds` | Elli beside it for scale, or with it in her hands |
| `zoom=3&target=0,1,0` | Closer, at a point |

## In a level

```ts
import { placeMade, placePerson } from "@vanahalv/level";

const chest = placeMade("tall-box", { id: "box", name: "box", location: "room", at: { x: 2, z: -1 }, yaw: 90 });
// objects: [chest.object], shapes: [...chest.shapes]
// actors: [{ id: "aunt", name: "aunt", ...placePerson("woman-plain", "sit"), location: "room", at: { x: 0, z: 0 }, yaw: 90 }]
```

`placeMade` writes the asset's body into the level as the object's boxes, so every rule of play reads it as it reads any other object. An outcome that changes the object's `state` changes what is drawn and what blocks.

A book Elli reads is placed with `placeBook`, which writes what she reads in it too. See [Books](../level/README.md#books).

## Review

Every made asset is pending Kaisa Langer's review. No villain wears or lives in Seto heritage, except where an asset's `status` names a preliminary yes from Jaan. Those are kept easy to change.
