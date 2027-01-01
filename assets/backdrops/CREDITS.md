# Backdrop credits

The seven backdrops here were generated on 1 December 2026, with OpenAI's image API, at 1536 × 1024 and quality `medium`. Each plate was generated with both **gpt-image-2.6-flare** and **gpt-image-2.6-sunburst**. Jaan chose the sunburst image for every plate. He also chose the model.

- **What the model did:** it painted each plate from a prompt, and for five plates from one to three reference photos as well.
- **What we did:** Claude wrote the prompts, which are in [`generation/prompts/`](generation/prompts/), and matched the photos to the settings from Jaan's plan. Jaan collected the photos, chose which settings get a plate, and picked the images. The engine places, tints and hazes them. Jaan asked for the photos to serve as inspiration only, not to be used one to one, and the prompts say so.
- **Reference photos:** from Unsplash, under the [Unsplash License](https://unsplash.com/license). They are not in this repository.

| Backdrop | Prompt | Reference photos | Tokens |
| --- | --- | --- | --- |
| `mossy-forest.jpg` | [mossy-forest.txt](generation/prompts/mossy-forest.txt) | [Aleksandra Kovacic](https://unsplash.com/photos/j9Dh9Ou0sAQ), [Aleksandra Kovacic](https://unsplash.com/photos/mqCgtV1RUh4), [Vital Sinkevich](https://unsplash.com/photos/LAKQ3i-xn84) | 5,929 |
| `dark-misty-forest.jpg` | [dark-misty-forest.txt](generation/prompts/dark-misty-forest.txt) | [Max Ovcharenko](https://unsplash.com/photos/bfeNL9u9TDY) | 2,363 |
| `forest-road.jpg` | [forest-road.txt](generation/prompts/forest-road.txt) | [Simon N](https://unsplash.com/photos/p0zHOHP1SrM) | 2,911 |
| `lake.jpg` | [lake.txt](generation/prompts/lake.txt) | [Anton Sobotyak](https://unsplash.com/photos/ZtKOFjTCJlw), [Oles Borys](https://unsplash.com/photos/4zo4-wN_cV4) | 4,349 |
| `bog-at-dawn.jpg` | [bog-at-dawn.txt](generation/prompts/bog-at-dawn.txt) | [Janek Valdsalu](https://unsplash.com/photos/oKA2F0xKB5o), [Janek Valdsalu](https://unsplash.com/photos/w4nT3pytla8), [Nikita Sergejev](https://unsplash.com/photos/eWoju-q68Xg) | 6,007 |
| `village-edge.jpg` | [village-edge.txt](generation/prompts/village-edge.txt) | None: from the prompt alone | 1,390 |
| `far-castle.jpg` | [far-castle.txt](generation/prompts/far-castle.txt) | None: from the prompt alone | 1,388 |

Each call produced 1,132 image tokens. [`generation/usage.json`](generation/usage.json) records the usage of all 14 calls, including the flare images that weren't kept.

## From the look slice

Two more plates came over from the look slice in the research repository with the port on 1 December 2026. They were generated earlier that day with the image edits endpoint, at the same size and quality, and from both models. Jaan kept the sunburst forest and the flare night sky.

| Backdrop | Prompt | Reference photos | Model | Tokens |
| --- | --- | --- | --- | --- |
| `misty-forest.jpg` | [misty-forest.txt](generation/prompts/misty-forest.txt) | [Hamza Cherif Elias](https://unsplash.com/photos/-SVW5wqvaHI), [Keagan Henman](https://unsplash.com/photos/hkGF3Vwkzdk), [Rosie Sun](https://unsplash.com/photos/1L71sPT5XKc) | gpt-image-2.6-sunburst | 5,726 |
| `night-sky.jpg` | [night-sky.txt](generation/prompts/night-sky.txt) | [Jonathan Gagnon](https://unsplash.com/photos/YME1gPbj_0Q) | gpt-image-2.6-flare | 2,863 |

`usage.json` now records all 18 calls.

## Variants for each time of day

The 48 variants in the folders named for the times of day were generated on 9 December 2026, one for each of the eight scene plates above at each of the six times of day, with OpenAI's image edits endpoint, at 1536 × 1024 and quality `medium`, with **gpt-image-2.6-sunburst**, the model Jaan chose and picked for every scene plate. Each call sent the plate itself with the prompt, so the variant keeps its composition. Every variant was kept at the first try.

- **What the model did:** it repainted each plate's light, sky and air for a time of day, from the plate and a prompt, keeping its composition.
- **What we did:** Claude wrote the prompts, from what each plate shows and from the light of each time of day in the game's presets, with `generation/compose-times.py`, and looked at every variant before keeping it, to check that it kept its plate's composition and showed no clear sky or sun. The plates' own credits above apply to them too: five plates were painted with reference photos as inspiration. The decision to generate them, the model and the budget of at most one retry for each and 80 calls in all were the project's. The engine tints and hazes them into a scene's air a little.
- **Cost:** 48 calls, 142,650 tokens in all: 73,728 image tokens and 14,586 text tokens in, 54,336 image tokens out, about $2.29 at the published rates. Each call sent 1,536 image tokens and produced 1,132.

| Plate | Early morning | Sunrise | Daytime | Sunset | Evening | Night | Tokens |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `misty-forest` | [image](early-morning/misty-forest.jpg), [prompt](generation/prompts/times/early-morning/misty-forest.txt) | [image](sunrise/misty-forest.jpg), [prompt](generation/prompts/times/sunrise/misty-forest.txt) | [image](daytime/misty-forest.jpg), [prompt](generation/prompts/times/daytime/misty-forest.txt) | [image](sunset/misty-forest.jpg), [prompt](generation/prompts/times/sunset/misty-forest.txt) | [image](evening/misty-forest.jpg), [prompt](generation/prompts/times/evening/misty-forest.txt) | [image](night/misty-forest.jpg), [prompt](generation/prompts/times/night/misty-forest.txt) | 17,805 |
| `mossy-forest` | [image](early-morning/mossy-forest.jpg), [prompt](generation/prompts/times/early-morning/mossy-forest.txt) | [image](sunrise/mossy-forest.jpg), [prompt](generation/prompts/times/sunrise/mossy-forest.txt) | [image](daytime/mossy-forest.jpg), [prompt](generation/prompts/times/daytime/mossy-forest.txt) | [image](sunset/mossy-forest.jpg), [prompt](generation/prompts/times/sunset/mossy-forest.txt) | [image](evening/mossy-forest.jpg), [prompt](generation/prompts/times/evening/mossy-forest.txt) | [image](night/mossy-forest.jpg), [prompt](generation/prompts/times/night/mossy-forest.txt) | 17,757 |
| `dark-misty-forest` | [image](early-morning/dark-misty-forest.jpg), [prompt](generation/prompts/times/early-morning/dark-misty-forest.txt) | [image](sunrise/dark-misty-forest.jpg), [prompt](generation/prompts/times/sunrise/dark-misty-forest.txt) | [image](daytime/dark-misty-forest.jpg), [prompt](generation/prompts/times/daytime/dark-misty-forest.txt) | [image](sunset/dark-misty-forest.jpg), [prompt](generation/prompts/times/sunset/dark-misty-forest.txt) | [image](evening/dark-misty-forest.jpg), [prompt](generation/prompts/times/evening/dark-misty-forest.txt) | [image](night/dark-misty-forest.jpg), [prompt](generation/prompts/times/night/dark-misty-forest.txt) | 17,727 |
| `forest-road` | [image](early-morning/forest-road.jpg), [prompt](generation/prompts/times/early-morning/forest-road.txt) | [image](sunrise/forest-road.jpg), [prompt](generation/prompts/times/sunrise/forest-road.txt) | [image](daytime/forest-road.jpg), [prompt](generation/prompts/times/daytime/forest-road.txt) | [image](sunset/forest-road.jpg), [prompt](generation/prompts/times/sunset/forest-road.txt) | [image](evening/forest-road.jpg), [prompt](generation/prompts/times/evening/forest-road.txt) | [image](night/forest-road.jpg), [prompt](generation/prompts/times/night/forest-road.txt) | 17,805 |
| `lake` | [image](early-morning/lake.jpg), [prompt](generation/prompts/times/early-morning/lake.txt) | [image](sunrise/lake.jpg), [prompt](generation/prompts/times/sunrise/lake.txt) | [image](daytime/lake.jpg), [prompt](generation/prompts/times/daytime/lake.txt) | [image](sunset/lake.jpg), [prompt](generation/prompts/times/sunset/lake.txt) | [image](evening/lake.jpg), [prompt](generation/prompts/times/evening/lake.txt) | [image](night/lake.jpg), [prompt](generation/prompts/times/night/lake.txt) | 17,823 |
| `bog-at-dawn` | [image](early-morning/bog-at-dawn.jpg), [prompt](generation/prompts/times/early-morning/bog-at-dawn.txt) | [image](sunrise/bog-at-dawn.jpg), [prompt](generation/prompts/times/sunrise/bog-at-dawn.txt) | [image](daytime/bog-at-dawn.jpg), [prompt](generation/prompts/times/daytime/bog-at-dawn.txt) | [image](sunset/bog-at-dawn.jpg), [prompt](generation/prompts/times/sunset/bog-at-dawn.txt) | [image](evening/bog-at-dawn.jpg), [prompt](generation/prompts/times/evening/bog-at-dawn.txt) | [image](night/bog-at-dawn.jpg), [prompt](generation/prompts/times/night/bog-at-dawn.txt) | 17,811 |
| `village-edge` | [image](early-morning/village-edge.jpg), [prompt](generation/prompts/times/early-morning/village-edge.txt) | [image](sunrise/village-edge.jpg), [prompt](generation/prompts/times/sunrise/village-edge.txt) | [image](daytime/village-edge.jpg), [prompt](generation/prompts/times/daytime/village-edge.txt) | [image](sunset/village-edge.jpg), [prompt](generation/prompts/times/sunset/village-edge.txt) | [image](evening/village-edge.jpg), [prompt](generation/prompts/times/evening/village-edge.txt) | [image](night/village-edge.jpg), [prompt](generation/prompts/times/night/village-edge.txt) | 18,003 |
| `far-castle` | [image](early-morning/far-castle.jpg), [prompt](generation/prompts/times/early-morning/far-castle.txt) | [image](sunrise/far-castle.jpg), [prompt](generation/prompts/times/sunrise/far-castle.txt) | [image](daytime/far-castle.jpg), [prompt](generation/prompts/times/daytime/far-castle.txt) | [image](sunset/far-castle.jpg), [prompt](generation/prompts/times/sunset/far-castle.txt) | [image](evening/far-castle.jpg), [prompt](generation/prompts/times/evening/far-castle.txt) | [image](night/far-castle.jpg), [prompt](generation/prompts/times/night/far-castle.txt) | 17,919 |

`usage.json` now records all 66 calls.

## For levels

Two plates that only levels use were generated on 27 December 2026, with the image edits endpoint, at the same size and quality, and from both models. Claude picked the sunburst image for both, and Jaan hasn't reviewed the choice. Their variants were generated the same day, as above, and every one was kept at the first try.

- **What the model did:** it painted each plate from a prompt and three reference photos, and repainted it for each time of day.
- **What we did:** Claude chose the photos, wrote the prompts and looked at every image. Jaan asked for backdrops made from real photos of the landscape.
- **Reference photos:** from Wikimedia Commons, each under the licence named with it. They served as inspiration for mood, light and depth only, and are not in this repository.

| Backdrop | Prompt | Reference photos | Model | Tokens |
| --- | --- | --- | --- | --- |
| `river-valley.jpg` | [river-valley.txt](generation/prompts/river-valley.txt) | [Piusa valley](https://commons.wikimedia.org/wiki/File:Piusa_valley.jpg), Hannu, public domain; [Pechorsky District, Pskov Oblast, Russia - panoramio (43)](https://commons.wikimedia.org/wiki/File:Pechorsky_District,_Pskov_Oblast,_Russia_-_panoramio_%2843%29.jpg), Leonid Evdokimov, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), cropped; [Härma Mäemine müür](https://commons.wikimedia.org/wiki/File:H%C3%A4rma_M%C3%A4emine_m%C3%BC%C3%BCr.jpg), Janek A, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | gpt-image-2.6-sunburst | 5,461 |
| `reed-shore.jpg` | [reed-shore.txt](generation/prompts/reed-shore.txt) | [Piirissaare rand](https://commons.wikimedia.org/wiki/File:Piirissaare_rand.jpg), Karlakas, public domain; [Pskovsky District, Pskov Oblast, Russia - panoramio (113)](https://commons.wikimedia.org/wiki/File:Pskovsky_District,_Pskov_Oblast,_Russia_-_panoramio_%28113%29.jpg), karel291, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/); [Pskovsky District, Pskov Oblast, Russia - panoramio (28)](https://commons.wikimedia.org/wiki/File:Pskovsky_District,_Pskov_Oblast,_Russia_-_panoramio_%2828%29.jpg), karel291, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | gpt-image-2.6-sunburst | 5,507 |

| Plate | Early morning | Sunrise | Daytime | Sunset | Evening | Night | Tokens |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `river-valley` | [image](early-morning/river-valley.jpg), [prompt](generation/prompts/times/early-morning/river-valley.txt) | [image](sunrise/river-valley.jpg), [prompt](generation/prompts/times/sunrise/river-valley.txt) | [image](daytime/river-valley.jpg), [prompt](generation/prompts/times/daytime/river-valley.txt) | [image](sunset/river-valley.jpg), [prompt](generation/prompts/times/sunset/river-valley.txt) | [image](evening/river-valley.jpg), [prompt](generation/prompts/times/evening/river-valley.txt) | [image](night/river-valley.jpg), [prompt](generation/prompts/times/night/river-valley.txt) | 17,895 |
| `reed-shore` | [image](early-morning/reed-shore.jpg), [prompt](generation/prompts/times/early-morning/reed-shore.txt) | [image](sunrise/reed-shore.jpg), [prompt](generation/prompts/times/sunrise/reed-shore.txt) | [image](daytime/reed-shore.jpg), [prompt](generation/prompts/times/daytime/reed-shore.txt) | [image](sunset/reed-shore.jpg), [prompt](generation/prompts/times/sunset/reed-shore.txt) | [image](evening/reed-shore.jpg), [prompt](generation/prompts/times/evening/reed-shore.txt) | [image](night/reed-shore.jpg), [prompt](generation/prompts/times/night/reed-shore.txt) | 17,859 |

`usage.json` now records all 82 calls.

### Snowy fields

`snowy-fields.jpg` and its six variants were painted on 31 December 2026 by [a script](generation/paint-snowy-fields.py) that Claude wrote, from shapes and noise. No image model was used, and no photo is in it. Jaan hasn't reviewed it.

- **What it follows:** Claude looked at these photos from Wikimedia Commons and took the lie of the land from them, not their compositions. [Puu ja mets](https://commons.wikimedia.org/wiki/File:Puu_ja_mets.jpg), Boreaallane, 2021, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/): an even field up to a dark edge of forest, with a frosted tree before it. [Haanja 2010 01 1](https://commons.wikimedia.org/wiki/File:Haanja_2010_01_1.jpg), Vaido Otsar, 2010, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/): fields between woods, one behind another. [Võõpsu alevik 1921](https://commons.wikimedia.org/wiki/File:V%C3%B5%C3%B5psu_alevik_1921.jpg), maker not stated, public domain: low white roofs over dark walls.
- **Its colours:** each time of day's sky, mist and dark come from `river-valley`'s variant for that time.
- **Guessed:** the farm, a house and an outbuilding with no light in them.
