"""The robot, designed afresh in the chibi style of issue #206 (issue #201), writes assets/models/robot.glb.

Run it with the `bpy` 4.2 module from PyPI (Python 3.11), or with Blender 4.2:

    python tools/blender/chibi/robot.py [--previews DIR]          # after `pip install bpy==4.2.0`
    blender --background --python tools/blender/chibi/robot.py -- [--previews DIR]

Design: a friendly little tin robot about 2.8 heads tall. What says "robo": a big rounded box of a head with a dark
visor across the face and two glowing round eyes in it, a speaker grille for a mouth, bolts for ears and an antenna
with a red lamp on top; a chunky square body with a chest panel of red, yellow and green lights and a screen, rivets,
a vent and a battery on its back; ball joints at the shoulders, elbows and knees, and big boxy feet. From behind (the
match camera), the antenna over the box head and the battery on the back. The colors are the robot's own
(src/game/characters.ts): pale steel head and hands, grey-blue body, dark slate limbs.

Everything that moves only with the body (panel, lights, vent, battery, the whole head) is one mesh with the torso or
head; the detail goes to the head.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import box, curve, ellipsoid, lathe, place, ring, tube, v, aim  # noqa: E402
from figure import Figure, Trunk, fist, run, turned  # noqa: E402

PLATE = '#c8d2dc'  # the head and hands
BODY = '#9aa6b2'
LIMB = '#5d6873'
FEET = '#4a545e'
DARK = '#3d464f'
VISOR = '#232a31'
STEEL = '#b9c1c9'
LAMP = '#ff4d4d'
EYE = '#8de3ff'
EYE_RING = '#4fb4d8'
SHINE = '#ffffff'
SCREEN = '#8de3ff'
LIGHTS = ('#ff4d4d', '#ffd54a', '#5ad16b')
CHEEK = '#ff9a9a'

F = Figure(hips=0.42, knee=0.2, spread=0.1, shoulder=(0.24, 0.8, 0.0), upper_arm=0.2, forearm=0.225,
           head=(0.0, 1.13, 0.0), hx=0.255, hy=0.225, hz=0.225)
HEAD = v(F.head)
SQ = 3.4  # how square the head is: a superellipsoid between a ball (2) and a box


def head_front(x, y, lift=0.0):
    """The point on the head's front at `x`, `y` from its middle, `lift` out from it (the head is a rounded box)."""
    e = 2.0 / SQ
    u = min(1.0, (abs(x) / F.hx) ** (2 / e) + (abs(y) / F.hy) ** (2 / e))
    z = F.hz * (1 - u) ** (e / 2)
    return HEAD + v((x, y, -z - lift))


# ---- Head ------------------------------------------------------------------------------------------------------------


def head():
    p = F.part('head')
    p.add(ellipsoid(F.hx, F.hy, F.hz, 36, 22, squash=SQ), PLATE, place(HEAD))
    # A lid on top, a shade darker.
    p.add(ellipsoid(F.hx * 0.7, 0.026, F.hz * 0.7, 28, 6, squash=3.4), LIMB, place(HEAD + v((0, F.hy - 0.006, 0))))
    # The visor: a dark rounded pane across the face, set a little proud, the eyes glowing in it.
    pane = ellipsoid(0.2, 0.095, 0.03, 32, 8, squash=4.0)
    p.add(pane, VISOR, place(head_front(0, 0.0, -0.012)))
    for s in (-1, 1):
        c = head_front(0.088 * s, 0.0, 0.016)
        p.add(ellipsoid(0.05, 0.05, 0.012, 20, 8), EYE_RING, place(c))
        p.add(ellipsoid(0.038, 0.042, 0.012, 20, 8), EYE, place(c + v((0, 0, -0.006))))
        p.add(ellipsoid(0.012, 0.014, 0.006, 10, 6), SHINE, place(c + v((-0.014, 0.016, -0.016))))
        p.add(ellipsoid(0.006, 0.006, 0.004, 6, 4), SHINE, place(c + v((0.014, -0.016, -0.016))))
        # Rosy lamps on the cheeks, and a bolt for each ear in a round socket.
        p.add(ellipsoid(0.026, 0.016, 0.008, 12, 6), CHEEK, place(head_front(0.16 * s, -0.115, -0.004)))
        ear = HEAD + v((s * (F.hx - 0.004), -0.01, 0.0))
        p.add(lathe([(0.0, 0.0), (0.0, 0.062), (0.016, 0.062), (0.026, 0.05), (0.026, 0.0)], 20), LIMB,
              aim(ear, (s, 0, 0)))
        p.add(lathe([(0.02, 0.0), (0.02, 0.03), (0.042, 0.03), (0.042, 0.0)], 6), STEEL, aim(ear, (s, 0, 0)),
              metal=True, smooth=False)
    # The speaker grille for a mouth: a smiling dark slot with bars across.
    grille = [head_front(x, -0.12 + 0.02 * (x / 0.07) ** 2, -0.004) for x in (-0.07, -0.035, 0.0, 0.035, 0.07)]
    p.add(tube(curve(grille, 11), [0.012, 0.016, 0.018, 0.019, 0.019, 0.019, 0.019, 0.019, 0.018, 0.016, 0.012], 8,
               flat=0.8), VISOR)
    for x in (-0.042, -0.014, 0.014, 0.042):
        c = head_front(x, -0.12 + 0.02 * (x / 0.07) ** 2, 0.008)
        p.add(box(0.006, 0.026, 0.008), STEEL, place(c), metal=True, smooth=False)
    # The antenna: a collar, a thin rod and a red lamp on top.
    top = HEAD + v((0, F.hy + 0.02, 0.0))
    p.add(lathe([(0.0, 0.0), (0.0, 0.03), (0.012, 0.034), (0.02, 0.03), (0.02, 0.0)], 14), DARK, place(top))
    p.add(tube([top, top + v((0, 0.07, 0.0)), top + v((0, 0.13, 0.01))], [0.007, 0.007, 0.007], 8), STEEL, metal=True)
    p.add(ellipsoid(0.03, 0.03, 0.03, 16, 10), LAMP, place(top + v((0, 0.15, 0.012))))
    p.add(ellipsoid(0.009, 0.009, 0.006, 6, 4), SHINE, place(top + v((-0.01, 0.164, -0.012))))
    # Rivets round the head's sides.
    for s in (-1, 1):
        for y in (0.12, -0.12):
            c = HEAD + v((s * (F.hx - 0.012), y, -0.11))
            p.add(ellipsoid(0.01, 0.01, 0.01, 8, 4), STEEL, place(c), metal=True)
    return p


