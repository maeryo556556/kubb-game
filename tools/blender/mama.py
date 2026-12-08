"""Models the mum (ママ) in Blender and writes assets/models/mama.glb (issue #201).

Run it with Blender 4.2 (or the `bpy` 4.2 module from PyPI):

    blender --background --python tools/blender/mama.py -- [--previews DIR]
    python tools/blender/mama.py [--previews DIR]          # with `pip install bpy==4.2.0` on Python 3.11

The parts are kept apart as tools/blender/kit.py describes. Look: issue #184's "refined low-poly" (案2), as the
viking's. The colors and motifs are the mum's own, as in src/game/characters.ts and src/components/thrower/Mama.tsx:
hair in a bun with a scrunchie, swept bangs and locks framing the face, lashes, a blouse with a round collar and puffed
sleeves under an apron tied in a bow at the back, and flat shoes. Every material is a plain color (no textures).
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import (  # noqa: E402
    ARM_R, HALF_WIDTH, R, TORSO_BOTTOM, TORSO_H,
    Part, arm_base, arm_ring, band, box, cylinder, face, front, neck_band, on_face, on_torso, place, run, shin, shoe,
    sphere, thigh, torso_shape, torus, tuft, v,
)

BODY_SHAPE = 'slim'
HALF = HALF_WIDTH[BODY_SHAPE]

# ---- Colors, as src/game/characters.ts and Mama.tsx ------------------------------------------------------------------

BODY = '#e57c93'
LEGS = '#3f4f7a'
SKIN = '#f6d3b8'
TRIM = '#fbf1dc'
HAIR = '#6b3a22'
SHOES = '#c0504d'
SOLE = '#7a2e2a'
SCRUNCHIE = '#f2c94c'
LASH = '#241a14'
COLLAR = '#ffffff'
FRILL = '#f3a6b6'

TOP = TORSO_BOTTOM + TORSO_H
WAIST = TORSO_BOTTOM + 0.07
r = lambda x, y, z: v((x * R, y * R, z * R))
BUN = (r(0, 0.92, 0.62), R * 0.42)


def head():
    p = Part('head')
    at = p.at
    p.add(sphere(R, 28, 20), SKIN, at())
    # Hair to below the ears, over the crown and down the back.
    p.add(sphere(R * 1.06, 24, 8, 0, 2 * math.pi, 0, math.pi * 0.3), HAIR, at())
    p.add(sphere(R * 1.05, 24, 16, 0, math.pi, 0, math.pi * 0.8), HAIR, at())
    # Bangs swept a little to her left over the forehead, ending above the brows.
    for k in (-1.5, -0.5, 0.5, 1.5):
        x = k * 0.22
        p.add(tuft(r(x * 0.6, 0.92, -0.45), r(x * 1.05 + 0.1, 0.88, -1.04), r(x * 1.1 + 0.15, 0.56, -1.0), R * 0.18), HAIR, at())
    # Locks down either side of the face, and behind them over the ears.
    for side in (-1, 1):
        p.add(tuft(r(side * 0.85, 0.6, -0.45), r(side * 1.12, 0, -0.42), r(side * 0.9, -0.72, -0.22), R * 0.25), HAIR, at())
        p.add(tuft(r(side * 0.95, 0.5, 0), r(side * 1.15, -0.2, 0.1), r(side * 0.86, -0.88, 0.25), R * 0.27), HAIR, at())
        p.add(tuft(r(side * 0.7, 0.4, 0.6), r(side * 0.95, -0.2, 0.62), r(side * 0.6, -0.8, 0.55), R * 0.25), HAIR, at())
    # A bun high at the back, tied with a scrunchie.
    at_bun, radius = BUN
    p.add(sphere(radius, 18, 14), HAIR, at(tuple(at_bun)))
    for k in range(3):
        ang = k * 2 * math.pi / 3
        twist = r(0.12 * math.cos(ang), 0.12 * math.sin(ang), 0.05)
        p.add(tuft(at_bun + twist - r(0, 0, 0.1), at_bun + twist * 2.2 + r(0, 0, 0.18), at_bun + twist * 0.5 + r(0, 0, 0.42), R * 0.15),
              HAIR, at())
    tilt = -math.atan2(at_bun.y, at_bun.z)
    p.add(torus(R * 0.3, R * 0.1, 10, 24), SCRUNCHIE, at(tuple(at_bun * 0.84), (tilt, 0, 0)))
    face(p, at, SKIN, brows=HAIR)
    # Lashes flicked up at the outer corner of each eye.
    ex, ey = R * 0.36, R * 0.1
    for side in (-1, 1):
        x, y = side * (ex + R * 0.12), ey + R * 0.1
        p.add(box(R * 0.16, R * 0.035, R * 0.03), LASH, at((x, y, on_face(x, y, 0.003)), (0, 0, side * 0.55)), bevel=R * 0.01)
    return p


def torso():
    p = Part('torso')
    torso_shape(p, BODY_SHAPE, HALF, BODY)
    on = lambda x, y, lift=0.0: on_torso(BODY_SHAPE, HALF, x, y, lift)
    back = lambda x, y, lift=0.0: on_torso(BODY_SHAPE, HALF, x, y, lift, back=True)
    neck_band(p, BODY)
    # A round collar.
    for side in (-1, 1):
        p.add(cylinder(0.046, 0.046, 0.008, 20), COLLAR, on(side * 0.045, TOP - 0.026, 0.005) @ place(rot=(math.pi / 2, 0, 0)), bevel=0.003)
    # The apron's bib, frilled at the top, and its straps up over the shoulders and down the back.
    bib = on(0, TORSO_BOTTOM + 0.31, 0.004)
    p.add(box(0.17, 0.2, 0.008), TRIM, bib, bevel=0.003)
    frill(p, bib @ place((0, 0.1, -0.002)), 0.18, 7)
    for side in (-1, 1):
        p.add(box(0.025, 0.13, 0.008), TRIM, on(side * 0.075, TOP - 0.07, 0.005), bevel=0.003)
        p.add(box(0.025, 0.008, 0.3), TRIM, place((side * 0.075, TOP + 0.004, 0)), bevel=0.003)
        p.add(box(0.025, 0.34, 0.008), TRIM, back(side * 0.075, TOP - 0.17, 0.005), bevel=0.003)
    band(p, BODY_SHAPE, HALF, WAIST, 0.035, TRIM)
    # The bow at the back: a knot, two loops and two tails.
    bow = back(0, WAIST, 0.014)
    p.add(box(0.03, 0.03, 0.02), TRIM, bow, bevel=0.006)
    for side in (-1, 1):
        p.add(torus(0.022, 0.009, 8, 16), TRIM, bow @ place((side * 0.036, 0.004, 0), (0, 0, side * 0.2), (1.25, 0.8, 1)))
        p.add(box(0.022, 0.1, 0.006), TRIM, bow @ place((side * 0.025, -0.06, 0), (0, 0, side * 0.25)), bevel=0.002)
    # The apron's skirt, hanging down over the thighs from the waist, frilled at the hem, with a pocket.
    skirt = place((0, WAIST - 0.14, -front(BODY_SHAPE, HALF, 0, TORSO_BOTTOM) - 0.006))
    p.add(box(0.26, 0.26, 0.008), TRIM, skirt, bevel=0.003)
    frill(p, skirt @ place((0, -0.13, 0)), 0.27, 10)
    p.add(box(0.085, 0.07, 0.006), FRILL, skirt @ place((0.055, -0.03, -0.006)), bevel=0.002)
    p.add(box(0.087, 0.012, 0.008), TRIM, skirt @ place((0.055, 0.004, -0.008)), bevel=0.002)
    return p


def frill(p, at, width, lobes):
    """A frill `width` across: a strip in the frill's pink, scalloped along its edge."""
    p.add(box(width, 0.016, 0.01), FRILL, at, bevel=0.003)
    for k in range(lobes):
        x = (k + 0.5) / lobes * width - width / 2
        p.add(sphere(width / lobes * 0.55, 10, 6, 0, 2 * math.pi, math.pi / 2, math.pi / 2), FRILL,
              at @ place((x, -0.006, 0), scale=(1, 1, 0.3)))


