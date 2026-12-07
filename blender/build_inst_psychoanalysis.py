"""
Build Freud Iceberg Cutaway (First & Second Topology + Defense Baffle Ring) -> apps/web/public/models/inst-psychoanalysis.glb.
Coordinates: Z = 0 astrolabe base; translucent ocean waterline disc at Z = 1.24;
conscious peak Z = 1.25..1.98; open cutaway abyssal monolith Z = 0.14..1.22 exposing anim_core_id / ego / superego.
"""

import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import common as c  # noqa: E402


def build():
    c.reset_scene()
    ROOT = os.path.dirname(SCRIPT_DIR)
    OUT_PATH = os.path.join(ROOT, "apps", "web", "public", "models", "inst-psychoanalysis.glb")

    # 1. Abyssal Astrolabe Stage Disc
    c.make_stage_disc(radius=1.95, height=0.055)

    # 2. Translucent Sea Waterline Disc & Compass Horizon Brass Rim at Z = 1.24
    wl_z = 1.24
    c.make_cylinder(
        "part_waterline__surface_noedge",
        radius_bottom=1.52,
        radius_top=1.52,
        height=0.018,
        center=(0.0, 0.0, wl_z),
        segs=48,
        role="glass",
        bevel=0.0,
    )
    c.make_torus(
        "part_waterline__compass_rim",
        major_radius=1.54,
        minor_radius=0.018,
        center=(0.0, 0.0, wl_z),
        major_segs=56,
        minor_segs=10,
        role="brass",
    )
    # 4 Brass Depth Gauge Pillars supporting waterline frame at 45/135/225/315 deg
    for k in range(4):
        ang = math.radians(45 + k * 90)
        px = math.cos(ang) * 1.48
        py = math.sin(ang) * 1.48
        c.make_cylinder(
            f"part_waterline__stanchion_{k}",
            radius_bottom=0.022,
            radius_top=0.018,
            height=wl_z,
            center=(px, py, wl_z * 0.5),
            segs=12,
            role="brass",
            bevel=0.002,
        )

    # 3. Movable Translucent Sliding Depth Scan Ring (controlled by sliceDepth slider)
    scan_ring = c.make_torus(
        "anim_scan_ring",
        major_radius=1.18,
        minor_radius=0.016,
        center=(0.0, 0.0, 0.90),
        major_segs=48,
        minor_segs=8,
        role="emissive",
    )
    c.apply_transform(scan_ring)
    c.set_pivot(scan_ring, (0.0, 0.0, 0.90))

    # 4. Conscious Glacial Peak above Waterline (Z = 1.24..1.98)
    c.make_cylinder(
        "part_conscious__peak_noedge",
        radius_bottom=0.58,
        radius_top=0.05,
        height=0.72,
        center=(0.0, 0.0, 1.60),
        segs=7,
        role="glass",
        bevel=0.01,
        smooth=False,
    )
    for k in range(5):
        ang = k * (math.tau / 5) + 0.25
        rx = math.cos(ang) * 0.42
        ry = math.sin(ang) * 0.42
        c.make_tube(
            f"part_conscious__rib_{k}",
            [(rx, ry, 1.25), (rx * 0.52, ry * 0.52, 1.62), (0.0, 0.0, 1.97)],
            radius=0.012,
            bevel_res=3,
            curve_res=6,
            role="brass",
        )

    # 5. Deep Abyssal Unconscious Cutaway Monolith (Left/Right Explodable Cutaway Hulls Z = 0.14..1.22)
    hull_specs = [
        ("anim_hull_left", (-0.54, 0.16), math.radians(-22), "part_unconscious__hull_l"),
        ("anim_hull_right", (0.54, 0.16), math.radians(22), "part_unconscious__hull_r"),
    ]
    for anim_name, (hx, hy), h_rot, trim_name in hull_specs:
        shell = c.make_cylinder(
            anim_name,
            radius_bottom=0.38,
            radius_top=0.68,
            height=1.04,
            center=(hx, hy, 0.68),
            rotation=(0.0, 0.0, h_rot),
            segs=7,
            role="obsidian",
            bevel=0.014,
            smooth=False,
        )
        c.apply_transform(shell)
        c.set_pivot(shell, (hx, hy, 0.68))

        collar = c.make_torus(
            trim_name,
            major_radius=0.64,
            minor_radius=0.014,
            center=(hx, hy, 1.18),
            major_segs=24,
            minor_segs=6,
            role="brass",
        )
        c.apply_transform(collar)
        c.parent_keep_world(collar, shell)

    # Rear obsidian anchor wedge connecting monoliths without blocking front cutaway
    c.make_cylinder(
        "part_unconscious__keel",
        radius_bottom=0.22,
        radius_top=0.46,
        height=1.04,
        center=(0.0, 0.34, 0.68),
        segs=7,
        role="obsidian",
        bevel=0.01,
        smooth=False,
    )

    # 6. Inner Second-Topology Core: Id (Z = 0.46), Ego Armillary Sphere (Z = 1.16), Superego Crown (Z = 1.56)
    id_core = c.make_cylinder(
        "anim_core_id",
        radius_bottom=0.22,
        radius_top=0.28,
        height=0.36,
        center=(0.0, -0.05, 0.46),
        segs=8,
        role="emissive",
        bevel=0.012,
        smooth=False,
    )
    c.apply_transform(id_core)
    c.set_pivot(id_core, (0.0, -0.05, 0.46))

    ego_core = c.make_sphere(
        "anim_core_ego_noedge",
        radius=0.14,
        center=(0.0, -0.05, 1.14),
        segs=16,
        rings=12,
        role="emissive",
    )
    ego_ring1 = c.make_torus("part_id-ego-superego__ego_r1", major_radius=0.24, minor_radius=0.012, center=(0.0, -0.05, 1.14), rotation=(math.radians(35), 0.0, 0.0), major_segs=32, minor_segs=8, role="brass")
    ego_ring2 = c.make_torus("part_id-ego-superego__ego_r2", major_radius=0.24, minor_radius=0.012, center=(0.0, -0.05, 1.14), rotation=(0.0, math.radians(55), 0.0), major_segs=32, minor_segs=8, role="brass")
    c.apply_transform(ego_core)
    c.set_pivot(ego_core, (0.0, -0.05, 1.14))
    for r_obj in (ego_ring1, ego_ring2):
        c.apply_transform(r_obj)
        c.parent_keep_world(r_obj, ego_core)

    superego = c.make_cylinder(
        "anim_core_superego",
        radius_bottom=0.18,
        radius_top=0.02,
        height=0.28,
        center=(0.0, -0.05, 1.58),
        segs=6,
        role="emissive",
        bevel=0.008,
        smooth=False,
    )
    superego_crown = c.make_torus("part_id-ego-superego__crown", major_radius=0.20, minor_radius=0.010, center=(0.0, -0.05, 1.48), major_segs=24, minor_segs=8, role="brass")
    c.apply_transform(superego)
    c.set_pivot(superego, (0.0, -0.05, 1.54))
    c.apply_transform(superego_crown)
    c.parent_keep_world(superego_crown, superego)

    # 7. Mechanical Brass Defense Baffle Ring (Pivoted at Z = 1.04) with 8 Shutter Vanes
    def_z = 1.04
    def_ring = c.make_torus(
        "anim_defense_ring",
        major_radius=0.86,
        minor_radius=0.016,
        center=(0.0, 0.0, def_z),
        major_segs=48,
        minor_segs=8,
        role="brass",
    )
    vanes = []
    for k in range(8):
        ang = (k / 8.0) * math.tau
        vx = math.cos(ang) * 0.86
        vy = math.sin(ang) * 0.86
        vane = c.make_box(
            f"part_defense-ring__vane_{k}",
            size=(0.14, 0.024, 0.14),
            center=(vx, vy, def_z),
            rotation=(math.radians(22), 0.0, ang + math.pi / 2),
            role="brass",
            bevel=0.004,
        )
        vanes.append(vane)

    c.apply_transform(def_ring)
    c.set_pivot(def_ring, (0.0, 0.0, def_z))
    for v in vanes:
        c.apply_transform(v)
        c.parent_keep_world(v, def_ring)

    c.export_glb(OUT_PATH)


if __name__ == "__main__":
    build()
