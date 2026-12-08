"""The viking, designed afresh as a game character (issue #206), writes assets/models/viking.glb.

Run it with the `bpy` 4.2 module from PyPI (Python 3.11), or with Blender 4.2:

    python tools/blender/chibi/viking.py [--previews DIR]          # after `pip install bpy==4.2.0`
    blender --background --python tools/blender/chibi/viking.py -- [--previews DIR]

Design: a stocky chibi about 2.8 heads tall, the head a third of the height. What says "viking" from the match camera,
which sees him from behind and small: the horned steel helmet and the round red-and-cream shield on his back; from the
front, the big ginger beard with its two plaits over a blue tunic, and the fur mantle and boot cuffs. The colors are the
viking's own (src/game/characters.ts).

The arms bend at the elbow (upper arm, forearm and fist) and the legs at the knee, each limb thicker at the muscle
and swelling at the joint. To keep him cheap to draw (issue #173: at most 14 draw calls and 23,598 triangles):
everything that only moves with the body (belt, buckle, shield, mantle, strap, the whole head) is one mesh with the
torso; parts that never bend are coarse, and the detail goes to the head, which is seen up close on the team select.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import (  # noqa: E402
    TAU, Part, aim, box, curve, disc, ellipsoid, export, fringe, jitter, lathe, marker, place, render_previews, report,
    reset, ring, tube, turn, v,
)

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(HERE, '..', '..', '..'))
OUT = os.path.join(REPO, 'assets', 'models', 'viking.glb')

# ---- Colors (src/game/characters.ts), and a few of the viking's own ------------------------------------------------

TUNIC = '#3f6fb5'
TUNIC_DARK = '#2f5590'
TROUSERS = '#5a4632'
SKIN = '#f2c9a0'
NOSE = '#eab08e'
BLUSH = '#f0a59a'
STEEL = '#a7adb4'
TRIM = '#f4ecd6'
HAIR = '#c9692b'
HAIR_DARK = '#a9521f'
BOOTS = '#4a3626'
SOLE = '#2a1c12'
FUR = '#b08a5a'
FUR_LIGHT = '#c9a578'
LEATHER = '#6a4529'
BRONZE = '#b0853f'
WOOD = '#8a5a32'
MADDER = '#b23a2c'
EYE = '#1e1712'
WHITE = '#ffffff'
WRAP = '#d8c8a4'

# ---- Proportions -----------------------------------------------------------------------------------------------------

HIPS = 0.40  # the torso's joint: the hips, which drop and lean as he crouches
KNEE = 0.20  # the knee, at the shin's top and the thigh's bottom
SPREAD = 0.10  # each leg's distance from the middle
SHOULDER = (0.235, 0.80, 0.0)  # the right shoulder; the left mirrors it
UPPER_ARM = 0.19  # shoulder to elbow
FOREARM = 0.215  # elbow to the grip in the fist
HEAD = (0.0, 1.10, 0.0)  # the middle of the head
HX, HY, HZ = 0.25, 0.235, 0.225  # the head's half width, height and depth

ELBOW_Y = SHOULDER[1] - UPPER_ARM
GRIP_Y = ELBOW_Y - FOREARM


def joints():
    sx, sy, sz = SHOULDER
    return {
        'head': HEAD,
        'torso': (0, HIPS, 0),
        'upperarm_l': (-sx, sy, sz),
        'upperarm_r': (sx, sy, sz),
        'forearm_l': (-sx, ELBOW_Y, sz),
        'forearm_r': (sx, ELBOW_Y, sz),
        'thigh_l': (-SPREAD, KNEE, 0),
        'thigh_r': (SPREAD, KNEE, 0),
        'shin_l': (-SPREAD, 0, 0),
        'shin_r': (SPREAD, 0, 0),
        'foot_l': (-SPREAD, 0, 0),
        'foot_r': (SPREAD, 0, 0),
    }


JOINTS = joints()
MARKERS = {'grip_l': (-SHOULDER[0], GRIP_Y, SHOULDER[2]), 'grip_r': (SHOULDER[0], GRIP_Y, SHOULDER[2])}


def part(name):
    return Part(name, JOINTS[name])


# ---- Head ------------------------------------------------------------------------------------------------------------


def face_z(x, y, lift=0.0):
    """How far in front (as -Z, absolute) the head's surface is at `x`, `y` (absolute), plus `lift`."""
    dx, dy = x / HX, (y - HEAD[1]) / HY
    return HEAD[2] - HZ * math.sqrt(max(0.0, 1 - dx * dx - dy * dy)) - lift


