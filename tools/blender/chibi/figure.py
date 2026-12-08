"""The chibi body the redesigned characters share (issues #201, #206): proportions, head, face, limbs, fists and shoes.

A character script sets its `Figure` (its proportions) and its colors, builds each part from the pieces here, adds
its own clothes and motifs, and hands the parts to `run`. The viking (viking.py) was the first of the design and keeps
its own copies of these, so that its approved model stays exactly as it is.

Everything is in the game's frame (metres, Y up, feet at the origin, facing -Z, the character's right +X): see kit.py.
"""

import math
import os
import sys
from dataclasses import dataclass

from kit import (
    TAU, Part, aim, curve, disc, ellipsoid, export, lathe, marker, place, render_previews, report, reset, ring, tube, turn, v,
)

REPO = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))

EYE = '#1e1712'
WHITE = '#ffffff'
MOUTH = '#8a3a30'


@dataclass(frozen=True)
class Figure:
    """
    A character's proportions: the hips (the torso's joint), the knee's height, each leg's distance from the middle,
    the right shoulder (the left mirrors it), the upper arm (shoulder to elbow) and forearm (elbow to grip), the head's
    middle and its half width, height and depth, and how much fuller than that the cheeks are.
    """

    hips: float
    knee: float
    spread: float
    shoulder: tuple
    upper_arm: float
    forearm: float
    head: tuple
    hx: float
    hy: float
    hz: float
    cheeks: float = 0.06

    @property
    def elbow_y(self):
        return self.shoulder[1] - self.upper_arm

    @property
    def grip_y(self):
        return self.elbow_y - self.forearm

    def joints(self):
        sx, sy, sz = self.shoulder
        s = self.spread
        return {
            'head': self.head,
            'torso': (0, self.hips, 0),
            'upperarm_l': (-sx, sy, sz),
            'upperarm_r': (sx, sy, sz),
            'forearm_l': (-sx, self.elbow_y, sz),
            'forearm_r': (sx, self.elbow_y, sz),
            'thigh_l': (-s, self.knee, 0),
            'thigh_r': (s, self.knee, 0),
            'shin_l': (-s, 0, 0),
            'shin_r': (s, 0, 0),
            'foot_l': (-s, 0, 0),
            'foot_r': (s, 0, 0),
        }

    def markers(self):
        sx, _, sz = self.shoulder
        return {'grip_l': (-sx, self.grip_y, sz), 'grip_r': (sx, self.grip_y, sz)}

    def part(self, name):
        return Part(name, self.joints()[name])

    # ---- The face's surface ----

    def face_z(self, x, y, lift=0.0):
        """How far in front (as -Z) the head's surface is at `x`, `y` (absolute), `lift` further out."""
        dy = (y - self.head[1]) / self.hy
        dx = x / (self.hx * self.cheek(dy))
        return self.head[2] - self.hz * math.sqrt(max(0.0, 1 - dx * dx - dy * dy)) - lift

    def cheek(self, t):
        """How much wider than its ellipsoid the head is at `t` of its half height above its middle."""
        return 1 + self.cheeks * math.exp(-((t + 0.25) / 0.45) ** 2)

    def on_face(self, x, y, lift=0.0):
        """The point on the head's front at `x` and `y` above the head's middle, `lift` out from it."""
        y = self.head[1] + y
        return v((x, y, self.face_z(x, y, lift)))

    def normal(self, p):
        """The head's outward direction at `p`."""
        c = v(self.head)
        d = p - c
        return v((d.x / self.hx ** 2, d.y / self.hy ** 2, d.z / self.hz ** 2)).normalized()


class Trunk:
    """
    A torso's shape (issue #201, batch 2): `profile` is its outline, (height, half width) from the bottom up to the
    neck; its section is `depth` as deep as it is wide, an ellipse, or squarer with `squash` above 2.
    """

    def __init__(self, profile, depth, squash=2.0):
        self.profile = profile
        self.depth = depth
        self.squash = squash

    def half_width(self, y):
        prof = self.profile
        for (y0, r0), (y1, r1) in zip(prof, prof[1:]):
            if y0 <= y <= y1:
                return r0 + (r1 - r0) * (y - y0) / (y1 - y0)
        return prof[0][1] if y < prof[0][0] else 0.0

    def front(self, x, y, lift=0.0, sign=-1, scale=1.0):
        """The point on the torso's front (or with `sign` 1 its back) at `x`, `y`, `lift` out from it."""
        w = self.half_width(y) * scale
        t = min(1.0, abs(x) / w) if w > 0 else 1.0
        z = (1 - t ** self.squash) ** (1 / self.squash) * w * self.depth
        return v((x, y, sign * (z + lift)))

    def warp(self, q):
        """Squares off a lathe's round section to the torso's."""
        if self.squash == 2.0:
            return q
        r = math.hypot(q.x, q.z / self.depth)
        if r < 1e-9:
            return q
        a = math.atan2(q.x, q.z / self.depth)
        k = (abs(math.sin(a)) ** self.squash + abs(math.cos(a)) ** self.squash) ** (-1 / self.squash)
        return v((q.x * k, q.y, q.z * k))

    def shell(self, outline, sides, grow=1.0, phase=0.0):
        """A lathe through `outline` (height, half width) in the torso's section, `grow` times as big across."""
        return lathe(outline, sides, sx=grow, sz=self.depth * grow, warp=self.warp, phase=phase)


