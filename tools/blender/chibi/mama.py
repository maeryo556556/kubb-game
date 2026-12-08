"""The mum, designed afresh in the chibi style of issue #206 (issue #201), writes assets/models/mama.glb.

Run it with the `bpy` 4.2 module from PyPI (Python 3.11), or with Blender 4.2:

    python tools/blender/chibi/mama.py [--previews DIR]          # after `pip install bpy==4.2.0`
    blender --background --python tools/blender/chibi/mama.py -- [--previews DIR]

Design: a slim, cheerful mum about 2.8 heads tall. What says "mama": a cream apron over a pink blouse, the bib and
skirt edged with a pink frill and tied in a big bow at the back; brown hair in a bob with swept bangs and a round bun
tied with a yellow scrunchie. From behind (the match camera), the bun and the apron's bow over the pink blouse.
Navy trousers and red flat shoes. The colors are the mum's own (src/game/characters.ts).

Everything that moves only with the body (collar, apron, bow, the whole head) is one mesh with the torso or head; the
detail goes to the head.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import aim, curve, disc, ellipsoid, lathe, place, ring, tube, v  # noqa: E402
from figure import (  # noqa: E402
    Figure, brows, cap, cheeks, eyes, fist, nose, panel, run, shoe, skull, smile, turned,
)

BLOUSE = '#e57c93'
APRON = '#fbf1dc'
FRILL = '#f3a6b6'
COLLAR = '#ffffff'
TROUSERS = '#3f4f7a'
SKIN = '#f6d3b8'
NOSE = '#f0bb9c'
BLUSH = '#f4a3a8'
HAIR = '#6b3a22'
SCRUNCHIE = '#f2c94c'
LASH = '#241a14'
LIPS = '#c2455a'
SHOES = '#c0504d'
SOLE = '#7a2e2a'

F = Figure(hips=0.41, knee=0.205, spread=0.085, shoulder=(0.2, 0.79, 0.0), upper_arm=0.18, forearm=0.205,
           head=(0.0, 1.095, 0.0), hx=0.238, hy=0.23, hz=0.218)
HEAD = v(F.head)

# ---- Head ------------------------------------------------------------------------------------------------------------


def hairline(a):
    """
    The hair's edge, as the angle from the crown, `a` round from the back: bangs over the brow in soft points, swept
    a little to her left, then down past the cheeks to a rounded bob at the jaw, all round the back.
    """
    off = abs(a - math.pi)  # 0 at the front
    left = -math.sin(a)  # 1 on her left
    face = min(1.0, max(0.0, (off - 0.6) / 0.45))
    points = 0.06 * max(0.0, math.cos(off)) * max(0.0, math.cos(8 * (a - math.pi) - 0.6))
    bangs = 1.28 + 0.1 * left * max(0.0, math.cos(off)) + points
    return bangs + (2.3 - bangs) * face * face * (3 - 2 * face)


def fullness(t, a):
    """The bob stands off the skull, fuller low down so it rounds out at the jaw."""
    return 0.02 + 0.03 * math.sin(math.pi * 0.85 * t) ** 2


def hair(p):
    cap(F, p, HAIR, hairline, tilt=0.18, grow=fullness, thick=0.035, sides=48, rows=16, hang=0.55)
    # The bun, high on the back of the head, and the scrunchie tying it.
    out = v((0, 0.62, 0.78)).normalized()
    bun = HEAD + v((0, F.hy * 0.68, F.hz * 0.88))
    p.add(ellipsoid(0.105, 0.1, 0.1, 18, 12), HAIR, place(bun + out * 0.05))
    p.add(ring(0.09, 0.03, 8, 18), SCRUNCHIE, aim(bun, out))


def lashes(p):
    """Three short lashes flicked up at the outer corner of each eye."""
    for s in (-1, 1):
        for i, (dx, dy, ox, oy) in enumerate(((0.03, 0.03, 0.05, 0.05), (0.036, 0.012, 0.065, 0.024), (0.034, -0.006, 0.066, -0.002))):
            root = F.on_face((0.085 + dx) * s, -0.012 + dy, -0.008)
            tip = F.on_face((0.085 + ox) * s, -0.012 + oy, -0.004)
            p.add(tube([root, (root + tip) / 2, tip], [0.009, 0.007, 0.003], 5), LASH)


def head():
    p = F.part('head')
    skull(F, p, SKIN)
    hair(p)
    eyes(F, p, size=1.03)
    lashes(p)
    brows(F, p, HAIR, y=0.068, thick=0.75, tilt=0.008)
    nose(F, p, NOSE, y=-0.045, size=0.75)
    cheeks(F, p, BLUSH, x=0.13, y=-0.06)
    smile(F, p, y=-0.105, width=0.042, color=LIPS)
    return p


# ---- Torso -----------------------------------------------------------------------------------------------------------

DEPTH = 0.86


def profile():
    """The blouse's outline, (height, half width), from the waist up to the neck: slim, with a waist."""
    return [(0.42, 0.17), (0.48, 0.164), (0.56, 0.172), (0.64, 0.188), (0.72, 0.18), (0.78, 0.15), (0.83, 0.095), (0.85, 0.0)]


