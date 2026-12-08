"""The ninja, designed afresh in the chibi style of issue #206 (issue #201), writes assets/models/ninja.glb.

Run it with the `bpy` 4.2 module from PyPI (Python 3.11), or with Blender 4.2:

    python tools/blender/chibi/ninja.py [--previews DIR]          # after `pip install bpy==4.2.0`
    blender --background --python tools/blender/chibi/ninja.py -- [--previews DIR]

Design: a lithe little ninja about 2.8 heads tall. What says "ninja": a dark hood and mask that leave only the eyes
showing, a red headband with a steel plate on the brow and its two tails streaming out behind; a dark wrap jacket
crossed at the chest, a red sash knotted at the side with a shuriken tucked in it; a sword on the back, its hilt over
the right shoulder; wrapped forearms and shins, and split-toed tabi. From behind (the match camera), the headband's
tails and the sword over the dark body. The colors are the ninja's own (src/game/characters.ts).

Everything that moves only with the body (sash, shuriken, sword, the whole head with its hood and headband) is one
mesh with the torso or head; the detail goes to the head.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import TAU, aim, box, curve, ellipsoid, lathe, place, ring, tube, v  # noqa: E402
from figure import Figure, Trunk, brows, cap, eyes, fist, run, skull, turned  # noqa: E402

SUIT = '#2b2b38'
LEGS = '#1d1d26'
WRAP = '#44445a'
WRAP_LINE = '#33333f'
RED = '#c62828'
RED_DARK = '#a11f1f'
SKIN = '#e6b48c'
STEEL = '#b9c1c9'
SHEATH = '#111116'
GOLD = '#d4a72c'
HILT = '#3a2a6a'

F = Figure(hips=0.42, knee=0.21, spread=0.09, shoulder=(0.21, 0.8, 0.0), upper_arm=0.19, forearm=0.21,
           head=(0.0, 1.11, 0.0), hx=0.238, hy=0.23, hz=0.22)
HEAD = v(F.head)

SLIT_TOP, SLIT_BOTTOM = 0.072, -0.082  # the eye slit's edges at the front, above the head's middle

# ---- Head ------------------------------------------------------------------------------------------------------------


def hood_edge(a):
    """The hood's edge, as the angle from the crown, `a` round from the back: down to the slit's top at the front."""
    front = max(0.0, math.cos(a - math.pi)) ** 0.7
    top = math.acos(SLIT_TOP / F.hy)
    return math.pi * 0.92 - (math.pi * 0.92 - top) * front


def mask_edge(a):
    """The mask's edge, as the angle from the chin (`a` 0 at the front): up to the slit's bottom at the front."""
    front = max(0.0, math.cos(a)) ** 0.7
    bottom = math.acos(-SLIT_BOTTOM / F.hy)
    return math.pi * 0.6 - (math.pi * 0.6 - bottom) * front


def headband(p):
    """A red band round the hood's brow, a steel plate on the front, and two tails streaming out behind."""
    y = 0.125
    p.add(ring(F.hx + 0.02, 0.016, 6, 40, flat=1.6), RED, place(HEAD + v((0, y, 0.004)), rot=(-0.12, 0, 0), scale=(1, 1, (F.hz + 0.02) / (F.hx + 0.02))))
    plate = F.on_face(0, y + 0.004, 0.038)
    p.add(ellipsoid(0.06, 0.03, 0.008, 16, 4, squash=4.0), STEEL, aim(plate, F.normal(plate)) @ place(rot=(math.pi / 2, 0, 0)), metal=True)
    knot = HEAD + v((0, y - 0.03, F.hz + 0.035))
    p.add(ellipsoid(0.026, 0.024, 0.02, 10, 6), RED_DARK, place(knot))
    for s, lift in ((-1, 0.03), (1, -0.04)):
        path = curve([knot, knot + v((0.06 * s, -0.02 + lift * 0.4, 0.09)), knot + v((0.12 * s, -0.08 + lift, 0.18)),
                      knot + v((0.17 * s, -0.1 + lift, 0.3))], 12)
        widths = [0.026, 0.032, 0.036, 0.038, 0.038, 0.038, 0.037, 0.036, 0.034, 0.03, 0.022, 0.01]
        p.add(tube(path, widths, 4, flat=0.2, up=v((s * 0.4, 1, 0)).normalized()), RED)


