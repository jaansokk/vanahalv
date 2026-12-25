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
- Guessed: His build, the colours, the bast shoes' shape, how he walks and all he does.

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
- Guessed: Who he is: no source shows such a traveller. His build, how white his hair and beard are, the bundle, the colours, how he walks and all he does. How the beard hangs when he bends.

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

### Loaf of rye bread

`bread-loaf`. Pending Kaisa Langer's review.

- Bread loaf, Tiia Monto, 2016. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Bread_loaf.jpg) · Licence: CC BY-SA 4.0. Taken from it: The outline of a loaf baked on the oven floor: flat below, domed above, widest low down. How thick the crust is, and the crumb.
- 2005-11-05 - United Kingdom - England - London - Covent Garden - Food Lovers Fairs - Bread, CGP Grey, 2005. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:2005-11-05_-_United_Kingdom_-_England_-_London_-_Covent_Garden_-_Food_Lovers_Fairs_-_Bread_4888406864.jpg) · Licence: CC BY 2.0. Taken from it: A dark crust under flour, split in long cracks.
- Changed: Darker than either, as black rye bread is.
- Guessed: Its size. No photograph of a farm loaf from here was found.

### Bread peel

`bread-peel`. Pending Kaisa Langer's review.

- Leivalabidas, AT _ 185 Aj 21:1, maker not stated, undated. A.H. Tammsaare Muuseum Vargamäel. [Source](https://www.muis.ee/museaalview/3425030) · Licence: public domain. Taken from it: Blade and round handle from one piece of wood, 1.59 m long, the handle 5 cm through and the blade 2 cm thick.
- Leivalabidas, AT _ 160 Aj 6:5, maker not stated, undated. A.H. Tammsaare Muuseum Vargamäel. [Source](https://www.muis.ee/museaalview/3425239) · Licence: public domain. Taken from it: The blade's outline: straight sides, shoulders by the handle and rounded corners.
- Changed: The blade is far broader and thicker than the museum's, 45 cm where they have 23 and 28, so that a child can lie on it.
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

### Stone bridge with one arch

`stone-bridge`. Pending Kaisa Langer's review.

- Tartu-Kivisild-drawing, Michael Declan Walsh, 2004. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Tartu-Kivisild-drawing.jpg) · Licence: CC BY 3.0. Taken from it: The Stone Bridge of Tartu's whole outline: a round arch in a ring of long dressed blocks, a band of stone at the deck, a low parapet with a coping and a post at its end.
- Tartu Kivisild, c 1913, maker unknown, about 1913. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Tartu_Kivisild,_c_1913.jpg) · Licence: Public domain. Taken from it: The arch seen from the bank: its blocks' length and number, and the dressed stone overhead inside it.
- TKM 1247G, Tartu Kivisild, Georg Friedrich Schlater, about 1832. Tartu Art Museum. [Source](https://commons.wikimedia.org/wiki/File:TKM_1247G,_Tartu_Kivisild,_Georg_Friedrich_Schlater.jpg) · Licence: Public domain. Taken from it: The parapet's height against the people on the bridge.
- Albu mõisa sild 2012, Ivar Leidus, 2012. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Albu_m%C3%B5isa_sild_2012.jpg) · Licence: CC BY-SA 3.0 ee. Taken from it: The walls: field stones of unlike size and colour in pale mortar, and a deck that rises to a hump.
- Changed: One arch of the town's bridge by itself, without its gateways, piers and drawbridge, and much smaller. The walls are the country bridge's field stone. The deck is steeper than either, to clear the arch in a short length, and the near parapet is lower than the far one, so that it hides nobody.
- Guessed: The stonework overhead inside the arch, the paving, and the wooden board where the parapet is open, with how it comes loose. The measures.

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

### Farmyard gate with a small door

`farm-gate`. Pending Kaisa Langer's review.

- Setu talu, maker not stated, undated. Estonian Open Air Museum. [Source](https://evm.ee/ekspositsioon/louna-eesti/setu-talu) · Licence: none stated. Taken from it: The measured drawing of the street front: a small door, two wide leaves and a stretch of wall between heavy posts, short boards over the small door, their heights and widths, and one low ridge roof over them all.
- Vanatalo talu puhasõue ("muro") väravasein, vaade külatänavalt, EVM N 264:6, Vahur Lindunen, 1979. Estonian Open Air Museum. [Source](https://www.muis.ee/museaalview/2918832) · Licence: none stated. Taken from it: How it looks when old: broad upright boards in the leaves, squared posts broader than the wall is thick, the beam under the eaves, and an uneven edge to the roof.
- SUK127 117, Armas Otto Väisänen, 1912–1914. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:SUK127_117.jpg) · Licence: CC BY-SA 4.0. Taken from it: A gate that stands on its own posts between buildings, with a brace from corner to corner.
- Trossi talu aida õlgkatuse konstruktsioon, ERM EJ 214:20, Hugo Kajara, 1960. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/680917) · Licence: CC BY-NC 4.0. Taken from it: The door's planks on two long hinges.
- Changed: A gate by itself, with a wall on both sides instead of one, so that a fence can be joined to either end. The walls are round logs instead of planks. The roof is of long boards in two layers instead of shingles. The small door is a little higher and the cart's opening a little lower than drawn.
- Guessed: The back: the bar and its hooks, the braces, and how the roof stands on its posts. That the leaves open inwards. The rings and the wooden pull.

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

### Shirt front gathered up

`shirt-of-coals`. Pending Kaisa Langer's review.

