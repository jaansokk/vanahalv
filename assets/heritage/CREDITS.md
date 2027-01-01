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

**Snow on any of them: shape references**

- [File:Piiri kõrts talvel.JPG, an old inn at Vastseliina](https://commons.wikimedia.org/wiki/File:Piiri_k%C3%B5rts_talvel.JPG). Ivo Kruusamägi, 2008, Wikimedia Commons. CC BY-SA 3.0. Taken from it: how thin snow goes first along the ridge and high up, and holds in ragged patches lower down.
- [File:Võõpsu alevik 1921.jpg](https://commons.wikimedia.org/wiki/File:V%C3%B5%C3%B5psu_alevik_1921.jpg). Maker not stated, 1921, Wikimedia Commons. Public domain. Taken from it: roofs evenly white to their edges over dark walls.

**Snow on any of them: guessed**

- How it lies on thatch, how deep it is and its edge at the eaves: no photo of a thatched roof under snow was found.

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

### Tall log smithy with a hatch

`smithy_log_tall`. It is the log smithy above, made longer and higher for play. Its outside follows the smithy of the Sepa farm, from Kasaritsa on the edge of Võru town in Võrumaa, not from Setomaa, and its forge, bellows and anvil the smithy of Mäenurme farm in Tõganitsa village, Setomaa. Roofs that suit it: shingle, plank, the first by default. See [Roof coverings](#roof-coverings) for what they follow.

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

- The room is 8.7 by 3.9 m, 2.8 m longer than the original's, so that a half circle of 3.5 m round the middle of one long wall is bare floor.
- Walls, ceiling, beams and roof are 0.3 m higher, by one more course of logs. The door is as high as before.
- Four beams cross the room instead of two.
- In the middle of the long wall without a window is a low hatch, 1.3 by 0.8 m, between two uprights.
- The window and the workbench stand at the right wall by the door. In the original they are on the left.
- The bellows are a quarter narrower, and the trough a little.
- The anvil stands by the right wall with its horn towards the forge, further from the fire than a smith would have it.
- What the original says of its roof, its door leaves, its window and the hollow under its hearth holds here too.

**Copied from other buildings here**

- Nearly everything, from the log smithy.
- The lantern's shape, from the fieldstone animal shed.

**Guessed**

- The hatch. No smithy that was looked at has one.
- The chopping block by the hearth.
- The window wall and the back wall of the old building: the photos show the front and the right side, and the others only behind bushes or not at all. The window's place is the replacement's.
- The small gable at the roof's far end, which is made like the one in front.
- The chimney's exact place. The flue bends forward by about 1 m over the ceiling to meet it, which is never seen.
- The hammers, horseshoes, trough and crates, and where they lie. The trough hewn from a log follows no picture.
- The lantern.

**Not for a level set around 1900 or 1875:** The iron lid on the chimney and the lantern with a glass suit 1900 and later. The window of six panes, the straight hard-burnt bricks of the hood and chimney, and shingles suit neither 1875 nor most farms of 1900. For those years take plank. Leather bellows, forge, anvil and log walls suit all of them.

### House of white bread

`bread_house`. A loaf of white bread, large enough to live in, and no building. Its loaf is the made house of white bread's, and all its roof is crust, whatever covering a level picks. Roofs that suit it: plank, the first by default. See [Roof coverings](#roof-coverings) for what they follow.

**Shape references**

- [Tin Loaf - one slash in the crust (2013), Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Tin_Loaf_-_one_slash_in_the_crust.jpg). Mike Finn. CC BY 2.0. Taken from it: White crumb inside a thin brown crust, darkest on top, and how a cut across the top opens with a lifted lip
- [Pains Divers (Campagne)-3-cliche Jean Weber (2017), Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Pains_Divers_(Campagne)-3-cliche_Jean_Weber.jpg). inra.dist (Jean Weber). CC BY 2.0. Taken from it: Cuts pointed as leaves, side by side at a slant, through a floured crust
- [White bread 800.jpg (2004), Wikimedia Commons](https://commons.wikimedia.org/wiki/File:White_bread_800.jpg). sannse. CC BY-SA 3.0. Taken from it: The outline of a white loaf baked without a tin, and its crumbs

**Changed**

- The crumb in the cuts is paler than in the photographs, where it has browned.
- The wall between its two rooms is a slice right through the loaf.

**Guessed**

- That a loaf is a house at all: its size, its rooms, its doors, window and chimney.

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

<!-- made assets: written from src/lib/made by src/lib/made/credits.ts, don't edit by hand -->

## Built for levels

Things, places and people built in code by Claude in December 2026, at Jaan's request, in [`src/lib/made/`](../../src/lib/made/README.md). They show in developer mode's asset gallery under *Built for levels*.

**Licence.** Code under the project's Apache-2.0 licence. The references listed under each keep their own licences, given as their pages state them. The assets take shapes, proportions and colours from them and copy no image, so Jaan decided on 23 December 2026 that a reference may have any licence, or state none.

**How the people go.** Everybody stands, walks, runs and leaps by the clips Elli has, from Quaternius's Universal Animation Library, CC0 1.0, on the skeleton of the same maker's Universal Base Characters, CC0 1.0: [their sources](../elli/CREDITS.md). Each is posed again in code for a build and a manner of their own, which are guessed where a person's entry says how they walk is. All other movements are written in code.

### Village boy

`boy`. Pending Kaisa Langer's review.

- 13-year-old shepherd Vasila Vassil plays the alder horn SUK 127 137, Armas Otto Väisänen, 1912. National Museum of Finland, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:13-year-old_shepherd_Vasila_Vassil_plays_the_alder_horn_SUK_127_137.jpg) · Licence: CC BY 4.0. Taken from it: The felt hat with its brim pressed down in front, the dark jacket hanging wide and far down over the seat, its sleeves to the knuckles, the pale coarse trousers, and the cloths wound round shins and feet.
- SUK127 149, Armas Otto Väisänen, 1912 to 1914. National Museum of Finland, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:SUK127_149.jpg) · Licence: CC BY-SA 4.0. Taken from it: The size of a child's head against his shoulders, and his thin neck.
- Changed: He is some four years younger than the shepherd. The jacket has no lapels, buttons or pockets, and he has no horn.
- Guessed: His build, the colours, the bast shoes' shape, how he walks and all he does, and the berries and the gold in his hat.

### Devil

`devil`. Pending Kaisa Langer's review.

- Alte Kopfweide am Nordrand der Oderhänge Mallnow, F. Peter Müller, 1996. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Alte_Kopfweide_am_Nordrand_der_Oderh%C3%A4nge_Mallnow.jpg) · Licence: CC BY 4.0. Taken from it: The bark in long ridges that twist round the trunk, and the trunk widening to a head of healed cuts.
- Alte Kopfweide im Maisbachtal, Michael Linnenbach, 2015. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Alte_Kopfweide_im_Maisbachtal.jpg) · Licence: CC BY-SA 4.0. Taken from it: The trunk split open from below, so that it stands as if on legs.
- Pollard Willow, Vincent van Gogh, 1882. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Pollard_Willow.jpg) · Licence: public domain. Taken from it: The stubs of cut branches round the top, and a few withered shoots.
- Changed: The tree walks: the split trunk stands on two legs, two of its boughs are arms, and its cut shoots have grown out again as a head on a stalk. It is charred, and as slim as a tall man.
- Guessed: All that is not a tree: no telling says what he looks like beyond the number of his heads. His size, how he stands and walks, and all he does.

### Devil with three heads

`devil-three`. Pending Kaisa Langer's review.

- Alte Kopfweide am Nordrand der Oderhänge Mallnow, F. Peter Müller, 1996. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Alte_Kopfweide_am_Nordrand_der_Oderh%C3%A4nge_Mallnow.jpg) · Licence: CC BY 4.0. Taken from it: The bark in long ridges that twist round the trunk, and the trunk widening to a head of healed cuts.
- Alte Kopfweide im Maisbachtal, Michael Linnenbach, 2015. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Alte_Kopfweide_im_Maisbachtal.jpg) · Licence: CC BY-SA 4.0. Taken from it: The trunk split open from below, so that it stands as if on legs.
- Pollard Willow, Vincent van Gogh, 1882. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Pollard_Willow.jpg) · Licence: public domain. Taken from it: The stubs of cut branches round the top, and a few withered shoots.
- Changed: The tree walks: the split trunk stands on two legs, two of its boughs are arms, and its cut shoots have grown out again as a head on a stalk. It is charred, and as slim as a tall man. Three stalks instead of one.
- Guessed: All that is not a tree: no telling says what he looks like beyond the number of his heads. His size, how he stands and walks, and all he does. How the heads stand, too.

### Devil with six heads

`devil-six`. Pending Kaisa Langer's review.

- Alte Kopfweide am Nordrand der Oderhänge Mallnow, F. Peter Müller, 1996. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Alte_Kopfweide_am_Nordrand_der_Oderh%C3%A4nge_Mallnow.jpg) · Licence: CC BY 4.0. Taken from it: The bark in long ridges that twist round the trunk, and the trunk widening to a head of healed cuts.
- Alte Kopfweide im Maisbachtal, Michael Linnenbach, 2015. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Alte_Kopfweide_im_Maisbachtal.jpg) · Licence: CC BY-SA 4.0. Taken from it: The trunk split open from below, so that it stands as if on legs.
- Pollard Willow, Vincent van Gogh, 1882. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Pollard_Willow.jpg) · Licence: public domain. Taken from it: The stubs of cut branches round the top, and a few withered shoots.
- Changed: The tree walks: the split trunk stands on two legs, two of its boughs are arms, and its cut shoots have grown out again as a head on a stalk. It is charred, and as slim as a tall man. Six stalks instead of one.
- Guessed: All that is not a tree: no telling says what he looks like beyond the number of his heads. His size, how he stands and walks, and all he does. How the heads stand, too.

### Devil with twelve heads

`devil-twelve`. Pending Kaisa Langer's review.

- Alte Kopfweide am Nordrand der Oderhänge Mallnow, F. Peter Müller, 1996. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Alte_Kopfweide_am_Nordrand_der_Oderh%C3%A4nge_Mallnow.jpg) · Licence: CC BY 4.0. Taken from it: The bark in long ridges that twist round the trunk, and the trunk widening to a head of healed cuts.
- Alte Kopfweide im Maisbachtal, Michael Linnenbach, 2015. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Alte_Kopfweide_im_Maisbachtal.jpg) · Licence: CC BY-SA 4.0. Taken from it: The trunk split open from below, so that it stands as if on legs.
- Pollard Willow, Vincent van Gogh, 1882. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Pollard_Willow.jpg) · Licence: public domain. Taken from it: The stubs of cut branches round the top, and a few withered shoots.
- Changed: The tree walks: the split trunk stands on two legs, two of its boughs are arms, and its cut shoots have grown out again as a head on a stalk. It is charred, and as slim as a tall man. Twelve stalks instead of one.
- Guessed: All that is not a tree: no telling says what he looks like beyond the number of his heads. His size, how he stands and walks, and all he does. How the heads stand, too.

### Shrunken devil

`devil-small`. Pending Kaisa Langer's review.

- Alte Kopfweide am Nordrand der Oderhänge Mallnow, F. Peter Müller, 1996. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Alte_Kopfweide_am_Nordrand_der_Oderh%C3%A4nge_Mallnow.jpg) · Licence: CC BY 4.0. Taken from it: The bark in long ridges that twist round the trunk, and the trunk widening to a head of healed cuts.
- Alte Kopfweide im Maisbachtal, Michael Linnenbach, 2015. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Alte_Kopfweide_im_Maisbachtal.jpg) · Licence: CC BY-SA 4.0. Taken from it: The trunk split open from below, so that it stands as if on legs.
- Pollard Willow, Vincent van Gogh, 1882. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Pollard_Willow.jpg) · Licence: public domain. Taken from it: The stubs of cut branches round the top, and a few withered shoots.
- Changed: The tree walks: the split trunk stands on two legs, two of its boughs are arms, and its cut shoots have grown out again as a head on a stalk. It is charred, and as slim as a tall man.
- Guessed: All but the tree: he is the one-headed devil, made as small as a cat.

### Gentleman

`gentleman`. Pending Kaisa Langer's review.

- Mõisnik ja väljavaht (EKM j 153:967/21 G 558), Kristjan Raud, 1885. Eesti Kunstimuuseum. [Source](https://www.muis.ee/museaalview/1495772) · Licence: none stated. Taken from it: The lord's outline beside a farmer's: broader, upright, his long coat open over his belly, and a hat with a brim.
- Changed: The tall hat is a low round one, and the coat ends at the knee and is cut closer.
- Guessed: The round hat, the narrow trousers, the waistcoat and the cane, from what such men commonly wore about 1900. His build, the colours, his moustache, how he walks and all he does.

### Village girl

`girl`. Pending Kaisa Langer's review.

- Setu naised ja tüdrukud Võmmorski külas Setomaa vallas (ERM Fk 213:170), Johannes Pääsuke, 1913. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/609556) · Licence: CC BY 4.0. Taken from it: The girls' white headscarves tied under the chin like the women's, their dresses to the middle of the shin over pale sleeves, and their bare feet.
- TLM Fn 10612:319, Carl Sarap, 1936. Tallinna Linnamuuseum. [Source](https://www.muis.ee/museaalview/4367271) · Licence: CC BY 4.0. Taken from it: How wide a girl's dress stands at the hem against her narrow shoulders.
- Changed: No apron, borders, woven bands or beads. The dress is one plain colour.
- Guessed: Her build, the colours, how she walks and all she does.

### King

`king`. Pending Kaisa Langer's review.

- Tale of tsar Saltan - Kucherenko's workshop (1910s) 02, Kucherenko's workshop, 1910s. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Tale_of_tsar_Saltan_-_Kucherenko%27s_workshop_%281910s%29_02.jpg) · Licence: public domain. Taken from it: The cloak to the ground with a broad fur collar and fur down its edges, the round fur-edged hat, and the long staff.
- Petseri laat, kaks meest (TLM Fn 10612:308), Carl Sarap, 1936. Tallinna Linnamuuseum. [Source](https://www.muis.ee/museaalview/4367260) · Licence: CC BY 4.0. Taken from it: The loose belted shirt and the high boots under the cloak.
- Changed: The cloak is plain, without its pattern, and has sleeves. The hat is lower and wider, its fur thicker than life, and the staff is a plain peeled pole as tall as he is.
- Guessed: Everything about how these tales' listeners pictured a king: no source says. His build, the colours, how he walks and all he does.

### Old man

`man-old`. Pending Kaisa Langer's review.

- Petseri laat, setu mees (TLM Fn 10612:310), Carl Sarap, 1936. Tallinna Linnamuuseum. [Source](https://www.muis.ee/museaalview/4367262) · Licence: CC BY 4.0. Taken from it: The long worn coat hanging open to the knee, the cloths wound round his shins, his bent knee in mid-step and his beard.
- Petseri laat, kaks setu meest vestlemas (TLM Fn 10612:289), Carl Sarap, 1937. Tallinna Linnamuuseum. [Source](https://www.muis.ee/museaalview/4367241) · Licence: CC BY 4.0. Taken from it: The long pale beard lying on the chest, and the plain knotty stick with a hand near its top.
- Hesdosi is manufacturing the kannel SUK127 69, Armas Otto Väisänen, 1912. National Museum of Finland, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Hesdosi_is_manufacturing_the_kannel_SUK127_69.jpg) · Licence: CC BY 4.0. Taken from it: The old felt hat with a round crown and a narrow brim, and the loose linen shirt.
- Johannes Pääsuke 214 209, Johannes Pääsuke, undated. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Johannes_P%C3%A4%C3%A4suke_214_209.jpg) · Licence: public domain. Taken from it: How an old man sits with his feet apart and his hands on a stick before him.
- Changed: He is more bent than the men in the photographs. The coat has no collar, buttons or pockets.
- Guessed: How far he is bent, his build, the colours, the bast shoes' shape, how he uses his stick and all he does.

### Man

`man-plain`. Pending Kaisa Langer's review.

- Petseri laat, kaks meest (TLM Fn 10612:308), Carl Sarap, 1936. Tallinna Linnamuuseum. [Source](https://www.muis.ee/museaalview/4367260) · Licence: CC BY 4.0. Taken from it: The loose shirt worn outside with a dark belt, its length, the wide dark trousers bagging over high black boots, and the hat's size and the way it sits.
- Hesdosi is manufacturing the kannel SUK127 69, Armas Otto Väisänen, 1912. National Museum of Finland, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Hesdosi_is_manufacturing_the_kannel_SUK127_69.jpg) · Licence: CC BY 4.0. Taken from it: How loose the shirt's body and sleeves are, and the felt hat's low crown.
- Matte plays the kantele SUK127 145, Armas Otto Väisänen, 1912 or 1914. National Museum of Finland, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Matte_plays_the_kantele_SUK127_145.jpg) · Licence: CC BY 4.0. Taken from it: The crease along the hat's crown and its narrow brim.
- Changed: No embroidery on the shirt, a plain leather belt, and no moustache. The hair is cut short.
- Guessed: His build, the colours, how the boots are cut at the back, how he walks and all he does.

### Man without his hat

`man-bareheaded`. Pending Kaisa Langer's review.

- Petseri laat, kaks meest (TLM Fn 10612:308), Carl Sarap, 1936. Tallinna Linnamuuseum. [Source](https://www.muis.ee/museaalview/4367260) · Licence: CC BY 4.0. Taken from it: The loose shirt worn outside with a dark belt, its length, the wide dark trousers bagging over high black boots, and the hat's size and the way it sits.
- Hesdosi is manufacturing the kannel SUK127 69, Armas Otto Väisänen, 1912. National Museum of Finland, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Hesdosi_is_manufacturing_the_kannel_SUK127_69.jpg) · Licence: CC BY 4.0. Taken from it: How loose the shirt's body and sleeves are, and the felt hat's low crown.
- Matte plays the kantele SUK127 145, Armas Otto Väisänen, 1912 or 1914. National Museum of Finland, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Matte_plays_the_kantele_SUK127_145.jpg) · Licence: CC BY 4.0. Taken from it: The crease along the hat's crown and its narrow brim.
- Changed: No embroidery on the shirt, a plain leather belt, and no moustache. The hair is cut short.
- Guessed: His build, the colours, how the boots are cut at the back, how he walks and all he does.

### Poor man

`man-poor`. Pending Kaisa Langer's review.

- Hesdosi is manufacturing the kannel SUK127 69, Armas Otto Väisänen, 1912. National Museum of Finland, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Hesdosi_is_manufacturing_the_kannel_SUK127_69.jpg) · Licence: CC BY 4.0. Taken from it: The coarse shirt hanging loose outside the trousers without a belt, its wide sleeves, the cloths wound round the shins, and the soft shoes tied over them.
- Miihkali Perttunen, Ladvozero, 1894 (1), I. K. Inha, 1894. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Miihkali_Perttunen,_Ladvozero,_1894_(1).jpg) · Licence: public domain. Taken from it: How a thin beard that is never trimmed grows along the jaw.
- Changed: The shirt is of one plain tone and longer, to the middle of the thigh, and it is shut in front. He is younger, and has no hat.
- Guessed: Who he is, his build, the colours, the darn and where it is, how he walks and all he does. How his shirt folds when he carries coals in it: no source shows it.

### Rich man

`man-rich`. Pending Kaisa Langer's review.

- SUK127 115, Armas Otto Väisänen, 1912 to 1914. National Museum of Finland, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:SUK127_115.jpg) · Licence: CC BY-SA 4.0. Taken from it: The dark waistcoat over a white shirt, the shirt worn outside the trousers under it, and the dark trousers that bag over high black boots.
- Petseri laat, kaks meest (TLM Fn 10612:308), Carl Sarap, 1936. Tallinna Linnamuuseum. [Source](https://www.muis.ee/museaalview/4367260) · Licence: CC BY 4.0. Taken from it: The shirt's thick white cloth, how it hangs, and the boots' shafts.
- Changed: The waistcoat hangs open and has no buttons or chain. The shirt has no belt and no embroidery, and is longer. He has no hat, so that his likeness to his brother shows.
- Guessed: Who he is, his build, his beard, the colours, how he walks and all he does. How his shirt folds when he carries coals in it: no source shows it.

### Stout man

`man-stout`. Pending Kaisa Langer's review.

- SUK127 115, Armas Otto Väisänen, 1912 to 1914. National Museum of Finland, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:SUK127_115.jpg) · Licence: CC BY-SA 4.0. Taken from it: The peaked cap with its tall soft crown, the woollen jacket to below the seat, and the dark trousers in high boots.
- Petseri laat (RM Fn 1040:1521), Carl Sarap, 1937. Virumaa Muuseumid. [Source](https://www.muis.ee/museaalview/2196046) · Licence: CC BY 4.0. Taken from it: The jacket's heavy cloth hanging loose from the shoulders, and the trousers bagging over the boots.
- Changed: The jacket is closed and has no lapels, buttons or pockets.
- Guessed: His build, the colours, his beard, how he walks and all he does.

### Young man

`man-young`. Pending Kaisa Langer's review.

- Oleninite perekond Mõlnikovo küla Volkovo talu (ERM Fk 733:14), Eerik Laid, 1935. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/677980) · Licence: CC BY 4.0. Taken from it: The young men's bare heads, short hair and plain buttoned-up shirts.
- Matte plays the kantele SUK127 145, Armas Otto Väisänen, 1912 or 1914. National Museum of Finland, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Matte_plays_the_kantele_SUK127_145.jpg) · Licence: CC BY 4.0. Taken from it: The trousers ending at the shin, and the cloths round the shins, bound crosswise with cord.
- Hesdosi is manufacturing the kannel SUK127 69, Armas Otto Väisänen, 1912. National Museum of Finland, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Hesdosi_is_manufacturing_the_kannel_SUK127_69.jpg) · Licence: CC BY 4.0. Taken from it: How thick the foot cloths are wound, and how high.
- Changed: The cord is wound evenly, and the trousers are grey. The shirt has no buttons.
- Guessed: His build, the colours, the shape of the bast shoes, how he walks and all he does.

