"""Models the viking in Blender and writes assets/models/viking.glb (issue #197).

Run it with Blender 4.2 (or the `bpy` 4.2 module from PyPI):

    blender --background --python tools/blender/viking.py -- [--previews DIR]
    python tools/blender/viking.py [--previews DIR]          # with `pip install bpy==4.2.0` on Python 3.11

The model keeps the parts the game's throwing animation moves (src/components/ThrowerModel.tsx) apart, one node each,
as tools/blender/kit.py describes. There is no armature: the parts are rigid, as the code-built ones are.

Look: issue #184's "refined low-poly" (案2). Round parts are finely divided, bevelled where they have hard edges, and
smooth-shaded; metal fittings, the shield and the sole stay faceted. The colors are the viking's own, as in
src/game/characters.ts and src/components/thrower/Viking.tsx. Every material is a plain color (no textures), and
metal is one material setting, so that the game can draw each joint's parts in one or two draw calls (issue #173).
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import (  # noqa: E402
    ARM_LEN, ARM_R, BLUSH, EYE, HAND, HEAD_Y, HALF_WIDTH, KNEE_R, LEG_R, R, SHIN, TAU, THIGH, TORSO_BOTTOM, TORSO_H, WHITE,
    Matrix, Part, bend, box, cylinder, fringe, jitter, mix, place, run, sphere, sweep, taper, torus, tube, v,
)

HALF = HALF_WIDTH['barrel']


# ---- Colors, as src/game/characters.ts and Viking.tsx ---------------------------------------------------------------

BODY = '#3f6fb5'
LEGS = '#5a4632'
SKIN = '#f2c9a0'
STEEL = '#a7adb4'
TRIM = '#f4ecd6'
HAIR = '#c9692b'
SHOES = '#4a3626'
FUR = '#b08a5a'
FUR_LIGHT = '#c49e6c'
LEATHER = '#5a3d24'
BRONZE = '#8a6a3a'
WOOD = '#a0522d'
MADDER = '#a8392b'
SEAM = '#2f5590'
SOLE = '#2a1c12'


# ---- Head: face, beard, hair and helmet ----------------------------------------------------------------------------


def on_face(x, y, lift=0.0):
    return -math.sqrt(max(0.0, R * R - x * x - y * y)) - lift


def head():
    p = Part('head')
    H = Matrix.Translation(v((0, HEAD_Y, 0)))
    at = lambda *a, **k: H @ place(*a, **k)
    p.add(sphere(R, 28, 20), SKIN, at())
    # Hair at the back, from the crown to below the ears; the head fills it.
    p.add(sphere(R * 1.04, 22, 14, 0, math.pi, 0, math.pi * 0.72), HAIR, at())
    ex, ey = R * 0.36, R * 0.1
    blush = mix(SKIN, BLUSH[0], BLUSH[1])
    for side in (-1, 1):
        p.add(sphere(R * 0.12, 12, 8), EYE, at((side * ex, ey, on_face(ex, ey, 0.004)), scale=(1, 1.3, 0.7)))
        p.add(sphere(R * 0.035, 6, 4), WHITE, at((side * ex + R * 0.04, ey + R * 0.05, on_face(ex, ey, 0.018))))
        p.add(sphere(R * 0.17, 10, 8), blush, at((side * R * 0.58, -R * 0.18, on_face(R * 0.58, -R * 0.18, -0.006)), scale=(1, 0.7, 0.4)))
    p.add(sphere(R * 0.14, 12, 8), SKIN, at((0, -R * 0.08, on_face(0, -R * 0.08, -0.01))))
    beard(p, at)
    helmet(p, at)
    return p


def tuft(a, via, b, radius):
    return tube(bend(a, via, b, 9), taper(radius, 9), 8)


def plait(a, via, b, lobes, width):
    count = lobes * 6 + 1
    phase = lambda i: math.pi * lobes * i / (count - 1)
    path = [q + v((width * 0.2 * math.sin(phase(i)), 0, 0)) for i, q in enumerate(bend(a, via, b, count))]
    radii = [width * (1 - 0.3 * i / (count - 1)) * (0.3 + 0.25 * abs(math.sin(phase(i)))) for i in range(count)]
    return tube(path, radii, 8)


def beard(p, at):
    p.add(sphere(R * 0.62, 18, 12), HAIR, at((0, -R * 0.55, -R * 0.48), scale=(1.2, 1, 0.8)))
    strands = []
    for k in (-3, -2, -1, 0, 1, 2, 3):
        x = k * R * 0.17
        drop = R * (1.25 + 0.4 * (1 - abs(k) / 3) ** 0.7)
        strands.append(tuft(v((x, -R * 0.5, -R * (0.82 - abs(k) * 0.07))), v((x * 1.15, -R * 0.95, -R * 1.25)),
                            v((x * 1.05 + k * R * 0.03, -drop, -R * (1.5 - abs(k) * 0.08))), R * (0.19 - abs(k) * 0.015)))
    for k in (-2.5, -1.5, -0.5, 0.5, 1.5, 2.5):
        x = k * R * 0.17
        drop = R * (1.05 + 0.3 * (1 - abs(k) / 3))
        strands.append(tuft(v((x, -R * 0.42, -R * (0.92 - abs(k) * 0.06))), v((x * 1.2, -R * 0.8, -R * 1.35)),
                            v((x * 1.1, -drop, -R * (1.6 - abs(k) * 0.08))), R * 0.13))
    for side in (-1, 1):
        x = side * R * 0.2
        end = v((x * 1.1, -R * 1.58, -R * 1.62))
        strands.append(plait(v((x, -R * 0.8, -R * 1.2)), v((x * 1.2, -R * 1.2, -R * 1.5)), end, 4, R * 0.3))
        # Each braid bound with a bead in the trim's color and a bronze ring at its end.
        p.add(cylinder(R * 0.1, R * 0.1, R * 0.12, 8), TRIM, at((x * 1.1, -R * 1.34, -R * 1.58)), bevel=0.004)
        p.add(cylinder(R * 0.08, R * 0.08, R * 0.08, 8), BRONZE, at(tuple(end)), smooth=False, metal=True)
        # Cheeks, from under the helmet to the jaw.
        s = side
        strands += [
            tuft(v((s * R * 0.9, R * 0.05, -R * 0.15)), v((s * R * 1.02, -R * 0.4, -R * 0.35)), v((s * R * 0.72, -R * 0.92, -R * 0.62)), R * 0.17),
            tuft(v((s * R * 0.72, -R * 0.3, -R * 0.62)), v((s * R * 0.82, -R * 0.75, -R * 0.85)), v((s * R * 0.62, -R * 1.2, -R * 0.82)), R * 0.15),
            tuft(v((s * R * 0.95, -R * 0.05, R * 0.15)), v((s * R * 1.05, -R * 0.5, 0)), v((s * R * 0.85, -R * 1.0, -R * 0.3)), R * 0.15),
            # The moustache, swept out and down from under the nose, and a shorter tuft over it.
            tuft(v((s * R * 0.04, -R * 0.24, -R * 0.98)), v((s * R * 0.36, -R * 0.24, -R * 1.06)), v((s * R * 0.62, -R * 0.55, -R * 0.86)), R * 0.12),
            tuft(v((s * R * 0.06, -R * 0.18, -R * 1.0)), v((s * R * 0.3, -R * 0.14, -R * 1.06)), v((s * R * 0.5, -R * 0.3, -R * 0.94)), R * 0.08),
            # A bushy brow under the helmet's band.
            tuft(v((s * R * 0.2, R * 0.14, -R * 1.0)), v((s * R * 0.45, R * 0.16, -R * 1.02)), v((s * R * 0.72, R * 0.02, -R * 0.82)), R * 0.07),
        ]
    nape_end = v((0, -R * 1.15, R * 1.32))
    strands.append(plait(v((0, -R * 0.3, R * 1.0)), v((0, -R * 0.75, R * 1.3)), nape_end, 3, R * 0.34))
    p.add(cylinder(R * 0.1, R * 0.1, R * 0.1, 8), BRONZE, at(tuple(nape_end)), smooth=False, metal=True)
    for k in (-2, -1, 1, 2):
        ang = k * math.pi / 7
        o = lambda out, y: v((out * R * math.sin(ang), y * R, out * R * math.cos(ang)))
        strands.append(tuft(o(0.95, -0.25), o(1.12, -0.55), o(1.0, -0.85), R * 0.14))
    for s in strands:
        p.add(s, HAIR, at())


def horn_path(side, count, start=0.0, end=1.0):
    return bend(v((side * R * 0.82, R * 0.42, 0.02)), v((side * R * 1.9, R * 0.45, -R * 0.05)),
                v((side * R * 1.75, R * 1.55, -R * 0.45)), count, start, end)


def helmet(p, at):
    up = v((0, 0, 1))
    # A smooth, polished dome: rounder than the code-built one's eight plates.
    dome = 20
    p.add(sphere(R * 1.07, dome, 8, 0, TAU, 0, math.pi / 2), STEEL, at((0, R * 0.15, 0)), metal=True)
    for turn in (0, math.pi / 2):
        p.add(torus(R * 1.08, R * 0.05, 6, 16, math.pi), BRONZE, at((0, R * 0.15, 0), (0, turn, 0)), metal=True)
    p.add(sphere(R * 0.12, 8, 5), BRONZE, at((0, R * 1.27, 0)), metal=True)
    p.add(cylinder(R * 1.1, R * 1.13, R * 0.22, dome, True), BRONZE, at((0, R * 0.2, 0)), metal=True)
    for y, radius in ((R * 0.31, R * 1.1), (R * 0.09, R * 1.13)):
        p.add(torus(radius, R * 0.035, 6, dome), BRONZE, at((0, y, 0), (math.pi / 2, 0, 0)), metal=True)
    # A rivet between two diamonds round the band, but at the front, which holds the nose guard.
    for k in (0, 1, 2, 3, 5, 6, 7):
        ang = TAU * k / 8
        out = R * 1.13
        pos = lambda along: (out * math.sin(ang) + along * math.cos(ang), R * 0.2, out * math.cos(ang) - along * math.sin(ang))
        p.add(sphere(R * 0.05, 6, 4), STEEL, at(pos(0)), smooth=False, metal=True)
        for side in (-1, 1):
            p.add(box(R * 0.075, R * 0.075, R * 0.03), STEEL, at(pos(side * R * 0.24), (0, ang, math.pi / 4)), smooth=False, metal=True)
    for turn in (0, math.pi / 2):
        for side in (-1, 1):
            for rise in (0.5, 0.95):
                p.add(sphere(R * 0.04, 6, 4), STEEL, at((side * R * 1.13 * math.cos(rise) * math.cos(turn), R * 0.15 + R * 1.13 * math.sin(rise),
                                                          -side * R * 1.13 * math.cos(rise) * math.sin(turn))), smooth=False, metal=True)
    p.add(cylinder(R * 0.1, R * 0.05, R * 0.4, 4, th0=math.pi / 4), STEEL, at((0, R * 0.02, -R * 1.05), (math.pi, 0, 0)), metal=True, bevel=0.003)
    horn_r = lambda t: R * 0.22 * (1 - t) ** 0.85
    for side in (-1, 1):
        path = horn_path(side, 20)
        p.add(tube(path, [horn_r(i / (len(path) - 1)) for i in range(len(path))], 14, up), TRIM, at())
        for a, b, grow in ((0.04, 0.13, 1.12), (0.36, 0.43, 1.14), (0.6, 0.66, 1.16)):
            p.add(tube(horn_path(side, 3, a, b), [horn_r(t) * grow for t in (a, (a + b) / 2, b)], 14, up), BRONZE, at(), metal=True)


# ---- Torso: tunic, fur collar, belt and gear, shield ---------------------------------------------------------------

DEPTH = 0.8
ROUND = 28
WAIST_Y = TORSO_BOTTOM + 0.1
CHEST_Y = TORSO_BOTTOM + TORSO_H * 0.62
BELT_Y, BELT_H = WAIST_Y, 0.07


def girth(y):
    return 0.22 * (1.15 - 0.25 * (y - TORSO_BOTTOM) / TORSO_H)


BELT_OUT = girth(BELT_Y) + 0.014


def on_belt(ang, y, out):
    return ((BELT_OUT + out) * math.sin(ang), y, (BELT_OUT + out) * math.cos(ang) * DEPTH)


def torso():
    p = Part('torso')
    top = TORSO_BOTTOM + TORSO_H
    p.add(cylinder(HALF * 0.9, HALF * 1.15, TORSO_H, ROUND), BODY, place((0, TORSO_BOTTOM + TORSO_H / 2, 0), scale=(1, 1, 0.8)), bevel=0.03)
    # The fur collar, and locks of fur lying over it, long and short by turns.
    collar = place((0, top, 0), scale=(1.25, 1, 1))
    p.add(fringe(0.16, 0.08, 18, 0.13, 0.07, 0.07), FUR, collar)
    for k in range(18):
        ang = TAU * (k + 0.5) / 18
        o = lambda out, y: v((out * math.sin(ang), y, out * math.cos(ang)))
        hang = (0.13 if k % 2 == 0 else 0.085) * (0.85 + 0.3 * jitter(k + 300))
        lock = tube(bend(o(0.17, 0.05), o(0.225, 0.02), o(0.225 + 0.02 * jitter(k), -hang), 6), taper(0.032, 6, 0.4), 6)
        p.add(lock, FUR if k % 2 == 0 else FUR_LIGHT, collar)
    # The tunic's ragged hem, lined in the trim's color.
    hem = place((0, BELT_Y - 0.02, 0), scale=(1, 1, DEPTH))
    p.add(fringe(girth(TORSO_BOTTOM) + 0.004, 0.018, 13, 0.19, 0.13, 0.05), BODY, hem)
    p.add(fringe(girth(TORSO_BOTTOM) - 0.002, 0.014, 13, 0.215, 0.15, 0.05), TRIM, hem)
    # A woven band down the front opening, and seams down the sides.
    placket = (BELT_Y + BELT_H / 2, top - 0.11)
    strip(p, math.pi, *placket, 0.05, TRIM, (0.15, 0.38, 0.62, 0.85))
    for side in (-1, 1):
        strip(p, side * math.pi / 2, placket[0], top - 0.06, 0.012, SEAM)
    # The belt, studded in pairs at the back and sides.
    p.add(cylinder(girth(BELT_Y + BELT_H / 2) + 0.014, girth(BELT_Y - BELT_H / 2) + 0.014, BELT_H, ROUND), LEATHER,
          place((0, BELT_Y, 0), scale=(1, 1, DEPTH)), bevel=0.008)
    for k in (0, 1, 2, 6, 7):
        for along in (-1, 1):
            ang = TAU * k / 8
            x, y, z = on_belt(ang, BELT_Y, 0.004)
            step = along * 0.035
            p.add(sphere(0.011, 6, 4), BRONZE, place((x + step * math.cos(ang), y, z - step * math.sin(ang) * DEPTH)), smooth=False, metal=True)
    # A square buckle, its tongue, and the belt's end through it, tipped in bronze.
    buckle = place((0, BELT_Y, on_belt(math.pi, 0, 0)[2] - 0.008))
    for x, y, w, h in ((0, 0.034, 0.08, 0.016), (0, -0.034, 0.08, 0.016), (0.034, 0, 0.016, 0.084), (-0.034, 0, 0.016, 0.084), (0, 0, 0.012, 0.06)):
        p.add(box(w, h, 0.016), BRONZE, buckle @ place((x, y, 0)), metal=True, bevel=0.002)
    p.add(box(0.04, 0.1, 0.008), LEATHER, buckle @ place((0.075, -0.05, 0.004), (0, 0, 0.12)), bevel=0.002)
    p.add(box(0.044, 0.022, 0.012), BRONZE, buckle @ place((0.081, -0.105, 0.004), (0, 0, 0.12)), metal=True, bevel=0.002)
    seax(p)
    pouch(p)
    shield(p, girth(CHEST_Y) * DEPTH + 0.04)
    return p


def strip(p, ang, frm, to, width, color, marks=()):
    """A strip lying on the torso's face `ang` round from the back, from `frm` up to `to`, with diamonds woven in."""
    out = lambda y: math.sqrt(girth(y) ** 2 + (width / 2) ** 2) + 0.003
    lean = math.atan2(out(frm) - out(to), to - frm)
    mid = (frm + to) / 2
    length = (to - frm) / math.cos(lean)
    frame = place(scale=(1, 1, DEPTH)) @ place((0, mid, 0), (0, ang, 0)) @ place((0, 0, out(mid)), (-lean, 0, 0))
    p.add(box(width, length, 0.008), color, frame, smooth=False)
    for t in marks:
        p.add(box(width * 0.45, width * 0.45, 0.006), MADDER, frame @ place((0, (t - 0.5) * length, 0.004), (0, 0, math.pi / 4)), smooth=False)


