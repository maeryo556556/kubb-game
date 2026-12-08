"""The kid, designed afresh in the chibi style of issue #206 (issue #201), writes assets/models/kid.glb.

Run it with the `bpy` 4.2 module from PyPI (Python 3.11), or with Blender 4.2:

    python tools/blender/chibi/kid.py [--previews DIR]          # after `pip install bpy==4.2.0`
    blender --background --python tools/blender/chibi/kid.py -- [--previews DIR]

Design: a small, lively school kid, shorter than the grown-ups and with a bigger head for his size (about 2.6 heads
tall). What says "kodomo": the round yellow school hat with its red band, a plaster on the cheek and a big grin; a
sky-blue striped T-shirt with a name tag, navy shorts, white socks and blue sneakers; and from behind (the match
camera), the red school satchel on his back under the yellow hat. The colors are the kid's own
(src/game/characters.ts).

He is small, but his hand still holds the baton where every thrower's does (`releaseHeight`): his arms are long
enough to reach it standing.

Everything that moves only with the body (name tag, satchel and its straps, the whole head and hat) is one mesh with
the torso or head; the detail goes to the head.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import box, curve, ellipsoid, lathe, place, ring, rounded, tube, v  # noqa: E402
from figure import (  # noqa: E402
    Figure, brows, cap, cheeks, ears, eyes, fist, flat_on, nose, panel, run, shoe, skull, smile, turned,
)

SHIRT = '#55b4e6'
STRIPE = '#ffffff'
SHORTS = '#2c3e78'
SKIN = '#f6d0a8'
NOSE = '#f0b994'
BLUSH = '#f4a0a0'
HAT = '#ffd23a'
BAND = '#d93c3c'
HAIR = '#3a2618'
PLASTER = '#f0c48e'
SATCHEL = '#b52f2f'
SATCHEL_DARK = '#8f2222'
CLASP = '#d9b43a'
SOCKS = '#ffffff'
SHOES = '#3d6fd9'
SOLE = '#ffffff'

F = Figure(hips=0.35, knee=0.17, spread=0.08, shoulder=(0.2, 0.685, 0.0), upper_arm=0.155, forearm=0.185,
           head=(0.0, 0.965, 0.0), hx=0.245, hy=0.232, hz=0.222, cheeks=0.08)
HEAD = v(F.head)

# ---- Head ------------------------------------------------------------------------------------------------------------

HAT_TILT = -0.12  # the hat tips back a little, off his brow
HAT_BASE = 0.42  # the hat's band, as a share of the head's half height above its middle


def hairline(a):
    """Short hair: a fringe on the brow under the hat's brim, over the ears, and down to the nape."""
    front = max(0.0, math.cos(a - math.pi))
    back = max(0.0, -math.cos(a - math.pi))
    points = 0.07 * front * max(0.0, math.cos(9 * (a - math.pi)))
    return 1.45 + 0.35 * back + points - 0.05 * front


def hat(p):
    """The round yellow school hat: a deep crown, a red band and a wide brim, tipped back a little."""
    base = HEAD + v((0, F.hy * HAT_BASE, 0.01))
    at = place(base, rot=(HAT_TILT, 0, 0))
    rx, rz = F.hx + 0.03, F.hz + 0.03
    crown = [(0.0, 1.0), (0.05, 1.0), (0.12, 0.97), (0.17, 0.88), (0.2, 0.72), (0.215, 0.45), (0.22, 0.0)]
    p.add(lathe([(y, r) for y, r in crown], 32, sx=rx, sz=rz), HAT, at)
    p.add(lathe([(0.0, 1.005), (0.0, 1.02), (0.045, 1.0), (0.045, 0.985)], 32, sx=rx, sz=rz), BAND, at)
    brim = [(0.0, 0.98), (-0.004, 1.0), (-0.01, 1.32), (-0.018, 1.34), (-0.024, 1.3), (-0.012, 0.98)]
    p.add(lathe(brim, 32, sx=rx, sz=rz), HAT, at)