def half_width(y):
    prof = profile()
    for (y0, r0), (y1, r1) in zip(prof, prof[1:]):
        if y0 <= y <= y1:
            return r0 + (r1 - r0) * (y - y0) / (y1 - y0)
    return prof[0][1] if y < prof[0][0] else 0.0


def front(x, y, lift=0.0, w=None):
    """The point on the front of the blouse at `x`, `y` (or of a body `w` wide there), `lift` out from it."""
    w = w or half_width(y)
    z = -math.sqrt(max(0.0, 1 - (x / w) ** 2)) * w * DEPTH
    return v((x, y, z - lift))


SKIRT_TOP, SKIRT_HEM = 0.47, 0.27  # the apron's skirt, from the waist to its hem


def skirt_width(y):
    """The apron skirt's half width round the hips at `y`, flaring a little to the hem."""
    t = (SKIRT_TOP - y) / (SKIRT_TOP - SKIRT_HEM)
    return 0.178 + 0.035 * t


def torso():
    p = F.part('torso')
    p.add(lathe([(0.42, 0.0)] + profile(), 32, sz=DEPTH, steps=2), BLOUSE)
    # The trousers up to the waist.
    hips = [(0.29, 0.0), (0.29, 0.15), (0.33, 0.175), (0.42, 0.176), (0.46, 0.172), (0.46, 0.0)]
    p.add(lathe(hips, 32, sz=DEPTH, steps=2), TROUSERS)
    p.add(lathe([(0.78, 0.0), (0.78, 0.058), (0.93, 0.058), (0.93, 0.0)], 20), SKIN)
    # A round white collar: a flap either side of the neck.
    for s in (-1, 1):
        c = front(0.05 * s, 0.825, 0.006)
        p.add(disc(0.05, 0.012, 20, start=math.pi / 2, arc=math.pi), COLLAR, place(c, rot=(-0.6, 0.35 * s, -0.5 * s)), bevel=0.003)
    apron(p)
    return p


def apron(p):
    """The apron: a bib on a strap round the neck, a skirt from the waist, both frilled, a pocket, and a bow behind."""
    # The bib, from the waist up the chest.
    def bib(u, w):
        y = 0.7 - 0.24 * w
        half = 0.085 + 0.025 * w
        return front((u * 2 - 1) * half, y, 0.008)

    panel(bib, 6, 8, 0.012, APRON, p)
    p.add(tube(curve([front(-0.09, 0.705, 0.012), front(0, 0.708, 0.016), front(0.09, 0.705, 0.012)], 9), [0.012] * 9, 6), FRILL)
    # Its straps, up over the shoulders and round the back of the neck.
    for s in (-1, 1):
        strap = curve([front(0.075 * s, 0.7, 0.012), front(0.09 * s, 0.8, 0.008), (0.11 * s, 0.83, 0.0), (0.1 * s, 0.82, 0.12)], 8)
        p.add(tube(strap, [0.01] * 8, 6, flat=0.4, up=v((0, 0, -1))), APRON)
    # The waistband, all the way round.
    p.add(lathe([(0.455, 0.181), (0.49, 0.176)], 32, sz=DEPTH * 1.04), APRON)

    # The skirt, round the front of the hips and thighs, open at the back.
    def skirt(u, w):
        y = SKIRT_TOP - (SKIRT_TOP - SKIRT_HEM) * w
        r = skirt_width(y)
        a = math.pi + (u * 2 - 1) * 1.15
        return v((r * math.sin(a), y, r * DEPTH * 1.05 * math.cos(a)))

    panel(skirt, 12, 6, 0.012, APRON, p)
    hem = [v((skirt_width(SKIRT_HEM) * math.sin(a), SKIRT_HEM, skirt_width(SKIRT_HEM) * DEPTH * 1.05 * math.cos(a)))
           for a in (math.pi + 1.15 * (k / 8 - 1) for k in range(17))]
    p.add(tube(hem, [0.014] * len(hem), 6, flat=0.8), FRILL)
    # A pocket on the skirt, at her right.
    pk = v((0.075, 0.36, -skirt_width(0.36) * DEPTH * 1.05 * math.cos(0.45) - 0.008))
    p.add(disc(0.045, 0.01, 18, start=math.pi / 2, arc=math.pi), FRILL, place(pk + v((0, 0.02, 0)), rot=(0, -0.42, 0), scale=(1, 0.9, 1)), bevel=0.003)
    # The bow at the back of the waist: a knot, two loops and two tails.
    back = v((0, 0.47, 0.176 * DEPTH * 1.04 + 0.012))
    p.add(ellipsoid(0.03, 0.026, 0.02, 14, 8), APRON, place(back + v((0, 0, 0.01))))
    for s in (-1, 1):
        p.add(ellipsoid(0.065, 0.04, 0.016, 16, 8), APRON, place(back + v((0.06 * s, 0.018, 0.004)), rot=(0, 0, 0.35 * s)))
        tail = curve([back + v((0.01 * s, -0.01, 0.012)), back + v((0.04 * s, -0.07, 0.016)), back + v((0.055 * s, -0.12, 0.012))], 6)
        p.add(tube(tail, [0.022, 0.022, 0.024, 0.026, 0.028, 0.03], 6, flat=0.25, up=v((0, 0, 1))), APRON)


