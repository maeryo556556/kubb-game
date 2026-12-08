"""The chef, designed afresh in the chibi style of issue #206 (issue #201), writes assets/models/chef.glb.

Run it with the `bpy` 4.2 module from PyPI (Python 3.11), or with Blender 4.2:

    python tools/blender/chibi/chef.py [--previews DIR]          # after `pip install bpy==4.2.0`
    blender --background --python tools/blender/chibi/chef.py -- [--previews DIR]

Design: a jolly, round-bellied cook about 2.8 heads tall. What says "kokku": a tall white toque, pleated and puffed
at the top, on a red band; short dark hair and a curled moustache; a white double-breasted jacket with a red
neckerchief knotted at the throat and wide turned-back cuffs; a cream apron tied round the tummy with a striped towel
and a wooden spoon tucked in it; dark checked trousers and black clogs. From behind (the match camera), the toque
over the white jacket and the apron's bow. The colors are the chef's own (src/game/characters.ts).

Everything that moves only with the body (neckerchief, buttons, apron, towel, spoon, the whole head) is one mesh with
the torso or head; the detail goes to the head.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import TAU, curve, ellipsoid, lathe, place, ring, tube, v  # noqa: E402
from figure import (  # noqa: E402
    Figure, Trunk, brows, cap, cheeks, ears, eyes, fist, nose, panel, run, shoe, skull, smile, turned,
)

JACKET = '#f5f5f0'
SEAM = '#d5d5cc'
BUTTON = '#cfcfc8'
TOQUE = '#ffffff'
TOQUE_SHADE = '#eceae4'
RED = '#d64541'
APRON = '#e8e8e0'
TOWEL = '#ffffff'
TROUSERS = '#333333'
CHECK = '#4d4d4d'
SKIN = '#f2c9a0'
NOSE = '#e8ad84'
BLUSH = '#f0a08e'
HAIR = '#3a2a1c'
WOOD = '#b07a45'
CLOGS = '#222222'
SOLE = '#111111'

F = Figure(hips=0.42, knee=0.205, spread=0.097, shoulder=(0.235, 0.815, 0.0), upper_arm=0.19, forearm=0.215,
           head=(0.0, 1.12, 0.0), hx=0.245, hy=0.232, hz=0.222)
HEAD = v(F.head)

# ---- Head ------------------------------------------------------------------------------------------------------------

BAND = 0.125  # the toque's band's bottom, above the head's middle


def hairline(a):
    """Short hair showing below the toque: over the ears and round the back."""
    back = max(0.0, -math.cos(a - math.pi))
    side = abs(math.sin(a))
    return 1.0 + 0.5 * side + 0.85 * back


def toque(p):
    """A tall pleated toque on a red band, puffed out in a soft mushroom on top."""
    base = HEAD + v((0, BAND, 0.012))
    rx, rz = F.hx + 0.018, F.hz + 0.018

    def pleats(q):
        a = math.atan2(q.x, q.z)
        t = max(0.0, (q.y - 0.05) / 0.2)
        k = 1 + 0.045 * min(1.0, t) * max(0.0, math.cos(14 * a)) ** 2
        return v((q.x * k, q.y, q.z * k)) + base

    tube_ = [(0.0, 0.0), (-0.004, 0.97), (0.04, 1.0), (0.12, 1.05), (0.2, 1.11), (0.27, 1.16), (0.29, 0.0)]
    p.add(lathe(tube_, 42, sx=rx, sz=rz, warp=pleats), TOQUE)
    # The red band round its bottom.
    band = [(0.0, 0.0), (-0.004, 1.0), (0.0, 1.03), (0.05, 1.035), (0.058, 1.0), (0.058, 0.0)]
    p.add(lathe(band, 42, sx=rx, sz=rz, warp=lambda q: q + base), RED)
    # The puff on top, six soft lobes round a dome.
    top = base + v((0, 0.31, 0.0))

    def puff(q):
        a = math.atan2(q.x, q.z)
        b = math.atan2(q.y, math.hypot(q.x, q.z))
        k = 1 + 0.09 * math.cos(6 * a) * max(0.0, math.cos(b)) ** 2
        return v((q.x * k, q.y, q.z * k)) + top

    verts, faces = ellipsoid(0.32, 0.13, 0.31, 40, 14)
    p.add(([puff(q) for q in verts], faces), TOQUE,
          paint=lambda c: TOQUE_SHADE if c.y < top.y - 0.06 else None)


def moustache(p):
    """A curled moustache: a full tuft either side of the middle, the ends curling up."""
    for s in (-1, 1):
        path = curve([F.on_face(0.0, -0.08, 0.02), F.on_face(0.045 * s, -0.09, 0.025), F.on_face(0.09 * s, -0.088, 0.02),
                      F.on_face(0.115 * s, -0.066, 0.014), F.on_face(0.105 * s, -0.05, 0.012)], 11)
        radii = [0.02, 0.025, 0.027, 0.026, 0.023, 0.019, 0.015, 0.012, 0.01, 0.008, 0.005]
        p.add(tube(path, radii, 10, flat=0.8), HAIR)


def head():
    p = F.part('head')
    skull(F, p, SKIN)
    ears(F, p, SKIN)
    cap(F, p, HAIR, hairline, tilt=0.0, grow=0.014, thick=0.03, sides=32, rows=10)
    toque(p)
    eyes(F, p)
    brows(F, p, HAIR, y=0.058, thick=1.3)
    nose(F, p, NOSE, y=-0.035, size=1.1)
    cheeks(F, p, BLUSH, x=0.145, y=-0.06, size=1.0)
    smile(F, p, y=-0.128, width=0.04)
    moustache(p)
    return p


# ---- Torso -----------------------------------------------------------------------------------------------------------

T = Trunk([(0.43, 0.215), (0.5, 0.236), (0.58, 0.242), (0.66, 0.232), (0.74, 0.205), (0.8, 0.165), (0.85, 0.1), (0.87, 0.0)],
          0.86)


def belly(q):
    """A round tummy, out in front."""
    t = math.exp(-((q.y - 0.55) / 0.12) ** 2)
    return v((q.x, q.y, q.z * (1 + 0.16 * t) if q.z < 0 else q.z))


def front(x, y, lift=0.0):
    p = T.front(x, y, lift)
    return v((p.x, p.y, p.z * (1 + 0.16 * math.exp(-((y - 0.55) / 0.12) ** 2))))


def torso():
    p = F.part('torso')
    p.add(lathe([(0.43, 0.0)] + T.profile, 28, sz=T.depth, warp=belly), JACKET)
    # The trousers up to the waist.
    hips = [(0.3, 0.0), (0.3, 0.17), (0.34, 0.2), (0.42, 0.212), (0.47, 0.214), (0.47, 0.0)]
    p.add(lathe(hips, 28, sz=T.depth * 1.02, warp=belly), TROUSERS)
    p.add(lathe([(0.8, 0.0), (0.8, 0.066), (0.95, 0.066), (0.95, 0.0)], 12), SKIN)
    # The jacket's stand collar, and the edge of its front flap, crossing over to his left.
    p.add(lathe([(0.835, 0.0), (0.835, 0.088), (0.88, 0.082), (0.88, 0.0)], 18, sz=0.95), JACKET)
    flap = [front(-0.06 + 0.09 * min(1.0, (0.84 - y) / 0.06), y, 0.004) for y in (0.84, 0.82, 0.8, 0.77, 0.72, 0.66, 0.6, 0.54, 0.5)]
    p.add(tube(flap, [0.006] * len(flap), 5), SEAM)
    # Two rows of buttons.
    for x in (-0.065, 0.065):
        for y in (0.73, 0.65, 0.57):
            p.add(ellipsoid(0.013, 0.013, 0.007, 10, 4), BUTTON, place(front(x, y, 0.004)))
    neckerchief(p)
    apron(p)
    return p


def neckerchief(p):
    """A red neckerchief round the collar, knotted at the throat, its two ends hanging."""
    p.add(ring(0.087, 0.016, 6, 18, flat=1.1), RED, place((0, 0.868, -0.004), scale=(1, 1, 0.95)))
    knot = front(0, 0.81, 0.02)
    p.add(ellipsoid(0.03, 0.026, 0.02, 12, 8), RED, place(knot))
    for s in (-1, 1):
        end = curve([knot + v((0.01 * s, -0.01, 0.0)), knot + v((0.03 * s, -0.05, -0.006)), knot + v((0.04 * s, -0.08, -0.002))], 6)
        p.add(tube(end, [0.02, 0.026, 0.03, 0.03, 0.024, 0.01], 5, flat=0.3, up=v((0, 0, -1))), RED)


def apron(p):
    """A cream apron round the front from the tummy to above the knees, tied in a bow behind; a towel and a spoon in it."""
    top, hem = 0.53, 0.26

    def cloth(u, w):
        y = top - (top - hem) * w
        a = math.pi + (u * 2 - 1) * 1.2
        r = (T.half_width(max(y, 0.43)) if y >= 0.43 else 0.214) * 1.06 + 0.006
        z = r * T.depth * 1.02 * math.cos(a) * (1 + 0.16 * math.exp(-((y - 0.55) / 0.12) ** 2))
        return v((r * math.sin(a), y, z))

    panel(cloth, 14, 8, 0.012, APRON, p)
    # Its waist string, all the way round, and the bow at the back.
    p.add(lathe([(top - 0.018, 0.0), (top - 0.018, T.half_width(0.5) * 1.08), (top, T.half_width(0.5) * 1.08), (top, 0.0)], 28,
                sz=T.depth * 1.04, warp=belly), APRON, smooth=False)
    back = v((0, top - 0.01, T.half_width(0.5) * T.depth * 1.04 + 0.01))
    p.add(ellipsoid(0.024, 0.02, 0.016, 10, 6), APRON, place(back))
    for s in (-1, 1):
        p.add(ellipsoid(0.05, 0.03, 0.014, 12, 6), APRON, place(back + v((0.045 * s, 0.012, 0.0)), rot=(0, 0, 0.3 * s)))
        tail = curve([back + v((0.008 * s, -0.01, 0.006)), back + v((0.03 * s, -0.06, 0.01)), back + v((0.04 * s, -0.1, 0.008))], 5)
        p.add(tube(tail, [0.018, 0.019, 0.021, 0.023, 0.024], 4, flat=0.25, up=v((0, 0, 1))), APRON)
    # A towel tucked in at his right hip, white with red stripes, folded over the string.
    side = cloth(0.86, 0.0) + v((0.0, 0.0, -0.006))

    def towel(u, w):
        return side + v(((u - 0.5) * 0.08, 0.02 - 0.17 * w, -0.012 * math.sin(math.pi * u) - 0.004 * w))

    panel(towel, 3, 6, 0.008, TOWEL, p, paint=lambda c: RED if any(abs(c.y - (side.y - d)) < 0.009 for d in (0.1, 0.125)) else None)
    # A wooden spoon tucked in at his left, its bowl up by his tummy.
    at = cloth(0.2, 0.0) + v((0, 0, -0.012))
    handle = [at + v((0.0, -0.07, 0.008)), at + v((0.004, 0.06, -0.004))]
    p.add(tube(handle, [0.008, 0.009], 6), WOOD)
    p.add(ellipsoid(0.024, 0.034, 0.01, 12, 6), WOOD, place(at + v((0.005, 0.09, -0.008)), rot=(-0.2, 0, 0)))


# ---- Arms ------------------------------------------------------------------------------------------------------------


def upper_arm(name):
    p = F.part(name)
    j = F.joints()[name]
    turned([(0.05, 0.0), (0.035, 0.064), (0.0, 0.078), (-0.08, 0.068), (-0.17, 0.062), (-0.2, 0.058), (-0.235, 0.0)], j, 14, JACKET, p)
    return p


def forearm(name, s):
    p = F.part(name)
    j = F.joints()[name]
    turned([(0.045, 0.0), (0.03, 0.054), (0.0, 0.062), (-0.06, 0.06), (-0.1, 0.056), (-0.1, 0.0)], j, 14, JACKET, p)
    # A wide turned-back cuff.
    turned([(-0.1, 0.0), (-0.098, 0.068), (-0.105, 0.074), (-0.15, 0.074), (-0.155, 0.068), (-0.155, 0.0)], j, 16, JACKET, p)
    p.add(ring(0.071, 0.005, 4, 16), SEAM, place(v(j) + v((0, -0.104, 0))))
    turned([(-0.15, 0.0), (-0.15, 0.04), (-0.18, 0.038), (-0.19, 0.0)], j, 10, SKIN, p)
    fist(p, v(j) + v((0, -F.forearm, 0)), s, SKIN, size=1.05)
    return p


# ---- Legs ------------------------------------------------------------------------------------------------------------


def check(c):
    """A small dark check on the trousers, round and down each leg, as chefs' trousers have."""
    a = math.atan2(c.x - math.copysign(F.spread, c.x), c.z)
    return CHECK if (int(c.y / 0.035) + int((a + math.pi) / (TAU / 10))) % 2 == 0 else None