def seax(p):
    """The viking's long knife, level along the belt at the front right in its sheath."""
    ang = 3 * math.pi / 4
    frame = place(on_belt(ang, BELT_Y - 0.005, 0.03), (0, ang + math.pi, 0.1))
    across = (0, 0, math.pi / 2)
    p.add(cylinder(0.018, 0.012, 0.13, 6), LEATHER, frame @ place((-0.03, 0, 0), across), bevel=0.002)
    for x in (-0.093, 0.03):
        p.add(cylinder(0.019, 0.019, 0.012, 6), BRONZE, frame @ place((x, 0, 0), across), smooth=False, metal=True)
    p.add(cylinder(0.01, 0.012, 0.07, 8), WOOD, frame @ place((0.07, 0, 0), across))
    p.add(sphere(0.014, 8, 5), BRONZE, frame @ place((0.108, 0, 0)), metal=True)


def pouch(p):
    """A pouch on the belt at the front left, its flap fastened with a bone toggle."""
    ang = 5 * math.pi / 4
    frame = place(on_belt(ang, BELT_Y - 0.055, 0.028), (0, ang + math.pi, 0))
    p.add(box(0.085, 0.09, 0.05), LEATHER, frame, bevel=0.008)
    p.add(box(0.09, 0.045, 0.05), LEATHER, frame @ place((0, 0.03, -0.006), (0.18, 0, 0)), bevel=0.006)
    p.add(sphere(0.013, 8, 5), TRIM, frame @ place((0, 0.012, -0.032)))


