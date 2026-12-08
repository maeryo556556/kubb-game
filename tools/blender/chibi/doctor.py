"""The doctor, a scientist, designed afresh in the chibi style of issue #206 (issue #201), writes assets/models/doctor.glb.

Run it with the `bpy` 4.2 module from PyPI (Python 3.11), or with Blender 4.2:

    python tools/blender/chibi/doctor.py [--previews DIR]          # after `pip install bpy==4.2.0`
    blender --background --python tools/blender/chibi/doctor.py -- [--previews DIR]

Design: a round old professor about 2.8 heads tall, his belly full. What says "hakase": a bald crown with wild white
hair sticking out at the sides and the back, bushy white brows and a big bushy white moustache, goggles with pale blue
lenses pushed up on his forehead; a white lab coat open at the neck over a pale blue shirt and a red bow tie, its tails
down to the knees, a breast pocket of pens and a blue name badge, a corked flask of green potion in the side pocket;
grey trousers and brown shoes. From behind (the match camera), the bald crown in its ring of wild white hair, the
goggles' strap and the coat's tails. The colors are the doctor's own (src/game/characters.ts).

Everything that moves only with the body (coat tails, pockets, pens, flask, the whole head with its goggles) is one
mesh with the torso or head; the detail goes to the head.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import TAU, aim, curve, ellipsoid, jitter, lathe, place, tube, v  # noqa: E402
from figure import (  # noqa: E402
    Figure, Trunk, brows, cheeks, ears, eyes, fist, nose, panel, run, shoe, skull, smile, turned,
)

COAT = '#f4f6f8'
COAT_SHADE = '#c8d0da'
SHIRT = '#a9cbee'
BOW = '#c0392b'
BOW_DARK = '#962c21'
TROUSERS = '#4a4f5a'
SKIN = '#f0c8a8'
NOSE = '#e8b08e'
BLUSH = '#eea0a0'
HAIR = '#f2f2f2'
HAIR_SHADE = '#d8dbe0'
GOGGLES = '#3a3f47'
LENS = '#7fd3e8'
LENS_SHINE = '#e8fbff'
BADGE = '#3f7fd1'
GLASS = '#e8f6f8'
POTION = '#5fd36b'
CORK = '#a8763e'
PENS = ('#3f7fd1', '#c0392b', '#2b2b2b')
SHOES = '#5a3825'
SOLE = '#3a2416'

F = Figure(hips=0.42, knee=0.205, spread=0.1, shoulder=(0.235, 0.81, 0.0), upper_arm=0.19, forearm=0.215,
           head=(0.0, 1.115, 0.0), hx=0.242, hy=0.232, hz=0.222)
HEAD = v(F.head)

# ---- Head ------------------------------------------------------------------------------------------------------------


def fringe_of_hair(p):
    """
    The hair left round the bald crown: a thick band of white hair over the back and sides of the head, from above
    the ears down to the nape, standing off the skull and fuller toward the back.
    """
    rows, cols = 7, 28
    a0, arc = -2.3, 4.6  # round the back from his left temple to his right; 0 at the back
    verts = []
    for inset in (0.0, 0.03):
        for j in range(rows + 1):
            t = j / rows
            for i in range(cols + 1):
                a = a0 + arc * i / cols
                side = abs(math.sin(a))
                lat = 1.25 - 0.12 * (1 - side) + (2.45 - 1.25) * t
                lift = 0.035 * math.sin(math.pi * t) + 0.012 + 0.008 * math.cos(9 * a) * math.sin(math.pi * t) - inset
                q = v((math.sin(lat) * math.sin(a), math.cos(lat), math.sin(lat) * math.cos(a)))
                verts.append(HEAD + v((q.x * (F.hx + lift) * F.cheek(q.y), q.y * (F.hy + lift), q.z * (F.hz + lift))))
    m = cols + 1
    n = (rows + 1) * m
    faces = []
    for j in range(rows):
        for i in range(cols):
            a, b = j * m + i, j * m + i + 1
            faces.append((a, a + m, b + m, b))
            faces.append((n + a, n + b, n + b + m, n + a + m))
    for j in range(rows):
        for i in (0, cols):
            faces.append((j * m + i, n + j * m + i, n + (j + 1) * m + i, (j + 1) * m + i))
    for j in (0, rows):
        for i in range(cols):
            faces.append((j * m + i, j * m + i + 1, n + j * m + i + 1, n + j * m + i))
    p.add((verts, faces), HAIR)


def wild_hair(p):
    """Wild tufts sticking out of the fringe of hair, flaring out and up at the sides like a mad professor's."""
    fringe_of_hair(p)
    tufts = 15
    for k in range(tufts):
        a = -2.2 + 4.4 * k / (tufts - 1)  # 0 at the back
        for row, lat in enumerate((1.45, 1.95)):
            if row == 1 and k % 2:
                continue
            q = v((math.sin(lat) * math.sin(a), math.cos(lat), math.sin(lat) * math.cos(a)))
            root = HEAD + v((q.x * (F.hx + 0.02), q.y * (F.hy + 0.02), q.z * (F.hz + 0.02)))
            out = v((q.x, 0.0, q.z)).normalized()
            side = abs(math.sin(a))
            length = 0.05 + 0.045 * side + 0.025 * jitter(k + 11 * row)
            rise = 0.5 + 0.6 * jitter(k + 40 + row) - 0.45 * row
            tip = root + out * length + v((0, length * rise, 0)) + v((0.03 * (jitter(k + 7) - 0.5), 0, 0.03 * (jitter(k + 3) - 0.5)))
            mid = (root + tip) / 2 + out * 0.01 - v((0, 0.015, 0))
            radius = 0.036 + 0.01 * side
            p.add(tube(curve([root, mid, tip], 6), [radius, radius * 1.05, radius * 0.9, radius * 0.7, radius * 0.45, radius * 0.12], 8),
                  HAIR if (k + row) % 3 else HAIR_SHADE)


