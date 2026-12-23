"""
Makes a rock and exports it as a GLB. This script is the source of truth.

  blender --background --factory-startup --python assets-src/rock.py -- \
      --look river --shape tall --glb public/models/rock-river-tall.glb --render renders/

A finely detailed rock is built from numbers, simplified to a few thousand
triangles, and its detail is baked into a colour and a normal texture.
One unit is ten centimetres, as in the game. Every rock fits the space the game
sets aside for one, 0.6 wide and 0.52 deep, and its foot is a little below the ground.
"""
import argparse
import math
import os
import sys

import bpy
import numpy as np

# Half the width, depth and height (z is up in Blender), and a step added to the look's seed.
SHAPES = {
    "round": (np.array([0.30, 0.26, 0.23]), 0),
    "tall": (np.array([0.215, 0.20, 0.33]), 300),
    "flat": (np.array([0.31, 0.26, 0.135]), 600),
}
TRIANGLES = 2400
TEXTURE = 1024

# Turns the folds of the craggy rock away from upright.
TILT = np.array([[0.82, 0.12, -0.56], [-0.2, 0.98, -0.08], [0.54, 0.18, 0.82]])

LOOKS = {
    # Worn round by water. Closest to the first rock, with real surface.
    "river": dict(seed=11, planes=9, hardness=8, near=0.72, dark="#4f4d48", light="#a39c8e", accent="#c9c2b2"),
    # Broken and creased, blue-grey with pale veins, like aquascaping stone.
    "craggy": dict(seed=5, planes=17, hardness=60, near=0.62, dark="#41464a", light="#8d9496", accent="#d6d8d4"),
    # Sandstone in tilted layers, some softer than others.
    "layered": dict(seed=23, planes=12, hardness=44, near=0.64, dark="#65564a", light="#ab9880", accent="#c9b697"),
}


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


# The rock