def shield(p, z):
    """A round shield of planks on the back: painted wedges, seams, an iron rim with rivets, and a boss."""
    radius, wedge = 0.21, math.pi / 4
    frame = place((0, CHEST_Y, z))
    flat = place(rot=(math.pi / 2, 0, 0))
    p.add(cylinder(radius, radius, 0.025, 24), WOOD, frame @ flat, smooth=False)
    for k in (0, 2, 4, 6):
        p.add(cylinder(radius * 0.9, radius * 0.9, 0.003, 4, th0=k * wedge + wedge / 2, th_len=wedge), TRIM,
              frame @ place((0, 0, 0.0125)) @ flat, smooth=False)
    for k in range(8):
        a = (k + 0.5) * wedge
        p.add(sphere(0.01, 6, 4), STEEL, frame @ place((radius * 0.86 * math.cos(a), radius * 0.86 * math.sin(a), 0.016)), smooth=False, metal=True)
    for x in (-0.1, 0, 0.1):
        p.add(box(0.008, math.sqrt(radius ** 2 - x ** 2) * 2 * 0.97, 0.004), LEATHER, frame @ place((x, 0, 0.013)), smooth=False)
    p.add(torus(radius, 0.018, 6, 24), STEEL, frame @ place((0, 0, 0.006)), metal=True)
    p.add(sphere(0.055, 12, 5, 0, TAU, 0, math.pi / 2), STEEL, frame @ place((0, 0, 0.012), (math.pi / 2, 0, 0)), metal=True)


