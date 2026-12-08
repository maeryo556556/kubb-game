"""The angel, designed afresh in the chibi style of issue #206 (issue #201), writes assets/models/angel.glb.

Run it with the `bpy` 4.2 module from PyPI (Python 3.11), or with Blender 4.2:

    python tools/blender/chibi/angel.py [--previews DIR]          # after `pip install bpy==4.2.0`
    blender --background --python tools/blender/chibi/angel.py -- [--previews DIR]

Design: a slim, gentle angel about 2.8 heads tall (more with the halo). What says "tenshi": a golden halo floating over
curly golden hair with a curl falling over the brow; small white feathered wings on the back, kept high and about as wide as
the shoulders so the match camera sees past them; a long white robe with a gold V at the neck and a gold hem; a gold cord
knotted at the waist with two tassels and a little trumpet hung from it on the left hip; wide sleeves edged in gold, a
gold bangle; bare feet in sandals laced up the ankle. From behind (the match camera), the halo over the golden curls
and the wings. The colors are the angel's own (src/game/characters.ts).

Everything that moves only with the body (wings, cord, trumpet, the whole head with its halo) is one mesh with the
torso or head; the detail goes to the head.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import TAU, aim, curve, ellipsoid, jitter, lathe, place, ring, tube, v  # noqa: E402
from figure import (  # noqa: E402
    Figure, Trunk, brows, cap, cheeks, ears, eyes, fist, nose, run, skull, smile, turned,
)

ROBE = '#fbfaf5'
ROBE_SHADE = '#e9e6dc'
GOLD = '#e2b340'
HALO = '#ffe27a'
SKIN = '#f8dcc4'
NOSE = '#f2c6a8'
BLUSH = '#f6a8a8'
HAIR = '#f0c75e'
HAIR_DARK = '#d9a93e'
LASH = '#3a2a18'
FEATHER = '#ffffff'
FEATHER_SHADE = '#e3e8f2'
SANDAL = '#b5833d'
SANDAL_DARK = '#8f6428'

F = Figure(hips=0.41, knee=0.205, spread=0.085, shoulder=(0.2, 0.79, 0.0), upper_arm=0.18, forearm=0.205,
           head=(0.0, 1.095, 0.0), hx=0.238, hy=0.23, hz=0.218, cheeks=0.07)
HEAD = v(F.head)

# ---- Head ------------------------------------------------------------------------------------------------------------


def hairline(a):
    """
    The hair's edge, as the angle from the crown, `a` round from the back: a short fringe high on the brow, past the
    ears and down to the nape, short all round.
    """
    off = abs(a - math.pi)  # 0 at the front
    face = min(1.0, max(0.0, (off - 0.5) / 0.7))
    fringe = 1.12 + 0.04 * math.cos(7 * off)
    return fringe + (2.08 - fringe) * face * face * (3 - 2 * face)


def hair(p):
    """Short golden curls: a mass of hair over the skull, studded with round curls along its edge and over the crown."""
    cap(F, p, HAIR, hairline, tilt=0.15, grow=0.02, thick=0.03, sides=40, rows=12)
    # Curls round the hairline, from the brow round the back, each a little ball of hair.
    tilt = 0.15
    for k in range(22):
        a = TAU * k / 22
        off = abs(((a - math.pi + math.pi) % TAU) - math.pi)
        if off < 0.35:  # leave the middle of the brow for the forelock
            continue
        lat = hairline(a) * 0.96
        q = v((math.sin(lat) * math.sin(a), math.cos(lat), math.sin(lat) * math.cos(a)))
        q = v((q.x, q.y * math.cos(tilt) - q.z * math.sin(tilt), q.y * math.sin(tilt) + q.z * math.cos(tilt)))
        at = HEAD + v((q.x * (F.hx + 0.03), q.y * (F.hy + 0.03), q.z * (F.hz + 0.03)))
        size = 0.034 + 0.008 * jitter(k)
        p.add(ellipsoid(size, size * 0.9, size, 10, 6), HAIR if k % 3 else HAIR_DARK, place(at, rot=(jitter(k + 9) * 2, jitter(k + 30) * 2, 0)))
    # Curls all over the crown and the back, in rings, so the whole head reads curly, not smooth.
    for lat, count in ((0.0, 1), (0.42, 6), (0.86, 11), (1.3, 13), (1.74, 12)):
        for k in range(count):
            a = TAU * (k + 0.5 * (count % 2)) / count
            if lat > hairline(a) - 0.25:
                continue
            q = v((math.sin(lat) * math.sin(a), math.cos(lat), math.sin(lat) * math.cos(a)))
            q = v((q.x, q.y * math.cos(tilt) - q.z * math.sin(tilt), q.y * math.sin(tilt) + q.z * math.cos(tilt)))
            at = HEAD + v((q.x * (F.hx + 0.03), q.y * (F.hy + 0.03), q.z * (F.hz + 0.03)))
            size = 0.05 + 0.008 * jitter(k + 13 * count)
            p.add(ellipsoid(size, size * 0.8, size, 10, 6), HAIR, place(at, rot=(jitter(k + 70), jitter(k + 90), 0)))
    # The forelock: a curl falling from the parting over the brow and turning back on itself.
    lock = curve([HEAD + v((0.02, F.hy * 0.9, -F.hz * 0.45)), F.on_face(0.03, 0.15, -0.03), F.on_face(0.06, 0.1, -0.022),
                  F.on_face(0.085, 0.125, -0.02), F.on_face(0.065, 0.145, -0.018)], 12)
    p.add(tube(lock, [0.03, 0.03, 0.028, 0.025, 0.022, 0.019, 0.016, 0.013, 0.011, 0.009, 0.007, 0.005], 8), HAIR)


def halo(p):
    """A gold ring floating over the head, tipped a little toward the back so it reads from the front and behind."""
    at = HEAD + v((0, F.hy + 0.1, 0.03))
    p.add(ring(0.15, 0.022, 10, 36, flat=0.8), HALO, place(at, rot=(-0.22, 0, 0)), metal=True)


def lashes(p):
    """Two lashes flicked up at the outer corner of each eye."""
    for s in (-1, 1):
        for dx, dy, ox, oy in ((0.03, 0.03, 0.054, 0.05), (0.036, 0.01, 0.066, 0.022)):
            root = F.on_face((0.085 + dx) * s, -0.012 + dy, -0.008)
            tip = F.on_face((0.085 + ox) * s, -0.012 + oy, -0.004)
            p.add(tube([root, (root + tip) / 2, tip], [0.008, 0.006, 0.003], 5), LASH)


def head():
    p = F.part('head')
    skull(F, p, SKIN)
    ears(F, p, SKIN, size=0.9)
    hair(p)
    halo(p)
    eyes(F, p, size=1.05)
    lashes(p)
    brows(F, p, HAIR_DARK, y=0.06, thick=0.85, tilt=-0.006)
    nose(F, p, NOSE, y=-0.045, size=0.7)
    cheeks(F, p, BLUSH, x=0.135, y=-0.06, size=0.95)
    smile(F, p, y=-0.1, width=0.036)
    return p


# ---- Torso -----------------------------------------------------------------------------------------------------------

T = Trunk([(0.42, 0.17), (0.5, 0.164), (0.58, 0.17), (0.66, 0.182), (0.73, 0.178), (0.79, 0.15), (0.835, 0.096), (0.855, 0.0)], 0.86)
HEM = 0.19
WAIST = 0.52


def skirt_width(y):
    """The robe's half width at `y`, falling from the waist and flaring a little to the hem."""
    t = (WAIST - y) / (WAIST - HEM)
    return 0.17 + 0.07 * t ** 1.4