def on_face(x, y, lift=0.0):
    return v((x, y, face_z(x, y, lift)))


def skull(p):
    # Round and full in the cheeks: chibi heads are wide low down.
    def warp(q):
        t = (q.y) / HY  # -1 chin to 1 crown
        cheek = 1 + 0.06 * math.exp(-((t + 0.25) / 0.45) ** 2)
        return v((q.x * cheek, q.y, q.z * (1 + 0.03 * math.exp(-((t + 0.2) / 0.5) ** 2)))) + v(HEAD)

    verts, faces = ellipsoid(HX, HY, HZ, 32, 20)
    p.add(([warp(q) for q in verts], faces), SKIN)


def eyes(p):
    for s in (-1, 1):
        x, y = 0.085 * s, HEAD[1] - 0.012
        c = on_face(x, y, -0.004)
        normal = (c - v(HEAD)).normalized()
        # A tall dark oval with two shines: big, simple eyes that still read at icon size.
        p.add(ellipsoid(0.033, 0.044, 0.022, 14, 10), EYE, aim(c, normal, scale=(1, 1, 1)) @ place(rot=(math.pi / 2, 0, 0)))
        hi = on_face(x + 0.012 * s * 0 - 0.010, y + 0.018, -0.022)
        p.add(ellipsoid(0.011, 0.013, 0.006, 8, 6), WHITE, place(hi))
        lo = on_face(x + 0.012, y - 0.020, -0.020)
        p.add(ellipsoid(0.005, 0.005, 0.004, 6, 4), WHITE, place(lo))
        # A bushy ginger brow, raised at the outer end: cheerful, and thick enough to show under the helmet.
        brow = curve([on_face(0.04 * s, y + 0.062, -0.006), on_face(0.088 * s, y + 0.074, -0.008), on_face(0.135 * s, y + 0.066, -0.004)], 7)
        p.add(tube(brow, [0.014, 0.019, 0.021, 0.021, 0.019, 0.016, 0.011], 8, flat=0.75), HAIR_DARK)
        # Rosy cheeks.
        cheek = on_face(0.135 * s, HEAD[1] - 0.05, -0.006)
        p.add(ellipsoid(0.034, 0.022, 0.008, 12, 6), BLUSH, aim(cheek, (cheek - v(HEAD)).normalized()) @ place(rot=(math.pi / 2, 0, 0)))


def nose(p):
    c = on_face(0, HEAD[1] - 0.04, 0.012)
    p.add(ellipsoid(0.042, 0.036, 0.036, 16, 10), NOSE, place(c))


def mouth(p):
    # A wide open grin under the moustache, deep red.
    c = on_face(0, HEAD[1] - 0.115, -0.002)
    p.add(ellipsoid(0.045, 0.022, 0.012, 14, 6), '#7a2a22', place(c, rot=(0.25, 0, 0)))


def moustache(p):
    for s in (-1, 1):
        pts = [on_face(0.0, HEAD[1] - 0.072, 0.025), on_face(0.06 * s, HEAD[1] - 0.075, 0.03), on_face(0.12 * s, HEAD[1] - 0.10, 0.02),
               on_face(0.155 * s, HEAD[1] - 0.15, 0.012)]
        path = curve(pts, 9)
        radii = [0.024, 0.03, 0.032, 0.03, 0.027, 0.023, 0.018, 0.012, 0.004]
        p.add(tube(path, radii, 10, flat=0.75), HAIR)


def plait(p, top, bottom, lobes, width):
    """A braid: lobes leaning left and right in turn down a line, tied off with a bronze bead."""
    axis = bottom - top
    step = axis / lobes
    for i in range(lobes):
        c = top + step * (i + 0.5)
        lean = 0.35 if i % 2 == 0 else -0.35
        w = width * (1 - 0.25 * i / lobes)
        p.add(ellipsoid(w, step.length * 0.62, w * 0.8, 10, 6), HAIR if i % 2 == 0 else HAIR_DARK, aim(c, axis, roll=0) @ place(rot=(0, 0, lean)))
    p.add(ring(width * 0.75, width * 0.35, 6, 12), BRONZE, aim(bottom, axis), metal=True)
    p.add(ellipsoid(width * 0.55, width * 0.9, width * 0.55, 8, 6), HAIR, aim(bottom + axis.normalized() * width * 1.1, axis))