# ---- Arms and legs ---------------------------------------------------------------------------------------------------

LIMB = 16


def arm(name):
    """An arm hanging from its shoulder: sleeve, hand, a laced leather bracer under a woven cuff, a ring round it."""
    p = Part(name)
    s = p.at()
    at = lambda *a, **k: s @ place(*a, **k)
    p.add(sphere(ARM_R * 1.15, 16, 10), BODY, at())
    p.add(cylinder(ARM_R, ARM_R * 0.85, ARM_LEN, LIMB, True), BODY, at((0, -ARM_LEN / 2, 0)))
    p.add(sphere(HAND, 16, 12), SKIN, at((0, -ARM_LEN, 0)))
    cuff_y, bracer = -ARM_LEN * 0.8, ARM_LEN * 0.3
    p.add(cylinder(ARM_R * 1.2, ARM_R * 1.32, bracer, LIMB), LEATHER, at((0, cuff_y, 0)), bevel=0.004)
    for tilt in (-1, 1):
        p.add(cylinder(ARM_R * 1.32, ARM_R * 1.36, 0.01, LIMB), FUR, at((0, cuff_y, 0), (tilt * 0.45, 0, 0)))
    p.add(cylinder(ARM_R * 1.14, ARM_R * 1.18, 0.018, LIMB), TRIM, at((0, cuff_y + bracer / 2 + 0.008, 0)), bevel=0.003)
    p.add(torus(ARM_R * 1.08, 0.009, 6, LIMB), BRONZE, at((0, -ARM_LEN * 0.3, 0), (math.pi / 2, 0, 0)))
    return p