# ---- Arms ------------------------------------------------------------------------------------------------------------


def upper_arm(name):
    p = F.part(name)
    j = F.joints()[name]
    # A puffed sleeve at the shoulder, then a long fitted sleeve down to the elbow.
    turned([(0.05, 0.0), (0.035, 0.058), (0.0, 0.078), (-0.06, 0.072), (-0.09, 0.055), (-0.09, 0.0)], j, 20, BLOUSE, p)
    turned([(-0.07, 0.0), (-0.07, 0.048), (-0.15, 0.047), (-0.19, 0.05), (-0.215, 0.044), (-0.235, 0.0)], j, 18, BLOUSE, p)
    return p


def forearm(name, s):
    p = F.part(name)
    j = F.joints()[name]
    turned([(0.045, 0.0), (0.03, 0.044), (0.0, 0.05), (-0.06, 0.05), (-0.13, 0.042), (-0.15, 0.0)], j, 18, BLOUSE, p)
    p.add(ring(0.042, 0.014, 8, 20, flat=1.3), COLLAR, place(v(j) + v((0, -0.14, 0))))
    turned([(-0.13, 0.0), (-0.13, 0.034), (-0.175, 0.032), (-0.185, 0.0)], j, 18, SKIN, p)
    fist(p, v(j) + v((0, -F.forearm, 0)), s, SKIN, size=0.9)
    return p


# ---- Legs ------------------------------------------------------------------------------------------------------------


def thigh(name):
    p = F.part(name)
    j = F.joints()[name]
    turned([(-0.04, 0.0), (-0.03, 0.05), (0.0, 0.062), (0.08, 0.066), (0.17, 0.074), (0.235, 0.0)], j, 18, TROUSERS, p)
    return p


def shin(name):
    p = F.part(name)
    j = F.joints()[name]
    turned([(0.045, 0.0), (0.045, 0.05), (0.12, 0.058), (0.19, 0.062), (0.22, 0.056), (0.24, 0.0)], j, 18, TROUSERS, p)
    # A little bare ankle above each flat shoe.
    turned([(0.02, 0.0), (0.02, 0.04), (0.06, 0.04), (0.06, 0.0)], j, 14, SKIN, p)
    return p


def foot(name):
    p = F.part(name)
    x = F.joints()[name][0]
    shoe(p, x, SHOES, SOLE, size=0.9, toe=0.115, height=0.045)
    # A bow on the toe of each flat.
    p.add(ellipsoid(0.026, 0.012, 0.012, 12, 6), SOLE, place((x, 0.065, -0.115)))
    return p


def build():
    parts = [head(), torso()]
    for side, s in (('l', -1), ('r', 1)):
        parts += [upper_arm(f'upperarm_{side}'), forearm(f'forearm_{side}', s), thigh(f'thigh_{side}'), shin(f'shin_{side}'),
                  foot(f'foot_{side}')]
    return parts


if __name__ == '__main__':
    run('mama', F, build)
