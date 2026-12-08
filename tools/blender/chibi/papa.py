"""The dad, designed afresh in the chibi style of issue #206 (issue #201), writes assets/models/papa.glb.

Run it with the `bpy` 4.2 module from PyPI (Python 3.11), or with Blender 4.2:

    python tools/blender/chibi/papa.py [--previews DIR]          # after `pip install bpy==4.2.0`
    blender --background --python tools/blender/chibi/papa.py -- [--previews DIR]

Design: a friendly office dad about 2.8 heads tall with a soft round tummy. What says "papa": round black glasses
and neat side-parted dark hair; a light blue shirt with a white collar, a navy tie and a pen in the pocket, its
sleeves rolled up to the elbow and a watch on the left wrist; khaki chinos and brown shoes. From behind (the match
camera), the parted hair over the blue shirt and the khaki. The colors are the dad's own (src/game/characters.ts).

Everything that moves only with the body (collar, tie, pocket, belt, the whole head) is one mesh with the torso or
head; the detail goes to the head.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import box, curve, ellipsoid, lathe, place, ring, tube, v, aim  # noqa: E402
from figure import (  # noqa: E402
    Figure, brows, cap, cheeks, ears, eyes, fist, nose, run, shoe, skull, smile, turned,
)

SHIRT = '#8fb4de'
SHIRT_DARK = '#7d9fc6'
COLLAR = '#e3edf7'
TIE = '#2b3f6b'
STRIPE = '#b8433a'
CHINOS = '#a88d5e'
TURN_UP = '#8f7548'
SKIN = '#efc39b'
NOSE = '#e6ad84'
BLUSH = '#f0a59a'
HAIR = '#3b2a1e'
FRAME = '#2a2a2a'
BELT = '#4a3020'
BUCKLE = '#cfc6b0'
WATCH = '#d8c07a'
SHOES = '#5a3825'
SOLE = '#2a1a10'
PEN = '#2b3f6b'

F = Figure(hips=0.42, knee=0.21, spread=0.095, shoulder=(0.228, 0.82, 0.0), upper_arm=0.19, forearm=0.215,
           head=(0.0, 1.125, 0.0), hx=0.245, hy=0.235, hz=0.222)
HEAD = v(F.head)

# ---- Head ------------------------------------------------------------------------------------------------------------


PART = math.pi + 0.7  # where the parting is, round from the back: over his left brow


def hairline(a):
    """
    The hair's edge, as the angle from the crown, `a` round from the back: notched up at the parting over his left
    brow, the fringe swept down over his right temple in a few soft points, short over the ears, down to the nape.
    """
    front = max(0.0, math.cos(a - math.pi))  # 1 at the front
    back = max(0.0, -math.cos(a - math.pi))
    right = math.sin(a)  # 1 on his right, -1 on his left
    notch = 0.32 * math.exp(-((a - PART) / 0.16) ** 2)
    swept = 0.16 * front * max(0.0, right + 0.3)
    points = 0.07 * front * max(0.0, right + 0.2) * max(0.0, math.cos(7 * (a - math.pi + 0.1)))
    return 1.42 + 0.42 * back ** 1.2 - notch + swept + points


def thickness(t, a):
    """The hair stands off the skull, fuller where the fringe sweeps over from the parting, dipping along the parting."""
    front = max(0.0, math.cos(a - math.pi))
    right = math.sin(a)
    sweep = 0.05 * front * max(0.0, right + 0.4) * min(1.0, t / 0.45) ** 2 * (1 - 0.3 * t)
    parting = 0.014 * math.exp(-((a - PART) / 0.14) ** 2) * min(1.0, t * 2)
    return 0.02 + sweep - parting


def hair(p):
    cap(F, p, HAIR, hairline, tilt=0.3, grow=thickness, thick=0.04, sides=48, rows=14)
    # Short sideburns in front of the ears.
    for s in (-1, 1):
        p.add(ellipsoid(0.02, 0.04, 0.03, 12, 8), HAIR, place(HEAD + v((s * 0.235, -0.0, -0.05)), rot=(0, 0, 0.1 * s)))


def glasses(p):
    """Round black glasses: a rim round each eye, a bridge, and arms back over the ears."""
    for s in (-1, 1):
        c = F.on_face(0.088 * s, -0.012, 0.022)
        p.add(ring(0.058, 0.0085, 6, 24), FRAME, aim(c, F.normal(c)))
        arm = [F.on_face(0.142 * s, 0.002, 0.016), v((0.236 * s, F.head[1] + 0.012, -0.11)), v((0.25 * s, F.head[1] + 0.0, -0.02))]
        p.add(tube(curve(arm, 6), [0.007] * 6, 5), FRAME)
    bridge = curve([F.on_face(-0.032, 0.0, 0.028), F.on_face(0, 0.008, 0.032), F.on_face(0.032, 0.0, 0.028)], 5)
    p.add(tube(bridge, [0.007] * 5, 5), FRAME)


def head():
    p = F.part('head')
    skull(F, p, SKIN)
    ears(F, p, SKIN)
    hair(p)
    eyes(F, p)
    brows(F, p, HAIR, y=0.07, thick=1.1)
    glasses(p)
    nose(F, p, NOSE, y=-0.045, size=0.85)
    cheeks(F, p, BLUSH, x=0.14, y=-0.065, size=0.9)
    smile(F, p, y=-0.105, width=0.052)
    return p


# ---- Torso -----------------------------------------------------------------------------------------------------------

DEPTH = 0.84


def profile():
    """The shirt's outline, (height, half width), from the waistband up to the neck: a soft round tummy."""
    return [(0.44, 0.21), (0.5, 0.228), (0.58, 0.232), (0.66, 0.22), (0.74, 0.198), (0.8, 0.16), (0.85, 0.1), (0.875, 0.0)]