### Village priest

`priest`. Pending Kaisa Langer's review.

- Preester Karl Ustav, visiitportree (ERM Fk 493:56), Aleksandr Kononov, about 1900 to about 1907. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/653876) · Licence: CC BY-NC 4.0. Taken from it: The plain dark cassock to the ground with wide sleeves, and the long hair. How the beard slants up over the cheek with a soft edge and joins the hair, and how the moustache goes on past the corners of the mouth.
- Õigeusu vaimulik Jakov Boikov, kabinetportree (ERM Fk 493:82), Aleksander Grünbladt, about 1890 to about 1900. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/654269) · Licence: CC BY-NC 4.0. Taken from it: The outline of the beard from the front: widest under the jaw, wider than the face, and narrowing to a wavy end on the chest.
- Nikolai Bezhanitsky, maker unknown, about 1900. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Nikolai_Bezhanitsky.jpg) · Licence: public domain. Taken from it: The beard's end in uneven points, and its sides that stay broad.
- LiubimovNeofitPorfirievich, maker unknown, 1900s. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:LiubimovNeofitPorfirievich.jpg) · Licence: public domain. Taken from it: The beard going grey, darkest round the mouth.
- Head study of a Peasant from Tambov Governorate, Ilya Repin, 1878. The Metropolitan Museum of Art, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Head_study_of_a_Peasant_from_Tambov_Governorate_MET_DP864073.jpg) · Licence: CC0. Taken from it: The beard from the side: nearly straight down from the lip, filled in under the jaw, in clumps of hair.
- Changed: Every cross, belt and ornament is left out, and the sleeves are narrower at the hand. The beard is put together from several men's, and is like none of theirs.
- Guessed: The low cap, his build, his age, the colour of his hair and beard, how he walks and all he does. That he lifts his cassock to run.

### Soldier

`soldier`. Pending Kaisa Langer's review.

- Sõdur valvepostil, kasarmu ees (AM N 5643:276), maker not stated, about 1900 to about 1910. Eesti Ajaloomuuseum. [Source](https://www.muis.ee/museaalview/2073433) · Licence: none stated. Taken from it: The greatcoat's length to the middle of the calf, the belt, and the rifle slung from the left shoulder with its bayonet over the head.
- Dmitry Bagaev with a fellow soldier in winter uniforms, Novonikolaevsk (now Novosibirsk), 1916, maker unknown, 1916. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Dmitry_Bagaev_with_a_fellow_soldier_in_winter_uniforms,_Novonikolaevsk_(now_Novosibirsk),_1916.jpg) · Licence: public domain. Taken from it: The turned-down collar, the front lying over to the right, and the wide sleeves with turned-back cuffs.
- Changed: No badges, buttons, straps or pouches. The rifle and its bayonet are thicker than life, and the bayonet is shorter.
- Guessed: His build, how the coat falls behind, the sword and all he does.

### Stepmother

`stepmother`. Pending Kaisa Langer's review. Jaan gave a preliminary yes to a headscarf and plain everyday clothes.

- Petseri laat, setu naine laastukorvidega (TLM Fn 10612:324), Carl Sarap, 1936. Tallinna Linnamuuseum. [Source](https://www.muis.ee/museaalview/4367276) · Licence: CC BY 4.0. Taken from it: How the scarf's front edge stands over the brow, the apron's length over the skirt, and the plain dark shoes.
- Johannes Pääsuke 6 (Eakas naine), Johannes Pääsuke, 1913. Narva Muuseum, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Johannes_P%C3%A4%C3%A4suke_6.jpg) · Licence: public domain. Taken from it: The apron over a full dark skirt, and the scarf drawn close round the face.
- Changed: A grey woollen blouse with narrow sleeves and a skirt instead of a sleeveless dress over a shirt. No patterned borders, belt or jewellery.
- Guessed: Her build, the colours, how she walks and how she reaches out.

### Devil in the stepmother's clothes

`stepmother-devil`. Pending Kaisa Langer's review. Jaan gave a preliminary yes to a headscarf and plain everyday clothes.

- Petseri laat, setu naine laastukorvidega (TLM Fn 10612:324), Carl Sarap, 1936. Tallinna Linnamuuseum. [Source](https://www.muis.ee/museaalview/4367276) · Licence: CC BY 4.0. Taken from it: The clothes, as on the stepmother.
- Alte Kopfweide am Nordrand der Oderhänge Mallnow, F. Peter Müller, 1996. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Alte_Kopfweide_am_Nordrand_der_Oderh%C3%A4nge_Mallnow.jpg) · Licence: CC BY 4.0. Taken from it: The bark in long ridges that twist round the trunk, and the trunk widening to a head of healed cuts.
- Alte Kopfweide im Maisbachtal, Michael Linnenbach, 2015. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Alte_Kopfweide_im_Maisbachtal.jpg) · Licence: CC BY-SA 4.0. Taken from it: The trunk split open from below, so that it stands as if on legs.
- Pollard Willow, Vincent van Gogh, 1882. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Pollard_Willow.jpg) · Licence: public domain. Taken from it: The stubs of cut branches round the top, and a few withered shoots.
- Changed: The stepmother's clothes on the devil's body: the sleeves end a little below the elbow, and the hem stands off the ground.
- Guessed: All of it: no telling says how he looks in her place. His size, how he stands, runs and strikes.

### Strong man

`strongman`. Pending Kaisa Langer's review.

- SUK127 135, Armas Otto Väisänen, 1912 to 1914. National Museum of Finland, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:SUK127_135.jpg) · Licence: CC BY 4.0. Taken from it: The broad young man in the middle: a plain shirt with wide sleeves, plain trousers, and thick hands lying on his knees.
- Oleninite perekond Mõlnikovo küla Volkovo talu (ERM Fk 733:14), Eerik Laid, 1935. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/677980) · Licence: CC BY 4.0. Taken from it: The young men's bare heads and short hair.
- Changed: He wears no hat or waistcoat, and his shirt is plain and hangs outside his trousers under a belt.
- Guessed: How big he is, the rolled sleeves, the boots, the colours, how he walks, the spade and all he does.

### Man as small as a thumb

`thumb-man`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of him, from how such a man is told of: his size, the hat, and a beard many times his length. That the beard is five times his height, how thick it is and how it trails, his coat, his age and all he does.

### Tall traveller

`traveller-tall`. Pending Kaisa Langer's review.

- Petseri laat, kaks setu meest vestlemas (TLM Fn 10612:289), Carl Sarap, 1937. Tallinna Linnamuuseum. [Source](https://www.muis.ee/museaalview/4367241) · Licence: CC BY 4.0. Taken from it: The long dark coats that fall straight from the shoulders, and the long pale beard with its broad uneven end.
- Johannes Pääsuke 214 209, Johannes Pääsuke, undated. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Johannes_P%C3%A4%C3%A4suke_214_209.jpg) · Licence: public domain. Taken from it: The staff, a long thin branch with its bark off, taller than its owner's shoulder.
- Runonlaulaja Petri Shemeikka, Ristivaara 1907 (KK3490-590), Samuli Paulaharju, 1907. Finnish Heritage Agency, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Runonlaulaja_Petri_Shemeikka,_Ristivaara_1907_(KK3490-590).tif) · Licence: CC BY 4.0. Taken from it: The beard as wide as the face all the way down, and a little parted at its end.
- Inha runonlaulajat, I. K. Inha, 1894. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Inha_runonlaulajat.jpg) · Licence: public domain. Taken from it: The beard from the side, straight from the lip onto the chest.
- Changed: The coat is undyed, and reaches the ankles. The staff is straighter than the one in the photograph. The beard is put together from several men's.
- Guessed: Who he is: no source shows such a traveller. His build, his long hair, how white his hair and beard are, the bundle, the colours, how he walks and all he does.

### Bent traveller

`traveller-bent`. Pending Kaisa Langer's review.

- Petseri laat, kaks setu meest vestlemas (TLM Fn 10612:289), Carl Sarap, 1937. Tallinna Linnamuuseum. [Source](https://www.muis.ee/museaalview/4367241) · Licence: CC BY 4.0. Taken from it: The long dark coats that fall straight from the shoulders.
- Johannes Pääsuke 214 209, Johannes Pääsuke, undated. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Johannes_P%C3%A4%C3%A4suke_214_209.jpg) · Licence: public domain. Taken from it: The staff, a long thin branch with its bark off, taller than its owner's shoulder.
- Vanamees Anija vallast - kaapkübara, pihtkuue, põlvpükste ja säärekatetega (AM _ 13741:342 F 11684:316), Heinrich Tiidermann, about 1896 to about 1902. Eesti Ajaloomuuseum. [Source](https://www.muis.ee/museaalview/2037073) · Licence: none stated. Taken from it: The low crown of thick old felt, close to the head.
- 76-vuotias kanteleensoittaja Fedja Happo 1917 (KK3015-45), Armas Otto Väisänen, 1917. Finnish Heritage Agency, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:76-vuotias_kanteleensoittaja_Fedja_Happo_1917_(KK3015-45).tif) · Licence: CC BY 4.0. Taken from it: The bare cheeks, the long hanging moustache, and the beard that narrows from the chin to thin wavy points.
- Miihkali Perttunen, Ladvozero, 1894 (1), I. K. Inha, 1894. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Miihkali_Perttunen,_Ladvozero,_1894_(1).jpg) · Licence: public domain. Taken from it: The beard from the side, hanging from the chin clear of the throat.
- Changed: The coat is undyed, and reaches the ankles. The hat has lost its brim, and is a low cap. The beard is put together from several men's.
- Guessed: Who he is: no source shows such a traveller. His build, how white his hair and beard are, the bundle, the colours, how he walks and all he does. The dark trousers under the coat, which only show as he holds up its hem. How the beard hangs when he bends.

### Witch with a hump

`witch-humped`. Pending Kaisa Langer's review. Jaan gave a preliminary yes to a headscarf and plain everyday clothes.

- Vanaeit Pakrilt (EKM j 7291 G 7240), Kristjan Raud, undated. Eesti Kunstimuuseum. [Source](https://www.muis.ee/museaalview/1479709) · Licence: none stated. Taken from it: The deep stoop from the hips, the head carried low and forward, the long jacket over the skirt, and the skirt falling plumb, all in one worn dark cloth.
- A cartoon of a witch, supplied by the owner of this project, its title and the page it is on not known, maker not stated, undated. Õhtuleht. [Source](https://p.ohtuleht.ee/webp/48/i/000081/7d4b3ce5-315d-4a54-bb49-500c71ce9004.jpg) · Licence: none stated. Taken from it: The general idea only: a hump under the headscarf, and a long nose and chin. Nothing of the drawing itself.
- Changed: More bent, with a hump that comes nearly as high as her head, one shoulder higher, and with a stick. Her nose and chin are longer than in life. The scarf is set back off her face, and lies over the hump. No ornament and no detail of Seto dress.
- Guessed: The gnarled stick, her build, how large the hump, the nose and the chin are, the crooked hems, the colours, how she limps and all she does.

### Witch

`witch`. Pending Kaisa Langer's review. Jaan gave a preliminary yes to a headscarf and plain everyday clothes.

- Vanaeit Pakrilt (EKM j 7291 G 7240), Kristjan Raud, undated. Eesti Kunstimuuseum. [Source](https://www.muis.ee/museaalview/1479709) · Licence: none stated. Taken from it: The deep stoop from the hips, the head carried low and forward, the long jacket over the skirt, and the skirt falling plumb, all in one worn dark cloth.
- Changed: More bent, one shoulder higher, and with a stick. The scarf is pulled forward over the brow. No ornament and no detail of Seto dress.
- Guessed: The gnarled stick, her build, the colours, how she walks and all she does.

### Old woman

`woman-old`. Pending Kaisa Langer's review.

- Johannes Pääsuke 6 (Eakas naine), Johannes Pääsuke, 1913. Narva Muuseum, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Johannes_P%C3%A4%C3%A4suke_6.jpg) · Licence: public domain. Taken from it: The headscarf knotted under the chin, the dark blouse, and the pale apron, narrow on a full dark skirt to above the ankles.
- Vanaeit Pakrilt (EKM j 7291 G 7240), Kristjan Raud, undated. Eesti Kunstimuuseum. [Source](https://www.muis.ee/museaalview/1479709) · Licence: none stated. Taken from it: The bend of her back from the hips to the neck, her head held forward, and the skirt falling plumb from there, seen from the side.
- Tüüpiline vanaeit Mäe tänav 17 (ERM Fk 349:320), Johannes Pääsuke, 1914. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/664896) · Licence: CC BY 4.0. Taken from it: The narrow sleeves, and how she sits with her hands in her lap.
- Changed: Her scarf, blouse and skirt are plain, where the photographs show small dots and stripes.
- Guessed: Her build, the colours, how she walks and all she does.

### Woman

`woman-plain`. Pending Kaisa Langer's review.

- "Terä surumine" (ERM Fk 733:19), Eerik Laid, 1935. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/677985) · Licence: CC BY 4.0. Taken from it: The white scarf knotted under the chin with its corner down the back, the wide white sleeves gathered at the wrist, and the dark gathered skirt's length.
- Petseri laat, setu naine laastukorvidega (TLM Fn 10612:324), Carl Sarap, 1936. Tallinna Linnamuuseum. [Source](https://www.muis.ee/museaalview/4367276) · Licence: CC BY 4.0. Taken from it: How the scarf's front edge stands over the brow, the apron's length over the skirt, and the plain dark shoes.
- Johannes Pääsuke 6 (Eakas naine), Johannes Pääsuke, 1913. Narva Muuseum, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Johannes_P%C3%A4%C3%A4suke_6.jpg) · Licence: public domain. Taken from it: The apron over a full dark skirt, and how far round it goes.
- Changed: A blouse and a skirt instead of a sleeveless dress over a shirt. No patterned borders, belt or jewellery.
- Guessed: Her build, the colours, how she walks and all she does.

### Tall woman

`woman-tall`. Pending Kaisa Langer's review.

- Petseri laat, setu naised (TLM Fn 10612:320), Carl Sarap, 1936. Tallinna Linnamuuseum. [Source](https://www.muis.ee/museaalview/4367272) · Licence: CC BY 4.0. Taken from it: The scarf's long corner hanging down the back, and the straight narrow fall of cloth from the shoulders to the ankles.
- Johannes Pääsuke 6 (Eakas naine), Johannes Pääsuke, 1913. Narva Muuseum, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Johannes_P%C3%A4%C3%A4suke_6.jpg) · Licence: public domain. Taken from it: The dark clothes and the scarf drawn close round the face.
- Changed: A dark dress and scarf instead of white coats, and no belts or tassels.
- Guessed: The shawl, which no photograph here shows, her build, the colours, how she walks and all she does.

### Young woman

`woman-young`. Pending Kaisa Langer's review.

- Oleninite perekond Mõlnikovo küla Volkovo talu (ERM Fk 733:14), Eerik Laid, 1935. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/677980) · Licence: CC BY 4.0. Taken from it: The bare-headed young women's hair, parted from the face and drawn back smooth, and their skirts to the shin.
- "Terä surumine" (ERM Fk 733:19), Eerik Laid, 1935. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/677985) · Licence: CC BY 4.0. Taken from it: The wide sleeves gathered at the wrist.
- Changed: A blouse and a skirt instead of a dress. She has shoes on.
- Guessed: The plait, her build, the colours, how she walks and all she does.

### Steep sandstone river bank

`river-bank`. Pending Kaisa Langer's review.

- Makõ sandstone wall in Piusa River Valley Landscape Reserve, Toomas Tsamoot, 2009. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Makõ_sandstone_wall_in_Piusa_River_Valley_Landscape_Reserve_-_panoramio.jpg) · Licence: CC BY 3.0. Taken from it: The wall: its order of layers, pale below, pink and rusty red in the middle, thin and yellowish above, how they dip and thin out, the upright cracks, and pines along the edge.
- Make müür 2023, Minnekon, 2023. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Make_m%C3%BC%C3%BCr_2023.jpg) · Licence: CC BY-SA 4.0. Taken from it: The wall's height against a shelter at its foot, its hard layers standing out as ledges, and grass up to the rock.
- Kilátás a Piusa-folyóra, Porbóllett, 2017. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Kil%C3%A1t%C3%A1s_a_Piusa-foly%C3%B3ra.jpg) · Licence: CC BY-SA 4.0. Taken from it: Bare roots and loose yellow sand at the top edge, and a pine's trunk right by it.
- View at Piusa River from the top of Makõ sandstone wall, Toomas Tsamoot, 2009. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:View_at_Piusa_River_from_the_top_of_Makõ_sandstone_wall_-_panoramio.jpg) · Licence: CC BY 3.0. Taken from it: The river's dark brown water, its grassy edge, and pale sand slid down to it.
- Changed: Lower than the walls photographed, narrower, and with its layers stronger in colour. It stands on level ground as a bluff, with the wall going round both ends. Its top is 5 m up. A level joins it by its back: high ground of the level's own, level with the top, goes on from there, or else trees and mist close it. The river comes level with the ground at both ends of the place.
- Guessed: The cone of slid sand, its size and where it lies. The strip along the water. The river's depth, 0.6 m by the banks and a little over a metre in the middle, where she swims. How the wall goes round its ends.

### Sentry box

`guard-post`. Pending Kaisa Langer's review.

- Krátký, F. - Petrohrad - St Isaac náměstí (1896).jpg, František Krátký, 1896. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Kr%C3%A1tk%C3%BD,_F._-_Petrohrad_-_St_Isaac_n%C3%A1m%C4%9Bst%C3%AD_(1896).jpg) · Licence: public domain. Taken from it: The narrow box, its opening peaked like the gable, the striped boards round it, and the frame it stands on.
- Sankt-Peterburg oldfoto 13610.jpg, General Alexander Nasvetevich, 1909. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Sankt-Peterburg_oldfoto_13610.jpg) · Licence: public domain. Taken from it: The side of three broad boards, whose stripes turn at each joint, and the low roof.
- Охранник.jpg, Шалин, 2008. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:%D0%9E%D1%85%D1%80%D0%B0%D0%BD%D0%BD%D0%B8%D0%BA.jpg) · Licence: CC BY-SA 3.0. Taken from it: How the stripes run up round the opening, and the sheet metal roof, on a modern copy.
- Changed: Fewer and wider stripes, and an opening wide enough for the game's figures.
- Guessed: The lining, the floor and the plain back, which no photograph shows. Where the paint has worn off. That such a box stood in this country.

### Soldiers' sleeping room

`barrack-room`. Pending Kaisa Langer's review.

- Kaitseväe [Värska] laagri kasarmu sisevaade. (AM F 27111:1), maker not stated, about 1930–1940. Eesti Ajaloomuuseum. [Source](https://www.muis.ee/museaalview/2040750) · Licence: CC BY 4.0. Taken from it: The rows of low iron beds with dark blankets and pale pillows, the upright plank walls and the plank ceiling.
- Changed: Five beds stand for a long hall of them, with wider ways between. Only the edge of the ceiling is left. The bed ends are thicker than life.
- Guessed: The pegs, the two windows and the doors. The colours, since the photograph is grey. The room is some decades later than the sentry box.

### Bast strips

`bast-strips`. Pending Kaisa Langer's review.

- Mida pärnaniinest saab valmistada, sõltub sellest, millal pärn on langetatud ja kui kaua koort leos hoitud (ERM Fk 3013:77), Toomas Kalve, 2016. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/3357228) · Licence: CC BY-NC 4.0. Taken from it: The pale strips, held together at one end and loose at the other, how wide they are, and the twisted bast.
- Changed: The bundle is tied in its middle and not at its end, so that it can be carried across.
- Guessed: How many strips there are, and how they lie loose.

### Bast shoes

`bast-shoes`. Pending Kaisa Langer's review.

