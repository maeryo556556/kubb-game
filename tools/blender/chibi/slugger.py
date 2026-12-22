"""The slugger, designed afresh in the chibi style of issue #206 (issue #201), writes assets/models/slugger.glb.

Run it with the `bpy` 4.2 module from PyPI (Python 3.11), or with Blender 4.2:

    python tools/blender/chibi/slugger.py [--previews DIR]          # after `pip install bpy==4.2.0`
    blender --background --python tools/blender/chibi/slugger.py -- [--previews DIR]

Design: a tall, cheerful ballplayer about 2.9 heads tall, leaning toward a two-way star (issue #371), in a white
home uniform with royal blue (issue #161's colors): a plain royal blue cap with a curved peak over short black
hair, clean-shaven with no eye black, a white button-front jersey piped in blue round the collar, down the front
and round the sleeves, the blue number 17 on the back, long blue undersleeves, a navy belt with a brown glove
hanging from it, white trousers over royal blue socks, and navy spikes. No team's name, logo or lettering
anywhere. From behind (the match camera), the blue cap and the 17 over the white jersey. The colors are the
slugger's own (src/game/characters.ts).

Everything that moves only with the body (piping, buttons, number, belt, glove, the whole head) is one mesh with the
torso or head; the detail goes to the head.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import aim, box, curve, ellipsoid, lathe, place, ring, tube, v  # noqa: E402
from figure import (  # noqa: E402
    Figure, Trunk, brows, cap, cheeks, ears, eyes, fist, nose, run, shoe, skull, smile, turned,
)

JERSEY = '#ffffff'
PANTS = '#eef1f6'
BLUE = '#1f5fb8'
BLUE_DARK = '#184c94'
NAVY = '#15284d'
BUTTON = '#e0e0e0'
SKIN = '#e0a878'
NOSE = '#c98c64'
BLUSH = '#e58f78'
HAIR = '#14100c'
GLOVE = '#8b4a1e'
GLOVE_DARK = '#6e3814'
LACE = '#5a2e12'
SOLE = '#f4f4f4'
BUCKLE = '#c9ced6'

F = Figure(hips=0.45, knee=0.225, spread=0.1, shoulder=(0.24, 0.86, 0.0), upper_arm=0.2, forearm=0.225,
           head=(0.0, 1.17, 0.0), hx=0.238, hy=0.232, hz=0.218)
HEAD = v(F.head)

# ---- Head ------------------------------------------------------------------------------------------------------------

BRIM = 0.07  # the cap's bottom edge at the front, above the head's middle


def hairline(a):
    """Short hair showing below the cap: a little over the ears and round the back."""
    back = max(0.0, -math.cos(a - math.pi))
    side = abs(math.sin(a))
    return 1.2 + 0.25 * side + 0.6 * back


def ball_cap(p):
    """A plain royal blue cap with a button on top and a curved peak: no emblem, no lettering."""
    tilt = 0.2
    rx, ry, rz = F.hx + 0.022, F.hy + 0.02, F.hz + 0.022

    def crown(lat, a):
        q = v((math.sin(lat) * math.sin(a), math.cos(lat), math.sin(lat) * math.cos(a)))
        q = v((q.x, q.y * math.cos(tilt) - q.z * math.sin(tilt), q.y * math.sin(tilt) + q.z * math.cos(tilt)))
        return HEAD + v((q.x * rx, q.y * ry + 0.008, q.z * rz))

    rows, sides = 9, 36
    edge = 1.32  # how far down from the crown the cap comes
    verts = [crown(0, 0)]
    for i in range(1, rows + 1):
        for k in range(sides):
            verts.append(crown(edge * i / rows, 6.283185307 * k / sides))
    faces = [(0, 1 + k, 1 + (k + 1) % sides) for k in range(sides)]
    for i in range(rows - 1):
        for k in range(sides):
            a, b = 1 + i * sides + k, 1 + i * sides + (k + 1) % sides
            faces.append((a, a + sides, b + sides, b))
    # A thin rim turned in under the edge, so the cap has some thickness.
    base = len(verts)
    for k in range(sides):
        verts.append(verts[1 + (rows - 1) * sides + k] * 0.94 + HEAD * 0.06)
    for k in range(sides):
        a, b = 1 + (rows - 1) * sides + k, 1 + (rows - 1) * sides + (k + 1) % sides
        faces.append((a, base + k, base + (k + 1) % sides, b))

    p.add((verts, faces), BLUE)
    p.add(ellipsoid(0.022, 0.014, 0.022, 10, 6), BLUE, place(crown(0, 0) + v((0, 0.006, 0))))
    # The peak: curved down at its sides, sticking out over the brow.
    front = crown(edge, math.pi)
    peak = []
    cols, depth = 14, 4
    for j in range(depth + 1):
        t = j / depth
        for i in range(cols + 1):
            u = (i / cols) * 2 - 1
            x = u * (0.19 - 0.04 * t * t)
            z = front.z - 0.005 - 0.19 * t * math.sqrt(max(0.0, 1 - 0.6 * u * u))
            y = front.y + 0.012 - 0.035 * u * u - 0.04 * t
            peak.append(v((x, y, z)))
    faces = []
    for j in range(depth):
        for i in range(cols):
            a = j * (cols + 1) + i
            faces.append((a, a + 1, a + cols + 2, a + cols + 1))
    n = len(peak)
    peak += [q - v((0, 0.014, 0)) for q in peak]
    for j in range(depth):
        for i in range(cols):
            a = n + j * (cols + 1) + i
            faces.append((a, a + cols + 1, a + cols + 2, a + 1))
    for j in range(depth):
        for i in (0, cols):
            a = j * (cols + 1) + i
            faces.append((a, a + n, a + n + cols + 1, a + cols + 1))
    for i in range(cols):
        a = depth * (cols + 1) + i
        faces.append((a, a + 1, a + n + 1, a + n))
    p.add((peak, faces), BLUE)


def head():
    p = F.part('head')
    skull(F, p, SKIN)
    ears(F, p, SKIN)
    cap(F, p, HAIR, hairline, tilt=0.1, grow=0.012, thick=0.03, sides=32, rows=10)
    ball_cap(p)
    eyes(F, p)
    brows(F, p, HAIR, y=0.055, thick=1.25, tilt=-0.004)
    nose(F, p, NOSE, y=-0.04, size=0.95)
    cheeks(F, p, BLUSH, x=0.15, y=-0.09, size=0.75)
    smile(F, p, y=-0.112, width=0.05)
    return p


# ---- Torso -----------------------------------------------------------------------------------------------------------

T = Trunk([(0.43, 0.212), (0.5, 0.228), (0.58, 0.236), (0.66, 0.232), (0.74, 0.212), (0.8, 0.17), (0.85, 0.105), (0.875, 0.0)], 0.84)


def torso():
    p = F.part('torso')
    p.add(T.shell([(0.43, 0.0)] + T.profile, 28), JERSEY)
    hips = [(0.3, 0.0), (0.3, 0.17), (0.34, 0.2), (0.42, 0.214), (0.47, 0.216), (0.47, 0.0)]
    p.add(T.shell(hips, 28, grow=1.02), PANTS)
    # The navy belt with a silver buckle.
    p.add(T.shell([(0.44, 0.0), (0.44, 0.218), (0.478, 0.218), (0.478, 0.0)], 28, grow=1.03), NAVY, smooth=False)
    p.add(box(0.046, 0.032, 0.012), BUCKLE, place(T.front(0, 0.459, 0.012)), metal=True, smooth=False)
    # The neck, and blue piping round the collar's V and down the button front.
    p.add(lathe([(0.8, 0.0), (0.8, 0.068), (0.95, 0.068), (0.95, 0.0)], 12), SKIN)
    p.add(lathe([(0.8, 0.0), (0.8, 0.07), (0.86, 0.072), (0.86, 0.0)], 14), BLUE)  # the undershirt's crew neck
    for s in (-1, 1):
        line = [T.front(0.085 * s, 0.845, 0.002), T.front(0.05 * s, 0.81, 0.004), T.front(0.022 * s, 0.77, 0.005),
                T.front(0.022 * s, 0.6, 0.005), T.front(0.022 * s, 0.48, 0.004)]
        p.add(tube(curve(line, 12), [0.0075] * 12, 6), BLUE)
    for y in (0.74, 0.67, 0.6, 0.53):
        p.add(ellipsoid(0.011, 0.011, 0.006, 8, 4), BUTTON, place(T.front(0, y, 0.006)))
    number(p)
    glove(p)
    return p


def number(p):
    """A big royal blue 17 on the back: a plain 1, then a 7 with its top bar and slanting leg."""
    # The 1, on the viewer's left from behind (the model's right, +X).
    one = [T.front(0.085, 0.72, 0.004, sign=1), T.front(0.085, 0.63, 0.008, sign=1),
           T.front(0.085, 0.54, 0.004, sign=1)]
    p.add(tube(curve(one, 6), [0.015] * 6, 6, flat=0.4, up=v((0, 0, 1))), BLUE)
    flag = [T.front(0.085, 0.72, 0.004, sign=1), T.front(0.115, 0.675, 0.006, sign=1)]
    p.add(tube(curve(flag, 3), [0.013] * 3, 6, flat=0.4, up=v((0, 0, 1))), BLUE)
    # The 7 beside it.
    top, foot = T.front(-0.045, 0.72, 0.004, sign=1), T.front(-0.075, 0.54, 0.004, sign=1)
    p.add(ellipsoid(0.052, 0.016, 0.006, 12, 4, squash=4.0), BLUE, place(top + v((0, 0, 0.002))))
    corner = T.front(-0.005, 0.72, 0.004, sign=1)
    leg = [corner + v((0, -0.012, 0.002)), (corner + foot) / 2 + v((0, 0, 0.008)), foot + v((0, 0, 0.002))]
    p.add(tube(curve(leg, 6), [0.016] * 6, 6, flat=0.4, up=v((0, 0, 1))), BLUE)
    # A thin royal blue piping round the back of the collar.
    neck = [T.front(x, 0.85 - 0.01 * (x / 0.09) ** 2, 0.002, sign=1) for x in (-0.09, -0.045, 0.0, 0.045, 0.09)]
    p.add(tube(curve(neck, 9), [0.0075] * 9, 6), BLUE)


def glove(p):
    """A brown fielder's glove hanging from the belt at the back of his left hip, its laced fingers pointing down."""
    at = T.front(-0.17, 0.4, 0.03, sign=1)
    turn = place(at, rot=(0.15, -0.55, 0.12))
    p.add(ellipsoid(0.075, 0.08, 0.03, 16, 10), GLOVE, turn)
    for k, x in enumerate((-0.045, -0.015, 0.015, 0.045)):
        p.add(ellipsoid(0.017, 0.045, 0.02, 8, 6), GLOVE, turn @ place((x, -0.08 + 0.006 * abs(k - 1.5), 0)))
    p.add(ellipsoid(0.03, 0.05, 0.024, 8, 6), GLOVE_DARK, turn @ place((0.075, -0.01, 0.0), rot=(0, 0, 0.5)))
    p.add(ring(0.06, 0.004, 4, 14), LACE, turn @ place((0, 0.0, 0.0), rot=(math.pi / 2, 0, 0)))
    p.add(tube([turn @ v((-0.01, 0.06, 0)), at + v((0.0, 0.07, -0.02))], [0.006, 0.006], 5), LACE)


