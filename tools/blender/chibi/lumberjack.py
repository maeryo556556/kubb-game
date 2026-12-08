"""The lumberjack, designed afresh in the chibi style of issue #206 (issue #201), writes assets/models/lumberjack.glb.

Run it with the `bpy` 4.2 module from PyPI (Python 3.11), or with Blender 4.2:

    python tools/blender/chibi/lumberjack.py [--previews DIR]          # after `pip install bpy==4.2.0`
    blender --background --python tools/blender/chibi/lumberjack.py -- [--previews DIR]

Design: a big, broad-shouldered woodsman about 2.8 heads tall. What says "kikori": the red buffalo-check shirt with
its sleeves rolled up, a green ribbed beanie with a white pompom, a full brown beard (one plain mass, as simple as the
viking's), braces over the shirt, jeans turned up over work boots, and an axe slung across his back: from behind (the
match camera), the beanie and the axe over the check. The colors are the lumberjack's own (src/game/characters.ts).

The check is painted face by face (dark bands round and down the shirt, darker where they cross), so it needs no
texture. Everything that moves only with the body (braces, axe, the whole head) is one mesh with the torso or head;
the detail goes to the head.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import TAU, box, curve, ellipsoid, lathe, place, ring, rounded, tube, v, aim  # noqa: E402
from figure import (  # noqa: E402
    Figure, brows, cap, cheeks, ears, eyes, fist, nose, run, shoe, skull, smile, turned,
)

SHIRT = '#c23b30'
CHECK = '#6e1a14'
CROSSING = '#2e0d0a'
JEANS = '#2f4a6b'
TURN_UP = '#4f6f96'
SKIN = '#e0ac7e'
NOSE = '#d4956a'
BLUSH = '#e48a78'
BEANIE = '#2e7d4f'
RIB = '#24653f'
POMPOM = '#f4f4f4'
HAIR = '#5a3a22'
BRACES = '#2f2620'
CLIP = '#c9a54a'
BUTTON = '#e8dcc0'
WOOD = '#8a5a32'
GRIP = '#3b2a1c'
STEEL = '#9aa3ab'
EDGE = '#e1e6ea'
BOOTS = '#3b2a1c'
BOOT_TOP = '#b08a5a'
SOLE = '#1f150d'

F = Figure(hips=0.42, knee=0.21, spread=0.1, shoulder=(0.245, 0.825, 0.0), upper_arm=0.205, forearm=0.225,
           head=(0.0, 1.14, 0.0), hx=0.25, hy=0.235, hz=0.225)
HEAD = v(F.head)


def check(stripe=0.05, pitch=0.1, bands=12, axis=(0.0, 0.0)):
    """
    The buffalo check, for `paint`: dark bands `stripe` wide every `pitch` m up, and `bands` round the vertical through
    `axis` (x, z); darker still where they cross.
    """
    def paint(c):
        across = (c.y % pitch) < stripe
        a = math.atan2(c.x - axis[0], c.z - axis[1]) % TAU
        down = int(a / (TAU / bands)) % 2 == 0
        if across and down:
            return CROSSING
        return CHECK if across or down else None

    return paint


def rows(profile, step):
    """`profile` with rows added so that none is more than `step` m tall: enough for the check's bands to follow."""
    out = []
    for (y0, r0), (y1, r1) in zip(profile, profile[1:]):
        n = max(1, math.ceil(abs(y1 - y0) / step - 1e-9))
        out += [(y0 + (y1 - y0) * i / n, r0 + (r1 - r0) * i / n) for i in range(n)]
    return out + [profile[-1]]


# ---- Head ------------------------------------------------------------------------------------------------------------

CUFF = 0.36  # the beanie's cuff's bottom, as a share of the head's half height above its middle


