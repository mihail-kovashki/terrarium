"""Draws the small picture of a model for the catalogue: thumb.py -- model.glb picture.webp"""
import os
import sys

import bpy

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import thumbnail  # noqa: E402

model, picture = sys.argv[sys.argv.index("--") + 1 :]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.engine = "CYCLES"
bpy.context.scene.cycles.device = "CPU"
bpy.ops.import_scene.gltf(filepath=os.path.abspath(model))
os.makedirs(os.path.dirname(os.path.abspath(picture)), exist_ok=True)
thing = next(o for o in bpy.context.scene.objects if o.type == "MESH")
bpy.ops.object.select_all(action="DESELECT")
thing.select_set(True)
bpy.context.view_layer.objects.active = thing
bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
bpy.ops.object.transform_apply(rotation=True)
thumbnail(thing, picture)