def arm(name):
    """A puffed sleeve at the shoulder, and a white cuff at the wrist."""
    p = Part(name)
    arm_base(p, BODY, SKIN)
    p.add(sphere(ARM_R * 1.55, 20, 14), BODY, p.at((0, -0.035, 0), scale=(1, 1.05, 1)))
    p.add(torus(ARM_R * 1.35, 0.01, 8, 20), BODY, p.at((0, -0.085, 0), (math.pi / 2, 0, 0)))
    arm_ring(p, 0.88, COLLAR, height=0.03)
    return p


# A flat shoe: lower than the others, rounded at the toe.
FLAT = [
    (0.055, 0.012, 0.038, 0.04),
    (0.025, 0.012, 0.047, 0.05),
    (-0.025, 0.012, 0.052, 0.042),
    (-0.075, 0.012, 0.052, 0.032),
    (-0.11, 0.012, 0.045, 0.026),
    (-0.133, 0.012, 0.03, 0.018),
    (-0.142, 0.012, 0.01, 0.008),
]


def leg(side):
    f = shoe(f'foot_{side}', SHOES, SOLE, FLAT, sole_h=0.012)
    # A strap across the instep.
    f.add(box(0.1, 0.008, 0.016), SHOES, f.at((0, 0.056, -0.01), (0.25, 0, 0)), bevel=0.003)
    return [thigh(f'thigh_{side}', LEGS), shin(f'shin_{side}', LEGS), f]


def parts():
    return [head(), torso(), arm('arm_l'), arm('arm_r'), *leg('l'), *leg('r')]


if __name__ == '__main__':
    run('mama', HALF, parts)