def sculpt(directions, look, name, shape):
    """Where the surface is in each direction, and its colour."""
    half, step = SHAPES[shape]
    seed = look["seed"] + step
    random = np.random.default_rng(seed)
    warp = np.stack([fractal(directions * 1.4 + 5 * k, seed + 100 + k, 3) for k in range(3)], -1)
    d = directions + warp * 0.16
    d /= np.linalg.norm(d, axis=1, keepdims=True)

    normals = random.normal(size=(look["planes"], 3))
    normals /= np.linalg.norm(normals, axis=1, keepdims=True)
    depths = look["near"] + random.random(look["planes"]) * 0.28
    power = look["hardness"]
    total = np.ones(len(d))
    for normal, depth in zip(normals, depths):
        total += np.maximum(d @ normal / depth, 0) ** power
    base = directions * (total ** (-1 / power))[:, None]
    p = base * half
    dark, light, accent = (linear(look[k]) for k in ("dark", "light", "accent"))

    if name == "river":
        broad = fractal(p * 4.5, seed + 1, 2)
        worn = fractal(p * 15, seed + 2, 3)
        grain = fractal(p * 70, seed + 3, 3)
        speck = chips(p * 60, seed + 4)[1]
        relief = broad * 0.014 + worn * 0.0022 + grain * 0.0009
        tone = 0.5 + broad * 0.25 + worn * 0.38 + grain * 0.3 + (speck - 0.5) * 0.16
        vein = np.zeros(len(p))
        for k, (toward, at, width) in enumerate((((0.5, 0.25, 0.83), 0.035, 0.0032), ((-0.62, 0.4, 0.67), -0.04, 0.0018))):
            bent = p @ np.array(toward) - at + fractal(p * 6, seed + 10 + k, 4) * 0.03
            broken = smoothstep(-0.35, 0.15, fractal(p * 10, seed + 14 + k, 3))
            vein = np.maximum(vein, np.exp(-((bent / width) ** 2)) * broken * 0.6)
    elif name == "craggy":
        bent = p + np.stack([fractal(p * 6 + 9 * k, seed + 40 + k, 3) for k in range(3)], -1) * 0.03
        big, id_big, edge_big = chips(bent * 4.2, seed + 1)
        small, id_small, _ = chips(bent * np.array([11, 11, 8]), seed + 2)
        folds = fractal(bent @ TILT * np.array([16, 16, 5]), seed + 3, 4, ridged=True)
        grain = fractal(p * 48, seed + 4, 3)
        crack = smoothstep(0.05, 0.0, edge_big) * smoothstep(0.0, 0.3, fractal(p * 5, seed + 5, 2))
        relief = big * 0.05 + small * 0.011 + folds * 0.009 + grain * 0.0022 - crack * 0.012
        tone = 0.42 + (id_big - 0.5) * 0.12 + (id_small - 0.5) * 0.16 + folds * 0.42 + grain * 0.3 - crack * 0.4
        vein = np.zeros(len(p))
        for k, (toward, at, width) in enumerate((((0.75, 0.2, 0.63), 0.05, 0.0042), ((0.7, 0.35, 0.62), -0.03, 0.0022), ((-0.5, 0.6, 0.62), 0.0, 0.0018))):
            across = bent @ np.array(toward) - at + fractal(p * 7, seed + 10 + k, 4) * 0.035
            broken = smoothstep(-0.25, 0.2, fractal(p * 9, seed + 14 + k, 3))
            vein = np.maximum(vein, np.exp(-((across / width) ** 2)) * broken * 0.85)
    else:
        bedding = np.array([0.20, -0.10, 0.975])
        depth = p @ bedding / 0.021 + fractal(p * 3, seed + 1, 2) * 0.8 + fractal(p * 16, seed + 6, 3) * 0.28
        layer = np.floor(depth)
        within = depth - layer
        strength = lambda n: hashed(np.stack([n, n * 0, n * 0], -1), seed + 9)
        edge = smoothstep(0.62, 1.0, within)
        hard = strength(layer) * (1 - edge) + strength(layer + 1) * edge
        # Layers show on the sides and fade where the top follows one of them.
        side = smoothstep(0.88, 0.5, np.abs(directions @ bedding))
        seam = np.exp(-(((within - 0.84) / 0.1) ** 2)) * side
        big, id_big, _ = chips(p * np.array([4.5, 4.5, 3]), seed + 2)
        small, _, _ = chips(p * np.array([12, 12, 16]), seed + 7)
        grain = fractal(p * 55, seed + 4, 3)
        broad = fractal(p * 8, seed + 3, 4)
        relief = (hard - 0.5) * 0.017 * side - seam * 0.004 + big * 0.036 + small * 0.008 + broad * 0.007 + grain * 0.002
        tone = 0.47 + (hard - 0.5) * 0.5 * side + grain * 0.35 + broad * 0.3 - seam * 0.35
        vein = smoothstep(0.7, 0.95, strength(layer + 40)) * side * 0.4

    points = p + directions * relief[:, None]
    colour = dark + (light - dark) * np.clip(tone, 0, 1)[:, None]
    colour += (accent - colour) * np.clip(vein, 0, 1)[:, None]
    # Slow drift between a warmer and a cooler grey keeps it from looking printed.
    drift = fractal(p * 4, seed + 20, 2)[:, None]
    colour *= 1 + drift * np.array([0.10, 0.03, -0.07])
    # A stain where it has lain in the soil.
    stain = smoothstep(0.05, -0.09, (points[:, 2] + half[2] * 0.5 - 0.115) + drift[:, 0] * 0.04)[:, None] * 0.45
    colour += (linear("#4b382b") - colour) * stain
    # Keeps to the space the game sets aside for a rock.
    points[:, 2] += half[2] * 0.5
    return points, np.clip(colour, 0, 1)


def only(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def detailed(look, name, shape, subdivisions=9):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdivisions, radius=1)
    obj = bpy.context.object
    obj.name = "detailed"
    mesh = obj.data
    at = np.empty(len(mesh.vertices) * 3)
    mesh.vertices.foreach_get("co", at)
    at = at.reshape(-1, 3)
    at /= np.linalg.norm(at, axis=1, keepdims=True)
    points, colour = sculpt(at, look, name, shape)
    mesh.vertices.foreach_set("co", points.ravel())
    attribute = mesh.color_attributes.new("colour", "FLOAT_COLOR", "POINT")
    attribute.data.foreach_set("color", np.c_[colour, np.ones(len(colour))].ravel())
    mesh.shade_smooth()
    mesh.update()
    return obj


def simplified(high):
    low = high.copy()
    low.data = high.data.copy()
    low.name = low.data.name = "rock"
    bpy.context.collection.objects.link(low)
    only(low)
    modifier = low.modifiers.new("fewer", "DECIMATE")
    modifier.ratio = TRIANGLES / len(low.data.polygons)
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    low.data.color_attributes.remove(low.data.color_attributes["colour"])
    low.data.shade_smooth()
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(70), island_margin=0.012)
    bpy.ops.object.mode_set(mode="OBJECT")
    return low


