"""Models the lumberjack (木こり) in Blender and writes assets/models/lumberjack.glb (issue #201).

Run it with Blender 4.2 (or the `bpy` 4.2 module from PyPI):

    blender --background --python tools/blender/lumberjack.py -- [--previews DIR]
    python tools/blender/lumberjack.py [--previews DIR]          # with `pip install bpy==4.2.0` on Python 3.11

The parts are kept apart as tools/blender/kit.py describes. Look: issue #184's "refined low-poly" (案2), as the
viking's. The colors and motifs are the lumberjack's own, as in src/game/characters.ts and
src/components/thrower/Lumberjack.tsx: a ribbed beanie with a pompom, a full beard and bushy brows, a buffalo-check
shirt with its sleeves rolled up, braces, jeans turned up over work boots, and an axe on the back. Every material is a
plain color (no textures).
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import (  # noqa: E402
    ARM_LEN, BLOCK_BEVEL, HALF_WIDTH, R, TORSO_BOTTOM, TORSO_H,
    Part, arm_base, arm_ring, band, box, cylinder, face, jitter, leg_ring, neck_band, on_torso, place, rolled_sleeve, run,
    shin, shoe, sphere, thigh, torso_shape, tuft, v,
)

BODY_SHAPE = 'block'
HALF = HALF_WIDTH[BODY_SHAPE]

# ---- Colors, as src/game/characters.ts and Lumberjack.tsx ------------------------------------------------------------

BODY = '#c23b30'
LEGS = '#2f4a6b'
SKIN = '#e0ac7e'
BEANIE = '#2e7d4f'
TRIM = '#f4f4f4'
HAIR = '#5a3a22'
SHOES = '#3b2a1c'
SOLE = '#1f150d'
RIB = '#24653f'
CHECK = '#6e1a14'
CROSSING = '#2e0d0a'
BUTTON = '#e8dcc0'
BRACES = '#2f2620'
CLIP = '#c9a54a'
WOOD = '#8a5a32'
STEEL = '#9aa3ab'
EDGE = '#e1e6ea'
GRIP = '#3b2a1c'
TURN_UP = '#4f6f96'
BOOT_TOP = '#b08a5a'

TOP = TORSO_BOTTOM + TORSO_H
FRONT = 0.13  # how far the block torso's front is ahead of its axis
r = lambda x, y, z: v((x * R, y * R, z * R))
# The beanie's cuff, from its bottom to its top, clear of the brows.
CUFF = {'bottom': R * 0.38, 'top': R * 0.72, 'radius': R * 1.04}


def head():
    p = Part('head')
    at = p.at
    p.add(sphere(R, 28, 20), SKIN, at())
    beanie(p, at)
    beard(p, at)
    face(p, at, SKIN, mouth=False)
    return p


def beanie(p, at):
    """A slouchy beanie with a ribbed cuff and a pompom, over hair showing at the back below it."""
    c = CUFF
    p.add(sphere(R * 1.0, 28, 12, 0, 2 * math.pi, 0, math.pi / 2), BEANIE, at((0, c['top'] - R * 0.12, 0), scale=(1, 1.04, 1)))
    p.add(cylinder(c['radius'], c['radius'] * 1.02, c['top'] - c['bottom'], 32), BEANIE, at((0, (c['bottom'] + c['top']) / 2, 0)),
          bevel=R * 0.04)
    ribs = 18
    for k in range(ribs):
        ang = (k + 0.5) * 2 * math.pi / ribs
        out = c['radius'] + R * 0.008
        p.add(cylinder(R * 0.035, R * 0.035, c['top'] - c['bottom'] - R * 0.06, 6), RIB,
              at((out * math.sin(ang), (c['bottom'] + c['top']) / 2, out * math.cos(ang))))
    # A fluffy pompom: a ball with its surface tufted.
    verts, faces = sphere(R * 0.32, 16, 12)
    verts = [q * (1 + 0.12 * (jitter(i) - 0.5)) for i, q in enumerate(verts)]
    p.add((verts, faces), TRIM, at((0, c['top'] + R * 0.98, 0)))
    p.add(sphere(R * 1.03, 24, 8, 0, math.pi, math.pi * 0.36, math.pi * 0.36), HAIR, at())


def beard(p, at):
    """A full, bushy beard from the sideburns down, a moustache over it, and bushy brows."""
    p.add(sphere(R * 0.64, 20, 14), HAIR, at((0, -R * 0.5, -R * 0.45), scale=(1.22, 1.05, 0.8)))
    for k in (-2, -1, 0, 1, 2):
        x = k * 0.2
        drop = 1.25 + 0.25 * (1 - abs(k) / 2)
        p.add(tuft(r(x, -0.55, -0.8 + abs(k) * 0.08), r(x * 1.1, -0.95, -1.0), r(x * 1.05, -drop, -0.76), R * 0.23), HAIR, at())
    for k in (-1.5, -0.5, 0.5, 1.5):
        x = k * 0.2
        p.add(tuft(r(x, -0.5, -0.86), r(x * 1.15, -0.85, -1.08), r(x * 1.1, -1.18, -0.9), R * 0.16), HAIR, at())
    for side in (-1, 1):
        # Sideburns running down into the beard.
        p.add(tuft(r(side * 0.9, 0.3, -0.1), r(side * 1.03, -0.3, -0.35), r(side * 0.72, -0.95, -0.6), R * 0.21), HAIR, at())
        p.add(tuft(r(side * 0.92, 0.05, 0.1), r(side * 1.0, -0.45, -0.1), r(side * 0.75, -1.0, -0.35), R * 0.18), HAIR, at())
        # The moustache.
        p.add(tuft(r(side * 0.05, -0.25, -0.99), r(side * 0.4, -0.22, -1.1), r(side * 0.64, -0.46, -0.88), R * 0.13), HAIR, at())
        # A bushy brow.
        p.add(tuft(r(side * 0.15, 0.3, -0.99), r(side * 0.42, 0.4, -0.99), r(side * 0.72, 0.26, -0.78), R * 0.1), HAIR, at())


STRIPE = 0.05
ACROSS = [TORSO_BOTTOM + up for up in (0.12, 0.28, 0.44)]


def torso():
    p = Part('torso')
    torso_shape(p, BODY_SHAPE, HALF, BODY)
    # The check: stripes round the shirt, stripes down each face, and darker where they cross.
    for y in ACROSS:
        band(p, BODY_SHAPE, HALF, y, STRIPE, CHECK, out=0.002, bevel=0.0)
    down_h = TORSO_H - 2 * BLOCK_BEVEL
    mid = TORSO_BOTTOM + TORSO_H / 2
    for turn, half, out, downs in ((0, HALF, FRONT, (-0.105, 0.105)), (math.pi, HALF, FRONT, (-0.105, 0.105)),
                                   (math.pi / 2, FRONT, HALF, (0,)), (-math.pi / 2, FRONT, HALF, (0,))):
        face_at = place(rot=(0, turn, 0))
        for x in downs:
            p.add(box(STRIPE, down_h, 0.004), CHECK, face_at @ place((x, mid, -out - 0.003)), smooth=False)
            for y in ACROSS:
                p.add(box(STRIPE, STRIPE, 0.004), CROSSING, face_at @ place((x, y, -out - 0.005)), smooth=False)
    neck_band(p, BODY)
    on = lambda x, y, lift=0.0: on_torso(BODY_SHAPE, HALF, x, y, lift)
    for side in (-1, 1):
        p.add(box(0.08, 0.045, 0.008), CHECK, on(side * 0.05, TOP - 0.03, 0.008) @ place(rot=(0, 0, side * 0.55)), bevel=0.003)
    for up in (0.15, 0.25, 0.35, 0.45):
        p.add(cylinder(0.01, 0.01, 0.006, 12), BUTTON, on(0, TORSO_BOTTOM + up, 0.009) @ place(rot=(math.pi / 2, 0, 0)), bevel=0.002)
    band(p, BODY_SHAPE, HALF, TORSO_BOTTOM + 0.04, 0.08, LEGS, out=0.008)
    # Braces: down the front to clips at the jeans, over the shoulders, and crossed on the back.
    for side in (-1, 1):
        p.add(box(0.035, TORSO_H - 0.08, 0.006), BRACES, place((side * 0.1, (TORSO_BOTTOM + TOP) / 2 + 0.04, -FRONT - 0.012)), bevel=0.002)
        p.add(box(0.042, 0.03, 0.008), CLIP, place((side * 0.1, TORSO_BOTTOM + 0.09, -FRONT - 0.017)), metal=True, bevel=0.002)
        p.add(box(0.035, 0.008, FRONT * 2 + 0.024), BRACES, place((side * 0.1, TOP + 0.004, 0)), bevel=0.002)
        p.add(box(0.035, TORSO_H - 0.02, 0.006), BRACES, place((0, (TORSO_BOTTOM + TOP) / 2 + 0.04, FRONT + 0.012), (0, 0, side * 0.36)),
              bevel=0.002)
    axe(p)
    return p


def axe(p):
    """The axe, leaning across the back, its head up at the right shoulder."""
    at = place((0, TORSO_BOTTOM + TORSO_H * 0.55, FRONT + 0.045), (0, 0, 0.5))
    p.add(cylinder(0.016, 0.02, 0.62, 12), WOOD, at)
    p.add(cylinder(0.023, 0.023, 0.07, 12), GRIP, at @ place((0, -0.26, 0)), bevel=0.004)
    p.add(sphere(0.022, 10, 6), WOOD, at @ place((0, -0.31, 0), scale=(1, 0.7, 1)))
    # The head: a wedge from the eye round the haft out to the edge, flaring wider toward it.
    head_at = at @ place((0, 0.26, 0))
    p.add(box(0.05, 0.06, 0.034), STEEL, head_at @ place((0.012, 0, 0)), metal=True, bevel=0.004)
    blade = [v((0.03, -0.03, -0.011)), v((0.03, 0.03, -0.011)), v((0.115, 0.055, -0.004)), v((0.115, -0.055, -0.004))]
    verts = blade + [q * v((1, 1, -1)) for q in blade]
    faces = [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    p.add((verts, faces), STEEL, head_at, metal=True, bevel=0.003)
    p.add(box(0.012, 0.112, 0.01), EDGE, head_at @ place((0.12, 0, 0)), metal=True, bevel=0.003)


def arm(name):
    """A check stripe round the upper arm, and the sleeve rolled up to the elbow."""
    p = Part(name)
    arm_base(p, BODY, SKIN, sleeve_to=0.58)
    arm_ring(p, 0.25, CHECK, height=STRIPE, grow=1.03, bevel=0.0)
    p.add(box(0.014, ARM_LEN * 0.5, 0.02), CHECK, p.at((0, -ARM_LEN * 0.29, -0.042)), smooth=False)
    rolled_sleeve(p, BODY)
    return p


# Work boots: chunky, on a thick dark sole.
BOOT = [
    (0.06, 0.022, 0.046, 0.08),
    (0.025, 0.022, 0.056, 0.08),
    (-0.025, 0.022, 0.06, 0.066),
    (-0.075, 0.022, 0.06, 0.048),
    (-0.11, 0.022, 0.052, 0.036),
    (-0.136, 0.022, 0.034, 0.024),
    (-0.146, 0.022, 0.012, 0.01),
]


def leg(side):
    s = shin(f'shin_{side}', LEGS)
    # The boots' legs, padded at the top, under the jeans turned up.
    leg_ring(s, 0.065, 0.11, SHOES, out=0.006)
    leg_ring(s, 0.124, 0.02, BOOT_TOP, out=0.009, bevel=0.006)
    leg_ring(s, 0.152, 0.036, TURN_UP, out=0.007, bevel=0.006)
    f = shoe(f'foot_{side}', SHOES, SOLE, BOOT, sole_h=0.022)
    # Laces up the front of the boot.
    for k in range(3):
        f.add(box(0.04, 0.005, 0.006), BOOT_TOP, f.at((0, 0.094 - k * 0.006, -0.02 - k * 0.018), (0.5, 0, 0)), bevel=0.0015)
    return [thigh(f'thigh_{side}', LEGS), s, f]


def parts():
    return [head(), torso(), arm('arm_l'), arm('arm_r'), *leg('l'), *leg('r')]


if __name__ == '__main__':
    run('lumberjack', HALF, parts)