def head():
    p = F.part('head')
    skull(F, p, SKIN)
    # The hood over the head and the mask over the lower face, leaving a slit for the eyes.
    cap(F, p, SUIT, hood_edge, tilt=0.0, grow=0.024, thick=0.03, sides=48, rows=14, scale=(1.06, 1.0, 1.0))
    cap(F, p, SUIT, mask_edge, tilt=math.pi, grow=0.026, thick=0.03, sides=48, rows=12, scale=(1.07, 1.0, 1.0))
    # A fold across the mask over the bridge of the nose.
    fold = [F.on_face(x, SLIT_BOTTOM - 0.004 - 0.008 * (x / 0.17) ** 2, 0.028) for x in (-0.17, -0.09, 0.0, 0.09, 0.17)]
    p.add(tube(curve(fold, 11), [0.008] * 11, 6), WRAP)
    eyes(F, p, size=1.0)
    brows(F, p, LEGS, y=0.043, thick=1.25, tilt=-0.008)
    headband(p)
    return p


# ---- Torso -----------------------------------------------------------------------------------------------------------

T = Trunk([(0.43, 0.19), (0.5, 0.196), (0.58, 0.205), (0.66, 0.21), (0.74, 0.2), (0.8, 0.165), (0.84, 0.105), (0.86, 0.0)], 0.84)


def torso():
    p = F.part('torso')
    p.add(T.shell([(0.43, 0.0)] + T.profile, 24), SUIT)
    hips = [(0.3, 0.0), (0.3, 0.16), (0.34, 0.19), (0.42, 0.198), (0.47, 0.198), (0.47, 0.0)]
    p.add(T.shell(hips, 24, grow=1.02), LEGS)
    p.add(lathe([(0.79, 0.0), (0.79, 0.06), (0.92, 0.06), (0.92, 0.0)], 12), SUIT)
    # The jacket's wrap: its collar band from the left of the neck down across the chest to the right hip, over the
    # other side's band, which tucks in under it.
    top = [T.front(-0.075, 0.83, 0.006), T.front(-0.03, 0.74, 0.007), T.front(0.04, 0.62, 0.007), T.front(0.11, 0.5, 0.006)]
    p.add(tube(curve(top, 10), [0.017] * 10, 6, flat=0.35, up=v((0, 0, -1))), WRAP)
    under = [T.front(0.075, 0.83, 0.004), T.front(0.035, 0.74, 0.005), T.front(0.0, 0.672, 0.005)]
    p.add(tube(curve(under, 6), [0.017] * 6, 6, flat=0.35, up=v((0, 0, -1))), WRAP)
    sash(p)
    sword(p)
    return p


def sash(p):
    """A red sash round the waist, knotted at the left hip, its ends hanging; a shuriken tucked in at the front."""
    p.add(T.shell([(0.45, 0.0), (0.45, 0.2), (0.47, 0.206), (0.51, 0.206), (0.53, 0.2), (0.53, 0.0)], 24, grow=1.04), RED)
    knot = T.front(-0.14, 0.49, 0.02)
    p.add(ellipsoid(0.03, 0.03, 0.024, 10, 8), RED_DARK, place(knot))
    for dx, dz in ((-0.02, 0.0), (0.012, -0.01)):
        end = curve([knot, knot + v((dx, -0.06, dz - 0.004)), knot + v((dx * 1.6, -0.13, dz))], 6)
        p.add(tube(end, [0.022, 0.024, 0.026, 0.026, 0.026, 0.024], 4, flat=0.3, up=v((0, 0, -1))), RED)
    # The shuriken: four steel points round a hole, tucked in the sash at the front right.
    at = T.front(0.1, 0.5, 0.032)
    star = []
    for k in range(8):
        a = TAU * k / 8
        r = 0.05 if k % 2 == 0 else 0.016
        star.append((r * math.sin(a), r * math.cos(a)))
    verts = [v((0, 0, -0.004)), v((0, 0, 0.004))]
    for x, y in star:
        verts += [v((x, y, -0.004)), v((x, y, 0.004))]
    faces = []
    for k in range(8):
        a, b = 2 + 2 * k, 2 + 2 * ((k + 1) % 8)
        faces += [(0, b, a), (1, a + 1, b + 1), (a, b, b + 1, a + 1)]
    p.add((verts, faces), STEEL, place(at, rot=(0.15, -0.35, 0.3)), metal=True, smooth=False)
    p.add(ellipsoid(0.008, 0.008, 0.006, 8, 4), SHEATH, place(at + v((0, 0, -0.004))))