def folds(q):
    """Soft folds falling down the robe below the waist."""
    a = math.atan2(q.x, q.z)
    t = max(0.0, min(1.0, (WAIST - q.y) / (WAIST - HEM)))
    k = 1 + 0.03 * t * math.cos(10 * a)
    return v((q.x * k, q.y, q.z * k))


def torso():
    p = F.part('torso')
    p.add(T.shell([(0.42, 0.0)] + T.profile, 24), ROBE)
    rows = [(HEM + 0.02, 0.0)] + [(HEM + (WAIST - HEM) * i / 9, skirt_width(HEM + (WAIST - HEM) * i / 9)) for i in range(10)]
    p.add(lathe(rows, 40, sz=T.depth * 1.02, warp=folds), ROBE)
    hem = [(HEM - 0.008, skirt_width(HEM)), (HEM, skirt_width(HEM) * 1.035), (HEM + 0.026, skirt_width(HEM + 0.026) * 1.035),
           (HEM + 0.034, skirt_width(HEM + 0.034) * 0.995)]
    p.add(lathe(hem, 40, sz=T.depth * 1.02, warp=folds), GOLD)
    # The neck, and a gold V at the neckline.
    p.add(lathe([(0.78, 0.0), (0.78, 0.054), (0.93, 0.054), (0.93, 0.0)], 12), SKIN)
    p.add(ring(0.066, 0.014, 6, 18, flat=1.1), ROBE, place((0, 0.83, 0.0), scale=(1, 1, 0.92)))
    for s in (-1, 1):
        line = [T.front(0.075 * s, 0.835, 0.002), T.front(0.04 * s, 0.76, 0.004), T.front(0.0, 0.7, 0.005)]
        p.add(tube(curve(line, 9), [0.011] * 9, 6, flat=0.6), GOLD)
    cord(p)
    trumpet(p)
    wings(p)
    return p


