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

A farmhouse, a granary and a sauna, built in code by Claude on 9 December 2026, at Jaan's request, in [`src/world/HeritageBuildings.tsx`](../../src/world/HeritageBuildings.tsx), and laid out by [`src/lib/buildings.ts`](../../src/lib/buildings.ts): round logs, their ends crossing at the corners, thatched roofs, board doors, floors and parapets, and fieldstone. They use the game's procedural log, board and thatch surfaces and its lichen rock photo texture ([`assets/textures/`](../textures/CREDITS.md)), and copy no image of their sources. They carry no carved or painted ornament. With `?heritage` they stand beside the clearing, behind the side view's lane, where the forest makes room for them: the farmhouse and the granary to the east, the sauna to the west.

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

Farm buildings with rooms, made by Claude in December 2026, at Jaan's request, in [`src/lib/walkIn/`](../../src/lib/walkIn/), one file each. They are built in code from the game's procedural surfaces and its lichen rock photo texture ([`assets/textures/`](../textures/CREDITS.md)). They follow the shapes of the sources listed under each, which keep their own licences, and copy no image of them. They show in developer mode's asset gallery, and each has a level to walk through it, `?level=walk-` and its id with hyphens.

**Status: pending Kaisa Langer's review.** Use them for houses, yards, villages, saunas and smithies, never for a villain's dwelling, until she has checked them. The two exceptions under [Farm buildings](#farm-buildings) hold here too.

**Licence.** Code under the project's Apache-2.0 licence.

<!-- walk-in buildings: written from src/lib/walkIn/ by its test, don't edit by hand -->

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