def flat_on(f, p, shape, color, at, scale=(1, 1, 1), roll=0.0):
    """Lays `shape` (made facing +Z, as for a disc) flat on the head's surface at `at`, facing out."""
    n = f.normal(at)
    p.add(shape, color, aim(at, n, roll=roll, scale=scale) @ place(rot=(math.pi / 2, 0, 0)))


# ---- Head ----------------------------------------------------------------------------------------------------------


def skull(f, p, skin):
    """The head, round and full in the cheeks: chibi heads are wide low down."""

    def warp(q):
        t = q.y / f.hy
        return v((q.x * f.cheek(t), q.y, q.z * (1 + 0.03 * math.exp(-((t + 0.2) / 0.5) ** 2)))) + v(f.head)

    verts, faces = ellipsoid(f.hx, f.hy, f.hz, 32, 20)
    p.add(([warp(q) for q in verts], faces), skin)


def ears(f, p, skin, y=-0.03, size=1.0):
    for s in (-1, 1):
        at = v((s * f.hx * 0.98, f.head[1] + y, f.head[2] + 0.01))
        p.add(ellipsoid(0.03 * size, 0.045 * size, 0.034 * size, 10, 6), skin, place(at, rot=(0, -0.3 * s, 0.15 * s)))


def eyes(f, p, x=0.085, y=-0.012, size=1.0):
    """Big tall dark ovals with two shines each: simple eyes that still read at icon size."""
    for s in (-1, 1):
        c = f.on_face(x * s, y, -0.004)
        n = f.normal(c)
        p.add(ellipsoid(0.033 * size, 0.044 * size, 0.022, 14, 10), EYE, aim(c, n) @ place(rot=(math.pi / 2, 0, 0)))
        p.add(ellipsoid(0.011 * size, 0.013 * size, 0.006, 8, 6), WHITE, place(f.on_face(x * s - 0.010 * size, y + 0.018 * size, -0.022)))
        p.add(ellipsoid(0.005 * size, 0.005 * size, 0.004, 6, 4), WHITE, place(f.on_face(x * s + 0.012 * size, y - 0.020 * size, -0.020)))


def brows(f, p, color, y=0.05, x=0.085, thick=1.0, tilt=0.0):
    """A soft brow over each eye, `tilt` raising its outer end."""
    for s in (-1, 1):
        pts = [f.on_face((x - 0.04) * s, y - 0.004 - tilt, -0.006), f.on_face(x * s, y + 0.006, -0.008), f.on_face((x + 0.045) * s, y + tilt, -0.005)]
        r = [0.009 * thick, 0.012 * thick, 0.013 * thick, 0.013 * thick, 0.012 * thick, 0.01 * thick, 0.007 * thick]
        p.add(tube(curve(pts, 7), r, 8, flat=0.7), color)


def cheeks(f, p, color, x=0.135, y=-0.05, size=1.0):
    for s in (-1, 1):
        c = f.on_face(x * s, y, -0.006)
        p.add(ellipsoid(0.032 * size, 0.021 * size, 0.008, 12, 6), color, aim(c, f.normal(c)) @ place(rot=(math.pi / 2, 0, 0)))


def nose(f, p, color, y=-0.04, size=1.0):
    p.add(ellipsoid(0.03 * size, 0.026 * size, 0.026 * size, 12, 8), color, place(f.on_face(0, y, 0.006 * size)))


def smile(f, p, y=-0.1, width=0.05, color=MOUTH, tongue='#e07a70', open_=True):
    """A smile: an open D-shaped grin with a tongue, or a curved line."""
    if open_:
        c = f.on_face(0, y, -0.004)
        flat_on(f, p, disc(width, 0.014, 16, start=math.pi / 2, arc=math.pi), color, c, scale=(1, 0.8, 1))
        t = f.on_face(0, y - width * 0.5, 0.002)
        flat_on(f, p, ellipsoid(width * 0.5, width * 0.25, 0.006, 10, 4), tongue, t)
        return
    pts = [f.on_face(-width, y + 0.012, -0.004), f.on_face(0, y - 0.006, -0.004), f.on_face(width, y + 0.012, -0.004)]
    p.add(tube(curve(pts, 7), [0.005, 0.007, 0.008, 0.008, 0.008, 0.007, 0.005], 6), color)


