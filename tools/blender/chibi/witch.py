"""The witch, designed afresh in the chibi style of issue #206 (issue #201), writes assets/models/witch.glb.

Run it with the `bpy` 4.2 module from PyPI (Python 3.11), or with Blender 4.2:

    python tools/blender/chibi/witch.py [--previews DIR]          # after `pip install bpy==4.2.0`
    blender --background --python tools/blender/chibi/witch.py -- [--previews DIR]

Design: a slim young witch about 2.8 heads tall (more with her hat). What says "majo": a tall pointed hat with a
wide brim whose tip flops back, a purple band and a gold buckle; long red hair; a purple dress flaring to a gold hem
with gold stars on it, a dark cape fastened at the throat with a gold star; bell sleeves; a broom slung across her
back; purple-and-lilac striped stockings and pointed shoes curling up at the toe. From behind (the match camera), the
hat over the red hair, the cape and the broom. The colors are the witch's own (src/game/characters.ts).

Everything that moves only with the body (cape, belt, stars, broom, the whole head with its hat) is one mesh with the
torso or head; the detail goes to the head.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import TAU, aim, curve, ellipsoid, lathe, place, ring, tube, v  # noqa: E402
from figure import (  # noqa: E402
    Figure, Trunk, brows, cap, cheeks, ears, eyes, fist, nose, panel, run, skull, smile, turned,
)

DRESS = '#6a3fb0'
DRESS_DARK = '#563394'
HAT = '#2a2140'
CAPE = '#2a2140'
CAPE_LINING = '#7a2a3a'
GOLD = '#ffcf40'
BUCKLE = '#c9a227'
SKIN = '#f3d6bd'
NOSE = '#ecbf9f'
BLUSH = '#f2a0a0'
FRECKLE = '#d99a72'
HAIR = '#d2552b'
HAIR_DARK = '#b5441f'
LASH = '#241a14'
STOCKING = '#e8dff5'
STRIPE = '#2d2350'
SHOES = '#1f1a2e'
SOLE = '#141020'
WOOD = '#8a5a32'
STRAW = '#d9b65a'
STRAW_DARK = '#b8933e'
TIE = '#c0392b'

F = Figure(hips=0.41, knee=0.205, spread=0.085, shoulder=(0.2, 0.79, 0.0), upper_arm=0.18, forearm=0.205,
           head=(0.0, 1.095, 0.0), hx=0.236, hy=0.228, hz=0.216)
HEAD = v(F.head)


def star(radius, thick, inner=0.45):
    """A five-pointed star facing -Z (the front), `thick` deep."""
    rim = [(radius if k % 2 == 0 else radius * inner) for k in range(10)]
    verts = [v((0, 0, -thick / 2)), v((0, 0, thick / 2))]
    for k, r in enumerate(rim):
        a = TAU * k / 10
        verts += [v((r * math.sin(a), r * math.cos(a), -thick / 2)), v((r * math.sin(a), r * math.cos(a), thick / 2))]
    faces = []
    for k in range(10):
        a, b = 2 + 2 * k, 2 + 2 * ((k + 1) % 10)
        faces += [(0, b, a), (1, a + 1, b + 1), (a, b, b + 1, a + 1)]
    return verts, faces


# ---- Head ------------------------------------------------------------------------------------------------------------


def hairline(a):
    """
    The hair's edge, as the angle from the crown, `a` round from the back: a short fringe over the brow parted in the
    middle, sweeping down past the cheeks and long down the back.
    """
    off = abs(a - math.pi)  # 0 at the front
    face = min(1.0, max(0.0, (off - 0.45) / 0.6))
    fringe = 1.2 + 0.08 * math.exp(-(off / 0.12) ** 2) * -1 + 0.05 * max(0.0, math.cos(6 * off))
    return fringe + (2.62 - fringe) * face * face * (3 - 2 * face)


def fullness(t, a):
    """The hair stands off the skull, fuller toward its ends so it falls in a soft mass."""
    back = max(0.0, -math.cos(a - math.pi))
    return 0.016 + (0.018 + 0.014 * back) * math.sin(math.pi * 0.9 * t) ** 2


def hair(p):
    cap(F, p, HAIR, hairline, tilt=0.12, grow=fullness, thick=0.035, sides=48, rows=18, hang=0.85)
    # The ends flip out in a soft curl all round the back and sides.
    ends = []
    for k in range(17):
        a = -2.0 + 4.0 * k / 16  # round the back, from her left cheek to her right
        r = 1.02 + 0.03 * math.cos(a)
        ends.append(HEAD + v((F.hx * r * math.sin(a), -F.hy * 0.86 + 0.012 * math.cos(3 * a), F.hz * r * math.cos(a))))
    p.add(tube(ends, [0.024] * len(ends), 10, flat=0.7), HAIR_DARK)


def hat(p):
    """
    A tall witch's hat: a wide brim turned up a little at the edge, a crown that rises and flops back at the tip,
    a purple band with a gold buckle, and a little gold star hanging off the tip.
    """
    tilt = -0.18  # tipped back
    base = HEAD + v((0, F.hy * 0.66, 0.015))
    up = v((0, math.cos(tilt), -math.sin(tilt)))
    frame = aim(base, up)

    def upturn(q):
        r = math.hypot(q.x, q.z)
        return v((q.x, q.y + 0.035 * (r / 0.28) ** 4, q.z))

    verts, faces = ellipsoid(0.28, 0.014, 0.28, 40, 6)
    p.add(([upturn(q) for q in verts], faces), HAT, frame)
    # The crown: a cone from the brim up, bending back toward the tip.
    spine = [v((0, 0, 0)), v((0, 0.12, 0.0)), v((0, 0.22, 0.03)), v((0, 0.29, 0.09)), v((0, 0.31, 0.17)), v((0, 0.29, 0.22))]
    path = curve(spine, 16)
    radii = [0.19 * (1 - i / 15) ** 0.9 + 0.007 for i in range(16)]
    p.add(tube(path, radii, 24, up=v((0, 0, 1))), HAT, frame)
    p.add(ring(0.185, 0.026, 8, 32, flat=1.4), DRESS, frame @ place((0, 0.04, 0)))
    # The buckle on the band's front.
    buckle = frame @ place((0, 0.04, -0.21))
    for x, y, w, h in ((0, 0.032, 0.08, 0.016), (0, -0.032, 0.08, 0.016), (-0.032, 0, 0.016, 0.08), (0.032, 0, 0.016, 0.08)):
        p.add(ellipsoid(w / 2, h / 2, 0.008, 8, 4, squash=4), GOLD, buckle @ place((x, y, 0)), metal=True)
    p.add(star(0.04, 0.012), GOLD, frame @ place(path[-1] + v((0, -0.035, 0.02)), rot=(0.6, 0, 0)), metal=True)


def lashes(p):
    """Two lashes flicked up at the outer corner of each eye."""
    for s in (-1, 1):
        for dx, dy, ox, oy in ((0.03, 0.03, 0.054, 0.05), (0.036, 0.01, 0.066, 0.022)):
            root = F.on_face((0.085 + dx) * s, -0.012 + dy, -0.008)
            tip = F.on_face((0.085 + ox) * s, -0.012 + oy, -0.004)
            p.add(tube([root, (root + tip) / 2, tip], [0.009, 0.007, 0.003], 5), LASH)


def head():
    p = F.part('head')
    skull(F, p, SKIN)
    ears(F, p, SKIN, size=0.9)
    hair(p)
    hat(p)
    eyes(F, p, size=1.05)
    lashes(p)
    brows(F, p, HAIR_DARK, y=0.052, thick=0.95)
    nose(F, p, NOSE, y=-0.045, size=0.75)
    cheeks(F, p, BLUSH, x=0.135, y=-0.062, size=0.9)
    # A sprinkle of freckles over each cheek.
    for s in (-1, 1):
        for dx, dy in ((-0.02, 0.0), (0.0, 0.014), (0.02, 0.002)):
            p.add(ellipsoid(0.006, 0.006, 0.003, 6, 4), FRECKLE, place(F.on_face((0.13 + dx) * s, -0.038 + dy, -0.001)))
    smile(F, p, y=-0.105, width=0.04)
    return p


# ---- Torso -----------------------------------------------------------------------------------------------------------

T = Trunk([(0.42, 0.168), (0.48, 0.16), (0.56, 0.168), (0.64, 0.182), (0.72, 0.176), (0.78, 0.148), (0.83, 0.094), (0.85, 0.0)], 0.86)
HEM = 0.235
WAIST = 0.48


def skirt_width(y):
    """The dress's skirt's half width at `y`, flaring from the waist to the hem."""
    t = (WAIST - y) / (WAIST - HEM)
    return 0.165 + 0.085 * t ** 1.3


def torso():
    p = F.part('torso')
    p.add(T.shell([(0.42, 0.0)] + T.profile, 24), DRESS)
    # The skirt flaring from the waist to the hem, a little scalloped, and the gold hem.
    rows = [(HEM + 0.02, 0.0)] + [(HEM + (WAIST - HEM) * i / 8, skirt_width(HEM + (WAIST - HEM) * i / 8)) for i in range(9)]

    def flutter(q):
        a = math.atan2(q.x, q.z)
        t = max(0.0, (WAIST - q.y) / (WAIST - HEM))
        k = 1 + 0.035 * t * math.cos(8 * a)
        return v((q.x * k, q.y, q.z * k))

    p.add(lathe(rows, 32, sz=T.depth * 1.02, warp=flutter), DRESS)
    hem = lathe([(HEM - 0.012, skirt_width(HEM) * 1.0), (HEM, skirt_width(HEM) * 1.04), (HEM + 0.022, skirt_width(HEM + 0.022) * 1.03),
                 (HEM + 0.03, skirt_width(HEM + 0.03) * 0.99)], 32, sz=T.depth * 1.02, warp=flutter)
    p.add(hem, GOLD)
    # Stars on the skirt, front and back.
    for a, y, size in ((math.pi - 0.5, 0.34, 0.024), (math.pi + 0.4, 0.29, 0.02), (math.pi + 0.05, 0.39, 0.016),
                       (0.45, 0.33, 0.022), (-0.5, 0.3, 0.02)):
        r = skirt_width(y) * (1 + 0.035 * ((WAIST - y) / (WAIST - HEM)) * math.cos(8 * a)) + 0.004
        at = v((r * math.sin(a), y, r * T.depth * 1.02 * math.cos(a)))
        p.add(star(size, 0.006), GOLD, aim(at, (math.sin(a), 0, math.cos(a))) @ place(rot=(math.pi / 2, 0, 0)))
    # A dark belt with a gold buckle.
    p.add(T.shell([(0.462, 0.0), (0.462, 0.168), (0.5, 0.166), (0.5, 0.0)], 24, grow=1.05), HAT, smooth=False)
    b = T.front(0, 0.481, 0.012)
    for x, y, w, h in ((0, 0.016, 0.05, 0.01), (0, -0.016, 0.05, 0.01), (-0.02, 0, 0.01, 0.042), (0.02, 0, 0.01, 0.042)):
        p.add(ellipsoid(w / 2, h / 2, 0.007, 8, 4, squash=4), BUCKLE, place(b + v((x, y, 0))), metal=True)
    # The neck and a dark round collar.
    p.add(lathe([(0.78, 0.0), (0.78, 0.056), (0.93, 0.056), (0.93, 0.0)], 12), SKIN)
    p.add(ring(0.07, 0.02, 6, 18, flat=1.2), CAPE, place((0, 0.825, 0.0), scale=(1, 1, 0.92)))
    cape(p)
    broom(p)
    return p


def cape(p):
    """A cape round the back from the shoulders to the knees, flaring, lined in wine red, fastened with a star."""
    def outside(u, w):
        y = 0.83 - 0.53 * w
        a = (u * 2 - 1) * (1.25 + 0.2 * w)
        r = (0.11 + 0.11 * min(1.0, w * 3)) + 0.07 * w
        return v((r * math.sin(a), y, r * 0.95 * math.cos(a) + 0.02))

    panel(lambda u, w: outside(u, w) - v((0, 0, 0.016)), 14, 10, 0.016, CAPE, p)
    # The lining shows as a strip round the cape's edges.
    for side in (-1, 1):
        edge = [outside(0.5 + 0.5 * side, w / 8) + v((0, 0, -0.004)) for w in range(9)]
        p.add(tube(edge, [0.01] * 9, 5), CAPE_LINING)
    # The cord over the shoulders and the gold star at the throat.
    cord = curve([T.front(-0.095, 0.812, 0.002) + v((0, 0, 0.04)), T.front(0, 0.79, 0.02), T.front(0.095, 0.812, 0.002) + v((0, 0, 0.04))], 9)
    p.add(tube(cord, [0.008] * 9, 6), GOLD, metal=True)
    p.add(star(0.034, 0.012), GOLD, place(T.front(0, 0.785, 0.028)), metal=True)


def broom(p):
    """A broom slung across the back over the cape: the bristles at her left hip, the handle up past her right shoulder."""
    low = v((-0.14, 0.36, 0.25))
    high = v((0.25, 0.93, 0.2))
    along = (high - low).normalized()
    p.add(tube(curve([low, (low + high) / 2 + v((0, 0, 0.01)), high], 8), [0.016] * 8, 8), WOOD)
    # The bristles: a bundle flaring down from a red tie, a few darker straws.
    root = low + along * 0.04
    bundle = [(0.0, 0.0), (0.0, 0.03), (-0.03, 0.04), (-0.1, 0.06), (-0.17, 0.075), (-0.19, 0.068), (-0.2, 0.0)]
    p.add(lathe(bundle, 16, sz=0.7), STRAW, aim(root, along),
          paint=lambda c: STRAW_DARK if math.sin(40 * (c - root).dot(along.cross(v((0, 0, 1))).normalized())) > 0.6 else None)
    p.add(ring(0.036, 0.01, 5, 14), TIE, aim(root - along * 0.025, along))


# ---- Arms ------------------------------------------------------------------------------------------------------------


def upper_arm(name):
    p = F.part(name)
    j = F.joints()[name]
    turned([(0.05, 0.0), (0.035, 0.056), (0.0, 0.068), (-0.08, 0.056), (-0.17, 0.05), (-0.205, 0.046), (-0.225, 0.0)], j, 14, DRESS, p)
    return p


def forearm(name, s):
    p = F.part(name)
    j = F.joints()[name]
    # The sleeve belling out from the elbow to a wide cuff, gold at its edge.
    turned([(0.045, 0.0), (0.03, 0.044), (0.0, 0.05), (-0.06, 0.056), (-0.11, 0.07), (-0.135, 0.084), (-0.138, 0.076), (-0.1, 0.06), (-0.1, 0.0)],
           j, 16, DRESS, p)
    p.add(ring(0.082, 0.008, 5, 16), GOLD, place(v(j) + v((0, -0.136, 0))))
    turned([(-0.1, 0.0), (-0.1, 0.034), (-0.175, 0.032), (-0.185, 0.0)], j, 10, SKIN, p)
    fist(p, v(j) + v((0, -F.forearm, 0)), s, SKIN, size=0.9)
    return p


# ---- Legs ------------------------------------------------------------------------------------------------------------


def stripes(c):
    """Lilac stockings with dark purple bands round them."""
    return STRIPE if (c.y % 0.05) < 0.025 else None


def thigh(name):
    p = F.part(name)
    j = F.joints()[name]
    profile = [(-0.04, 0.0), (-0.03, 0.044), (0.0, 0.054), (0.05, 0.056), (0.1, 0.058), (0.17, 0.064), (0.23, 0.0)]
    turned(profile, j, 10, STOCKING, p, paint=stripes)
    return p


def shin(name):
    p = F.part(name)
    j = F.joints()[name]
    rows = [(0.05, 0.0)] + [(0.05 + 0.025 * i, r) for i, r in enumerate((0.04, 0.042, 0.046, 0.05, 0.052, 0.054, 0.052))] + [(0.215, 0.0)]
    turned(rows, j, 10, STOCKING, p, paint=stripes)
    return p


def foot(name):
    p = F.part(name)
    x = F.joints()[name][0]
    # A pointed shoe, its toe curling up, a gold buckle on top.
    p.add(ellipsoid(0.058, 0.045, 0.1, 12, 8), SHOES, place((x, 0.045, -0.03)))
    toe = curve([v((x, 0.04, -0.09)), v((x, 0.045, -0.15)), v((x, 0.07, -0.19)), v((x, 0.1, -0.18))], 7)
    p.add(tube(toe, [0.036, 0.03, 0.022, 0.016, 0.011, 0.007, 0.004], 10), SHOES)
    p.add(ellipsoid(0.06, 0.012, 0.102, 12, 4, squash=3.0), SOLE, place((x, 0.01, -0.03)), smooth=False)
    p.add(ellipsoid(0.022, 0.016, 0.008, 8, 4, squash=4), GOLD, place((x, 0.085, -0.085), rot=(-0.6, 0, 0)))
    turned([(0.04, 0.0), (0.04, 0.042), (0.06, 0.042), (0.06, 0.0)], (x, 0, 0), 10, STOCKING, p)
    return p


def build():
    parts = [head(), torso()]
    for side, s in (('l', -1), ('r', 1)):
        parts += [upper_arm(f'upperarm_{side}'), forearm(f'forearm_{side}', s), thigh(f'thigh_{side}'), shin(f'shin_{side}'),
                  foot(f'foot_{side}')]
    return parts


if __name__ == '__main__':
    run('witch', F, build)