def cord(p):
    """A gold cord round the waist, knotted at the front on her right, two tasselled ends hanging from the knot."""
    y = WAIST + 0.005
    loop = [v((skirt_width(WAIST) * 1.06 * math.sin(TAU * k / 32), y + 0.004 * math.cos(TAU * k / 16),
               skirt_width(WAIST) * T.depth * 1.08 * math.cos(TAU * k / 32))) for k in range(33)]
    p.add(tube(loop, [0.012] * 33, 6, caps=False), GOLD)
    knot = T.front(0.06, y, 0.012)
    p.add(ellipsoid(0.024, 0.02, 0.018, 10, 6), GOLD, place(knot))
    for dx, lean in ((-0.012, -0.12), (0.016, 0.18)):
        end = knot + v((dx + lean * 0.4, -0.13, -0.012))
        p.add(tube(curve([knot, knot + v((dx, -0.06, -0.01)), end], 6), [0.007] * 6, 5), GOLD)
        p.add(lathe([(-0.045, 0.0), (-0.042, 0.016), (-0.01, 0.009), (0.0, 0.0)], 8), GOLD, place(end))


def trumpet(p):
    """A little gold trumpet hung from the cord at her left hip, its bell down."""
    top = T.front(-0.15, WAIST - 0.02, 0.005) + v((-0.025, 0, 0.02))
    along = v((0.12, -1, -0.05)).normalized()
    frame = aim(top, -along)
    # The mouthpiece, the pipe with its loop, the valves and the bell.
    p.add(lathe([(0.0, 0.0), (0.0, 0.012), (0.014, 0.008), (0.018, 0.0)], 8), GOLD, frame, metal=True)
    p.add(tube([top + along * t for t in (0.0, 0.06, 0.12)], [0.007] * 3, 6), GOLD, metal=True)
    p.add(ring(0.022, 0.0055, 5, 12), GOLD, aim(top + along * 0.08 + v((0.0, 0, -0.018)), v((1, 0, 0))), metal=True)
    p.add(lathe([(-0.2, 0.0), (-0.2, 0.038), (-0.19, 0.032), (-0.16, 0.014), (-0.12, 0.008), (-0.12, 0.0)], 12), GOLD, frame, metal=True)


def wings(p):
    """
    Two small wings from between the shoulder blades, rising up and out and swept back: a rounded leading edge, a row
    of long flight feathers fanning down from it, longest at the tip, and a row of short coverts over their roots.
    They stay about as wide as the shoulders and below the halo, so that the camera over the right shoulder sees the
    throwing arm past them.
    """
    back = T.front(0, 0.69, 0.0, sign=1)
    for s in (-1, 1):
        root = back + v((0.035 * s, 0, 0.01))
        edge = [root, root + v((0.06 * s, 0.1, 0.05)), root + v((0.13 * s, 0.17, 0.1)), root + v((0.19 * s, 0.18, 0.14)),
                root + v((0.23 * s, 0.13, 0.16))]
        path = curve(edge, 12)
        out = (edge[-1] - edge[0]).normalized()
        normal = out.cross(v((0, -1, 0))).normalized()
        p.add(tube(path, [0.026, 0.032, 0.035, 0.035, 0.034, 0.032, 0.03, 0.027, 0.024, 0.02, 0.016, 0.01], 8, flat=0.7, up=normal), FEATHER)
        for row, (count, reach, width, color) in enumerate(((8, 1.0, 0.03, FEATHER), (6, 0.5, 0.034, FEATHER_SHADE))):
            for i in range(count):
                t = i / (count - 1)
                at = path[min(len(path) - 1, round(1 + t * (len(path) - 2)))] + normal * (0.006 * row * s)
                length = (0.08 + 0.13 * t) * reach + 0.02
                # Hanging down, fanning out toward the tip and swept back with the wing.
                d = (v((0, -1, 0)) * (1 - 0.55 * t) + out * (0.15 + 0.6 * t)).normalized()
                mid = at + d * (length * 0.5) + normal * (0.01 * s)
                q = curve([at, mid, at + d * length], 6)
                p.add(tube(q, [r * width for r in (0.5, 0.9, 1.0, 0.9, 0.6, 0.2)], 6, flat=0.28, up=normal), color)