SHAFT_H, SHAFT_R = 0.2, LEG_R * 1.22


def shin(name):
    """The shin from the ankle up to the knee, in a boot turned down in fur at the top and wrapped in fur above."""
    p = Part(name)
    s = p.at()
    at = lambda *a, **k: s @ place(*a, **k)
    p.add(cylinder(KNEE_R, LEG_R * 0.85, SHIN, LIMB, True), LEGS, at((0, SHIN / 2, 0)))
    p.add(sphere(KNEE_R, 16, 10), LEGS, at((0, SHIN, 0)))
    p.add(cylinder(SHAFT_R, SHAFT_R * 0.92, SHAFT_H, LIMB), SHOES, at((0, SHAFT_H / 2, 0)), bevel=0.004)
    p.add(fringe(SHAFT_R * 1.05, 0.022, 11, 0.06, 0.035, 0.018), FUR, at((0, SHAFT_H + 0.012, 0)))
    p.add(torus(SHAFT_R * 1.02, 0.014, 6, LIMB), FUR, at((0, SHAFT_H + 0.008, 0), (math.pi / 2, 0, 0)))
    for side in (-1, 1):
        p.add(cylinder(LEG_R * 1.06, LEG_R * 1.06, 0.022, LIMB), FUR, at((0, SHAFT_H + 0.05 + side * 0.012, 0), (0, 0, side * 0.22)), bevel=0.004)
    return p