def beard(p):
    # One big mass from ear to ear round the jaw, full and rounded, hanging onto the chest.
    def warp(q):
        x, y, z = q
        # Push the middle forward and let it hang lower in the middle than at the sides.
        drop = 0.05 * math.exp(-(x / 0.09) ** 2) if y < 0 else 0
        return v((x * (1 + 0.15 * max(0, -y / 0.16)), y - drop, z - 0.02 * (1 - (x / 0.2) ** 2))) + v((0, HEAD[1] - 0.17, HEAD[2] - 0.085))

    verts, faces = ellipsoid(0.215, 0.15, 0.15, 24, 14, squash=2.2)
    p.add(([warp(q) for q in verts], faces), HAIR)
    # Sideburns from under the helmet down to the beard.
    for s in (-1, 1):
        path = curve([(0.225 * s, HEAD[1] + 0.07, -0.03), (0.245 * s, HEAD[1] - 0.03, -0.06), (0.21 * s, HEAD[1] - 0.13, -0.1)], 6)
        p.add(tube(path, [0.035, 0.045, 0.05, 0.05, 0.05, 0.045], 10, flat=0.7), HAIR)
    # Shaggy tufts along the beard's lower edge at the front, so its outline is ragged rather than a smooth egg.
    for i in range(7):
        a = -0.75 + 1.5 * i / 6
        x = 0.19 * math.sin(a)
        y = HEAD[1] - 0.3 - 0.03 * math.cos(a) * (1 + 0.4 * jitter(i))
        z = HEAD[2] - 0.085 - 0.13 * math.cos(a)
        p.add(ellipsoid(0.034, 0.06, 0.03, 8, 6), HAIR if i % 2 else HAIR_DARK, place((x, y, z), rot=(-0.25, 0, -a * 0.5)))
    # Two plaits hanging from the chin.
    for s in (-1, 1):
        top = v((0.065 * s, HEAD[1] - 0.3, HEAD[2] - 0.23))
        plait(p, top, top + v((0.015 * s, -0.15, -0.02)), 4, 0.034)


def hair(p):
    # Ginger hair over the back of the head: a shell set back from the skull shows only behind the face.
    p.add(ellipsoid(HX * 0.99, HY, HZ * 0.95, 24, 14), HAIR, place((0, HEAD[1], HEAD[2] + 0.025)))
    # Tufts poking out under the helmet's rim round the back and sides, down to the nape.
    p.add(fringe(HX * 1.0, HEAD[1] - 0.02, 8, 0.14, 0.07, 0.035, 0.022, start=-math.pi * 0.55, arc=math.pi * 1.1, seed=3), HAIR,
          place((0, 0, HEAD[2] + 0.03)))


CUT = 0.38  # where the helmet's rim is, as a share of the head's half height above its middle


def helmet(p):
    # The dome: a steel cap over the top of the head, cut level at the rim.
    rows = 12
    profile = []
    for i in range(rows + 1):
        t = i / rows
        ang = math.asin(CUT) + (math.pi / 2 - math.asin(CUT)) * t
        profile.append((math.sin(ang), math.cos(ang) if i < rows else 0.0))
    dome = [(HEAD[1] + (HY + 0.018) * y, r) for y, r in profile]
    dome = [(y, r * (HX + 0.018)) for y, r in dome]
    p.add(lathe(dome, 32, sz=(HZ + 0.018) / (HX + 0.018), warp=lambda q: q + v((0, 0, HEAD[2]))), STEEL, metal=True)
    # A bronze band round the rim, its rivets, and a ridge over the top.
    band_y = HEAD[1] + (HY + 0.018) * CUT
    p.add(ring(HX + 0.02, 0.022, 6, 32, flat=1.2), BRONZE, place((0, band_y, HEAD[2]), scale=(1, 1, (HZ + 0.02) / (HX + 0.02))), metal=True)
    for i in range(7):
        a = math.pi + (i - 3) * 0.42
        at = v(((HX + 0.04) * math.sin(a), band_y, HEAD[2] + (HZ + 0.04) * math.cos(a)))
        p.add(ellipsoid(0.012, 0.012, 0.012, 8, 5), STEEL, place(at), metal=True)
    ridge = [v((0, HEAD[1] + (HY + 0.02) * math.sin(a), HEAD[2] - (HZ + 0.02) * math.cos(a))) for a in [math.asin(CUT) + (math.pi - 2 * math.asin(CUT)) * i / 10 for i in range(11)]]
    p.add(tube(ridge, [0.016] * 11, 6, flat=0.8, up=v((1, 0, 0))), BRONZE, metal=True)
    # Big cream horns, out from the sides then up and a little forward: the silhouette that names him.
    for s in (-1, 1):
        base = v((0.2 * s, HEAD[1] + 0.135, HEAD[2] + 0.0))
        path = curve([base, base + v((0.11 * s, 0.03, -0.005)), base + v((0.2 * s, 0.11, -0.02)), base + v((0.215 * s, 0.215, -0.04))], 12)
        radii = [0.062 * (1 - i / 11) ** 0.8 + 0.003 for i in range(12)]
        p.add(tube(path, radii, 12), TRIM)
        p.add(ring(0.058, 0.018, 6, 14), BRONZE, aim(path[1], path[2] - path[0]), metal=True)


