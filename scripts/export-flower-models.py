"""Export the supplied flower stems with Blender in headless mode.

blender --background --factory-startup --disable-autoexec --python-exit-code 1 \
    --python scripts/export-flower-models.py -- <blend-directory> <output-directory>
"""

import json
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector


CATALOG = Path(__file__).resolve().parents[1] / 'src/assets/flowers/catalog.json'


def srgb(linear):
    return 12.92 * linear if linear <= 0.0031308 else 1.055 * linear ** (1 / 2.4) - 0.055


def exportable_material(material):
    """Transfer the supplied UV color ramps into small, portable color textures."""
    if not material.node_tree:
        return

    nodes = material.node_tree.nodes
    links = material.node_tree.links
    shader = next((node for node in nodes if node.type == 'BSDF_PRINCIPLED'), None)
    if shader is None:
        return

    base_color = shader.inputs['Base Color']
    if base_color.is_linked:
        source = base_color.links[0].from_node
        mix = source if source.type == 'MIX_RGB' else None
        ramp = mix.inputs[1].links[0].from_node if mix else source
        if ramp.type != 'VALTORGB':
            raise ValueError(f'Unsupported base-color shader in {material.name}')

        edge = mix.inputs[0].links[0].from_node if mix else None
        edge_color = mix.inputs[2].default_value if mix else None
        width = 96 if edge else 4
        height = 128
        texture = bpy.data.images.new(f'{material.name} color', width=width, height=height, alpha=False)
        texture.colorspace_settings.name = 'sRGB'

        pixels = []
        for y in range(height):
            tint = ramp.color_ramp.evaluate(y / (height - 1))
            for x in range(width):
                amount = edge.color_ramp.evaluate(x / (width - 1))[0] if edge else 0
                rgb = [srgb(tint[i] * (1 - amount) + edge_color[i] * amount) for i in range(3)] if edge else [srgb(v) for v in tint[:3]]
                pixels.extend((*rgb, 1.0))

        texture.pixels.foreach_set(pixels)
        texture.pack()
        texture_node = nodes.new('ShaderNodeTexImage')
        texture_node.image = texture
        links.new(texture_node.outputs['Color'], base_color)

    # Blender's procedural bump nodes cannot be carried directly by glTF.
    for link in list(shader.inputs['Normal'].links):
        links.remove(link)


def model_parts(root):
    return [
        obj for obj in root.children_recursive
        if obj.type in {'MESH', 'CURVE'} and not obj.hide_render
    ]


def extract_model(model_id, filename, root_name, stem_name, ratio, source):
    bpy.ops.wm.open_mainfile(filepath=str(source / filename), use_scripts=False, load_ui=False)
    depsgraph = bpy.context.evaluated_depsgraph_get()
    root = bpy.context.scene.objects[root_name]
    meshes = {}

    for obj in model_parts(root):
        evaluated = obj.evaluated_get(depsgraph)
        mesh = bpy.data.meshes.new_from_object(evaluated, preserve_all_data_layers=True, depsgraph=depsgraph)
        if mesh is not None and mesh.polygons:
            mesh.transform(evaluated.matrix_world)
            meshes[obj.name] = mesh

    if stem_name not in meshes:
        matches = [name for name in meshes if any(word in name.lower() for word in ('main stem', 'jointed stem', 'leafless cut stem', 'center stem'))]
        if len(matches) == 1:
            stem_name = matches[0]

    if not meshes or stem_name not in meshes:
        raise ValueError(f'Missing geometry for {model_id}')

    stem = meshes[stem_name].vertices
    foot_z = min(vertex.co.z for vertex in stem)
    stem_depth = max(vertex.co.z for vertex in stem) - foot_z
    foot = [vertex.co for vertex in stem if vertex.co.z <= foot_z + stem_depth * 0.024]
    highest = max(vertex.co.z for mesh in meshes.values() for vertex in mesh.vertices)
    lowest = min(vertex.co.z for mesh in meshes.values() for vertex in mesh.vertices)
    origin = Vector((sum(point.x for point in foot) / len(foot), sum(point.y for point in foot) / len(foot), lowest))
    normalize = Matrix.Scale(1 / (highest - lowest), 4) @ Matrix.Translation(-origin)

    scene = bpy.data.scenes.new(f'{model_id} web export')
    bpy.context.window.scene = scene

    parts = []
    for name, mesh in meshes.items():
        mesh.transform(normalize)
        part = bpy.data.objects.new(name, mesh)
        scene.collection.objects.link(part)
        if ratio < 1 and len(mesh.polygons) > 175:
            decimate = part.modifiers.new('Web mesh reduction', 'DECIMATE')
            decimate.ratio = ratio
            bpy.context.view_layer.objects.active = part
            bpy.ops.object.modifier_apply(modifier=decimate.name)
        parts.append(part)

    for material in {mat for part in parts for mat in part.data.materials if mat is not None}:
        exportable_material(material)

    for part in parts:
        part.select_set(True)
    model = parts[0]
    bpy.context.view_layer.objects.active = model
    bpy.ops.object.join()
    model.name = model_id
    model.data.name = f'{model_id} geometry'
    return scene, model


