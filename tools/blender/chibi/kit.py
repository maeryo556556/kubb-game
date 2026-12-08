"""Shapes, parts, export and previews shared by the redesigned characters (issue #206).

A character is a set of rigid parts, one per joint the game moves, each a GLB node whose origin is the joint it turns
about (see src/components/thrower/model.ts for the names). Each part is modelled at rest: legs straight, arms hanging
straight down, so that each arm's elbow and grip lie directly below its shoulder. Markers are empty nodes the game
reads positions from (the grip in each fist).

Everything is laid out in the game's frame (metres, Y up, feet at the origin, facing -Z, the character's right +X) and
turned to Blender's frame (Z up, facing +Y) only when a mesh is made, so that the exporter's Y-up conversion gives back
the game's frame.

Materials are plain colors, no textures. Matte and metal are the only two kinds, so that the game draws each joint's
parts in one draw call per kind once it paints colors on vertices (issue #173).
"""

import math
import os

import bpy  # first: bmesh and mathutils come with it when run as a module
import bmesh
from mathutils import Euler, Matrix, Vector

TAU = 2 * math.pi
v = Vector

GAME_TO_BLENDER = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))


def jitter(i):
    """A fixed pseudo-random number in [0, 1) for `i`."""
    x = math.sin(i * 127.1 + 311.7) * 43758.5453
    return x - math.floor(x)


