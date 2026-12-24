"""What the model scripts share: noise, baking, pictures and the export."""
import argparse
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector


def linear(code):
    c = np.array([int(code[i : i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


# Noise. Everything follows from the seed.


def hashed(cell, seed):
    x, y, z = (cell[..., i].astype(np.int64).astype(np.uint64) for i in range(3))
    h = (x * np.uint64(0x9E3779B1)) ^ (y * np.uint64(0x85EBCA77)) ^ (z * np.uint64(0xC2B2AE3D)) ^ np.uint64(seed * 7919 + 1)
    for shift, by in ((15, 0x2545F4914F6CDD1D), (27, 0x94D049BB133111EB)):
        h = (h ^ (h >> np.uint64(shift))) * np.uint64(by)
    return ((h ^ (h >> np.uint64(31))) & np.uint64(0xFFFFFF)).astype(np.float64) / 0xFFFFFF


def noise(p, seed):
    """Smooth noise from -1 to 1."""
    cell = np.floor(p)
    f = p - cell
    u = f * f * f * (f * (f * 6 - 15) + 10)
    total = np.zeros(len(p))
    for corner in np.ndindex(2, 2, 2):
        c = np.array(corner)
        at = cell + c
        gradient = np.stack([hashed(at, seed + k) * 2 - 1 for k in range(3)], -1)
        weight = np.prod(np.where(c, u, 1 - u), -1)
        total += weight * np.sum(gradient * (f - c), -1)
    return np.clip(total * 1.5, -1, 1)


def fractal(p, seed, octaves=5, ridged=False):
    total, size, most = np.zeros(len(p)), 1.0, 0.0
    for octave in range(octaves):
        n = noise(p * 2.03**octave + octave * 17.3, seed + octave * 31)
        total += size * (1 - 2 * np.abs(n) if ridged else n)
        most += size
        size *= 0.5
    return total / most


def chips(p, seed):
    """
    Breaks a surface into flat, tilted faces. Gives the height of the face, a
    number for each face, and how far away its edge is.
    """
    cell = np.floor(p)
    first, second = np.full(len(p), 9.0), np.full(len(p), 9.0)
    nearest, owner = np.zeros_like(p), np.zeros_like(p)
    for offset in np.ndindex(3, 3, 3):
        at = cell + np.array(offset) - 1
        point = at + np.stack([hashed(at, seed + k) for k in range(3)], -1)
        d = np.linalg.norm(point - p, axis=1)
        closer = d < first
        second = np.where(closer, first, np.minimum(second, d))
        first = np.where(closer, d, first)
        nearest[closer], owner[closer] = point[closer], at[closer]
    tilt = np.stack([hashed(owner, seed + 5 + k) * 2 - 1 for k in range(3)], -1)
    # Level at the edges, because a step there would tear the surface.
    height = np.sum((p - nearest) * tilt, -1) * smoothstep(0.0, 0.22, second - first)
    return height, hashed(owner, seed + 9), second - first


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# Blender


def only(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def simplified(high, name, triangles):
    low = high.copy()
    low.data = high.data.copy()
    low.name = low.data.name = name
    bpy.context.collection.objects.link(low)
    only(low)
    modifier = low.modifiers.new("fewer", "DECIMATE")
    # Counted as triangles, because a surface made of squares has two in each.
    low.data.calc_loop_triangles()
    modifier.ratio = triangles / len(low.data.loop_triangles)
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    low.data.color_attributes.remove(low.data.color_attributes["colour"])
    low.data.shade_smooth()
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(70), island_margin=0.012)
    bpy.ops.object.mode_set(mode="OBJECT")
    return low


# A part of a model that the game turns, such as the sails of a mill. It is
# built with the rest, on the same texture, and put into the file by itself.


def with_turning(still, turning, hub, out):
    """
    One mesh of what stands still and what turns. `hub` is the point it turns
    about, and `out` the way its shaft points, away from the model.
    """
    turning.vertex_groups.new(name="turning").add(range(len(turning.data.vertices)), 1.0, "REPLACE")
    only(still)
    turning.select_set(True)
    bpy.ops.object.join()
    still["hub"], still["out"] = [float(v) for v in hub], [float(v) for v in out]
    return still


def marked(model):
    group = model.vertex_groups["turning"].index
    return np.array([any(g.group == group and g.weight > 0.5 for g in v.groups) for v in model.data.vertices])


APART = np.array([0.0, -4.0, 0.0])


def set_apart(high):
    """Takes the turning part away while baking, or its shadow at rest would be painted on the model."""
    points = np.empty(len(high.data.vertices) * 3)
    high.data.vertices.foreach_get("co", points)
    points = points.reshape(-1, 3) + marked(high)[:, None] * APART
    high.data.vertices.foreach_set("co", points.ravel())
    high.data.update()


def split(low):
    """Makes the turning part an object of its own, whose origin is its hub and whose -y points along its shaft."""
    chosen = marked(low)
    only(low)
    low.data.vertices.foreach_set("select", chosen)
    low.data.edges.foreach_set("select", [bool(chosen[list(edge.vertices)].all()) for edge in low.data.edges])
    low.data.polygons.foreach_set("select", [bool(chosen[list(face.vertices)].all()) for face in low.data.polygons])
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.separate(type="SELECTED")
    bpy.ops.object.mode_set(mode="OBJECT")
    turning = next(o for o in bpy.context.selected_objects if o != low)
    turning.name = turning.data.name = "turning"
    place = Vector((0, -1, 0)).rotation_difference(Vector(low["out"])).to_matrix().to_4x4()
    place.translation = Vector(low["hub"])
    turning.data.transform(place.inverted() @ Matrix.Translation(Vector(-APART)))
    turning.matrix_world = place
    for part in (low, turning):
        part.vertex_groups.clear()
        for key in ("hub", "out"):
            del part[key]
    return turning


def new_material(name):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes = material.node_tree.nodes
    return material, nodes, material.node_tree.links, nodes["Principled BSDF"]


def paint(high):
    """Shows the detailed model's colours, for a quick look without baking."""
    material, nodes, links, shader = new_material("draft")
    source = nodes.new("ShaderNodeVertexColor")
    source.layer_name = "colour"
    links.new(source.outputs["Color"], shader.inputs["Base Color"])
    shader.inputs["Roughness"].default_value = 0.88
    high.data.materials.append(material)


def bake(high, low, texture, roughness, cage, shine=None):
    """`shine` is the size of a texture for the roughness, for a model that has one for each vertex (see `roughened`)."""
    scene = bpy.context.scene
    material, nodes, links, shader = new_material("detailed")
    source = nodes.new("ShaderNodeVertexColor")
    source.layer_name = "colour"
    glow = nodes.new("ShaderNodeEmission")
    links.new(source.outputs["Color"], glow.inputs["Color"])
    links.new(glow.outputs["Emission"], nodes["Material Output"].inputs["Surface"])
    high.data.materials.append(material)

    material, nodes, links, shader = new_material(low.name)
    low.data.materials.append(material)
    images = {}
    for kind, samples in (("EMIT", 4), ("NORMAL", 4), ("AO", 56)):
        image = bpy.data.images.new(kind.lower(), texture, texture, float_buffer=kind != "NORMAL")
        if kind != "EMIT":
            image.colorspace_settings.name = "Non-Color"
        node = nodes.new("ShaderNodeTexImage")
        node.image = image
        nodes.active = node
        scene.cycles.samples = samples
        only(low)
        high.select_set(True)
        bpy.ops.object.bake(
            type=kind, use_selected_to_active=True, cage_extrusion=cage, max_ray_distance=cage * 2.67, margin=12
        )
        images[kind] = (image, node)

    # The game's lights cannot see into cracks, so some of the shade goes into the colour.
    read = lambda image: np.array(image.pixels[:], dtype=np.float64).reshape(-1, 4)
    colour, shade = read(images["EMIT"][0]), read(images["AO"][0])[:, :1]
    colour[:, :3] *= 0.35 + 0.65 * np.clip(shade, 0, 1) ** 1.2
    srgb = np.where(colour <= 0.0031308, colour * 12.92, 1.055 * np.maximum(colour, 1e-9) ** (1 / 2.4) - 0.055)
    srgb[:, 3] = 1
    final = bpy.data.images.new(f"{low.name}-colour", texture, texture)
    final.pixels[:] = np.clip(srgb, 0, 1).ravel().tolist()
    final.pack()
    images["NORMAL"][0].pack()

    node = images["EMIT"][1]
    node.image = final
    links.new(node.outputs["Color"], shader.inputs["Base Color"])
    bump = nodes.new("ShaderNodeNormalMap")
    links.new(images["NORMAL"][1].outputs["Color"], bump.inputs["Color"])
    links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    nodes.remove(images["AO"][1])
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = 0
    if not shine:
        return

    # The same once more for the roughness. The file keeps it in green, and metal, of which there is none, in blue.
    detailed = high.data.materials[-1].node_tree
    value = detailed.nodes.new("ShaderNodeAttribute")
    value.attribute_name = "roughness"
    detailed.links.new(value.outputs["Fac"], next(n for n in detailed.nodes if n.type == "EMISSION").inputs["Color"])
    image = bpy.data.images.new("roughness", shine, shine, float_buffer=True)
    image.colorspace_settings.name = "Non-Color"
    node = nodes.new("ShaderNodeTexImage")
    node.image = image
    nodes.active = node
    scene.cycles.samples = 4
    only(low)
    high.select_set(True)
    bpy.ops.object.bake(type="EMIT", use_selected_to_active=True, cage_extrusion=cage, max_ray_distance=cage * 2.67, margin=6)
    baked = read(image)
    final = bpy.data.images.new(f"{low.name}-roughness", shine, shine)
    final.colorspace_settings.name = "Non-Color"
    final.pixels[:] = np.c_[np.ones(len(baked)), np.clip(baked[:, 0], 0.05, 1), np.zeros(len(baked)), np.ones(len(baked))].ravel().tolist()
    final.pack()
    node.image = final
    apart = nodes.new("ShaderNodeSeparateColor")
    links.new(node.outputs["Color"], apart.inputs["Color"])
    links.new(apart.outputs["Green"], shader.inputs["Roughness"])
    links.new(apart.outputs["Blue"], shader.inputs["Metallic"])


def render(model, path, samples=96, away=2.0):
    """Pictures of a model, in light like the game's."""
    scene = bpy.context.scene
    bpy.ops.mesh.primitive_plane_add(size=30)
    bpy.context.object.is_shadow_catcher = False
    floor, nodes, links, shader = new_material("floor")
    shader.inputs["Base Color"].default_value = (*linear("#d9d6cb"), 1)
    shader.inputs["Roughness"].default_value = 1
    bpy.context.object.data.materials.append(floor)

    world = bpy.data.worlds.new("room")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (*linear("#cfccc2"), 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.55
    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy, sun.angle, sun.color = 3.4, 0.16, (1, 0.9, 0.76)
    lamp = bpy.data.objects.new("sun", sun)
    lamp.rotation_euler = (math.radians(42), math.radians(20), math.radians(25))
    bpy.context.collection.objects.link(lamp)

    lens = bpy.data.cameras.new("camera")
    lens.lens = 74
    camera = bpy.data.objects.new("camera", lens)
    bpy.context.collection.objects.link(camera)
    scene.camera = camera
    focus = bpy.data.objects.new("focus", None)
    focus.location = (0, 0, max(corner[2] for corner in model.bound_box) * 0.42)
    bpy.context.collection.objects.link(focus)
    track = camera.constraints.new("TRACK_TO")
    track.target = focus

    scene.view_settings.view_transform = "Standard"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 1000, 800
    scene.render.resolution_percentage = 100 if samples > 50 else 50
    for index, turn in enumerate((-20, 100)):
        angle = math.radians(turn - 90)
        camera.location = (away * math.cos(angle), away * math.sin(angle), away * 0.475)
        lamp.rotation_euler[2] = math.radians(turn + 40)
        scene.render.filepath = f"{path}-{index + 1}.png"
        bpy.ops.render.render(write_still=True)


def coloured(mesh, colour):
    attribute = mesh.color_attributes.new("colour", "FLOAT_COLOR", "POINT")
    attribute.data.foreach_set("color", np.c_[colour, np.ones(len(colour))].ravel())
    mesh.shade_smooth()
    mesh.update()


def roughened(mesh, values):
    """How rough each vertex is, from 0 to 1. A family asks for it with "shine", the size of its texture."""
    attribute = mesh.attributes.new("roughness", "FLOAT", "POINT")
    attribute.data.foreach_set("value", np.asarray(values, np.float32))


def thumbnail(model, path):
    """A small picture on a clear background, for the catalogue in the game."""
    scene = bpy.context.scene
    size = np.array(model.bound_box)
    low, high = size.min(0), size.max(0)
    middle = (low + high) / 2
    radius = np.linalg.norm(high - low) / 2
    lens = bpy.data.cameras.new("small")
    lens.type, lens.ortho_scale = "ORTHO", radius * 2.0
    camera = bpy.data.objects.new("small", lens)
    toward = np.array([0.35, -1.0, 0.55])
    camera.location = middle + toward / np.linalg.norm(toward) * 4
    camera.rotation_euler = Vector(-toward).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(camera)
    sun = bpy.data.lights.new("small", "SUN")
    sun.energy, sun.angle, sun.color = 3.6, 0.3, (1, 0.95, 0.86)
    lamp = bpy.data.objects.new("small", sun)
    lamp.rotation_euler = (math.radians(40), math.radians(18), math.radians(35))
    bpy.context.collection.objects.link(lamp)
    world = bpy.data.worlds.new("small")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.8, 0.8, 0.76, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.7
    before = scene.world, scene.camera
    scene.world, scene.camera = world, camera
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "Standard"
    scene.cycles.samples, scene.cycles.use_denoising = 48, True
    scene.render.resolution_x = scene.render.resolution_y = 160
    scene.render.resolution_percentage = 100
    settings = scene.render.image_settings
    settings.file_format, settings.color_mode, settings.quality = "WEBP", "RGBA", 85
    scene.render.filepath = os.path.abspath(path)
    bpy.ops.render.render(write_still=True)
    settings.file_format = "PNG"
    scene.render.film_transparent = False
    scene.world, scene.camera = before
    bpy.data.objects.remove(camera)
    bpy.data.objects.remove(lamp)


def run(families, detailed, away=2.0):
    """
    Builds what the command line asks for. `families` is the list at the top of
    each script, and `detailed(look, shape, draft)` makes the finely detailed
    model that everything else follows from. `build.py` calls this for many.
    """
    parser = argparse.ArgumentParser()
    parser.add_argument("--look", choices=[f["look"] for f in families], required=True)
    parser.add_argument("--shape")
    parser.add_argument("--glb")
    parser.add_argument("--draft", action="store_true", help="only a quick picture of the detailed model")
    parser.add_argument("--render", help="folder for pictures")
    options = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    family = next(f for f in families if f["look"] == options.look)
    kind, shape = family["kind"], options.shape or family["shapes"][0]
    assert shape in family["shapes"], f"{options.look} has no shape {shape}"
    picture = options.render and os.path.join(os.path.abspath(options.render), f"{kind}-{options.look}-{shape}")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.engine = "CYCLES"
    bpy.context.scene.cycles.device = "CPU"
    high = detailed(options.look, shape, options.draft)
    if options.draft:
        paint(high)
        render(high, picture, 24, away)
        return
    turns = "turning" in high.vertex_groups
    if turns:
        set_apart(high)
    low = simplified(high, kind, family["triangles"])
    bake(high, low, family.get("texture", 1024), family.get("roughness", 0.88), family.get("cage", 0.03), family.get("shine"))
    bpy.data.objects.remove(high)
    turning = split(low) if turns else None

    os.makedirs(os.path.dirname(os.path.abspath(options.glb)), exist_ok=True)
    only(low)
    if turning:
        turning.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=os.path.abspath(options.glb),
        export_format="GLB",
        use_selection=True,
        export_image_format="WEBP",
        export_image_quality=family.get("quality", 80),
        export_yup=True,
    )
    if picture:
        render(low, picture, 96, away)