def plaster(p):
    """A plaster on his right cheek, from a tumble in the playground."""
    c = F.on_face(0.16, -0.075, 0.002)
    flat_on(F, p, box(0.065, 0.026, 0.008), PLASTER, c, roll=0.5)
    for dx in (-0.008, 0.008):
        flat_on(F, p, box(0.004, 0.018, 0.004), '#d8a070', F.on_face(0.16 + dx, -0.075, 0.006), roll=0.5)


def head():
    p = F.part('head')
    skull(F, p, SKIN)
    ears(F, p, SKIN, size=1.05)
    cap(F, p, HAIR, hairline, tilt=0.25, grow=0.018, thick=0.035, sides=40, rows=12)
    hat(p)
    eyes(F, p, size=1.08)
    brows(F, p, HAIR, y=0.07, thick=0.9, tilt=0.008)
    nose(F, p, NOSE, y=-0.04, size=0.75)
    cheeks(F, p, BLUSH, x=0.13, y=-0.06)
    plaster(p)
    smile(F, p, y=-0.1, width=0.055)
    return p


# ---- Torso -----------------------------------------------------------------------------------------------------------

DEPTH = 0.88


def profile():
    """The T-shirt's outline, (height, half width), from the hem up to the neck: round as a dumpling."""
    return [(0.36, 0.19), (0.42, 0.205), (0.5, 0.212), (0.58, 0.2), (0.64, 0.175), (0.69, 0.13), (0.72, 0.07), (0.73, 0.0)]


def half_width(y):
    prof = profile()
    for (y0, r0), (y1, r1) in zip(prof, prof[1:]):
        if y0 <= y <= y1:
            return r0 + (r1 - r0) * (y - y0) / (y1 - y0)
    return prof[0][1] if y < prof[0][0] else 0.0


def front(x, y, lift=0.0):
    w = half_width(y)
    return v((x, y, -math.sqrt(max(0.0, 1 - (x / w) ** 2)) * w * DEPTH - lift))


def stripes(c):
    """White bands round the T-shirt."""
    return STRIPE if any(abs(c.y - y) < 0.016 for y in (0.42, 0.5, 0.58)) else None


def torso():
    p = F.part('torso')
    # The T-shirt, in enough rows for its stripes, and the shorts below.
    shirt = [(0.36, 0.0)]
    prof = rounded(profile(), 2)
    for (y0, r0), (y1, r1) in zip(prof, prof[1:]):
        steps = max(1, round((y1 - y0) / 0.016))
        shirt += [(y0 + (y1 - y0) * i / steps, r0 + (r1 - r0) * i / steps) for i in range(steps)]
    shirt.append(prof[-1])
    p.add(lathe(shirt, 32, sz=DEPTH), SHIRT, paint=stripes)
    shorts = [(0.25, 0.0), (0.25, 0.17), (0.3, 0.19), (0.37, 0.198), (0.39, 0.196), (0.39, 0.0)]
    p.add(lathe(shorts, 32, sz=DEPTH * 1.03, steps=2), SHORTS)
    p.add(ring(0.075, 0.016, 8, 24, flat=1.2), SHIRT, place((0, 0.71, 0.0), scale=(1, 1, 0.92)))
    p.add(lathe([(0.66, 0.0), (0.66, 0.06), (0.79, 0.06), (0.79, 0.0)], 20), SKIN)
    # A name tag on his chest, on the left: white, edged in red.
    tag = front(-0.085, 0.615, 0.004)
    p.add(box(0.075, 0.045, 0.008), BAND, place(tag, rot=(0, -0.38, 0)), bevel=0.002)
    p.add(box(0.062, 0.033, 0.008), STRIPE, place(tag + v((0, 0, -0.003)), rot=(0, -0.38, 0)), bevel=0.002)
    satchel(p)
    return p