# ---- Arms ------------------------------------------------------------------------------------------------------------


def upper_arm(name):
    p = F.part(name)
    j = F.joints()[name]
    # A white short sleeve piped in blue at its hem, the blue undershirt below.
    turned([(0.05, 0.0), (0.035, 0.064), (0.0, 0.08), (-0.06, 0.076), (-0.11, 0.072), (-0.11, 0.0)], j, 14, JERSEY, p)
    p.add(ring(0.07, 0.008, 4, 14), BLUE, place(v(j) + v((0, -0.108, 0))))
    turned([(-0.1, 0.0), (-0.1, 0.058), (-0.17, 0.056), (-0.2, 0.058), (-0.235, 0.0)], j, 12, BLUE, p)
    return p


def forearm(name, s):
    p = F.part(name)
    j = F.joints()[name]
    turned([(0.045, 0.0), (0.03, 0.052), (0.0, 0.06), (-0.05, 0.062), (-0.12, 0.052), (-0.16, 0.044), (-0.17, 0.0)], j, 12, BLUE, p)
    turned([(-0.15, 0.0), (-0.15, 0.04), (-0.19, 0.038), (-0.195, 0.0)], j, 10, SKIN, p)
    fist(p, v(j) + v((0, -F.forearm, 0)), s, SKIN, size=1.05)
    return p


