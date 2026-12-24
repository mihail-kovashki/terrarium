"""
Keeps the shape of a released model for whatever lies on it.

A better version of a model never has quite the same shape. A stone that leaned
on the old one could then tip another way in a jar that was saved before. So the
new file also holds the old shape, without colours, as a part named "lying". The
game draws the new shape and lets things rest on the old one.

  python3 assets-src/lying.py RELEASED.glb BETTER.glb   writes it into BETTER.glb

Building a model again keeps the part by itself.
"""
import json
import struct
import sys
from pathlib import Path

PART = "lying"


def opened(data):
    length = struct.unpack("<I", data[12:16])[0]
    return json.loads(data[20 : 20 + length]), data[28 + length :]


def numbers(model, body, accessor, size):
    part = model["accessors"][accessor]
    view = model["bufferViews"][part["bufferView"]]
    start = view.get("byteOffset", 0) + part.get("byteOffset", 0)
    form = {5121: "B", 5123: "H", 5125: "I", 5126: "f"}[part["componentType"]]
    return list(struct.iter_unpack(f"<{size}{form}", body[start : start + part["count"] * size * struct.calcsize(form)]))


def part_of(data):
    """The corners and triangles that things lie on, or nothing when the model has no such part."""
    model, body = opened(data)
    node = next((node for node in model["nodes"] if node.get("name") == PART), None)
    return node and shape_of(model, body, node)


def shape_of(model, body, node):
    assert not {"translation", "rotation", "scale", "matrix"} & set(node), "only for a part that stands at the origin"
    [primitive] = model["meshes"][node["mesh"]]["primitives"]
    corners = numbers(model, body, primitive["attributes"]["POSITION"], 3)
    # Corners were counted once for each side of a seam in the texture, which no longer matters.
    places = {}
    index = [places.setdefault(corners[at], len(places)) for (at,) in numbers(model, body, primitive["indices"], 1)]
    return list(places), index


def with_part(data, shape):
    """The file with this shape as the part that things lie on."""
    model, body = opened(data)
    assert not any(node.get("name") == PART for node in model["nodes"]), "it has such a part already"
    corners, index = shape
    small = len(corners) < 65536
    body += b"\0" * (-len(body) % 4)
    first = len(model["accessors"])
    for written, accessor, target in (
        (b"".join(struct.pack("<3f", *corner) for corner in corners),
         {"componentType": 5126, "count": len(corners), "type": "VEC3", "min": [min(c) for c in zip(*corners)], "max": [max(c) for c in zip(*corners)]}, 34962),
        (struct.pack(f"<{len(index)}{'H' if small else 'I'}", *index), {"componentType": 5123 if small else 5125, "count": len(index), "type": "SCALAR"}, 34963),
    ):
        model["accessors"].append({"bufferView": len(model["bufferViews"]), **accessor})
        model["bufferViews"].append({"buffer": 0, "byteOffset": len(body), "byteLength": len(written), "target": target})
        body += written + b"\0" * (-len(written) % 4)
    model["meshes"].append({"name": PART, "primitives": [{"attributes": {"POSITION": first}, "indices": first + 1}]})
    model["nodes"].append({"name": PART, "mesh": len(model["meshes"]) - 1})
    model["scenes"][model.get("scene", 0)]["nodes"].append(len(model["nodes"]) - 1)
    model["buffers"][0]["byteLength"] = len(body)
    text = json.dumps(model, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    chunks = struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(body), b"BIN\0") + body
    return struct.pack("<4sII", b"glTF", 2, 12 + len(chunks)) + chunks


def released(data):
    """What things lie on in a released model: the part for it, or else the only shape it has."""
    model, body = opened(data)
    kept = part_of(data)
    if kept:
        return kept
    [node] = [node for node in model["nodes"] if "mesh" in node]
    return shape_of(model, body, node)


if __name__ == "__main__":
    old, new = (Path(name) for name in sys.argv[1:])
    new.write_bytes(with_part(new.read_bytes(), released(old.read_bytes())))