# ---- Torso -----------------------------------------------------------------------------------------------------------

T = Trunk([(0.43, 0.215), (0.5, 0.228), (0.6, 0.235), (0.7, 0.235), (0.76, 0.225), (0.8, 0.19), (0.83, 0.12), (0.84, 0.0)],
          0.8, squash=3.6)


def torso():
    p = F.part('torso')
    p.add(T.shell([(0.43, 0.0)] + T.profile, 32, phase=math.pi / 32), BODY)
    # The hips: a dark pelvis block under a ribbed waist joint.
    hips = [(0.3, 0.0), (0.3, 0.17), (0.33, 0.2), (0.41, 0.212), (0.44, 0.205), (0.44, 0.0)]
    p.add(T.shell(hips, 32, phase=math.pi / 32), LIMB)
    for y in (0.435, 0.458):
        p.add(T.shell([(y - 0.009, 0.0), (y - 0.009, 0.214), (y, 0.22), (y + 0.009, 0.214), (y + 0.009, 0.0)], 32,
                      phase=math.pi / 32), DARK)
    # A ribbed neck.
    p.add(lathe([(0.8, 0.0), (0.8, 0.06), (0.94, 0.06), (0.94, 0.0)], 14), DARK)
    for y in (0.85, 0.89):
        p.add(ring(0.062, 0.01, 5, 14), STEEL, place((0, y, 0)), metal=True)
    chest(p)
    back(p)
    return p


def chest(p):
    """The chest panel: a dark plate with a screen and three round lights, screwed on at its corners."""
    mid = T.front(0, 0.64, 0.0)
    p.add(ellipsoid(0.13, 0.1, 0.02, 24, 6, squash=4.5), DARK, place(mid + v((0, 0, -0.002))))
    p.add(ellipsoid(0.085, 0.034, 0.01, 16, 4, squash=4.5), SCREEN, place(T.front(0, 0.67, 0.016)))
    # A little zig-zag pulse on the screen.
    pulse = [T.front(x, 0.67 + dy, 0.024) for x, dy in
             ((-0.06, 0.0), (-0.025, 0.0), (-0.012, 0.018), (0.004, -0.016), (0.018, 0.0), (0.06, 0.0))]
    p.add(tube(pulse, [0.004] * len(pulse), 5, caps=False), '#2a6e8a', smooth=False)
    for i, color in enumerate(LIGHTS):
        c = T.front(-0.05 + 0.05 * i, 0.6, 0.016)
        p.add(ellipsoid(0.017, 0.017, 0.01, 12, 6), color, place(c))
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.add(ellipsoid(0.009, 0.009, 0.008, 8, 4), STEEL, place(T.front(0.11 * sx, 0.64 + 0.078 * sy, 0.016)),
                  metal=True)
    # Rivets down the sides of the body.
    for s in (-1, 1):
        for y in (0.52, 0.6, 0.68):
            p.add(ellipsoid(0.009, 0.009, 0.008, 8, 4), STEEL, place(T.front(0.2 * s, y, 0.0)), metal=True)