- Kurpie (buty) plecione z łyka lipowego 01.jpg, Parciaki, 2025. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Kurpie_(buty)_plecione_z_%C5%82yka_lipowego_01.jpg) · Licence: CC BY 4.0. Taken from it: The slanting plait, the closed toe, the low open sides, the cord along the edge and the loop at the heel.
- Kasetohust viisud Avinurmest (AM _ 14168:12 E 869), maker not stated, undated. Eesti Ajaloomuuseum. [Source](https://www.muis.ee/museaalview/3171619) · Licence: public domain. Taken from it: Their size, 31 cm and 33 cm long, and the straight narrow shape.
- Changed: Fewer and wider strips, so that the plait shows. The cords for tying them on are left out.
- Guessed: The shoe that is only begun: a plaited sole with the strips for its sides sticking out.

### Bath whisk

`bath-whisk`. Pending Kaisa Langer's review.

- saunaviht (ERM B 136:23), Mihhail Rodionov, 1981. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/616698) · Licence: public domain. Taken from it: Its outline, the bare twigs of the handle, the bast binding, and the leaves lying one on another.
- Kaseviht, plastpanged ja plekk-kopsik suitsusauna juures. Kinerma (Kinnermä) (ERM Fk 2997:304), Anu Ansu, undated. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/3189815) · Licence: CC BY 4.0. Taken from it: The green of a fresh whisk, and how full it is.
- Changed: The one measured is 60 cm long. This one is shorter, with larger leaves.
- Guessed: The second binding.

### Washing bat

`washing-bat`. Pending Kaisa Langer's review.

- pesukurikas (AM _ 9274 E 165), maker not stated, undated. Eesti Ajaloomuuseum. [Source](https://www.muis.ee/museaalview/2096801) · Licence: public domain. Taken from it: The thick shoulder, the blade that thins and widens to its end, the round handle with a knob, and the measures: 44 cm long, 8 cm wide, 5 cm thick.
- Pesukurikas (AT _ 185 Aj 21:3), maker not stated, undated. A.H. Tammsaare Muuseum Vargamäel. [Source](https://www.muis.ee/museaalview/3425033) · Licence: public domain. Taken from it: The grey scrubbed wood and the flat underside.
- Changed: A little longer, 50 cm.
- Guessed: Nothing more.

### Bench that splits in two

`splitting-bench`. Pending Kaisa Langer's review.

- Toavaade: laud, toolid ja voodi, Setumaa, ERM Fk 1194:150, Uudu Rips, 1953. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/717477) · Licence: CC BY 4.0. Taken from it: The bench: one plank, four squared legs splayed both ways and let through the seat, their ends showing on top.
- Kala talu mõtsu pink ja pingi jalg, ERM EJ 14:64, Richard Indreko, 1924. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/622206) · Licence: CC BY-NC 4.0. Taken from it: Wood that opens along its grain, for the way it breaks.
- Changed: Longer than the bench photographed, with a batten under the seat at each pair of legs.
- Guessed: That it breaks, how, and how it folds. The measures.

### Blueberry shrub

`blueberry-shrub`. Pending Kaisa Langer's review.

- Blueberries in the forest (28213889520), J. Triepke, 2016. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Blueberries_in_the_forest_(28213889520).jpg) · Licence: CC BY 2.0. Taken from it: The green angled stems, the thin oval leaves one by one up them, and berries with a blue bloom that hang under the leaves.
- Chornychne vkryttya u sosnovomu lisi, Koshelyev, undated. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Chornychne_vkryttya_u_sosnovomu_lisi.jpg) · Licence: CC BY-SA 3.0. Taken from it: How it covers the floor of a pine wood: low, open and light green, with the needles showing between.
- Changed: The berries are about five times as large as they are, and the leaves twice, so that both can be told from the height a wood is seen from. Every other stem bears two berries, more than most do.
- Guessed: How many stems stand together, since the shrubs in the pictures run into each other.

### Lingonberry shrub

`lingonberry-shrub`. Pending Kaisa Langer's review.

- 2006-10-22Vaccinium01-02, Wildfeuer, 2006. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:2006-10-22Vaccinium01-02.jpg) · Licence: CC BY 2.5. Taken from it: The thick, dark, blunt leaves in a ring at each stem's tip, and the round red berries that hang together under it.
- Close-up van de kruidlaag van een bosbessen-dennenbos (Vaccinio-Pinetum), Cultureel Gelderland, 2023. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Close-up_van_de_kruidlaag_van_een_bosbessen-dennenbos_(Vaccinio-Pinetum).jpg) · Licence: CC0. Taken from it: The shrub from above on moss and needles, as it is seen in the game: rosettes of leaves, the young ones lighter.
- Changed: The berries are about five times as large as they are, and the leaves twice, so that both can be told from the height a wood is seen from.
- Guessed: How many stems stand together, and that every other one bears.

### Child's berry basket

`berry-basket`. Pending Kaisa Langer's review.

- Petseri laat, setu naine laastukorvidega (TLM Fn 10612:324), Carl Sarap, 1936. Tallinna Linnamuuseum. [Source](https://www.muis.ee/museaalview/4367276) · Licence: CC BY 4.0. Taken from it: The large plain check of broad, pale splints, which tells a Seto woman's baskets from afar.
- marjakorv (ERM A 595:5), maker not stated, undated. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/472054) · Licence: public domain. Taken from it: A berry basket's form: a square bottom and a rounder rim, and one split branch for a handle, over its middle and down outside its long sides.
- laastukorv (ERM A 600:79), maker not stated, about 1947. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/471161) · Licence: public domain. Taken from it: Its size, 18.5 cm by 13 cm at its bottom and 12.5 cm deep, for picking raspberries and strawberries, and the splint laid round its rim.
- Changed: Its handle is higher than either basket's, so that a child's arm goes through it over the berries. The berries are nearly three times as large as real ones, and the coins larger than any that were in use, so that they show from afar.
- Guessed: That a Seto child's berry basket was a small one of the kind sold in Petseri: the Seto berry basket in the museum's collection is woven of withes. The gold, in plain coins.

### The boy's hat with berries

`boys-hat`. Pending Kaisa Langer's review.

- 13-year-old shepherd Vasila Vassil plays the alder horn SUK 127 137, Armas Otto Väisänen, 1912. National Museum of Finland, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:13-year-old_shepherd_Vasila_Vassil_plays_the_alder_horn_SUK_127_137.jpg) · Licence: CC BY 4.0. Taken from it: The felt hat, as the boy himself wears it: its low crown pressed in along the top, and a broad brim.
- Lahemaa mustikad, Abrget47j, 2013. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Lahemaa_mustikad.jpg) · Licence: CC BY-SA 3.0. Taken from it: Bilberries: round, a dull blue black, with the mark of the flower on top. The pale green, pointed oval leaves, one by one along a thin twig that is green itself.
- Cowberry (Vaccinium vitis-idaea) - Oslo, Norway 2020-08-30 (02), Ryan Hodnett, 2020. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Cowberry_(Vaccinium_vitis-idaea)_-_Oslo,_Norway_2020-08-30_(02).jpg) · Licence: CC BY-SA 4.0. Taken from it: The clear dark red of ripe lingonberries, and that they are as large as bilberries.
- Changed: The berries are three times as large as real ones, and the twig's leaves four times, so that they show from afar.
- Guessed: The hat's inside. The gold, in plain coins and lumps. That bilberries and lingonberries are ripe together.

### What sticks out of a keyhole

`through-the-keyhole`. Pending Kaisa Langer's review.

- Lahemaa mustikad, Abrget47j, 2013. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Lahemaa_mustikad.jpg) · Licence: CC BY-SA 3.0. Taken from it: The pale green, pointed oval leaves, one by one along a thin twig that is green itself.
- Changed: The twig's leaves are four times as large as a bilberry's, and the finger and the bone thicker than life, so that they show from afar.
- Guessed: The finger, and the bone: a leg bone of no bird in particular.

### The twig on the ground

`keyhole-twig`. Pending Kaisa Langer's review.

- Lahemaa mustikad, Abrget47j, 2013. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Lahemaa_mustikad.jpg) · Licence: CC BY-SA 3.0. Taken from it: The pale green, pointed oval leaves, one by one along a thin twig that is green itself.
- Changed: Its leaves are four times as large as a bilberry's.
- Guessed: How the twig is bent.

### Gnarled stick

`gnarled-stick`. Pending Kaisa Langer's review.

- kepp, AM _ 9466 E 237, maker not stated, undated. Eesti Ajaloomuuseum. [Source](https://www.muis.ee/museaalview/1710958) · Licence: none stated. Taken from it: From its description, as the page has no picture: knotty wood, and for a handle a knotty knob as large as a fist, which looks to be a tree's root.
- Changed: Longer than the museum's, which is 91.5 cm, dark where that is varnished yellow, and more bent.
- Guessed: Its bends, and the key on its string, which is twice as large as a door's.

### Old book

`book`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it: a design of the game's own, a plain old book in brown leather over boards, sewn on cords, with a page's lines suggested and nothing written that could be read. It copies no book in a collection, and has no title, cross or ornament.

### Board in a log wall, bored through

`bored-board`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Changed: Nothing.
- Guessed: All of it: a design of our own, for a hole bored in a wall. The logs round the board are the log smithy's.

### Auger standing in a board

`auger-standing`. Pending Kaisa Langer's review.

- oherdi (ERM TM E 460:2), maker not stated, undated. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/188158) · Licence: public domain. Taken from it: What the auger above takes from it, since it is drawn by the same code.
- Changed: It is longer than the auger above, 0.62 m, and its handle wider, so that it stands in a hole 0.35 m up with its handle at a child's chest.
- Guessed: That it stands by itself.

### Leaning tree with a long level bough

`hanging-bough`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it is a design of our own, grown in the way the other trees here are: a tree that leans over a bank, with one bough far longer and straighter than a tree would have, for hanging along.

### Old bowl with a chip out of its rim

`chipped-bowl`. Pending Kaisa Langer's review.

- puukauss, ERM 5878, maker not stated, undated, collected in 1912. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/552349) · Licence: public domain. Taken from it: The shape: deep and round on a small foot, a thick rim that stands out over a turned line, and an inside gone dark.
- puukauss, ERM A 73:13, maker not stated, undated, collected in 1920. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/543813) · Licence: public domain. Taken from it: Its pale scrubbed wood, and how a dried bowl splits at the rim.
- Changed: Larger, 30 cm across, and with a piece as long as a finger broken out of its rim.
- Guessed: The chip, and the spoon.

### Clean bowl

`clean-bowl`. Pending Kaisa Langer's review.

- puukauss, ERM 5878, maker not stated, undated, collected in 1912. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/552349) · Licence: public domain. Taken from it: The shape: deep and round on a small foot, a thick rim that stands out over a turned line, and an inside gone dark.
- puukauss, ERM A 73:13, maker not stated, undated, collected in 1920. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/543813) · Licence: public domain. Taken from it: Its pale scrubbed wood, and how a dried bowl splits at the rim.
- Changed: Larger, 30 cm across, and paler, as if new.
- Guessed: The spoon.

### Clean bowls, one inside the next

`bowl-stack`. Pending Kaisa Langer's review.

- puukauss, ERM 5878, maker not stated, undated, collected in 1912. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/552349) · Licence: public domain. Taken from it: The shape: deep and round on a small foot, a thick rim that stands out over a turned line, and an inside gone dark.
- puukauss, ERM A 73:13, maker not stated, undated, collected in 1920. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/543813) · Licence: public domain. Taken from it: Its pale scrubbed wood, and how a dried bowl splits at the rim.
- Changed: Four alike, one inside the next.
- Guessed: How they stand.

### Steam from hot food

`porridge-steam`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it: a few thin wisps that rise slowly.

### Sparks that fly together

`flying-sparks`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it: a small cloud of sparks with a tail.

### Loaf of rye bread

`bread-loaf`. Pending Kaisa Langer's review.

- Bread loaf, Tiia Monto, 2016. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Bread_loaf.jpg) · Licence: CC BY-SA 4.0. Taken from it: The outline of a loaf baked on the oven floor: flat below, domed above, widest low down. How thick the crust is, and the crumb.
- 2005-11-05 - United Kingdom - England - London - Covent Garden - Food Lovers Fairs - Bread, CGP Grey, 2005. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:2005-11-05_-_United_Kingdom_-_England_-_London_-_Covent_Garden_-_Food_Lovers_Fairs_-_Bread_4888406864.jpg) · Licence: CC BY 2.0. Taken from it: A dark crust under flour, split in long cracks.
- Changed: Darker than either, as black rye bread is.
- Guessed: Its size. No photograph of a farm loaf from here was found.

### Half a loaf of rye bread

`bread-half`. Pending Kaisa Langer's review.

- Bread loaf, Tiia Monto, 2016. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Bread_loaf.jpg) · Licence: CC BY-SA 4.0. Taken from it: The outline of a loaf baked on the oven floor: flat below, domed above, widest low down. How thick the crust is, and the crumb.
- 2005-11-05 - United Kingdom - England - London - Covent Garden - Food Lovers Fairs - Bread, CGP Grey, 2005. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:2005-11-05_-_United_Kingdom_-_England_-_London_-_Covent_Garden_-_Food_Lovers_Fairs_-_Bread_4888406864.jpg) · Licence: CC BY 2.0. Taken from it: A dark crust under flour, split in long cracks.
- Changed: The loaf of rye bread, broken across its middle.
- Guessed: How it breaks.

### Piece torn off a loaf

`bread-piece`. Pending Kaisa Langer's review.

- Bread loaf, Tiia Monto, 2016. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Bread_loaf.jpg) · Licence: CC BY-SA 4.0. Taken from it: The outline of a loaf baked on the oven floor: flat below, domed above, widest low down. How thick the crust is, and the crumb.
- 2005-11-05 - United Kingdom - England - London - Covent Garden - Food Lovers Fairs - Bread, CGP Grey, 2005. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:2005-11-05_-_United_Kingdom_-_England_-_London_-_Covent_Garden_-_Food_Lovers_Fairs_-_Bread_4888406864.jpg) · Licence: CC BY 2.0. Taken from it: A dark crust under flour, split in long cracks.
- Changed: A lump of the same bread, crust on one side.
- Guessed: Its shape.

### Bread peel

`bread-peel`. Pending Kaisa Langer's review.

- Leivalabidas, AT _ 185 Aj 21:1, maker not stated, undated. A.H. Tammsaare Muuseum Vargamäel. [Source](https://www.muis.ee/museaalview/3425030) · Licence: public domain. Taken from it: Blade and round handle from one piece of wood, 1.59 m long, the handle 5 cm through and the blade 2 cm thick.
- Leivalabidas, AT _ 160 Aj 6:5, maker not stated, undated. A.H. Tammsaare Muuseum Vargamäel. [Source](https://www.muis.ee/museaalview/3425239) · Licence: public domain. Taken from it: The blade's outline: straight sides, shoulders by the handle and rounded corners.
- Changed: The blade is far larger and thicker than the museum's, 58 cm broad where they have 23 and 28, and 145 cm long, so that a grown person can lie on it. The handle is shorter.
- Guessed: The two blocks it rests on.

### Stick

`plain-stick`. Pending Kaisa Langer's review.

- Johannes Pääsuke 214 209, Johannes Pääsuke, undated. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Johannes_P%C3%A4%C3%A4suke_214_209.jpg) · Licence: public domain. Taken from it: An old man's staff: a long, thin, nearly straight branch with its bark off.
- Changed: Shorter than the man's, and more crooked.
- Guessed: Its knots and its exact size.

### Twig as thin as a finger

`finger-stick`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it: a bare twig, with two joints that swell as a finger's do.

### Cake of soap

`soap`. Pending Kaisa Langer's review.

- Handmade soap, Malene Thyssen, 2005. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Handmade_soap.jpg) · Licence: CC BY 2.5. Taken from it: A plain cut cake, its edges a little worn, and its yellowish white.
- Changed: Rougher and more uneven, as boiled at home and cut with a knife.
- Guessed: Its size.

### House of white bread

`bread-house`. Pending Kaisa Langer's review.

- Tin Loaf - one slash in the crust, Mike Finn, 2013. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Tin_Loaf_-_one_slash_in_the_crust.jpg) · Licence: CC BY 2.0. Taken from it: White crumb inside a thin brown crust, darkest on top, and how a cut across the top opens with a lifted lip.
- Pains Divers (Campagne)-3-cliche Jean Weber, inra.dist (Jean Weber), 2017. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Pains_Divers_(Campagne)-3-cliche_Jean_Weber.jpg) · Licence: CC BY 2.0. Taken from it: Cuts pointed as leaves, side by side at a slant, through a floured crust.
- White bread 800.jpg, sannse, 2004. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:White_bread_800.jpg) · Licence: CC BY-SA 3.0. Taken from it: The outline of a white loaf baked without a tin, and its crumbs.
- Changed: The crumb in the cuts is paler than in the photographs, where it has browned.
- Guessed: That a loaf is a house at all: its size, its rooms, its door, window and chimney.

### Front door of the house of white bread

`bread-house-door`. Pending Kaisa Langer's review.

- Tin Loaf - one slash in the crust, Mike Finn, 2013. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Tin_Loaf_-_one_slash_in_the_crust.jpg) · Licence: CC BY 2.0. Taken from it: White crumb inside a thin brown crust, darkest on top, and how a cut across the top opens with a lifted lip.
- Changed: The loaf's crust is laid in planks.
- Guessed: The door, its straps, and its lock, whose plate is large so that the keyhole is found from afar.

### Low door in the house of white bread

`bread-house-low-door`. Pending Kaisa Langer's review.

- Tin Loaf - one slash in the crust, Mike Finn, 2013. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Tin_Loaf_-_one_slash_in_the_crust.jpg) · Licence: CC BY 2.0. Taken from it: White crumb inside a thin brown crust, darkest on top, and how a cut across the top opens with a lifted lip.
- Changed: The loaf's crust is laid in planks.
- Guessed: The door, its lock and the light under it.

### Higher bite in the house of white bread

`bread-house-high-bite`. Pending Kaisa Langer's review.

- Tin Loaf - one slash in the crust, Mike Finn, 2013. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Tin_Loaf_-_one_slash_in_the_crust.jpg) · Licence: CC BY 2.0. Taken from it: White crumb inside a thin brown crust, darkest on top, and how a cut across the top opens with a lifted lip.
- Changed: Only the crust over the hole and the crumbs under it: it closes a hole in the building to walk into.
- Guessed: Where children would tear at such a wall.

### Lower bite in the house of white bread

`bread-house-low-bite`. Pending Kaisa Langer's review.

- Tin Loaf - one slash in the crust, Mike Finn, 2013. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Tin_Loaf_-_one_slash_in_the_crust.jpg) · Licence: CC BY 2.0. Taken from it: White crumb inside a thin brown crust, darkest on top, and how a cut across the top opens with a lifted lip.
- Changed: Only the crust over the hole and the crumbs under it: it closes a hole in the building to walk into.
- Guessed: Where children would tear at such a wall.

### Stone bridge with one arch

`stone-bridge`. Pending Kaisa Langer's review.

- Tartu-Kivisild-drawing, Michael Declan Walsh, 2004. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Tartu-Kivisild-drawing.jpg) · Licence: CC BY 3.0. Taken from it: The Stone Bridge of Tartu's whole outline: a round arch in a ring of long dressed blocks, a band of stone at the deck, a low parapet with a coping and a post at its end.
- Tartu Kivisild, c 1913, maker unknown, about 1913. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Tartu_Kivisild,_c_1913.jpg) · Licence: Public domain. Taken from it: The arch seen from the bank: its blocks' length and number, and the dressed stone overhead inside it.
- TKM 1247G, Tartu Kivisild, Georg Friedrich Schlater, about 1832. Tartu Art Museum. [Source](https://commons.wikimedia.org/wiki/File:TKM_1247G,_Tartu_Kivisild,_Georg_Friedrich_Schlater.jpg) · Licence: Public domain. Taken from it: The parapet's height against the people on the bridge.
- Albu mõisa sild 2012, Ivar Leidus, 2012. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Albu_m%C3%B5isa_sild_2012.jpg) · Licence: CC BY-SA 3.0 ee. Taken from it: The walls: field stones of unlike size and colour in pale mortar, and a deck that rises to a hump.
- Changed: One arch of the town's bridge by itself, without its gateways, piers and drawbridge, and much smaller. The walls are the country bridge's field stone. The deck is steeper than either, to clear the arch in a short length, and the near parapet is lower than the far one, so that it hides nobody.
- Guessed: The stonework overhead inside the arch, the paving, and the wooden board where the parapet is open, with how it comes loose. The measures.

### Fire by the road

`campfire`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it is a design: a night's fire on bare ground, 0.7 m across, with eight loose stones that don't meet, its wood pushed in from the sides, and the ground burnt black round its ash. Its coals and its flames are those of the open hearth.

### Small fire on ground it thawed bare in the snow

`traveller-fire`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it is a design: a fire made for one night without stones, half a metre across, the snow melted back from it. Its coals and its flames are those of the open hearth.

### Horse cart

`horse-cart`. Pending Kaisa Langer's review.