def head():
    p = part('head')
    skull(p)
    hair(p)
    helmet(p)
    eyes(p)
    nose(p)
    mouth(p)
    beard(p)
    moustache(p)
    return p


# ---- Torso, with everything that moves only with it -----------------------------------------------------------------


def body_profile():
    """The tunic's outline, (height, half width), from the hem up to the neck."""
    return [(0.33, 0.205), (0.36, 0.222), (0.42, 0.236), (0.50, 0.245), (0.58, 0.24), (0.66, 0.222), (0.73, 0.19), (0.79, 0.14),
            (0.84, 0.08), (0.86, 0.0)]


DEPTH = 0.86  # the torso's depth against its width


def belly(q):
    # A round belly pushes the front out below the chest.
    t = math.exp(-((q.y - 0.52) / 0.12) ** 2)
    return v((q.x, q.y, q.z * (1 + 0.12 * t) if q.z < 0 else q.z))


def half_width(y):
    prof = body_profile()
    for (y0, r0), (y1, r1) in zip(prof, prof[1:]):
        if y0 <= y <= y1:
            return r0 + (r1 - r0) * (y - y0) / (y1 - y0)
    return prof[-1][1]


def torso():
    p = part('torso')
    bottom = [(0.33, 0.0)] + body_profile()
    p.add(lathe(bottom, 18, sz=DEPTH, warp=belly, phase=math.pi / 18), TUNIC)
    # The tunic's skirt, flaring over the thighs, edged in cream.
    skirt = [(0.27, 0.0), (0.27, 0.225), (0.30, 0.238), (0.36, 0.232), (0.44, 0.236), (0.44, 0.0)]
    p.add(lathe(skirt, 18, sz=DEPTH * 1.04, warp=belly, phase=math.pi / 18), TUNIC_DARK)
    p.add(ring(0.232, 0.013, 5, 18, flat=1.0), TRIM, place((0, 0.282, 0), scale=(1, 1, DEPTH * 1.04)))
    # The belt and its big bronze buckle.
    belt_y = 0.455
    w = half_width(belt_y) + 0.006
    p.add(lathe([(belt_y - 0.03, w), (belt_y + 0.03, w)], 18, sz=DEPTH * 1.08, phase=math.pi / 18), LEATHER, smooth=False)
    front = -w * DEPTH * 1.08 * 1.06
    p.add(box(0.1, 0.075, 0.025), BRONZE, place((0, belt_y, front)), metal=True, smooth=False)
    p.add(box(0.06, 0.035, 0.03), LEATHER, place((0, belt_y, front - 0.002)), smooth=False)
    # A pouch on the belt at the left hip.
    p.add(ellipsoid(0.05, 0.055, 0.03, 10, 6, squash=2.6), LEATHER, place((-0.17, belt_y - 0.05, -0.12), rot=(0, 0.75, 0)))
    # The fur mantle over the shoulders, shaggy along its lower edge.
    mantle = [(0.70, 0.0), (0.70, 0.215), (0.76, 0.215), (0.82, 0.18), (0.87, 0.12), (0.88, 0.0)]
    p.add(lathe(mantle, 16, sz=DEPTH * 1.08, phase=math.pi / 16), FUR)
    p.add(fringe(0.215, 0.73, 14, 0.08, 0.04, 0.03, 0.022, seed=11), FUR_LIGHT, place(scale=(1, 1, DEPTH * 1.08)))
    # A leather strap from the right shoulder to the left hip, holding the shield on his back.
    strap = []
    for i in range(9):
        t = i / 8
        y = 0.76 - 0.28 * t
        x = 0.15 - 0.32 * t
        r = half_width(y)
        z = -math.sqrt(max(0.0, 1 - (x / (r + 0.012)) ** 2)) * (r + 0.012) * DEPTH * (1 + 0.12 * math.exp(-((y - 0.52) / 0.12) ** 2))
        strap.append(v((x, y, z - 0.006)))
    p.add(tube(strap, [0.022] * 9, 4, flat=0.25, up=v((0, 0, -1))), LEATHER, smooth=False)
    shield(p)
    return p