def target_at(obj, point):
    obj.rotation_euler = (point - obj.location).to_track_quat('-Z', 'Y').to_euler()


def render_thumbnail(scene, model, target):
    bloom = [vertex.co for vertex in model.data.vertices if vertex.co.z >= 0.70]
    bounds = [Vector(tuple(op(point[i] for point in bloom) for i in range(3))) for op in (min, max)]
    center = (bounds[0] + bounds[1]) / 2
    size = bounds[1] - bounds[0]

    camera = bpy.data.objects.new('Thumbnail camera', bpy.data.cameras.new('Thumbnail camera'))
    scene.collection.objects.link(camera)
    scene.camera = camera
    camera.location = center + Vector((0.67, -1.80, 1.07))
    target_at(camera, center)
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = max(size.x, size.y, size.z) * 1.32

    for label, location, power, light_size in (
        ('Key', (0.8, -1.0, 1.7), 120, 1.0),
        ('Fill', (-1.0, -0.5, 1.2), 56, 1.2),
        ('Rim', (0.1, 1.0, 1.8), 75, 1.0),
    ):
        light = bpy.data.objects.new(label, bpy.data.lights.new(label, 'AREA'))
        scene.collection.objects.link(light)
        light.location = location
        light.data.energy = power
        light.data.size = light_size
        target_at(light, center)

    scene.world = bpy.data.worlds.new('Thumbnail world')
    scene.world.color = (0.24, 0.24, 0.24)
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 8
    scene.render.film_transparent = True
    scene.render.resolution_x = 144
    scene.render.resolution_y = 144
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.filepath = str(target)
    bpy.ops.render.render(write_still=True)


def main():
    source_arg, output_arg, *only = sys.argv[sys.argv.index('--') + 1:]
    source, output = Path(source_arg).resolve(), Path(output_arg).resolve()
    output.mkdir(parents=True, exist_ok=True)

    for flower in json.loads(CATALOG.read_text(encoding='utf-8')):
        for variant in flower['variants']:
            model_id = variant.get('asset', f"{flower['id']}-{variant['id']}")
            if only and flower['id'] not in only and model_id not in only:
                continue
            scene, model = extract_model(model_id, flower['source'], variant['root'], variant['stem'], flower['reduction'], source)
            model.data.calc_loop_triangles()
            print(f'FLORAFORM {model_id}: {len(model.data.loop_triangles)} triangles', flush=True)
            bpy.ops.export_scene.gltf(
                filepath=str(output / f'{model_id}.glb'), export_format='GLB',
                use_selection=True, export_animations=False, export_image_format='AUTO',
                export_meshopt_compression_enable=True, export_meshopt_extension='EXT_meshopt_compression',
            )
            render_thumbnail(scene, model, output / f'{model_id}.png')


if __name__ == '__main__':
    main()