- Ühehobuse puuvanker, ERM EJ 607:36, Lilian Kalvo, 1965. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/3835249) · Licence: CC BY-NC 4.0. Taken from it: The measures: the bed, both sizes of wheel, the shafts, and a rail that rises towards the back.
- Vanker. Vehmri ots, ERM EJ 6:17, Juhan Vasar, 1923. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/617498) · Licence: CC BY-NC 4.0. Taken from it: Setomaa: the axles, the blocks on them with leaning stakes, and the pole between them.
- Võõpsu (Võõbsu k.), setu elumaja, 1912, ERM Fk 213:364, Johannes Pääsuke, 1912. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/605146) · Licence: CC BY 4.0. Taken from it: Setomaa: the leaning sides of laths under a round rail, and the size beside people.
- Puuvanker, EVM N 123:170, Gea Troska, 1965. Eesti Vabaõhumuuseum. [Source](https://www.muis.ee/museaalview/2150956) · Licence: CC BY 4.0. Taken from it: The wheels: thick felloes, long hubs, a pin in the axle's end. The bar across each end.
- Hobune ja puuvanker P.-Jaagupi, Änge v, Anema küla, ERM Fk 451:31, Ilmari Manninen, 1925. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/648370) · Licence: CC BY 4.0. Taken from it: How the shafts rise from the front axle to the horse's shoulders.
- Härg veoloomana Kuressaare tänaval, Kärla khk, ERM Fk 607:156, Alfred Veitmann, 1931. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/644813) · Licence: CC BY-NC 4.0. Taken from it: How shaft, bow and collar hold together: the shaft's end outside the bow's foot, both bound to the collar's wood.
- Look, EPM TR 373:5 E 119:5, maker not stated, undated. Eesti Maaelumuuseumid. [Source](https://www.muis.ee/museaalview/1238380) · Licence: none stated. Taken from it: The bow's curve, and its waisted feet.
- Rangipuu, ERM 8180:1, maker not stated, undated. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/560382) · Licence: public domain. Taken from it: The bent woods of the collar.
- Changed: One bed made of what several carts show: a shallow box of boards with laths above it. Wheels, shafts and bow are a little thicker than life. The strap over the horse's back, its bridle and the reins are left out, because they follow the animal.
- Guessed: The iron tyres, the sacks and how they stand, and how the shafts are held to the axle.

### Work sledge

`work-sledge`. Pending Kaisa Langer's review.

- Regi, mudel, ERM A 392:14, Jaan Tilgor, 1927–1933. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/588006) · Licence: public domain. Taken from it: From Räpina, next to Setomaa: the posts, the beams, the deck of poles, and shafts tied to the runners with rope.
- Regi, ERM A 346:5, Reedik Panner, about 1887. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/599951) · Licence: public domain. Taken from it: The runner: one piece, bent up and back in front. The width.
- Joonistus ERM-i esemest. Regi, AM _ 13684/14 G 6529, Aarne Mõttus, 1925. Eesti Ajaloomuuseum. [Source](https://www.muis.ee/museaalview/3155347) · Licence: CC BY 4.0. Taken from it: The poles along the sides, uneven as they grew.
- Pullijaama maatõugu sugupull saani ees, EPM FP 29:18, maker not stated, 1930–1940. Eesti Maaelumuuseumid. [Source](https://www.muis.ee/museaalview/1217898) · Licence: public domain. Taken from it: How the shafts run from the runners to the animal's shoulders.
- Härg veoloomana Kuressaare tänaval, Kärla khk, ERM Fk 607:156, Alfred Veitmann, 1931. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/644813) · Licence: CC BY-NC 4.0. Taken from it: How shaft, bow and collar hold together: the shaft's end outside the bow's foot, both bound to the collar's wood.
- Look, EPM TR 373:5 E 119:5, maker not stated, undated. Eesti Maaelumuuseumid. [Source](https://www.muis.ee/museaalview/1238380) · Licence: none stated. Taken from it: The bow's curve, and its waisted feet.
- Rangipuu, ERM 8180:1, maker not stated, undated. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/560382) · Licence: public domain. Taken from it: The bent woods of the collar.
- Changed: Longer and thicker than the sledges in the museum, for logs. The strap over the horse's back, its bridle and the reins are left out, because they follow the animal.
- Guessed: The stakes that hold the logs, the load and how it is lashed.

### Harness

`harness`. Pending Kaisa Langer's review.

- Look, EPM TR 373:5 E 119:5, maker not stated, undated. Eesti Maaelumuuseumid. [Source](https://www.muis.ee/museaalview/1238380) · Licence: none stated. Taken from it: The bow's curve, its waisted feet and the ring under its crown.
- Look, EPM TR 373:1 E 119:1, maker not stated, undated. Eesti Maaelumuuseumid. [Source](https://www.muis.ee/museaalview/1224748) · Licence: none stated. Taken from it: A plain farm bow: its thickness and its width between the feet.
- Rangipuu, ERM 8180:1, maker not stated, undated. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/560382) · Licence: public domain. Taken from it: The collar's bent wood: straight above, curved in below.
- Härg veoloomana Kuressaare tänaval, Kärla khk, ERM Fk 607:156, Alfred Veitmann, 1931. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/644813) · Licence: CC BY-NC 4.0. Taken from it: The collar whole: a stuffed ring between two woods.
- Valjad, EPM TR 389:14 E 120:14, maker not stated, 1930. Eesti Maaelumuuseumid. [Source](https://www.muis.ee/museaalview/1214412) · Licence: none stated. Taken from it: The bridle: its straps, and a jointed bit between two rings.
- Changed: No bell, paint or line on the bow. The straps are wider and thicker than life. Buckles are plain plates.
- Guessed: How the pieces lie and hang together, the pegs, and the stuffing and size of the collar.

### Cross drawn on wood

`chalk-cross`. Pending Kaisa Langer's review. The project's owner allows crosses where a tale calls for them. The form is a proposal, kept plain: add nothing to it.

- No reference: a design of our own.
- Guessed: All of it: a plain cross of two strokes, as somebody marks a door by hand, large enough to see from across a yard. It is a mark without a wall, which a level lays on a door, a threshold or a window.

### Small wooden cross

`wooden-cross`. Pending Kaisa Langer's review. The project's owner allows crosses where a tale calls for them. The form is a proposal, kept plain: add nothing to it.

- Usenitsa tsässon 2008 Foto Arne Maasik 3491, Arne Maasik, 2008. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Usenitsa_ts%C3%A4sson_2008_Foto_Arne_Maasik_3491.jpg) · Licence: CC BY-SA 4.0. Taken from it: The form: one level bar, and a shorter one low down that slants.
- Varnja vanausuliste kalmistu rist, ERM EJ 153:17, Nikolai Jasnetsky, 1941. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/652263) · Licence: CC BY-NC 4.0. Taken from it: How far down the slanted bar stands, and how steep it is.
- Changed: A small cross for the neck, after large ones on a chapel and on graves, without the roof and carving some of those have. A third larger than such a cross would be, 12 cm.
- Guessed: That it is worn on a cord, how it is joined, and its measures.

### Culvert of well rings under a road

`road-culvert`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: It was made without a picture, from the measures of a well ring as they are cast: a metre across inside and 10 cm thick. How long each is, how they lie and the stones round the ends are guessed.

### Pair of eyes in the dark

`eyes-in-the-dark`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: A design of our own: the pair of pale eyes that all of its kind have, with nothing round it. They stand at the height of somebody sitting among bushes.

### Trunk a flood has left

`flood-trunk`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it is a design of our own, by what a small stream does in spring: a trunk without its bark, its roots worn short, and sticks and last year's grass left on the side the water came from.

### Hole somebody was struck into

`driven-hole`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it: nobody has seen one. Earth bursts up round a driven stake, and this is as wide as a child's shoulders leave it.

### Dead pine with one bare limb

`dry-pine`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it is a design of our own: a pine that has died standing and lost its bark and its top, as they do in old woods. Its limb is lower and longer than most would keep, so that a bird on it is seen from the way.

### Flock of ducks, and a raft of them

`flock-of-ducks`. Pending Kaisa Langer's review.

- 20130602 Anas platyrhynchos male 7466, Jakub Hałun, 2013. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:20130602_Anas_platyrhynchos_male_7466.jpg) · Licence: CC BY-SA 3.0. Taken from it: The drake's colours, how deep it floats, and the folded wing over its flank.
- 20230415 mallard canoe meadows PD19765, Paul Danese, 2023. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:20230415_mallard_canoe_meadows_PD19765.jpg) · Licence: CC BY-SA 4.0. Taken from it: The proportions of the floating body, the neck and the tail, from the side.
- Duck Swimming Fast, Explore With Gajendra, 2023. YouTube. [Source](https://www.youtube.com/watch?v=K23ky95q7fI) · Licence: none stated. Taken from it: The rhythm of a female mallard's strokes: some 2.2 a second and no two alike, how her body surges with each, and how her head goes forward and back over it.
- Changed: Simplified to be told from above and by many at once. They surge further with each stroke than the duck filmed does, so that it is seen from far off. The drakes wear their spring colours, which they don't have at the end of summer.
- Guessed: That ducks press together into a raft and carry children is of a tale and not of ducks. How they spread out, keep watch, dabble and preen.

### Farmyard gate with a small door

`farm-gate`. Pending Kaisa Langer's review.

- Setu talu, maker not stated, undated. Estonian Open Air Museum. [Source](https://evm.ee/ekspositsioon/louna-eesti/setu-talu) · Licence: none stated. Taken from it: The measured drawing of the street front: a small door, two wide leaves and a stretch of wall between heavy posts, short boards over the small door, their heights and widths, and one low ridge roof over them all.
- Vanatalo talu puhasõue ("muro") väravasein, vaade külatänavalt, EVM N 264:6, Vahur Lindunen, 1979. Estonian Open Air Museum. [Source](https://www.muis.ee/museaalview/2918832) · Licence: none stated. Taken from it: How it looks when old: broad upright boards in the leaves, squared posts broader than the wall is thick, the beam under the eaves, and an uneven edge to the roof.
- SUK127 117, Armas Otto Väisänen, 1912–1914. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:SUK127_117.jpg) · Licence: CC BY-SA 4.0. Taken from it: A gate that stands on its own posts between buildings, with a brace from corner to corner.
- Trossi talu aida õlgkatuse konstruktsioon, ERM EJ 214:20, Hugo Kajara, 1960. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/680917) · Licence: CC BY-NC 4.0. Taken from it: The door's planks on two long hinges.
- Changed: A gate by itself, with a wall on both sides instead of one, so that a fence can be joined to either end. The walls are round logs instead of planks. The roof is of long boards in two layers instead of shingles. The small door is a little higher and the cart's opening a little lower than drawn.
- Guessed: The back: the bar and its hooks, the braces, and how the roof stands on its posts. That the leaves open inwards. The rings and the wooden pull.

### Willow stump sending up rods

`willow-stump`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it, as such things commonly are in Estonia, after no one source.

### Four stumps of felled trees

`felled-stumps`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it, as such things commonly are in Estonia, after no one source.

### Old stump grown with moss

`old-stump`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it, as such things commonly are in Estonia, after no one source.

### Pile of split logs

`split-logs`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it, as such things commonly are in Estonia, after no one source.

### Block for splitting logs, with its chips

`splitting-block`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it, as such things commonly are in Estonia, after no one source.

### Axe left standing in wood

`stuck-axe`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it, as such things commonly are in Estonia, after no one source.

### Stretch of fireweed in flower

`fireweed`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it, as such things commonly are in Estonia, after no one source.

### Rail across a lane, with a low fork and a high one

`lane-rail`. Pending Kaisa Langer's review.

- Talv Kurgjal. Vaade Kurgja-Linnutajale põhjast, CRJM F TR II 964 F 792/14, J. Koppel, 1981. Eesti Maaelumuuseumid, C. R. Jakobsoni Talumuuseum. [Source](https://www.muis.ee/museaalview/1853355) · Licence: none stated. Taken from it: Round poles with their bark off and snow lying along them as thick as they are, and stakes with a knob of snow on top.
- Changed: One rail in place of a gate, longer and thicker than a fence's poles.
- Guessed: That a single rail bars the way, its pin, its two forks and how high they are, as they suit a child of six and a grown man. No picture of such a rail from here was found.

### Fence of poles, in snow

`pole-fence-snow`. Pending Kaisa Langer's review.

- Talv Kurgjal. Vaade Kurgja-Linnutajale põhjast, CRJM F TR II 964 F 792/14, J. Koppel, 1981. Eesti Maaelumuuseumid, C. R. Jakobsoni Talumuuseum. [Source](https://www.muis.ee/museaalview/1853355) · Licence: none stated. Taken from it: All of a winter fence: five long poles, one over another, between pairs of thin stakes that stand far above them, snow lying as thick as the pole on each, and a knob of it on every stake.
- Kurendikaed (püstandaed) Saaremaal, EPM FP 389:13, maker not stated, 1995. Eesti Maaelumuuseumid. [Source](https://www.muis.ee/museaalview/3388553) · Licence: none stated. Taken from it: The withies twisted round each pair of stakes, which carry the poles, how unevenly the poles lie, and how each runs on past the end of the next.
- Changed: Fewer and thicker stakes and withies, so that they show from far off and many lengths can stand in a row.
- Guessed: Its height. That a farm in the south-east had this kind: the pictures are from Pärnumaa and Saaremaa, as none from Setomaa or Võrumaa could be seen.

### Low garden fence of poles, in snow

`garden-fence-snow`. Pending Kaisa Langer's review.

- Talv Kurgjal. Vaade Kurgja-Linnutajale põhjast, CRJM F TR II 964 F 792/14, J. Koppel, 1981. Eesti Maaelumuuseumid, C. R. Jakobsoni Talumuuseum. [Source](https://www.muis.ee/museaalview/1853355) · Licence: none stated. Taken from it: All of a winter fence: five long poles, one over another, between pairs of thin stakes that stand far above them, snow lying as thick as the pole on each, and a knob of it on every stake.
- Kurendikaed (püstandaed) Saaremaal, EPM FP 389:13, maker not stated, 1995. Eesti Maaelumuuseumid. [Source](https://www.muis.ee/museaalview/3388553) · Licence: none stated. Taken from it: The withies twisted round each pair of stakes, which carry the poles, how unevenly the poles lie, and how each runs on past the end of the next.
- Changed: Fewer and thicker stakes and withies, so that they show from far off and many lengths can stand in a row. Three poles instead of five.
- Guessed: Its height, and that a garden had such a fence.

### End of a fence of poles, its post worn smooth

`pole-fence-end`. Pending Kaisa Langer's review.

- Talv Kurgjal. Vaade Kurgja-Linnutajale põhjast, CRJM F TR II 964 F 792/14, J. Koppel, 1981. Eesti Maaelumuuseumid, C. R. Jakobsoni Talumuuseum. [Source](https://www.muis.ee/museaalview/1853355) · Licence: none stated. Taken from it: All of a winter fence: five long poles, one over another, between pairs of thin stakes that stand far above them, snow lying as thick as the pole on each, and a knob of it on every stake.
- Kurendikaed (püstandaed) Saaremaal, EPM FP 389:13, maker not stated, 1995. Eesti Maaelumuuseumid. [Source](https://www.muis.ee/museaalview/3388553) · Licence: none stated. Taken from it: The withies twisted round each pair of stakes, which carry the poles, how unevenly the poles lie, and how each runs on past the end of the next.
- Changed: Fewer and thicker stakes and withies, so that they show from far off and many lengths can stand in a row.
- Guessed: Its height, and its end post, rubbed smooth by those who squeeze past it.

### Old stump, wiped clear of snow by boots

`stump-snow`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it: a broad old stump of a child's knee height, level on top, its wood wet and dark where boots have wiped the snow off.

### Fiddle and bow

`fiddle`. Pending Kaisa Langer's review.

- Viiul, poognaga, ERM 14341/ab, maker not stated, undated. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/655830) · Licence: public domain. Taken from it: The shape, the worn brown wood, and the bow laid on top.
- Viiul, poognaga, ERM A 637:80/ab, maker not stated, undated. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/489926) · Licence: public domain. Taken from it: The tailpiece, the fingerboard, the pegs and the bow's black block.
- Changed: About a tenth larger than life. The strings, the bow and the holes in the belly are thicker, so that they show.
- Guessed: The bridge, which both have lost. The measures.

### Playing cards

`playing-cards`. Pending Kaisa Langer's review.

- Mängukaardid, AM _ 14317:3 K 2920, maker not stated, 1941–1944. Eesti Ajaloomuuseum. [Source](https://www.muis.ee/museaalview/2344905) · Licence: CC BY 4.0. Taken from it: Yellowed card with corners worn round, plain backs, and how red and black look on it.
- Changed: Larger than life, 9 by 13 cm, with large signs and no letters, numbers or picture cards. Fewer cards than a whole pack.
- Guessed: The dull red of the backs, and how the cards lie when they are dealt.

### Open hearth

`open-hearth`. Pending Kaisa Langer's review.

- Rehetoa kolle (reheahi, umbahi) Läänemaal (AM F 23238:208), J. & P. Parikas, 1912. Eesti Ajaloomuuseum. [Source](https://www.muis.ee/museaalview/2049181) · Licence: none stated. Taken from it: A low hearth of rough blocks bound with clay, open to the room, with nothing over it.
- Eesti Vabaõhumuuseum 208.jpg, SofiRussia, 2012. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Eesti_Vaba%C3%B5humuuseum_208.jpg) · Licence: CC BY-SA 4.0. Taken from it: The rounded fieldstones standing behind the fire, and the fire on the floor in front of them.
- Afterglowing fire.JPG, Marcus Kircher MKir 13, 2010. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Afterglowing_fire.JPG) · Licence: GFDL 1.2. Taken from it: Broken blocks of charred wood, black on top and brightest between and underneath, with white ash on some.
- Blacksmith coal fire (29567766834).jpg, David Whelan, 2016. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Blacksmith_coal_fire_(29567766834).jpg) · Licence: CC0. Taken from it: Low flames in thin curling sheets, yellow in the middle and orange at the edge.
- Changed: Smaller and lower than the hearths in the photographs, with an edge on three sides, and without a pot or the oven behind.
- Guessed: The edge at the sides, the black clay lining, and how the sticks lie. How flames move is a design.

### Glowing coals

`glowing-coals`. Pending Kaisa Langer's review.

- Afterglowing fire.JPG, Marcus Kircher MKir 13, 2010. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Afterglowing_fire.JPG) · Licence: GFDL 1.2. Taken from it: Broken blocks of charred wood, black on top and brightest between and underneath, with white ash on some.
- Changed: A small heap, with larger coals for its size, so that they show.
- Guessed: How a heap of them lies when it is carried, and how it looks when it is nearly out.

### Coals strewn over a floor

`coals-scattered`. Pending Kaisa Langer's review.

- Afterglowing fire.JPG, Marcus Kircher MKir 13, 2010. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Afterglowing_fire.JPG) · Licence: GFDL 1.2. Taken from it: Broken blocks of charred wood, black on top and brightest between and underneath, with white ash on some.
- Changed: The same coals, scattered.
- Guessed: How they fall: thick in the middle and thin at the edge, with ash under them.

### Coals that roll away over a floor

`coal-runners`. Pending Kaisa Langer's review.

- Afterglowing fire.JPG, Marcus Kircher MKir 13, 2010. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Afterglowing_fire.JPG) · Licence: GFDL 1.2. Taken from it: Broken blocks of charred wood, black on top and brightest between and underneath, with white ash on some.
- Changed: A few of the same coals, by themselves.
- Guessed: How they roll: 2.5 m towards +x, a little apart, and they lie where they stop.

### Fire that flies over to another place

`flying-fire`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it: a handful of sparks with a long tail.

### Shirt front gathered up

`shirt-of-coals`. Pending Kaisa Langer's review.

- Hesdosi is manufacturing the kannel SUK127 69.jpg, Armas Otto Väisänen, 1912. National Museum of Finland, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Hesdosi_is_manufacturing_the_kannel_SUK127_69.jpg) · Licence: CC BY 4.0. Taken from it: A man's plain linen shirt worn loose outside the trousers, coarse and creased, long enough to gather up.
- Afterglowing fire.JPG, Marcus Kircher MKir 13, 2010. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Afterglowing_fire.JPG) · Licence: GFDL 1.2. Taken from it: Broken blocks of charred wood, black on top and brightest between and underneath, with white ash on some.
- Changed: Only the front of the shirt, from the breast to the hem, without sleeves or collar. Its cloth is plain.
- Guessed: How it folds when it is held out by the hem at two points, and the coals in it: a design, as no source shows it.

### Coals in somebody's shirt

`coals-in-shirt`. Pending Kaisa Langer's review.

- Afterglowing fire.JPG, Marcus Kircher MKir 13, 2010. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Afterglowing_fire.JPG) · Licence: GFDL 1.2. Taken from it: Broken blocks of charred wood, black on top and brightest between and underneath, with white ash on some.
- Changed: A small heap, with large coals for its size, so that they show.
- Guessed: How they lie in the front of a shirt held up by the hem, and how they roll: a design, as no source shows it. The shirt is its wearer's own.

