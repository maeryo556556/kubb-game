"""Shared tools for the Blender-made thrower models (issue #197, #201): shapes, parts, export and previews.

Each character's script (tools/blender/<character>.py) builds its parts with these and calls `run`. Every model keeps
the parts the game's throwing animation moves (src/components/ThrowerModel.tsx) apart, one node each, named as in
`joints`. Each node's origin is the joint it turns about, and its mesh is modelled hanging from it at rest (arms
straight down, legs straight), so the game hangs each node from its own joint in place of the parts it builds in code.

Everything is modelled in the game's frame (metres, Y up, feet at the origin, facing -Z) and turned to Blender's
(Z up, facing +Y) only when the mesh is made, so that the exporter's Y-up conversion gives back the game's frame.
"""

import math
import os
import sys

import bpy  # first: bmesh and mathutils come with it when run as a module
import bmesh
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(os.path.join(HERE, '..', '..'))

# ---- Proportions, as src/components/thrower/rig.ts ----------------------------------------------------------------

LEG_R, LEG_LEN, LEG_SPREAD = 0.065, 0.55, 0.09
TORSO_BOTTOM, TORSO_H = LEG_LEN, 0.55
SHOULDER_Y = TORSO_BOTTOM + TORSO_H - 0.06
ARM_R, ARM_LEN, HAND = 0.045, 0.4, 0.06
R = 0.17  # head radius
HEAD_Y = TORSO_BOTTOM + TORSO_H + R
SHIN = 0.3
THIGH = LEG_LEN - SHIN
KNEE_R = LEG_R * (0.85 + 0.15 * SHIN / LEG_LEN)
# Half the torso's width at the shoulders, per body shape (rig.ts's HALF_WIDTH).
HALF_WIDTH = {'barrel': 0.22, 'block': 0.21, 'slim': 0.16, 'round': 0.24}

EYE = '#241a14'
WHITE = '#ffffff'
MOUTH = '#7a2e2e'
BLUSH = ('#f08c8c', 0.55)


def joints(half):
    """
    The joints the game moves, with where each turns about at rest, for a torso `half` m wide either side. "_l" is the
    character's left (-X), "_r" its right, throwing arm (+X).
    """
    shoulder_x = half + ARM_R
    return {
        'head': (0.0, HEAD_Y, 0.0),
        'torso': (0.0, TORSO_BOTTOM, 0.0),
        'arm_l': (-shoulder_x, SHOULDER_Y, 0.0),
        'arm_r': (shoulder_x, SHOULDER_Y, 0.0),
        'thigh_l': (-LEG_SPREAD, SHIN, 0.0),
        'thigh_r': (LEG_SPREAD, SHIN, 0.0),
        'shin_l': (-LEG_SPREAD, 0.0, 0.0),
        'shin_r': (LEG_SPREAD, 0.0, 0.0),
        'foot_l': (-LEG_SPREAD, 0.0, 0.0),
        'foot_r': (LEG_SPREAD, 0.0, 0.0),
    }


# The joints of the model being built: set by `run`.
JOINTS = joints(HALF_WIDTH['barrel'])

TAU = 2 * math.pi
v = Vector


def jitter(i):
    """A fixed pseudo-random number in [0, 1) for `i`, as lowPoly.tsx's, so jagged shapes match the code-built ones."""
    x = math.sin(i * 127.1 + 311.7) * 43758.5453
    return x - math.floor(x)


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def linear(hex_color):
    h = hex_color.lstrip('#')
    return tuple(srgb_to_linear(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))


def mix(a, b, t):
    """`a` toward `b` by `t`, mixed in linear light as three's Color.lerp does."""
    return tuple(x + (y - x) * t for x, y in zip(linear(a), linear(b)))


