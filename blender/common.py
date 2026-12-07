"""
Starlight Mind — Blender 5.2 LTS Procedural Sculpting & Draco GLB Export Toolkit.

Blender 5.2 API guardrails:
- Never use removed `mesh.use_auto_smooth` or `bsdf.inputs['Specular']`.
- Always build in Blender Z-up coordinates with diorama floor at Z = 0.
- `export_glb(..., export_yup=True)` converts to Three.js Y-up with floor at Y = 0.
- Object naming conventions:
    * `part_<id>__<subname>` -> automatically tagged `userData.partId = '<id>'` in Three.js.
    * `anim_<name>`          -> directly queryable via `model.byName.get('anim_<name>')`.
    * `*_noedge`             -> skips EdgesGeometry overlay in Three.js (for smooth glass/silhouettes).
- Material slots named `mat_<role>` are mapped to semantic copperplate shaders at load time.
"""

from __future__ import annotations

import math
import os
import bmesh
import bpy
from mathutils import Euler, Matrix, Vector


ROLE_SPECS = {
    "obsidian": ((0.03, 0.04, 0.08, 1.0), 0.15, 0.65),
    "wood": ((0.12, 0.08, 0.05, 1.0), 0.05, 0.58),
    "brass": ((0.85, 0.64, 0.25, 1.0), 0.88, 0.28),
    "glass": ((0.55, 0.72, 0.78, 0.28), 0.0, 0.06),
    "ceramic": ((0.22, 0.20, 0.18, 1.0), 0.05, 0.45),
    "emissive": ((0.95, 0.86, 0.66, 1.0), 0.15, 0.20),
    "silhouette": ((0.02, 0.03, 0.06, 1.0), 0.0, 0.90),
    "burgundy": ((0.14, 0.03, 0.04, 1.0), 0.05, 0.75),
    "emerald": ((0.03, 0.10, 0.07, 1.0), 0.05, 0.75),
    "indigo": ((0.03, 0.05, 0.14, 1.0), 0.05, 0.75),
}