def half_width(y):
    prof = profile()
    for (y0, r0), (y1, r1) in zip(prof, prof[1:]):
        if y0 <= y <= y1:
            return r0 + (r1 - r0) * (y - y0) / (y1 - y0)
    return prof[0][1] if y < prof[0][0] else 0.0


def belly(q):
    t = math.exp(-((q.y - 0.52) / 0.1) ** 2)
    return v((q.x, q.y, q.z * (1 + 0.14 * t) if q.z < 0 else q.z))


def front(x, y, lift=0.0):
    """The point on the front of the shirt at `x`, `y`, `lift` out from it."""
    w = half_width(y)
    z = -math.sqrt(max(0.0, 1 - (x / w) ** 2)) * w * DEPTH * (1 + 0.14 * math.exp(-((y - 0.52) / 0.1) ** 2))
    return v((x, y, z - lift))


def torso():
    p = F.part('torso')
    p.add(lathe([(0.44, 0.0)] + profile(), 32, sz=DEPTH, warp=belly, steps=2), SHIRT)
    # The chinos up to the waist, and the belt with its buckle.
    hips = [(0.30, 0.0), (0.30, 0.17), (0.34, 0.2), (0.42, 0.214), (0.47, 0.216), (0.47, 0.0)]
    p.add(lathe(hips, 32, sz=DEPTH * 1.02, warp=belly, steps=2), CHINOS)
    p.add(lathe([(0.445, 0.219), (0.48, 0.219)], 32, sz=DEPTH * 1.05, warp=belly), BELT)
    p.add(box(0.06, 0.04, 0.014), BUCKLE, place(front(0, 0.462, 0.012)), metal=True, bevel=0.002)
    # The neck, inside the collar.
    p.add(lathe([(0.8, 0.0), (0.8, 0.066), (0.95, 0.066), (0.95, 0.0)], 20), SKIN)
    # The collar: a band round the neck, and its two points either side of the knot.
    p.add(ring(0.085, 0.022, 8, 24, flat=1.3), COLLAR, place((0, 0.85, 0.0), scale=(1, 1, 0.9)))
    for s in (-1, 1):
        tip = front(0.055 * s, 0.79, 0.006)
        flap = [front(0.012 * s, 0.845, 0.012), front(0.075 * s, 0.84, 0.01), tip]
        p.add((flap + [x + v((0, 0, 0.012)) for x in flap], [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)]), COLLAR, bevel=0.003)
    # The tie: a knot under the collar, a blade widening down to a point, two stripes across it.
    p.add(ellipsoid(0.026, 0.022, 0.014, 14, 8), TIE, place(front(0, 0.818, 0.012)))
    outline = [(0.80, 0.016), (0.72, 0.028), (0.6, 0.036), (0.53, 0.036), (0.5, 0.0)]
    rows = []
    for (y0, w0), (y1, w1) in zip(outline, outline[1:]):
        steps = max(1, round((y0 - y1) / 0.012))
        rows += [(y0 + (y1 - y0) * i / steps, w0 + (w1 - w0) * i / steps) for i in range(steps)]
    rows.append(outline[-1])
    verts, faces = [], []
    for y, w in rows:
        for x in (-w, w):
            q = front(x, y, 0.012)
            verts += [q, q + v((0, 0, 0.012))]
    for i in range(len(rows) - 1):
        a, b = 4 * i, 4 * (i + 1)
        faces += [(a, a + 2, b + 2, b), (a + 1, b + 1, b + 3, a + 3), (a, b, b + 1, a + 1), (a + 2, a + 3, b + 3, b + 2)]
    faces += [(0, 1, 3, 2), (len(verts) - 4, len(verts) - 2, len(verts) - 1, len(verts) - 3)]

    def stripes(c):
        """Two red stripes across the tie's blade."""
        return STRIPE if any(abs(c.y - y) < 0.013 for y in (0.715, 0.635)) else None

    p.add((verts, faces), TIE, paint=stripes, bevel=0.003)
    # A pocket on the left of the chest, a pen clipped in it.
    pocket = front(-0.105, 0.66, 0.004)
    p.add(box(0.075, 0.08, 0.01), SHIRT_DARK, place(pocket, rot=(0, -0.35, 0)), bevel=0.003)
    p.add(lathe([(0.0, 0.0), (0.0, 0.008), (0.06, 0.008), (0.065, 0.0)], 10), PEN, place(pocket + v((0.018, 0.02, -0.008))))
    return p