def beanie(p):
    """A slouchy green beanie: a ribbed cuff, a soft crown sagging back, and a fluffy white pompom."""
    rx, rz = F.hx + 0.03, F.hz + 0.03
    base = HEAD + v((0, F.hy * CUFF, 0.0))

    def ribs(q):
        a = math.atan2(q.x, q.z)
        k = 1 + 0.035 * max(0.0, math.cos(20 * a))
        return v((q.x * k, q.y, q.z * k)) + base

    cuff = [(0.0, 0.0), (-0.004, 0.99), (0.0, 1.03), (0.075, 1.03), (0.085, 0.99), (0.085, 0.0)]
    p.add(lathe(cuff, 40, sx=rx, sz=rz, warp=ribs), RIB)
    crown = [(0.07, 0.98), (0.1, 1.02), (0.14, 1.0), (0.18, 0.9), (0.21, 0.74), (0.235, 0.52), (0.25, 0.26), (0.255, 0.0)]

    def sag(q):
        # The crown slumps back a little, the higher the more.
        t = max(0.0, q.y - 0.08) / 0.17
        return v((q.x, q.y - 0.02 * t * t, q.z + 0.07 * t * t)) + base

    p.add(lathe(crown, 32, sx=rx, sz=rz, warp=sag), BEANIE)
    top = base + v((0, 0.235, 0.075))

    def fluff(q):
        a, b = math.atan2(q.x, q.z), math.atan2(q.y, math.hypot(q.x, q.z))
        return q * (1 + 0.08 * math.cos(5 * a) * math.cos(4 * b)) + top

    verts, faces = ellipsoid(0.07, 0.065, 0.07, 14, 10)
    p.add(([fluff(q) for q in verts], faces), POMPOM)


def hairline(a):
    """Hair showing below the beanie: over the ears and round the back, down to the nape."""
    back = max(0.0, -math.cos(a - math.pi))
    return 1.5 + 0.45 * back


def beard(p):
    """One plain, full beard from ear to ear round the jaw, and a moustache over it."""
    def warp(q):
        x, y, z = q
        drop = 0.035 * math.exp(-(x / 0.1) ** 2) if y < 0 else 0
        return v((x * (1 + 0.1 * max(0, -y / 0.14)), y - drop, z - 0.02 * (1 - (x / 0.2) ** 2))) + v((0, F.head[1] - 0.16, F.head[2] - 0.075))

    verts, faces = ellipsoid(0.21, 0.13, 0.14, 32, 18, squash=2.2)
    p.add(([warp(q) for q in verts], faces), HAIR)
    for s in (-1, 1):
        path = curve([(0.232 * s, F.head[1] + 0.06, -0.02), (0.245 * s, F.head[1] - 0.03, -0.05), (0.21 * s, F.head[1] - 0.12, -0.09)], 6)
        p.add(tube(path, [0.03, 0.04, 0.045, 0.045, 0.045, 0.04], 10, flat=0.7), HAIR)
        moustache = curve([F.on_face(0.0, -0.075, 0.02), F.on_face(0.055 * s, -0.078, 0.024), F.on_face(0.1 * s, -0.1, 0.016)], 7)
        p.add(tube(moustache, [0.02, 0.026, 0.028, 0.026, 0.022, 0.016, 0.006], 10, flat=0.75), HAIR)


def head():
    p = F.part('head')
    skull(F, p, SKIN)
    ears(F, p, SKIN)
    cap(F, p, HAIR, hairline, tilt=0.2, grow=0.016, thick=0.03, sides=32, rows=10, hang=0.5)
    beanie(p)
    eyes(F, p)
    brows(F, p, HAIR, y=0.06, thick=1.6, tilt=0.006)
    nose(F, p, NOSE, y=-0.04, size=1.15)
    cheeks(F, p, BLUSH, x=0.14, y=-0.045, size=0.85)
    smile(F, p, y=-0.112, width=0.04)
    beard(p)
    return p


# ---- Torso -----------------------------------------------------------------------------------------------------------

DEPTH = 0.78


def profile():
    """The shirt's outline, (height, half width), from the waist up to the neck: broad and boxy, a barrel chest."""
    return [(0.44, 0.225), (0.5, 0.235), (0.58, 0.245), (0.66, 0.25), (0.74, 0.24), (0.8, 0.2), (0.85, 0.13), (0.88, 0.0)]


def half_width(y):
    prof = profile()
    for (y0, r0), (y1, r1) in zip(prof, prof[1:]):
        if y0 <= y <= y1:
            return r0 + (r1 - r0) * (y - y0) / (y1 - y0)
    return prof[0][1] if y < prof[0][0] else 0.0


