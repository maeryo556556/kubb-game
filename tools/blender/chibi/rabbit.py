"""The rabbit, designed afresh in the chibi style of issue #206 (issue #201), writes assets/models/rabbit.glb.

Run it with the `bpy` 4.2 module from PyPI (Python 3.11), or with Blender 4.2:

    python tools/blender/chibi/rabbit.py [--previews DIR]          # after `pip install bpy==4.2.0`
    blender --background --python tools/blender/chibi/rabbit.py -- [--previews DIR]

Design: a soft, round white bunny about 2.8 heads tall (more with its ears). What says "usagi": two long ears with
pink insides, the left one flopping over halfway up; a puffed white muzzle with a pink nose, buck teeth and
whiskers; a pale pink belly, a pink bow tie, a round fluffy tail, big hind feet, and a carrot in its free (left)
hand. From behind (the match camera), the tall ears over the round white body and the tail. The colors are the
rabbit's own (src/game/characters.ts).

Everything that moves only with the body (belly, bow tie, tail, the whole head with its ears) is one mesh with the
torso or head; the detail goes to the head. The carrot moves with the left forearm, so it is part of it.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import aim, curve, ellipsoid, lathe, place, tube, v  # noqa: E402
from figure import Figure, Trunk, eyes, fist, run, skull, turned  # noqa: E402

FUR = '#f7f2ec'
LEGS = '#e9dfd4'
TOES = '#dccfc1'
WHITE = '#ffffff'
PINK = '#f4a6b8'
PINK_DARK = '#e0849a'
BELLY = '#fbd3de'
NOSE = '#f28aa5'
MOUTH = '#c97a8a'
TOOTH = '#ffffff'
WHISKER = '#8a7a72'
BLUSH = '#f7b3c2'
CARROT = '#f07a1a'
CARROT_LINE = '#d8650f'
LEAF = '#4caf50'

F = Figure(hips=0.41, knee=0.2, spread=0.1, shoulder=(0.225, 0.78, 0.0), upper_arm=0.18, forearm=0.205,
           head=(0.0, 1.08, 0.0), hx=0.255, hy=0.235, hz=0.232, cheeks=0.09)
HEAD = v(F.head)


# ---- Head ------------------------------------------------------------------------------------------------------------


def ear(p, s, flop):
    """
    A long ear on the side `s`, rising from the top of the head and splaying out a little, pink inside; with `flop`,
    bent over halfway up so that its tip hangs forward and out.
    """
    root = HEAD + v((0.095 * s, F.hy * 0.86, 0.02))
    if flop:
        spine = [root, root + v((0.02 * s, 0.13, 0.0)), root + v((0.07 * s, 0.22, -0.01)), root + v((0.16 * s, 0.2, -0.04)),
                 root + v((0.22 * s, 0.12, -0.06))]
    else:
        spine = [root, root + v((0.02 * s, 0.13, 0.01)), root + v((0.04 * s, 0.26, 0.02)), root + v((0.055 * s, 0.37, 0.02)),
                 root + v((0.06 * s, 0.42, 0.02))]
    path = curve(spine, 16)
    width = [0.045, 0.055, 0.062, 0.066, 0.068, 0.068, 0.067, 0.065, 0.062, 0.058, 0.053, 0.046, 0.038, 0.028, 0.017, 0.005]
    # Flat across the face: the ear's broad side looks forward.
    p.add(tube(path, width, 14, flat=0.42, up=v((0, 0, -1))), FUR)
    inner = [q + v((0, 0, -0.022)) for q in path[1:-1]]
    p.add(tube(inner, [w * 0.66 for w in width[1:-1]], 12, flat=0.2, up=v((0, 0, -1))), PINK)


def muzzle(p):
    """The puffed white muzzle, a pink nose over it, buck teeth and a little mouth, and whiskers either side."""
    for s in (-1, 1):
        c = F.on_face(0.045 * s, -0.095, -0.03)
        p.add(ellipsoid(0.06, 0.045, 0.045, 14, 10), WHITE, place(c))
    p.add(ellipsoid(0.03, 0.022, 0.022, 12, 8), NOSE, place(F.on_face(0, -0.058, 0.004)))
    # The mouth: a little Y under the nose.
    p.add(tube([F.on_face(0, -0.075, 0.016), F.on_face(0, -0.1, 0.02)], [0.004, 0.004], 5), MOUTH)
    for s in (-1, 1):
        p.add(tube(curve([F.on_face(0, -0.1, 0.02), F.on_face(0.018 * s, -0.112, 0.018), F.on_face(0.034 * s, -0.106, 0.014)], 5),
                   [0.004] * 5, 5), MOUTH)
    # Two buck teeth under the mouth.
    for s in (-1, 1):
        p.add(ellipsoid(0.013, 0.018, 0.007, 8, 4, squash=3.5), TOOTH, place(F.on_face(0.0135 * s, -0.128, 0.006)))
    # Whiskers: three from each side of the muzzle, fanning out.
    for s in (-1, 1):
        for dy, tip in ((0.012, 0.03), (0.0, 0.0), (-0.012, -0.03)):
            root = F.on_face(0.08 * s, -0.09 + dy, -0.01)
            end = root + v((0.12 * s, tip, -0.02))
            p.add(tube([root, (root + end) / 2 + v((0, 0.006, 0)), end], [0.0035, 0.003, 0.0018], 4, caps=False), WHISKER)


def head():
    p = F.part('head')
    skull(F, p, FUR)
    # A tuft of fur on the crown, between the ears.
    for x, z, r in ((0.0, -0.06, 0.04), (0.03, -0.03, 0.032), (-0.03, -0.035, 0.03)):
        p.add(ellipsoid(r, r * 0.8, r, 10, 6), FUR, place(HEAD + v((x, F.hy * 0.93, z))))
    ear(p, 1, flop=False)
    ear(p, -1, flop=True)
    eyes(F, p, x=0.095, y=0.0, size=1.12)
    for s in (-1, 1):
        c = F.on_face(0.15 * s, -0.055, -0.006)
        p.add(ellipsoid(0.032, 0.02, 0.008, 12, 6), BLUSH, aim(c, F.normal(c)) @ place(rot=(math.pi / 2, 0, 0)))
    muzzle(p)
    return p


# ---- Torso -----------------------------------------------------------------------------------------------------------

T = Trunk([(0.4, 0.21), (0.46, 0.232), (0.54, 0.24), (0.62, 0.232), (0.7, 0.21), (0.76, 0.172), (0.81, 0.11), (0.84, 0.0)], 0.9)


def torso():
    p = F.part('torso')
    p.add(T.shell([(0.4, 0.0)] + T.profile, 24), FUR)
    # The round bottom, down between the legs.
    p.add(T.shell([(0.28, 0.0), (0.28, 0.14), (0.31, 0.185), (0.36, 0.205), (0.41, 0.212), (0.41, 0.0)], 24), FUR)
    # The pale belly patch on the front.
    def patch(u, w):
        a = math.pi * 2 * u
        r = 0.13 * math.sqrt(w) if w > 0 else 0.0
        x, y = r * math.sin(a), 0.53 + r * 1.25 * math.cos(a)
        return T.front(x, y, 0.004)

    verts, faces = [], []
    rows, cols = 6, 20
    verts.append(T.front(0, 0.53, 0.006))
    for i in range(1, rows + 1):
        for k in range(cols):
            verts.append(patch(k / cols, i / rows) + v((0, 0, -0.002 * (1 - i / rows))))
    for k in range(cols):
        faces.append((0, 1 + (k + 1) % cols, 1 + k))
    for i in range(rows - 1):
        for k in range(cols):
            a, b = 1 + i * cols + k, 1 + i * cols + (k + 1) % cols
            faces.append((a, b, b + cols, a + cols))
    # Give the patch a little depth at its rim so it reads as fur, not paint.
    base = len(verts)
    for k in range(cols):
        verts.append(verts[1 + (rows - 1) * cols + k] + v((0, 0, 0.012)))
    for k in range(cols):
        a, b = 1 + (rows - 1) * cols + k, 1 + (rows - 1) * cols + (k + 1) % cols
        faces.append((a, b, base + (k + 1) % cols, base + k))
    p.add((verts, faces), BELLY)
    # A pink bow tie at the neck.
    p.add(lathe([(0.78, 0.0), (0.78, 0.07), (0.9, 0.07), (0.9, 0.0)], 14), FUR)
    knot = T.front(0, 0.79, 0.024)
    p.add(ellipsoid(0.022, 0.02, 0.016, 10, 6), PINK_DARK, place(knot))
    for s in (-1, 1):
        p.add(ellipsoid(0.05, 0.032, 0.016, 14, 8), PINK, place(knot + v((0.045 * s, 0.0, 0.006)), rot=(0, -0.2 * s, 0.25 * s)))
    # A round fluffy tail on the back.
    tail = T.front(0, 0.36, -0.02, sign=1) + v((0, 0, 0.04))

    def fluff(q):
        a, b = math.atan2(q.x, q.z), math.atan2(q.y, math.hypot(q.x, q.z))
        return q * (1 + 0.1 * math.cos(5 * a) * math.cos(4 * b)) + tail

    verts, faces = ellipsoid(0.07, 0.066, 0.064, 14, 10)
    p.add(([fluff(q) for q in verts], faces), WHITE)
    return p


# ---- Arms ------------------------------------------------------------------------------------------------------------


def upper_arm(name):
    p = F.part(name)
    j = F.joints()[name]
    turned([(0.05, 0.0), (0.035, 0.064), (0.0, 0.074), (-0.08, 0.066), (-0.16, 0.06), (-0.2, 0.056), (-0.225, 0.0)], j, 14, FUR, p)
    return p


def carrot(p, grip, s):
    """A carrot held in the fist on the side `s`: its body poking out the front and down, its leaves out the back."""
    along = v((0, -0.35, -1)).normalized()
    body = [(-0.05, 0.0), (-0.05, 0.034), (0.03, 0.036), (0.09, 0.028), (0.15, 0.014), (0.19, 0.0)]
    p.add(lathe(body, 12), CARROT, aim(grip + v((0.002 * s, 0, 0)), along),
          paint=lambda c: CARROT_LINE if abs(math.sin(((c - grip).dot(along)) * 90)) > 0.9 else None)
    for dx, dy in ((0.0, 0.03), (0.018, 0.018), (-0.018, 0.02)):
        root = grip - along * 0.05
        tip = root + v((dx * 1.5, dy * 1.5 + 0.03, 0.1))
        p.add(tube([root, (root + tip) / 2 + v((0, 0.015, 0)), tip], [0.012, 0.015, 0.005], 6), LEAF)


def forearm(name, s):
    p = F.part(name)
    j = F.joints()[name]
    turned([(0.045, 0.0), (0.03, 0.056), (0.0, 0.062), (-0.06, 0.06), (-0.12, 0.054), (-0.17, 0.046), (-0.18, 0.0)], j, 12, FUR, p)
    grip = v(j) + v((0, -F.forearm, 0))
    fist(p, grip, s, WHITE)
    if s < 0:
        carrot(p, grip, s)
    return p


# ---- Legs ------------------------------------------------------------------------------------------------------------


def thigh(name):
    p = F.part(name)
    j = F.joints()[name]
    turned([(-0.04, 0.0), (-0.03, 0.062), (0.0, 0.08), (0.08, 0.088), (0.16, 0.094), (0.22, 0.0)], j, 12, LEGS, p)
    return p


def shin(name):
    p = F.part(name)
    j = F.joints()[name]
    turned([(0.03, 0.0), (0.03, 0.06), (0.1, 0.064), (0.17, 0.068), (0.2, 0.062), (0.225, 0.0)], j, 12, LEGS, p)
    return p


def foot(name):
    p = F.part(name)
    x = F.joints()[name][0]
    # A big long hind foot, three toes at its front, a pink pad on the sole.
    p.add(ellipsoid(0.075, 0.05, 0.15, 16, 10), LEGS, place((x, 0.05, -0.06)))
    for dx in (-0.034, 0.0, 0.034):
        p.add(ellipsoid(0.026, 0.028, 0.03, 10, 6), TOES, place((x + dx, 0.035, -0.19)))
    p.add(ellipsoid(0.05, 0.01, 0.08, 12, 4, squash=2.6), PINK, place((x, 0.004, -0.07)))
    return p


def build():
    parts = [head(), torso()]
    for side, s in (('l', -1), ('r', 1)):
        parts += [upper_arm(f'upperarm_{side}'), forearm(f'forearm_{side}', s), thigh(f'thigh_{side}'), shin(f'shin_{side}'),
                  foot(f'foot_{side}')]
    return parts


if __name__ == '__main__':
    run('rabbit', F, build)
