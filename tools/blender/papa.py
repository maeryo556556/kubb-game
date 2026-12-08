"""Models the dad (パパ) in Blender and writes assets/models/papa.glb (issue #201).

Run it with Blender 4.2 (or the `bpy` 4.2 module from PyPI):

    blender --background --python tools/blender/papa.py -- [--previews DIR]
    python tools/blender/papa.py [--previews DIR]          # with `pip install bpy==4.2.0` on Python 3.11

The parts are kept apart as tools/blender/kit.py describes. Look: issue #184's "refined low-poly" (案2), as the
viking's: round parts finely divided and smooth-shaded, hard edges bevelled. The colors and motifs are the dad's own,
as in src/game/characters.ts and src/components/thrower/Papa.tsx: side-parted hair and round glasses, a shirt and a
striped tie with a pen in the pocket, sleeves rolled up, a watch on the left wrist, chinos with turn-ups, and leather
shoes. Every material is a plain color (no textures).
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import (  # noqa: E402
    ARM_LEN, ARM_R, HALF_WIDTH, R, TORSO_BOTTOM, TORSO_H,
    Part, arm_base, arm_ring, band, box, cylinder, ears, face, neck_band, on_torso, place, rolled_sleeve, run,
    shin, shoe, sphere, thigh, torso_shape, torus, tube, tuft, v,
)

BODY_SHAPE = 'barrel'
HALF = HALF_WIDTH[BODY_SHAPE]

# ---- Colors, as src/game/characters.ts and Papa.tsx -----------------------------------------------------------------

BODY = '#8fb4de'
LEGS = '#a88d5e'
SKIN = '#efc39b'
TRIM = '#2b3f6b'
HAIR = '#3b2a1e'
SHOES = '#5a3825'
SOLE = '#2a1a10'
COLLAR = '#e3edf7'
POCKET = '#7d9fc6'
STRIPE = '#b8433a'
BELT = '#4a3020'
BUCKLE = '#cfc6b0'
FRAME = '#2a2a2a'
WATCH = '#d8c07a'
TURN_UP = '#8f7548'

TOP = TORSO_BOTTOM + TORSO_H
r = lambda x, y, z: v((x * R, y * R, z * R))


def head():
    p = Part('head')
    at = p.at
    p.add(sphere(R, 28, 20), SKIN, at())
    # Short hair parted on the left: a cap over the crown, the back down to the nape, and the sides kept short.
    p.add(sphere(R * 1.05, 24, 8, 0, 2 * math.pi, 0, math.pi * 0.3), HAIR, at())
    p.add(sphere(R * 1.045, 24, 14, 0, math.pi, 0, math.pi * 0.66), HAIR, at())
    # Locks swept across the top from the parting, and a short one falling the other way.
    locks = [
        ((-0.35, 1.0, 0.1), (0.1, 1.16, -0.55), (0.72, 0.75, -0.72), 0.22),
        ((-0.3, 0.98, -0.2), (0.02, 1.02, -0.88), (0.46, 0.68, -0.9), 0.18),
        ((-0.1, 1.04, 0.35), (0.4, 1.08, -0.1), (0.86, 0.72, -0.35), 0.2),
        ((0.0, 1.03, 0.6), (0.5, 1.0, 0.35), (0.92, 0.6, 0.1), 0.18),
        ((-0.42, 0.98, 0.0), (-0.76, 0.88, -0.45), (-0.86, 0.5, -0.56), 0.15),
        ((-0.45, 0.96, 0.3), (-0.82, 0.8, 0.0), (-0.95, 0.45, -0.15), 0.14),
    ]
    for a, via, b, radius in locks:
        p.add(tuft(r(*a), r(*via), r(*b), R * radius), HAIR, at())
    for side in (-1, 1):
        p.add(box(R * 0.14, R * 0.5, R * 0.34), HAIR, at((side * R * 0.93, R * 0.22, -R * 0.16), (0, side * 0.3, 0)), bevel=R * 0.05)
    ears(p, at, SKIN)
    face(p, at, SKIN, brows=HAIR)
    glasses(p, at)
    return p


def glasses(p, at):
    """Round-ish glasses: a rim round each eye, a bridge, and arms back to the ears, round the head."""
    y = R * 0.12
    for side in (-1, 1):
        p.add(torus(R * 0.22, R * 0.035, 8, 24), FRAME, at((side * R * 0.36, y, -R * 1.08)))
        path = [r(side * 0.57, 0.14, -1.05), r(side * 0.92, 0.14, -0.66), r(side * 1.04, 0.12, -0.3), r(side * 1.04, 0.08, -0.02)]
        p.add(tube(path, [R * 0.03] * len(path), 8), FRAME, at())
    p.add(tube([r(-0.15, 0.16, -1.08), r(0, 0.2, -1.12), r(0.15, 0.16, -1.08)], [R * 0.028] * 3, 8), FRAME, at())


def torso():
    p = Part('torso')
    torso_shape(p, BODY_SHAPE, HALF, BODY)
    on = lambda x, y, lift=0.0: on_torso(BODY_SHAPE, HALF, x, y, lift)
    neck_band(p, COLLAR)
    for side in (-1, 1):
        p.add(box(0.075, 0.05, 0.008), COLLAR, on(side * 0.045, TOP - 0.03, 0.006) @ place(rot=(0, 0, side * 0.55)), bevel=0.003)
    # Buttons down the shirt's front, beside the tie.
    for y in (0.12, 0.2):
        p.add(cylinder(0.009, 0.009, 0.004, 12), COLLAR, on(0.0, TORSO_BOTTOM + y, 0.003) @ place(rot=(math.pi / 2, 0, 0)), bevel=0.0015)
    # The tie: a knot, a blade widening down to a point, and stripes across it.
    p.add(box(0.042, 0.036, 0.022), TRIM, on(0, TOP - 0.042, 0.012), bevel=0.006)
    blade = on(0, TOP - 0.19, 0.007)
    flat = (1, 1, 0.22)
    p.add(cylinder(0.02, 0.034, 0.26, 4, th0=math.pi / 4), TRIM, blade @ place(scale=flat), bevel=0.004)
    p.add(cylinder(0.034, 0.0008, 0.042, 4, th0=math.pi / 4), TRIM, blade @ place((0, -0.151, 0), scale=flat))
    for y in (0.06, -0.02, -0.1):
        p.add(box(0.05, 0.009, 0.004), STRIPE, blade @ place((0, y, -0.006), (0, 0, 0.6)), smooth=False)
    # A pocket on the left of the chest, a pen clipped in it.
    pocket = on(-0.085, TOP - 0.17, 0.003)
    p.add(box(0.07, 0.075, 0.006), POCKET, pocket, bevel=0.002)
    p.add(box(0.072, 0.012, 0.008), BODY, pocket @ place((0, 0.034, -0.002)), bevel=0.002)
    p.add(cylinder(0.006, 0.006, 0.06, 10), TRIM, pocket @ place((0.018, 0.045, -0.006)))
    p.add(sphere(0.006, 10, 6), TRIM, pocket @ place((0.018, 0.075, -0.006)))
    p.add(box(0.004, 0.03, 0.004), BUCKLE, pocket @ place((0.018, 0.058, -0.0125)), metal=True)
    # Chinos at the waist under a belt with a buckle.
    band(p, BODY_SHAPE, HALF, TORSO_BOTTOM + 0.015, 0.03, LEGS, out=0.003)
    band(p, BODY_SHAPE, HALF, TORSO_BOTTOM + 0.05, 0.045, BELT, out=0.008)
    buckle = on(0, TORSO_BOTTOM + 0.05, 0.014)
    for x, y, w, h in ((0, 0.018, 0.052, 0.008), (0, -0.018, 0.052, 0.008), (0.022, 0, 0.008, 0.044), (-0.022, 0, 0.008, 0.044)):
        p.add(box(w, h, 0.01), BUCKLE, buckle @ place((x, y, 0)), metal=True, bevel=0.0015)
    return p


def arm(name):
    """Sleeves rolled up to the elbow, the forearm bare, and a watch on the left wrist."""
    p = Part(name)
    arm_base(p, BODY, SKIN, sleeve_to=0.58)
    rolled_sleeve(p, BODY)
    if name == 'arm_l':
        arm_ring(p, 0.86, FRAME, height=0.022, grow=1.08)
        p.add(cylinder(0.017, 0.017, 0.01, 16), WATCH, p.at((0, -ARM_LEN * 0.86, -ARM_R * 0.97), (math.pi / 2, 0, 0)), metal=True, bevel=0.002)
    return p


def leg(side):
    s = shin(f'shin_{side}', LEGS)
    # The chinos' turn-ups over the shoes.
    s.add(cylinder(0.06, 0.062, 0.028, 16), TURN_UP, s.at((0, 0.085, 0)), bevel=0.005)
    f = shoe(f'foot_{side}', SHOES, SOLE)
    # Laces over the instep.
    for k, z in enumerate((-0.045, -0.025, -0.005)):
        f.add(box(0.038, 0.005, 0.006), SOLE, f.at((0, 0.074 + k * 0.003, z), (0.35, 0, 0)), bevel=0.0015)
    return [thigh(f'thigh_{side}', LEGS), s, f]


def parts():
    return [head(), torso(), arm('arm_l'), arm('arm_r'), *leg('l'), *leg('r')]


if __name__ == '__main__':
    run('papa', HALF, parts)