# ---- Arms ------------------------------------------------------------------------------------------------------------


def upper_arm(name):
    p = F.part(name)
    j = F.joints()[name]
    # The sleeve: a round shoulder, rolled up into a thick cuff above the elbow; the bare arm below.
    turned([(0.05, 0.0), (0.035, 0.05), (0.0, 0.066), (-0.06, 0.064), (-0.1, 0.06), (-0.1, 0.0)], j, 20, SHIRT, p)
    p.add(ring(0.06, 0.018, 8, 20, flat=1.3), SHIRT, place(v(j) + v((0, -0.1, 0))))
    turned([(-0.08, 0.0), (-0.08, 0.052), (-0.15, 0.05), (-0.19, 0.054), (-0.215, 0.05), (-0.24, 0.0)], j, 18, SKIN, p)
    return p


def forearm(name, s):
    p = F.part(name)
    j = F.joints()[name]
    turned([(0.045, 0.0), (0.03, 0.045), (0.0, 0.054), (-0.05, 0.058), (-0.12, 0.048), (-0.17, 0.04), (-0.18, 0.0)], j, 18, SKIN, p)
    if s < 0:
        # The watch on the left wrist: a strap and a round gold face on the back of the wrist.
        p.add(ring(0.043, 0.01, 6, 20, flat=1.3), FRAME, place(v(j) + v((0, -0.155, 0))))
        p.add(lathe([(0.0, 0.0), (0.0, 0.018), (0.008, 0.018), (0.01, 0.0)], 10), WATCH,
              aim(v(j) + v((0.0, -0.155, -0.046)), (0, 0, -1)))
    fist(p, v(j) + v((0, -F.forearm, 0)), s, SKIN)
    return p


# ---- Legs ------------------------------------------------------------------------------------------------------------


def thigh(name):
    p = F.part(name)
    j = F.joints()[name]
    turned([(-0.04, 0.0), (-0.03, 0.055), (0.0, 0.07), (0.08, 0.076), (0.17, 0.084), (0.24, 0.0)], j, 18, CHINOS, p)
    return p


def shin(name):
    p = F.part(name)
    j = F.joints()[name]
    turned([(0.05, 0.0), (0.05, 0.064), (0.12, 0.068), (0.19, 0.07), (0.22, 0.064), (0.245, 0.0)], j, 18, CHINOS, p)
    # The chinos' turn-ups over the shoes.
    turned([(0.055, 0.0), (0.055, 0.072), (0.09, 0.072), (0.09, 0.0)], j, 18, TURN_UP, p)
    return p


def foot(name):
    p = F.part(name)
    shoe(p, F.joints()[name][0], SHOES, SOLE, toe=0.12, height=0.055)
    return p


def build():
    parts = [head(), torso()]
    for side, s in (('l', -1), ('r', 1)):
        parts += [upper_arm(f'upperarm_{side}'), forearm(f'forearm_{side}', s), thigh(f'thigh_{side}'), shin(f'shin_{side}'),
                  foot(f'foot_{side}')]
    return parts


if __name__ == '__main__':
    run('papa', F, build)