def goggles(p):
    """Goggles pushed up on the forehead: a dark strap round the head, two round frames with pale blue lenses."""
    y = 0.12

    def across(h, lift):
        return F.hx * math.sqrt(max(0.0, 1 - (h / F.hy) ** 2)) + lift

    strap = [(y - 0.016, across(y - 0.016, 0.004)), (y - 0.013, across(y - 0.013, 0.01)), (y + 0.013, across(y + 0.013, 0.01)),
             (y + 0.016, across(y + 0.016, 0.004))]
    p.add(lathe(strap, 40, sz=F.hz / F.hx), GOGGLES, place(HEAD, rot=(-0.3, 0, 0)))
    bridge = []
    for s in (-1, 1):
        c = F.on_face(0.072 * s, 0.13, -0.006)
        n = F.normal(c)
        frame = aim(c, n)
        p.add(lathe([(0.0, 0.0), (0.0, 0.05), (0.028, 0.05), (0.034, 0.046), (0.034, 0.0)], 18), GOGGLES, frame, metal=True)
        p.add(ellipsoid(0.04, 0.006, 0.04, 16, 4), LENS, frame @ place((0, 0.033, 0)))
        p.add(ellipsoid(0.01, 0.003, 0.014, 6, 3), LENS_SHINE, frame @ place((-0.014, 0.037, -0.012), rot=(0, 0.6, 0)))
        bridge.append(c + n * 0.022 - v((0.028 * s, 0, 0)))
    p.add(tube([bridge[0], (bridge[0] + bridge[1]) / 2 + v((0, 0.004, -0.008)), bridge[1]], [0.008] * 3, 6), GOGGLES, metal=True)