def thigh(name):
    p = Part(name)
    p.add(cylinder(LEG_R, KNEE_R, THIGH, LIMB, True), LEGS, p.at() @ place((0, THIGH / 2, 0)))
    return p


FOOT = [
    (0.06, 0.05, 0.045, 0.04),
    (0.02, 0.05, 0.056, 0.05),
    (-0.04, 0.04, 0.062, 0.03),
    (-0.09, 0.035, 0.056, 0.02),
    (-0.125, 0.032, 0.04, 0.013),
    (-0.142, 0.034, 0.018, 0.006),
]


def foot(name):
    """The boot's foot, toe forward and turned up, on a darker sole, with a strap of fur over the instep."""
    p = Part(name)
    at = p.at()
    lift = lambda i: FOOT[i][1] - max(0.0, -0.1 - FOOT[i][0]) * 0.5
    path = [v((0, y, z)) for z, y, _, _ in FOOT]

    def section(i):
        _, _, wide, high = FOOT[i]
        y = lift(i)
        arc = [(wide * math.cos(math.pi * k / 10), -y * 0.3 + (high + y * 0.3) * math.sin(math.pi * k / 10) ** 0.8) for k in range(11)]
        return [(wide * 0.85, -y)] + arc + [(-wide * 0.85, -y)]

    def sole(i):
        wide, y = FOOT[i][2] * 0.85 + 0.005, lift(i)
        return [(wide, -y), (wide, -y + 0.014), (-wide, -y + 0.014), (-wide, -y)]

    p.add(sweep(path, section), SHOES, at)
    p.add(sweep(path, sole), SOLE, at, smooth=False)
    p.add(box(0.1, 0.014, 0.022), FUR, at @ place((0, 0.056, -0.068), (-0.3, 0, 0)), bevel=0.004)
    return p



def parts():
    built = [head(), torso(), arm('arm_l'), arm('arm_r')]
    for side in ('l', 'r'):
        built += [thigh(f'thigh_{side}'), shin(f'shin_{side}'), foot(f'foot_{side}')]
    return built


if __name__ == '__main__':
    run('viking', HALF, parts)