# ---- Legs ------------------------------------------------------------------------------------------------------------


def thigh(name):
    p = F.part(name)
    j = F.joints()[name]
    turned([(-0.04, 0.0), (-0.03, 0.062), (0.0, 0.076), (0.08, 0.082), (0.17, 0.09), (0.24, 0.0)], j, 12, PANTS, p)
    return p


def shin(name):
    p = F.part(name)
    j = F.joints()[name]
    # The trousers end in a cuff just below the knee, over royal blue socks.
    turned([(0.12, 0.0), (0.12, 0.07), (0.15, 0.074), (0.21, 0.074), (0.24, 0.0)], j, 12, PANTS, p)
    turned([(0.04, 0.0), (0.04, 0.056), (0.1, 0.06), (0.135, 0.062), (0.135, 0.0)], j, 10, BLUE, p)
    p.add(ring(0.07, 0.008, 4, 12), BLUE_DARK, place(v(j) + v((0, 0.122, 0))))
    return p


def foot(name):
    p = F.part(name)
    x = F.joints()[name][0]
    shoe(p, x, NAVY, SOLE, size=1.05, toe=0.12, height=0.055)
    # Plain spikes, no maker's marks: white laces across the instep.
    for k in range(3):
        p.add(box(0.05, 0.006, 0.01), SOLE, place((x, 0.088 - 0.008 * k, -0.06 - 0.02 * k), rot=(-0.45, 0, 0)), smooth=False)
    return p


def build():
    parts = [head(), torso()]
    for side, s in (('l', -1), ('r', 1)):
        parts += [upper_arm(f'upperarm_{side}'), forearm(f'forearm_{side}', s), thigh(f'thigh_{side}'), shin(f'shin_{side}'),
                  foot(f'foot_{side}')]
    return parts


if __name__ == '__main__':
    run('slugger', F, build)