def linear(hex_color):
    def to_linear(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    h = hex_color.lstrip('#')
    return tuple(to_linear(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))


def place(at=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    """A transform as three's position / rotation (Euler XYZ) / scale."""
    s = Matrix.Diagonal((*scale, 1))
    # three's 'XYZ' order turns about Z first, then Y, then X: mathutils calls that 'ZYX'.
    return Matrix.Translation(v(at)) @ Euler(rot, 'ZYX').to_matrix().to_4x4() @ s


def aim(at, direction, roll=0.0, scale=(1, 1, 1)):
    """A transform taking +Y to `direction` (normalised), placed at `at`: lays a shape made along Y along a line."""
    d = v(direction).normalized()
    q = v((0, 1, 0)).rotation_difference(d)
    return Matrix.Translation(v(at)) @ q.to_matrix().to_4x4() @ Matrix.Rotation(roll, 4, 'Y') @ Matrix.Diagonal((*scale, 1))


# ---- Shapes, in the game's frame: (vertices, faces) ------------------------------------------------------------------


def rounded(profile, steps):
    """
    `profile`, a list of (y, radius), with `steps` points to each span in place of one: a smooth (centripetal
    Catmull-Rom) curve through its points, so a lathe through it has no rings of steps and its corners come out
    softly rounded, like a bevel. Its ends stay where they are, so a pole stays a pole.
    """
    if steps <= 1:
        return profile
    pts = [v((y, r, 0)) for y, r in profile]
    pts = [p for i, p in enumerate(pts) if i == 0 or (p - pts[i - 1]).length > 1e-9]
    if len(pts) < 3:
        return [(p.x, p.y) for p in pts]
    ext = [2 * pts[0] - pts[1]] + pts + [2 * pts[-1] - pts[-2]]
    out = [(pts[0].x, pts[0].y)]
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        t1 = (p1 - p0).length ** 0.5
        t2 = t1 + (p2 - p1).length ** 0.5
        t3 = t2 + (p3 - p2).length ** 0.5
        for k in range(1, steps + 1):
            t = t1 + (t2 - t1) * k / steps
            a1 = (t1 - t) / t1 * p0 + t / t1 * p1
            a2 = (t2 - t) / (t2 - t1) * p1 + (t - t1) / (t2 - t1) * p2
            a3 = (t3 - t) / (t3 - t2) * p2 + (t - t2) / (t3 - t2) * p3
            b1 = (t2 - t) / t2 * a1 + t / t2 * a2
            b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3
            c = (t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2
            # Only the ends may close to a pole: a radius the curve dips to zero between them stays just open.
            out.append((p2.x, p2.y) if k == steps else (c.x, max(c.y, 1e-3)))
    return out


def lathe(profile, sides, sx=1.0, sz=1.0, warp=None, phase=0.0, steps=1):
    """
    A surface of revolution about Y through `profile`, a list of (y, radius) from bottom to top. A radius of 0 at
    either end closes it at a single pole. The section is stretched by `sx` across and `sz` front to back; `warp`
    moves each vertex after. With `steps` above 1 the profile is a smooth curve through its points (see `rounded`).
    """
    profile = rounded(profile, steps)
    verts, faces, rings = [], [], []
    for y, r in profile:
        if r <= 0:
            verts.append(v((0, y, 0)))
            rings.append([len(verts) - 1])
            continue
        ring = []
        for k in range(sides):
            a = phase + TAU * k / sides
            verts.append(v((r * sx * math.sin(a), y, r * sz * math.cos(a))))
            ring.append(len(verts) - 1)
        rings.append(ring)
    for lo, hi in zip(rings, rings[1:]):
        if len(lo) == 1 and len(hi) == 1:
            continue
        if len(lo) == 1:
            for k in range(sides):
                faces.append((lo[0], hi[(k + 1) % sides], hi[k]))
        elif len(hi) == 1:
            for k in range(sides):
                faces.append((lo[k], lo[(k + 1) % sides], hi[0]))
        else:
            for k in range(sides):
                faces.append((lo[k], lo[(k + 1) % sides], hi[(k + 1) % sides], hi[k]))
    if warp:
        verts = [warp(p) for p in verts]
    return verts, faces


def ellipsoid(rx, ry, rz, sides, rows, squash=2.0):
    """An ellipsoid, poles on Y. `squash` above 2 makes it boxier (a superellipsoid)."""
    e = 2.0 / squash

    def sp(c):
        return math.copysign(abs(c) ** e, c)

    profile = [(-ry, 0.0)]
    for i in range(1, rows):
        t = math.pi * i / rows
        profile.append((-ry * sp(math.cos(t)), sp(math.sin(t))))
    profile.append((ry, 0.0))
    verts, faces = lathe(profile, sides)
    out = []
    for p in verts:
        # Squash the section too: a superellipse round Y as well as along it.
        r = math.hypot(p.x, p.z)
        if r > 0:
            a = math.atan2(p.x, p.z)
            p = v((r * sp(math.sin(a)) * rx, p.y, r * sp(math.cos(a)) * rz))
        out.append(p)
    return out, faces


def tube(path, radii, sides, flat=1.0, up=v((0, 1, 0)), caps=True):
    """A tube along `path` with a radius per point, its section squashed to `flat` across `up`."""
    rows = []
    for i, p in enumerate(path):
        ahead = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        side = up.cross(ahead)
        if side.length_squared < 1e-12:
            side = v((1, 0, 0)).cross(ahead)
        side.normalize()
        top = ahead.cross(side)
        r = max(radii[i], 1e-4)
        rows.append([p + side * (r * math.cos(TAU * k / sides)) + top * (r * flat * math.sin(TAU * k / sides)) for k in range(sides)])
    n = sides
    verts = [q for row in rows for q in row]
    faces = []
    for i in range(len(rows) - 1):
        for j in range(n):
            faces.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    if caps:
        for i, flip in ((0, True), (len(rows) - 1, False)):
            ring = [i * n + j for j in range(n)]
            verts.append(sum(rows[i], v((0, 0, 0))) / n)
            c = len(verts) - 1
            for j in range(n):
                a, b = ring[j], ring[(j + 1) % n]
                faces.append((c, b, a) if flip else (c, a, b))
    return verts, faces


def curve(points, count):
    """`count` points along a Catmull-Rom curve through `points`."""
    pts = [v(p) for p in points]
    out = []
    for i in range(count):
        t = i / (count - 1) * (len(pts) - 1)
        k = min(int(t), len(pts) - 2)
        u = t - k
        p0, p1, p2, p3 = pts[max(k - 1, 0)], pts[k], pts[k + 1], pts[min(k + 2, len(pts) - 1)]
        out.append(0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3))
    return out


def box(w, h, d):
    x, y, z = w / 2, h / 2, d / 2
    verts = [v((sx * x, sy * y, sz * z)) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return verts, faces


def disc(radius, thickness, sides, start=0.0, arc=TAU):
    """A flat wedge of a disc facing +Z, from angle `start` round by `arc` (a whole disc by default)."""
    steps = max(2, round(sides * arc / TAU))
    verts = [v((0, 0, thickness / 2)), v((0, 0, -thickness / 2))]
    for i in range(steps + 1):
        a = start + arc * i / steps
        verts += [v((radius * math.sin(a), radius * math.cos(a), thickness / 2)), v((radius * math.sin(a), radius * math.cos(a), -thickness / 2))]
    faces = []
    for i in range(steps):
        a, b = 2 + 2 * i, 4 + 2 * i
        faces += [(0, a, b), (1, b + 1, a + 1), (a, a + 1, b + 1, b)]
    if arc < TAU:
        faces += [(0, 1, 3, 2), (0, 2 + 2 * steps, 3 + 2 * steps, 1)]
    return verts, faces


def ring(radius, tube_r, radial, tubular, flat=1.0):
    """A torus about Y, its tube squashed to `flat` along Y."""
    verts, faces = [], []
    for j in range(radial):
        w = TAU * j / radial
        for i in range(tubular):
            u = TAU * i / tubular
            rr = radius + tube_r * math.cos(w)
            verts.append(v((rr * math.sin(u), tube_r * flat * math.sin(w), rr * math.cos(u))))
    for j in range(radial):
        for i in range(tubular):
            a = j * tubular + i
            b = j * tubular + (i + 1) % tubular
            c = ((j + 1) % radial) * tubular + (i + 1) % tubular
            d = ((j + 1) % radial) * tubular + i
            faces.append((a, d, c, b))
    return verts, faces


def fringe(radius, top, teeth, long, short, flare, thickness, start=0.0, arc=TAU, seed=0):
    """A ring of jagged tufts hanging from height `top` round Y, as fur or hair: `arc` of it from angle `start`."""
    whole = arc >= TAU - 1e-6
    n = teeth * 2 if whole else teeth * 2 + 1
    rows = []
    for j in range(n):
        a = start + arc * j / (teeth * 2)
        tip = j % 2 == 0
        hang = long * (0.7 + 0.3 * jitter(j + seed)) if tip else short * (0.6 + 0.4 * jitter(j + 50 + seed))

        def pt(r_, y):
            return v((r_ * math.sin(a), y, r_ * math.cos(a)))

        rows.append([pt(radius - thickness, top), pt(radius + thickness * 0.6, top + thickness * 0.4), pt(radius + (flare if tip else flare * 0.4), top - hang)])
    verts = [p for row in rows for p in row]
    faces = []
    for i in range(n if whole else n - 1):
        k = (i + 1) % n
        for j in range(2):
            faces.append((i * 3 + j, k * 3 + j, k * 3 + j + 1, i * 3 + j + 1))
        faces.append((i * 3 + 2, k * 3 + 2, k * 3, i * 3))
    if not whole:
        faces += [(0, 1, 2), (3 * (n - 1) + 2, 3 * (n - 1) + 1, 3 * (n - 1))]
    return verts, faces


# ---- Parts ----------------------------------------------------------------------------------------------------------

MATERIALS = {}


def material(color, metal=False):
    rgb = linear(color)
    key = (tuple(round(c, 5) for c in rgb), metal)
    if key not in MATERIALS:
        m = bpy.data.materials.new(f"{'metal' if metal else 'matte'}_{len(MATERIALS)}")
        m.use_nodes = True
        bsdf = m.node_tree.nodes['Principled BSDF']
        bsdf.inputs['Base Color'].default_value = (*rgb, 1)
        bsdf.inputs['Metallic'].default_value = 0.5 if metal else 0.0
        bsdf.inputs['Roughness'].default_value = 0.45 if metal else 0.8
        MATERIALS[key] = m
    return MATERIALS[key]


class Part:
    """
    One joint's mesh, in the joint's frame: shapes are placed in the model's frame and moved to the joint's. Edges
    sharper than `sharp` are shaded as hard edges unless a shape says otherwise.
    """

    def __init__(self, name, joint, sharp=math.radians(50)):
        self.name = name
        self.sharp = sharp
        self.joint = v(joint)
        self.bm = bmesh.new()
        self.materials = []

    def add(self, shape, color, at=Matrix(), smooth=True, metal=False, sharp=None, paint=None, bevel=0.0):
        """
        Adds `shape` placed by `at`: smooth-shaded but for edges sharper than `sharp` (by default the part's own), or
        faceted if not `smooth`.
        `bevel`, if given, rounds those sharp edges off that wide (in the shape's own size) before shading, so that
        they catch the light softly instead of as a hard line. `paint`, if given, colors each face by where its middle
        is (in the model's frame): it returns a color, or None for `color`.
        """
        sharp = self.sharp if sharp is None else sharp
        verts, faces = shape
        tmp = bmesh.new()
        bv = [tmp.verts.new(p) for p in verts]
        for f in faces:
            idx = list(dict.fromkeys(f))
            if len(idx) >= 3:
                try:
                    tmp.faces.new([bv[i] for i in idx])
                except ValueError:
                    pass  # a face already there
        bmesh.ops.remove_doubles(tmp, verts=tmp.verts, dist=1e-6)
        bmesh.ops.delete(tmp, geom=[e for e in tmp.edges if not e.link_faces], context='EDGES')
        bmesh.ops.delete(tmp, geom=[p for p in tmp.verts if not p.link_faces], context='VERTS')
        bmesh.ops.recalc_face_normals(tmp, faces=tmp.faces)
        if bevel > 0:
            tmp.normal_update()
            edges = [e for e in tmp.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > sharp]
            if edges:
                bmesh.ops.bevel(tmp, geom=edges, offset=bevel, offset_type='OFFSET', segments=2, profile=0.5,
                                affect='EDGES', clamp_overlap=True)
                bmesh.ops.recalc_face_normals(tmp, faces=tmp.faces)
        painted = [paint(at @ f.calc_center_median()) if paint else None for f in tmp.faces]
        bmesh.ops.transform(tmp, matrix=Matrix.Translation(-self.joint) @ at, verts=tmp.verts)
        if at.determinant() < 0:
            bmesh.ops.reverse_faces(tmp, faces=tmp.faces)
        tmp.normal_update()
        for f, c in zip(tmp.faces, painted):
            mat = material(c or color, metal)
            if mat not in self.materials:
                self.materials.append(mat)
            f.material_index = self.materials.index(mat)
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
        obj.location = GAME_TO_BLENDER @ self.joint
        bpy.context.scene.collection.objects.link(obj)
        return obj


def marker(name, at):
    """An empty node at `at`, for the game to read a position from."""
    obj = bpy.data.objects.new(name, None)
    obj.location = GAME_TO_BLENDER @ v(at)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATERIALS.clear()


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
        if o.type != 'MESH':
            continue
        o.data.calc_loop_triangles()
        n = len(o.data.loop_triangles)
        total += n
        kinds = sorted({'metal' if m.name.startswith('metal') else 'matte' for m in o.data.materials})
        print(f'{o.name:11s} {n:6d} triangles, {len(o.data.materials)} colors ({", ".join(kinds)})')
    print(f'total       {total:6d} triangles')
    return total


# ---- Previews -------------------------------------------------------------------------------------------------------


def turn(obj, about, rot):
    """Turns `obj` by `rot` (three's Euler XYZ, in the game's frame) about the game-frame point `about`."""
    m = GAME_TO_BLENDER @ place(about) @ place(rot=rot) @ place(tuple(-c for c in about)) @ GAME_TO_BLENDER.inverted()
    obj.matrix_world = m @ obj.matrix_world


def render_previews(folder, prefix, shots, size=(900, 1200), samples=40):
    """Renders each shot, name -> (eye, target, lens) in the game's frame, to `folder`/`prefix`-name.png."""
    os.makedirs(folder, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.view_settings.view_transform = 'Standard'
    world = bpy.data.worlds.new('world')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.78, 0.84, 0.9, 1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.0
    scene.world = world
    for name, rot, energy in (
        ('key', (math.radians(50), 0, math.radians(200)), 3.5),
        ('fill', (math.radians(60), 0, math.radians(120)), 1.3),
        ('rim', (math.radians(70), 0, math.radians(0)), 1.5),
    ):
        light = bpy.data.objects.new(name, bpy.data.lights.new(name, 'SUN'))
        light.data.energy = energy
        light.rotation_euler = rot
        scene.collection.objects.link(light)
    cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    scene.collection.objects.link(cam)
    scene.camera = cam
    for name, (eye, target, lens) in shots.items():
        e, t = GAME_TO_BLENDER @ v(eye), GAME_TO_BLENDER @ v(target)
        cam.location = e
        cam.rotation_euler = (t - e).to_track_quat('-Z', 'Y').to_euler()
        cam.data.lens = lens
        scene.render.filepath = os.path.join(folder, f'{prefix}-{name}.png')
        bpy.ops.render.render(write_still=True)