def shield(p):
    """The round shield slung on his back: four red and cream boards, a wooden rim and a steel boss."""
    c, tilt = v((0.0, 0.57, 0.245)), -0.12
    at = place(c, rot=(tilt, 0, 0))
    for i in range(4):
        p.add(disc(0.2, 0.026, 24, start=i * TAU / 4 + math.pi / 4, arc=TAU / 4), MADDER if i % 2 == 0 else TRIM, at, smooth=False)
    p.add(ring(0.2, 0.018, 6, 24), WOOD, at @ place(rot=(math.pi / 2, 0, 0)))
    boss = [(0.0, 0.07), (0.03, 0.065), (0.05, 0.045), (0.06, 0.0)]
    p.add(lathe(boss, 14), STEEL, at @ place((0, 0, 0.012), rot=(math.pi / 2, 0, 0)), metal=True)


# ---- Arms ------------------------------------------------------------------------------------------------------------


def upper_arm(name, s):
    p = part(name)
    sx, sy, sz = JOINTS[name]
    # The sleeve: a round shoulder swelling into the arm and ending in a cream cuff above the elbow.
    sleeve = [(0.045, 0.0), (0.03, 0.06), (0.0, 0.082), (-0.05, 0.08), (-0.1, 0.068), (-0.12, 0.066), (-0.12, 0.0)]
    p.add(lathe([(sy + y, r) for y, r in sleeve], 14, warp=lambda q: q + v((sx, 0, sz))), TUNIC)
    p.add(ring(0.066, 0.012, 5, 14), TRIM, place((sx, sy - 0.115, sz)))
    # The bare arm below, with the elbow swelling at its end.
    arm = [(-0.1, 0.0), (-0.1, 0.056), (-0.15, 0.054), (-0.185, 0.058), (-0.2, 0.058), (-0.23, 0.04), (-0.245, 0.0)]
    p.add(lathe([(sy + y, r) for y, r in arm], 12, warp=lambda q: q + v((sx, 0, sz))), SKIN)
    return p


def forearm(name, s):
    p = part(name)
    ex, ey, ez = JOINTS[name]
    # The forearm swells just below the elbow and narrows to the wrist; a leather bracer with a bronze band covers it.
    arm = [(0.045, 0.0), (0.03, 0.045), (0.0, 0.056), (-0.05, 0.064), (-0.1, 0.055), (-0.16, 0.042), (-0.17, 0.0)]
    p.add(lathe([(ey + y, r) for y, r in arm], 12, warp=lambda q: q + v((ex, 0, ez))), SKIN)
    bracer = [(-0.165, 0.0), (-0.165, 0.05), (-0.13, 0.058), (-0.07, 0.066), (-0.065, 0.06), (-0.065, 0.0)]
    p.add(lathe([(ey + y, r) for y, r in bracer], 12, warp=lambda q: q + v((ex, 0, ez))), LEATHER)
    p.add(ring(0.06, 0.009, 4, 12), TRIM, place((ex, ey - 0.12, ez)))
    fist(p, v((ex, ey - FOREARM, ez)), s)
    return p


def fist(p, grip, s):
    """
    A closed fist round `grip`, made to hold the baton: the hole it would hold a stick through runs front to back when
    the arm hangs, so up and down when the arm is held out. The knuckles face out, the thumb wraps the front.
    """
    p.add(ellipsoid(0.05, 0.058, 0.048, 14, 10, squash=2.6), SKIN, place(grip + v((0.008 * s, 0, 0))))
    # Knuckles in a row down the outer side.
    for i in range(4):
        y = 0.032 - 0.021 * i
        p.add(ellipsoid(0.017, 0.013, 0.02, 8, 5), SKIN, place(grip + v((0.052 * s, y, -0.004))))
    # The thumb over the front.
    thumb = curve([grip + v((-0.035 * s, 0.03, -0.02)), grip + v((-0.02 * s, 0.02, -0.05)), grip + v((0.02 * s, 0.012, -0.052))], 5)
    p.add(tube(thumb, [0.019, 0.02, 0.019, 0.017, 0.012], 8), SKIN)


