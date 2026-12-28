"""Write the prompt of each backdrop's variant for a time of day, to prompts/times/TIME/PLATE.txt.

    python3 compose-times.py

Each variant is repainted from its plate with the image edits endpoint, so it keeps the plate's
composition (generate-times.sh). The prompt follows the recipe of the plates, in four blocks: the
rule for the edit in place of the reference rule, the subject at the time of day, the style with
two or three colours from that time of day's light, and the composition. The light of each time
of day follows its preset in src/lib/atmosphere.ts, and none has a clear sky.
"""

from pathlib import Path

HERE = Path(__file__).resolve().parent

# What each plate shows, as painted, so the edit keeps it.
SUBJECTS = {
    "misty-forest": "a deep misty northern forest: tall, straight, dark spruce, pine and birch trunks receding into fog, and the ground lost in low mist.",
    "mossy-forest": "an old northern spruce forest with a few birches: straight dark trunks standing on low hummocks of thick green moss.",
    "dark-misty-forest": "a dark, dense spruce and pine forest swallowed by cold mist, the far trees only shapes.",
    "forest-road": "a northern mixed forest of leaning birches, alders, spruces and pines on either side of an opening, over a floor of brown leaf litter.",
    "lake": "a calm forest lake: still dark water in the lower part, a far shore of spruce and pine with a fringe of reeds mirrored in it, and further treelines behind.",
    "bog-at-dawn": "an open northern raised bog: flat grass and heather running to a low horizon, small crooked pines alone or in pairs, and a distant dark forest edge.",
    "village-edge": "the edge of an old northern village: a misty meadow in front, a few small, plain log houses far away among birches and willows, and a forest line behind.",
    "river-valley": "a broad wooded river valley: a flat floor of pale sedge with a broken line of alder and willow, one long, even far slope of pine with small bare patches of sandstone, and two more low, level wooded rims behind.",
    "reed-shore": "the low shore of a very wide lake: calm water, low tongues and islands of reeds with a few rounded bushes, and a straight, level horizon with a very thin, even strip of far woodland.",
    "far-castle": "rolling forested hills and misty meadows, with a small, plain castle far away on a distant hill.",
}

# Plates that show buildings keep them as they are, small and plain.
BUILDINGS = {"village-edge", "far-castle"}

# The light of each time of day, after its preset, and two or three colours from its light group.
TIMES = {
    "early-morning": (
        "the blue hour before sunrise. There is no sun yet: an even, cool blue-grey light, and a soft overcast sky of slate blue, paler towards the horizon. Fog lies thick on the low ground and fills the hollows.",
        "slate blue, blue-grey and pale lavender grey",
    ),
    "sunrise": (
        "sunrise through a rose haze. The sun is hidden behind haze low on the right, and its warm gold glow spreads softly along the right of the horizon, under a dusky blue sky veiled by thin cloud. Low mist catches a little of the gold.",
        "dusky blue, rose and soft gold",
    ),
    "daytime": (
        "an overcast, foggy day. The sky is a flat, even grey-white with no sun to be seen, only a pale brightening high up. The light is soft and almost shadowless, and dense fog swallows the far planes.",
        "pale grey, grey-green and silver",
    ),
    "sunset": (
        "sunset behind haze. The sun is hidden low on the left behind a band of cloud and haze, and a muted amber glow lies along the left of the horizon, under a slate-blue sky. Mist rises from the low ground.",
        "slate blue, mauve and muted amber",
    ),
    "evening": (
        "blue dusk after sunset. The sky is a deep, veiled blue-violet with the last faint glow low on the left. The land is dark and cool, with violet-grey mist in the hollows.",
        "deep indigo, violet-grey and dim lavender",
    ),
    "night": (
        "night under a veiled sky. It is very dark: the land in near silhouette against a sky of dark navy cloud, lit only by a faint cool glow from a moon hidden behind the cloud. A thin blue haze lies over the low ground.",
        "blue-black, dark navy and cold grey-blue",
    ),
}

TEMPLATE = """Repaint this backdrop plate for another time of day. Keep its composition exactly: the same horizon line, the same shapes in the same places, and the same layered depth planes, each paler and softer than the one in front. Change only the light, the sky and the air.

The plate shows {subject}

The time of day is {light}

Style: painterly matte painting with simplified shapes and soft brush edges, atmospheric perspective, a limited and muted palette of {palette}, quiet and cinematic, like the backdrop of a lit diorama. Not photographic, not anime, no outlines.

Composition: keep the plate's even spread across the whole width, so the image works as a wide backdrop behind 3D objects. Keep the lower third calm and hazy. The sky stays veiled by cloud, haze or fog: no clear sky, no sun disc, no moon and no stars, since the game draws its own. Add nothing: no people, animals, text, signatures or frames.{buildings}
"""

BUILDINGS_RULE = " Keep the buildings as they are, small, plain and far away, with no churches, domes, crosses, carvings or ornament."


def main() -> None:
    for time, (light, palette) in TIMES.items():
        folder = HERE / "prompts" / "times" / time
        folder.mkdir(parents=True, exist_ok=True)
        for plate, subject in SUBJECTS.items():
            text = TEMPLATE.format(subject=subject, light=light, palette=palette, buildings=BUILDINGS_RULE if plate in BUILDINGS else "")
            (folder / f"{plate}.txt").write_text(text, encoding="utf-8")


if __name__ == "__main__":
    main()