def cap(f, p, color, cut, tilt=0.35, grow=0.018, thick=0.03, sides=32, rows=12, center=(0, 0, 0), scale=(1, 1, 1), hang=False):
    """
    A cap of hair over the head, from its crown down to a hairline: `cut(a)` is the hairline's angle from the crown at
    the angle `a` round it (0 at the back, pi at the front, pi/2 the character's right). The crown leans `tilt` back.
    The cap's outside stands `grow` off the skull, or `grow(t, a)` at `t` of the way from crown to hairline, and it is
    `thick` deep, so it reads as a mass of hair, not paint. With `hang`, hair below the head's middle falls straight
    down instead of following the skull in under the jaw (`hang` between 0 and 1 for some of the way).
    """
    lift = grow if callable(grow) else (lambda t, a: grow)

    def point(lat, a, out):
        q = v((math.sin(lat) * math.sin(a), math.cos(lat), math.sin(lat) * math.cos(a)))
        q = v((q.x, q.y * math.cos(tilt) - q.z * math.sin(tilt), q.y * math.sin(tilt) + q.z * math.cos(tilt)))
        if hang and q.y < 0:
            across = math.hypot(q.x, q.z)
            if across > 1e-6:
                k = 1 + (1 / across - 1) * float(hang)
                q = v((q.x * k, q.y, q.z * k))
        return v((q.x * (f.hx + out) * scale[0], q.y * (f.hy + out) * scale[1], q.z * (f.hz + out) * scale[2])) + v(f.head) + v(center)

    verts, faces = [], []
    for inner in (False, True):
        out = lift(0, 0) - (thick if inner else 0)
        verts.append(point(0, 0, out))
        for i in range(1, rows + 1):
            for k in range(sides):
                a = TAU * k / sides
                t = i / rows
                out = lift(t, a) - (thick if inner else 0)
                verts.append(point(cut(a) * t, a, out))
    n = 1 + rows * sides

    def at(layer, i, k):
        return layer * n + (0 if i == 0 else 1 + (i - 1) * sides + k % sides)

    for layer in (0, 1):
        for k in range(sides):
            faces.append((at(layer, 0, 0), at(layer, 1, k), at(layer, 1, k + 1)))
        for i in range(1, rows):
            for k in range(sides):
                faces.append((at(layer, i, k), at(layer, i + 1, k), at(layer, i + 1, k + 1), at(layer, i, k + 1)))
    for k in range(sides):
        faces.append((at(0, rows, k), at(0, rows, k + 1), at(1, rows, k + 1), at(1, rows, k)))
    p.add((verts, faces), color)


def panel(surface, us, vs, thick, color, p, smooth=True, paint=None):
    """
    Cloth laid on a surface: `surface(u, w)` is a point on its front face for `u` across and `w` down, each in [0, 1]
    in `us` and `vs` steps; the cloth is `thick` deep behind it (toward +Z).
    """
    verts, faces = [], []
    for back in (0.0, thick):
        for j in range(vs + 1):
            for i in range(us + 1):
                verts.append(surface(i / us, j / vs) + v((0, 0, back)))
    n = (us + 1) * (vs + 1)

    def at(layer, i, j):
        return layer * n + j * (us + 1) + i

    for j in range(vs):
        for i in range(us):
            faces.append((at(0, i, j), at(0, i + 1, j), at(0, i + 1, j + 1), at(0, i, j + 1)))
            faces.append((at(1, i, j), at(1, i, j + 1), at(1, i + 1, j + 1), at(1, i + 1, j)))
    for j in range(vs):
        faces.append((at(0, 0, j), at(0, 0, j + 1), at(1, 0, j + 1), at(1, 0, j)))
        faces.append((at(0, us, j), at(1, us, j), at(1, us, j + 1), at(0, us, j + 1)))
    for i in range(us):
        faces.append((at(0, i, 0), at(1, i, 0), at(1, i + 1, 0), at(0, i + 1, 0)))
        faces.append((at(0, i, vs), at(0, i + 1, vs), at(1, i + 1, vs), at(1, i, vs)))
    p.add((verts, faces), color, smooth=smooth, paint=paint)


# ---- Limbs ---------------------------------------------------------------------------------------------------------


def turned(profile, joint, sides, color, p, sx=1.0, sz=1.0, warp=None, phase=0.0, smooth=True, paint=None):
    """A lathe through `profile` (heights relative to `joint`, radii) round the vertical through `joint`."""
    jx, jy, jz = joint

    def move(q):
        q = q + v((jx, 0, jz))
        return warp(q) if warp else q

    p.add(lathe([(jy + y, r) for y, r in profile], sides, sx=sx, sz=sz, warp=move, phase=phase), color, smooth=smooth, paint=paint)