def sword(p):
    """A straight sword on the back: the black sheath from the left hip up, the gold guard and wrapped hilt over the right shoulder."""
    low = T.front(-0.15, 0.42, 0.03, sign=1)
    guard = T.front(0.13, 0.82, 0.04, sign=1) + v((0.02, 0.04, 0.0))
    along = (guard - low).normalized()
    p.add(tube([low, guard], [0.028, 0.028], 8), SHEATH)
    p.add(ellipsoid(0.026, 0.012, 0.026, 10, 4), GOLD, aim(low, along))
    p.add(lathe([(0.0, 0.0), (0.0, 0.058), (0.014, 0.058), (0.014, 0.0)], 4), GOLD, aim(guard, along), metal=True, smooth=False)
    hilt = [guard + along * 0.014, guard + along * 0.19]
    p.add(tube(hilt, [0.021, 0.021], 8), HILT,
          paint=lambda c: SHEATH if math.sin(((c - guard).dot(along)) * 140) > 0.3 else None)
    p.add(ellipsoid(0.025, 0.015, 0.025, 10, 4), GOLD, aim(guard + along * 0.195, along))


# ---- Arms ------------------------------------------------------------------------------------------------------------


def wraps(c):
    """Strips of cloth wound round a limb: darker lines slanting round it."""
    return WRAP_LINE if (c.y * 40 + math.atan2(c.x, c.z) * 0.5) % 1.0 < 0.28 else None


def upper_arm(name):
    p = F.part(name)
    j = F.joints()[name]
    turned([(0.05, 0.0), (0.035, 0.058), (0.0, 0.07), (-0.08, 0.064), (-0.17, 0.056), (-0.2, 0.054), (-0.225, 0.0)], j, 14, SUIT, p)
    return p


def rows(profile, step):
    out = []
    for (y0, r0), (y1, r1) in zip(profile, profile[1:]):
        n = max(1, math.ceil(abs(y1 - y0) / step - 1e-9))
        out += [(y0 + (y1 - y0) * i / n, r0 + (r1 - r0) * i / n) for i in range(n)]
    return out + [profile[-1]]


def forearm(name, s):
    p = F.part(name)
    j = F.joints()[name]
    turned([(0.045, 0.0), (0.03, 0.05), (0.0, 0.056), (-0.05, 0.056), (-0.07, 0.054), (-0.07, 0.0)], j, 12, SUIT, p)
    # The forearm wrapped from below the elbow to the wrist.
    turned(rows([(-0.06, 0.0), (-0.06, 0.054), (-0.12, 0.05), (-0.17, 0.042), (-0.18, 0.0)], 0.012), j, 12, WRAP, p, paint=wraps)
    fist(p, v(j) + v((0, -F.forearm, 0)), s, SKIN)
    return p


# ---- Legs ------------------------------------------------------------------------------------------------------------


def thigh(name):
    p = F.part(name)
    j = F.joints()[name]
    # Loose trousers, full at the thigh.
    turned([(-0.04, 0.0), (-0.03, 0.062), (0.0, 0.078), (0.08, 0.084), (0.17, 0.088), (0.24, 0.0)], j, 12, LEGS, p)
    return p


def shin(name):
    p = F.part(name)
    j = F.joints()[name]
    # The trousers puff over the knee, then the shin is wrapped tight down to the ankle.
    turned([(0.13, 0.0), (0.13, 0.064), (0.17, 0.076), (0.21, 0.078), (0.24, 0.0)], j, 12, LEGS, p)
    turned(rows([(0.04, 0.0), (0.04, 0.05), (0.1, 0.056), (0.14, 0.062), (0.14, 0.0)], 0.012), j, 12, WRAP, p, paint=wraps)
    return p


def foot(name):
    p = F.part(name)
    x = F.joints()[name][0]
    # Split-toed tabi: the big toe apart from the rest, a thin sole.
    p.add(ellipsoid(0.058, 0.045, 0.1, 12, 8), LEGS, place((x, 0.045, -0.03)))
    side = 1 if x > 0 else -1
    p.add(ellipsoid(0.02, 0.03, 0.04, 8, 6), LEGS, place((x - 0.03 * side, 0.032, -0.115)))
    p.add(ellipsoid(0.036, 0.032, 0.045, 10, 6), LEGS, place((x + 0.014 * side, 0.032, -0.108)))
    p.add(ellipsoid(0.062, 0.01, 0.13, 12, 4, squash=3.0), SHEATH, place((x, 0.006, -0.05)), smooth=False)
    turned([(0.04, 0.0), (0.04, 0.046), (0.08, 0.05), (0.08, 0.0)], (x, 0, 0), 10, LEGS, p)
    return p


def build():
    parts = [head(), torso()]
    for side, s in (('l', -1), ('r', 1)):
        parts += [upper_arm(f'upperarm_{side}'), forearm(f'forearm_{side}', s), thigh(f'thigh_{side}'), shin(f'shin_{side}'),
                  foot(f'foot_{side}')]
    return parts


if __name__ == '__main__':
    run('ninja', F, build)