def place(at=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    """A transform as three's position / rotation (Euler XYZ) / scale on an object."""
    s = Matrix.Diagonal((*scale, 1))
    # three's 'XYZ' order turns about Z first, then Y, then X: mathutils calls that 'ZYX'.
    return Matrix.Translation(v(at)) @ Euler(rot, 'ZYX').to_matrix().to_4x4() @ s


# ---- Shapes, in the game's frame: (vertices, faces) as three's own geometries lay them out ---------------------------


def sphere(radius, w, h, phi0=0.0, phi_len=TAU, th0=0.0, th_len=math.pi):
    verts, faces, grid = [], [], []
    for iy in range(h + 1):
        row = []
        t = iy / h
        for ix in range(w + 1):
            u = ix / w
            ph, th = phi0 + u * phi_len, th0 + t * th_len
            verts.append(v((-radius * math.cos(ph) * math.sin(th), radius * math.cos(th), radius * math.sin(ph) * math.sin(th))))
            row.append(len(verts) - 1)
        grid.append(row)
    end = th0 + th_len
    for iy in range(h):
        for ix in range(w):
            a, b, c, d = grid[iy][ix + 1], grid[iy][ix], grid[iy + 1][ix], grid[iy + 1][ix + 1]
            if iy != 0 or th0 > 0:
                faces.append((a, b, d))
            if iy != h - 1 or end < math.pi:
                faces.append((b, c, d))
    return verts, faces


def cylinder(r_top, r_bottom, height, sides, open_ended=False, th0=0.0, th_len=TAU):
    verts, faces, grid = [], [], []
    for iy in range(2):
        row = []
        radius = r_top if iy == 0 else r_bottom
        for ix in range(sides + 1):
            th = th0 + ix / sides * th_len
            verts.append(v((radius * math.sin(th), height / 2 - iy * height, radius * math.cos(th))))
            row.append(len(verts) - 1)
        grid.append(row)
    for ix in range(sides):
        a, b, c, d = grid[0][ix], grid[1][ix], grid[1][ix + 1], grid[0][ix + 1]
        faces.append((a, b, c, d))
    if not open_ended:
        faces.append(tuple(reversed(grid[0][:sides] if th_len >= TAU else grid[0])))
        faces.append(tuple(grid[1][:sides] if th_len >= TAU else grid[1]))
    if th_len < TAU and not open_ended:
        # Close the wedge's two flat sides through the axis.
        top, bottom = v((0, height / 2, 0)), v((0, -height / 2, 0))
        verts += [top, bottom]
        t, b_ = len(verts) - 2, len(verts) - 1
        faces.append((t, b_, grid[1][0], grid[0][0]))
        faces.append((grid[0][-1], grid[1][-1], b_, t))
    return verts, faces


def torus(radius, tube_r, radial, tubular, arc=TAU):
    verts, faces = [], []
    for j in range(radial + 1):
        for i in range(tubular + 1):
            u, w = i / tubular * arc, j / radial * TAU
            verts.append(v(((radius + tube_r * math.cos(w)) * math.cos(u), (radius + tube_r * math.cos(w)) * math.sin(u), tube_r * math.sin(w))))
    for j in range(1, radial + 1):
        for i in range(1, tubular + 1):
            a = (tubular + 1) * j + i - 1
            b = (tubular + 1) * (j - 1) + i - 1
            c = (tubular + 1) * (j - 1) + i
            d = (tubular + 1) * j + i
            faces.append((a, b, c, d))
    return verts, faces


def slab(w, h, d, radius, seg=4):
    """A box `w` x `h` x `d` with its four upright edges rounded to `radius`: a band round a block torso."""
    x, z = w / 2 - radius, d / 2 - radius
    ring = []
    for cx, cz, start in ((x, z, 0), (-x, z, 1), (-x, -z, 2), (x, -z, 3)):
        for k in range(seg + 1):
            a = (start + k / seg) * math.pi / 2
            ring.append((cx + radius * math.cos(a), cz + radius * math.sin(a)))
    rows = [[v((px, y, pz)) for px, pz in ring] for y in (h / 2, -h / 2)]
    return loft(rows, caps=True)


def box(w, h, d):
    x, y, z = w / 2, h / 2, d / 2
    verts = [v((sx * x, sy * y, sz * z)) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return verts, faces


def loft(rows, around=False, caps=False):
    """As lowPoly.tsx's loft: a surface through rows of points, each loop anticlockwise seen from ahead."""
    n = len(rows[0])
    verts = [p.copy() for row in rows for p in row]
    faces = []
    at = lambda i, j: i * n + (j % n)
    for i in range(len(rows) if around else len(rows) - 1):
        nxt = (i + 1) % len(rows)
        for j in range(n):
            faces.append((at(i, j), at(i, j + 1), at(nxt, j + 1), at(nxt, j)))
    if caps:
        for i, flip in ((0, True), (len(rows) - 1, False)):
            ring = [at(i, j) for j in range(n)]
            faces.append(tuple(reversed(ring)) if flip else tuple(ring))
    return verts, faces


def sweep(path, section, up=v((0, 1, 0))):
    rows = []
    for i, p in enumerate(path):
        ahead = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        side = up.cross(ahead)
        if side.length_squared < 1e-12:
            side = v((1, 0, 0)).cross(ahead)
        side.normalize()
        top = ahead.cross(side)
        rows.append([p + side * s + top * u for s, u in section(i)])
    return loft(rows, caps=True)


def round_section(radius, sides):
    return [(radius * math.cos(TAU * k / sides), radius * math.sin(TAU * k / sides)) for k in range(sides)]


def tube(path, radii, sides, up=v((0, 1, 0))):
    # A radius of 0 would make a degenerate ring: a hair's breadth keeps the tip a point but the faces valid.
    return sweep(path, lambda i: round_section(max(radii[i], 1e-4), sides), up)


def bend(a, via, b, count, start=0.0, end=1.0):
    out = []
    for i in range(count):
        t = start + (end - start) * i / (count - 1)
        out.append(a * (1 - t) ** 2 + via * (2 * t * (1 - t)) + b * (t * t))
    return out


def fringe(radius, thickness, teeth, long, short, flare):
    rows = []
    for j in range(teeth * 2):
        ang = TAU * j / (teeth * 2)
        pt = lambda r_, y: v((r_ * math.sin(ang), y, r_ * math.cos(ang)))
        tip = j % 2 == 0
        hang = long * (0.75 + 0.25 * jitter(j)) if tip else short * (0.6 + 0.4 * jitter(j + 100))
        rows.append([
            pt(radius - thickness, 0),
            pt(radius + thickness * (0.4 + 0.3 * jitter(j + 200)), thickness * 0.6),
            pt(radius + (flare if tip else flare * 0.5), -hang),
        ])
    return loft(rows, around=True)


def taper(radius, count, fat=0.25):
    return [radius * (1 + fat * math.sin(math.pi * min(1, i / (count - 1) * 1.6))) * (1 - i / (count - 1)) ** 0.7 for i in range(count)]


# ---- Parts ----------------------------------------------------------------------------------------------------------

GAME_TO_BLENDER = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
MATERIALS = {}


def material(color, metal=False):
    rgb = color if isinstance(color, tuple) else linear(color)
    key = (tuple(round(c, 5) for c in rgb), metal)
    if key not in MATERIALS:
        m = bpy.data.materials.new(f"{'metal' if metal else 'matte'}_{len(MATERIALS)}")
        m.use_nodes = True
        bsdf = m.node_tree.nodes['Principled BSDF']
        bsdf.inputs['Base Color'].default_value = (*rgb, 1)
        bsdf.inputs['Metallic'].default_value = 0.4 if metal else 0.0
        bsdf.inputs['Roughness'].default_value = 0.5 if metal else 0.85
        MATERIALS[key] = m
    return MATERIALS[key]


class Part:
    """One joint's mesh, in the joint's frame: shapes are placed in the model's frame and moved to the joint's."""

    def __init__(self, name):
        self.name = name
        self.to_local = Matrix.Translation(-v(JOINTS[name]))
        self.bm = bmesh.new()
        self.materials = []

    def at(self, *args, **kwargs):
        """A transform as `place`, from the joint: for shapes modelled about it."""
        return Matrix.Translation(v(JOINTS[self.name])) @ place(*args, **kwargs)

    def add(self, shape, color, at=Matrix(), smooth=True, metal=False, bevel=0.0, sharp=math.radians(55)):
        """
        Adds `shape` placed by `at`. A smooth shape is smooth-shaded but for edges sharper than `sharp`, which are
        first bevelled by `bevel` m if given, so that its hard edges catch the light rounded; a hard shape is faceted.
        """
        verts, faces = shape
        tmp = bmesh.new()
        bv = [tmp.verts.new(p) for p in verts]
        for f in faces:
            idx = list(dict.fromkeys(f))
            if len(idx) >= 3:
                try:
                    tmp.faces.new([bv[i] for i in idx])
                except ValueError:
                    pass  # a face already there, where a pole closes
        bmesh.ops.remove_doubles(tmp, verts=tmp.verts, dist=1e-6)
        bmesh.ops.delete(tmp, geom=[e for e in tmp.edges if not e.link_faces], context='EDGES')
        # Faces turned outward, whichever way round each shape was laid out.
        bmesh.ops.recalc_face_normals(tmp, faces=tmp.faces)
        tmp.normal_update()
        if bevel > 0:
            edges = [e for e in tmp.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > sharp]
            if edges:
                bmesh.ops.bevel(tmp, geom=edges, offset=bevel, segments=2, profile=0.5, affect='EDGES', clamp_overlap=True)
        bmesh.ops.transform(tmp, matrix=self.to_local @ at, verts=tmp.verts)
        if at.determinant() < 0:
            bmesh.ops.reverse_faces(tmp, faces=tmp.faces)
        tmp.normal_update()
        mat = material(color, metal)
        if mat not in self.materials:
            self.materials.append(mat)
        index = self.materials.index(mat)
        for f in tmp.faces:
            f.material_index = index
            f.smooth = smooth
        for e in tmp.edges:
            e.smooth = smooth and not (len(e.link_faces) == 2 and e.calc_face_angle(0) > sharp)
        mesh = bpy.data.meshes.new('tmp')
        tmp.to_mesh(mesh)
        tmp.free()
        self.bm.from_mesh(mesh)
        bpy.data.meshes.remove(mesh)

    def build(self):
        bmesh.ops.transform(self.bm, matrix=GAME_TO_BLENDER, verts=self.bm.verts)
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        for m in self.materials:
            mesh.materials.append(m)
        obj = bpy.data.objects.new(self.name, mesh)
        obj.location = GAME_TO_BLENDER @ v(JOINTS[self.name])
        bpy.context.scene.collection.objects.link(obj)
        return obj

# ---- Pieces several characters share ---------------------------------------------------------------------------------


def on_face(x, y, lift=0.0):
    """How far forward (-Z) of the head's middle its surface is at (x, y), and `lift` m off it."""
    return -math.sqrt(max(0.0, R * R - x * x - y * y)) - lift


def tuft(a, via, b, radius, sides=8, count=9):
    """A lock of hair from `a` bending through `via` to a point at `b`."""
    return tube(bend(a, via, b, count), taper(radius, count), sides)


def face(p, at, skin, brows=None, mouth=True, nose=True, blush=True, brow_tilt=-0.12):
    """
    The face most characters share, as Face.tsx draws it: eyes with a glint, rosy cheeks, a nose, a smile, and brows in
    `brows`' color if given. `at` places a shape about the head's middle.
    """
    ex, ey = R * 0.36, R * 0.1
    for side in (-1, 1):
        p.add(sphere(R * 0.12, 12, 8), EYE, at((side * ex, ey, on_face(ex, ey, 0.004)), scale=(1, 1.3, 0.7)))
        p.add(sphere(R * 0.035, 6, 4), WHITE, at((side * ex + R * 0.04, ey + R * 0.05, on_face(ex, ey, 0.018))))
        if blush:
            p.add(sphere(R * 0.17, 10, 8), mix(skin, BLUSH[0], BLUSH[1]),
                  at((side * R * 0.58, -R * 0.18, on_face(R * 0.58, -R * 0.18, -0.006)), scale=(1, 0.7, 0.4)))
        if brows:
            by = ey + R * 0.32
            p.add(box(R * 0.32, R * 0.07, R * 0.06), brows, at((side * ex, by, on_face(ex, by, 0.006)), (0, 0, side * brow_tilt)),
                  bevel=R * 0.02)
    if nose:
        p.add(sphere(R * 0.14, 12, 8), skin, at((0, -R * 0.08, on_face(0, -R * 0.08, -0.01))))
    if mouth:
        p.add(torus(R * 0.2, R * 0.035, 6, 12, math.pi), MOUTH, at((0, -R * 0.35, on_face(0, -R * 0.35, 0.004)), (-0.35, 0, math.pi)))


def ears(p, at, skin):
    """Ears either side of the head."""
    for side in (-1, 1):
        p.add(sphere(R * 0.24, 12, 8), skin, at((side * R * 0.97, -R * 0.04, R * 0.02), scale=(0.45, 1, 0.7)))


LIMB = 16


def arm_radius(along):
    """The arm's radius `along` of the way down it: it tapers to the wrist."""
    return ARM_R * (1 - 0.15 * along)


def arm_base(p, sleeve, skin, sleeve_to=1.0):
    """
    An arm hanging from its shoulder: a rounded shoulder and the sleeve in `sleeve` down `sleeve_to` of the arm, the
    bare forearm in `skin` below it, and the hand.
    """
    p.add(sphere(ARM_R * 1.15, 16, 10), sleeve, p.at())
    down = ARM_LEN * sleeve_to
    p.add(cylinder(ARM_R, arm_radius(sleeve_to), down, LIMB, True), sleeve, p.at((0, -down / 2, 0)))
    if sleeve_to < 1:
        p.add(cylinder(arm_radius(sleeve_to) * 0.97, arm_radius(1) * 0.97, ARM_LEN - down, LIMB, True), skin,
              p.at((0, -(down + ARM_LEN) / 2, 0)))
    p.add(sphere(HAND, 16, 12), skin, p.at((0, -ARM_LEN, 0)))


def arm_ring(p, along, color, height=0.02, grow=1.12, bevel=0.004, metal=False):
    """A ring round an arm, `along` of the way down it: a cuff, a bracelet, a watch strap."""
    radius = arm_radius(along) * grow
    p.add(cylinder(radius, radius, height, LIMB), color, p.at((0, -ARM_LEN * along, 0)), bevel=bevel, metal=metal)


def rolled_sleeve(p, cuff, along=0.58):
    """A sleeve rolled up to `along` of the arm: two soft rolls of cloth round it, as clothes.tsx's RolledSleeve."""
    radius = arm_radius(along)
    for lift in (0.022, 0.0):
        p.add(torus(radius * 1.12, 0.016, 8, LIMB), cuff, p.at((0, -ARM_LEN * along + lift, 0), (math.pi / 2, 0, 0)))


def thigh(name, color):
    p = Part(name)
    p.add(cylinder(LEG_R, KNEE_R, THIGH, LIMB, True), color, p.at((0, THIGH / 2, 0)))
    return p


def shin(name, color):
    """The shin from the ankle up to the knee, and the knee: returns the part for what is worn on it."""
    p = Part(name)
    p.add(cylinder(KNEE_R, LEG_R * 0.85, SHIN, LIMB, True), color, p.at((0, SHIN / 2, 0)))
    p.add(sphere(KNEE_R, 16, 10), color, p.at((0, SHIN, 0)))
    return p


def leg_radius(y):
    """The shin's radius at height `y` above the ankle."""
    return LEG_R * 0.85 + (KNEE_R - LEG_R * 0.85) * y / SHIN


def leg_ring(p, y, height, color, grow=1.0, out=0.004, bevel=0.004):
    """A ring round the shin at height `y`: a turn-up, a sock, a boot's leg."""
    radius = lambda h: leg_radius(h) * grow + out
    p.add(cylinder(radius(y + height / 2), radius(y - height / 2), height, LIMB), color, p.at((0, y, 0)), bevel=bevel)


# A shoe's shape from heel to toe: where along (z), how high its upper starts, how wide and how tall it is.
LOW_SHOE = [
    (0.055, 0.016, 0.04, 0.05),
    (0.025, 0.016, 0.05, 0.064),
    (-0.025, 0.016, 0.055, 0.06),
    (-0.075, 0.016, 0.055, 0.044),
    (-0.11, 0.016, 0.047, 0.032),
    (-0.133, 0.016, 0.03, 0.02),
    (-0.142, 0.016, 0.01, 0.008),
]


def shoe(name, color, sole, profile=LOW_SHOE, sole_h=0.016):
    """A shoe, toe forward, rounded over the top, on a sole of its own color: returns the part for more on it."""
    p = Part(name)
    at = p.at()
    path = [v((0, 0, z)) for z, _, _, _ in profile]

    def upper(i):
        _, y, wide, high = profile[i]
        return [(wide * math.cos(math.pi * k / 12), y + high * math.sin(math.pi * k / 12) ** 0.7) for k in range(13)]

    def sole_section(i):
        wide = max(profile[i][2], 0.014) + 0.005
        return [(wide, 0.0), (wide, sole_h), (-wide, sole_h), (-wide, 0.0)]

    p.add(sweep(path, upper), color, at)
    ends = [path[0] + v((0, 0, 0.006))] + path[1:-1] + [path[-1] - v((0, 0, 0.006))]
    p.add(sweep(ends, sole_section), sole, at, bevel=0.004)
    return p


# ---- Torsos, by body shape: the shape, and where its surface is --------------------------------------------------------

ROUND = 28
# How far a block torso's edges are rounded.
BLOCK_BEVEL = 0.035
# How much of its width a rounded torso is deep, front to back.
DEPTH = {'barrel': 0.8, 'slim': 1.0, 'round': 0.85}


def torso_shape(p, body, half, color):
    """The torso's own shape for `body`, as ThrowerModel's Torso, rounder, its hard edges bevelled."""
    mid = TORSO_BOTTOM + TORSO_H / 2
    if body == 'barrel':
        p.add(cylinder(half * 0.9, half * 1.15, TORSO_H, ROUND), color, place((0, mid, 0), scale=(1, 1, DEPTH[body])), bevel=0.03)
    elif body == 'slim':
        p.add(cylinder(half, half * 0.8, TORSO_H, ROUND), color, place((0, mid, 0)), bevel=0.03)
    elif body == 'block':
        p.add(box(half * 2, TORSO_H, 0.26), color, place((0, mid, 0)), bevel=BLOCK_BEVEL)
    else:
        p.add(sphere(half, 32, 22), color, place((0, mid, 0), scale=(1, TORSO_H / (2 * half), DEPTH[body])))


def girth(body, half, y):
    """Half the torso's width at height `y`."""
    t = min(1.0, max(0.0, (y - TORSO_BOTTOM) / TORSO_H))
    if body == 'barrel':
        return half * (1.15 - 0.25 * t)
    if body == 'slim':
        return half * (0.8 + 0.2 * t)
    if body == 'block':
        return half
    u = 2 * t - 1
    return half * math.sqrt(max(0.0, 1 - u * u))


def front(body, half, x, y):
    """How far in front of the axis (a positive distance) the torso's surface is, `x` m to the side, at height `y`."""
    if body == 'block':
        return 0.13
    r = girth(body, half, y)
    return DEPTH[body] * math.sqrt(max(0.0, r * r - x * x))


def on_torso(body, half, x, y, lift=0.0, back=False):
    """A frame lying flat on the front (or the back) of the torso at (x, y), `lift` m off it, its -Z facing out."""
    step = 0.01
    lean = math.atan2(front(body, half, x, y - step) - front(body, half, x, y + step), 2 * step)
    z = front(body, half, x, y) + lift
    if back:
        return place((x, y, z), (-lean, math.pi, 0))
    return place((x, y, -z), (lean, 0, 0))


def band(p, body, half, y, height, color, out=0.006, bevel=0.004, metal=False):
    """A ring round the torso at `y`, `height` tall, standing `out` m off it: a belt, a waistband, a stripe."""
    if body == 'block':
        p.add(slab(half * 2 + out * 2, height, 0.26 + out * 2, BLOCK_BEVEL + out), color, place((0, y, 0)), bevel=bevel, metal=metal)
        return
    top, bottom = girth(body, half, y + height / 2) + out, girth(body, half, y - height / 2) + out
    p.add(cylinder(top, bottom, height, ROUND), color, place((0, y, 0), scale=(1, 1, DEPTH[body])), bevel=bevel, metal=metal)


def neck_band(p, color):
    """A ring round the neck, where the head sits on the torso."""
    p.add(cylinder(0.1, 0.112, 0.036, ROUND), color, place((0, TORSO_BOTTOM + TORSO_H + 0.012, 0)), bevel=0.006)


def bar(a, b, thickness):
    """A square bar from `a` to `b`, in place: for `add` with no further transform."""
    a, b = v(a), v(b)
    along = b - a
    turn = v((0, 1, 0)).rotation_difference(along.normalized()).to_matrix().to_4x4()
    verts, faces = box(thickness, along.length, thickness)
    m = Matrix.Translation((a + b) / 2) @ turn
    return [m @ q for q in verts], faces


# ---- Scene, export and previews --------------------------------------------------------------------------------------


def export(objects, out):
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=out,
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_texcoords=False,
        export_normals=True,
        export_vertex_color='NONE',
        export_materials='EXPORT',
        export_animations=False,
        export_extras=False,
    )


def report(objects):
    total = 0
    for o in objects:
        o.data.calc_loop_triangles()
        n = len(o.data.loop_triangles)
        total += n
        print(f'{o.name:8s} {n:6d} triangles, {len(o.data.materials)} materials')
    print(f'total    {total:6d} triangles')


def previews(model, folder):
    """Renders the model from the front, at three quarters, and the face close up, for review."""
    os.makedirs(folder, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 48
    scene.render.resolution_x, scene.render.resolution_y = 900, 1200
    scene.render.film_transparent = False
    scene.render.image_settings.file_format = 'JPEG'
    scene.render.image_settings.quality = 85
    world = bpy.data.worlds.new('world')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.78, 0.84, 0.9, 1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.9
    scene.world = world
    for name, rot, energy in (('key', (math.radians(50), 0, math.radians(200)), 4.0), ('fill', (math.radians(60), 0, math.radians(120)), 1.5)):
        light = bpy.data.objects.new(name, bpy.data.lights.new(name, 'SUN'))
        light.data.energy = energy
        light.rotation_euler = rot
        scene.collection.objects.link(light)
    cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    scene.collection.objects.link(cam)
    scene.camera = cam
    # Shots in the game's frame: where the camera is, and what it looks at.
    shots = {
        'front': ((0, 0.9, -3.4), (0, 0.78, 0), 50),
        'three-quarter': ((2.1, 1.35, -2.6), (0, 0.78, 0), 50),
        'face': ((0.35, HEAD_Y + 0.1, -1.1), (0, HEAD_Y - 0.06, 0), 42),
    }
    for shot, (eye, target, lens) in shots.items():
        e, t = GAME_TO_BLENDER @ v(eye), GAME_TO_BLENDER @ v(target)
        cam.location = e
        cam.rotation_euler = (t - e).to_track_quat('-Z', 'Y').to_euler()
        cam.data.lens = lens
        scene.render.filepath = os.path.join(folder, f'{model}-{shot}.jpg')
        bpy.ops.render.render(write_still=True)

def run(name, half, parts):
    """
    Builds the model `name` with a torso `half` m wide either side, from `parts` (a function giving its `Part`s), writes
    assets/models/<name>.glb, and with `--previews DIR` renders it there for review.
    """
    global JOINTS
    JOINTS = joints(half)
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATERIALS.clear()
    objects = [p.build() for p in parts()]
    out = os.path.join(REPO, 'assets', 'models', f'{name}.glb')
    export(objects, out)
    report(objects)
    print(f'wrote {out}')
    if '--previews' in argv:
        previews(name, argv[argv.index('--previews') + 1])