SQUASH = 2.8  # the torso's section, between an ellipse (2) and a box: broad and square


def front(x, y, lift=0.0, sign=-1):
    """The point on the shirt's front (or with `sign` 1 its back) at `x`, `y`, `lift` out from it."""
    w = half_width(y) * 1.0
    t = min(1.0, abs(x) / w)
    z = (1 - t ** SQUASH) ** (1 / SQUASH) * w * DEPTH
    return v((x, y, sign * (z + lift)))


def boxy(q):
    """Squares off a lathe's round section to the torso's."""
    r = math.hypot(q.x, q.z / DEPTH)
    if r < 1e-9:
        return q
    a = math.atan2(q.x, q.z / DEPTH)
    sx, sz = math.sin(a), math.cos(a)
    k = (abs(sx) ** SQUASH + abs(sz) ** SQUASH) ** (-1 / SQUASH)
    return v((q.x * k, q.y, q.z * k))


def torso():
    p = F.part('torso')
    shirt = rows(rounded([(0.44, 0.0)] + profile(), 2), 0.025)
    p.add(lathe(shirt, 24, sz=DEPTH, warp=boxy, phase=math.pi / 24), SHIRT, paint=check(pitch=0.1, stripe=0.05))
    # The jeans up to the waist.
    hips = [(0.3, 0.0), (0.3, 0.19), (0.35, 0.22), (0.44, 0.23), (0.49, 0.232), (0.49, 0.0)]
    p.add(lathe(hips, 40, sz=DEPTH * 1.02, warp=boxy, phase=math.pi / 40, steps=2), JEANS)
    p.add(lathe([(0.82, 0.0), (0.82, 0.075), (0.97, 0.075), (0.97, 0.0)], 20), SKIN)
    # The collar, open at the throat, and buttons down the placket.
    p.add(ring(0.09, 0.024, 8, 24, flat=1.3), SHIRT, place((0, 0.865, 0.0), scale=(1, 1, 0.9)))
    for y in (0.78, 0.7, 0.62, 0.54):
        p.add(ellipsoid(0.012, 0.012, 0.006, 10, 6), BUTTON, place(front(0, y, 0.004)))
    braces(p)
    axe(p)
    return p


def braces(p):
    """Braces from clips at the jeans, up the front, over the shoulders, crossing on the back."""
    for s in (-1, 1):
        down = [front(0.1 * s, 0.49, 0.008), front(0.11 * s, 0.6, 0.008), front(0.12 * s, 0.72, 0.008), front(0.13 * s, 0.79, 0.01)]
        over = [(0.14 * s, 0.86, 0.0)]
        back = [front(0.1 * s, 0.76, 0.01, sign=1), front(0.0, 0.62, 0.008, sign=1), front(-0.11 * s, 0.49, 0.008, sign=1)]
        path = curve(down + over + back, 18)
        p.add(tube(path, [0.02] * 18, 6, flat=0.3, up=v((0, 0, -1))), BRACES)
        p.add(box(0.032, 0.03, 0.012), CLIP, place(front(0.1 * s, 0.495, 0.014)), metal=True, smooth=False)