def reset_scene() -> None:
    """Clear all objects, meshes, curves, materials, and orphan data blocks."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)


def get_mat(role: str) -> bpy.types.Material:
    """Return or create semantic material `mat_<role>` using safe Blender 5.2 BSDF sockets."""
    name = f"mat_{role}"
    existing = bpy.data.materials.get(name)
    if existing:
        return existing

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf:
        base_col, metallic, roughness = ROLE_SPECS.get(role, ROLE_SPECS["obsidian"])
        if "Base Color" in bsdf.inputs:
            bsdf.inputs["Base Color"].default_value = base_col
        if "Metallic" in bsdf.inputs:
            bsdf.inputs["Metallic"].default_value = metallic
        if "Roughness" in bsdf.inputs:
            bsdf.inputs["Roughness"].default_value = roughness
    return mat


def link_obj(obj: bpy.types.Object) -> bpy.types.Object:
    col = bpy.context.scene.collection
    if obj.name not in col.objects:
        col.objects.link(obj)
    return obj


def set_smooth(obj: bpy.types.Object, smooth: bool = True) -> None:
    if obj.type != "MESH" or not obj.data:
        return
    for poly in obj.data.polygons:
        poly.use_smooth = smooth


def add_bevel(obj: bpy.types.Object, width: float = 0.012, segments: int = 2) -> None:
    if width <= 0 or obj.type != "MESH":
        return
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(30.0)


def apply_transform(obj: bpy.types.Object) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)


def set_pivot(obj: bpy.types.Object, world_pivot: tuple[float, float, float]) -> None:
    """Shift mesh vertices so object origin sits cleanly at `world_pivot` without moving visual pose."""
    bpy.context.view_layer.update()
    pv = Vector(world_pivot)
    delta = obj.matrix_world.inverted() @ pv
    if obj.type == "MESH" and obj.data:
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.translate(bm, verts=bm.verts, vec=-delta)
        bm.to_mesh(obj.data)
        bm.free()
        obj.data.update()
    obj.location = pv


def parent_keep_world(child: bpy.types.Object, parent: bpy.types.Object) -> None:
    """Attach `child` under `parent` AFTER `set_pivot(parent, ...)` while preserving exact world pose."""
    bpy.context.view_layer.update()
    mw = child.matrix_world.copy()
    child.parent = parent
    child.matrix_parent_inverse = parent.matrix_world.inverted()
    child.matrix_world = mw


def make_box(
    name: str,
    size: tuple[float, float, float],
    center: tuple[float, float, float] = (0.0, 0.0, 0.0),
    rotation: tuple[float, float, float] = (0.0, 0.0, 0.0),
    role: str = "obsidian",
    bevel: float = 0.012,
    bevel_segments: int = 2,
    smooth: bool = True,
) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(center)
    obj.rotation_euler = Euler(rotation, "XYZ")
    obj.data.materials.append(get_mat(role))
    link_obj(obj)
    set_smooth(obj, smooth)
    if bevel > 0:
        add_bevel(obj, bevel, bevel_segments)
    return obj


def make_cylinder(
    name: str,
    radius_bottom: float,
    radius_top: float,
    height: float,
    center: tuple[float, float, float] = (0.0, 0.0, 0.0),
    rotation: tuple[float, float, float] = (0.0, 0.0, 0.0),
    segs: int = 28,
    role: str = "brass",
    cap_ends: bool = True,
    bevel: float = 0.006,
    smooth: bool = True,
) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=cap_ends,
        cap_tris=False,
        segments=segs,
        radius1=radius_bottom,
        radius2=radius_top,
        depth=height,
    )
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(center)
    obj.rotation_euler = Euler(rotation, "XYZ")
    obj.data.materials.append(get_mat(role))
    link_obj(obj)
    set_smooth(obj, smooth)
    if bevel > 0 and cap_ends:
        add_bevel(obj, bevel, 2)
    return obj


def make_sphere(
    name: str,
    radius: float,
    center: tuple[float, float, float] = (0.0, 0.0, 0.0),
    segs: int = 24,
    rings: int = 16,
    role: str = "emissive",
    scale: tuple[float, float, float] = (1.0, 1.0, 1.0),
) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=radius)
    if scale != (1.0, 1.0, 1.0):
        bmesh.ops.scale(bm, vec=Vector(scale), verts=bm.verts)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(center)
    obj.data.materials.append(get_mat(role))
    link_obj(obj)
    set_smooth(obj, True)
    return obj


def make_lathe(
    name: str,
    profile_rz: list[tuple[float, float]],
    center: tuple[float, float, float] = (0.0, 0.0, 0.0),
    rotation: tuple[float, float, float] = (0.0, 0.0, 0.0),
    segs: int = 32,
    role: str = "brass",
    close_loop: bool = False,
) -> bpy.types.Object:
    """Spin a 2D (radius, z) profile around the local Z axis into a smooth lathe object."""
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    verts = [bm.verts.new((max(0.0, r), 0.0, z)) for (r, z) in profile_rz]
    edges = [bm.edges.new((verts[i], verts[i + 1])) for i in range(len(verts) - 1)]
    if close_loop and len(verts) > 2:
        edges.append(bm.edges.new((verts[-1], verts[0])))

    geom = list(verts) + list(edges)
    bmesh.ops.spin(
        bm,
        geom=geom,
        cent=Vector((0.0, 0.0, 0.0)),
        axis=Vector((0.0, 0.0, 1.0)),
        angle=math.tau,
        steps=segs,
        use_merge=True,
    )
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(center)
    obj.rotation_euler = Euler(rotation, "XYZ")
    obj.data.materials.append(get_mat(role))
    link_obj(obj)
    set_smooth(obj, True)
    return obj


def make_tube(
    name: str,
    points: list[tuple[float, float, float]],
    radius: float = 0.025,
    bevel_res: int = 4,
    curve_res: int = 12,
    role: str = "brass",
    use_fill_caps: bool = True,
) -> bpy.types.Object:
    """Create a smooth rounded pipe/conduit/arch along 3D spline points and convert to clean mesh."""
    curve_data = bpy.data.curves.new(name + "_curve", type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.resolution_u = curve_res
    curve_data.bevel_depth = radius
    curve_data.bevel_resolution = bevel_res
    curve_data.use_fill_caps = use_fill_caps

    spline = curve_data.splines.new("NURBS")
    spline.points.add(len(points) - 1)
    for i, pt in enumerate(points):
        spline.points[i].co = (pt[0], pt[1], pt[2], 1.0)
    spline.use_endpoint_u = True
    spline.order_u = min(4, len(points))

    curve_obj = bpy.data.objects.new(name, curve_data)
    curve_obj.data.materials.append(get_mat(role))
    link_obj(curve_obj)

    bpy.ops.object.select_all(action="DESELECT")
    curve_obj.select_set(True)
    bpy.context.view_layer.objects.active = curve_obj
    bpy.ops.object.convert(target="MESH")
    set_smooth(curve_obj, True)
    return curve_obj


def make_torus(
    name: str,
    major_radius: float,
    minor_radius: float,
    center: tuple[float, float, float] = (0.0, 0.0, 0.0),
    rotation: tuple[float, float, float] = (0.0, 0.0, 0.0),
    major_segs: int = 48,
    minor_segs: int = 12,
    role: str = "brass",
) -> bpy.types.Object:
    pts = []
    # Use a cyclic NURBS circle or manual bmesh torus for exact dimensions without operator context quirks
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    verts = []
    for i in range(minor_segs):
        a = (i / minor_segs) * math.tau
        r = major_radius + math.cos(a) * minor_radius
        z = math.sin(a) * minor_radius
        verts.append(bm.verts.new((r, 0.0, z)))
    edges = [bm.edges.new((verts[i], verts[(i + 1) % minor_segs])) for i in range(minor_segs)]
    bmesh.ops.spin(
        bm,
        geom=verts + edges,
        cent=Vector((0.0, 0.0, 0.0)),
        axis=Vector((0.0, 0.0, 1.0)),
        angle=math.tau,
        steps=major_segs,
        use_merge=True,
    )
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(center)
    obj.rotation_euler = Euler(rotation, "XYZ")
    obj.data.materials.append(get_mat(role))
    link_obj(obj)
    set_smooth(obj, True)
    return obj


def _catmull_rom_closed(pts: list[tuple[float, float]], samples_per_seg: int) -> list[tuple[float, float]]:
    if samples_per_seg <= 1 or len(pts) < 4:
        return pts
    out: list[tuple[float, float]] = []
    n = len(pts)
    for i in range(n):
        p0 = Vector(pts[(i - 1) % n])
        p1 = Vector(pts[i])
        p2 = Vector(pts[(i + 1) % n])
        p3 = Vector(pts[(i + 2) % n])
        for s in range(samples_per_seg):
            t = s / samples_per_seg
            t2 = t * t
            t3 = t2 * t
            v = 0.5 * (
                (2.0 * p1)
                + (-p0 + p2) * t
                + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
                + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
            )
            out.append((v.x, v.y))
    return out


def make_silhouette_plate(
    name: str,
    control_pts_xz: list[tuple[float, float]],
    center: tuple[float, float, float] = (0.0, 0.0, 0.0),
    rotation: tuple[float, float, float] = (0.0, 0.0, 0.0),
    thickness: float = 0.016,
    samples_per_seg: int = 5,
    role: str = "silhouette",
) -> bpy.types.Object:
    """
    Build a thin copperplate 2D silhouette plate in the X-Z upright plane using
    Catmull-Rom smooth contour sampling. Strictly honors P3 no-3D-human/animal constraint.
    """
    smooth_pts = _catmull_rom_closed(control_pts_xz, samples_per_seg)
    curve_data = bpy.data.curves.new(name + "_curve", type="CURVE")
    curve_data.dimensions = "2D"
    curve_data.fill_mode = "BOTH"
    curve_data.extrude = thickness * 0.5
    curve_data.bevel_depth = thickness * 0.14
    curve_data.bevel_resolution = 1

    spline = curve_data.splines.new("POLY")
    spline.points.add(len(smooth_pts) - 1)
    for i, (x, z) in enumerate(smooth_pts):
        spline.points[i].co = (x, z, 0.0, 1.0)
    spline.use_cyclic_u = True

    obj = bpy.data.objects.new(name, curve_data)
    # 2D curve lies in X-Y plane; rotate +90deg on X so it stands vertically in X-Z plane
    obj.rotation_euler = Euler((math.pi / 2 + rotation[0], rotation[1], rotation[2]), "XYZ")
    obj.location = Vector(center)
    obj.data.materials.append(get_mat(role))
    link_obj(obj)

    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target="MESH")
    set_smooth(obj, True)
    return obj


def make_stage_disc(radius: float = 1.9, height: float = 0.055) -> list[bpy.types.Object]:
    """Museum circular astrolabe plinth floor with bevelled brass trim ring at Z = 0."""
    disc = make_cylinder(
        "part_stage__disc",
        radius_bottom=radius + 0.03,
        radius_top=radius,
        height=height,
        center=(0.0, 0.0, -height * 0.5),
        segs=56,
        role="obsidian",
        bevel=0.008,
    )
    trim = make_torus(
        "part_stage__rim",
        major_radius=radius - 0.005,
        minor_radius=0.014,
        center=(0.0, 0.0, -0.004),
        major_segs=64,
        minor_segs=10,
        role="brass",
    )
    return [disc, trim]


def export_glb(out_path: str) -> int:
    """Apply modifiers cleanly and export Y-up Draco-compressed GLB."""
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)

    # Apply modifiers cleanly so pivoted transforms stay intact
    for obj in list(bpy.context.scene.objects):
        if obj.type == "MESH" and obj.modifiers:
            bpy.ops.object.select_all(action="DESELECT")
            obj.select_set(True)
            bpy.context.view_layer.objects.active = obj
            for mod in list(obj.modifiers):
                try:
                    bpy.ops.object.modifier_apply(modifier=mod.name)
                except RuntimeError:
                    pass

    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_yup=True,
        export_apply=False,
        export_normals=True,
        export_materials="EXPORT",
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
    )
    size = os.path.getsize(out_path)
    print(f"[BLENDER_EXPORT] {out_path} -> {size} bytes ({size / 1024:.1f} KB)")
    return size
