"""The macho man, designed afresh in the chibi style of issue #206 (issue #201), writes assets/models/macho.glb.

Run it with the `bpy` 4.2 module from PyPI (Python 3.11), or with Blender 4.2:

    python tools/blender/chibi/macho.py [--previews DIR]          # after `pip install bpy==4.2.0`
    blender --background --python tools/blender/chibi/macho.py -- [--previews DIR]

Design: a beefy strongman about 2.8 heads tall, broad at the shoulders and narrow at the waist. What says "macho": a
black flat-top crew cut under a red sweatband, thick brows and a wide toothy grin; a bare tanned torso
with a thick neck, pecs, a six-pack and shoulder blades; a gold champion's belt with a red jewel over red trunks edged
in white; big round shoulders, bulging biceps and forearms, red wristbands; bulging calves, white socks with a red
stripe and black high-top sneakers on thick white soles. From behind (the match camera), the flat-top and sweatband
knot, the broad bare back and the gold belt. The colors are the macho man's own (src/game/characters.ts).

Everything that moves only with the body (muscles, belt, trunks, the whole head) is one mesh with the torso or head;
the detail goes to the head.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import aim, curve, disc, ellipsoid, lathe, place, ring, tube, v  # noqa: E402
from figure import (  # noqa: E402
    Figure, Trunk, cap, cheeks, ears, eyes, fist, flat_on, nose, run, skull, turned,
)

SKIN = '#d08a5c'
SKIN_SHADE = '#b5703f'
NOSE = '#c47a4c'
BLUSH = '#d9775a'
HAIR = '#1e1a18'
HAIR_DARK = '#0e0c0b'
BAND = '#d93a3a'
BAND_DARK = '#b02a2a'
TRUNKS = '#c62828'
TRUNKS_EDGE = '#ffffff'
GOLD = '#f2c230'
GOLD_DARK = '#c99a1c'
GEM = '#d93a3a'
MOUTH = '#5a1e1e'
TEETH = '#ffffff'
SOCK = '#ffffff'
SHOES = '#2a2a2a'
SOLE = '#f2f2f2'

F = Figure(hips=0.42, knee=0.21, spread=0.11, shoulder=(0.245, 0.83, 0.0), upper_arm=0.205, forearm=0.225,
           head=(0.0, 1.14, 0.0), hx=0.236, hy=0.228, hz=0.222, cheeks=0.08)
HEAD = v(F.head)

# ---- Head ------------------------------------------------------------------------------------------------------------


def hairline(a):
    """The crew cut's edge: high and square over the brow, short above the ears, down to the nape at the back."""
    off = abs(a - math.pi)  # 0 at the front
    back = max(0.0, -math.cos(a - math.pi))
    return 1.05 + 0.25 * min(1.0, off / 1.2) + 0.55 * back


def flat_top(p):
    """
    The flat-top: short black hair over the back and sides, and on top the hair standing up straight from the sides of
    the head to a top cut flat and level, its edge rounded.
    """
    cap(F, p, HAIR, hairline, tilt=0.05, grow=0.02, thick=0.025, sides=36, rows=10)
    base = F.head[1] + 0.5 * F.hy
    top = F.head[1] + F.hy + 0.032
    rim = [(base, 0.88), (base + 0.05, 0.9), (top - 0.05, 0.89), (top - 0.022, 0.87), (top - 0.007, 0.83), (top, 0.74), (top, 0.0)]

    def bristles(c):
        """Fine darker lines from front to back over the top, so it reads as clipped hair, not a hat."""
        return HAIR_DARK if c.y > top - 0.004 and math.sin(c.x * 160) > 0.55 else None

    p.add(lathe([(base, 0.0)] + [(y, r * F.hx) for y, r in rim], 40, sz=F.hz / F.hx), HAIR, place((0, 0, F.head[2] + 0.012)),
          paint=bristles)


def sweatband(p):
    """A red terry sweatband round the forehead, tied at the back with two short ends."""
    y = 0.104
    k = 1.04

    def warp(q):
        return v((q.x * F.hx / 0.2 * k, q.y, q.z * F.hz / 0.2 * k))

    verts, faces = lathe([(y - 0.026, 0.2), (y - 0.022, 0.205), (y + 0.022, 0.205), (y + 0.026, 0.2)], 40, warp=warp)
    inner = lathe([(y - 0.026, 0.192), (y + 0.026, 0.192)], 40, warp=warp)
    p.add((verts, faces), BAND, place(HEAD + v((0, 0, 0.01))))
    p.add(inner, BAND, place(HEAD + v((0, 0, 0.01))))
    knot = HEAD + v((0, y + 0.03, F.hz * 1.03 + 0.015))
    p.add(ellipsoid(0.03, 0.026, 0.02, 10, 6), BAND_DARK, place(knot))
    for s in (-1, 1):
        tail = curve([knot, knot + v((0.03 * s, -0.04, 0.02)), knot + v((0.045 * s, -0.1, 0.03))], 6)
        p.add(tube(tail, [0.018, 0.02, 0.02, 0.018, 0.016, 0.012], 6, flat=0.35, up=v((0, 0, 1))), BAND)


