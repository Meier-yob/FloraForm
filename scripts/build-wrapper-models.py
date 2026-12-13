"""Build editable Blender wrapping assets and their web-ready GLB exports.

blender --background --factory-startup --disable-autoexec --python-exit-code 1 \
    --python scripts/build-wrapper-models.py
"""

from math import cos, pi, sin
from pathlib import Path

import bpy
from mathutils import Quaternion


OUTPUT = Path(__file__).resolve().parents[1] / "src" / "assets" / "wrappers"
SOURCE = OUTPUT / "blender"
TAU = 2 * pi
WAIST = 0.56
ROWS = 18

PROFILES = {
    "kraft": {
        "label": "Kraft paper", "color": "c5a180", "roughness": 0.88, "opacity": 1.0,
        "width": 1.04, "front": 1.31, "back": 1.17, "wave": 0.085, "crease": 0.105, "skirt": 0.35,
        "panels": [(-2.6, 0.9, 0.01), (0.71, 3.86, 0.09), (-0.73, 1.03, -0.14)],
        "edge": 0.006, "default_groups": 1,
    },
    "korean": {
        "label": "Korean-style wrapping paper", "color": "e8b9aa", "roughness": 0.68, "opacity": 1.0,
        "width": 1.13, "front": 1.32, "back": 0.98, "wave": 0.033, "crease": 0.032, "skirt": 0.32,
        "panels": [(-3.94, -1.73, 0.14), (-2.29, -0.16, 0.20), (0.09, 2.36, 0.10),
                   (1.83, 4.01, 0.07), (-0.93, 1.07, -0.13)],
        "edge": 0.011, "default_groups": 3,
    },
    "transparent": {
        "label": "Transparent wrapping", "color": "eff6f4", "roughness": 0.22, "opacity": 0.12,
        "width": 1.08, "front": 1.73, "back": 0.61, "wave": 0.09, "crease": 0.115, "skirt": 0.31,
        "panels": [(-2.71, 0.62, 0.04), (0.17, 3.83, 0.10)],
        "edge": 0.012, "default_groups": 1,
    },
    "matte": {
        "label": "Matte wrapping paper", "color": "96a994", "roughness": 0.97, "opacity": 1.0,
        "width": 1.04, "front": 1.39, "back": 1.03, "wave": 0.027, "crease": 0.033, "skirt": 0.35,
        "panels": [(-2.83, -0.03, 0.0), (0.09, 2.92, 0.10), (2.18, 4.11, 0.04), (-1.31, 1.11, -0.17)],
        "edge": 0.012, "default_groups": 2,
    },
    "tissue": {
        "label": "Tissue paper", "color": "d7c7e5", "roughness": 0.94, "opacity": 0.63,
        "width": 1.13, "front": 1.58, "back": 0.74, "wave": 0.145, "crease": 0.092, "skirt": 0.29,
        "panels": [(-2.84, 0.31, 0.03), (-0.48, 2.98, 0.05), (2.38, 4.12, 0.07)],
        "edge": 0.005, "default_groups": 2,
    },
}


def linear_channel(value):
    return value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4


def paper_material(name, profile, tint, white_mix=0.0, opacity=None, roughness=None):
    color = profile["color"]
    linear = [linear_channel(int(color[i:i + 2], 16) / 255) for i in (0, 2, 4)]
    rgb = tuple(min(1.0, (value * (1 - white_mix) + white_mix) * tint) for value in linear)
    alpha = profile["opacity"] if opacity is None else opacity
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    material.use_backface_culling = False
    material.diffuse_color = (*rgb, alpha)
    material["tintMultiplier"] = tint
    material["tintWhiteMix"] = white_mix
    shader = material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*rgb, 1)
    shader.inputs["Roughness"].default_value = profile["roughness"] if roughness is None else roughness
    shader.inputs["Alpha"].default_value = alpha
    if alpha < 1:
        material.surface_render_method = "BLENDED"
    return material


def point(radius, angle, height):
    return (radius * sin(angle), -radius * cos(angle), height)