def moustache(p):
    """A big bushy white moustache drooping either side of the nose, in fluffy rolls."""
    for s in (-1, 1):
        pts = [F.on_face(0.008 * s, -0.07, 0.006), F.on_face(0.05 * s, -0.072, 0.01), F.on_face(0.09 * s, -0.09, 0.006),
               F.on_face(0.11 * s, -0.125, 0.0)]
        path = curve(pts, 9)
        p.add(tube(path, [0.022, 0.028, 0.03, 0.03, 0.028, 0.025, 0.02, 0.014, 0.006], 10, flat=0.75), HAIR)
        for k, (x, y) in enumerate(((0.035, -0.083), (0.07, -0.095))):
            p.add(ellipsoid(0.024, 0.02, 0.016, 8, 6), HAIR_SHADE if k else HAIR, place(F.on_face(x * s, y, 0.014)))


def head():
    p = F.part('head')
    skull(F, p, SKIN)
    ears(F, p, SKIN, size=1.05)
    wild_hair(p)
    goggles(p)
    eyes(F, p, y=-0.01, size=0.92)
    brows(F, p, HAIR, y=0.058, thick=1.6, tilt=-0.012)
    nose(F, p, NOSE, y=-0.04, size=1.25)
    cheeks(F, p, BLUSH, x=0.145, y=-0.06, size=0.85)
    moustache(p)
    smile(F, p, y=-0.135, width=0.03)
    return p


# ---- Torso -----------------------------------------------------------------------------------------------------------

T = Trunk([(0.42, 0.205), (0.5, 0.228), (0.58, 0.238), (0.66, 0.232), (0.74, 0.212), (0.8, 0.178), (0.845, 0.112), (0.87, 0.0)], 0.9)


def coat_band(rows, start, arc, cols, thick):
    """
    A band of cloth round the body through `rows` (height, half width), `arc` of the way round from the angle
    `start` (0 at the back, the character's right at pi/2): its outside, its inside `thick` in, and its edges.
    """
    verts = []
    for inset in (0.0, thick):
        for y, r in rows:
            for i in range(cols + 1):
                a = start + arc * i / cols
                rr = r - inset
                verts.append(T.warp(v((rr * math.sin(a), y, rr * T.depth * math.cos(a)))))
    m = cols + 1
    n = len(rows) * m

    def at(layer, j, i):
        return layer * n + j * m + i

    faces = []
    for j in range(len(rows) - 1):
        for i in range(cols):
            faces.append((at(0, j, i), at(0, j, i + 1), at(0, j + 1, i + 1), at(0, j + 1, i)))
            faces.append((at(1, j, i), at(1, j + 1, i), at(1, j + 1, i + 1), at(1, j, i + 1)))
        for i in (0, cols):
            faces.append((at(0, j, i), at(0, j + 1, i), at(1, j + 1, i), at(1, j, i)))
    for j in (0, len(rows) - 1):
        for i in range(cols):
            faces.append((at(0, j, i), at(1, j, i), at(1, j, i + 1), at(0, j, i + 1)))
    return verts, faces


HEM = 0.24


def tail_width(y):
    return 0.214 + 0.03 * (max(0.0, 0.47 - y) / (0.47 - HEM)) ** 1.2