def grin(p):
    """A wide grin showing a row of white teeth under the top lip."""
    y = -0.1
    c = F.on_face(0, y, -0.004)
    flat_on(F, p, disc(0.072, 0.014, 20, start=math.pi / 2, arc=math.pi), MOUTH, c, scale=(1, 0.72, 1))
    t = F.on_face(0, y - 0.013, 0.003)
    p.add(ellipsoid(0.06, 0.014, 0.006, 16, 4, squash=3.0), TEETH, aim(t, F.normal(t)) @ place(rot=(math.pi / 2, 0, 0)))


def brows(p):
    """Thick dark brows, low and straight, angled down to the middle: determined."""
    for s in (-1, 1):
        pts = [F.on_face(0.04 * s, 0.035, -0.008), F.on_face(0.085 * s, 0.05, -0.01), F.on_face(0.135 * s, 0.056, -0.007)]
        p.add(tube(curve(pts, 7), [0.012, 0.017, 0.019, 0.019, 0.018, 0.015, 0.01], 8, flat=0.6), HAIR)


def head():
    p = F.part('head')
    skull(F, p, SKIN)
    ears(F, p, SKIN)
    flat_top(p)
    sweatband(p)
    eyes(F, p, y=-0.015, size=0.92)
    brows(p)
    nose(F, p, NOSE, y=-0.045, size=1.05)
    cheeks(F, p, BLUSH, x=0.15, y=-0.07, size=0.7)
    grin(p)
    return p


# ---- Torso -----------------------------------------------------------------------------------------------------------

T = Trunk([(0.42, 0.19), (0.5, 0.188), (0.58, 0.21), (0.66, 0.24), (0.74, 0.25), (0.8, 0.228), (0.85, 0.17), (0.88, 0.0)], 0.78)
WAIST = 0.5


def torso():
    p = F.part('torso')
    p.add(T.shell([(0.42, 0.0)] + T.profile, 28), SKIN)
    # The trunks over the hips, edged in white at the waist.
    hips = [(0.31, 0.0), (0.31, 0.17), (0.35, 0.2), (0.42, 0.205), (0.47, 0.2), (0.47, 0.0)]
    p.add(T.shell(hips, 28, grow=1.03), TRUNKS)
    p.add(T.shell([(0.455, 0.0), (0.455, 0.205), (0.475, 0.204), (0.475, 0.0)], 28, grow=1.05), TRUNKS_EDGE)
    belt(p)
    muscles(p)
    # The thick neck, sloping into the shoulders.
    p.add(lathe([(0.8, 0.0), (0.8, 0.16), (0.84, 0.13), (0.88, 0.1), (0.97, 0.092), (0.97, 0.0)], 16, sz=0.85), SKIN)
    return p


def belt(p):
    """A gold champion's belt over the trunks: a wide strap and a big plate at the front with a red jewel in it."""
    p.add(T.shell([(0.465, 0.0), (0.465, 0.198), (0.53, 0.194), (0.53, 0.0)], 28, grow=1.1), GOLD, metal=True)
    plate = T.front(0, 0.497, 0.022)
    p.add(ellipsoid(0.1, 0.06, 0.016, 20, 8, squash=3.2), GOLD, place(plate), metal=True)
    p.add(ring(0.08, 0.006, 4, 24), GOLD_DARK, place(plate + v((0, 0, -0.012)), rot=(math.pi / 2, 0, 0), scale=(1, 1, 0.65)), metal=True)
    p.add(ellipsoid(0.026, 0.022, 0.014, 6, 4), GEM, place(plate + v((0, 0, -0.016))), metal=True, smooth=False)
    # Studs along the strap, either side of the plate.
    for s in (-1, 1):
        for x in (0.13, 0.17):
            p.add(ellipsoid(0.008, 0.008, 0.005, 6, 4), GOLD_DARK, place(T.front(x * s, 0.497, 0.02, scale=1.1)), metal=True)


def muscles(p):
    """Pecs, a six-pack and a navel on the front; shoulder blades and a groove down the spine on the back."""
    for s in (-1, 1):
        c = T.front(0.095 * s, 0.73, -0.02)
        p.add(ellipsoid(0.1, 0.065, 0.04, 16, 10), SKIN, place(c, rot=(0, 0.25 * s, -0.12 * s)))
        # The line under each pec.
        edge = [T.front(0.02 * s, 0.68, 0.016), T.front(0.1 * s, 0.665, 0.012), T.front(0.18 * s, 0.69, 0.0)]
        p.add(tube(curve(edge, 7), [0.004, 0.006, 0.007, 0.007, 0.007, 0.006, 0.004], 5), SKIN_SHADE)
        for row, y in enumerate((0.625, 0.585, 0.545)):
            p.add(ellipsoid(0.04, 0.022, 0.016, 10, 6, squash=2.4), SKIN, place(T.front(0.042 * s, y, -0.006)))
        # The shoulder blades.
        p.add(ellipsoid(0.08, 0.09, 0.03, 12, 8), SKIN, place(T.front(0.1 * s, 0.72, -0.014, sign=1), rot=(0, -0.3 * s, 0.2 * s)))
    p.add(ellipsoid(0.006, 0.01, 0.006, 6, 4), SKIN_SHADE, place(T.front(0, 0.52, 0.004)))
    spine = [T.front(0, y, 0.006, sign=1) for y in (0.8, 0.7, 0.6, 0.54)]
    p.add(tube(curve(spine, 7), [0.004, 0.006, 0.006, 0.006, 0.006, 0.006, 0.004], 5), SKIN_SHADE)


