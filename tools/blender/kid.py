"""Models the kid (こども) in Blender and writes assets/models/kid.glb (issue #201).

Run it with Blender 4.2 (or the `bpy` 4.2 module from PyPI):

    blender --background --python tools/blender/kid.py -- [--previews DIR]
    python tools/blender/kid.py [--previews DIR]          # with `pip install bpy==4.2.0` on Python 3.11

The parts are kept apart as tools/blender/kit.py describes. Look: issue #184's "refined low-poly" (案2), as the
viking's. The colors and motifs are the kid's own, as in src/game/characters.ts and src/components/thrower/Kid.tsx:
a round yellow school hat with a red band, a plaster on the cheek, a striped T-shirt with a name tag, shorts, a school
satchel on the back, white socks with a red stripe and sneakers. Every material is a plain color (no textures).
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import (  # noqa: E402
    HALF_WIDTH, R, TORSO_BOTTOM, TORSO_H,
    Part, arm_base, arm_ring, band, box, cylinder, ears, face, front, girth, leg_ring, on_face, on_torso, place, run,
    shin, shoe, sphere, thigh, torso_shape, torus, tuft, v,
)

BODY_SHAPE = 'round'
HALF = HALF_WIDTH[BODY_SHAPE]

# ---- Colors, as src/game/characters.ts and Kid.tsx -------------------------------------------------------------------

BODY = '#55b4e6'
LEGS = '#f6d0a8'
SKIN = '#f6d0a8'
HAT = '#ffd23a'
TRIM = '#d93c3c'
HAIR = '#3a2618'
SHOES = '#3d6fd9'
SHORTS = '#2c3e78'
WHITE = '#ffffff'
PLASTER = '#f0c48e'
FLAP = '#b52f2f'
CLASP = '#d9b43a'

r = lambda x, y, z: v((x * R, y * R, z * R))
# The hat sits high, its brim clear of the brows.
HAT_Y = R * 0.5
# The satchel on the back: its middle's height, and its size.
SATCHEL = {'y': TORSO_BOTTOM + 0.31, 'width': 0.24, 'height': 0.27, 'depth': 0.15}


def head():
    p = Part('head')
    at = p.at
    p.add(sphere(R, 28, 20), SKIN, at())
    # The round hat of a Japanese school kid: a crown, a wide brim, and a band round it.
    p.add(sphere(R * 1.05, 28, 10, 0, 2 * math.pi, 0, math.pi / 2), HAT, at((0, HAT_Y, 0), scale=(1, 0.85, 1)))
    p.add(cylinder(R * 1.5, R * 1.56, R * 0.06, 36), HAT, at((0, HAT_Y + R * 0.03, 0)), bevel=R * 0.02)
    p.add(cylinder(R * 1.045, R * 1.07, R * 0.16, 32), TRIM, at((0, HAT_Y + R * 0.13, 0)), bevel=R * 0.015)
    p.add(sphere(R * 0.07, 10, 6), HAT, at((0, HAT_Y + R * 0.88, 0)))
    # Short hair at the back and sides, and tufts at the temples under the brim.
    p.add(sphere(R * 1.04, 24, 10, 0, math.pi, math.pi * 0.15, math.pi * 0.57), HAIR, at())
    for side in (-1, 1):
        p.add(tuft(r(side * 0.86, 0.55, -0.35), r(side * 1.05, 0.28, -0.46), r(side * 0.96, 0.05, -0.3), R * 0.18), HAIR, at())
        p.add(tuft(r(side * 0.6, 0.5, -0.75), r(side * 0.66, 0.36, -0.95), r(side * 0.5, 0.3, -0.92), R * 0.12), HAIR, at())
    ears(p, at, SKIN)
    face(p, at, SKIN, brows=HAIR)
    # A plaster on the cheek, from a fall in the playground.
    x, y = -R * 0.52, -R * 0.02
    plaster = at((x, y, on_face(x, y, 0.002)), (0, 0.5, 0.4))
    p.add(box(R * 0.28, R * 0.1, R * 0.03), PLASTER, plaster, bevel=R * 0.012)
    p.add(box(R * 0.09, R * 0.08, R * 0.03), WHITE, plaster @ place((0, 0, -R * 0.006)), bevel=R * 0.01)
    return p


def torso():
    p = Part('torso')
    torso_shape(p, BODY_SHAPE, HALF, BODY)
    on = lambda x, y, lift=0.0: on_torso(BODY_SHAPE, HALF, x, y, lift)
    for up in (0.2, 0.34):
        band(p, BODY_SHAPE, HALF, TORSO_BOTTOM + up, 0.035, WHITE, out=0.006)
    # Shorts, round the bottom of the shirt.
    p.add(cylinder(0.17, 0.18, 0.13, 28), SHORTS, place((0, TORSO_BOTTOM, 0), scale=(1, 1, 0.85)), bevel=0.012)
    # A neckline.
    p.add(torus(0.085, 0.012, 8, 24), BODY, place((0, TORSO_BOTTOM + TORSO_H - 0.012, 0), (math.pi / 2, 0, 0)))
    # A name tag: a white card with a red tulip on it.
    tag = on(-0.1, TORSO_BOTTOM + 0.4, 0.004)
    p.add(box(0.07, 0.045, 0.006), WHITE, tag, bevel=0.002)
    p.add(sphere(0.01, 10, 6), TRIM, tag @ place((-0.02, 0.004, -0.004), scale=(1, 1.1, 0.5)))
    p.add(box(0.003, 0.014, 0.003), '#3c8a3c', tag @ place((-0.02, -0.01, -0.004)))
    p.add(box(0.03, 0.005, 0.003), '#9a9a9a', tag @ place((0.012, 0.006, -0.004)))
    p.add(box(0.03, 0.005, 0.003), '#9a9a9a', tag @ place((0.012, -0.006, -0.004)))
    satchel(p)
    return p


def satchel(p):
    """The satchel: its body, a darker flap over the back of it with a clasp, and a strap over each shoulder."""
    s = SATCHEL
    back = front(BODY_SHAPE, HALF, 0, s['y']) + s['depth'] / 2 - 0.02
    at = place((0, s['y'], back))
    p.add(box(s['width'], s['height'], s['depth']), TRIM, at, bevel=0.022)
    p.add(box(s['width'] + 0.006, s['height'] - 0.06, 0.012), FLAP, at @ place((0, 0.035, s['depth'] / 2 + 0.002)), bevel=0.005)
    p.add(box(s['width'] + 0.006, 0.012, s['depth'] - 0.02), FLAP, at @ place((0, s['height'] / 2 + 0.002, 0.01)), bevel=0.005)
    p.add(box(0.04, 0.032, 0.012), CLASP, at @ place((0, -0.075, s['depth'] / 2 + 0.01)), metal=True, bevel=0.003)
    middle = TORSO_BOTTOM + TORSO_H / 2
    for side in (-1, 1):
        # Over the shoulder, from the front to the back, following the torso round.
        across = girth(BODY_SHAPE, HALF, middle)
        deep = front(BODY_SHAPE, HALF, side * 0.1, middle) + 0.008
        high = (TORSO_H / 2) * math.sqrt(1 - (0.1 / across) ** 2) + 0.008
        p.add(torus(deep, 0.014, 8, 24, math.pi), TRIM, place((side * 0.1, middle, 0), scale=(1, high / deep, 1)) @ place(rot=(0, math.pi / 2, 0)))


def arm(name):
    """White cuffs at the wrists."""
    p = Part(name)
    arm_base(p, BODY, SKIN)
    arm_ring(p, 0.88, WHITE, height=0.028)
    return p


# Sneakers: chunkier than a low shoe, on a thick white sole.
SNEAKER = [
    (0.055, 0.02, 0.042, 0.05),
    (0.025, 0.02, 0.052, 0.064),
    (-0.025, 0.02, 0.058, 0.058),
    (-0.075, 0.02, 0.058, 0.042),
    (-0.11, 0.02, 0.05, 0.032),
    (-0.135, 0.02, 0.032, 0.022),
    (-0.145, 0.02, 0.01, 0.01),
]


def leg(side):
    s = shin(f'shin_{side}', LEGS)
    # White socks with a red stripe round the top.
    leg_ring(s, 0.065, 0.1, WHITE, out=0.003)
    leg_ring(s, 0.11, 0.014, TRIM, out=0.006)
    f = shoe(f'foot_{side}', SHOES, WHITE, SNEAKER, sole_h=0.02)
    # A white toe cap and a strap over the instep.
    f.add(sphere(0.05, 16, 6, 0, 2 * math.pi, 0, math.pi / 2), WHITE, f.at((0, 0.02, -0.112), scale=(1.12, 0.62, 0.72)))
    f.add(box(0.11, 0.008, 0.026), WHITE, f.at((0, 0.078, -0.02), (0.2, 0, 0)), bevel=0.003)
    return [thigh(f'thigh_{side}', LEGS), s, f]


def parts():
    return [head(), torso(), arm('arm_l'), arm('arm_r'), *leg('l'), *leg('r')]


if __name__ == '__main__':
    run('kid', HALF, parts)