def new_material(name):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes = material.node_tree.nodes
    return material, nodes, material.node_tree.links, nodes["Principled BSDF"]


def paint(high):
    """Shows the detailed rock's colours, for a quick look without baking."""
    material, nodes, links, shader = new_material("draft")
    source = nodes.new("ShaderNodeVertexColor")
    source.layer_name = "colour"
    links.new(source.outputs["Color"], shader.inputs["Base Color"])
    shader.inputs["Roughness"].default_value = 0.88
    high.data.materials.append(material)


def bake(high, low):
    scene = bpy.context.scene
    material, nodes, links, shader = new_material("detailed")
    source = nodes.new("ShaderNodeVertexColor")
    source.layer_name = "colour"
    glow = nodes.new("ShaderNodeEmission")
    links.new(source.outputs["Color"], glow.inputs["Color"])
    links.new(glow.outputs["Emission"], nodes["Material Output"].inputs["Surface"])
    high.data.materials.append(material)

    material, nodes, links, shader = new_material("rock")
    low.data.materials.append(material)
    images = {}
    for kind, samples in (("EMIT", 4), ("NORMAL", 4), ("AO", 96)):
        image = bpy.data.images.new(kind.lower(), TEXTURE, TEXTURE, float_buffer=kind != "NORMAL")
        if kind != "EMIT":
            image.colorspace_settings.name = "Non-Color"
        node = nodes.new("ShaderNodeTexImage")
        node.image = image
        nodes.active = node
        scene.cycles.samples = samples
        only(low)
        high.select_set(True)
        bpy.ops.object.bake(
            type=kind, use_selected_to_active=True, cage_extrusion=0.03, max_ray_distance=0.08, margin=12
        )
        images[kind] = (image, node)

    # The game's lights cannot see into cracks, so some of the shade goes into the colour.
    read = lambda image: np.array(image.pixels[:], dtype=np.float64).reshape(-1, 4)
    colour, shade = read(images["EMIT"][0]), read(images["AO"][0])[:, :1]
    colour[:, :3] *= 0.35 + 0.65 * np.clip(shade, 0, 1) ** 1.2
    srgb = np.where(colour <= 0.0031308, colour * 12.92, 1.055 * np.maximum(colour, 1e-9) ** (1 / 2.4) - 0.055)
    srgb[:, 3] = 1
    final = bpy.data.images.new("rock-colour", TEXTURE, TEXTURE)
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
    shader.inputs["Roughness"].default_value = 0.88
    shader.inputs["Metallic"].default_value = 0


def render(rock, path, samples=96):
    """Pictures of the rock, in light like the game's."""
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
    focus.location = (0, 0, max(corner[2] for corner in rock.bound_box) * 0.36)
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
        camera.location = (2.0 * math.cos(angle), 2.0 * math.sin(angle), 0.95)
        lamp.rotation_euler[2] = math.radians(turn + 40)
        scene.render.filepath = f"{path}-{index + 1}.png"
        bpy.ops.render.render(write_still=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--look", choices=LOOKS, required=True)
    parser.add_argument("--shape", choices=SHAPES, default="round")
    parser.add_argument("--glb")
    parser.add_argument("--draft", action="store_true", help="only a quick picture of the detailed rock")
    parser.add_argument("--render", help="folder for pictures")
    options = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.engine = "CYCLES"
    bpy.context.scene.cycles.device = "CPU"
    if options.draft:
        high = detailed(LOOKS[options.look], options.look, options.shape, 8)
        paint(high)
        render(high, os.path.join(os.path.abspath(options.render), f"{options.look}-{options.shape}"), 24)
        return
    high = detailed(LOOKS[options.look], options.look, options.shape)
    low = simplified(high)
    bake(high, low)
    size = np.array(low.bound_box)
    print("ROCK", options.look, options.shape, len(low.data.polygons), "triangles", size.min(0).round(3), size.max(0).round(3))
    bpy.data.objects.remove(high)

    os.makedirs(os.path.dirname(os.path.abspath(options.glb)), exist_ok=True)
    only(low)
    bpy.ops.export_scene.gltf(
        filepath=os.path.abspath(options.glb),
        export_format="GLB",
        use_selection=True,
        export_image_format="WEBP",
        export_image_quality=88,
        export_yup=True,
    )
    if options.render:
        os.makedirs(options.render, exist_ok=True)
        render(low, os.path.join(os.path.abspath(options.render), f"{options.look}-{options.shape}"))


main()