### Long fire shovel

`fire-shovel`. Pending Kaisa Langer's review.

- söekühvel (ERM B 122:37), maker not stated, undated. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/616130) · Licence: public domain. Taken from it: The pan bent from one sheet of iron with its back and sides up, its ragged front, and the rod fixed to its back.
- Söekühvel (STM SSM 934 E), maker not stated, about 1940. Setomaa Muuseumid, Saatse Muuseum. [Source](https://www.muis.ee/museaalview/3448947) · Licence: public domain. Taken from it: The pan longer than it is wide and a little broader at the front.
- Afterglowing fire.JPG, Marcus Kircher MKir 13, 2010. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Afterglowing_fire.JPG) · Licence: GFDL 1.2. Taken from it: Broken blocks of charred wood, black on top and brightest between and underneath, with white ash on some.
- Changed: Twice as long, with a wooden handle in an iron socket instead of an iron rod, and without the holes.
- Guessed: The wooden handle and its socket.

### Forest folded across the road

`folded-forest`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it is a design of our own: a forest floor rolled over itself like a sheet, with its trees square to it all the way round, its layers cut open on the near side, and a band of pale earth on each edge to show where to jump from and to.

### Bench

`plain-bench`. Pending Kaisa Langer's review.

- Toavaade: laud, toolid ja voodi, Setumaa, ERM Fk 1194:150, Uudu Rips, 1953. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/717477) · Licence: CC BY 4.0. Taken from it: The bench: one plank, four squared legs splayed both ways and let through the seat, their ends showing on top.
- Changed: The splay is a little wider than in the photograph, so that the legs show from above.
- Guessed: The measures, taken from the table beside it. The wedges in the tenons.

### Short bench

`short-bench`. Pending Kaisa Langer's review.

- Toavaade: laud, toolid ja voodi, Setumaa, ERM Fk 1194:150, Uudu Rips, 1953. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/717477) · Licence: CC BY 4.0. Taken from it: The bench: one plank, four squared legs splayed both ways and let through the seat, their ends showing on top.
- Changed: It is the bench above, a little longer and thicker, so that four grown people can sit on it close together.
- Guessed: The measures.

### Stool

`plain-stool`. Pending Kaisa Langer's review.

- Tabouret pour traire, Nerijp, 2012. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Tabouret_pour_traire.JPG) · Licence: CC BY-SA 3.0. Taken from it: The thick round seat with a rounded edge, and three round legs let through it.
- Changed: Taller than a milking stool, to sit at a table.
- Guessed: That a farm here had one like it: the picture is of a milking stool from elsewhere. Its measures.

### Table

`plain-table`. Pending Kaisa Langer's review.

- Toavaade: laud, toolid ja voodi, Setumaa, ERM Fk 1194:150, Uudu Rips, 1953. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/717477) · Licence: CC BY 4.0. Taken from it: The table: a top of lengthwise boards that stands out over an apron, on four squared legs that thin towards the floor.
- Aidaukse piit, lauajalg, söögilaud ja keedupott, ERM EJ 14:22, Richard Indreko, 1924. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/625534) · Licence: CC BY-NC 4.0. Taken from it: The eating table's proportions: a top of a few wide boards, and a deep apron.
- Changed: The drawn table's low rails and shaped legs are left out. The long table is two lengths end to end, the second sliding out of the first.
- Guessed: The measures. How it grows, which is a wonder.

### Bed

`plain-bed`. Pending Kaisa Langer's review.

- Voodi Saaremäe majas, Košelki k, Petserimaa, ERM Fk 1194:155, Uudu Rips, 1953. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/717482) · Licence: CC BY 4.0. Taken from it: Head and foot of boards on edge between posts, the head higher, and a woollen cover that hangs over the side.
- Toavaade: laud, toolid ja voodi, Setumaa, ERM Fk 1194:150, Uudu Rips, 1953. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/717477) · Licence: CC BY 4.0. Taken from it: The bed at the back: squared posts, a straight top, and one plank for its side.
- Changed: The scalloped boards and the cover's stripes are left out.
- Guessed: Loose straw for a mattress, a pillow of sacking, and the measures.

### Tall box with a lid

`tall-box`. Pending Kaisa Langer's review.

- Kaniku talu aida viljasalv ja seinte ristumisskeem, ERM EJ 234:113, Gennadi Leontjev, 1961. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/684452) · Licence: CC BY-NC 4.0. Taken from it: Squared posts with boards let in between them, on their edges.
- Nurga talu salved aidas, ERM EJ 219:19, Hillar Jaanus, Mati Ruljand, 1960. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/678419) · Licence: CC BY-NC 4.0. Taken from it: A bin's front of four or five wide boards, one on another.
- Rusi talu, tangukast aidas, ERM EJ 188:127, Eve Oruvee, 1959. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/657813) · Licence: CC BY-NC 4.0. Taken from it: The hinged lid and its two iron straps.
- Changed: A grain bin is built into a granary. This is one made to stand by itself, taller, with a lid.
- Guessed: The tall box itself, its finger hole and its sliding hatch: none was found.

### Greatcoat with writing on its sleeve

`greatcoat`. Pending Kaisa Langer's review.

- Dmitry Bagaev with a fellow soldier in winter uniforms, Novonikolaevsk (now Novosibirsk), 1916.jpg, maker unknown, 1916. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Dmitry_Bagaev_with_a_fellow_soldier_in_winter_uniforms,_Novonikolaevsk_(now_Novosibirsk),_1916.jpg) · Licence: public domain. Taken from it: The wide fallen collar, one front lapped over the other, the thick cloth, and the wide sleeves with deep cuffs.
- Sõdur valvepostil, kasarmu ees (AM N 5643:276), maker not stated, about 1900–1910. Eesti Ajaloomuuseum. [Source](https://www.muis.ee/museaalview/2073433) · Licence: none stated. Taken from it: Its length, to below the calf, and how it widens to the hem.
- Vene sõdur lattaial (TLM Fn 10117:4), Oskar Härm, about 1910–1920. Tallinna Linnamuuseum. [Source](https://www.muis.ee/museaalview/1371820) · Licence: CC BY 4.0. Taken from it: How its skirts fall open below the waist.
- Changed: It has plain buttons, and no belt, shoulder straps or badges, so that it needn't be a soldier's.
- Guessed: The writing: made-up signs that belong to no script and can't be read. Its back, its lining, and the board on two posts it hangs from.

### Silk kerchief

`silk-kerchief`. Pending Kaisa Langer's review. Jaan gave a preliminary yes to following the kerchief in Obinitsa.

- Siidirätt (OSM 2 359 T 173), maker not stated, 1930 (in use). Setomaa Muuseumid, Obinitsa Muuseum. [Source](https://www.muis.ee/museaalview/3254790) · Licence: public domain. Taken from it: A square of silk with a broad band of another shade along each edge, and its sheen.
- Changed: One plain red with a darker band. The kerchief in the museum is yellow and pink with flowers and a fringe, which are left out.
- Guessed: The deep wine red, and its size: the museum's is 82 cm along a side, and this one 88 cm.

### The little man's hat

`little-hat`. Pending Kaisa Langer's review.

- Matte plays the kantele SUK127 145.jpg, Armas Otto Väisänen, 1912 or 1914. National Museum of Finland, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Matte_plays_the_kantele_SUK127_145.jpg) · Licence: CC BY 4.0. Taken from it: The soft felt hat on the ground: its low crown, its band, and its curling brim.
- Changed: Smaller in the brim, with a rounder crown. It is 9 cm across, though it belongs to a man 6 cm tall, whose hat would be 2.5 cm: at that size nobody would see it.
- Guessed: The dent.

### Iron clothes

`iron-clothes`. Pending Kaisa Langer's review.

- SUK127 115.jpg, Armas Otto Väisänen, between 1912 and 1914. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:SUK127_115.jpg) · Licence: CC BY-SA 4.0. Taken from it: The cut of village men's clothes: the brimmed hat with its band, the loose coat buttoned down the front, and the straight wide trousers.
- Changed: The clothes are iron: plates lapped and riveted where cloth would be sewn. The coat reaches the knee, where those in the photograph end at the hip, and its collar is turned up.
- Guessed: How they are forged, how they stand with nobody in them, and how they fall.

### Heap of gold

`gold-heap`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it is a design of our own: a tale says only that a room is full of gold, every corner of it. The coins are blank, and larger than any that were in use, so that they can be told apart from a little way off.

### Gold heaped up against a wall

`gold-by-a-wall`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it is a design of our own: a tale says only that a room is full of gold, every corner of it. The coins are blank, and larger than any that were in use, so that they can be told apart from a little way off.

### Old gun

`old-gun`. Pending Kaisa Langer's review.

- Jahipüss, ERM A 565:350, maker not stated, undated. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/471716) · Licence: public domain. Taken from it: The outline: a long plain barrel, a worn straight stock with an iron plate at its butt, and the measures.
- Jahipüss, ERM A 688:78, maker not stated, undated. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/499175) · Licence: public domain. Taken from it: The lock with its cock, the trigger's guard, and that it is loaded from the muzzle.
- Changed: One barrel, and one gun made of the two. The barrel and the small parts of the lock are thicker than life.
- Guessed: The ramrod and its pipes, and the two bands round the barrel.

### Heap of branches in a stream's bed

`branch-heap`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it is a design of our own: a heap of dead branches that is somebody, its eyes, how it parts, and how it gets up and goes. The boughs are bare, and grown in the way the trees here are.

### Hell: a burnt farmyard

`hell-yard`. Pending Kaisa Langer's review. Jaan gave a preliminary yes to following farm buildings, without carved ornament.

- Vanatalo talu karjaõu ("tahr"), EVM N 264:18, Vahur Lindunen, 1979. Estonian Open Air Museum. [Source](https://www.muis.ee/museaalview/2918968) · Licence: none stated. Taken from it: Low log buildings of round logs with crossed corners, standing round a small yard with their doors to it.
- Vanatalo talu kolmerealine suletud õu: laut, sõiduvärav ja tare, EVM N 261:11, Leon-Hannes Paiken, 1979. Estonian Open Air Museum. [Source](https://www.muis.ee/museaalview/2910584) · Licence: none stated. Taken from it: Log buildings with their gables and long sides close together round a shut yard, one of them with its thatch gone and the poles bare.
- SUK127 117, Armas Otto Väisänen, 1912–1914. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:SUK127_117.jpg) · Licence: CC BY-SA 4.0. Taken from it: The way into a yard between two thatched log buildings, with a fence of poles.
- Kolhoosnik Veemaa katuse detailvaade, Serga k, Setumaa, ERM Fk 1214:106, Uudu Rips, 1952. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/712660) · Licence: CC BY 4.0. Taken from it: How a straw roof wears: straw in layers over poles, ragged at the edge, with crossed poles over the ridge.
- Burnt-out log cabin, Hin Cheslea, New Forest, Jim Champion, 2007. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Burnt-out_log_cabin,_Hin_Cheslea,_New_Forest_-_geograph.org.uk_-_375100.jpg) · Licence: CC BY-SA 2.0. Taken from it: Log walls that still stand when the fire has gone through them, black all over.
- Pinus radiata, fire burnt log, Polipoli, Maui, Forest and Kim Starr, 2007. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Starr-070908-9312-Pinus_radiata-fire_burnt_log-Polipoli-Maui_(24892988385).jpg) · Licence: CC BY 3.0 US. Taken from it: Charred wood: brown black with a grey sheen, cracked across the grain into blocks.
- Changed: The buildings are smaller and stand farther apart than round a real yard, so that the camera sees the spring and the door at the back. The front has only a low fence with a wide way in. They lean towards the spring by about seven degrees at the front and bend over more above. The burnt logs still carry whole roofs, which no fire leaves.
- Guessed: That hell is this farm, and all that is wrong with it: the lean, the light between the logs, the ash, the black spring with its split stones, the holes in the roofs, and how the water stirs. No reference shows it.

### Room in hell

`hell-room`. Pending Kaisa Langer's review. Jaan gave a preliminary yes to following farm buildings, without carved ornament.

- Tigase talu ahi, ERM EJ 14:10, Richard Indreko, 1924. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/624930) · Licence: CC BY-NC 4.0. Taken from it: The oven: a block of clay with stepped shoulders, a wide arched mouth, stones at its foot and no chimney.
- Setu ahi, ERM EJ 50:11, Viktor Reier, 1903. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/607319) · Licence: CC BY-NC 4.0. Taken from it: An oven that fills the corner of a room, as large as the people who use it.
- Burnt-out log cabin, Hin Cheslea, New Forest, Jim Champion, 2007. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Burnt-out_log_cabin,_Hin_Cheslea,_New_Forest_-_geograph.org.uk_-_375100.jpg) · Licence: CC BY-SA 2.0. Taken from it: Log walls that still stand when the fire has gone through them, black all over.
- Pinus radiata, fire burnt log, Polipoli, Maui, Forest and Kim Starr, 2007. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Starr-070908-9312-Pinus_radiata-fire_burnt_log-Polipoli-Maui_(24892988385).jpg) · Licence: CC BY 3.0 US. Taken from it: Charred wood: brown black with a grey sheen, cracked across the grain into blocks.
- Changed: The oven is taller and wider than its drawings, and its mouth is as large as a child. The walls in front and on the right are cut down to one log, and there is no ceiling.
- Guessed: The walls that lean in, the light between their logs and in the cracks of the oven, the floor of ash, the broken ends of beams, and the measures.

### Raw hide

`raw-hide`. Pending Kaisa Langer's review.

- Natural Bridge State Park (30337351644).jpg, vastateparksstaff, 2016. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Natural_Bridge_State_Park_(30337351644).jpg) · Licence: CC BY 2.0. Taken from it: The outline with the legs left on, the uneven edge, and the pale curled rim beside the hair.
- Fenster Rohhautfüllung Bajuwarenhof Kirchheim 2012-08-05.jpg, LepoRello, 2012. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Fenster_Rohhautf%C3%BCllung_Bajuwarenhof_Kirchheim_2012-08-05.jpg) · Licence: CC BY-SA 3.0. Taken from it: The pale yellow of the flesh side.
- Changed: The hide in the photograph is a deer's. This one is an ox's or a horse's, larger and thicker.
- Guessed: The whole bag: its seam, its wide stitches, the leg flaps left hanging from it, how a man lies in it, and how it is slit.

### Long forged nail

`long-nail`. Pending Kaisa Langer's review.

- Sepanael (AM _ 23153 A 498:111), maker not stated, undated. Eesti Ajaloomuuseum. [Source](https://www.muis.ee/museaalview/2321519) · Licence: none stated. Taken from it: The square tapering shank, the wide flat head beaten out over it, and how head and shank compare.
- Sepanael (AM _ 23153 A 498:128), maker not stated, undated. Eesti Ajaloomuuseum. [Source](https://www.muis.ee/museaalview/2320000) · Licence: none stated. Taken from it: The thin uneven rim of the head and the drawn-out point.
- Changed: About three times as long as the nail with a scale, and a little thicker for its length, so that it shows. Black from the forge rather than rusted.
- Guessed: How such a nail looked when new.

### Heavy iron ladle

`iron-ladle`. Pending Kaisa Langer's review.

- Kulp (AM _ 33014 A 808:484), maker not stated, undated. Eesti Ajaloomuuseum. [Source](https://www.muis.ee/museaalview/2334206) · Licence: public domain. Taken from it: The iron, the handle forged in one piece with a flat join to the bowl, and its end opened to a socket.
- kulp (AM _ 4801 E 741), maker not stated, 1851–1900. Eesti Ajaloomuuseum. [Source](https://www.muis.ee/museaalview/1975541) · Licence: public domain. Taken from it: The large, deep, oval bowl and the long curved handle.
- Changed: A wooden ladle's shape in iron, more than twice as long, with a handle as thick as a thumb.
- Guessed: The bowl, which is broken on the iron ladle, the tongue and rivets that hold it, and the size.

### Copper wire

`copper-wire`. Pending Kaisa Langer's review.

- Copper wire, 1 mm thick, 5.5 cm long.jpg, Hi-Res Images of Chemical Elements, 2010. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Copper_wire,_1_mm_thick,_5.5_cm_long.jpg) · Licence: CC BY 3.0. Taken from it: The half-dulled colour, and how the wire keeps the soft kinks it was bent in.
- Changed: About ten times as thick as the wire in the picture, so that it shows from afar.
- Guessed: The coil, the turns that hold it together, and the binding with its twisted ends. What it is bound round is not drawn: it goes round something 9 cm thick that stands upright.

### Fishing household by a lake, left empty

`lake-house`. Pending Kaisa Langer's review.

- Kolhoosnik Gorzubovi elamu ja kõrvalhooned, Toni k, Piirissaar, ERM Fk 1214:1107, Uudu Rips, 1955. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/706649) · Licence: CC BY 4.0. Taken from it: The whole row: a house, a lower link and a log outbuilding on one line, each roof a step below the last, the ridge the same way throughout, the lower link's roof running on down over its front, a chimney on the house, and long stakes leant against the end.
- Kolhoosnik Mertsina majapidamine, Eesti k, Piirissaar, ERM Fk 1214:1084, Uudu Rips, 1955. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/708557) · Licence: CC BY 4.0. Taken from it: The gate: broad boards laid flat, no handle outside, heavy posts, set between the house and the shed. Upright boards in the gables, and a hatch to the loft.
- Kaluri elamu, Piirissaar, ERM Fk 1214:1076, Uudu Rips, 1955. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/708402) · Licence: CC BY 4.0. Taken from it: Walls of round logs with their ends sticking out at the corners, shingles in uneven rows, and small windows of four panes in plain plank frames, close under the eaves.
- Kolhoosnik Mertsina "mõrraaida" seestvaade, Eesti k, Piirissaar, ERM Fk 1214:1091, Uudu Rips, 1955. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/706230) · Licence: CC BY 4.0. Taken from it: The net store: nets and gathered skeins of net hung from the beams, floats at their ends, a floor of planks.
- Kolhoosnik Mertsina "mõrraaida" seestvaade, Eesti k, Piirissaar, ERM Fk 1214:1092, Uudu Rips, 1955. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/706231) · Licence: CC BY 4.0. Taken from it: The trap's hoops of thin bent wood with net round them.
- Changed: Larger than the houses in the pictures, all of it in length. The gate has two leaves that open inwards, and stands under the eaves of the covered yard's roof: the one in the picture stands in an open wall, with a little board roof of its own. The outbuilding is a closed net store of logs. The covered yard has a board roof of its own. The nets have a few big meshes of thick thread, so that they show from far off.
- Guessed: The rooms and the way through them: from the gate into the covered yard, from there to the back room and on to the kitchen, and across to the net store. The stove, the benches, the shelf and the pegs. The long iron hinges on the gate. The trap laid out by itself. The measures.

### Landing stage of planks

`jetty`. Pending Kaisa Langer's review.

- Vene sadamas Varnja rannas, T. - Maarja khk, ERM Fk 606:17, Gustav Ränk, 1931. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/642126) · Licence: CC BY-NC 4.0. Taken from it: A few broad planks laid along it, a round pole at each edge, logs across under them, and posts that stand up past the deck where a boat is tied.
- Changed: Wider than the jetty in the picture, which is three planks across, and shorter.
- Guessed: How it stands on its posts below the deck, the way up from the shore with its slats, the rope bindings and the measures.

### Nets hung to dry on poles

`net-poles`. Pending Kaisa Langer's review.

- Võrkude kuivatamine, Piirissaar, ERM Fk 1214:1102, Uudu Rips, 1955. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/706524) · Licence: CC BY 4.0. Taken from it: Thin unequal poles in a row, the net tied up at each and hanging in a deep bow between them, floats along its upper line, its foot lying along the ground.
- Õuevaade, kuivatatakse sibulaid, Eesti k, Piirissaar, ERM Fk 1214:1093, Uudu Rips, 1955. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/706232) · Licence: CC BY 4.0. Taken from it: The knotted meshes seen from close by, standing on their corners, and how a hanging net falls in folds.
- Changed: One short row of five poles. The meshes are several times too large and the thread too thick, so that the net shows from far off and one still sees through it.
- Guessed: The stones at the poles' feet and along the lower line, the shape of the floats, and the measures.

### Old willow, its feet in the water

`old-willow`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it: a willow of the common kind along a lake's shore, leaning out from the bank, late in the year with few leaves left.

### Smithy far off, its door lit

`far-smithy`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: It is the long log smithy of the buildings to walk into, drawn as plainly as something seen from fifty metres off needs, to the same measures: its log walls on stones, its hipped roof with a small gable at the top, its chimney, its doorway full of light between two posts, and its smoke, which goes straight up as on a still evening. The knoll under it is its own, to stand on sloping ground.

### Five pebbles that hop

`five-pebbles`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it: they lie loose on ground that is knocked on from below.

### Light from a window on snow