def fist(p, grip, s, skin, size=1.0):
    """
    A closed fist round `grip`, made to hold the baton: the hole a stick would go through runs front to back when the
    arm hangs (up and down when the arm is held out). The back of the hand, on the outside, is smooth. The curled
    fingers wrap under the stick: a row of four from the index at the front to the little finger at the back, along
    the bottom, their tips tucked up on the inside. The thumb rises from a mound on the inside and lies across the
    front over the index finger. `s` is the side (+1 right, -1 left): the inside is toward -`s`, so the two mirror.
    """
    k = size

    def at(x, y, z):
        return grip + v((x * s * k, y * k, z * k))

    p.add(ellipsoid(0.05 * k, 0.056 * k, 0.05 * k, 14, 10, squash=2.4), skin, place(at(0.006, 0.006, 0.002)))
    # The fingers, front to back, each tilted so its tip end (the inside) rises into the palm.
    for x, y, z, rx, ry in ((-0.002, -0.036, -0.032, 0.037, 0.02), (0.0, -0.042, -0.01, 0.037, 0.019),
                            (0.0, -0.041, 0.012, 0.035, 0.018), (0.002, -0.036, 0.032, 0.03, 0.016)):
        p.add(ellipsoid(rx * k, ry * k, 0.0145 * k, 10, 6), skin, place(at(x, y, z), rot=(0, 0, -0.3 * s)))
    # The thumb's mound on the inside, and the thumb across the front.
    p.add(ellipsoid(0.022 * k, 0.03 * k, 0.026 * k, 8, 6), skin, place(at(-0.036, 0.01, -0.018), rot=(0.3, 0, 0)))
    thumb = curve([at(-0.042, 0.018, -0.004), at(-0.038, 0.004, -0.04), at(-0.008, -0.008, -0.056), at(0.018, -0.015, -0.05)], 6)
    p.add(tube(thumb, [r * k for r in (0.02, 0.021, 0.02, 0.018, 0.015, 0.012)], 8), skin)


def shoe(p, x, color, sole, size=1.0, toe=0.115, height=0.06, cuff=None):
    """A chunky round-toed shoe under the ankle at `x`, its sole darker; `cuff` the color of a top round the ankle."""
    k = size
    p.add(ellipsoid(0.068 * k, height * k, toe * k, 12, 8, squash=2.4), color, place((x, height * 0.9 * k, -0.035 * k)))
    p.add(ellipsoid(0.07 * k, 0.018 * k, (toe + 0.003) * k, 12, 4, squash=3.0), sole, place((x, 0.014 * k, -0.035 * k)), smooth=False)
    if cuff:
        p.add(ring(0.058 * k, 0.014 * k, 5, 10), cuff, place((x, height * 1.6 * k, 0.0)))


# ---- The whole model -----------------------------------------------------------------------------------------------


def assemble(f, parts):
    objects = [p.build() for p in parts]
    objects += [marker(name, at) for name, at in f.markers().items()]
    return objects


def pose_for_previews(f, objects):
    """Stands the model relaxed for the previews: arms a little out and bent at the elbow, so the joints show."""
    by_name = {o.name: o for o in objects}
    joints = f.joints()
    for side, s in (('l', -1), ('r', 1)):
        shoulder = joints[f'upperarm_{side}']
        elbow = joints[f'forearm_{side}']
        turn(by_name[f'forearm_{side}'], elbow, (0.55, 0, 0))
        turn(by_name[f'grip_{side}'], elbow, (0.55, 0, 0))
        for n in (f'upperarm_{side}', f'forearm_{side}', f'grip_{side}'):
            turn(by_name[n], shoulder, (0.15, 0, 0.32 * s))


def run(name, f, build):
    """
    Builds the model (`build()` resets the scene and returns its parts), writes assets/models/`name`.glb and reports
    its triangles; with `--previews DIR`, renders it from the front, three-quarters, the back and the face.
    """
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    reset()
    objects = assemble(f, build())
    out = os.path.join(REPO, 'assets', 'models', f'{name}.glb')
    export(objects, out)
    report(objects)
    print(f'wrote {out}')
    if '--previews' in argv:
        pose_for_previews(f, objects)
        top = f.head[1] + f.hy
        mid = top * 0.54
        hy = f.head[1]
        render_previews(argv[argv.index('--previews') + 1], name, {
            'front': ((0, mid + 0.06, -3.6 * top / 1.37), (0, mid, 0), 50),
            'three-quarter': ((2.2 * top / 1.37, mid + 0.5, -2.7 * top / 1.37), (0, mid, 0), 50),
            'back': ((-1.4 * top / 1.37, mid + 0.55, 3.0 * top / 1.37), (0, mid, 0), 50),
            'face': ((0.3, hy + 0.08, -1.35), (0, hy - 0.01, 0), 50),
        })