# ---- Arms ------------------------------------------------------------------------------------------------------------


def upper_arm(name):
    p = F.part(name)
    j = F.joints()[name]
    turned([(0.05, 0.0), (0.035, 0.056), (0.0, 0.066), (-0.08, 0.056), (-0.17, 0.05), (-0.205, 0.046), (-0.225, 0.0)], j, 14, ROBE, p)
    return p


def forearm(name, s):
    p = F.part(name)
    j = F.joints()[name]
    # The sleeve falling wide from the elbow to a gold-edged cuff, the wrist and a gold bangle under it.
    turned([(0.045, 0.0), (0.03, 0.044), (0.0, 0.05), (-0.06, 0.058), (-0.11, 0.074), (-0.132, 0.088), (-0.136, 0.08), (-0.1, 0.06),
            (-0.1, 0.0)], j, 16, ROBE, p)
    p.add(ring(0.086, 0.009, 5, 16), GOLD, place(v(j) + v((0, -0.134, 0))))
    turned([(-0.1, 0.0), (-0.1, 0.033), (-0.175, 0.031), (-0.185, 0.0)], j, 10, SKIN, p)
    p.add(ring(0.034, 0.007, 4, 12), GOLD, place(v(j) + v((0, -0.162, 0))))
    fist(p, v(j) + v((0, -F.forearm, 0)), s, SKIN, size=0.9)
    return p


# ---- Legs ------------------------------------------------------------------------------------------------------------


def thigh(name):
    p = F.part(name)
    j = F.joints()[name]
    turned([(-0.04, 0.0), (-0.03, 0.046), (0.0, 0.054), (0.08, 0.058), (0.17, 0.066), (0.23, 0.0)], j, 10, SKIN, p)
    return p


def shin(name):
    p = F.part(name)
    j = F.joints()[name]
    turned([(0.05, 0.0), (0.05, 0.036), (0.1, 0.044), (0.16, 0.05), (0.215, 0.0)], j, 10, SKIN, p)
    # Sandal laces criss-crossing up the ankle: rings tilted one way, then the other.
    for k, y in enumerate((0.07, 0.1, 0.13)):
        p.add(ring(0.04 + 0.002 * k, 0.006, 4, 12), SANDAL, place(v(j) + v((0, y, 0)), rot=(0.25 if k % 2 else -0.25, 0, 0)))
    return p


def foot(name):
    p = F.part(name)
    x = F.joints()[name][0]
    # A bare foot on a sandal: the foot, its toes, the sole and straps over the toes and the instep.
    p.add(ellipsoid(0.052, 0.04, 0.095, 12, 8), SKIN, place((x, 0.044, -0.035)))
    for k in range(4):
        tx = x + (-0.026 + 0.017 * k) * (1 if x > 0 else -1)
        p.add(ellipsoid(0.011 - 0.001 * k, 0.012, 0.013, 6, 4), SKIN, place((tx, 0.03, -0.122 + 0.004 * k)))
    p.add(ellipsoid(0.064, 0.014, 0.12, 12, 4, squash=3.0), SANDAL_DARK, place((x, 0.012, -0.035)), smooth=False)
    for z, tip in ((-0.085, -0.4), (-0.02, -0.15)):
        p.add(ellipsoid(0.058, 0.009, 0.014, 10, 4, squash=3.0), SANDAL, place((x, 0.064 + 0.012 * (z > -0.05), z), rot=(tip, 0, 0)))
    turned([(0.04, 0.0), (0.04, 0.037), (0.07, 0.037), (0.07, 0.0)], (x, 0, 0), 10, SKIN, p)
    return p


def build():
    parts = [head(), torso()]
    for side, s in (('l', -1), ('r', 1)):
        parts += [upper_arm(f'upperarm_{side}'), forearm(f'forearm_{side}', s), thigh(f'thigh_{side}'), shin(f'shin_{side}'),
                  foot(f'foot_{side}')]
    return parts


if __name__ == '__main__':
    run('angel', F, build)