`window-light`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: How far it reaches and how soft it is.

### Light from an open door on its porch and steps

`door-light`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: How far it reaches and how soft it is.

### Light from an open door on the snow before its steps

`door-light-snow`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: How far it reaches and how soft it is.

### Light through a doorway on a floor

`floor-light`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: How far it reaches and how soft it is.

### Manor house

`manor-house`. Pending Kaisa Langer's review.

- Räpina mõisa peahoone (EAA.5238.1.598.24), maker not stated, undated. National Archives of Estonia. [Source](https://ajapaik.ee/photo/595342/rapina-moisa-peahoone/) · Licence: copyright not evaluated. Taken from it: The front: a tall middle under a gable on four columns, a half-round window in the gable, lower wings with even rows of tall windows, a low roof of seamed sheet metal, chimneys and downpipes.
- Changed: Much smaller, about 21 m long with its eaves. The columns and windows are fewer and thicker than on so small a house, so that they show from afar. Nothing is behind the front door but a step's depth of dark.
- Guessed: The colours, since the photograph is grey. The cracks, the patches of bare brick, the stain under the gutter and the shutter that hangs. The back and the ends, and which windows are lit at night.

### Lord's room

`manor-room`. Pending Kaisa Langer's review.

- Palmse manor, interior.JPG, Ivo Kruusamägi, 2008. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Palmse_manor,_interior.JPG) · Licence: CC BY-SA 3.0. Taken from it: The plain dark red walls, the grey-green skirting, the white moulding under the ceiling, the deep pale window openings and the plank floor.
- Changed: Smaller, and emptied of its furniture and pictures, so that a level can furnish it. Nothing is made beyond the windows. Cut away in front and on the right.
- Guessed: The tiled stove, its size and its corner. The doors: where they are, and their panels.

### Manor kitchen

`manor-kitchen`. Pending Kaisa Langer's review.

- Palmse manor house - kitchen.JPG, Pudelek (Marcin Szala), 2011. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Palmse_manor_house_-_kitchen.JPG) · Licence: CC BY-SA 3.0. Taken from it: The raised hearth on arches, the hood on posts over it, and the grate.
- Palmse gutshaus kueche.jpg, Jörg Rittmeister, 2009. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Palmse_gutshaus_kueche.jpg) · Licence: CC BY-SA 3.0. Taken from it: The dresser, the shelf, the copper pans and the stone slabs.
- Palmse mõisaköök.JPG, Kärt Urman, 2013. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Palmse_m%C3%B5isak%C3%B6%C3%B6k.JPG) · Licence: CC BY-SA 3.0. Taken from it: The white vault and the small window high in the wall.
- Changed: Put together from three views of one kitchen, and smaller. The vault covers only the back half, so that the room can be looked into. Fewer pans than there are, and larger.
- Guessed: The dresser's doors, since the photographs show a museum's furnishing. The door on the right. How the flue goes into the vault.

### Mill dam with a beam over its gate

`mill-dam`. Pending Kaisa Langer's review.

- WMEE-exp2019-(036) Kaugu veski, Ivo Kruusamägi, 2019. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:WMEE-exp2019-%28036%29_Kaugu_veski.jpg) · Licence: CC BY-SA 4.0. Taken from it: The row of square posts, no two of a height or a colour, the panel of two or three planks in each bay with a thinner stem up its middle, and the bridge of long logs behind them.
- Pillilän vesimyllyn ja pärehöylän patolaitteita 1928 (KK2102-133), Toivo Kaukoranta, 1928. Finnish Heritage Agency, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Pillil%C3%A4n_vesimyllyn_ja_p%C3%A4reh%C3%B6yl%C3%A4n_patolaitteita_1928_%28KK2102-133%29.tif) · Licence: CC BY 4.0. Taken from it: The long logs laid along the waterline and held by short stakes.
- Karmenkynna 2, Zejo, 2011. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Karmenkynna_2.jpg) · Licence: CC0. Taken from it: The long pole over a tall post by a small mill's water, to lift its gate with.
- Changed: Three openings and not seven, its pillars of logs and earth and not of concrete, and all of it lower, for a child.
- Guessed: The beam: gates lifted by one like a well's sweep are told of at small mills in Sweden and Norway, and no Estonian source for one was found. The narrow gate, the stone tied on it, the fork and the measures.

### Old millstone in the grass

`old-millstone`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it: it was made without a picture, as an old upper stone is known to look, dished, furrowed and split.

### Mill pond

`mill-pond`. Pending Kaisa Langer's review.

- WMEE-exp2019-(036) Kaugu veski, Ivo Kruusamägi, 2019. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:WMEE-exp2019-%28036%29_Kaugu_veski.jpg) · Licence: CC BY-SA 4.0. Taken from it: The pond widest by the dam, its still brown water, the worn near bank with short grass, and sedge in loose patches near the gates.
- SUK127 147, Armas Otto Väisänen, 1912. Finnish Heritage Agency, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:SUK127_147.jpg) · Licence: CC BY-SA 4.0. Taken from it: The low far edge with loose field stones at the waterline, and grass and sedge that run straight into the water.
- Patshkovka (Patškovka) org ja küla Petseri lähistel, Carl Sarap, 1939. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Patshkovka_%28Pat%C5%A1kovka%29_org_ja_k%C3%BCla_Petseri_l%C3%A4histel.jpg) · Licence: Public domain. Taken from it: The brook that comes to it in bends through grazed turf.
- Changed: Far smaller than a real mill's pond, for the whole of it to be seen at once.
- Guessed: That it is someone in disguise: the six stones on its near side, the eyes under its water, and what lies in its mud.

### Old devil, a heap of dead branches

`old-devil`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Changed: Nothing.
- Guessed: All of it: a design of our own. It is a heap of dead branches with moss, roots and earth in it, two pale eyes and a gap like a mouth. It has no body, clothes or horns, and nothing Seto or Orthodox.

### Baking oven

`baking-oven`. Pending Kaisa Langer's review.

- Kusta talu, rehetoaahi, ERM EJ 73:30, Ilmar Linnat, 1936. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/611402) · Licence: CC BY-NC 4.0. Taken from it: The block in section: thick clay with round shoulders and a top a little higher in the middle, and a hollow nearly as deep as the block, higher than its mouth, its floor low and run out over a sill.
- Wilsum - Am Mühlenteich - Mühlenhof Schoneveld (DMT) - Backhaus in 01 ies.jpg, Frank Vincentz, uploaded 2019. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Wilsum_-_Am_M%C3%BChlenteich_-_M%C3%BChlenhof_Schoneveld_(DMT)_-_Backhaus_in_01_ies.jpg) · Licence: CC BY-SA 3.0. Taken from it: The flue that goes up to the ceiling right over the mouth, and the soot between them.
- Wilsum - Am Mühlenteich - Mühlenhof Schoneveld (DMT) - Backhaus in 03 ies.jpg, Frank Vincentz, uploaded 2019. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Wilsum_-_Am_M%C3%BChlenteich_-_M%C3%BChlenhof_Schoneveld_(DMT)_-_Backhaus_in_03_ies.jpg) · Licence: CC BY-SA 3.0. Taken from it: The mouth: a wide low arch of bricks on edge, black with soot, and a floor of flat bricks that comes out to the lip, paler than what is round it.
- Ahjusuu saunaesikus, ERM EJ 328:9, Erika Pedak, 1974. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/712313) · Licence: CC BY-NC 4.0. Taken from it: The loose board: arched as the mouth is, with one grip in its middle, leaning beside a mouth that is close to the floor.
- Changed: One plain oven out of three, smaller than a farm's. Its floor is far lower than in any real one, at 24 cm, so that a peel on low blocks slides in level. The flue is square and as bare as the block, without the ledge and the brickwork of the one in the photograph. The board is of two pieces, and has a wooden bar for a grip.
- Guessed: All its measures, the clay over the bricks, how the board leans, and how the fire lies on one side. The red inside and the light round the board are a design.

### Great pit

`great-pit`. Pending Kaisa Langer's review.

- A close-up of Pit, Thamizhpparithi Maari, 2012. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:A_close-up_of_Pit.JPG) · Licence: CC BY-SA 3.0. Taken from it: Straight-cut sides and square corners, a crumbled edge, layers of different earth, and heaps of what was dug out right beside it.
- Chuchelský háj, jáma (01), ŠJů, 2015. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Chuchelsk%C3%BD_h%C3%A1j,_j%C3%A1ma_(01).jpg) · Licence: CC BY 4.0. Taken from it: Dark soil and cut roots at the lip, and how fast it gets dark below.
- Piusa River sandstone walls, Porbóllett, 2017. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Piusa_River_sandstone_walls.jpg) · Licence: CC BY-SA 4.0. Taken from it: The yellow and red of the deeper layers.
- Changed: Deeper than the dug pit photographed, 3.5 m, and its layers stand clearer apart. The heaps are smaller than what came out of it would make, so that the pit can be seen past them. They lie left of it and behind it, and the house belongs to its right.
- Guessed: Its size, and the whole of its cover: eleven poles, a thin layer of earth strewn with straw and pulled grass, and how it goes in at the middle. The cover holds nobody. It has no body in any state, so the level decides what happens to whoever steps on it. Nobody can climb out of the pit without help.

### Pond that opens a way over

`opening-pond`. Pending Kaisa Langer's review.

- SUK127 147, Armas Otto Väisänen, 1912. Finnish Heritage Agency, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:SUK127_147.jpg) · Licence: CC BY-SA 4.0. Taken from it: Dark still water just under a low bank, with field stones lying along the far side.
- Sika küla 2023, Minnekon, 2023. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Sika_k%C3%BCla_2023.jpg) · Licence: CC BY-SA 4.0. Taken from it: A small village pond's shape, with grass right down to the water.
- Juba küla, Võrumaa - panoramio, urmasr, 2011. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Juba_k%C3%BCla,_V%C3%B5rumaa_-_panoramio.jpg) · Licence: CC BY 3.0. Taken from it: A pond nearly empty: steep dark mud under the turf, and the last water low in the middle.
- Tarvastu paistiik udusel Kolletamispäeval., Olemiku, 2013. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Tarvastu_paistiik_udusel_Kolletamisp%C3%A4eval..JPG) · Licence: CC BY-SA 3.0. Taken from it: Reeds and bulrushes in clumps on the bank, with gaps between them.
- Changed: Much smaller than the ponds photographed, with its reeds at the back only, so that they hide nobody.
- Guessed: That its banks rise and lean in like lips, how they give way, and the way over they leave. No picture shows it. The measures.

### Poor farmhouse room, and the same mended

`poor-room`. Pending Kaisa Langer's review.

- Toavaade: laud, toolid ja voodi, Setumaa, ERM Fk 1194:150, Uudu Rips, 1953. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/717477) · Licence: CC BY 4.0. Taken from it: Bare log walls with dark open joints between the logs, their faces pale, and wide floorboards with worn knots.
- Sautare seest "Anomanulk", Vilo k, Taarka Kivisaare (ERM Fk 444:3), Ilmari Manninen, 1924. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/653180) · Licence: CC BY 4.0. Taken from it: The bare room of a poor Seto house: an uneven earthen floor, and low walls of flattened logs.
- Sautare väljast, Vilo k, Taarka Kivisaare (ERM Fk 444:1), Ilmari Manninen, 1924. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/653178) · Licence: CC BY 4.0. Taken from it: How snow lies in the joints between the logs of a wall.
- Changed: A quarter of the partition's boards stand as high as a man and the rest are broken off at 0.7 to 1 m, so that they don't hide the room from above. The gaps between the logs are 7 to 9 cm, wider than any such wall had, so that they show. The walls that face the camera are cut low.
- Guessed: The partition, the rotten logs, the snow that has blown in, and all of how the room is mended, which is a wonder.

### Loose shutter on a small window

`loose-shutter`. Pending Kaisa Langer's review.

- Leedri küla Roosi talu rehemaja aken (EVM F 27:2), K. Tihase, 1958. Eesti Vabaõhumuuseum. [Source](https://www.muis.ee/museaalview/2557938) · Licence: CC BY 4.0. Taken from it: A nearly square shutter of upright boards on two battens, on short iron hinges between two wide jambs let into the logs.
- Aknaluuk. (MF _ 13:15 E 8:15), maker not stated, undated. Mõniste Talurahvamuuseum. [Source](https://www.muis.ee/museaalview/457160) · Licence: rights not determined. Taken from it: Three boards of unlike width, 3 cm thick.
- Ukse kinnitamine. Pöör ukse ees (ERM EJ 6:11), Juhan Vasar, 1923. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/617492) · Licence: CC BY-NC 4.0. Taken from it: The turn-button from Vaslamäe in Setomaa: a thick block about 20 cm long with blunt ends, on a fat peg through its middle.
- Changed: Smaller than either shutter, at a height for a child, and swinging into the room. The turn-button is a door's.
- Guessed: That a window of a poor house here had a shutter and no glass, and that it hung inside.

### Table for one, and for five

`long-table`. Pending Kaisa Langer's review.

- Toavaade: laud, toolid ja voodi, Setumaa, ERM Fk 1194:150, Uudu Rips, 1953. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/717477) · Licence: CC BY 4.0. Taken from it: The table: a top of a few lengthwise boards that stands out over an apron, on squared legs that thin towards the floor.
- Changed: Lower and narrower than a farm table, so that a child sees over it. Three lengths of table slide out of the first, one out of another.
- Guessed: The measures, and how it grows, which is a wonder.

### Low bed of boards with straw and a sheepskin

`bed-low`. Pending Kaisa Langer's review.

- Sautare seest, ahju külg ja labasäng, Vilo k, Taarka Kivisaare t (ERM Fk 444:4), Ilmari Manninen, 1924. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/653181) · Licence: CC BY 4.0. Taken from it: A low bunk of one thick hewn plank, with sacks and bundles on it for bedding.
- Toavaade: laud, toolid ja voodi, Setumaa, ERM Fk 1194:150, Uudu Rips, 1953. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/717477) · Licence: CC BY 4.0. Taken from it: A plank for the bed's side, between posts.
- Changed: It stands by itself. In the photograph the bunk is built in beside the oven.
- Guessed: The straw, the sheepskin and the measures.

### Low shelf, open at one end

`low-shelf`. Pending Kaisa Langer's review.

- Sautare seest "Anomanulk", Vilo k, Taarka Kivisaare (ERM Fk 444:3), Ilmari Manninen, 1924. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/653180) · Licence: CC BY 4.0. Taken from it: Plain boards for bowls, one over another, let into a broad board at the end.
- Changed: It stands on the floor, low enough for a child, where the one in the photograph hangs on the wall.
- Guessed: Its open end, and the measures.

### Bench for a long table

`long-bench`. Pending Kaisa Langer's review.

- Toavaade: laud, toolid ja voodi, Setumaa, ERM Fk 1194:150, Uudu Rips, 1953. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/717477) · Licence: CC BY 4.0. Taken from it: The bench: one plank, four squared legs splayed both ways and let through the seat, their ends showing on top.
- Changed: Longer, for three who sit side by side with room between them.
- Guessed: The measures.

### Door frame and gallery of the farmhouse, in the light from the snow

`farmhouse-doorway`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it, to fit the house's doorway: the frame is paler and broader than such a door had, so that the way out shows from above, and how far the snow's light reaches in.

### Shut door of the farmhouse, cut low

`farmhouse-door-low`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it: plain boards, as the house's own door has.

### Snow trodden to a slope before a gallery

`trodden-bank`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it: a slope that a child walks up from the front and from both sides.

### Firelight from the farmhouse's open door, over its gallery and the snow

`farmhouse-door-fire`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: How far it reaches and how soft it is.

### Light from the snow in at the farmhouse's open door

`farmhouse-door-snowlight`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: How far it reaches and how soft it is.

### Light in the two windows of the farmhouse

`farmhouse-panes`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Changed: They fit the sashes of the catalogue's farmhouse.
- Guessed: How bright they are.

### Plank door with a wooden latch

`latch-door`. Pending Kaisa Langer's review.

- Hiidlaste rändpüügimaja, eluruumi- ja esikuvahelise ukse puust link ja käepide (EVM F 91:26), Olimpi Korzjukov, Juta Saron, 1967. Eesti Vabaõhumuuseum. [Source](https://www.muis.ee/museaalview/3065124) · Licence: CC BY 4.0. Taken from it: A flat wooden bar that turns on a round peg at its broad end, its free end held behind a bent staple, a small peg to lift it by, one under it to rest on, and an upright stick for a handle over it.
- Changed: The latch sits at 1.05 m, where a child reaches it, and its bar is a third larger than the one in the photograph.
- Guessed: That a Seto house's front door had such a latch: the photograph is of an inner door from Hiiumaa. The snow.

### Panes for a house with two rooms, those of one room lit

`rich-windows`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Changed: They fit the sashes of the catalogue's house, whose panes are open.
- Guessed: How bright they are.

### Dark hump with a pair of eyes

`night-devil`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it is a design of our own: a shape by the road that could be a stump or a haycock, and a pair of pale eyes. The eyes are the only sign of what it is.

### Print of a huge right foot

`giant-footprint`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it is a design of our own: a heel, an arch, a tread and four toes that run out thin like roots, 1.8 m long, darkened into whatever ground it lies on, with a low rim pushed up round it and a few snapped twigs trodden in.

### Print of a huge left foot

`giant-footprint-left`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it is a design of our own: a heel, an arch, a tread and four toes that run out thin like roots, 1.8 m long, darkened into whatever ground it lies on, with a low rim pushed up round it and a few snapped twigs trodden in.

### Five posts to tie horses to

`hitching-posts`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it: five round posts dug in by hand before a smithy, no two of a height nor quite upright, grey and split, and worn round near the top.

### Long fence of poles

`pole-fence`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it: nine panes, each of two thin trunks tied to sharpened posts with their ends past them, on one side and on the other in turn, none quite level.

### Short fence of poles

`pole-fence-short`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it: three panes of the long fence of poles.

### Stone to sit or kneel on

`stone-seat`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it: a field stone of the common kind, rounded by ice, grown in at the foot, in the two heights a level needs.

### Broad pale stone with a level top

`flat-stone`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it: a field stone of the common kind, broken by ice and split level across its top, with no moss or lichen on it.

### Robbers' forest house

`robbers-house`. Pending Kaisa Langer's review. Jaan gave a preliminary yes to following farm buildings, without carved ornament.

- Petseri linn, laut ja ait, ERM EJ 126:32, Nikolai Jasnetsky, 1939. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/661682) · Licence: CC BY-NC 4.0. Taken from it: The whole front: a gallery along the long side on beams that run out of the wall, a plank door behind it, a steep open stair to one end, a full wall of logs above, and top logs that stick out to carry the eaves.
- Rõduga ait Laanbergi talus, Voki-Tamme k, Vastseliina khk, ERM Fk 828:34, Gustav Ränk, 1938. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/685735) · Licence: CC BY 4.0. Taken from it: The stair: two thick planks on edge, with plank treads let into them. The field stones under the lowest logs.
- Rõduga ait, Alumiste t, Änniksaare k, Torma khk, ERM Fk 836:67, Gustav Ränk, 1939. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/682250) · Licence: CC BY 4.0. Taken from it: How high the upper door is over the ground, its broad frame, and logs stacked under the gallery.
- Rõduga ait, Alumiste t, Änniksaare k, Torma khk, ERM Fk 836:70, Gustav Ränk, 1939. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/682253) · Licence: CC BY 4.0. Taken from it: The gallery from close by: its floor of long boards, the log at its edge, and the door's planks between thick posts.
- Rõduga ait, ERM EJ 50:63, Viktor Reier, 1903. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/607893) · Licence: CC BY-NC 4.0. Taken from it: The thatched roof with its log gable. Not the carved rail.
- Trossi talu aida õlgkatuse konstruktsioon, ERM EJ 214:20, Hugo Kajara, 1960. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/680917) · Licence: CC BY-NC 4.0. Taken from it: How the thatch lies: straw in stepped courses on poles, the eave cut straight. The door's long hinges.
- Vanatalo talu, aida vasak esinurk (koerakaelatehnikas), EVM N 264:42, Vahur Lindunen, 1979. Estonian Open Air Museum. [Source](https://www.muis.ee/museaalview/2919736) · Licence: none stated. Taken from it: The corner: round logs notched over each other, with their ends sticking out.
- Tigase talu ahi, ERM EJ 14:10, Richard Indreko, 1924. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/624930) · Licence: CC BY-NC 4.0. Taken from it: The oven: a block of clay with stepped shoulders, a wide deep arched mouth, stones at its foot and no chimney.
- Changed: A granary made into a house: longer and taller than any of them, with no door below, and a plain rail of poles for the carved one. The stair is less steep and has more treads, so that a child can walk up it. The oven is smaller than its drawing.
- Guessed: The upper floor as a dwelling: an entry between two rooms, as farmhouses have, its benches, the loft over the entry and the ladder to it. The small windows and the smoke hole. That the stair is drawn up, and stood along the rail. The poles that cross over the ridge. The measures.

### Sack big enough for a man

