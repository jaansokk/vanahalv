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
