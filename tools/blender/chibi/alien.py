"""The alien, designed afresh in the chibi style of issue #206 (issue #201), writes assets/models/alien.glb.

Run it with the `bpy` 4.2 module from PyPI (Python 3.11), or with Blender 4.2:

    python tools/blender/chibi/alien.py [--previews DIR]          # after `pip install bpy==4.2.0`
    blender --background --python tools/blender/chibi/alien.py -- [--previews DIR]

Design: a slim little alien about 2.8 heads tall (more with its cranium and antennae). What says "alien": a green head
swelling up into a tall round cranium, two wobbly antennae with glowing pink balls, big black almond eyes slanting up
and out with a white glint, two slits for a nose and a small smile; a purple space suit with a silver collar ring,
silver stripes over the shoulders and down the chest, a yellow ringed-planet emblem, a dark belt with a ray gun at the
right hip, a silver jetpack with two thrusters and orange flames on the back, silver gloves, kneepads and round moon
boots. From behind (the match camera), the cranium and antennae over the jetpack. The colors are the alien's own
(src/game/characters.ts).

Everything that moves only with the body (stripes, emblem, belt, ray gun, jetpack, the whole head with its antennae) is
one mesh with the torso or head; the detail goes to the head.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import aim, curve, ellipsoid, lathe, place, ring, tube, v  # noqa: E402
from figure import (  # noqa: E402
    Figure, Trunk, cheeks, fist, run, smile, turned,
)

SUIT = '#6f4fc4'
SUIT_DARK = '#4b3796'
SKIN = '#8fd36b'
SKIN_SHADE = '#7cc25a'
STALK = '#7cc25a'
GLOW = '#ff5cc8'
GLOW_LIGHT = '#ffc2ec'
BLUSH = '#6fbf52'
SILVER = '#c7ccd4'
SILVER_DARK = '#9aa1ad'
DARK = '#2a2236'
EYE = '#0b0d10'
WHITE = '#ffffff'
MOUTH = '#2f5a22'
PLANET = '#ffd54a'
FLAME = '#ff9a3c'
FLAME_CORE = '#ffd54a'

F = Figure(hips=0.41, knee=0.205, spread=0.085, shoulder=(0.2, 0.79, 0.0), upper_arm=0.18, forearm=0.205,
           head=(0.0, 1.09, 0.0), hx=0.232, hy=0.222, hz=0.214, cheeks=0.03)
HEAD = v(F.head)

# ---- Head ------------------------------------------------------------------------------------------------------------


def alien_skull(p):
    """
    The head, one smooth surface: round low down at the face, swelling up and back above the eyes into a tall, wide
    cranium, so the face sits low and small under it.
    """

    def warp(q):
        t = q.y / F.hy
        k = min(1.0, max(0.0, (t + 0.15) / 1.15))
        k = k * k * (3 - 2 * k)
        up = 1 + 0.42 * max(0.0, t) ** 1.5
        return v((q.x * F.cheek(t) * (1 + 0.1 * k), q.y * up, q.z * (1 + 0.1 * k) + 0.04 * k)) + HEAD

    verts, faces = ellipsoid(F.hx, F.hy, F.hz, 32, 22)
    p.add(([warp(q) for q in verts], faces), SKIN)


CROWN = HEAD + v((0, F.hy * 1.42, 0.04))


def antennae(p):
    """Two antennae curving up and out from the top of the cranium, each with a glowing ball at its tip."""
    for s in (-1, 1):
        root = CROWN + v((0.07 * s, -0.02, -0.01))
        path = curve([root, root + v((0.03 * s, 0.08, -0.01)), root + v((0.1 * s, 0.15, -0.02)), root + v((0.17 * s, 0.17, -0.04))], 10)
        p.add(tube(path, [0.017, 0.015, 0.013, 0.012, 0.011, 0.01, 0.01, 0.01, 0.01, 0.01], 8), STALK)
        p.add(ellipsoid(0.026, 0.008, 0.026, 10, 4), SKIN_SHADE, place(root + v((0, 0.004, 0))))
        tip = path[-1]
        p.add(ellipsoid(0.038, 0.038, 0.038, 14, 10), GLOW, place(tip))
        p.add(ellipsoid(0.012, 0.012, 0.008, 6, 4), GLOW_LIGHT, place(tip + v((-0.012 * s, 0.018, -0.026))))


def eyes(p):
    """Big black almond eyes slanting up and out, each with a white glint, and two slits for a nose."""
    for s in (-1, 1):
        c = F.on_face(0.088 * s, -0.01, -0.012)
        n = F.normal(c)
        # Aimed out of the face, an eye this far round is left tipped down at its outer end; turn it on round, up.
        p.add(ellipsoid(0.072, 0.042, 0.024, 18, 10), EYE, aim(c, n) @ place(rot=(math.pi / 2, 0, 0)) @ place(rot=(0, 0, 0.7 * s)))
        p.add(ellipsoid(0.015, 0.013, 0.006, 8, 4), WHITE, place(F.on_face(0.068 * s, 0.01, 0.006)))
        p.add(ellipsoid(0.007, 0.007, 0.004, 6, 4), WHITE, place(F.on_face(0.112 * s, -0.024, 0.006)))
        p.add(ellipsoid(0.004, 0.009, 0.004, 4, 4), DARK, place(F.on_face(0.014 * s, -0.07, -0.001)))


def head():
    p = F.part('head')
    alien_skull(p)
    antennae(p)
    eyes(p)
    cheeks(F, p, BLUSH, x=0.15, y=-0.075, size=0.8)
    smile(F, p, y=-0.115, width=0.03, color=MOUTH, open_=False)
    return p


# ---- Torso -----------------------------------------------------------------------------------------------------------

T = Trunk([(0.42, 0.172), (0.5, 0.166), (0.58, 0.17), (0.66, 0.182), (0.73, 0.178), (0.79, 0.15), (0.835, 0.096), (0.855, 0.0)], 0.88)


def torso():
    p = F.part('torso')
    p.add(T.shell([(0.42, 0.0)] + T.profile, 24), SUIT)
    p.add(T.shell([(0.3, 0.0), (0.3, 0.15), (0.34, 0.172), (0.44, 0.178), (0.44, 0.0)], 24), SUIT_DARK)
    # The neck, and the silver collar ring round it.
    p.add(lathe([(0.78, 0.0), (0.78, 0.05), (0.93, 0.05), (0.93, 0.0)], 12), SKIN)
    p.add(ring(0.072, 0.02, 8, 20, flat=1.1), SILVER, place((0, 0.84, 0.0), scale=(1, 1, 0.92)), metal=True)
    # Silver stripes from the collar over each shoulder, and down each side of the chest to the belt.
    for s in (-1, 1):
        down = [T.front(0.07 * s, y, 0.003) for y in (0.82, 0.76, 0.68, 0.6, 0.52)]
        p.add(tube(curve(down, 10), [0.012] * 10, 6, flat=0.4, up=v((0, 0, 1))), SILVER)
        over = [T.front(0.07 * s, 0.82, 0.004), v((0.13 * s, 0.84, 0.0)), T.front(0.07 * s, 0.82, 0.004, sign=1)]
        p.add(tube(curve(over, 9), [0.012] * 9, 6), SILVER)
    emblem(p)
    belt(p)
    jetpack(p)
    return p


def emblem(p):
    """A yellow ringed planet on the left of the chest."""
    at = T.front(-0.1, 0.68, 0.014)
    p.add(ellipsoid(0.03, 0.03, 0.018, 14, 8), PLANET, place(at))
    p.add(ring(0.048, 0.006, 4, 20, flat=0.6), SILVER, place(at, rot=(1.2, 0, 0.35)))


def belt(p):
    """A dark belt with a round silver buckle, and a ray gun holstered at the right hip."""
    p.add(T.shell([(0.43, 0.0), (0.43, 0.178), (0.47, 0.176), (0.47, 0.0)], 24, grow=1.05), DARK, smooth=False)
    b = T.front(0, 0.45, 0.012)
    p.add(lathe([(-0.008, 0.0), (-0.008, 0.026), (0.004, 0.026), (0.008, 0.02), (0.008, 0.0)], 16), SILVER, aim(b, v((0, 0, -1))), metal=True)
    p.add(ellipsoid(0.012, 0.012, 0.004, 8, 4), GLOW, place(b + v((0, 0, -0.008))))
    # The ray gun: grip down in a dark holster, a silver barrel forward ending in a pink emitter and a fin.
    hip = T.front(0.19, 0.42, 0.0, scale=1.05) + v((0.02, 0, 0.04))
    p.add(ellipsoid(0.022, 0.045, 0.03, 8, 6, squash=3.0), DARK, place(hip + v((0, -0.02, 0))))
    barrel = [hip + v((0, 0.035, 0.02)), hip + v((0, 0.04, -0.04)), hip + v((0, 0.04, -0.09))]
    p.add(tube(barrel, [0.02, 0.016, 0.012], 10), SILVER, metal=True)
    p.add(ellipsoid(0.03, 0.026, 0.034, 10, 6), SILVER, place(hip + v((0, 0.04, 0.02))), metal=True)
    for k, z in enumerate((-0.03, -0.055)):
        p.add(ring(0.017 - 0.002 * k, 0.004, 4, 10), GLOW, aim(hip + v((0, 0.04, z)), v((0, 0, -1))))
    p.add(ellipsoid(0.014, 0.014, 0.01, 8, 6), GLOW, place(hip + v((0, 0.04, -0.095))))


def jetpack(p):
    """A silver jetpack on the back: two rounded tanks on a dark plate, nozzles under them, and orange flames."""
    plate = T.front(0, 0.62, 0.006, sign=1)
    p.add(ellipsoid(0.13, 0.13, 0.025, 16, 8, squash=3.5), DARK, place(plate + v((0, 0, 0.012))))
    for s in (-1, 1):
        c = plate + v((0.065 * s, 0.0, 0.065))
        p.add(lathe([(-0.13, 0.0), (-0.125, 0.032), (-0.1, 0.048), (0.1, 0.048), (0.13, 0.03), (0.145, 0.0)], 16), SILVER,
              place(c), metal=True)
        p.add(ring(0.05, 0.007, 4, 16), SILVER_DARK, place(c + v((0, 0.05, 0))), metal=True)
        p.add(ellipsoid(0.014, 0.014, 0.014, 8, 6), GLOW, place(c + v((0, 0.148, 0))))
        nozzle = c - v((0, 0.13, 0))
        p.add(lathe([(-0.05, 0.0), (-0.05, 0.036), (-0.02, 0.028), (0.0, 0.022), (0.0, 0.0)], 12), SILVER_DARK, place(nozzle), metal=True)
        p.add(lathe([(-0.14, 0.0), (-0.1, 0.014), (-0.06, 0.026), (-0.05, 0.03), (-0.05, 0.0)], 10), FLAME, place(nozzle))
        p.add(lathe([(-0.1, 0.0), (-0.07, 0.01), (-0.052, 0.018), (-0.052, 0.0)], 8), FLAME_CORE, place(nozzle + v((0, 0, -0.008))))
    # Straps over the shoulders to the front.
    for s in (-1, 1):
        strap = [T.front(0.08 * s, 0.7, 0.006, sign=1), v((0.11 * s, 0.85, 0.02)), T.front(0.11 * s, 0.76, 0.006)]
        p.add(tube(curve(strap, 9), [0.014] * 9, 6, flat=0.4), DARK)


# ---- Arms ------------------------------------------------------------------------------------------------------------


def upper_arm(name):
    p = F.part(name)
    j = F.joints()[name]
    turned([(0.05, 0.0), (0.035, 0.056), (0.0, 0.066), (-0.08, 0.056), (-0.17, 0.05), (-0.205, 0.046), (-0.225, 0.0)], j, 14, SUIT, p)
    p.add(ring(0.062, 0.009, 4, 14), SILVER, place(v(j) + v((0, -0.04, 0))))
    return p


def forearm(name, s):
    p = F.part(name)
    j = F.joints()[name]
    turned([(0.045, 0.0), (0.03, 0.046), (0.0, 0.052), (-0.06, 0.05), (-0.12, 0.044), (-0.12, 0.0)], j, 12, SUIT, p)
    # The silver glove's flared cuff, and the gloved fist.
    turned([(-0.105, 0.0), (-0.105, 0.05), (-0.115, 0.058), (-0.14, 0.056), (-0.18, 0.04), (-0.19, 0.0)], j, 12, SILVER, p)
    fist(p, v(j) + v((0, -F.forearm, 0)), s, SILVER, size=0.92)
    return p


# ---- Legs ------------------------------------------------------------------------------------------------------------


def thigh(name):
    p = F.part(name)
    j = F.joints()[name]
    turned([(-0.04, 0.0), (-0.03, 0.05), (0.0, 0.058), (0.08, 0.06), (0.17, 0.068), (0.23, 0.0)], j, 10, SUIT_DARK, p)
    return p


def shin(name):
    p = F.part(name)
    j = F.joints()[name]
    turned([(0.1, 0.0), (0.1, 0.05), (0.16, 0.054), (0.215, 0.0)], j, 10, SUIT_DARK, p)
    # The moon boot's shaft up the shin, ringed at its top, and a silver kneepad.
    turned([(0.04, 0.0), (0.04, 0.066), (0.1, 0.064), (0.112, 0.068), (0.12, 0.062), (0.12, 0.0)], j, 12, SILVER, p)
    p.add(ellipsoid(0.048, 0.042, 0.026, 10, 6), SILVER, place(v(j) + v((0, 0.2, -0.045))))
    return p


def foot(name):
    p = F.part(name)
    x = F.joints()[name][0]
    # A round puffy moon boot on a thick dark sole, a dark band round it.
    p.add(ellipsoid(0.078, 0.07, 0.12, 14, 10), SILVER, place((x, 0.075, -0.03)))
    p.add(ellipsoid(0.082, 0.024, 0.124, 14, 4, squash=3.0), DARK, place((x, 0.02, -0.03)), smooth=False)
    p.add(ring(0.074, 0.008, 4, 16), SILVER_DARK, place((x, 0.06, -0.03), scale=(1, 1, 1.55)))
    return p


def build():
    parts = [head(), torso()]
    for side, s in (('l', -1), ('r', 1)):
        parts += [upper_arm(f'upperarm_{side}'), forearm(f'forearm_{side}', s), thigh(f'thigh_{side}'), shin(f'shin_{side}'),
                  foot(f'foot_{side}')]
    return parts


if __name__ == '__main__':
    run('alien', F, build)