`man-sack`. Pending Kaisa Langer's review.

- viljakott (ERM A 633:100), maker not stated, about 1896–1897. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/499538) · Licence: public domain. Taken from it: The coarse brown cloth, the plain tube with its bottom sewn shut, and the raw edge at the mouth.
- Telgedel kootud takune viljakott (ERM Fk 3010:38), Nele Tammeaid, 2012. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/3162304) · Licence: CC BY 4.0. Taken from it: How a sack of tow hangs and folds, and its size beside a door.
- Changed: Larger than the grain sack, which is 143 cm by 70 cm, and without its letters and patches.
- Guessed: How a man crouches in it, how it is tied, and how it stands open.

### Rope

`rope`. Pending Kaisa Langer's review.

- köis (ERM A 562:169), maker not stated, undated. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/468335) · Licence: public domain. Taken from it: The thick strands and how steeply they wind, the loose coil, and an end taken round it.
- Changed: Hemp instead of bast, and three strands. Its frayed ends are left out.
- Guessed: The loop to stand in, and how it is bound.

### Chaff basket

`chaff-basket`. Pending Kaisa Langer's review.

- Aganakorv (AT _ 261 E 6:3), maker not stated, undated. A.H. Tammsaare Muuseum Vargamäel. [Source](https://www.muis.ee/museaalview/3425236) · Licence: public domain. Taken from it: The oval, the round bottom, the splints woven round upright ribs, and the thick bound rim.
- Changed: Two thirds of its size, which is 91 cm by 67 cm and 43 cm high, and more even.
- Guessed: The two bow handles.

### Scar of sand and sandstone

`sand-scar`. Pending Kaisa Langer's review.

- Makõ sandstone wall in Piusa River Valley Landscape Reserve, Toomas Tsamoot, 2009. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Makõ_sandstone_wall_in_Piusa_River_Valley_Landscape_Reserve_-_panoramio.jpg) · Licence: CC BY 3.0. Taken from it: The level beds of pale, yellow and pink stone, each thickening and thinning by itself, the hard ones standing out, and the upright cracks.
- Kilátás a Piusa-folyóra, Porbóllett, 2017. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Kil%C3%A1t%C3%A1s_a_Piusa-foly%C3%B3ra.jpg) · Licence: CC BY-SA 4.0. Taken from it: Bare roots and loose sand at the top edge.
- Changed: Low and small beside the walls photographed: 3 m at its highest, and 9 m long. It runs out into the slope at one end.
- Guessed: That a ravine's side shows its beds like this. The loose sand along its foot.

### Broken edge of a stream's bank

`torn-bank`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it: sods of uneven length that hang over a sandy bank a metre high, worn through where a road's wheels went, with some fallen into the bed. The bank is to +x, its bed to -x, and its two ends go back into the ground.

### Bench that finds room for six

`seat-for-six`. Pending Kaisa Langer's review.

- Toavaade: laud, toolid ja voodi, Setumaa, ERM Fk 1194:150, Uudu Rips, 1953. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/717477) · Licence: CC BY 4.0. Taken from it: The bench: one plank, four squared legs splayed both ways and let through the seat, their ends showing on top.
- Kala talu mõtsu pink ja pingi jalg, ERM EJ 14:64, Richard Indreko, 1924. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/622206) · Licence: CC BY-NC 4.0. Taken from it: Wood that opens along its grain, for the way it breaks.
- Changed: Deeper and thicker than the bench photographed, with a batten under the seat at each pair of legs.
- Guessed: That it is someone in disguise: that it grows, rattles, breaks into planks, that these make a mouth, and how it breaks for good. The measures.

### Shore of a lake like a sea

`lake-shore`. Pending Kaisa Langer's review.

- Kunest Peipus, Zariecki, 2017. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Kunest_Peipus.jpg) · Licence: CC BY-SA 4.0. Taken from it: Reddish boulders and dark ones where the waves turn, brown grey water with a few short white crests, and sand that is dark where it is wet.
- Beach of Peipsi lake, Estonia, KalervoK, 2017. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Beach_of_Peipsi_lake,_Estonia_.JPG) · Licence: CC BY-SA 4.0. Taken from it: The colour of dry sand, trodden into hollows, tall thin grass creeping out on it, and water to the horizon.
- Kallaste rannik, Ivo Kruusamägi, 2010. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Kallaste_rannik.JPG) · Licence: CC BY-SA 3.0. Taken from it: How big boulders lie in heaps with small ones between them, some out in the shallows by themselves.
- Fotopostkaart. Aurulaev "Taara" Peipsi järvel, MM F 557/33, Brachmann, as written on the picture, 1913–1935. Estonian Maritime Museum. [Source](https://www.muis.ee/museaalview/139654) · Licence: none stated. Taken from it: The risen sea: row behind row, white and torn where a wave breaks, with dark water between.
- Changed: Everything is closer together than on the lake: the sand is four metres wide and the water six, and it ends in a straight line for a level's mist to close. The water comes level with the ground round the place at both ends and far out. Reed, grass and boulders lie close to each other that the pictures show on different shores.
- Guessed: The sea that rises: how high it comes, and that it stops at the grass. The line of washed-up reed. In play she wades up to her waist and no further. The risen water is a wall to her, not water to swim in, since a level's water is the same in every state.

### Horse's skull

`horse-skull`. Pending Kaisa Langer's review.

- Crâne cheval.jpg, Vassil, 2007. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Cr%C3%A2ne_cheval.jpg) · Licence: public domain. Taken from it: The side view: the long face, the gap between front and cheek teeth, the eye's ring, the deep jaw.
- Description iconographique comparée du squelette et du système dentaire des mammifères récents et fossiles (Equus ferus caballus skull).jpg, Henri-Marie Ducrotay de Blainville, 1839. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Description_iconographique_compar%C3%A9e_du_squelette_et_du_syst%C3%A8me_dentaire_des_mammif%C3%A8res_r%C3%A9cents_et_fossiles_(Equus_ferus_caballus_skull).jpg) · Licence: public domain. Taken from it: How wide it is from above, and the arch behind the eye.
- Changed: Thin edges are thicker than in bone, small openings and seams are left out, and the sockets are dark.
- Guessed: That they are clean bone, how they rise and how wide they gape. Its measures are a middling horse's.

### Cow's skull

`cow-skull`. Pending Kaisa Langer's review.

- Bos taurus skull.png, unknown, F. A. Brockhaus, before 1911. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Bos_taurus_skull.png) · Licence: public domain. Taken from it: The side view: jaw, teeth, eye, and how the horn stands at the back.
- Bos primigenius f. taurus - cranium 3.jpg, MAKY.OREL, 2019. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Bos_primigenius_f._taurus_-_cranium_3.jpg) · Licence: CC0. Taken from it: The broad flat forehead, the eyes at its sides, and the forked front of the nose.
- Changed: Short horns, set on. Thin edges are thicker than in bone, small openings and seams are left out, and the sockets are dark.
- Guessed: That they are clean bone, how they rise and how wide they gape. The shape of the horns: Estonian cows of the time had horns or none. The measures are a small cow's.

### Rooster's skull

`rooster-skull`. Pending Kaisa Langer's review.

- BirdSkull.png, C. William Beebe, 1906. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:BirdSkull.png) · Licence: public domain. Taken from it: A fowl's skull from the side: the great eye, the round braincase, the thin bar of the cheek, the beak and the lower jaw.
- Changed: Two and a half times as large as life, so that it can be seen. The thin bones are thicker, the nostril is smaller and the beak keeps its horn. A comb is not bone, so there is none.
- Guessed: That they are clean bone, how they rise and how wide they gape. How wide it is: the drawing shows only its side.

### Sluice with a long beam

`sluice-beam`. Pending Kaisa Langer's review.

- Kooguga kaev Rudolf Tobiase majamuuseumis, vaade kirdest, Ulla Kadakas, 2023. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:2023-04-21_kooguga_kaev_Rudolf_Tobiase_majamuuseumis,_vaade_kirdest.jpg) · Licence: CC BY-SA 4.0. Taken from it: The well sweep: a long pole that thins towards the end that lifts, pinned in the top of one post.
- Aegna well.jpg, Mmh, 2006. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Aegna_well.jpg) · Licence: CC BY-SA 3.0. Taken from it: The post that is a tree with its own fork.
- Changed: Laid nearly level, much lower than a well's sweep, and its heavy end left without a weight, for a child's to be enough.
- Guessed: That a sluice was ever worked like a well. The gate, its frame and the dam were made without a picture, and so was the rope over the beam's end, which lifts the gate twice as far as the beam rises. The measures.

### Tin lantern with a lit candle

`tin-lantern`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Changed: Nothing.
- Guessed: All of it: a design of our own, after the lantern that hangs in the log smithy. A lantern with a glass suits 1900 and later.

### Tin lantern on a peg in a wall

`wall-lantern`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Changed: Nothing.
- Guessed: All of it: a design of our own, after the lantern that hangs in the log smithy. A lantern with a glass suits 1900 and later.

### Long nail struck into a block

`nail-in-wood`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Changed: Nothing.
- Guessed: That it stands in a block. The nail itself is the long forged nail.

### Old crooked ash over a lane, in snow

`old-ash-snow`. Pending Kaisa Langer's review.

- File:Jesion wyniosły w Bobrownikach Śląskich (2).jpg, PanRedaktor, 2019. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Jesion_wynios%C5%82y_w_Bobrownikach_%C5%9Al%C4%85skich_(2).jpg) · Licence: CC BY-SA 4.0. Taken from it: An old ash in winter: a trunk that divides low into bent limbs, an open crown, and thick twigs that turn up.
- File:20171209Fraxinus excelsior1.jpg, AnRo0002, 2017. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:20171209Fraxinus_excelsior1.jpg) · Licence: CC0. Taken from it: How a young ash's lower branches arch down and turn up again, and its grey bark.
- File:Orchard - Flickr - ms.Tea.jpg, tracy ducasse from Massachusetts, usa, 2005. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Orchard_-_Flickr_-_ms.Tea.jpg) · Licence: CC BY 2.0. Taken from it: How snow lies along the top of bare branches and leaves their undersides dark.
- Changed: Bent over much further than the trees photographed, lower, and with fewer and thicker twigs, so that they show from far off.
- Guessed: Its lean, its two forks, its roots and their hollows. The rail and the stones that hold its foot.

### Old crooked ash beside a lane, in snow, with a hollow for a fire between its roots

`ash-by-the-lane-snow`. Pending Kaisa Langer's review.

- File:Jesion wyniosły w Bobrownikach Śląskich (2).jpg, PanRedaktor, 2019. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Jesion_wynios%C5%82y_w_Bobrownikach_%C5%9Al%C4%85skich_(2).jpg) · Licence: CC BY-SA 4.0. Taken from it: An old ash in winter: a trunk that divides low into bent limbs, an open crown, and thick twigs that turn up.
- File:20171209Fraxinus excelsior1.jpg, AnRo0002, 2017. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:20171209Fraxinus_excelsior1.jpg) · Licence: CC0. Taken from it: How a young ash's lower branches arch down and turn up again, and its grey bark.
- File:Orchard - Flickr - ms.Tea.jpg, tracy ducasse from Massachusetts, usa, 2005. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Orchard_-_Flickr_-_ms.Tea.jpg) · Licence: CC BY 2.0. Taken from it: How snow lies along the top of bare branches and leaves their undersides dark.
- Changed: Bent over further than the trees photographed, lower, and with fewer and thicker twigs, so that they show from far off.
- Guessed: Its lean, its forks and its roots, with the hollow between two of them.

### Spruce bent under snow

`snowy-spruce`. Pending Kaisa Langer's review.

- File:Lumine Mädara mets.jpg, Karl Adami, 2016. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Lumine_M%C3%A4dara_mets.jpg) · Licence: CC BY-SA 4.0. Taken from it: The outline: a narrow tree whose boughs hang under thick separate pads of snow, with dark needles showing beneath each.
- Changed: Fewer and larger boughs than a real tree has, so that it can be repeated.
- Guessed: Its height.

### Birch white with frost

`snowy-birch`. Pending Kaisa Langer's review.

- File:Haanja looduspark 2014 11 02.jpg, Vaido Otsar, 2014. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Haanja_looduspark_2014_11_02.jpg) · Licence: CC BY-SA 4.0. Taken from it: Birches in hoar frost: twigs hanging in white plumes from branches that bend over.
- Changed: Fewer and thicker twigs than a real tree has, so that they show from far off and it can be repeated.
- Guessed: Its height and the bend of its trunk.

### Snow on the ground, with a trodden path

`snow-ground`. Pending Kaisa Langer's review.

- File:Saaremaa mets.JPG, Karin Tein, 2010. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Saaremaa_mets.JPG) · Licence: CC BY-SA 3.0. Taken from it: A path pressed into snow: smooth, a little sunk, bluer than the snow beside it, with a low rim.
- File:Lumine Mädara mets.jpg, Karl Adami, 2016. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Lumine_M%C3%A4dara_mets.jpg) · Licence: CC BY-SA 4.0. Taken from it: How snow lies in soft uneven heaps on a forest floor.
- Changed: Thinner than in the pictures, since it lies on ground that is walked on as if it weren't there.
- Guessed: Its drifts, its footprints and its ragged edge.

### Snowdrift against a wall

`snow-drift`. Pending Kaisa Langer's review.

- File:Lumine Mädara mets.jpg, Karl Adami, 2016. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Lumine_M%C3%A4dara_mets.jpg) · Licence: CC BY-SA 4.0. Taken from it: How snow lies in soft uneven heaps.
- Changed: Cut straight at its back, to stand against a wall.
- Guessed: Its shape. No source shows a drift against a wall.

### Small lake steamer

`steamer`. Pending Kaisa Langer's review.

- Aurulaev "Taara", MM F 1614/51, maker not stated, about 1913–1930. Eesti Meremuuseum. [Source](https://www.muis.ee/museaalview/154446) · Licence: none stated. Taken from it: The outline: a long low hull, a bow that rises and a round stern that hangs over the water, a rubbing strake along the side, one plain funnel, wide-mouthed ventilators, a mast that leans back.
- Aurulaev "Laine" Emajõel. Tartu, 1930-1940., TM F 1083:85, maker not stated, 1930–1940. Tartu Linnamuuseum. [Source](https://www.muis.ee/museaalview/3256972) · Licence: none stated. Taken from it: Its size against the men on deck, low cabins with square windows, a tall thin funnel, a small square wheelhouse on the cabins' roof, open iron rails, and rings hung on them.
- Tartumaa, aurulaev paadisilla ääres., TLM Fn 9790:148, Carl Sarap, about 1930–about 1940. Tallinna Linnamuuseum. [Source](https://www.muis.ee/museaalview/2655802) · Licence: CC BY 4.0. Taken from it: A black hull with small round windows in pale rims, one long flat roof, two ventilators beside a black funnel, how the mast is stayed and where its lantern hangs, and how the smoke drifts.
- Tarjanne 1941 LOC fsa.8d37360, Barbara Wright, 1941. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Tarjanne_1941_LOC_fsa.8d37360.jpg) · Licence: public domain. Taken from it: Square windows with plain frames in a pale wall, at the height of somebody standing on the quay.
- Changed: One ship made of several, and shorter than Taara, which is 37 metres long. The deck is level, and only the bulwark rises to the bow. The windows are larger, so that a person can climb through. No name, flag, awning or boat.
- Guessed: The colours, since the pictures have none, and the white stripe. The way in through the rail, the doors, the hatch, the winch, the skylight and what stands on the roof. That a window opens outwards on a hinge.

### Cabin of a lake steamer, seen into

`ship-cabin`. Pending Kaisa Langer's review.

- Suur Tõll 06, Leif Jørgensen, 2018. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Suur_T%C3%B5ll_06.jpg) · Licence: CC BY-SA 4.0. Taken from it: Two bunks one over the other along a wall, their rounded ends of white iron rod, dark covers and white pillows, and a dark floor.
- Suur Tõll 07, Leif Jørgensen, 2018. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Suur_T%C3%B5ll_07.jpg) · Licence: CC BY-SA 4.0. Taken from it: Walls of dark varnished wood below and pale paint above, with a dark rail between them, a dull red bench along the wall, and windows in deep wooden frames.
- Changed: Both pictures are of a large sea icebreaker, since no cabin of a steamer on this lake was found. It is smaller and plainer here, and its window is square instead of round, so that a person can climb through. The front and most of the right wall are left out, to look in.
- Guessed: The plan, the table's flap, the ladder, the hooks and the door. That the window opens outwards on a hinge. The measures.

### Large bowl of porridge

`porridge-bowl`. Pending Kaisa Langer's review.

- puukauss, ERM 5878, maker not stated, undated, collected in 1912. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/552349) · Licence: public domain. Taken from it: The deep round shape, the thick rim that stands out over a turned line, and the small foot.
- puukauss, ERM A 73:13, maker not stated, undated, collected in 1920. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/543813) · Licence: public domain. Taken from it: Its pale scrubbed wood, and that it has dried a little oval.
- Changed: As the plain wooden bowl, and larger.
- Guessed: Its size, and the porridge.

### Roast bird on a plate

`roast-bird`. Pending Kaisa Langer's review.

- Baked mallards, Lord Mountbatten, 2012. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Baked_mallards.JPG) · Licence: CC BY-SA 3.0. Taken from it: Two wild ducks roasted whole: the long body on its back, its thin neck end, the wings against its sides, the bare ends of the leg bones, and the glossy skin, golden with brown patches.
- Puutaldrik, EVM E 90:171, Toomas Pahapill, about 1880. Eesti Vabaõhumuuseum. [Source](https://www.muis.ee/museaalview/987571) · Licence: CC BY-NC 4.0. Taken from it: The plate, turned from one piece: a flat foot, a shallow hollow and a broad plain rim.
- Changed: One leg stands up, so that it is known for a bird from afar. The plate is 36 cm across, not 20, darker than the museum's, and without the line round its rim.
- Guessed: Which bird it is. The bone, which is as long as a finger is thought to be and thicker than life.

### Great pie

`great-pie`. Pending Kaisa Langer's review.

- Butter pie, MarchOfTheGreyhounds, 2022. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Butter_pie.jpg) · Licence: CC BY-SA 4.0. Taken from it: A round golden lid, a little uneven, inside a raised edge pinched all round.
- Changed: Many times larger, 36 cm across, and whole until they eat of it.
- Guessed: Its size, its filling of berries, and the four slits for steam.

### Auger

`auger`. Pending Kaisa Langer's review.

- oherdi (ERM TM E 460:2), maker not stated, undated. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/188158) · Licence: public domain. Taken from it: The round cross-handle, the iron bent round it, the plain shank, the open twist over the last third and the screw at its tip.
- Changed: Three quarters of its length, with a thicker shank and twist so that they show. The handle has no turned lines.
- Guessed: Nothing more.

### Giant's axe

`giant-axe`. Pending Kaisa Langer's review.

- Tahumiskirves (STM SSM 252 E), Toomas Tuul (photograph), 2019 (photograph). Setomaa Muuseumid, Saatse Muuseum. [Source](https://www.muis.ee/museaalview/2892445) · Licence: public domain. Taken from it: The blade that widens to a long edge, the narrow neck, and the thick square socket.
- tahumiskirves (ERM 14652), maker not stated, undated. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/519957) · Licence: public domain. Taken from it: The blade hanging down towards the hand, the curved edge, the pitted iron, and the shaft that comes out past the head.
- Changed: Heavier than the axes: a thicker head for its size, no spike below the socket, and a shaft of a peeled young tree instead of a shaped handle.
- Guessed: A giant's axe: its size, its shaft with branch stubs, and its wedge.

### Huge spade

`huge-spade`. Pending Kaisa Langer's review.

- puulabidas (ERM A 569:45), maker not stated, undated. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/470863) · Licence: public domain. Taken from it: A blade and shaft in one piece of wood, the square shoulders and blunt point, the iron shoe bent round the edge, and the slight bow of the shaft.
- Changed: Far larger, with a thicker shaft and blade, and darker wood.
- Guessed: The size, the nails in the shoe, and the grip across the end: the spade's shaft ends in a peg that looks made for one.

### Ladder

`ladder`. Pending Kaisa Langer's review.

- Redel (AT _ 218 E 1:24), maker not stated, undated. A.H. Tammsaare Muuseum Vargamäel. [Source](https://www.muis.ee/museaalview/3424884) · Licence: public domain. Taken from it: Two peeled spruce poles nearer each other at the top, round rungs let into holes bored in them, and the paler rungs.
- Changed: Longer, with thicker rungs, whose ends show outside the poles.
- Guessed: The snapped rung, whose halves hang from their holes.

### Harrow

`harrow`. Pending Kaisa Langer's review.

- Äke ehg ägli (ERM EJ 6:19), Juhan Vasar, 1923. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/617485) · Licence: CC BY-NC 4.0. Taken from it: The build: two deep side beams that bend up into horns in front, three bars let through them, and wooden teeth driven down through the bars, thick at the head.
- pakk-äke (ERM A 326:22), maker not stated, undated. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/584763) · Licence: public domain. Taken from it: The dark, split, rough-hewn wood and the uneven wedges.
- Changed: The drawing's harrow stands on runners for the road. This one is off them and at work, its teeth a little in the ground. It is wider for its length, so that it reads from the side.
- Guessed: Its sizes, which the drawing does not give.