def mesh_grid(name, parent, columns, rows, coordinate, materials, face_material=None):
    vertices = [coordinate(col / columns, row / rows) for row in range(rows + 1) for col in range(columns + 1)]
    faces = []
    for row in range(rows):
        for col in range(columns):
            start = row * (columns + 1) + col
            faces.append((start, start + 1, start + columns + 2, start + columns + 1))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    for material in materials:
        mesh.materials.append(material)
    for poly in mesh.polygons:
        poly.use_smooth = len(materials) > 1
        if face_material is not None:
            poly.material_index = face_material(poly.index % columns, poly.index // columns)
    return obj


def lower_skirt(profile, layer, materials):
    def coordinate(u, v):
        angle = TAU * u + 0.15
        gathering = 0.016 * sin(angle * 11) + 0.009 * sin(angle * 19 + v * 4)
        radius = 0.218 + (profile["skirt"] - 0.218) * (1 - v) ** 0.72 + gathering
        hem = 0.028 + (0.027 * sin(angle * 5) + 0.013 * sin(angle * 13)) * (1 - v)
        return point(radius, angle, hem + (WAIST - 0.028) * v)

    mesh_grid("Gathered stem skirt", layer, 64, 14, coordinate, materials,
              lambda col, row: 1 if (col % 11 == 5 or (col + row // 4) % 17 == 7) else 0)


def upper_panel(profile, panel, panel_index, layer_index, root, materials, edge, clear):
    start, end, lift = panel
    columns = 36
    layer_shift = (0, 0.24, -0.31, 0.47)[layer_index]

    def coordinate(u, v):
        angle = start + (end - start) * u + layer_shift
        # Each sheet lifts toward the back, leaving the flower heads visible in front.
        back = (1 - cos(angle)) / 2
        corner = (abs(2 * u - 1) ** 2.5) * (0.12 + 0.14 * back)
        ripple = profile["wave"] * (0.65 * sin(angle * 7 + panel_index) + 0.35 * sin(angle * 15))
        top = profile["front"] + profile["back"] * back + lift + corner + ripple - 0.115 * layer_index
        lower = WAIST - 0.025 + 0.009 * layer_index
        z = lower + (top - lower) * v
        # Shared radial profile keeps overlapping sheets separated at the same height.
        rise = max(0, min(1.16, (z - (WAIST - 0.025)) / (profile["front"] + profile["back"] * back - WAIST + 0.2)))
        pleat = profile["crease"] * (0.64 * sin(angle * 10 + 4 * rise) + 0.36 * sin(angle * 17 - 2 * rise))
        rolled_edge = 0.038 * abs(2 * u - 1) ** 6
        radius = 0.216 + layer_index * (0.029 + 0.074 * rise) + panel_index * (0.003 + 0.012 * rise) + (
            profile["width"] * (0.79 + 0.21 * back) - 0.216
        ) * (rise ** 0.9) + pleat * (0.20 + 0.80 * rise) + rolled_edge * rise
        return point(radius, angle, z)

    def crease_material(col, row):
        if clear and (col * 17 + panel_index * 13) % 37 in (3, 11, 19) and row > 1:
            return 2
        if (col + panel_index * 3) % 19 == 3:
            return 1
        return 0

    mesh_grid(f"Folded sheet {panel_index + 1}", root, columns, ROWS, coordinate, materials, crease_material)

    # A narrow strip at the paper lip helps the nearly clear material read from the back as well.
    edge_depth = profile["edge"]
    def rim(u, v):
        x, y, z = coordinate(u, v)
        return (x * 1.003, y * 1.003, z)

    mesh_grid(f"Cut rim {panel_index + 1}", root, columns, 1,
              lambda u, v: rim(u, 1.0 - edge_depth * (1 - v)), [edge])
    if clear:
        for side in (0, 1):
            mesh_grid(f"Film seam {panel_index + 1}.{side + 1}", root, 1, ROWS,
                      lambda u, v, side=side: rim(side + (1 if side == 0 else -1) * 0.012 * u, v), [edge])


def build_profile(identifier, profile):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.context.scene.name = profile["label"]
    root = bpy.data.objects.new(f'{profile["label"]} at bouquet origin', None)
    bpy.context.collection.objects.link(root)
    root["wrapperKind"] = identifier
    root["tieHeight"] = WAIST
    root["defaultGroups"] = profile["default_groups"]

    clear = identifier == "transparent"
    translucent = profile["opacity"] < 1
    materials = (
        paper_material("Paper face", profile, 1, 0.56 if clear else 0),
        paper_material("Soft fold", profile, 0.87 if identifier == "kraft" else 0.94, 0.54 if clear else 0),
        paper_material("Light-catching crease", profile, 1.03, 0.83 if clear else 0.08,
                       opacity=0.26 if clear else None),
    )
    edge = paper_material("Cut paper edge", profile, 0.98, 0.75 if translucent else 0.22,
                          opacity=0.42 if clear else (0.78 if translucent else None))

    groups = []
    for layer_index in range(4):
        layer = bpy.data.objects.new(f"Layer_{layer_index + 1:02d}", None)
        bpy.context.collection.objects.link(layer)
        layer.parent = root
        groups.append(layer)
        if layer_index == 0:
            lower_skirt(profile, layer, materials)
        upper = bpy.data.objects.new(f"Upper_{layer_index + 1:02d}", None)
        bpy.context.collection.objects.link(upper)
        upper.parent = layer
        for panel_index, panel in enumerate(profile["panels"]):
            upper_panel(profile, panel, panel_index, layer_index, upper, materials, edge, clear)

    bpy.ops.export_scene.gltf(
        filepath=str(OUTPUT / f"{identifier}.glb"), export_format="GLB", export_extras=True,
        export_animations=False, export_cameras=False, export_lights=False,
    )
    for layer in groups[profile["default_groups"]:]:
        for child in layer.children_recursive:
            child.hide_set(True)
            child.hide_render = True
        layer.hide_set(True)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                space = area.spaces.active
                space.shading.color_type = "MATERIAL"
                space.region_3d.view_location = (0, 0, 1.12)
                space.region_3d.view_distance = 5.1
                space.region_3d.view_rotation = Quaternion((0.837, 0.54, 0.051, 0.07)).normalized()
                space.overlay.show_floor = False
    bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE / f"{identifier}.blend"), compress=True)


if __name__ == "__main__":
    SOURCE.mkdir(parents=True, exist_ok=True)
    for identifier, profile in PROFILES.items():
        build_profile(identifier, profile)