def back(p):
    """On the back: a battery pack with a plus on it, and a vent of slats under it."""
    c = T.front(0, 0.66, 0.0, sign=1)
    p.add(ellipsoid(0.11, 0.1, 0.05, 20, 8, squash=4.5), LIMB, place(c + v((0, 0, 0.015))))
    p.add(ellipsoid(0.08, 0.075, 0.02, 16, 4, squash=4.5), '#ffd54a', place(c + v((0, 0, 0.058))))
    p.add(box(0.044, 0.012, 0.01), DARK, place(c + v((0, 0.0, 0.08))), smooth=False)
    p.add(box(0.012, 0.044, 0.01), DARK, place(c + v((0, 0.0, 0.08))), smooth=False)
    p.add(lathe([(0.0, 0.0), (0.0, 0.03), (0.018, 0.03), (0.018, 0.0)], 10), STEEL,
          aim(c + v((0, 0.1, 0.04)), (0, 1, 0)), metal=True)
    for i in range(4):
        y = 0.5 - 0.024 * i
        p.add(box(0.16, 0.01, 0.012), DARK, place(T.front(0, y, 0.0, sign=1)), smooth=False)


# ---- Arms ------------------------------------------------------------------------------------------------------------


def upper_arm(name):
    p = F.part(name)
    j = F.joints()[name]
    # A big ball at the shoulder, a round-edged tube to the elbow and a ball at the elbow.
    p.add(ellipsoid(0.074, 0.07, 0.074, 16, 10), BODY, place(v(j) + v((0, -0.005, 0))))
    turned([(-0.03, 0.0), (-0.03, 0.05), (-0.06, 0.054), (-0.15, 0.05), (-0.17, 0.044), (-0.17, 0.0)], j, 14, LIMB, p)
    p.add(ellipsoid(0.048, 0.046, 0.048, 14, 8), DARK, place(v(j) + v((0, -F.upper_arm, 0))))
    return p


def forearm(name, s):
    p = F.part(name)
    j = F.joints()[name]
    # The forearm flares out to a cuff, rivets on its outside, a dark wrist ring and a steel fist.
    turned([(-0.02, 0.0), (-0.02, 0.046), (-0.06, 0.05), (-0.12, 0.06), (-0.145, 0.062), (-0.15, 0.0)], j, 14, BODY, p)
    p.add(ring(0.058, 0.012, 6, 14), DARK, place(v(j) + v((0, -0.142, 0))))
    turned([(-0.15, 0.0), (-0.15, 0.036), (-0.18, 0.034), (-0.18, 0.0)], j, 10, DARK, p)
    for y in (-0.07, -0.11):
        p.add(ellipsoid(0.008, 0.008, 0.008, 6, 4), STEEL, place(v(j) + v((0.055 * s, y, 0))))
    fist(p, v(j) + v((0, -F.forearm, 0)), s, PLATE)
    return p


# ---- Legs ------------------------------------------------------------------------------------------------------------


def thigh(name):
    p = F.part(name)
    j = F.joints()[name]
    turned([(0.02, 0.0), (0.02, 0.06), (0.08, 0.066), (0.18, 0.072), (0.22, 0.0)], j, 12, LIMB, p)
    p.add(ellipsoid(0.058, 0.05, 0.058, 14, 8), DARK, place(v(j) + v((0, 0.0, 0))))
    return p


def shin(name):
    p = F.part(name)
    j = F.joints()[name]
    # A square-ish shin guard widening to the ankle.
    turned([(0.07, 0.0), (0.07, 0.07), (0.12, 0.066), (0.17, 0.062), (0.17, 0.0)], j, 16, BODY, p, sz=0.92)
    turned([(0.03, 0.0), (0.03, 0.044), (0.07, 0.046), (0.07, 0.0)], j, 10, DARK, p)
    p.add(box(0.05, 0.04, 0.012), DARK, place(v(j) + v((0, 0.12, -0.064))), smooth=False)
    return p


def foot(name):
    p = F.part(name)
    x = F.joints()[name][0]
    # A big boxy foot, its toe a shade darker, on a dark sole.
    p.add(ellipsoid(0.074, 0.05, 0.12, 14, 8, squash=4.0), FEET, place((x, 0.058, -0.035)))
    p.add(ellipsoid(0.076, 0.016, 0.124, 14, 4, squash=4.0), DARK, place((x, 0.014, -0.035)), smooth=False)
    p.add(ellipsoid(0.05, 0.022, 0.02, 10, 4, squash=3.0), STEEL, place((x, 0.06, -0.152)))
    return p


def build():
    parts = [head(), torso()]
    for side, s in (('l', -1), ('r', 1)):
        parts += [upper_arm(f'upperarm_{side}'), forearm(f'forearm_{side}', s), thigh(f'thigh_{side}'), shin(f'shin_{side}'),
                  foot(f'foot_{side}')]
    return parts


if __name__ == '__main__':
    run('robot', F, build)