# ---- Arms ------------------------------------------------------------------------------------------------------------


def upper_arm(name, s):
    p = F.part(name)
    j = F.joints()[name]
    # A round shoulder and a bicep bulging at the front of the arm.
    turned([(0.06, 0.0), (0.045, 0.07), (0.0, 0.085), (-0.06, 0.074), (-0.13, 0.07), (-0.2, 0.06), (-0.225, 0.0)], j, 14, SKIN, p)
    p.add(ellipsoid(0.06, 0.075, 0.055, 12, 8), SKIN, place(v(j) + v((0.0, -0.11, -0.028))))
    p.add(ellipsoid(0.09, 0.075, 0.08, 14, 8), SKIN, place(v(j) + v((0.02 * s, 0.0, 0.0))))
    return p


def forearm(name, s):
    p = F.part(name)
    j = F.joints()[name]
    turned([(0.05, 0.0), (0.035, 0.06), (0.0, 0.068), (-0.05, 0.072), (-0.12, 0.058), (-0.16, 0.046), (-0.17, 0.0)], j, 12, SKIN, p)
    # A red wristband.
    turned([(-0.135, 0.0), (-0.135, 0.054), (-0.13, 0.058), (-0.175, 0.058), (-0.18, 0.054), (-0.18, 0.0)], j, 12, BAND, p)
    fist(p, v(j) + v((0, -F.forearm, 0)), s, SKIN, size=1.12)
    return p


# ---- Legs ------------------------------------------------------------------------------------------------------------


def thigh(name):
    p = F.part(name)
    j = F.joints()[name]
    # Bare thighs below the trunks' legs, edged in white.
    turned([(-0.04, 0.0), (-0.03, 0.066), (0.0, 0.078), (0.08, 0.088), (0.14, 0.092), (0.14, 0.0)], j, 12, SKIN, p)
    turned([(0.13, 0.0), (0.13, 0.1), (0.2, 0.104), (0.24, 0.0)], j, 12, TRUNKS, p)
    p.add(ring(0.1, 0.009, 4, 14), TRUNKS_EDGE, place(v(j) + v((0, 0.132, 0))))
    return p


def shin(name):
    p = F.part(name)
    j = F.joints()[name]
    # A bulging calf, and a white sock with a red stripe above the high-top.
    turned([(0.1, 0.0), (0.1, 0.06), (0.14, 0.076), (0.19, 0.07), (0.235, 0.0)], j, 12, SKIN, p)
    p.add(ellipsoid(0.05, 0.065, 0.045, 10, 6), SKIN, place(v(j) + v((0, 0.155, 0.03))))
    turned([(0.04, 0.0), (0.04, 0.062), (0.11, 0.062), (0.11, 0.0)], j, 12, SOCK, p)
    p.add(ring(0.062, 0.007, 4, 12), BAND, place(v(j) + v((0, 0.09, 0))))
    return p


def foot(name):
    p = F.part(name)
    x = F.joints()[name][0]
    # A black high-top: the shoe, its padded top round the ankle, white laces and a thick white sole.
    p.add(ellipsoid(0.074, 0.062, 0.122, 12, 8, squash=2.4), SHOES, place((x, 0.065, -0.035)))
    turned([(0.03, 0.0), (0.03, 0.066), (0.06, 0.07), (0.1, 0.068), (0.1, 0.0)], (x, 0, 0), 12, SHOES, p)
    p.add(ellipsoid(0.08, 0.024, 0.13, 12, 4, squash=3.0), SOLE, place((x, 0.02, -0.035)), smooth=False)
    for k in range(3):
        p.add(ellipsoid(0.03, 0.006, 0.008, 6, 3), SOLE, place((x, 0.105 - 0.012 * k, -0.07 - 0.022 * k), rot=(-0.5, 0, 0)))
    return p


def build():
    parts = [head(), torso()]
    for side, s in (('l', -1), ('r', 1)):
        parts += [upper_arm(f'upperarm_{side}', s), forearm(f'forearm_{side}', s), thigh(f'thigh_{side}'), shin(f'shin_{side}'),
                  foot(f'foot_{side}')]
    return parts


if __name__ == '__main__':
    run('macho', F, build)