def rows(profile, step):
    out = []
    for (y0, r0), (y1, r1) in zip(profile, profile[1:]):
        n = max(1, math.ceil(abs(y1 - y0) / step - 1e-9))
        out += [(y0 + (y1 - y0) * i / n, r0 + (r1 - r0) * i / n) for i in range(n)]
    return out + [profile[-1]]


def thigh(name):
    p = F.part(name)
    j = F.joints()[name]
    turned(rows([(-0.04, 0.0), (-0.03, 0.058), (0.0, 0.072), (0.08, 0.078), (0.17, 0.088), (0.24, 0.0)], 0.035), j, 10, TROUSERS, p,
           paint=check)
    return p


def shin(name):
    p = F.part(name)
    j = F.joints()[name]
    turned(rows([(0.05, 0.0), (0.05, 0.068), (0.12, 0.07), (0.19, 0.072), (0.22, 0.066), (0.245, 0.0)], 0.035), j, 10, TROUSERS, p,
           paint=check)
    return p


def foot(name):
    p = F.part(name)
    shoe(p, F.joints()[name][0], CLOGS, SOLE, size=1.05, toe=0.12, height=0.06)
    return p


def build():
    parts = [head(), torso()]
    for side, s in (('l', -1), ('r', 1)):
        parts += [upper_arm(f'upperarm_{side}'), forearm(f'forearm_{side}', s), thigh(f'thigh_{side}'), shin(f'shin_{side}'),
                  foot(f'foot_{side}')]
    return parts


if __name__ == '__main__':
    run('chef', F, build)