# ---- Legs ------------------------------------------------------------------------------------------------------------


def thigh(name):
    p = part(name)
    x = JOINTS[name][0]
    # Thick at the top, swelling again at the knee.
    prof = [(-0.04, 0.0), (-0.03, 0.05), (0.0, 0.072), (0.06, 0.078), (0.13, 0.088), (0.2, 0.09), (0.23, 0.0)]
    p.add(lathe([(KNEE + y, r) for y, r in prof], 10, warp=lambda q: q + v((x, 0, 0))), TROUSERS)
    return p


def shin(name):
    p = part(name)
    x = JOINTS[name][0]
    # The calf bulges at the back; leg wraps from the boot cuff to below the knee.
    prof = [(0.02, 0.0), (0.03, 0.05), (0.09, 0.064), (0.14, 0.066), (0.19, 0.07), (0.22, 0.062), (0.245, 0.0)]
    p.add(lathe([(y, r) for y, r in prof], 10, warp=lambda q: q + v((x, 0, 0.008 if q.z > 0 else 0))), TROUSERS)
    for i in range(3):
        y = 0.08 + 0.045 * i
        p.add(ring(0.066, 0.011, 4, 10, flat=1.0), WRAP, place((x, y, 0), rot=(0.25 if i % 2 else -0.25, 0, 0)))
    return p


def foot(name):
    p = part(name)
    x = JOINTS[name][0]
    # A chunky round-toed boot.
    boot = ellipsoid(0.07, 0.06, 0.115, 12, 8, squash=2.4)
    p.add(boot, BOOTS, place((x, 0.055, -0.035)))
    p.add(ellipsoid(0.072, 0.02, 0.118, 12, 4, squash=3.0), SOLE, place((x, 0.016, -0.035)), smooth=False)
    shaft = [(0.05, 0.0), (0.05, 0.068), (0.12, 0.072), (0.12, 0.0)]
    p.add(lathe(shaft, 10), BOOTS, place((x, 0, 0)))
    # Its fur cuff.
    p.add(fringe(0.076, 0.14, 7, 0.05, 0.025, 0.018, 0.018, seed=21 if x > 0 else 37), FUR_LIGHT, place((x, 0, 0)))
    return p


# ---- The whole model ---------------------------------------------------------------------------------------------------


def model():
    reset()
    parts = [head(), torso()]
    for side, s in (('l', -1), ('r', 1)):
        parts += [upper_arm(f'upperarm_{side}', s), forearm(f'forearm_{side}', s), thigh(f'thigh_{side}'), shin(f'shin_{side}'),
                  foot(f'foot_{side}')]
    objects = [p.build() for p in parts]
    objects += [marker(name, at) for name, at in MARKERS.items()]
    return objects


def pose_for_previews(objects):
    """Stands him relaxed for the previews: arms a little out and bent at the elbow, so the joints show."""
    by_name = {o.name: o for o in objects}
    for side, s in (('l', -1), ('r', 1)):
        shoulder = JOINTS[f'upperarm_{side}']
        elbow_rest = JOINTS[f'forearm_{side}']
        # The forearm bends first about its elbow, then the whole arm swings out from the shoulder.
        turn(by_name[f'forearm_{side}'], elbow_rest, (0.55, 0, 0))
        turn(by_name[f'grip_{side}'], elbow_rest, (0.55, 0, 0))
        for n in (f'upperarm_{side}', f'forearm_{side}', f'grip_{side}'):
            turn(by_name[n], shoulder, (0.15, 0, 0.32 * s))


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    objects = model()
    export(objects, OUT)
    report(objects)
    print(f'wrote {OUT}')
    if '--previews' in argv:
        pose_for_previews(objects)
        hy = HEAD[1]
        render_previews(argv[argv.index('--previews') + 1], 'viking', {
            'front': ((0, 0.8, -3.6), (0, 0.74, 0), 50),
            'three-quarter': ((2.2, 1.25, -2.7), (0, 0.74, 0), 50),
            'back': ((-1.4, 1.3, 3.0), (0, 0.74, 0), 50),
            'face': ((0.3, hy + 0.06, -1.2), (0, hy - 0.06, 0), 50),
        })


if __name__ == '__main__':
    main()