def satchel(p):
    """The red school satchel on his back: a deep box with a rounded flap and a gold clasp, on straps over the shoulders."""
    c = v((0, 0.53, 0.17 + 0.075))
    p.add(ellipsoid(0.15, 0.155, 0.08, 20, 14, squash=4.0), SATCHEL, place(c))

    # The flap over its top and down its back.
    def flap(u, w):
        x = (u * 2 - 1) * 0.15
        if w < 0.35:
            t = w / 0.35
            a = t * math.pi / 2
            return v((x, c.y + 0.15 + 0.012, c.z - 0.08 * math.cos(a) + 0.0)) + v((0, 0.012 * math.sin(a), 0.084 * math.sin(a)))
        t = (w - 0.35) / 0.65
        y = c.y + 0.165 - 0.24 * t
        return v((x * (1 - 0.15 * t ** 3), y, c.z + 0.086))

    panel(lambda u, w: flap(u, w) - v((0, 0, 0.012)), 8, 10, 0.012, SATCHEL_DARK, p)
    p.add(box(0.04, 0.03, 0.012), CLASP, place(c + v((0, -0.07, 0.1))), metal=True, smooth=False)
    for s in (-1, 1):
        strap = curve([c + v((0.09 * s, 0.13, -0.06)), (0.13 * s, 0.71, 0.05), (0.15 * s, 0.7, -0.08), front(0.12 * s, 0.55, 0.006),
                       front(0.13 * s, 0.44, 0.006)], 12)
        p.add(tube(strap, [0.016] * 12, 6, flat=0.35, up=v((0, 0, -1))), SATCHEL_DARK)


# ---- Arms ------------------------------------------------------------------------------------------------------------


def upper_arm(name):
    p = F.part(name)
    j = F.joints()[name]
    # A short T-shirt sleeve, white-edged, then the bare arm to the elbow.
    turned([(0.045, 0.0), (0.03, 0.052), (0.0, 0.066), (-0.06, 0.064), (-0.075, 0.062), (-0.075, 0.0)], j, 20, SHIRT, p)
    p.add(ring(0.062, 0.01, 8, 20), STRIPE, place(v(j) + v((0, -0.07, 0))))
    turned([(-0.06, 0.0), (-0.06, 0.046), (-0.12, 0.046), (-0.155, 0.05), (-0.18, 0.044), (-0.2, 0.0)], j, 18, SKIN, p)
    return p


def forearm(name, s):
    p = F.part(name)
    j = F.joints()[name]
    turned([(0.04, 0.0), (0.027, 0.04), (0.0, 0.048), (-0.05, 0.05), (-0.11, 0.042), (-0.145, 0.036), (-0.155, 0.0)], j, 18, SKIN, p)
    fist(p, v(j) + v((0, -F.forearm, 0)), s, SKIN, size=0.88)
    return p


# ---- Legs ------------------------------------------------------------------------------------------------------------


def thigh(name):
    p = F.part(name)
    j = F.joints()[name]
    # The shorts' leg, then the bare knee.
    turned([(0.07, 0.0), (0.07, 0.074), (0.15, 0.08), (0.2, 0.0)], j, 18, SHORTS, p)
    turned([(-0.035, 0.0), (-0.025, 0.05), (0.0, 0.058), (0.07, 0.06), (0.09, 0.0)], j, 18, SKIN, p)
    return p


def shin(name):
    p = F.part(name)
    j = F.joints()[name]
    turned([(0.09, 0.0), (0.09, 0.05), (0.13, 0.054), (0.17, 0.054), (0.2, 0.0)], j, 18, SKIN, p)
    # White socks, a red stripe round the top.
    turned([(0.03, 0.0), (0.03, 0.052), (0.1, 0.054), (0.1, 0.0)], j, 18, SOCKS, p)
    p.add(ring(0.054, 0.007, 6, 18), BAND, place(v(j) + v((0, 0.088, 0))))
    return p


def foot(name):
    p = F.part(name)
    x = F.joints()[name][0]
    shoe(p, x, SHOES, SOLE, size=0.95, toe=0.12, height=0.055)
    # A white toe cap on each sneaker.
    p.add(ellipsoid(0.05, 0.03, 0.04, 14, 8), SOLE, place((x, 0.04, -0.14)))
    return p


def build():
    parts = [head(), torso()]
    for side, s in (('l', -1), ('r', 1)):
        parts += [upper_arm(f'upperarm_{side}'), forearm(f'forearm_{side}', s), thigh(f'thigh_{side}'), shin(f'shin_{side}'),
                  foot(f'foot_{side}')]
    return parts


if __name__ == '__main__':
    run('kid', F, build)