- Hesdosi is manufacturing the kannel SUK127 69.jpg, Armas Otto Väisänen, 1912. National Museum of Finland, on Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Hesdosi_is_manufacturing_the_kannel_SUK127_69.jpg) · Licence: CC BY 4.0. Taken from it: A man's plain linen shirt worn loose outside the trousers, coarse and creased, long enough to gather up.
- Afterglowing fire.JPG, Marcus Kircher MKir 13, 2010. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Afterglowing_fire.JPG) · Licence: GFDL 1.2. Taken from it: Broken blocks of charred wood, black on top and brightest between and underneath, with white ash on some.
- Changed: Only the front of the shirt, from the breast to the hem, without sleeves or collar. Its cloth is plain.
- Guessed: How it folds when it is held out by the hem at two points, and the coals in it: a design, as no source shows it.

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

### Old gun

`old-gun`. Pending Kaisa Langer's review.

- Jahipüss, ERM A 565:350, maker not stated, undated. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/471716) · Licence: public domain. Taken from it: The outline: a long plain barrel, a worn straight stock with an iron plate at its butt, and the measures.
- Jahipüss, ERM A 688:78, maker not stated, undated. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/499175) · Licence: public domain. Taken from it: The lock with its cock, the trigger's guard, and that it is loaded from the muzzle.
- Changed: One barrel, and one gun made of the two. The barrel and the small parts of the lock are thicker than life.
- Guessed: The ramrod and its pipes, and the two bands round the barrel.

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

- Kolhoosnik Gorzubovi elamu ja kõrvalhooned, Toni k, Piirissaar, ERM Fk 1214:1107, Uudu Rips, 1955. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/706649) · Licence: CC BY 4.0. Taken from it: The whole row: a house, a lower link and a log outbuilding on one line, each roof a step below the last, the ridge the same way throughout, a chimney on the house, and long stakes leant against the end.
- Kolhoosnik Mertsina majapidamine, Eesti k, Piirissaar, ERM Fk 1214:1084, Uudu Rips, 1955. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/708557) · Licence: CC BY 4.0. Taken from it: The gate: broad boards laid flat, no handle outside, heavy posts, short boards on a little roof of its own, set between the house and the shed. Upright boards in the gables, and a hatch to the loft.
- Kaluri elamu, Piirissaar, ERM Fk 1214:1076, Uudu Rips, 1955. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/708402) · Licence: CC BY 4.0. Taken from it: Walls of round logs with their ends sticking out at the corners, shingles in uneven rows, and small windows of four panes in plain plank frames, close under the eaves.
- Kolhoosnik Mertsina "mõrraaida" seestvaade, Eesti k, Piirissaar, ERM Fk 1214:1091, Uudu Rips, 1955. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/706230) · Licence: CC BY 4.0. Taken from it: The net store: nets and gathered skeins of net hung from the beams, floats at their ends, a floor of planks.
- Kolhoosnik Mertsina "mõrraaida" seestvaade, Eesti k, Piirissaar, ERM Fk 1214:1092, Uudu Rips, 1955. Eesti Rahva Muuseum. [Source](https://www.muis.ee/museaalview/706231) · Licence: CC BY 4.0. Taken from it: The trap's hoops of thin bent wood with net round them.
- Changed: Larger than the houses in the pictures, all of it in length. The gate has two leaves that open inwards. The outbuilding is a closed net store of logs. The covered yard has a board roof of its own. The nets have a few big meshes of thick thread, so that they show from far off.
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

### Old crooked ash over a lane, in snow

`old-ash-snow`. Pending Kaisa Langer's review.

- File:Jesion wyniosły w Bobrownikach Śląskich (2).jpg, PanRedaktor, 2019. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Jesion_wynios%C5%82y_w_Bobrownikach_%C5%9Al%C4%85skich_(2).jpg) · Licence: CC BY-SA 4.0. Taken from it: An old ash in winter: a trunk that divides low into bent limbs, an open crown, and thick twigs that turn up.
- File:20171209Fraxinus excelsior1.jpg, AnRo0002, 2017. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:20171209Fraxinus_excelsior1.jpg) · Licence: CC0. Taken from it: How a young ash's lower branches arch down and turn up again, and its grey bark.
- File:Orchard - Flickr - ms.Tea.jpg, tracy ducasse from Massachusetts, usa, 2005. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Orchard_-_Flickr_-_ms.Tea.jpg) · Licence: CC BY 2.0. Taken from it: How snow lies along the top of bare branches and leaves their undersides dark.
- Changed: Bent over much further than the trees photographed, lower, and with fewer and thicker twigs, so that they show from far off.
- Guessed: Its lean, its two forks, its roots and their hollows. The rail and the stones that hold its foot.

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

### Way down under a stone

`way-down`. Pending Kaisa Langer's review.

- Kelder Aksi saarel, Ivo Kruusamägi, 2009. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Kelder_Aksi_saarel.JPG) · Licence: CC BY-SA 3.0. Taken from it: A low mouth of rough dry-laid stones in a long grassy mound, its flat top stone, and boulders lying in the grass on both sides.
- Kasti kelder, Marrx, 2011. Wikimedia Commons. [Source](https://commons.wikimedia.org/wiki/File:Kasti_kelder.jpg) · Licence: public domain. Taken from it: Walls of flat stones in uneven courses, turf hanging over the edge, and how black it is inside.
- Changed: The mouth slopes, so that a stone can lie over it, and its opening is spanned by one flat stone, not an arch. Steps begin in front of it. The mound is smaller and steeper in the middle.
- Guessed: The great flat stone, how it lies and where it is shoved to. The stair, its twelve steps and how deep it goes: 2.4 m, to a dark end where the level takes over. She can walk up the mound's foot but not over its top, because the stair is under it: its body is taller than it is drawn.

<!-- end of made assets -->
