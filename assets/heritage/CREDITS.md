# Heritage asset credits

Household props for Seto scenes. Claude built them in code on 1 December 2026, at Jaan's request, in [`src/world/HeritageProps.tsx`](../../src/world/HeritageProps.tsx). They show in the clearing with `?heritage`.

They also show in developer mode's asset gallery, with `?dev&gallery`. [`src/lib/heritage.ts`](../../src/lib/heritage.ts) lists them with these credits for the gallery.

**Status: pending Kaisa Langer's review.** Use them in houses and yards and with Elli, never on villains, until she has checked them. They are plain wooden vessels with no ornament, built from the game's procedural wood surface with no source images. Their shapes haven't yet been checked closely against the sources below.

## Mortar and pestle, staved tub, bucket

Code under the project's Apache-2.0 licence. Shape references:

- Naiset survomassa kisuja, Armas Otto Väisänen, 1913 (inscription: 1912). National Museum of Finland, Finnish Heritage Agency.
- [Source](https://commons.wikimedia.org/wiki/File:Naiset_survomassa_kisuja.tif) · CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).
- Changes: shapes only, simplified. No image is copied.

## Chest

Code under the project's Apache-2.0 licence. Shape reference to be confirmed: the episode index lists chests in 17 episodes, but the catalogue has no image of a Seto chest yet.

## Farm buildings

A farmhouse, a granary and a sauna, built in code by Claude on 9 December 2026, at Jaan's request, in [`src/world/HeritageBuildings.tsx`](../../src/world/HeritageBuildings.tsx), and laid out by [`src/lib/buildings.ts`](../../src/lib/buildings.ts): round logs, their ends crossing at the corners, thatched roofs, board doors, floors and parapets, and fieldstone. They use the game's procedural log and board surfaces, its lichen rock photo texture and its thatch texture ([`assets/textures/`](../textures/CREDITS.md)), and copy no image of their sources. They carry no carved or painted ornament. With `?heritage` they stand beside the clearing, behind the side view's lane, where the forest makes room for them: the farmhouse and the granary to the east, the sauna to the west. Since 24 December 2026 their thatch is the one made for the buildings to walk into, and follows the sources under [Roof coverings](#roof-coverings).

**Status: pending Kaisa Langer's review.** Use them for houses, yards, villages and saunas, never for a villain's dwelling, until she has checked them. Two exceptions stand on Jaan's preliminary yes of 23 December 2026, until she answers: hell and the robbers' houses, without carved ornament. Their sizes are estimates: only the porch drawing below gives a scale.

**Licence.** Code under the project's Apache-2.0 licence. Each building's shape follows the sources listed under it, which keep their own licences: the photographs CC BY 4.0, and Richard Indreko's drawings in the Eesti Rahva Muuseum CC BY-NC 4.0. The buildings take only the form of the houses the drawings record, and copy none of the drawings themselves, so Jaan decided on 15 December 2026 that the drawings' noncommercial limit doesn't extend to them.

### Farmhouse

- House from the yard, SUK127:84, Armas Otto Väisänen, Setomaa, 1912. National Museum of Finland, Finnish Heritage Agency. [Source](https://commons.wikimedia.org/wiki/File:House_from_the_yard_SUK127_84.jpg) · CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). The log walls on a fieldstone plinth, the thick thatch hanging low over the yard side, the open gallery set into that side behind a board parapet, and the small window with its frame and shutters.
- People on the Tsängu farm, SUK127:49, Armas Otto Väisänen, Tuplova, 1912. National Museum of Finland, Finnish Heritage Agency. [Source](https://commons.wikimedia.org/wiki/File:People_on_the_Ts%C3%A4ngu_farm_(SUK127-49).jpg) · CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). The post by the gallery's way in, and the window frames.
- Sillaotsa talu, ERM EJ 14:1, Richard Indreko, 1924, ink drawing. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/624359) · CC BY-NC 4.0 (https://creativecommons.org/licenses/by-nc/4.0/). The thatched roof hipped at each end with a small gable at its top, and the log ends at the corners.
- Changes: shapes only, simplified. About 10 by 6 m of log walls under a roof of about 11 by 7 m, at a pitch of 45°. The parapet is plain boards, and the window frames and shutters are plain, with none of the carving the drawing shows on a window frame. No image is copied.

### Granary

- M. Ruusi talu aida otsavaade, ERM EJ 14:30, Richard Indreko, 1924, ink drawing of the granary's end. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/628058) · CC BY-NC 4.0 (https://creativecommons.org/licenses/by-nc/4.0/). The round logs on stones, the log gable rising to the ridge, the steep roof reaching out over the end, the door in the middle of that end, the band of upright boards at the eaves and the loft door above it.
- Changes: shapes only, simplified. The drawing shows only the end with the door, so the sides and the back are plain log walls, and the roof is thatched like the others, as the drawing doesn't make its covering clear. The band's diagonal board is left out. No image is copied.

### Sauna

- Piirikivi talu saun, ERM EJ 14:15, Richard Indreko, 1924, ink drawing. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/624935) · CC BY-NC 4.0 (https://creativecommons.org/licenses/by-nc/4.0/). The low log walls on stones, the thatched hipped roof, and the long walls running on past the end wall to make an open porch with a board floor.
- Changes: shapes only, simplified. The drawing doesn't show the door, so it stands in the end wall the porch leads to. No image is copied.

## Buildings to walk into

Farm buildings with rooms, made by Claude in December 2026, at Jaan's request, in [`src/lib/walkIn/`](../../src/lib/walkIn/), one file each. They are built in code from the game's procedural surfaces, its lichen rock photo texture and its thatch texture ([`assets/textures/`](../textures/CREDITS.md)). They follow the shapes of the sources listed under each, which keep their own licences, and copy no image of them. They show in developer mode's asset gallery, and each has a level to walk through it, `?level=walk-` and its id with hyphens.

**Status: pending Kaisa Langer's review.** Use them for houses, yards, villages, saunas and smithies, never for a villain's dwelling, until she has checked them. The two exceptions under [Farm buildings](#farm-buildings) hold here too.

**Licence.** Code under the project's Apache-2.0 licence.

<!-- walk-in buildings: written from src/lib/walkIn/ by its test, don't edit by hand -->

### Roof coverings

Each is made once, in [`src/lib/walkIn/coverings/`](../../src/lib/walkIn/coverings/), and drawn on every building whose entry names it. The three older [farm buildings](#farm-buildings) have the thatch too.

**Thatch: shape references**

- [How a granary is thatched, ERM EJ 214:20, Truba, Petseri district](https://www.muis.ee/museaalview/680917). Hugo Kajara, 1960, Estonian National Museum. CC BY-NC 4.0. Taken from it: poles tied along the roof, straw in courses that lap, and the edge cut straight.
- [Smoke cottage in Setomaa, ERM Fk 669:3](https://www.muis.ee/museaalview/675284). Viktor Reier, 1903, Estonian National Museum. CC BY 4.0. Taken from it: its soft, uneven steps, its rounded hips and its plain ridge.
- [Eaves and corner, ERM Fk 1214:106, Serga, Setomaa](https://www.muis.ee/museaalview/712660). Uudu Rips, 1952, Estonian National Museum. CC BY 4.0. Taken from it: how thick it is at the eaves and how it hangs over the poles.
- [Katuseraamat, a roofing handbook, p. 66](https://media.voog.com/0000/0048/7241/files/katuseraamat_teabekogu.pdf#page=66). compiled by Joosep Metslang, 2016, Estonian Open Air Museum and Tammerraamat. Licence: none stated, © the museum and the authors. Taken from it: flat stones, or turf with stones, on the ridge.
- [Thatch from below, ERM Fk 3105:4105, Lithuania](https://www.muis.ee/museaalview/4778750). Ants Viires, 1969, Estonian National Museum. CC BY-NC 4.0. Taken from it: straw tied to its lowest pole with twists of straw.
- [A reed roof being laid, on the Estonian Folk Culture Centre's site, uploaded in March 2020](https://rahvakultuur.ee/wp-content/uploads/2020/03/Pillirookatuse-ehitamine-armatuurrauda-kasutades-scaled.jpg). Maker not stated. Licence: none stated. Taken from it: how crisp and straight single stalks look from near. It shows reed, not straw.
- [The roof of Lepiku-Mihkli, on the Estonian Folk Culture Centre's site, uploaded in March 2020](https://rahvakultuur.ee/wp-content/uploads/2020/03/Lepiku-Mihkli-2-scaled.jpg). Maker not stated. Licence: none stated. Taken from it: how fine the stalks look over a whole roof. It shows reed, not straw.

**Shingle: shape references**

- [Vanatalo house, verge and eaves from below, 1979, EVM N 263:63, Estonian Open Air Museum](https://www.muis.ee/museaalview/2917802). Leon-Hannes Paiken. Licence: none stated. Taken from it: laths and the undersides of the shingles seen from below, and the thin board along the verge.
- [Shingle roof of a cattle shed, Helme, 1962, EVM N 75:3, Estonian Open Air Museum](https://www.muis.ee/museaalview/2135688). Gea Troska. Licence: none stated. Taken from it: rows that lean by turns to the one side and the other, their uneven ends, and the board along the verge.
- [The same roof, its surface and ridge, 1962, EVM N 75:5, Estonian Open Air Museum](https://www.muis.ee/museaalview/2135692). Gea Troska. Licence: none stated. Taken from it: the top row that stands past the ridge.
- [Shingles going onto laths, exhibition in Tartu, 2008, ERM Fk 2922:11, Estonian National Museum](https://www.muis.ee/museaalview/900594). Merylin Suve. CC BY 4.0. Taken from it: how the rows overlap, and the straight edge at the eaves.
- [Shingle, in Katuseraamat, a handbook of roofs, pages 90 to 94](https://media.voog.com/0000/0048/7241/files/katuseraamat_teabekogu.pdf#page=90). Ahto Raudoja, in a book compiled by Joosep Metslang. Licence: none stated. Taken from it: pieces 10 to 12 cm wide, rows 19 cm apart, the lowest row 10 cm past its lath, and pieces cut to a point at a hip.

**Plank: shape references**

- [Kitchen and sauna of a farm on Muhu island, EVM N 231:40](https://www.muis.ee/museaalview/2872405). Juta Saron, 1975, Estonian Open Air Museum. Licence: none stated. Taken from it: the boards' width and tone, the dark lower layer in the gaps, and the uneven eave.
- [House in an Estonian village in Siberia, ERM Fk 2415:247](https://www.muis.ee/museaalview/891543). Arp Karm, 1991, Estonian National Museum. CC BY-NC 4.0. Taken from it: the two layers, the side that runs past the ridge, and the wide gable with its poles seen from below.
- [Sauna of the Sepa farm, EVM RA 66](https://www.muis.ee/museaalview/1679851). Maker not stated, Estonian Open Air Museum. Licence: none stated. Taken from it: the poles' ends under the gable.

**Plank: guessed**

- The two boards along each hip, where the boards of both slopes end.

### House with two heated rooms

`house_two_rooms`. A Seto farmhouse from Lõkova village, probably of 1877, now the Vanatalo house of the Estonian Open Air Museum: its log walls, its roof far out over the gables, its windows and its porch. Lõkova lies in Setomaa, in today's Pskov oblast. Its plan is that of another Seto house, drawn in 1903. Roofs that suit it: shingle, thatch, plank, the first by default. See [Roof coverings](#roof-coverings) for what they follow.

**Shape references**

- [Setu farm, measured drawing of the street front, Estonian Open Air Museum](https://evm.ee/ekspositsioon/louna-eesti/setu-talu). Maker not stated on the page. Licence: none stated. Taken from it: the gable to the street: its width, its two windows with their heights and spacing, the hatch under the ridge, and the pitch of the roof. Also the heights of the wall and the ridge, and where the chimneys stand.
- [Vanatalo house, porch and front wall, 1979, EVM N 264:24, Estonian Open Air Museum](https://www.muis.ee/museaalview/2919167). Vahur Lindunen. Licence: none stated. Taken from it: the porch on fieldstones with its parapet of upright boards and its own small gabled roof, the windows of three small panes over three tall ones, and the round logs.
- [Vanatalo farm, cattle yard, 1979, EVM N 264:18, Estonian Open Air Museum](https://www.muis.ee/museaalview/2918968). Vahur Lindunen. Licence: none stated. Taken from it: the long crossed log ends at the corners, by turns from the one wall and the other.
- [Vanatalo house, gable and eaves, 1979, EVM N 263:62, Estonian Open Air Museum](https://www.muis.ee/museaalview/2917796). Leon-Hannes Paiken. Licence: none stated. Taken from it: how far the roof runs out over the gable, on bare round laths, and its bare edge.
- [Setu farm (Estonian Open Air Museum) 05, photograph, 2023](https://commons.wikimedia.org/wiki/File:Setu_farm_(Estonian_Open_Air_Museum).05.jpg). Nenea hartia. CC BY-SA 4.0. Taken from it: the outline of the whole house, the low stone base, the colours of logs and shingles, and the whitewashed chimneys.
- [Plan of a house with two heated rooms, 1903, ERM EJ 50:2, Estonian National Museum](https://www.muis.ee/museaalview/606189). Viktor Reier. CC BY-NC 4.0. Taken from it: the whole plan: the entrance room with a door at the front and one at the back, the stepped porch, and in each room the oven, the stove, the warm bench, the benches, the table, the icon corner and the windows. Also the chest, the shelves and the stair to the loft in the entrance room, and the beds, the cupboard and the loom of the second room.
- [Oven in Tsäältsüvä, drawing, 1903, ERM EJ 50:11, Estonian National Museum](https://www.muis.ee/museaalview/607319). Viktor Reier. CC BY-NC 4.0. Taken from it: the oven: a tall block with an edge round its top, a mouth with an iron door, a shallow niche over it, an arched space in its foot, and a low stove along its side.
- [Warm bench of a Seto oven, drawing, 1903, ERM EJ 50:12, Estonian National Museum](https://www.muis.ee/museaalview/607328). Viktor Reier. CC BY-NC 4.0. Taken from it: the warm bench: four niches, two boards along its edge, a stepped back, and the hatch near the floor.
- [Oven of the Vanatalo house, its walls taken down, 1979, EVM N 264:54, Estonian Open Air Museum](https://www.muis.ee/museaalview/2920639). Juta Saron. Licence: none stated. Taken from it: the tall niche with a pointed head and the soot door in the oven's side.
- [Woman at a Seto oven, Pankjavitsa, 1952, ERM Fk 1194:53, Estonian National Museum](https://www.muis.ee/museaalview/715786). Uudu Rips. CC BY 4.0. Taken from it: the oven's height against a grown woman, the height of its mouth, the flue to the ceiling, and the beams under the ceiling boards.
- [Seto room in the museum, 1932, ERM Pk 1:1/307, Estonian National Museum](https://www.muis.ee/museaalview/2160755). Eduard Selleke. Public domain. Taken from it: the pole that runs overhead from the oven to the wall.
- [A bare Seto room, 1953, ERM Fk 1194:150, Estonian National Museum](https://www.muis.ee/museaalview/717477). Uudu Rips. CC BY 4.0. Taken from it: the plain table, the bench on splayed legs, the bed of boards and the wide floorboards.
- [Bed, Kossolka, 1953, ERM Fk 1194:155, Estonian National Museum](https://www.muis.ee/museaalview/717482). Uudu Rips. CC BY 4.0. Taken from it: the ends of the beds, of three boards between two posts, and how the blanket hangs over the side.
- [Holy corner, Tepia, 1952, ERM Fk 1214:128, Estonian National Museum](https://www.muis.ee/museaalview/713588). Uudu Rips. CC BY 4.0. Taken from it: the shape of the cloth over the icons and down both walls, the table under it, and the bench under the window.
- [Setomaa architecture, booklet, pages 26 to 31](https://vanaajamaja.ee/wp-content/uploads/2024/02/Setomaa_arhitektuur_veebiks.pdf#page=26). Ahto Raudoja, Seto Institute, 2014, with photographs by Uudu Rips, 1950s, and Ilmari Manninen, 1924. Licence: none stated. Taken from it: the size of the rooms, the four corners of the room and what each is for, the bed corner's curtain on a pole, and the dish corner with its shelves, barrel and tub.

**Changed**

- The outside and the plan come from two houses, since no plan of the Lõkova house was found.
- The gable of the first heated room follows the measured drawing of the Lõkova house, with two windows. The other gable follows the plan of 1903, with one.
- The side door of the Lõkova house, with its small lean-to roof, is left out, since the plan of 1903 has none.
- The porch is 2.6 m wide, about 0.6 m wider than on the plan and 0.4 m deeper, so that a child can turn in it.
- The inner doorways are 0.95 m wide, about 0.25 m wider than on the plan, and 1.75 m high.
- The bed corner of the first room is closed by a curtain drawn aside, not by the boarded wall on the plan, so that the bed can be seen.
- The bed corner of the second room is open, and has one bed where the plan has two.
- The entrance room has a ceiling with a hatch over the stair, since the plan has a stair to the loft there. The booklet says that such a room mostly had no ceiling.
- The windows have no glass, so that daylight shows in them by day and none at night.
- The carved board at the top of the gable, the round marks on the oven, the scalloped bed ends and every pattern on cloth are left out.
- The icons are dark panels with a pale halo and no face.

**Guessed**

- How long the house is: the plan has no scale. The booklet gives 6 to 6.5 m for the wall of a Seto room. Its rooms are taken as 6 m by 6 m, and the entrance room as 5.8 m wide, which makes it 17.8 m long.
- The back of the house: its door is on the plan, but how it looks, and its two wooden steps, are not recorded.
- The height of the ceiling, 2.45 m.
- That daylight comes down through the loft's hatch into the entrance room, which has no window on the plan.
- Boards on the porch where the house is thatched.
- The oil lamps on the tables: a plain kind of their time, not taken from a picture.
- The lantern, the coat, the stacked wood and the water tubs in the entrance room.
- The oven's depth inside, and the shape of its flue.
- The colours of the bowls, the blankets and the curtain.

**Not for a level set around 1900 or 1875:** The shingle roof, which spread in Setomaa only after 1900: take thatch or plank. The iron-topped stove beside the oven, the chimneys and the oil lamps may be too new for 1875.

### Fieldstone animal shed

`shed_fieldstone`. The cattle shed of the Setu farm (Vanatalo) from Lõkova village in Setomaa, now in Pskov oblast, Russia, built in 1905–1910 and photographed in 1979 before the farm was moved to the Estonian Open Air Museum. What stands inside follows sheds of other counties, since no source from Setomaa shows it. Roofs that suit it: thatch, shingle, plank, the first by default. See [Roof coverings](#roof-coverings) for what they follow.

**Shape references**

- [Setu farm, measured drawing of the street front](https://evm.ee/ekspositsioon/louna-eesti/setu-talu). Estonian Open Air Museum; maker not stated, undated. Licence: none stated. Taken from it: the shed's width, the heights of its stones, eaves and ridge, the roof's slope and overhang, the hatch, the window's place, the ledge, and red brick round the openings.
- [The shed from the street, EVM N 264:35](https://www.muis.ee/museaalview/2919709). Vahur Lindunen, 1979, Estonian Open Air Museum. Licence: none stated. Taken from it: the deep overhang at the gable, the log gable, the small brick-framed window and the size of the stones.
- [Street front, EVM N 261:11](https://www.muis.ee/museaalview/2910584). Leon-Hannes Paiken, 1979, Estonian Open Air Museum. Licence: none stated. Taken from it: how long and low the shed is, and the hatch in the gable.
- [The shed from the yard, EVM N 264:66](https://www.muis.ee/museaalview/2920735). Vahur Lindunen, 1979, Estonian Open Air Museum. Licence: none stated. Taken from it: the arched double door, its boards and straps, the toothed brick sides and brick arch, the large stones with chips in the mortar between them, and the thatch hanging over the door.
- [The shed's yard side, EVM N 264:40](https://www.muis.ee/museaalview/2919723). Vahur Lindunen, 1979, Estonian Open Air Museum. Licence: none stated. Taken from it: two arched double doors in the long wall, the arched tops of their leaves, and the thatch at the eaves.
- [Inside the shed, EVM N 264:68](https://www.muis.ee/museaalview/2920760). Vahur Lindunen, 1979, Estonian Open Air Museum. Licence: none stated. Taken from it: the smaller stones inside, the wall logs, rafters and roof poles, the log gable, and the hatch's boards and battens.
- [The shed's doorway from inside, EVM N 263:85](https://www.muis.ee/museaalview/2917868). Leon-Hannes Paiken, 1979, Estonian Open Air Museum. Licence: none stated. Taken from it: the deep doorway with brick outside and stone behind it, wider and higher towards the room, and how light falls through it.
- [Setu farm (Estonian Open Air Museum).02](https://commons.wikimedia.org/wiki/File:Setu_farm_(Estonian_Open_Air_Museum).02.jpg). Nenea hartia, 2023, Wikimedia Commons. CC BY-SA 4.0. Taken from it: the colours of the stones and the mortar, and the large corner stones.
- [Plan of a shed, stable and barn, ERM EJ 181:4, Leevaku, Räpina parish](https://www.muis.ee/museaalview/657220). Linda Kohk, 1958, Estonian National Museum. CC BY-NC 4.0. Taken from it: rooms side by side with a doorway between them, a pen in a corner, and the beams across.
- [Two plans, ERM EJ 188:122, Karula parish](https://www.muis.ee/museaalview/657808). Eve Oruvee, 1959, Estonian National Museum. CC BY-NC 4.0. Taken from it: cow stalls side by side, each with its manger at the wall, and a separate room for sheep.
- [Plan of a shed with every stall named, ERM EJ 1:22, Järvamaa](https://www.muis.ee/museaalview/612880). Richard Indreko, 1921, Estonian National Museum. CC BY-NC 4.0. Taken from it: a passage from the door to the back wall, with the cows on one side and the sheep and pigs beyond the other.
- [Plan and section of a shed, ERM EJ 205:9, Kodavere parish](https://www.muis.ee/museaalview/684892). Mai Susi, 1960, Estonian National Museum. CC BY-NC 4.0. Taken from it: a row of mangers along a wall, and small windows in the long wall across from the door.
- [Inside a log shed, ERM Fk 1164:12, Rapla county](https://www.muis.ee/museaalview/689320). Uudu Rips, 1950, Estonian National Museum. CC BY 4.0. Taken from it: cows in a row with their heads to the window wall, the bedding, and the trodden passage behind them.
- [Sheep pen in the Estonian Open Air Museum (Eesti Vabaõhumuuseum 6)](https://commons.wikimedia.org/wiki/File:Eesti_Vaba%C3%B5humuuseum_6.jpg). SofiRussia, 2012, Wikimedia Commons. CC BY-SA 4.0. Taken from it: the low pen of posts, rails and upright sticks.
- [Cow stall in the Estonian Open Air Museum (Rocca al Mare panoramio 28)](https://commons.wikimedia.org/wiki/File:Rocca_al_Mare,_Tallinn,_Estonia_-_panoramio_(28).jpg). bynyalcin, 2014, Wikimedia Commons. CC BY 3.0. Taken from it: the ceiling of loose poles over a beam.

**Changed**

- The doors open inward. A shed's door opens outward in the sources, for taking out the dung.
- The doorways are 0.2 m higher than the one measured by its bricks: 1.9 m at the middle of the arch.
- The leaves hang 0.4 m into the wall, not near its outer face, so that they can swing inward. The small window and shutter in the leaves are left out.
- The whole roof has one covering. In 1979 it had shingles towards the street and thatch over the yard.
- The ground is level. The real one falls to the street, where the ledge under the gable shows.
- The windows have wooden bars and no glass.

**Copied from other buildings here**

- The way the loose hay by the partition is drawn, from the granary in a row.

**Guessed**

- The length, 13 m: the photos show a long building, and no source measures it.
- The thickness of the walls, 0.7 m, by eye from the doorway.
- How far apart the two doors are.
- The back wall and its three windows, and the window in the gable away from the street, where only a hatch is known.
- Two rooms, and the log wall and the way through between them.
- Everything that stands in the rooms, and the loft with its hay.
- The boards that close the eaves over the wall logs.
- Turf with a few flat stones on the ridge: the roofing handbook gives it for the counties south of Pärnu, Viljandi and Tartu, and the photos show none.

**Not for a level set around 1900 or 1875:** The building is from 1905–1910, and brick round the openings suits no earlier. The lantern with a glass suits 1900 and later.

### Granary, open shelter and barn in a row

`granary_row`. It follows the granary, shelter and barn that stood in one row on the Vanatalo farm in Lõkova village, Setomaa. The museum dates the farm to about 1900. The row was measured and taken down in 1979, and a copy of it stands in the Estonian Open Air Museum. The bins and some of the goods follow other farms, mostly outside Setomaa. Roofs that suit it: shingle, thatch, plank, the first by default. See [Roof coverings](#roof-coverings) for what they follow.

**Shape references**

- [Setu talu: measured drawing of the street front, Estonian Open Air Museum](https://evm.ee/ekspositsioon/louna-eesti/setu-talu). Maker not stated. Licence: none stated. Taken from it: The row's width, the slope of its roof, the heights of its walls, eaves and ridge, and how far the eaves stand out.
- [The whole row and the yard's gate wall, seen from the yard, Vanatalo farm, Lõkova village, Estonian Open Air Museum, EVM N 264:13](https://www.muis.ee/museaalview/2918855). Vahur Lindunen, 1979. Licence: none stated. Taken from it: The order of the three parts, their share of the length, the one long roof and the beam ends under the eaves.
- [Granary and shelter, where they join in the yard wall, Vanatalo farm, Lõkova village, Estonian Open Air Museum, EVM N 263:80](https://www.muis.ee/museaalview/2917882). Leon-Hannes Paiken, 1979. Licence: none stated. Taken from it: The bay beside the granary, the thick squared post with its short beam and brace, the long logs it carries, and the hook of the gate.
- [The same joint, its upper part, Vanatalo farm, Lõkova village, Estonian Open Air Museum, EVM N 263:25](https://www.muis.ee/museaalview/2917364). Leon-Hannes Paiken, 1979. Licence: none stated. Taken from it: How the post, the short beam and the long logs meet.
- [Granary, the side of the stair bay and the end of the ladder to the upper floor, Vanatalo farm, Lõkova village, Estonian Open Air Museum, EVM N 263:73](https://www.muis.ee/museaalview/2918035). Leon-Hannes Paiken, 1979. Licence: none stated. Taken from it: The ladder with flat treads that goes up from the bay.
- [The row with its roof covering off, Vanatalo farm, Lõkova village, Estonian Open Air Museum, EVM N 264:29](https://www.muis.ee/museaalview/2919510). Vahur Lindunen, 1979. Licence: none stated. Taken from it: The pairs of rafters with their collar beams.
- [The laths being taken off, Vanatalo farm, Lõkova village, Estonian Open Air Museum, EVM N 264:16](https://www.muis.ee/museaalview/2918913). Vahur Lindunen, 1979. Licence: none stated. Taken from it: The poles that carry the covering and run out over the gable.
- [The row's left end, Vanatalo farm, Lõkova village, Estonian Open Air Museum, EVM N 264:15](https://www.muis.ee/museaalview/2918899). Vahur Lindunen, 1979. Licence: none stated. Taken from it: The granary's log gable with its small vent, and the stones and the dark gap under its walls.
- [The row's back wall, Vanatalo farm, Lõkova village, Estonian Open Air Museum, EVM N 263:6](https://www.muis.ee/museaalview/2916591). Leon-Hannes Paiken, 1979. Licence: none stated. Taken from it: The shelter's back wall: a bay of upright boards, then logs let into posts, up to the barn's corner.
- [Setu farm (Estonian Open Air Museum).03](https://commons.wikimedia.org/wiki/File:Setu_farm_(Estonian_Open_Air_Museum).03.jpg). Nenea hartia, 2023. CC BY-SA 4.0. Taken from it: The barn's end towards the street: a low footing of fieldstones and a log gable with no opening.
- [Seto farm architecture, a booklet, pages 36 to 39, 50 and 51](https://vanaajamaja.ee/wp-content/uploads/2024/02/Setomaa_arhitektuur_veebiks.pdf). Ahto Raudoja, 2014. Licence: none stated. Taken from it: The bins in two steps along the end wall and their heights, the platform before the granary's door, the low door that opens inward, the barn without a ceiling, its board floor, its high sill and its loose logs, and that a shelter's front was open or had a gate.
- [Bins in the granary of the Nurga farm, Estonian National Museum, ERM EJ 219:19](https://www.muis.ee/museaalview/678419). Hillar Jaanus and Mati Ruljand, 1960. CC BY-NC 4.0. Taken from it: Bins of planks across the end wall under a ceiling beam.
- [A grain bin of the Kaniku farm, Tõravere, Estonian National Museum, ERM EJ 234:113](https://www.muis.ee/museaalview/684452). Gennadi Leontjev, 1961. CC BY-NC 4.0. Taken from it: Planks slid into grooved posts.
- [Grain bin in the granary of the Kotkari farm, Suure-Rõude, Estonian Open Air Museum, EVM N 63:59](https://www.muis.ee/museaalview/2104353). Fredi-Armand Tomps, 1960. Licence: none stated. Taken from it: The partitions and the board lid.
- [Inside the granary of the Moloka farm, Akste, Estonian National Museum, ERM EJ 210:33](https://www.muis.ee/museaalview/678276). Eha Pajuste, 1960. CC BY-NC 4.0. Taken from it: The sacks, the stave barrel and the board floor, and how they stand along the walls.
- [Groats chest in the granary of the Rusi farm, Karula, Estonian National Museum, ERM EJ 188:127](https://www.muis.ee/museaalview/657813). Eve Oruvee, 1959. CC BY-NC 4.0. Taken from it: The plain chest with a flat lid.
- [Külimit, a grain measure, A. H. Tammsaare Museum at Vargamäe, AT _ 222 E 3](https://www.muis.ee/museaalview/3425135). Maker and year not stated. Public domain. Taken from it: The measure's shape and size: a round of bent aspen, 14 cm high and 100 cm round.
- [One-horse wooden cart, drawn in the Alytus museum, Lithuania, Estonian National Museum, ERM EJ 607:36](https://www.muis.ee/museaalview/3835249). Lilian Kalvo, 1965. CC BY-NC 4.0. Taken from it: The cart's measures: its body, wheels, sloping ladder sides and shafts.
- [A cart from Setomaa, Estonian National Museum, ERM EJ 6:17](https://www.muis.ee/museaalview/617498). Juhan Vasar, 1923. CC BY-NC 4.0. Taken from it: That a cart of this kind was used in Setomaa, and the ends of its shafts.
- [Sledge, a model, Estonian National Museum, ERM A 392:14](https://www.muis.ee/museaalview/588006). Jaan Tilgor, 1927 to 1933. Public domain. Taken from it: The sledge's bent runners, posts, rails and slats.
- [Harrow from Lõkova, Estonian National Museum, ERM EJ 6:19](https://www.muis.ee/museaalview/617485). Juhan Vasar, 1923. CC BY-NC 4.0. Taken from it: The harrow's two side beams, three crossbars and teeth.
- [Wooden spade, Estonian National Museum, ERM A 569:45](https://www.muis.ee/museaalview/470863). Maker and year not stated. Public domain. Taken from it: The spade's narrow wooden blade.

**Changed**

- The shelter's yard side is open. In 1979 a two-leaved gate about 2.3 m wide closed its first bay, and logs filled the two bays beside it to the top. Here the first bay is 2.7 m wide with no gate, and one bay of 2.5 m has only its four lowest logs. The booklet says that such a shelter was either open or had a gate.
- The granary's door is 1.05 m wide and 1.55 m high. The booklet's doors are small, some of them square, and a wider one lets a player in without bending the way.
- The granary's inside is 4.95 m by 6.15 m, or 30 m², the most the booklet gives.
- The second light in the granary is the small barred window that the real one has in its yard wall. The light through it is stronger than so small a window would give.
- The barn gets its second light from a gap one log high under the eaves in its back wall, 1.6 m long. The booklet says only that a barn's logs lay loose, with no moss between them. A third light stands for what came in through those gaps on the yard side, which are not cut into the wall.
- The barn's door opens inward, as all doors in the game do. A real one opened outward.
- The barn's sill is one log high rather than two, with three stones before it, so that a child can step over it.
- The small board door in the shelter's back wall is left out.
- The bins stand 1.06 m high behind and 42 cm in front, within the booklet's measures.
- The harrow stands on its side beams without its runners.

**Guessed**

- The length of each part, estimated from the photographs: 5.2 m, 7.4 m and 5.8 m between the walls' middles.
- Which way round the granary's door and its ladder stand in the bay, and the small door at the ladder's top.
- The inside of all three rooms, since no picture shows them. The bins stand where the booklet puts them.
- The gables over the walls on both sides of the shelter.
- The stamped earth in the shelter.
- The scoop, the rake, the fork, the sheaves and how high the hay lies.
- The four small lanterns with a candle, which burn by day too, and where they hang and stand.
- The colours of the grain, the hay and the earth.

**Not for a level set around 1900 or 1875:** A shingle roof on a granary, which came in the 1920s and 1930s. Give it thatch. Nothing else in it is newer than 1900 as far as the sources say, but its two-storey granary may be too grand for 1875.

### Smoke sauna entered through its gable

`sauna_gable`. The Truia smoke sauna in Küllätüvä village, Setomaa, built in 1932, as photographed and measured for a book of 2012. What its pages don't show follows a Seto sauna drawn in 1903 and one photographed in Serga, Setomaa, in 1952. Roofs that suit it: plank, thatch, the first by default. See [Roof coverings](#roof-coverings) for what they follow.

**Shape references**

- [The Truia sauna from outside, Mi uma savvusann, PDF p. 39](https://savvusann.ee/wp-content/uploads/2022/05/Savvusann_raamat.pdf#page=39). Epp Margna (compiler); photos by Toomas Kalve and others, 2012. Licence: none stated, © the authors and Võro Selts VKKF. Taken from it: the boarded gable with its open doorway to the right, the boards that run round the corner to the log body, the steep roof with short eaves, how high the ridge is over the walls, and the text: the front room has no door, and clothes and whisks hang on poles.
- [The Truia sauna's inner door, stove, measures and plan, Mi uma savvusann, PDF p. 40](https://savvusann.ee/wp-content/uploads/2022/05/Savvusann_raamat.pdf#page=40). Epp Margna (compiler); photos by Toomas Kalve and others, 2012. Licence: none stated, © the authors and Võro Selts VKKF. Taken from it: the plan of both rooms, with the stove, floor boards, platform, step, window, poles and corners; the measures of the stove and platform; thin logs; the low door of boards with two battens and soot over it; the brick stove full of stones with a pot in it; the front room without a ceiling; the ceiling of thin poles and its smoke hatch.
- [Platform, step and whisks inside a smoke sauna, Mi uma savvusann, PDF p. 51](https://savvusann.ee/wp-content/uploads/2022/05/Savvusann_raamat.pdf#page=51). Epp Margna (compiler); photos by Toomas Kalve and others, 2012. Licence: none stated, © the authors and Võro Selts VKKF. Taken from it: the pale worn edges of the platform against black walls, and dried whisks lying on it.
- [Stove and benches inside a smoke sauna, Mi uma savvusann, PDF p. 52](https://savvusann.ee/wp-content/uploads/2022/05/Savvusann_raamat.pdf#page=52). Epp Margna (compiler); photos by Toomas Kalve and others, 2012. Licence: none stated, © the authors and Võro Selts VKKF. Taken from it: the size, shape and colours of the stones, brick blackened over the mouth, and boards on the floor.
- [Inside a smoke sauna by lantern light, Mi uma savvusann, PDF p. 29](https://savvusann.ee/wp-content/uploads/2022/05/Savvusann_raamat.pdf#page=29). Peeter Laurits, 2012. Licence: none stated, © the authors and Võro Selts VKKF. Taken from it: a storm lantern on the platform as the only light at night.
- [Sauna stove with its tub, ERM EJ 50:15, Setomaa](https://www.muis.ee/museaalview/607345). Viktor Reier, 1903, Estonian National Museum. CC BY-NC 4.0. Taken from it: the arched brick mouth in the stove's short end, and the tub on legs, wider at its foot.
- [Plan of a sauna with a key, ERM EJ 50:10, Setomaa](https://www.muis.ee/museaalview/606780). Viktor Reier, 1903, Estonian National Museum. CC BY-NC 4.0. Taken from it: the tub beside the stove, the bench under the window, the pole over the front room's bench, the dipper and the basin with two ears.
- [Sauna stove and window, ERM Fk 1214:186, Serga, Setomaa](https://www.muis.ee/museaalview/712664). Uudu Rips, 1952, Estonian National Museum. CC BY 4.0. Taken from it: the high heap of stones, the window as one small bright opening, and walls that are black above and paler near the floor.
- [Inside the Rusi farm's sauna, ERM EJ 188:129, Karula parish](https://www.muis.ee/museaalview/657815). Maie Vill, 1959, Estonian National Museum. CC BY-NC 4.0. Taken from it: how posts and cross poles carry the platform and its step.

**Changed**

- The steam room is 3.5 by 3.5 m inside, not 2.88 by 3.04 m, so that Elli can walk between the stove, the bench and the platform.
- The front room is 2.2 m deep, not 1.6 m, so that the door can swing into it.
- The ceiling is 2.1 m over the floor, not 1.8 m, so that Elli can stand on the platform. The walls and the roof are higher in proportion.
- The inner doorway is 1.5 m high, not 1.33 m, and 0.9 m wide, not about 0.8 m.
- The roof is of long boards or thatch. The real one has short boards in lapped rows.
- The step before the platform is 0.31 m deep, not about 0.19 m, so that Elli can stand on it.
- The pot is of black iron. The one in the photo is a newer one of light metal.

**Copied from other buildings here**

- The bricks round the stove's mouth are laid as those round the fieldstone animal shed's openings.

**Guessed**

- The back gable, of boards over the log wall, and the side away from the window: no photo shows them.
- The window's height over the ground, its frame and its single bar.
- Where the smoke hatch is in the ceiling, and the earth on the ceiling.
- The stove's mouth, which no photo of this sauna shows. The plan has a hearth at that end.
- The posts, rails and rafters of the front room.
- The pegs, the towels, the firewood, the lantern on the front room's bench and the flat stone at the entrance.

**Not for a level set around 1900 or 1875:** The sauna is from 1932, so it is too new for a level set around 1900 or 1875. A boarded front room, a stove of factory brick, sawn boards all over and a storm lantern would also be wrong then: an older sauna has one log room or an open shelter before it, a stove of fieldstones and a splint for light.

### Log smithy from Võrumaa

`smithy_log`. The outside is the smithy of the Sepa farm, from Kasaritsa on the edge of Võru town in Võrumaa, not from Setomaa. Its year isn't known. It was photographed there in 1988 and now stands in the Estonian Open Air Museum. The inside is laid out as the smithy of Mäenurme farm in Tõganitsa village, Setomaa, sketched with measures in 1957. Roofs that suit it: shingle, plank, the first by default. See [Roof coverings](#roof-coverings) for what they follow.

**Shape references**

- [Mõõga farm's smithy, front, EVM N 326:4](https://www.muis.ee/museaalview/2261305). Mihkel Leetmaa, 1988, Estonian Open Air Museum. Licence: none stated. Taken from it: the hipped roof that comes down over the door's top, the double door between two thick posts, and the round log ends at both corners. The museum files this smithy under the name Mõõga.
- [Mõõga farm's smithy, right side, EVM N 326:6](https://www.muis.ee/museaalview/2261307). Maker not stated, Estonian Open Air Museum. Licence: none stated. Taken from it: the right wall without a window, and the roof's far end, which slopes too.
- [Sepa talu sepikoda 2007](https://commons.wikimedia.org/wiki/File:Sepa_talu_sepikoda_2007.jpg). Charlie, 2007, Wikimedia Commons. CC BY 2.0. Taken from it: how far the roof reaches out over the door, the upper logs that step out to carry it, the small gable at the ridge's end, the thick brick chimney with its iron lid and holes, the low stones under the logs, the wall without a window, and the wheel and tyres that lean on it.
- [Smithy, plan and sections, EVM EJ 118:7](https://www.muis.ee/museaalview/2307060). Jüri Irik, 1995, Estonian Open Air Museum. CC BY-NC 4.0. Taken from it: the room's length and width, the walls' height, the roof's height and slope, the door's width and height, the place of the window, and the two beams. It shows the replacement built in Võru, whose gabled roof is not followed.
- [Smithy, four sides, EVM EJ 118:8](https://www.muis.ee/museaalview/2307061). Jüri Irik, 1995, Estonian Open Air Museum. Licence: none stated. Taken from it: three upright boards and two iron straps on each leaf, and a window of six panes.
- [Smithy of Mäenurme farm, Tõganitsa, EVM EJV 1:1](https://www.muis.ee/museaalview/1713343). Karl Tihase, 1957, Estonian Open Air Museum. Public domain. Taken from it: the room's layout: the forge in the far right corner, 1.5 m wide and 0.8 m high, the bellows beside it along the back wall, the anvil on its stump before them, and the coal box by the right wall.
- [Tallinn Ethnografisches Museum Rocca al Mare 34](https://commons.wikimedia.org/wiki/File:Tallinn_Ethnografisches_Museum_Rocca_al_Mare_34.JPG). Zairon, 2014, Wikimedia Commons. CC BY-SA 4.0. Taken from it: the inside of the Sepa smithy: the workbench and its vice on the left, the shelf on sticks, tongs that hang under the hood's edge, bars of iron on end, a wheel, the barrel and crates, the board ceiling on a beam, and the black floor.
- [The Sepa farm's forge](https://evm.ee/ekspositsioon/louna-eesti/sepa-talu). Estonian Open Air Museum; maker not stated, undated. Licence: none stated. Taken from it: the brick hearth with its iron edge, the brick hood on an iron frame that narrows upwards, the iron post at its corner, and the bellows on a frame with a stone on top.
- [Plan of the Võidu farm's smithy, ERM EJ 194:55, Veelikse](https://www.muis.ee/museaalview/643021). A. Lüüs and E. Vaino, 1959, Estonian National Museum. CC BY-NC 4.0. Taken from it: the anvil a step from the hearth with its horn towards the door, the pear shape of the bellows, and the workbench under a window.
- [Forge of the Võidu farm's smithy, ERM EJ 194:16, Veelikse](https://www.muis.ee/museaalview/642184). A. Lüüs and E. Vaino, 1959, Estonian National Museum. CC BY-NC 4.0. Taken from it: the arched hollow under the hearth, the bellows' posts, and the pole that works them.
- [Kalmistu smithy, ERM EJ 195:3, Lüganuse parish](https://www.muis.ee/museaalview/643878). Tiiu Pallo, 1959, Estonian National Museum. CC BY-NC 4.0. Taken from it: the masonry between the fire and the bellows, the open side with an iron post, the bellows' leather nailed in folds, and the anvil's shape.
- [Smithy of Kalmi Lunte farm, ERM EJ 188:100, Karula parish](https://www.muis.ee/museaalview/657516). Eve Oruvee, 1959, Estonian National Museum. CC BY-NC 4.0. Taken from it: how the hood slopes in on three sides, and the hammer that lies on the anvil.

**Changed**

- The outside and the inside come from two smithies. The room has the Sepa smithy's size, 5.9 by 3.9 m, where Mäenurme's is about 3.9 by 3.9 m, so its things stand further apart.
- The bench stands on the left under the Sepa window. In Mäenurme the vice stands on the right by the door, under a window of its own.
- The doors open inward. They open outward in the 1995 plan.
- Both leaves have upright boards, as in the drawing and in 2007. The outer face of the leaves of 1988 has boards that lie across.
- The roof has shingle or plank. In 1988 it had roofing felt, which was left out, and so was a lower part built on behind.
- The window is 0.72 m wide and 0.84 m high. The one drawn in 1995 is 0.85 by about 1.25 m.
- The window has bars and no glass.
- The hollow under the hearth is smaller than in Veelikse.

**Copied from other buildings here**

- The lantern's shape, from the fieldstone animal shed.

**Guessed**

- The window wall and the back wall of the old building: the photos show the front and the right side, and the others only behind bushes or not at all. The window's place is the replacement's.
- The small gable at the roof's far end, which is made like the one in front.
- The chimney's exact place. The flue bends forward by about 1 m over the ceiling to meet it, which is never seen.
- The hammers, horseshoes, trough and crates, and where they lie. The trough hewn from a log follows no picture.
- The lantern.

**Not for a level set around 1900 or 1875:** The iron lid on the chimney and the lantern with a glass suit 1900 and later. The window of six panes, the straight hard-burnt bricks of the hood and chimney, and shingles suit neither 1875 nor most farms of 1900. For those years take plank. Leather bellows, forge, anvil and log walls suit all of them.

### House with one heated room

`house_one_room`. The house of the Taarka Kivisaare farm in Vilo village in Setomaa, drawn by Richard Indreko and photographed by Ilmari Manninen in 1924. Its plan, its section, its oven, its outside and its rooms all come from that one house. When it was built is not recorded. It is a smoke cottage: its oven has no chimney. Roofs that suit it: thatch, shingle, plank, the first by default. See [Roof coverings](#roof-coverings) for what they follow.

**Shape references**

- [Taarka Kivisaare farm, plan and section, drawing, 1924, ERM EJ 14:46, Estonian National Museum](https://www.muis.ee/museaalview/629864). Richard Indreko. CC BY-NC 4.0. Taken from it: the size of the house, 10 m by 5.2 m between the middles of its walls, and both rooms; every door, window, bench, the table, the bed place, the pit's hatch and the oven where they lie; the height of the walls, the floor, the ceiling and the ridge; the ceiling of round poles; the low bank round the walls; the upright posts at the cold room's long walls
- [Taarka Kivisaare farm, the oven with its corner post, drawing, 1924, ERM EJ 14:45, Estonian National Museum](https://www.muis.ee/museaalview/629863). Richard Indreko. CC BY-NC 4.0. Taken from it: the clay hood over the open hearth, the oven's mouth at its back, the kettle on a chain and the pot, the hollow under it with a toothed edge, the post on its boulder, and the beams overhead
- [Taarka Kivisaare farm, the oven from the front and in section, drawing, 1924, ERM EJ 14:44, Estonian National Museum](https://www.muis.ee/museaalview/629862). Richard Indreko. CC BY-NC 4.0. Taken from it: the measures of the oven, its niches, its warm bench and its post
- [Smoke cottage from outside, Vilo, Taarka Kivisaare, photograph, 1924, ERM Fk 444:1, Estonian National Museum](https://www.muis.ee/museaalview/653178). Ilmari Manninen. CC BY 4.0. Taken from it: the outside: the gable of round logs up to the ridge, with its one window, the pole ends close together under the roof's edge, the old thatch, and the far end where the roof comes down
- [Smoke cottage, outer corner, Vilo, photograph, 1924, ERM Fk 444:2, Estonian National Museum](https://www.muis.ee/museaalview/653179). Ilmari Manninen. CC BY 4.0. Taken from it: the long crossed log ends
- [Smoke cottage inside, the dish corner, Vilo, Taarka Kivisaare, photograph, 1924, ERM Fk 444:3, Estonian National Museum](https://www.muis.ee/museaalview/653180). Ilmari Manninen. CC BY 4.0. Taken from it: the shelf with its wide front boards, the bowls, the splint basket, the two barrels, the pail on its side, the pails on the bench and the trough
- [Smoke cottage inside, the oven's side and the bunk, Vilo, Taarka Kivisaare, photograph, 1924, ERM Fk 444:4, Estonian National Museum](https://www.muis.ee/museaalview/653181). Ilmari Manninen. CC BY 4.0. Taken from it: the bed place of split logs, the sacks and the basket on it, the warm bench with its dark hatch and the wide floorboards
- [Outer corner of the cottage's oven, Vilo, photograph, 1924, ERM Fk 444:5, Estonian National Museum](https://www.muis.ee/museaalview/653182). Ilmari Manninen. CC BY 4.0. Taken from it: the post with its towel, and the clay, worn pale in patches
- [The oven is being heated, Vilo, photograph, 1924, ERM Fk 444:6, Estonian National Museum](https://www.muis.ee/museaalview/653183). Ilmari Manninen. CC BY 4.0. Taken from it: the kettle over the hearth, the oven forks beside the door, and the door of wide boards
- [Oven mouth and ash pit, Vilo, photograph, 1924, ERM Fk 444:7, Estonian National Museum](https://www.muis.ee/museaalview/653184). Ilmari Manninen. CC BY 4.0. Taken from it: the hearth before the oven's mouth
- [Corner of the entrance room with chests, Vilo, photograph, 1924, ERM Fk 444:8, Estonian National Museum](https://www.muis.ee/museaalview/653185). Ilmari Manninen. CC BY 4.0. Taken from it: the cold room: the chest with a lid like a roof, the flat chest, the ladder, the whisks hung along the wall, the coat, and thinner logs in the back wall than in the inner one
- [Window from inside, Vilo, photograph, 1924, ERM Fk 444:9, Estonian National Museum](https://www.muis.ee/museaalview/653186). Ilmari Manninen. CC BY 4.0. Taken from it: the front window's plain board frame. The custom it shows is left out
- [Seto room in the museum, 1932, ERM Pk 1:1/307, Estonian National Museum](https://www.muis.ee/museaalview/2160755). Eduard Selleke. Public domain. Taken from it: the cradle, a trough of boards on four ropes from a springy pole, the spinning wheel, and firewood kept under the hearth
- [A bare Seto room, 1953, ERM Fk 1194:150, Estonian National Museum](https://www.muis.ee/museaalview/717477). Uudu Rips. CC BY 4.0. Taken from it: the plain table
- [Smoke cottage, Setomaa, ERM Fk 669:3, Estonian National Museum](https://www.muis.ee/museaalview/675284). Viktor Reier. CC BY 4.0. Taken from it: a hipped end of a thatched roof on a house of the same kind, and the cold room's plain wall of thinner logs beside an upright post
- [Door, Helbi, drawing, ERM EJ 14:66, Estonian National Museum](https://www.muis.ee/museaalview/622208). Richard Indreko. CC BY-NC 4.0. Taken from it: a door of wide boards on two battens
- [Setomaa architecture, booklet, pages 24 to 31](https://vanaajamaja.ee/wp-content/uploads/2024/02/Setomaa_arhitektuur_veebiks.pdf). Ahto Raudoja, Seto Institute, 2014. Licence: none stated. Taken from it: how such houses are made: the entrance room joined to the heated one by a post, mostly with no ceiling; what each corner of the room is for; the hatch to the cellar in the floor

**Changed**

- The heated room's floor lies 0.5 m above the ground, 0.08 m lower than on the section.
- The inner doorway has a threshold level with the floor. In the house it is about 0.3 m high. The doorway is 0.92 m wide and 1.7 m high.
- A flat stone before the front door and a wooden step before the inner one are added, so that no step is higher than 0.15 m.
- The table stands about 0.15 m nearer to the front wall than on the plan, so that there is 0.9 m between it and the open door.
- The window in the gable is about 0.86 m high, and the frames of the small windows are fitted to where the logs lie.
- The windows have no glass, so that daylight shows in them by day and none at night.
- The curled top of the board beside the oven is plainly rounded, and the lines on the chests and the pattern on the towel are left out.
- The smoke itself is not shown, only what it has blackened.
- The corner post stands 0.05 to 0.1 m further from the oven than measured, so that it can be seen on its own.
- The icons are dark panels with a pale halo and no face.

**Copied from other buildings here**

- How the icons are hinted at, and how the tubs, the hung cloth and the fieldstones are drawn, as in the house with two heated rooms.

**Guessed**

- The far end of the roof as a full hip: the photograph shows only that the ridge comes down there.
- The back of the house and the cold room's end wall, which no picture shows. The plan has no opening there but a slit over the bed.
- The front doorway's height, 1.88 m, and its two leaves. On the plan it is 1.5 m wide.
- The cold room's floor of stamped earth, 0.28 m above the ground.
- How deep the hearth is under its hood, 0.5 m.
- The small thing on the plan between the table and the bench is read as a stand for a burning splint.
- The cradle's place, and its pole over the beam.
- The holy corner's shelf and cloth. The plan shows only the empty corner.
- The spinning wheel, the tubs, the sack, the firewood and the lantern in the cold room.
- That a little daylight comes in under the cold room's eaves, since it has no window.
- The colours of the clay, the wood, the bowls and the bedding: every picture is black and white.

**Not for a level set around 1900 or 1875:** The shingle roof, which spread in Setomaa only after 1900: take thatch. The rest suits 1900 and 1875 too.

### Older smoke sauna entered from its long side

`sauna_long_side`. The Piilingi smoke sauna in Obinitsa, Setomaa, as photographed and measured for a book of 2012. The book calls it old and gives no year. Its stove follows a sauna stove of boulders drawn at Piirikivi farm in Lädina, Setomaa, in 1924, and its heap of stones one photographed in Serga, Setomaa, in 1952. Its tubs and trough follow a Seto drawing of 1903. Roofs that suit it: plank, thatch, the first by default. See [Roof coverings](#roof-coverings) for what they follow.

**Shape references**

- [The Piilingi sauna from outside, Mi uma savvusann, PDF p. 43](https://savvusann.ee/wp-content/uploads/2022/05/Savvusann_raamat.pdf#page=43). Epp Margna (compiler); photos by Toomas Kalve and others, 2012. Licence: none stated, © the authors and Võro Selts VKKF. Taken from it: the long front with rough boards to the left, then thirteen logs, the window low in them and the black band over it; the long roof, its pitch and how far it stands out at the ends; the walls set on stones; poles leaning on the logs; and the text: the front room of boards has no ceiling, the steam room's ceiling is of thinner logs, and the inner door is old.
- [The Piilingi sauna's corner, inside, plan and measures, Mi uma savvusann, PDF p. 44](https://savvusann.ee/wp-content/uploads/2022/05/Savvusann_raamat.pdf#page=44). Epp Margna (compiler); photos by Toomas Kalve and others, 2012. Licence: none stated, © the authors and Võro Selts VKKF. Taken from it: the plan of both rooms, with the doors, stove, hearth stone, ceiling beam, benches, platform and window; the height of the room and platform and the stove's proportions; the thick hewn logs with long, uneven, cracked ends; the platform of wide planks on splayed posts, the plank bench before it, the bench under the window and the board floor; and upright boards in the far gable and on the front room's back.
- [Sauna stove, ERM EJ 14:14, Piirikivi farm, Lädina, Setomaa](https://www.muis.ee/museaalview/624934). Richard Indreko, 1924, Estonian National Museum. CC BY-NC 4.0. Taken from it: the low rounded box with a wide low mouth in its front, and the heap of stones on it.
- [Section of a sauna, ERM EJ 14:16, Piirikivi farm, Lädina, Setomaa](https://www.muis.ee/museaalview/624936). Richard Indreko, 1924, Estonian National Museum. CC BY-NC 4.0. Taken from it: pairs of rafters that run on past the walls to the eaves, with ties near the ridge.
- [Sauna stove and window, ERM Fk 1214:186, Serga, Setomaa](https://www.muis.ee/museaalview/712664). Uudu Rips, 1952, Estonian National Museum. CC BY 4.0. Taken from it: the high heap with one great stone at its front, the long flat stone over the stove's front, stones pale below and black above, and walls that are black above and paler near the floor.
- [Plan of a sauna with a key, ERM EJ 50:10, Setomaa](https://www.muis.ee/museaalview/606780). Viktor Reier, 1903, Estonian National Museum. CC BY-NC 4.0. Taken from it: the trough on four legs, the dipper, the low tub with two ears, and the pole over the front room's back.
- [Sauna stove with its tub, ERM EJ 50:15, Setomaa](https://www.muis.ee/museaalview/607345). Viktor Reier, 1903, Estonian National Museum. CC BY-NC 4.0. Taken from it: the tall tub beside the stove, wider at its foot, on short legs, with a plug near the bottom.

**Changed**

- The steam room is 3.2 by 3.45 m inside, not about 2.7 by 2.9 m, so that Elli can walk between the stove, the benches and the platform.
- The front room is 2.25 m long, not 1.7 m, so that both doors can swing into it.
- The front door opens inward. In the plan it opens outward.
- The inner doorway is 1.5 m high, not 1.35 m, and stands nearer the middle of its wall, clear of the entrance.
- The logs are 0.25 m thick, to keep their weight in the larger building.
- The stove is 1.22 by 0.98 by 0.72 m, not 1.05 by 0.9 by 0.7 m, and is of boulders. The one in the photo is of squared blocks.
- A wooden tub stands where the plan has a metal tank with a pipe through the stove.
- The eaves reach 0.9 m past the long walls, further than in the photos, to shade the front room.
- The window is 0.54 m high. In the photos it looks somewhat taller.
- The window's sash is lifted out, as was done to let the smoke go. In the photos it is in place.
- The roof is of long boards or thatch. The real one has short boards in lapped rows.

**Copied from other buildings here**

- Tubs, dipper, lantern, whisks, towel, the small stones of the heap and the way soot is laid are drawn as in the sauna entered through its gable.

**Guessed**

- How thick the logs really are, and the window's exact size: neither is given.
- The stove's back and sides, and how its boulders are laid.
- The front room's end wall, its frame, posts and rails.
- The earth on the ceiling.
- The front door's boards, and the flat stone before it.
- The firewood, the lantern, the bucket and the towel in the front room.

**Not for a level set around 1900 or 1875:** The storm lantern and iron hoops are too new for a level set around 1900 or 1875: use a splint for light and wooden hoops then. A front room of sawn boards is also late: older saunas had one log room or a half-open shelter of poles before it. The log room, the stove of boulders and the platform suit all three times.

### Small log hay shed

`hay_shed`. The hay shed (kõlgus) of Müürümäe farm in Suurõ-Rääptsüva village, Setomaa, photographed in 2007. Its year isn't known. The door follows a hay shed in Melso, Setomaa. The log gables and the frame follow a hay barn on the Livonian coast in Latvia, measured in 1928, and the hay inside a Votic hay barn drawn in 1942. These two aren't from Setomaa. Roofs that suit it: thatch, shingle, plank, the first by default. See [Roof coverings](#roof-coverings) for what they follow.

**Shape references**

- [Setomaa arhitektuur, p. 50: hay shed of Müürümäe farm, Suurõ-Rääptsüva](https://vanaajamaja.ee/wp-content/uploads/2024/02/Setomaa_arhitektuur_veebiks.pdf#page=50). Kristiina Tiideberg, 2007. Licence: none stated. Taken from it: the whole front: how long and high it is, the roof's height over the wall, about a dozen thin logs, one small door in the middle that starts two logs up, its posts, the upright boards at the corners, three beam ends under the eaves, and the old logs along the wall's foot. The text gives thin logs laid loosely with nothing between them, a board floor, no ceiling, 4 to 6 m of width and a little under 6 m of length.
- [Setomaa arhitektuur, p. 50: door of the hay shed of Mardimäe farm, Melso](https://vanaajamaja.ee/wp-content/uploads/2024/02/Setomaa_arhitektuur_veebiks.pdf#page=50). Kristiina Tiideberg, 2007. Licence: none stated. Taken from it: the single leaf of five or six upright boards, its two iron straps and iron handle, the round logs with gaps where light comes through, and the rounded log ends.
- [Setomaa arhitektuur, p. 51: hay shed of Luikjärve farm, Tobrova](https://vanaajamaja.ee/wp-content/uploads/2024/02/Setomaa_arhitektuur_veebiks.pdf#page=51). Ahto Raudoja, 2010. Licence: none stated. Taken from it: the thin grey logs of the end wall, the crossed corners and the post beside the door. The text gives a threshold of two logs at most. Its second door and its hipped end are not followed.
- [Hay barn, plan 1:50, ERM EJ 614:67, Viļimi farm, Miķeļtornis, Latvia](https://www.muis.ee/museaalview/4837222). Aarne Mõttus, 1928, Estonian National Museum. CC BY-NC 4.0. Taken from it: one room without inner walls, how far the logs run past the corners, and the door's two posts.
- [Hay barn, front 1:50, ERM EJ 614:68, Viļimi farm, Miķeļtornis, Latvia](https://www.muis.ee/museaalview/4837223). Aarne Mõttus, 1928, Estonian National Museum. CC BY-NC 4.0. Taken from it: the stone under the corner, and the ends of the logs, by turns of the one wall and the other.
- [Hay barn, section 1:50, ERM EJ 614:69, Viļimi farm, Miķeļtornis, Latvia](https://www.muis.ee/museaalview/4837224). Aarne Mõttus, 1928, Estonian National Museum. CC BY-NC 4.0. Taken from it: the gable of logs up to the ridge, the roof's slope of about 40°, and rafters that rest on the long walls.
- [Hay barn, inside, ERM EJ 161:37, a Votic village east of Narva](https://www.muis.ee/museaalview/654731). Ilmar Linnat, 1942, Estonian National Museum. CC BY-NC 4.0. Taken from it: the hay piled across the end of the room up to the roof, lower heaps before it, the short ladder up the hay, the beam across with a post up to the ridge, the open rafters, and the floor of boards.

**Changed**

- The door is 0.9 m wide and 1.52 m high. In the photo it looks about 0.8 by 1.35 m.
- The threshold is 0.43 m over the ground, two logs. In the photo it looks about 0.55 m. A flat stone and a split log are the steps outside, and trodden hay the slope inside. The photo shows only the old logs along the wall.
- The door opens inward. A hay shed's door always opens outward in the source.
- The gaps between the logs are wider and more even than in the photos, about 3.5 cm, so that the light shows from the game's camera.
- The logs are 17 cm high and 13 cm thick. The ones in the photos are about as high, and look rounder.
- The roof has thatch, shingle or plank. In 2007 it had corrugated sheets, which were left out.
- The hay is piled to the height of the eaves, and not up to the ridge.
- The lowest logs of the front and of the right end stay in sight while Elli is inside.

**Copied from other buildings here**

- The lantern, from the log smithy.

**Guessed**

- The width, 4.3 m between the walls' middles: the photo shows only the front, and the booklet gives 4 to 6 m.
- The back and both ends: the photo doesn't show them. They have no opening.
- The gables of logs. The photo doesn't show what closes the ends under the roof.
- The hewn beam that closes the eaves over the long walls.
- The rake, the wooden fork, the scythe, the rope, the basket and the hand sledge, and where they are. They follow no picture.
- The lantern.

**Not for a level set around 1900 or 1875:** The lantern with a glass suits 1900 and later. For 1900 and 1875 take thatch or plank. The iron straps on the door suit a farm that could pay for them: older sheds could have a sliding shutter.

### Low granary with a loft and a gallery

`granary_loft`. It follows the granary of Mihli Ruusi's farm in Unkavitsa village, Setomaa, today in Pskov oblast, Russia. Richard Indreko measured and drew it in 1924. When it was built is not recorded. Neither drawing shows what stood inside, so the bins follow a booklet on Seto farm architecture, and the goods follow granaries in southern Estonia. Roofs that suit it: thatch, shingle, plank, the first by default. See [Roof coverings](#roof-coverings) for what they follow.

**Shape references**

- [Plan and section of the granary, Ruusi farm, Unkavitsa village, Estonian National Museum, ERM EJ 14:29](https://www.muis.ee/museaalview/628047). Richard Indreko, 1924. CC BY-NC 4.0. Taken from it: The measures, at 2 cm to 1 m: the square plan, the door a little right of the middle, the one ceiling beam that runs out through the gable, the two wall logs that run out beside it, the gallery and its rail, the roof's reach on each side, the log's thickness and the height of the corner stones, the doors and the eaves.
- [The granary from its gable end, Ruusi farm, Unkavitsa village, Estonian National Museum, ERM EJ 14:30](https://www.muis.ee/museaalview/628058). Richard Indreko, 1924. CC BY-NC 4.0. Taken from it: The gable front: logs up to the ridge, the small upper door, the rail of thirteen rough boards with its open end at the right, the door between two posts over one sill log, the stones, and the poles under the roof's edge.
- [Seto farm architecture, a booklet, page 40: granary with a gallery in Unkavitsa, ERM Fk 444:24](https://vanaajamaja.ee/wp-content/uploads/2024/02/Setomaa_arhitektuur_veebiks.pdf#page=40). Ilmari Manninen, 1924; the booklet is by Ahto Raudoja, 2014. Licence: none stated. Taken from it: A photograph from the same village, year and kind of front: the slope of the roof, the rail pole that runs on past its boards, the crossed boards before the upper door and the uneven log ends.
- [Seto farm architecture, a booklet, pages 36 to 40](https://vanaajamaja.ee/wp-content/uploads/2024/02/Setomaa_arhitektuur_veebiks.pdf). Ahto Raudoja, 2014. Licence: none stated. Taken from it: The bins of halved logs in two steps along the end wall and their heights, a door that opens inward and starts at the second log, the gallery's floor of halved logs on three beams, a plain ladder up to it, the small vents cut between two logs, and that horse gear was kept in granaries.
- [Inside the granary of the Moloka farm, Akste, Estonian National Museum, ERM EJ 210:33](https://www.muis.ee/museaalview/678276). Eha Pajuste, 1960. CC BY-NC 4.0. Taken from it: The chest with a rounded lid, the tall tub that narrows upwards, the wide barrel, the sack on a low bench with a sieve on the wall over it, the basket of wood splints with a cloth in it, and the dried bunches.
- [Groats chest in the granary of the Rusi farm, Karula, Estonian National Museum, ERM EJ 188:127](https://www.muis.ee/museaalview/657813). Eve Oruvee, 1959. CC BY-NC 4.0. Taken from it: The open chest: its dovetailed corners, its one large and two small compartments, and the two long hinges on its lid.
- [A grain bin of the Kaniku farm, Tõravere, Estonian National Museum, ERM EJ 234:113](https://www.muis.ee/museaalview/684452). Gennadi Leontjev, 1961. CC BY-NC 4.0. Taken from it: The square posts with grooves that hold the bins' walls on three sides.
- [Shaft bow, Estonian Museum of Rural Life, EPM TR 373:1 E 119:1](https://www.muis.ee/museaalview/1224748). Maker and year not stated. Licence: none stated. Taken from it: The plain bow with a ring at its top, 95 cm wide and 61 cm high.
- [Flat basket from Lõkova, Estonian Open Air Museum, EVM E 209:51](https://www.muis.ee/museaalview/994630). Maker and year not stated. CC BY-NC 4.0. Taken from it: The round, shallow shape of plaited twigs.

**Changed**

- The whole building is 12 percent larger than measured, so that a child can walk between the goods: 4.7 m by 4.8 m between the walls' middles, not 4.2 m by 4.3 m.
- The lower doorway is 1.5 m high and 0.92 m wide. The section gives a height of 1.36 m, and the plan a width of about 0.75 m.
- The two drawings differ on the roof: about 42 degrees in the front view and 56 in the section. Here it is 48 degrees, as in the photograph from the same village.
- The stones under the walls are 0.36 m high, not 0.45 m, so that three low steps lead up to the door.
- The basket on the wall is 40 cm across, not 25 cm, so that it can be seen.
- The light from the small vent is stronger than so small an opening would give.

**Copied from other buildings here**

- The sacks, the lanterns and the grain are drawn much as in the granary in a row.
- The logs are shaded by where they lie, as in the smoke sauna entered through its gable.

**Guessed**

- The back gable and both long sides, which no drawing shows. They are plain log walls, as the plan has them.
- The two small vents in the back gable. The booklet says only that such vents are found in granary gables.
- The ladder. The booklet says that a plain ladder or a stair led up to such a gallery, but neither drawing has one. It leans where the rail is open.
- The three flat stones before the door.
- The inside: where the bins stand follows the booklet, and that there are three is a guess. So are the places of the chests, tubs and sacks, and of what hangs on the walls.
- The shovel, the scoop and the rope, which come from no source.
- The upper door's leaf. The drawing shows a dark opening.
- The two lanterns with a candle, which burn by day too.
- The colours of the grain, the groats and the dried bunches.

**Not for a level set around 1900 or 1875:** A shingle roof on a granary, which came in the 1920s and 1930s. Give it thatch. No source says that anything else in it is too new for 1900.

### Large hay barn

`hay_barn`. The old barn at Treski, Setomaa, photographed in 2015 and 2019. Its year isn't known. The shut doors follow the cattle shed and hay barn of Rusi farm in Pugritsa, Karula, which has the year 1893 on its wall, and the hay inside a Votic hay barn drawn in 1942. These two aren't from Setomaa. Roofs that suit it: shingle, thatch, plank, the first by default. See [Roof coverings](#roof-coverings) for what they follow.

**Shape references**

- [Treski Küün in 2015](https://commons.wikimedia.org/wiki/File:Treski_K%C3%BC%C3%BCn_aastal_2015.jpg). Jalmarwiki, 2015. CC BY-SA 4.0. Taken from it: the whole front: three wide doors and where they are, the wall of stone and mortar under one half, the logs down to the ground in the other, the two posts where they meet, two small hatches beside the doors, the log at the wall's foot, upright boards in the gable, the shingle roof, and how high the wall and the roof are.
- [Treski Küün in spring 2019, from the air (web 018)](https://commons.wikimedia.org/wiki/File:SilverT%C3%B5nisson_TreskiK%C3%BC%C3%BCn_web_018_31052019.jpg). Silver Tõnisson, 2019. CC BY-SA 4.0. Taken from it: the other long side, with its stone under the same half and one gate of two leaves across from the front's, the boarded gable with a shutter and a ladder, and how long the barn is for its width.
- [Treski Küün, inside (web 069)](https://commons.wikimedia.org/wiki/File:SilverT%C3%B5nisson_TreskiK%C3%BC%C3%BCn_web_069_31052019.jpg). Silver Tõnisson, 2019. CC BY-SA 4.0. Taken from it: the frame that carries the roof: posts by the walls, a round beam across on them, two struts that lean from the walls' foot past the beam to the ridge, a short beam higher up, round rafters, and no ceiling.
- [Cattle shed and hay barn of Rusi farm, front and plan, EVM EJ 123:94, Karula](https://www.muis.ee/museaalview/2389801). Jüri Irik, 1992–1997, Estonian Open Air Museum. CC BY-NC 4.0. Taken from it: the door of two leaves with straps and a bar across, the same stone under one half only, and the low stones under the logs of the barn's half.
- [Rusi farm (Estonian Open Air Museum).08](https://commons.wikimedia.org/wiki/File:Rusi_farm_(Estonian_Open_Air_Museum).08.jpg). Nenea hartia, 2023. CC BY-SA 4.0. Taken from it: how wide the boards of the doors are, their long iron straps, and the fieldstones with gaps between them under the lowest log.
- [Hay barn, inside, and a flax brake, ERM EJ 161:37, a Votic village east of Narva](https://www.muis.ee/museaalview/654731). Ilmar Linnat, 1942, Estonian National Museum. CC BY-NC 4.0. Taken from it: the hay across the end of the room as high as the beam, lower heaps before it, the short ladder up the hay, and the flax brake, 72 cm high, drawn on the same sheet.
- [Setomaa arhitektuur, pp. 51–52: larger hay barns](https://vanaajamaja.ee/wp-content/uploads/2024/02/Setomaa_arhitektuur_veebiks.pdf#page=52). Text of the booklet; author not stated on these pages. Licence: none stated. Taken from it: that large hay barns came later than the small sheds, and often stood outside the yard.
- [Küün, Estonian Wikipedia](https://et.wikipedia.org/wiki/K%C3%BC%C3%BCn). Its authors, 2024. CC BY-SA 4.0. Taken from it: that large barns for field hay had gates in their long sides for a cart to drive through.
- [One-horse wooden cart, ERM EJ 607:36, drawn at Alytus museum, Lithuania](https://www.muis.ee/museaalview/3835249). Lilian Kalvo, 1965, Estonian National Museum. CC BY-NC 4.0. Taken from it: the cart's measures: 1.98 m long, its floor 50 cm up, the front wheels smaller, and the sides that rise to the back.
- [Cart, EVM N 123:170](https://www.muis.ee/museaalview/2150956). Gea Troska, 1965. CC BY 4.0. Taken from it: the sides of flat slats that lean out, broad fellies, thick naves, and the shafts on the ground.
- [Model of a sledge, ERM A 392:14](https://www.muis.ee/museaalview/588006). Jaan Tilgor, 1927–1933, Estonian National Museum. Public domain. Taken from it: the sledge: its runners bent up in front, the short posts, the bed of thin poles, and the pole along each side.

**Changed**

- The barn is 18 m long and 7.4 m wide between its walls' middles. By the photos the one at Treski is about 24 m by 9 m.
- Inside it is one great room for hay. At Treski the half on stone was probably for animals, as at Rusi.
- The gates open inward. Those at Treski open outward.
- The front gate is 2.7 m wide, and in the photo it looks about 3 m.
- The two doors of the stone half are shut. In 2015 they stood open, without leaves.
- The gaps between the logs are a little wider than in the photo, so that light comes through.
- The hay is piled to the height of the beams, and not up to the ridge.
- The lights, the stage and everything else of the concert hall were left out.

**Copied from other buildings here**

- The rakes, the forks and the scythe, from the small log hay shed.
- The tub, from the houses.

**Guessed**

- How long, wide and high the barn is: worked out from the photos and the people in them.
- The floor: heavy boards on the cart's way and stamped earth beside it.
- The end of the log half, which no photo shows near.
- How far apart the frames stand.
- The rakes, the fork, the scythe, the tub, the poles by the end wall, and where everything stands.
- The lanterns.

**Not for a level set around 1900 or 1875:** Large hay barns came late to Setomaa, so it suits 1930 best. For 1900 and 1875 take the small log hay shed. The lanterns with a glass suit 1900 and later.

### Tall granary with a balcony on posts

`granary_balcony`. It follows the granary of Vasil Lambriki's farm in Koselki village, Vilo parish, Setomaa. Richard Indreko measured and drew it in 1924. When it was built is not recorded. Neither drawing shows what stood inside, so the room follows a granary drawn in Tsilli village, Setomaa, in 1935. Roofs that suit it: shingle, thatch, plank, the first by default. See [Roof coverings](#roof-coverings) for what they follow.

**Shape references**

- [Plan and section of the granary with a balcony, Lambriki farm, Koselki village, Estonian National Museum, ERM EJ 14:50](https://www.muis.ee/museaalview/630482). Richard Indreko, 1924. CC BY-NC 4.0. Taken from it: The measures, at 2 cm to 1 m: the nearly square plan, the two floors and their heights, the low roof, the balcony's depth, its three posts, the beams between two cross logs, the boards of its floor, the stair's place at the left with ten treads, both doors, the four steps, the handrail, and how far the roof reaches on each side.
- [The granary with a balcony from the front, Lambriki farm, Koselki village, Estonian National Museum, ERM EJ 14:49](https://www.muis.ee/museaalview/630477). Richard Indreko, 1924. CC BY-NC 4.0. Taken from it: The front: the rail of twelve sawn boards between two end posts and the shape of each board, the squared beam ends one over the other, the thick left post on a round stone, the thinner post right of the door, the stair that starts above the ground behind the left post, the upper door over the lower one, the footing of fitted stones, the steps with the low boarded hatch beside them, logs up to the ridge, and the low, wide roof with a board along each edge.
- [Granary with a balcony, Estonian National Museum, ERM EJ 50:63](https://www.muis.ee/museaalview/607893). Viktor Reier, 1903. CC BY-NC 4.0. Taken from it: The upper door's frame and three boards, the stair with flat treads beside the lower door, and the plain slats at the balcony's sides.
- [Inside the granary of the Paavel Mattise farm, Tsilli village, Estonian National Museum, ERM EJ 64:79](https://www.muis.ee/museaalview/607577). Hugo Blaubrück, 1935. CC BY-NC 4.0. Taken from it: The room: bins in two steps along the end wall, their post with a rounded head, the large open tub on three of its staves, the two small tubs with lids, the long trough with a board lid and a small box on it, the tall tub with a dipper on its lid, the shelf high on the wall, the ceiling beam and the pole in loops of twisted withy.
- [Seto farm architecture, a booklet, pages 36 to 40](https://vanaajamaja.ee/wp-content/uploads/2024/02/Setomaa_arhitektuur_veebiks.pdf). Ahto Raudoja, 2014. Licence: none stated. Taken from it: The heights of the two-step bins, bins of broad hewn planks, a bin for each kind of grain, that clothes chests stood in granaries, the framed chest on legs of the photograph on page 36, small holes cut in the gables between two logs, a door that opens inward, the balcony's beams, two wall logs and a ceiling beam, and what covered granaries: straw, and from the 1920s and 1930s shingle too.
- [Sections and views of the granary of the Suurpuu farm, Molnika village, Estonian National Museum, ERM EJ 64:15](https://www.muis.ee/museaalview/604335). Hugo Blaubrück, 1935. CC BY-NC 4.0. Taken from it: The vent one log high in its gable.
- [Steelyard, Setomaa Museums, Saatse Museum, STM SSM 26 E](https://www.muis.ee/museaalview/2820388). Maker and year not stated. Public domain. Taken from it: The wooden rod, 71 cm long, with its ringed head at one end and an iron hook at the other.

**Changed**

- The whole building is 15 percent larger than measured, so that a child can walk between the goods: 5 m by 5 m between the walls' middles, not 4.36 m by 4.34 m.
- The roof slopes at 34 degrees. The section of 1924 gives 32 degrees, and the front view about 28. The ridge is 6.2 m high. The measured one, made 15 percent larger, would be 6 m.
- The lower doorway is 0.94 m wide. The plan gives 0.86 m.
- The door and the post beside it stand between their places in the plan and in the front view, which differ by about 0.8 m.
- The stair is shut: boards lie over its opening in the balcony's floor, and a panel covers its lowest treads.
- The space under the floor is closed and has no cellar. The section shows one about 1.2 m high, with steps down into it.
- The light from the small hatch is stronger than so small an opening would give.

**Copied from other buildings here**

- The lanterns, the sacks and the grain are drawn much as in the low granary with a loft, and so is the way the logs are shaded.
- The footing is laid as the fieldstone shed's walls are.

**Guessed**

- The covering, which neither drawing names. The front view shows a thin roof with a smooth board along each edge and what look like broad boards under it, and no straw. So it was most likely a wooden roof, and shingle comes first here. So low a slope is unusual for thatch: the granary of the Suurpuu farm in the same parish, drawn in 1935, slopes at about 45 degrees.
- The back gable and both long sides, which no drawing shows. They are plain log walls, as the plan has them.
- The hatch with a sliding board in the back wall. The booklet says only that granaries had no windows but small holes in their gables.
- The rail's boards are read from a drawing 33 cm wide: a flat board with two pairs of points and a narrower part between them. An expert should check this shape. It is the one sawn detail here.
- The log that carries the foot of the stair. The front view only shows that the stair starts above the ground.
- That the boards beside the steps are the hatch of the cellar.
- A second ceiling beam and the two bin posts that carry both beams.
- Where the chest, the tubs, the trough, the sacks and the clothes stand and hang. The clothes are plain, and no source shows them in a Seto granary: the booklet only says that they were kept there.
- The two lanterns with a candle, which burn by day too.
- The colours of the grain and the clothes.

**Not for a level set around 1900 or 1875:** A shingle roof on a granary, which came in the 1920s and 1930s. For 1900 or 1875 give it plank, or thatch, though the slope is low for thatch. A granary with such a balcony was drawn in 1903, so the rest suits 1900.

### Fieldstone smithy with a sauna, from Võrumaa

`smithy_fieldstone`. The smithy and sauna of the Soka farm in Nogo village, Rõuge parish, Võrumaa, not from Setomaa. A stone in its wall is dated 1889. It was photographed and measured for a book of 2012, when a kitchen range stood where the forge had been. The forge and the smith's things follow smithies from other parts of Estonia. Roofs that suit it: shingle, plank, the first by default. See [Roof coverings](#roof-coverings) for what they follow.

**Shape references**

- [The Soka sauna and smithy from outside, Mi uma savvusann, PDF p. 45](https://savvusann.ee/wp-content/uploads/2022/05/Savvusann_raamat.pdf#page=45). Epp Margna (compiler); photos by Toomas Kalve and others, 2012. Licence: none stated, © the authors and Võro Selts VKKF. Taken from it: the low walls under a high roof, the roof's round front end with its fan of laths and the lump at its top, the plain hip behind, fieldstones in wide pale mortar with dark chips, the boulders at their foot, the doorway's thick posts, the boards with an old sash and panel for a window, the hewn grey logs, and the slit in them. The text says that the sauna's stove used to be of stone.
- [The Soka sauna and smithy inside, with a plan, Mi uma savvusann, PDF p. 46](https://savvusann.ee/wp-content/uploads/2022/05/Savvusann_raamat.pdf#page=46). Epp Margna (compiler); photos by Toomas Kalve and others, 2012. Licence: none stated, © the authors and Võro Selts VKKF. Taken from it: the plan: three rooms, where stone, boards and logs begin and end, the doorways, the windows, the firewood along the wall, the stove, platform, step, benches and table; the sauna's height and its ceiling of thin poles; the wide pale boards between the smithy and the steam room; the smithy open to the roof; the table's crossed legs, the two benches one behind the other, and the board floor.
- [Smithy of Kalmi Lunte farm, ERM EJ 188:100, Karula parish](https://www.muis.ee/museaalview/657516). Eve Oruvee, 1959, Estonian National Museum. CC BY-NC 4.0. Taken from it: the forge as a brick booth open on one side, the thick beam across its mouth that runs past it at both ends, the tongs and the bar with holes that hang there, a square hole in each cheek, and the anvil with two points.
- [Forge of Meo manor's smithy, ERM EJ 192:28](https://www.muis.ee/museaalview/641764). Aino Pori, 1959, Estonian National Museum. CC BY-NC 4.0. Taken from it: the smooth hood that draws in towards the top, and the proportions of the mouth.
- [Inside the smithy of Pantaloni farm, ERM EJ 188:38, Karula parish](https://www.muis.ee/museaalview/655718). Linda Kohk, 1959, Estonian National Museum. CC BY-NC 4.0. Taken from it: a forge that stands away from the corner, under a wide hood.
- [Plan of the Võidu farm's smithy, ERM EJ 194:55, Veelikse](https://www.muis.ee/museaalview/643021). A. Lüüs and E. Vaino, 1959, Estonian National Museum. CC BY-NC 4.0. Taken from it: the double door that opens inward, the stones let into the earth floor inside it, the workbench under a window, and the coal behind boards.
- [Rocca al Mare 2023 124838968](https://commons.wikimedia.org/wiki/File:Rocca_al_Mare_2023_124838968.jpg). Michał Derela, 2023, Wikimedia Commons. CC BY-SA 4.0. Taken from it: the inside of a stone smithy: a hearth of stones, the bellows on two bars with a pole over them, the chest and the slabs under them, a tall hewn stump with a chain round it, a coil of wire, leather on the wall, and a low bench with a box of tongs.

**Changed**

- The smithy is 5.2 m wide inside, not 4.8 m. Its length of 4.65 m is kept.
- The sauna is 3.3 m deep inside, not 2.8 m. The steam room is 2.7 m wide, not 2.25 m, and the front room 2.4 m, not 2.5 m.
- The door has two leaves and is 1.45 m wide. The plan has one leaf and about 1 m.
- The sauna's doors are 1 m and 0.95 m wide and 1.6 m high, so that Elli and what she carries fit through.
- The platform is 0.96 m over the floor, not 1.06 m, and its bench is lower and shorter.
- The roof has shingle or plank. In the photo it has roofing felt under laths. The laths over the fan are kept on the plank roof.
- The kitchen range, the iron barrel that is the sauna's stove today, and all plastic things are left out.
- The windows have bars and no glass.

**Copied from other buildings here**

- The hammers, tongs, horseshoes, crates and lumps of coal, and the way bricks are laid, from the log smithy.
- The whisks, towels, dippers, tubs, lanterns and the stove's loose stones, from the sauna entered through its gable.

**Guessed**

- The left side, the back and the roof's far side: no photo shows them. The openings follow the plan.
- How round the front corners are. The plan draws the stone walls' corners square, and in the photo the stones seem to run on round them.
- The wall's and the roof's heights, judged from the photo.
- The forge, which is gone. It stands where the range stands, with its mouth to the right. Its smoke goes up a low chimney behind the ridge, where the photo wouldn't show it.
- The sauna's stove of fieldstones, its size and its mouth. The range's corner and the barrel's place are its place.
- The double skin of boards towards the steam room, and the plate and boards that close the eaves.
- The grindstone, the apron, the sickles, the chain, the hoops and the tub of water, and where the smith's things lie.
- The things in the sauna, the lanterns, the earth and moss on its ceiling, and the stones before the door.

**Not for a level set around 1900 or 1875:** The lanterns with a glass and the sash with panes suit 1900 and later. For 1875 the building itself is too new: its stone says 1889. For 1900 take plank rather than shingle.

### Low log animal shed

`shed_log`. The old shed of Koplioru farm in Härmä village, Setomaa, photographed in 2008. Its year isn't known. Sheds of this older kind, without a stone base, are rare now. The rooms follow a shed, stable and barn in one row at Leevaku, in Räpina parish next to Setomaa, measured in 1958. What stands inside follows sheds of other counties, since no source from Setomaa shows it. Roofs that suit it: thatch, shingle, plank, the first by default. See [Roof coverings](#roof-coverings) for what they follow.

**Shape references**

- [Setomaa arhitektuur, p. 49: shed of Koplioru farm, Härmä](https://vanaajamaja.ee/wp-content/uploads/2024/02/Setomaa_arhitektuur_veebiks.pdf#page=49). Ahto Raudoja, 2008. Licence: none stated. Taken from it: the outside: thin, uneven logs almost on the ground, their long ends at the corner, the low plank door in its crooked frame, the hewn posts upright beside it, a small square hole beside the door and one in the gable, the log gable under a deep overhang with its laths showing, the roof's height over the wall, the loose laths on the roof, the split wood stacked under the gable, the poles leaning there, and the block and billets by the wall.
- [Setomaa arhitektuur, pp. 46–49: animal sheds](https://vanaajamaja.ee/wp-content/uploads/2024/02/Setomaa_arhitektuur_veebiks.pdf#page=46). Ahto Raudoja, 2014. Licence: none stated. Taken from it: from the text: crossed corners, thin and poor logs of several kinds of wood, a door in the long side, wide low windows that were sometimes only a piece sawn out of a log, one shed for all the animals, and the pig in a small lean-to against another building.
- [Plan of a shed, stable and barn, ERM EJ 181:4, Leevaku, Räpina parish](https://www.muis.ee/museaalview/657220). Linda Kohk, 1958, Estonian National Museum. CC BY-NC 4.0. Taken from it: the shed at one end with its door off the middle of the long side, a pen in its far corner with a window over it, a corner by the door closed off aslant, the stable with a double door in the middle of the long side, two windows in the back and a small opening beside the door, a narrow door in the wall between rooms, and beams across.
- [Long log shed, ERM Fk 1214:368, Tsiistre, Vastseliina parish](https://www.muis.ee/museaalview/713419). Uudu Rips, 1952, Estonian National Museum. CC BY 4.0. Taken from it: the double door of rough boards between posts, the posts that hold the logs in line, the ends of a cross wall in the front, the few stones under the logs, and the ladder, the hewn trough and the poles that lean along the front.
- [Inside a log shed, ERM Fk 1164:12, Rapla county](https://www.muis.ee/museaalview/689320). Uudu Rips, 1950, Estonian National Museum. CC BY 4.0. Taken from it: cows side by side with their heads to the window wall, the squared log that ends their bedding, the wet strip and the trodden way behind it, the browner logs inside, and light from one side.
- [Two plans, ERM EJ 188:122, Karula parish](https://www.muis.ee/museaalview/657808). Eve Oruvee and Maie Vill, 1959, Estonian National Museum. CC BY-NC 4.0. Taken from it: two cows only, each with a manger of its own, posts under the beams at the ends of the stalls, and hens and sheep in the same shed.
- [Plan and section of a shed, ERM EJ 205:9, Kodavere parish](https://www.muis.ee/museaalview/684892). Mai Susi, 1960, Estonian National Museum. CC BY-NC 4.0. Taken from it: mangers in a row along the back wall, and how low the room is under its beams.
- [Sheep pen in the Estonian Open Air Museum (Eesti Vabaõhumuuseum 6)](https://commons.wikimedia.org/wiki/File:Eesti_Vaba%C3%B5humuuseum_6.jpg). SofiRussia, 2012, Wikimedia Commons. CC BY-SA 4.0. Taken from it: the pen's height, and its round posts that stand higher than its poles.
- [Cow stall in the Estonian Open Air Museum (Rocca al Mare panoramio 28)](https://commons.wikimedia.org/wiki/File:Rocca_al_Mare,_Tallinn,_Estonia_-_panoramio_(28).jpg). bynyalcin, 2014, Wikimedia Commons. CC BY 3.0. Taken from it: the loose thin poles over a round beam, and a hole in the wall one log high.
- [Shaft bow, Estonian Museum of Rural Life, EPM TR 373:1 E 119:1](https://www.muis.ee/museaalview/1224748). Maker and year not stated. Licence: none stated. Taken from it: the plain bow with a ring at its top.
- [Collar wood, ERM 8180:1, Rõuge parish](https://www.muis.ee/museaalview/560382). Maker not stated, collected in 1912–1913, Estonian National Museum. Public domain. Taken from it: the bowed wood on each side of the collar. Its ornament is left out.
- [Bridle with a bit, Estonian Museum of Rural Life, EPM TR 389:14 E 120:14](https://www.muis.ee/museaalview/1214412). Maker and year not stated. Licence: none stated. Taken from it: the straps, the two rings and the jointed bit.
- [Horse and wooden cart, ERM Fk 451:31, Änge, Pärnumaa](https://www.muis.ee/museaalview/648370). Ilmari Manninen, 1925, Estonian National Museum. CC BY 4.0. Taken from it: the cart's wheel with thin spokes and a narrow iron tyre, and how collar and bow belong together.

**Changed**

- The doors open inward. A shed's door opens outward in the sources, for taking out the dung.
- The rooms are smaller than on the plan: the cows' room is 5.2 by 4.7 m where the plan has about 4.6 by 6.1 m, and the stable 4 by 4.7 m where it has about 7.9 by 6 m. The two barns of the plan are left out, and the shed and the stable stand side by side.
- The door is 1.3 m wide and 1.56 m high, and hangs straight. In the photo it looks about 1.1 by 1.4 m, has its battens outside, and hangs askew.
- The roof has thatch, shingle or plank. In 2008 it had roofing felt under laths, which was left out.
- The roof is whole. In the photo its corner by the gable has come open.
- The walls have sunk 17 cm at most, and the ridge sways by 20 cm. The photo shows a straighter ridge.
- The lowest logs of the front and of the right end stay in sight while Elli is inside.

**Copied from other buildings here**

- The lantern, from the fieldstone animal shed.
- The wooden fork, from the small log hay shed.

**Guessed**

- The size, 9.6 by 4.9 m between the walls' middles: the photo shows one end and part of the front, and no source measures the building.
- The right half of the front, the back and the right end. The photo doesn't show them.
- The lean-to for the pig, its size and its hatch. The booklet only says that there were such.
- The horses' stalls, their trough and rack, and where the harness hangs.
- The troughs hewn from logs inside: the plans only mark where mangers stood. The trough at Tsiistre leans outside.
- The pen's poles laid flat, with loose ones for a gate, and the rack in it.
- That the closed corner by the door was for hens. The plan doesn't say what it was for.
- The hay on poles over the horses.
- The fork, shovel, besom, pail and stool. They follow no picture.
- The lanterns.

**Not for a level set around 1900 or 1875:** The lanterns with a glass suit 1900 and later. For 1900 and 1875 take thatch or plank. All else suits them.

<!-- /walk-in buildings -->

## Textile patterns

A belt pattern and a shirt sleeve's pattern in [`patterns/`](patterns/), cropped by Claude on 9 December 2026 from the photographs below and used as they are, not redrawn, as Jaan decided on 1 December 2026. The photographs were downloaded once to crop them, and are not committed. [`src/world/HeritagePatterns.tsx`](../../src/world/HeritagePatterns.tsx) shows them on a swatch in the asset gallery, and, with `?heritage`, on a textile rail between the farmhouse and the granary: the belt hanging over the pole and a length of the sleeve band along it. No model generated or altered either image.

**Status: pending Kaisa Langer's review.** No figure wears them yet. Once she has checked them they may go on neutral figures and Elli, never on villains.

### Belt pattern

`patterns/belt.jpg`, 1024 × 285 px · No known copyright restrictions, as its source (MuIS)

- kirivöö (a patterned belt), ERM A 751:109, woven by Maria Hammas (1911–1986) in Saatse parish, Setomaa, before 1935; given to the museum by Olga Vilu and collected in 1987. Linen and wool, 3.0 cm wide and 240 cm long. Eesti Rahva Muuseum, photograph by the museum. [Source](https://www.muis.ee/museaalview/529475) · MuIS marks the object and its images as public domain, with no known copyright restrictions, and asks users of an image to credit the object, its number, the museum and the link.
- Changes: from the museum's 1900 × 1268 px JPEG, the lower length of the belt, levelled by turning the photograph 0.17° clockwise, cropped to two repeats of its pattern between its edges (1434 × 399 px from (226, 662)), and scaled to 1024 px wide. One tile covers 11.7 by 3.2 cm of the belt, as measured on the photograph's scale.
- The museum names the weaver, who died in 1986, so the public-domain marking rests on the museum's judgement of a folk pattern. Jaan decided on 15 December 2026 to rely on it.

### Shirt sleeve pattern

`patterns/shirt-sleeve.jpg`, 177 × 542 px · CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), as its source

- Seto female festive shirt, handwoven and handsewn linen, 19th century, collected by A. O. Heikel in 1902. National Museum of Finland. [Source](https://commons.wikimedia.org/wiki/File:Seto_female_festive_shirt.jpg) · CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). [Museum record](https://finna.fi/Record/museovirasto.AD7143A841CB1017E85BF3248FCBFD83).
- Changes: from the 3501 × 2466 px photograph, the woven red band on the right sleeve: the region from (1850, 400) to (2650, 1200), turned 31.5° clockwise to level the band, cropped to one repeat of its motifs, an eight-pointed star and a pair of hearts, over the band's full height (177 × 542 px from (396, 254) of the turned region). Not scaled. The sleeve curves away from the camera, so the band is slightly foreshortened and soft. The photograph has no scale: a tile is taken to cover 3.9 by 12 cm, an estimate.