def axe(p):
    """The axe, slung across his back: the handle from his left hip up to the head over his right shoulder."""
    low, high = front(-0.2, 0.42, 0.06, sign=1), front(0.2, 0.86, 0.06, sign=1) + v((0.05, 0.08, -0.02))
    along = (high - low).normalized()
    handle = curve([low, (low + high) / 2 + v((0, 0, 0.01)), high], 8)
    p.add(tube(handle, [0.021, 0.02, 0.019, 0.018, 0.018, 0.019, 0.02, 0.021], 10), WOOD)
    p.add(tube([low - along * 0.02, low + along * 0.12], [0.026, 0.026], 10), GRIP)
    # The head: a steel wedge facing up and out, its bright edge.
    at = aim(high - along * 0.03, along)
    p.add(box(0.05, 0.075, 0.055), STEEL, at @ place((0.0, 0, 0)), metal=True, smooth=False)
    blade = [v((0.025, -0.04, -0.025)), v((0.025, 0.04, -0.025)), v((0.025, 0.04, 0.025)), v((0.025, -0.04, 0.025)),
             v((0.13, -0.07, -0.005)), v((0.13, 0.07, -0.005)), v((0.13, 0.07, 0.005)), v((0.13, -0.07, 0.005))]
    faces = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (0, 3, 2, 1)]
    p.add((blade, faces), STEEL, at, metal=True, smooth=False)
    edge = [v((0.12, -0.072, -0.007)), v((0.12, 0.072, -0.007)), v((0.12, 0.072, 0.007)), v((0.12, -0.072, 0.007)),
            v((0.14, -0.075, -0.003)), v((0.14, 0.075, -0.003)), v((0.14, 0.075, 0.003)), v((0.14, -0.075, 0.003))]
    p.add((edge, faces), EDGE, at, metal=True, smooth=False)


# ---- Arms ------------------------------------------------------------------------------------------------------------


def upper_arm(name):
    p = F.part(name)
    j = F.joints()[name]
    # The checked sleeve, big at the shoulder, rolled up into a thick cuff above the elbow; the bare arm below.
    sleeve = rows(rounded([(0.05, 0.0), (0.035, 0.062), (0.0, 0.08), (-0.06, 0.076), (-0.11, 0.07), (-0.11, 0.0)], 2), 0.025)
    paint = check(pitch=0.1, stripe=0.05, bands=6, axis=(j[0], j[2]))
    turned(sleeve, j, 24, SHIRT, p, phase=math.pi / 24, paint=paint, steps=1)
    p.add(ring(0.068, 0.022, 8, 24, flat=1.3), SHIRT, place(v(j) + v((0, -0.112, 0))), paint=paint)
    turned([(-0.09, 0.0), (-0.09, 0.062), (-0.16, 0.06), (-0.2, 0.064), (-0.225, 0.058), (-0.25, 0.0)], j, 18, SKIN, p)
    return p


def forearm(name, s):
    p = F.part(name)
    j = F.joints()[name]
    turned([(0.045, 0.0), (0.03, 0.05), (0.0, 0.062), (-0.05, 0.068), (-0.12, 0.056), (-0.17, 0.046), (-0.18, 0.0)], j, 18, SKIN, p)
    fist(p, v(j) + v((0, -F.forearm, 0)), s, SKIN, size=1.1)
    return p


# ---- Legs ------------------------------------------------------------------------------------------------------------


def thigh(name):
    p = F.part(name)
    j = F.joints()[name]
    turned([(-0.04, 0.0), (-0.03, 0.06), (0.0, 0.078), (0.08, 0.084), (0.17, 0.094), (0.24, 0.0)], j, 18, JEANS, p)
    return p


def shin(name):
    p = F.part(name)
    j = F.joints()[name]
    turned([(0.1, 0.0), (0.1, 0.072), (0.16, 0.074), (0.2, 0.076), (0.225, 0.068), (0.25, 0.0)], j, 18, JEANS, p)
    # The jeans turned up over the boots' padded tops.
    turned([(0.1, 0.0), (0.1, 0.08), (0.135, 0.08), (0.135, 0.0)], j, 18, TURN_UP, p)
    turned([(0.03, 0.0), (0.03, 0.07), (0.1, 0.072), (0.1, 0.0)], j, 18, BOOTS, p)
    p.add(ring(0.07, 0.016, 8, 18), BOOT_TOP, place(v(j) + v((0, 0.098, 0))))
    return p


def foot(name):
    p = F.part(name)
    x = F.joints()[name][0]
    shoe(p, x, BOOTS, SOLE, size=1.08, toe=0.12, height=0.062)
    return p


def build():
    parts = [head(), torso()]
    for side, s in (('l', -1), ('r', 1)):
        parts += [upper_arm(f'upperarm_{side}'), forearm(f'forearm_{side}', s), thigh(f'thigh_{side}'), shin(f'shin_{side}'),
                  foot(f'foot_{side}')]
    return parts


if __name__ == '__main__':
    run('lumberjack', F, build)