def torso():
    p = F.part('torso')
    p.add(T.shell([(0.42, 0.0)] + T.profile, 28), COAT)
    # The pale blue shirt in the coat's open V, from the neck down to the top button.
    panel(lambda u, w: T.front((2 * u - 1) * (0.012 + 0.085 * (1 - w)), 0.85 - 0.26 * w, 0.004), 6, 6, 0.006, SHIRT, p)
    # Grey trousers at the hips, under the coat's tails.
    p.add(T.shell([(0.3, 0.0), (0.3, 0.18), (0.36, 0.2), (0.44, 0.212), (0.44, 0.0)], 24), TROUSERS)
    # The coat's tails, open at the front, flaring a little to the knees.
    rows = [(HEM + (0.48 - HEM) * i / 6, tail_width(HEM + (0.48 - HEM) * i / 6)) for i in range(7)]
    p.add(coat_band(rows, -math.pi + 0.3, TAU - 0.6, 30, 0.014), COAT)
    # The lapels, turned back either side of the V, and the coat's front edges down to the hem.
    for s in (-1, 1):
        lapel = [T.front(0.03 * s, 0.85, 0.004), T.front(0.07 * s, 0.76, 0.012), T.front(0.09 * s, 0.7, 0.008),
                 T.front(0.015 * s, 0.6, 0.004)]
        p.add(tube(curve(lapel, 10), [0.012, 0.018, 0.022, 0.024, 0.024, 0.022, 0.02, 0.016, 0.012, 0.008], 6, flat=0.4,
                   up=v((0, 0, 1))), COAT_SHADE)
        edge = [T.front(0.015 * s, 0.6, 0.005), T.front(0.02 * s, 0.5, 0.005), v((tail_width(0.42) * math.sin(math.pi - 0.3) * s, 0.42,
                -tail_width(0.42) * T.depth * math.cos(0.3) - 0.004)), v((tail_width(HEM) * math.sin(math.pi - 0.3) * s, HEM + 0.01,
                -tail_width(HEM) * T.depth * math.cos(0.3) - 0.004))]
        p.add(tube(curve(edge, 10), [0.009] * 10, 6), COAT_SHADE)
    for y in (0.56, 0.49):
        p.add(ellipsoid(0.012, 0.012, 0.006, 8, 4), COAT_SHADE, place(T.front(0.03, y, 0.008)))
    bow_tie(p)
    pockets(p)
    p.add(lathe([(0.8, 0.0), (0.8, 0.064), (0.94, 0.064), (0.94, 0.0)], 12), SKIN)
    p.add(lathe([(0.8, 0.0), (0.8, 0.074), (0.86, 0.076), (0.86, 0.0)], 14), SHIRT)
    # A belt at the back gathering the coat, with two buttons.
    back = [T.front(x, 0.52, 0.006, sign=1) for x in (-0.11, -0.055, 0.0, 0.055, 0.11)]
    p.add(tube(curve(back, 9), [0.014] * 9, 6, flat=0.5, up=v((0, 0, 1))), COAT_SHADE)
    for x in (-0.09, 0.09):
        p.add(ellipsoid(0.011, 0.011, 0.006, 8, 4), COAT_SHADE, place(T.front(x, 0.52, 0.018, sign=1)))
    return p


def bow_tie(p):
    knot = T.front(0, 0.835, 0.03)
    p.add(ellipsoid(0.018, 0.016, 0.014, 8, 6), BOW_DARK, place(knot))
    for s in (-1, 1):
        p.add(ellipsoid(0.04, 0.028, 0.016, 10, 6, squash=2.4), BOW, place(knot + v((0.036 * s, 0, 0.002)), rot=(0, 0, 0.2 * s)))


def pockets(p):
    """A breast pocket of pens on his left, a name badge on his right, and a side pocket with a flask of potion."""
    pocket = T.front(-0.12, 0.69, 0.008)
    p.add(ellipsoid(0.05, 0.04, 0.008, 10, 4, squash=4.0), COAT_SHADE, place(pocket))
    for k, color in enumerate(PENS):
        x = pocket.x - 0.025 + 0.022 * k
        p.add(tube([v((x, pocket.y, pocket.z - 0.006)), v((x + 0.002, pocket.y + 0.08, pocket.z - 0.008))], [0.008, 0.008], 6), color)
        p.add(ellipsoid(0.0035, 0.02, 0.003, 4, 3), '#c9ced6', place(v((x, pocket.y + 0.03, pocket.z - 0.016))))
    badge = T.front(0.12, 0.7, 0.006)
    p.add(ellipsoid(0.042, 0.026, 0.006, 10, 4, squash=4.0), BADGE, place(badge))
    p.add(ellipsoid(0.03, 0.007, 0.004, 8, 3, squash=4.0), COAT, place(badge + v((0, -0.004, -0.005))))
    # The side pocket on his right, on the coat's tail, and the flask in it.
    a = math.pi - 0.75
    r = tail_width(0.37)
    at = v((r * math.sin(a), 0.37, r * T.depth * math.cos(a)))
    facing = v((math.sin(a), 0, T.depth * math.cos(a))).normalized()
    p.add(ellipsoid(0.055, 0.045, 0.008, 10, 4, squash=4.0), COAT_SHADE, aim(at + facing * 0.006, facing) @ place(rot=(math.pi / 2, 0, 0)))
    flask = at + facing * 0.022 + v((0, 0.03, 0))
    p.add(ellipsoid(0.036, 0.034, 0.03, 12, 8), POTION, place(flask))
    p.add(lathe([(0.02, 0.0), (0.02, 0.014), (0.07, 0.012), (0.075, 0.0)], 10), GLASS, place(flask))
    p.add(lathe([(0.062, 0.0), (0.062, 0.016), (0.09, 0.018), (0.095, 0.0)], 8), CORK, place(flask))


