#!/usr/bin/env python3
"""Paint the `snowy-fields` backdrop and its variants for each time of day.

    python3 paint-snowy-fields.py [OUT_DIR]

It needs numpy and Pillow, and no image model or photo. The country is drawn once, as flat layers
that each say where they are and how much of them is snow. Each time of day then gives the same
layers its own colours, taken from the other levels' plates, so every variant has the same
composition. By default the pictures land in ../, where the game finds them.
"""

import math
import os
import random
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

WIDTH, HEIGHT = 1536, 1024
# Drawn at twice the size, for soft edges.
S = 2
W, H = WIDTH * S, HEIGHT * S
rng = random.Random(1911)
noise_rng = np.random.default_rng(1911)


def up(v):
    """The row that lies `v` of the picture's height over its foot."""
    return (1 - v) * H


def noise(cells_x, cells_y, octaves=4):
    """Soft noise from 0 to 1, about `cells_x` by `cells_y` blots across the picture."""
    total, weight, out = 0.0, 0.0, np.zeros((H, W), np.float32)
    for o in range(octaves):
        k = 2**o
        grid = noise_rng.random((max(2, int(cells_y * k) + 1), max(2, int(cells_x * k) + 1)), np.float32)
        layer = Image.fromarray((grid * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)
        out += np.asarray(layer, np.float32) / 255 * 0.5**o
        weight += 0.5**o
    out /= weight
    low, high = np.percentile(out, [2, 98])
    return np.clip((out - low) / (high - low), 0, 1)


def ease(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def ridge(base, waves):
    """The height of a line of land along the picture: `waves` are (height, length as a share of the width, start)."""
    x = np.arange(W) / W
    return base + sum(h * np.sin(2 * np.pi * (x / long + start)) for h, long, start in waves)


class Layer:
    """What stands at one distance: `cover`, where it is, and `snow`, how white it is there."""

    def __init__(self):
        self.cover = Image.new("L", (W, H), 0)
        self.snow = Image.new("L", (W, H), 0)
        self._c = ImageDraw.Draw(self.cover)
        self._s = ImageDraw.Draw(self.snow)

    def shape(self, points, snow):
        self._c.polygon(points, fill=255)
        self._s.polygon(points, fill=int(255 * snow))

    def line(self, points, snow, wide):
        self._c.line(points, fill=255, width=max(1, round(wide)), joint="curve")
        self._s.line(points, fill=int(255 * snow), width=max(1, round(wide)), joint="curve")

    def land(self, line, snow=0.0):
        self.shape([(x, up(line[x])) for x in range(0, W, 4)] + [(W, up(line[-1])), (W, H), (0, H)], snow)

    def arrays(self, blur=0.0):
        soft = (lambda i: i.filter(ImageFilter.GaussianBlur(blur * S))) if blur else (lambda i: i)
        return np.asarray(soft(self.cover), np.float32) / 255, np.asarray(soft(self.snow), np.float32) / 255


def spruce(to, x, foot, high, white):
    """A spruce from its lowest boughs up, each with its snow over the dark under it."""
    wide = high * rng.uniform(0.15, 0.21)
    tiers = max(6, int(high / (5 * S)))
    to.shape([(x - wide * 0.55, foot), (x, foot - high), (x + wide * 0.55, foot)], 0.02)
    for k in range(tiers):
        t = k / tiers
        y = foot - high * (0.04 + 0.93 * t)
        for side in (-1, 1):
            reach = wide * (1 - t) ** 0.8 * rng.uniform(0.7, 1.2) + S
            drop = reach * rng.uniform(0.4, 0.75)
            thick = high / tiers * rng.uniform(1.0, 1.6)
            to.shape([(x, y - thick * 0.6), (x + side * reach, y + drop), (x + side * reach * 0.6, y + drop + thick * 0.35), (x, y + thick)], rng.uniform(0, 0.1))
            if rng.random() < white:
                a, b = rng.uniform(0.05, 0.3), rng.uniform(0.7, 1)
                to.line([(x + side * reach * a, y - thick * 0.5 + (drop + thick * 0.5) * a), (x + side * reach * b, y - thick * 0.45 + (drop + thick * 0.45) * b)], rng.uniform(0.35, 0.72), thick * rng.uniform(0.25, 0.5))


def pine(to, x, foot, high, white):
    to.line([(x, foot), (x + high * 0.015, foot - high * 0.93)], 0.04, high * 0.022)
    for _ in range(9):
        t = rng.uniform(0.6, 1)
        cx, cy = x + high * rng.uniform(-0.13, 0.13) * (1.35 - t), foot - high * t
        r = high * rng.uniform(0.05, 0.085)
        cloud = [(cx + math.cos(a) * r * rng.uniform(0.9, 1.5), cy + math.sin(a) * r * rng.uniform(0.35, 0.6)) for a in np.linspace(0, 6.28, 12)]
        to.shape(cloud, rng.uniform(0.02, 0.1))
        if rng.random() < white:
            to.line([(cx - r, cy - r * 0.2), (cx, cy - r * 0.45), (cx + r * 0.9, cy - r * 0.15)], rng.uniform(0.35, 0.7), r * 0.34)


def birch(to, x, foot, high, white):
    """A bare tree white with frost: boughs that rise, and fine twigs that hang from them."""
    to.line([(x, foot), (x + high * rng.uniform(-0.03, 0.03), foot - high * 0.8)], 0.22, high * 0.017)
    for _ in range(int(20 + high / (3 * S))):
        t = rng.uniform(0.25, 0.8)
        side = rng.choice((-1, 1))
        rise, out = high * rng.uniform(0.08, 0.24), side * high * rng.uniform(0.03, 0.2) * (1.25 - t)
        y = foot - high * t
        tip = (x + out, y - rise)
        to.line([(x, y), (x + out * 0.6, y - rise * 0.75), tip], white * rng.uniform(0.4, 0.8), high * 0.007)
        for _ in range(4):
            u = rng.uniform(0.3, 1)
            px, py = x + out * u, y - rise * u
            to.line([(px, py), (px + side * high * rng.uniform(0.01, 0.045), py + high * rng.uniform(-0.05, 0.03)), (px + side * high * rng.uniform(0.02, 0.06), py + high * rng.uniform(0.02, 0.12))], white * rng.uniform(0.6, 1), high * 0.005)


def bush(to, x, foot, high):
    for _ in range(22):
        lean = rng.uniform(-0.75, 0.75)
        to.line([(x + rng.uniform(-0.2, 0.2) * high, foot), (x + lean * high * 0.5, foot - high * 0.6), (x + lean * high, foot - high * rng.uniform(0.7, 1))], rng.uniform(0.1, 0.6), max(1, high * 0.03))


def wood(to, line, high, gap, kinds, white, clearings=()):
    """An edge of forest along `line`, dark inside, thick with trees of about `high`, open at `clearings`: (from, to) of the width."""
    x = -high
    trees = []
    while x < W + high:
        x += gap * rng.uniform(0.4, 1.6)
        at = min(W - 1, max(0, int(x)))
        room = 1.0
        for a, b in clearings:
            room = min(room, max(0.0, max(a * W - x, x - b * W) / (0.05 * W)))
        if room <= 0 or (room < 1 and rng.random() > 0.35 + 0.65 * room):
            continue
        # In stands: tall here, and lower there.
        stand = 0.82 + 0.2 * math.sin(x / W * 23 + 1) * math.sin(x / W * 9.3 + 2)
        trees.append((x, up(line[at]) + rng.uniform(-1, 1) * 3 * S, high * stand * (0.5 + 0.5 * room) * rng.uniform(0.72, 1.2), room))
    for x, foot, tall, room in trees:
        if room > 0.7:
            inside = tall * rng.uniform(0.35, 0.62)
            to.shape([(x - gap * 1.6, foot + 2 * S), (x, foot - inside), (x + gap * 1.6, foot + 2 * S)], 0.03)
    for x, foot, tall, _ in sorted(trees, key=lambda t: t[1]):
        kind = rng.choices((spruce, pine, birch), kinds)[0]
        kind(to, x, foot, tall * (1.08 if kind is pine else 0.86 if kind is birch else 1), white)


def farm(to, x, foot, long, high):
    """A low house seen from its long side: a dark wall under a great roof of snow. No light in it."""
    wall, over = high * 0.34, long * 0.06
    to.shape([(x, foot), (x, foot - wall), (x + long, foot - wall), (x + long, foot)], 0.05)
    to.shape([(x - over, foot - wall * 0.92), (x + long * 0.1, foot - high), (x + long * 0.9, foot - high), (x + long + over, foot - wall * 0.92)], 0.86)
    to.line([(x - over, foot - wall * 0.9), (x + long + over, foot - wall * 0.9)], 0.12, high * 0.05)


def country():
    """The layers from the furthest to the nearest: each one's `cover` and `snow`, how far into the air's colour it goes, and how much of its foot lies in mist."""
    out = []

    far = Layer()
    line = ridge(0.505, [(0.008, 0.9, 0.1), (0.005, 0.37, 0.3)])
    far.land(line, 0.12)
    wood(far, line - 0.004, 0.022 * H, 5 * S, (5, 1, 1), 0.25)
    out.append((*far.arrays(1.2), 0.78, 0.25))

    hills = Layer()
    line = ridge(0.468, [(0.014, 0.7, 0.55), (0.006, 0.29, 0.1)])
    hills.land(line, 0.55)
    wood(hills, line, 0.042 * H, 5 * S, (5, 1, 2), 0.4, [(0.42, 0.5), (0.9, 0.95)])
    out.append((*hills.arrays(0.8), 0.52, 0.5))

    edge = Layer()
    line = ridge(0.405, [(0.01, 0.8, 0.2), (0.004, 0.31, 0.6)])
    edge.land(line, 0.8)
    wood(edge, line + 0.004, 0.098 * H, 6.5 * S, (8, 1, 3), 0.5, [(0.45, 0.62)])
    out.append((*edge.arrays(0.35), 0.16, 0.45))

    near = Layer()
    line = ridge(0.378, [(0.007, 0.65, 0.8), (0.004, 0.27, 0.35)])
    near.land(line, 0.84)
    at = lambda share: up(line[int(share * W)]) + 2 * S
    # Before the wood, so that the snow on their roofs shows against the dark.
    farm(near, 0.318 * W, at(0.33), 0.05 * W, 0.034 * H)
    farm(near, 0.386 * W, at(0.395), 0.03 * W, 0.024 * H)
    birch(near, 0.302 * W, at(0.302), 0.085 * H, 0.8)
    birch(near, 0.377 * W, at(0.377), 0.1 * H, 0.8)
    birch(near, 0.55 * W, at(0.55), 0.07 * H, 0.75)
    for share, tall in ((0.13, 0.1), (0.155, 0.075), (0.77, 0.09), (0.8, 0.105), (0.816, 0.07)):
        birch(near, share * W, at(share) + 5 * S, tall * H, 0.8)
    for clump in (0.05, 0.225, 0.45, 0.47, 0.64, 0.69, 0.9):
        for _ in range(rng.randint(3, 6)):
            share = min(0.99, max(0.01, clump + rng.gauss(0, 0.012)))
            bush(near, share * W, at(share) + rng.uniform(0, 5) * S, rng.uniform(0.012, 0.028) * H)
    out.append((*near.arrays(0.25), 0.1, 0.0))
    return out


# Colours of the sky's top, of the sky low down, of the mist, of what is dark and of snow in that light.
TIMES = {
    "": ("#aeb0b8", "#cacad0", "#bcbec6", "#33403f", "#dfe2e8"),
    "early-morning": ("#566c93", "#8193bd", "#7484a8", "#22304a", "#a3b3d6"),
    "sunrise": ("#77778b", "#cda294", "#ab8f92", "#3c3a40", "#dcbfb8"),
    "daytime": ("#9b9696", "#c0b0a8", "#a8a19d", "#3a403b", "#d8d2cd"),
    "sunset": ("#606072", "#a1827f", "#857379", "#2e2d36", "#b9a4a8"),
    "evening": ("#3b426a", "#5f5e8a", "#50527a", "#181c31", "#8086b2"),
    "night": ("#18253a", "#263a50", "#22344a", "#08111c", "#48627f"),
}


def rgb(colour):
    return np.array([int(colour[i : i + 2], 16) for i in (1, 3, 5)], np.float32) / 255


def paint(layers, clouds, drifts, mists, strokes, colours):
    top, low, mist, dark, snow = map(rgb, colours)
    v = (1 - (np.arange(H, dtype=np.float32) + 0.5) / H)[:, None]
    mix = lambda a, b, t: a + (b - a) * t[..., None]
    # A quiet, closed sky: long banks of cloud, lighter towards the land.
    height = ease(0.5, 0.98, np.broadcast_to(v, (H, W)))
    sky = mix(low, top, np.clip(height + 0.6 * (clouds - 0.5), 0, 1)) * (0.95 + 0.11 * clouds)[..., None]
    out = sky
    for i, (cover, white, air, foot) in enumerate(layers):
        # Brushwork in the woods, and hardly any on the open snow.
        brush = 0.2 if i == len(layers) - 1 else 1.0
        shade = white * (1 - 0.14 * brush * (1 - strokes))
        if i == len(layers) - 1:
            # The open field, in long low drifts, darker in their lee.
            field = np.clip((0.4 - v) / 0.4, 0, 1)
            shade = shade * (0.88 + 0.12 * drifts - 0.12 * field)
        body = mix(dark, snow, np.clip(shade, 0, 1))
        body = body * (1 + 0.12 * brush * (strokes - 0.5))[..., None]
        line = 0.505 - 0.043 * i
        lying = foot * ease(0.055, 0.0, np.abs(v - line + 0.012)) * (0.35 + 0.65 * mists)
        body = mix(body, mist, np.clip(air + lying, 0, 1))
        out = out + (body - out) * cover[..., None]
    # Mist over the foot of the wood in drifts, and the calm, hazy third that the game's own land stands before.
    drift = 0.4 * np.exp(-(((v - 0.375) / 0.022) ** 2)) * ease(0.35, 0.85, mists) + 0.62 * ease(0.33, 0.04, v) * (0.75 + 0.25 * mists)
    out = mix(out, mist, np.clip(drift, 0, 1))
    image = Image.fromarray((np.clip(out, 0, 1) * 255 + noise_rng.random((H, W, 1), np.float32)).clip(0, 255).astype(np.uint8))
    return image.resize((WIDTH, HEIGHT), Image.LANCZOS)


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(here)
    layers = country()
    clouds = 0.65 * noise(2.2, 9) + 0.35 * noise(5, 26, 3)
    drifts = 0.75 * noise(1.6, 16, 2) + 0.25 * noise(3, 40, 2)
    mists = noise(3.4, 12, 3)
    strokes = noise(70, 160, 2)
    for time, colours in TIMES.items():
        folder = os.path.join(out, time)
        os.makedirs(folder, exist_ok=True)
        path = os.path.join(folder, "snowy-fields.jpg")
        paint(layers, clouds, drifts, mists, strokes, colours).save(path, quality=86, optimize=True, progressive=True)
        print(path, os.path.getsize(path) // 1024, "KB")


if __name__ == "__main__":
    main()