### Old crooked ash over a lane, with a fence rail

`old-ash`. Pending Kaisa Langer's review.

- File:Jesion wyniosły w Bobrownikach Śląskich (2).jpg, PanRedaktor, 2019. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Jesion_wynios%C5%82y_w_Bobrownikach_%C5%9Al%C4%85skich_(2).jpg) · Licence: CC BY-SA 4.0. Taken from it: An old ash in winter: a trunk that divides low into bent limbs, an open crown, and thick twigs that turn up.
- File:20171209Fraxinus excelsior1.jpg, AnRo0002, 2017. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:20171209Fraxinus_excelsior1.jpg) · Licence: CC0. Taken from it: How a young ash's lower branches arch down and turn up again, and its grey bark.
- Changed: Bent over much further than the trees photographed, lower, and with fewer and thicker twigs, so that they show from far off.
- Guessed: Its lean, its two forks, its roots and their hollows. The rail and the stones that hold its foot.

### Big old oak in leaf

`old-oak`. Pending Kaisa Langer's review.

- File:Püha tamm Võlla mõisa põllul kesk viljahakke.jpg, Johannes Pääsuke, 1913. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:P%C3%BCha_tamm_V%C3%B5lla_m%C3%B5isa_p%C3%B5llul_kesk_viljahakke.jpg) · Licence: Public domain. Taken from it: The outline of a very old oak alone in a field: a crown of separate masses on bent limbs, low on its sides.
- File:Tamme-Lauri tamm 2021 (2).jpg, Jaan Künnap, 2021. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Tamme-Lauri_tamm_2021_(2).jpg) · Licence: CC BY-SA 4.0. Taken from it: Its short thick trunk with a wide foot, a crown wider than high, and sky between its clumps.
- File:Tamme-lauri tamm õhtuvalguses.jpg, Martin Suuroja, 2016. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Tamme-lauri_tamm_%C3%B5htuvalguses.jpg) · Licence: CC BY-SA 3.0. Taken from it: How its limbs leave the trunk and fork.
- File:Tamme-Lauri tamm.jpg, Andres.Kuusk, 2004. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Tamme-Lauri_tamm.jpg) · Licence: CC SA 1.0. Taken from it: Deep bark in long ridges that run out into the foot.
- Changed: Smaller than the oaks photographed, with leaves twice their size, so that they show from far off.
- Guessed: Its height and width.

### Old apple tree

`apple-tree`. Pending Kaisa Langer's review.

- File:Livadă de meri.jpg, Ciuca Iuliana, 2021. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Livad%C4%83_de_meri.jpg) · Licence: CC BY-SA 4.0. Taken from it: The outline: a short trunk, a low wide crown with gaps, young shoots standing up out of it, and where the apples are.
- File:Bountiful harvest - Flickr - Muffet.jpg, liz west from Boxborough, MA, USA, 2013. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Bountiful_harvest_-_Flickr_-_Muffet.jpg) · Licence: CC BY 2.0. Taken from it: How the apples hang, singly and in twos, on the outside of the leaves.
- File:Orchard - Flickr - ms.Tea.jpg, tracy ducasse from Massachusetts, usa, 2005. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Orchard_-_Flickr_-_ms.Tea.jpg) · Licence: CC BY 2.0. Taken from it: Its crooked limbs and their upright shoots, seen without leaves.
- Changed: Leaves and apples larger than life, so that they show from far off.
- Guessed: The tree pulled up whole: the ball of earth, its roots and how it lies.

### Spruce torn up by its roots

`uprooted-spruce`. Pending Kaisa Langer's review.

- File:Chotěboř, lesní cesta a vyvrácený strom.jpg, ŠJů, 2022. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Chot%C4%9Bbo%C5%99,_lesn%C3%AD_cesta_a_vyvr%C3%A1cen%C3%BD_strom.jpg) · Licence: CC BY 4.0. Taken from it: The whole: a straight trunk lying, its flat plate of roots on edge beside a road, taller than a person.
- File:Abattage culée noire sapin Molières 12.jpg, Moinats, 2019. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Abattage_cul%C3%A9e_noire_sapin_Moli%C3%A8res_12.jpg) · Licence: CC BY-SA 4.0. Taken from it: The torn face: lumps of earth between roots that run out past its edge and are broken off.
- Changed: A shorter tree than those photographed, with its boughs still on it. Its earth is brown, not red.
- Guessed: How its boughs lie. The heaps of loose earth.

### Haystack round a pole

`haystack`. Pending Kaisa Langer's review.

- Heinakuhi, kuhjavardaks on kasvav puu, ERM Fk 904:106, Aino Järvesoo, 1938–1939. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/704810) · Licence: CC BY 4.0. Taken from it: The outline of a stack round a pole: widest low down, straight in to a point, its hay all combed downwards.
- Heinakuhi ja saadud (kokad), ERM Fk 452:46, Ferdinand Linnus, 1925. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/652461) · Licence: CC BY 4.0. Taken from it: Its round shoulder, and that it is narrower at the ground.
- Heinakuhi, AM N 5647:416, maker not stated, about 1900–1910. Eesti Ajaloomuuseum SA. [Source](https://www.muis.ee/museaalview/2077056) · Licence: none stated. Taken from it: Poles leaned against a stack, and how hay hangs loose over a place where it was pulled out.
- Changed: Round a cut pole, where the stack photographed stands round a growing pine.
- Guessed: Its size, from a stack with people beside it. The hollow.

### Gatepost that comes loose

`gatepost`. Pending Kaisa Langer's review.

- File:SUK127 117.jpg, Armas Otto Väisänen, 1912–1914. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:SUK127_117.jpg) · Licence: CC BY-SA 4.0. Taken from it: The gate's post: a plain thick log set in the ground beside the gate, grey, higher than a person's chest.
- Changed: Free standing and shorter. The post photographed carries a roof.
- Guessed: The hinge of bent wood, since the picture doesn't show how the gate turned. How deep the post was set, and its charred point.

### Yard under the ground

`under-yard`. Pending Kaisa Langer's review.

- Keava rüütlimõisa peahoone kelder, Toivo Laan, 2012. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Keava_r%C3%BC%C3%BCtlim%C3%B5isa_peahoone_kelder.JPG) · Licence: CC BY-SA 3.0 ee. Taken from it: A dark room under the ground with one pale hole far back in it, and green only where daylight reaches.
- Kasti kelder, Marrx, 2011. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Kasti_kelder.jpg) · Licence: public domain. Taken from it: Walls of flat stones in uneven courses, turf hanging over the edge, and how black it is inside.
- Vanatalo talu, aida vasak esinurk (koerakaelatehnikas), EVM N 264:42, Vahur Lindunen, 1979. Estonian Open Air Museum. [Source](https://www.muis.ee/museaalview/2919736) · Licence: none stated. Taken from it: The house's corners: round logs notched over each other, with their ends sticking out.
- Suitsutare, Setumaa, ERM Fk 669:3, Viktor Reier, 1903. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/675284) · Licence: CC BY 4.0. Taken from it: A low dwelling of round logs under a large thatched roof, a small window with four panes, and field stones along its foot.
- Changed: The cellar's vault became bare earth. The house is smaller than a farm's dwelling, its roof has gables and not hips, and its thatch and logs are in better order. The stair has the stones, the width and the steps of the way down under a stone.
- Guessed: That it looks like the inside of a hill, how high the earth comes and where it stands open, the roots, the shaft of light and the grass under it. The entry behind the door and the lit room past it. No reference shows a world under the ground.

### Storm-felled branches along a valley's foot

`storm-fall`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it is a design of our own: boughs, green ones among them, and thin trunks, as a storm leaves them where two slopes meet, and how they give way. They are grown in the way the trees here are.

### Old pine with long low limbs

`bank-pine`. Pending Kaisa Langer's review.

- File:Härma Mäemine müür ehk Keldri müür.JPG, Kadri Niinsalu, 2008. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:H%C3%A4rma_M%C3%A4emine_m%C3%BC%C3%BCr_ehk_Keldri_m%C3%BC%C3%BCr.JPG) · Licence: CC BY-SA 3.0. Taken from it: How pines and spruces stand on a steep side: close together at the top, fewer towards the drop, some leaning out over it and some dead and grey, on ground dark with needles and moss that is bare only in narrow strips.
- Changed: It stands on earth and not over a wall of sandstone, and leans less than the ones at that edge do.
- Guessed: That it has kept long low limbs on the side the light comes from. The lowest runs straighter than most would, for hanging along.

### What grows on a steep valley side

`wooded-slope`. Pending Kaisa Langer's review.

- File:Härma Mäemine müür ehk Keldri müür.JPG, Kadri Niinsalu, 2008. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:H%C3%A4rma_M%C3%A4emine_m%C3%BC%C3%BCr_ehk_Keldri_m%C3%BC%C3%BCr.JPG) · Licence: CC BY-SA 3.0. Taken from it: How pines and spruces stand on a steep side: close together at the top, fewer towards the drop, some leaning out over it and some dead and grey, on ground dark with needles and moss that is bare only in narrow strips.
- File:Hinni canyon - Simmuli, Simmuli küla, Võrumaa.jpg, Lauri, 2023. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Hinni_canyon_-_Simmuli,_Simmuli_k%C3%BCla,_V%C3%B5rumaa.jpg) · Licence: public domain. Taken from it: How steep the sides of a narrow ravine are, dark, with ferns and low plants all over them, and thin trees that grow out of the slope and lean over it.
- Changed: The walls of sandstone are left out, and the ravine is wider. Its trees are spruces, junipers and hazels.
- Guessed: Where each plant stands, and the roots of the tallest spruce over the way down.

### Wooden bowl

`wooden-bowl`. Pending Kaisa Langer's review.

- puukauss, ERM 5878, maker not stated, undated, collected in 1912. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/552349) · Licence: public domain. Taken from it: The deep round shape, the thick rim that stands out over a turned line, and the small foot.
- puukauss, ERM A 73:13, maker not stated, undated, collected in 1920. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/543813) · Licence: public domain. Taken from it: Its pale scrubbed wood, and that it has dried a little oval.
- Changed: Deeper than either, so that it reads from the side. Without their cracks and mends.
- Guessed: Its size, which neither page gives.

### Clay bowl

`clay-bowl`. Pending Kaisa Langer's review.

- Bowl. Setu (Миска. Сету), РЭМ 13352-9, maker not stated, 1920–1940s. The Russian Museum of Ethnography. [Source](https://catalog.ethnomuseum.ru/entity/OBJECT/694246) · Licence: all rights reserved. Taken from it: The shape: a small foot, a wide flare, a ridge under a rounded rim, the brown glaze and the bare red foot. Its width, 20.5 cm.
- Changed: The glaze is duller than on the bowl, to sit in the game's light.
- Guessed: Its height, taken from the photograph: the page's own doesn't fit it. The soup.

### Dipper

`dipper`. Pending Kaisa Langer's review.

- kopsik, ERM A 273:97, maker not stated, undated, collected in 1920–1922. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/595621) · Licence: public domain. Taken from it: All of it from one block: a cup as deep as it is wide, narrower at the foot, with a straight flat handle that rises a little from just under the rim.
- Changed: Without the strip of bark left on its side.
- Guessed: Its size, which the page doesn't give, and the drink's colour, a home-brewed ale's.

### Food vessel

`food-vessel`. Pending Kaisa Langer's review.

- lännik, ERM A 282:47/ab, maker not stated, undated, collected in 1923. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/579257) · Licence: public domain. Taken from it: Broad staves, a little wider at the top, two split hoops, two staves that stand up as ears, and a board lid held by a bar between them with a bent loop to carry it by. It was collected in Obinitsa, Setomaa.
- lännik, ERM A 319:63/ab, maker not stated, undated, collected in 1925. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/595660) · Licence: public domain. Taken from it: How the bar goes through an ear's hole, and the cord on it.
- Changed: The bar turns in one ear, so that the lid can stand open on it.
- Guessed: Its size, which neither page gives, and the porridge inside.

### Giant's drinking tub

`giant-tub`. Pending Kaisa Langer's review.

- toober, ERM A 839:65, maker not stated, undated. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/609193) · Licence: public domain. Taken from it: A tub a little wider at the top, with two staves that stand up as ears, their corners off and a hole through each.
- Võivitsikud, silgupütt, koorekapp, tõrvapütt, leivapütt, toober, pesupali, peremärk, ERM EJ 336:36, Matti Ruljand, 1975. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/706279) · Licence: CC BY-NC 4.0. Taken from it: The large tub on the sheet: many narrow staves, and hoops in pairs at the top and the foot.
- Changed: Five wooden hoops where the museum's tub has two of iron. It is built up from more staves, not made larger.
- Guessed: Its size, which is a giant's, and the drink.

### Earth cellar, a way down under a stone

`way-down`. Pending Kaisa Langer's review.

- Kuimetsa linnuse territooriumil asuv kelder, Athanasius Soter, 2015. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Kuimetsa_linnuse_territooriumil_asuv_kelder.jpg) · Licence: CC BY-SA 4.0. Taken from it: Old plank doors on iron straps in a front of rough stones, turf right over its top and coming down on both sides, and stones fallen from it lying in the grass.
- Vargamäe Põhja talu kelder, Katrin Priilaht, 2011. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Vargam%C3%A4e_P%C3%B5hja_talu_kelder.jpg) · Licence: CC BY-SA 3.0 ee. Taken from it: A front of unlike fieldstones, grey, dark and reddish, set in mortar, the thick turf that comes over its edge, and long grass down the mound's side.
- JordkällareNytomta, Janee, 2015. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Jordk%C3%A4llareNytomta.JPG) · Licence: CC BY-SA 3.0. Taken from it: One long rough stone for a lintel, wider than the door, the dark timber frame under it, and the largest stones beside the door.
- Jordkällare, Janee, 2005. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Jordk%C3%A4llare.JPG) · Licence: CC BY-SA 3.0. Taken from it: How the front's top falls away to both sides with the mound, and dry grass hanging down over it.
- Kelder Aksi saarel, Ivo Kruusamägi, 2009. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Kelder_Aksi_saarel.JPG) · Licence: CC BY-SA 3.0. Taken from it: A long grassy mound on open ground, a front not much wider than its door, and boulders lying in the grass on both sides.
- Kasti kelder, Marrx, 2011. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Kasti_kelder.jpg) · Licence: public domain. Taken from it: Walls of flat stones in uneven courses, and how black it is inside.
- Säilituskoha vajaduse tõi kartulikasvatus, Oma Maja, page 42, maker not stated; the page names as its source Karl Tihase, Eesti talurahvaarhitektuur, 2007, undated. DIGAR, National Library of Estonia. [Source](https://digar.ee/arhiiv/en/download/197531) · Licence: none stated. Taken from it: In words: only the front wall is built to be seen, of fieldstone or limestone, earth is heaped over the rest, one hewn stone often spans the door, and steps lead down inside.
- Maakelder, a book's cover, Urpo Nurmisto, cover design by Andres Toom, published by Ehitame, 2005. Raamatukoi. [Source](https://raamatukoi.ee/raamat/maakelder) · Licence: none stated. Taken from it: The general idea only: a narrow plank door in a rough stone front, dark inside, with long grass over it.
- Talvel saab edukalt keldreid paigaldada (the post's first words), Revonia, 2016. Facebook. [Source](https://www.facebook.com/RevoniaOfficial/posts/talvel-saab-edukalt-keldreid-paigaldada-revonia-maakelder-keset-metsa-eesm%C3%A4rk-ol/1618636105106135/) · Licence: none stated. Taken from it: The general idea only: great boulders that hold the bank on both sides of the front.
- Changed: The front is small for its mound, and the mound is shorter and steeper in its middle than a real one. The steps begin right behind the sill, without a room between, so that they are seen through the door.
- Guessed: The great flat stone, how it leans on the door and where it is shoved to. The stair, its thirteen steps and how deep it goes: 2.4 m, to a dark end where the level takes over. She can walk up the mound's foot but not over its top, because the stair is under it: its body is taller than it is drawn.

### Chopping block, half brushed clear of snow

`chopping-block`. Pending Kaisa Langer's review.

- raiepakk (MTM _ 1 E 1), maker not stated, 1880–1967. Mahtra Talurahvamuuseum. [Source](https://www.muis.ee/museaalview/450240) · Licence: none stated. Taken from it: Its top, hacked hollow and frayed along the edge.
- raiepakk (HKM _ 6250:3), maker not stated, used about 1970–1980. Hiiumaa Muuseumid. [Source](https://www.muis.ee/museaalview/3017410) · Licence: none stated. Taken from it: A plain length of a trunk in its bark, standing on its end.
- Changed: Larger, for splitting firewood on: 0.5 m high and nearly as wide.
- Guessed: The snow on it.

### Firewood stacked under an eave, in snow

`woodpile-snow`. Pending Kaisa Langer's review.

- Puuriit talvel (ERM Fk 2991:16), Karl Ander Adami, 2013. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/2880046) · Licence: CC BY-NC 4.0. Taken from it: By eye only: split wood with its ends out under an eave, and snow only on the outer pieces.
- Changed: Shorter and lower, with a stake at each end.
- Guessed: How far in the snow is blown.

### Old apple tree in winter, wide

`apple-tree-winter`. Pending Kaisa Langer's review.

- File:Orchard - Flickr - ms.Tea.jpg, tracy ducasse from Massachusetts, usa, 2005. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Orchard_-_Flickr_-_ms.Tea.jpg) · Licence: CC BY 2.0. Taken from it: Crooked limbs that arch over, with a line of snow along the top of each, and straight shoots standing up all along them.
- Changed: Smaller, about 3 m high, with fewer and thicker twigs, so that they show from far off.
- Guessed: Its lean and where its limbs are.

### Old apple tree in winter, bent over

`apple-tree-winter-bent`. Pending Kaisa Langer's review.

- File:Orchard - Flickr - ms.Tea.jpg, tracy ducasse from Massachusetts, usa, 2005. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Orchard_-_Flickr_-_ms.Tea.jpg) · Licence: CC BY 2.0. Taken from it: Crooked limbs that arch over, with a line of snow along the top of each, and straight shoots standing up all along them.
- Changed: Smaller, about 3 m high, with fewer and thicker twigs, so that they show from far off.
- Guessed: Its lean and where its limbs are.

### Small axe with a long handle

`small-axe`. Pending Kaisa Langer's review.

- No reference: a design of our own.
- Guessed: All of it, as such things commonly are in Estonia, after no one source.

### Log set up on a stump, to be split

`log-on-stump`. Pending Kaisa Langer's review.

- Špalek na štípání, Chmee2, 2007. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:%C5%A0palek_na_%C5%A1t%C3%ADp%C3%A1n%C3%AD.jpg) · Licence: CC BY-SA 3.0. Taken from it: By eye only: a log stood on end to be split, against the size of what it stands on, and pieces and chips lying round it in no order.
- Changed: Lower and thinner than what is photographed, so that a child reaches it.
- Guessed: That it stands on a stump. How it falls in two, and how the chips fly.

### Woodshed, half open, with its wood stacked

`woodshed`. Pending Kaisa Langer's review.

- Estonian winter firewood, Maasaak, 2016. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Estonian_winter_firewood.jpg) · Licence: CC BY-SA 4.0. Taken from it: By eye only: the one slope with its high side in front, the round posts with a brace at the corner, the thin poles that hold the stacks, how the split pieces lie with their ends out, white birch bark on a third of them, and what lies loose before it.
- Wood shed at Fjällastugan, W.carter, 2017. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Wood_shed_at_Fj%C3%A4llastugan.jpg) · Licence: CC0. Taken from it: The grey of its walls, and the ground before it, brown with bark and chips.
- Changed: Lower and shorter than the shed photographed, with walls of thin logs behind and at its ends, and its one half closed with boards.
- Guessed: That a farm here kept its firewood in such a shed: no text or old picture of one was found. That a shelter's roof rests on a wall of logs behind and on posts under its front eaves, and that its logs are thinner than a house's, is told of Seto farmyards by Ilmari Manninen (1925–1926, pp. 9, 29–30), who doesn't mention firewood there. Its boarded half, the two poles over the roof, the moss and all its measures.

### Armful of split wood

`armful-of-wood`. Pending Kaisa Langer's review.

- Estonian winter firewood, Maasaak, 2016. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Estonian_winter_firewood.jpg) · Licence: CC BY-SA 4.0. Taken from it: By eye only: the one slope with its high side in front, the round posts with a brace at the corner, the thin poles that hold the stacks, how the split pieces lie with their ends out, white birch bark on a third of them, and what lies loose before it.
- Changed: A few pieces of it, shorter than the photographed ones.
- Guessed: How they lie.

<!-- end of made assets -->