# ---- Arms ------------------------------------------------------------------------------------------------------------


def upper_arm(name):
    p = F.part(name)
    j = F.joints()[name]
    turned([(0.05, 0.0), (0.035, 0.064), (0.0, 0.076), (-0.08, 0.066), (-0.16, 0.06), (-0.2, 0.058), (-0.225, 0.0)], j, 14, COAT, p)
    return p


def forearm(name, s):
    p = F.part(name)
    j = F.joints()[name]
    # The coat's sleeve with its cuff turned back, and the shirt's cuff below it.
    turned([(0.045, 0.0), (0.03, 0.056), (0.0, 0.062), (-0.06, 0.06), (-0.11, 0.058), (-0.11, 0.0)], j, 12, COAT, p)
    turned([(-0.1, 0.0), (-0.1, 0.064), (-0.14, 0.066), (-0.145, 0.06), (-0.145, 0.0)], j, 12, COAT_SHADE, p)
    turned([(-0.14, 0.0), (-0.14, 0.046), (-0.165, 0.046), (-0.168, 0.0)], j, 10, SHIRT, p)
    turned([(-0.16, 0.0), (-0.16, 0.036), (-0.19, 0.034), (-0.195, 0.0)], j, 10, SKIN, p)
    fist(p, v(j) + v((0, -F.forearm, 0)), s, SKIN, size=1.0)
    return p


# ---- Legs ------------------------------------------------------------------------------------------------------------


def thigh(name):
    p = F.part(name)
    j = F.joints()[name]
    turned([(-0.04, 0.0), (-0.03, 0.062), (0.0, 0.074), (0.08, 0.08), (0.17, 0.088), (0.235, 0.0)], j, 12, TROUSERS, p)
    return p


def shin(name):
    p = F.part(name)
    j = F.joints()[name]
    # The trouser leg, breaking over the shoe.
    turned([(0.045, 0.0), (0.045, 0.07), (0.06, 0.068), (0.12, 0.066), (0.2, 0.07), (0.235, 0.0)], j, 12, TROUSERS, p)
    return p


def foot(name):
    p = F.part(name)
    x = F.joints()[name][0]
    shoe(p, x, SHOES, SOLE, size=1.02, toe=0.12, height=0.056)
    for k in range(2):
        p.add(ellipsoid(0.026, 0.005, 0.007, 6, 3), SOLE, place((x, 0.1 - 0.01 * k, -0.07 - 0.02 * k), rot=(-0.45, 0, 0)))
    return p


def build():
    parts = [head(), torso()]
    for side, s in (('l', -1), ('r', 1)):
        parts += [upper_arm(f'upperarm_{side}'), forearm(f'forearm_{side}', s), thigh(f'thigh_{side}'), shin(f'shin_{side}'),
                  foot(f'foot_{side}')]
    return parts


if __name__ == '__main__':
    run('doctor', F, build)
