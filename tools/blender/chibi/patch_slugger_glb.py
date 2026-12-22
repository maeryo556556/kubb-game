"""Patches assets/models/slugger.glb toward the two-way-star look (issue #371), for environments without
Blender/bpy to rerun slugger.py: the eye black is painted over with skin, the hair goes black, the skin
deepens a shade, and the blue 7 on the back becomes a 17 (the 7 narrows and shifts, a 1 is added beside
it). slugger.py carries the same design for the next full rebuild; rerunning it supersedes this patch.

    python3 tools/blender/chibi/patch_slugger_glb.py
"""

import json
import struct

PATH = "assets/models/slugger.glb"


def linear(hex_color):
    """An sRGB hex color as the linear baseColorFactor glTF stores."""
    out = []
    for i in (1, 3, 5):
        c = int(hex_color[i : i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return [*out, 1.0]


def box(cx, cy, cz, sx, sy, sz, tilt=0.0):
    """A box's positions, normals and indices, tilted about Z by `tilt` radians."""
    import math

    corners = [(x, y, z) for z in (-1, 1) for y in (-1, 1) for x in (-1, 1)]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    normals = [(0, 0, -1), (0, 0, 1), (0, -1, 0), (0, 1, 0), (-1, 0, 0), (1, 0, 0)]
    pos, nor, idx = [], [], []
    cos, sin = math.cos(tilt), math.sin(tilt)
    for (a, b, c, d), n in zip(faces, normals):
        base = len(pos) // 3
        for k in (a, b, c, d):
            x, y, z = corners[k]
            x, y = x * sx / 2, y * sy / 2
            pos += [cx + x * cos - y * sin, cy + x * sin + y * cos, cz + z * sz / 2]
            nor += [n[0] * cos - n[1] * sin, n[0] * sin + n[1] * cos, n[2]]
        idx += [base, base + 1, base + 2, base, base + 2, base + 3]
    return pos, nor, idx


def main():
    data = open(PATH, "rb").read()
    json_len = struct.unpack("<I", data[12:16])[0]
    gltf = json.loads(data[20 : 20 + json_len])
    bin_off = 20 + json_len
    bin_len = struct.unpack("<I", data[bin_off : bin_off + 4])[0]
    binary = bytearray(data[bin_off + 8 : bin_off + 8 + bin_len])

    def accessor_bytes(index):
        acc = gltf["accessors"][index]
        view = gltf["bufferViews"][acc["bufferView"]]
        start = view.get("byteOffset", 0) + acc.get("byteOffset", 0)
        return acc, start

    # Colors: skin (material 0), hair (1), and the eye black (5) painted over with skin.
    gltf["materials"][0]["pbrMetallicRoughness"]["baseColorFactor"] = linear("#e0a878")
    gltf["materials"][1]["pbrMetallicRoughness"]["baseColorFactor"] = linear("#14100c")
    gltf["materials"][5]["pbrMetallicRoughness"]["baseColorFactor"] = linear("#e0a878")

    # The 7 on the back: blue vertices of the torso behind the body (z > 0.15) and below the collar
    # piping (local y < 0.36) narrow and shift toward -X, leaving room for the 1 at +X. From behind,
    # +X reads on the left, so the back then reads 17.
    torso = gltf["meshes"][1]
    blue = next(p for p in torso["primitives"] if p["material"] == 2)
    acc, start = accessor_bytes(blue["attributes"]["POSITION"])
    for i in range(acc["count"]):
        off = start + i * 12
        x, y, z = struct.unpack_from("<3f", binary, off)
        if z > 0.15 and y < 0.36:
            struct.pack_into("<f", binary, off, -0.045 + x * 0.7)
    # Keep the accessor bounds honest.
    xs = [struct.unpack_from("<f", binary, start + i * 12)[0] for i in range(acc["count"])]
    acc["min"][0], acc["max"][0] = min(xs), max(xs)

    # The 1: a vertical bar and its flag, appended as a new primitive of the torso in the same blue.
    pos, nor, idx = [], [], []
    for args in [(0.085, 0.21, 0.19, 0.03, 0.19, 0.014, 0.0), (0.105, 0.285, 0.188, 0.024, 0.07, 0.014, -0.6)]:
        p, n, ix = box(*args)
        base = len(pos) // 3
        pos += p
        nor += n
        idx += [base + k for k in ix]

    def append_accessor(values, fmt, kind, count):
        offset = len(binary)
        binary.extend(struct.pack(f"<{len(values)}{fmt}", *values))
        while len(binary) % 4:
            binary.append(0)
        gltf["bufferViews"].append(
            {"buffer": 0, "byteOffset": offset, "byteLength": len(values) * struct.calcsize(fmt)}
        )
        acc = {"bufferView": len(gltf["bufferViews"]) - 1, "componentType": 5126 if fmt == "f" else 5123,
               "count": count, "type": kind}
        if kind == "VEC3":
            acc["min"] = [min(values[i::3]) for i in range(3)]
            acc["max"] = [max(values[i::3]) for i in range(3)]
        gltf["accessors"].append(acc)
        return len(gltf["accessors"]) - 1

    torso["primitives"].append(
        {
            "attributes": {
                "POSITION": append_accessor(pos, "f", "VEC3", len(pos) // 3),
                "NORMAL": append_accessor(nor, "f", "VEC3", len(nor) // 3),
            },
            "indices": append_accessor(idx, "H", "SCALAR", len(idx)),
            "material": 2,
        }
    )
    gltf["buffers"][0]["byteLength"] = len(binary)

    encoded = json.dumps(gltf, separators=(",", ":")).encode()
    encoded += b" " * (-len(encoded) % 4)
    out = struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(encoded) + 8 + len(binary))
    out += struct.pack("<I4s", len(encoded), b"JSON") + encoded
    out += struct.pack("<I4s", len(binary), b"BIN\x00") + bytes(binary)
    open(PATH, "wb").write(out)
    print(f"patched {PATH}: {len(out)} bytes")


if __name__ == "__main__":
    main()
