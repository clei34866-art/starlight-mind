"""
Build 1944 Sartre Huis Clos (No Exit) Second-Empire Windowless Salon -> apps/web/public/models/inst-existentialism.glb.
Coordinates: Z = 0 inlaid parquet salon floor; Back wall at Y = +1.18 with empty arched mirror frame above mantel
and Barbedienne bronze statue; Right wall at X = +1.46 with hinged anim_door_leaf; 3 velvet sofas (burgundy, emerald, indigo)
with copperplate 2D seated silhouettes facing inward; paper-knife on low table.
"""

import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import common as c  # noqa: E402


def build_sofa(idx: int, role: str, center_xy: tuple[float, float], yaw_deg: float):
    cx, cy = center_xy
    yaw = math.radians(yaw_deg)

    seat = c.make_box(
        f"part_sofa-crimson__seat_{idx}",
        size=(0.74, 0.44, 0.16),
        center=(0.0, 0.0, 0.22),
        role=role,
        bevel=0.02,
    )
    back = c.make_box(
        f"part_sofa-crimson__back_{idx}",
        size=(0.76, 0.13, 0.42),
        center=(0.0, 0.18, 0.42),
        rotation=(math.radians(8), 0.0, 0.0),
        role=role,
        bevel=0.022,
    )
    parts = [seat, back]

    # Rolled Second-Empire arms
    for sx in (-1, 1):
        arm = c.make_cylinder(
            f"part_sofa-crimson__arm_{idx}_{sx}",
            radius_bottom=0.075,
            radius_top=0.075,
            height=0.46,
            center=(sx * 0.36, 0.0, 0.32),
            rotation=(math.pi / 2, 0.0, 0.0),
            segs=16,
            role=role,
            bevel=0.008,
        )
        parts.append(arm)

    # Turned brass cabriole legs
    for sx in (-0.31, 0.31):
        for sy in (-0.16, 0.16):
            leg = c.make_cylinder(
                f"part_sofa-crimson__leg_{idx}_{sx}_{sy}",
                radius_bottom=0.016,
                radius_top=0.026,
                height=0.14,
                center=(sx, sy, 0.07),
                segs=12,
                role="brass",
                bevel=0.003,
            )
            parts.append(leg)

    # Copperplate 2D seated figure silhouette on sofa (strictly NO 3D human!)
    sil_pts = [
        (-0.14, 0.06),
        (-0.08, 0.06),
        (-0.05, 0.36),
        (0.05, 0.36),
        (0.08, 0.06),
        (0.14, 0.06),
        (0.15, 0.38),
        (0.17, 0.62),
        (0.10, 0.72),
        (0.05, 0.77),
        (0.07, 0.87),
        (0.0, 0.94),
        (-0.07, 0.87),
        (-0.05, 0.77),
        (-0.10, 0.72),
        (-0.17, 0.62),
        (-0.15, 0.38),
    ]
    sil = c.make_silhouette_plate(
        f"part_sofa-crimson__sil_{idx}_noedge",
        control_pts_xz=sil_pts,
        center=(0.0, 0.04, 0.0),
        thickness=0.016,
        samples_per_seg=4,
        role="silhouette",
    )
    parts.append(sil)

    c.apply_transform(seat)
    c.set_pivot(seat, (0.0, 0.0, 0.0))
    for ch in parts[1:]:
        c.apply_transform(ch)
        c.parent_keep_world(ch, seat)

    seat.location = c.Vector((cx, cy, 0.0))
    seat.rotation_euler = c.Euler((0.0, 0.0, yaw), "XYZ")


def build():
    c.reset_scene()
    ROOT = os.path.dirname(SCRIPT_DIR)
    OUT_PATH = os.path.join(ROOT, "apps", "web", "public", "models", "inst-existentialism.glb")

    # 1. Cutaway Second-Empire Salon Parquet Floor Deck
    c.make_box(
        "part_mantel-no-mirror__floor",
        size=(3.10, 2.55, 0.065),
        center=(0.0, 0.0, -0.0325),
        role="wood",
        bevel=0.012,
    )
    c.make_box(
        "part_mantel-no-mirror__floor_trim",
        size=(3.16, 2.61, 0.022),
        center=(0.0, 0.0, -0.048),
        role="brass",
        bevel=0.004,
    )

    # 2. Windowless Back Wall (Y = +1.18) & Left Explodable Boiserie Wall (X = -1.46)
    wall_y = 1.18
    wall_h = 1.88
    c.make_box(
        "part_mantel-no-mirror__wall_back",
        size=(3.02, 0.14, wall_h),
        center=(0.0, wall_y, wall_h * 0.5),
        role="obsidian",
        bevel=0.01,
    )
    # Left wall with molded boiserie panel trim (explodable via anim_wall_left)
    left_wall = c.make_box(
        "anim_wall_left",
        size=(0.14, 2.48, wall_h),
        center=(-1.46, 0.0, wall_h * 0.5),
        role="obsidian",
        bevel=0.01,
    )
    left_panel = c.make_box(
        "part_mantel-no-mirror__boiserie_l",
        size=(0.025, 1.54, 1.24),
        center=(-1.38, 0.0, 0.96),
        role="brass",
        bevel=0.004,
    )
    c.apply_transform(left_wall)
    c.set_pivot(left_wall, (-1.46, 0.0, 0.0))
    c.apply_transform(left_panel)
    c.parent_keep_world(left_panel, left_wall)

    # Top open ceiling cornice frame (anim_ceiling_ring)
    ceiling = c.make_box(
        "anim_ceiling_ring",
        size=(3.10, 2.52, 0.06),
        center=(0.0, 0.0, wall_h + 0.03),
        role="brass",
        bevel=0.008,
    )
    c.apply_transform(ceiling)
    c.set_pivot(ceiling, (0.0, 0.0, wall_h + 0.03))

    # 3. Right Cutaway Wall with Door Opening & Hinged Salon Door (X = +1.46)
    wall_rx = 1.46
    # Back piers around door opening (opening: Y = -0.36..+0.44, Z = 0..1.58)
    right_frame_parts = [
        c.make_box("part_salon-door__wall_b", size=(0.14, 0.78, wall_h), center=(wall_rx, 0.83, wall_h * 0.5), role="obsidian", bevel=0.008),
        c.make_box("part_salon-door__wall_f", size=(0.14, 0.86, wall_h), center=(wall_rx, -0.79, wall_h * 0.5), role="obsidian", bevel=0.008),
        c.make_box("part_salon-door__wall_lintel", size=(0.14, 0.82, 0.30), center=(wall_rx, 0.04, wall_h - 0.15), role="obsidian", bevel=0.008),
        c.make_box("part_salon-door__jamb_b", size=(0.17, 0.05, 1.58), center=(wall_rx, 0.44, 0.79), role="brass", bevel=0.004),
        c.make_box("part_salon-door__jamb_f", size=(0.17, 0.05, 1.58), center=(wall_rx, -0.36, 0.79), role="brass", bevel=0.004),
        c.make_box("part_salon-door__header", size=(0.17, 0.88, 0.05), center=(wall_rx, 0.04, 1.58), role="brass", bevel=0.004),
    ]
    # Glowing void portal behind open door threshold
    door_void = c.make_box(
        "anim_door_void_noedge",
        size=(0.016, 0.74, 1.52),
        center=(wall_rx + 0.09, 0.04, 0.76),
        role="emissive",
        bevel=0.0,
    )
    right_frame_parts.append(door_void)

    # Hinged Heavy Oak-and-Brass Door Leaf (hinge axis at rear jamb X=1.46, Y=+0.42, Z=0.78)
    hinge_pt = (wall_rx - 0.02, 0.415, 0.78)
    door_leaf = c.make_box(
        "anim_door_leaf",
        size=(0.055, 0.76, 1.54),
        center=(wall_rx - 0.02, 0.04, 0.77),
        role="wood",
        bevel=0.008,
    )
    door_panel_hi = c.make_box(
        "part_salon-door__inset_hi",
        size=(0.068, 0.54, 0.56),
        center=(wall_rx - 0.02, 0.04, 1.12),
        role="brass",
        bevel=0.004,
    )
    door_panel_lo = c.make_box(
        "part_salon-door__inset_lo",
        size=(0.068, 0.54, 0.48),
        center=(wall_rx - 0.02, 0.04, 0.44),
        role="brass",
        bevel=0.004,
    )
    door_handle = c.make_sphere(
        "part_salon-door__knob_noedge",
        radius=0.036,
        center=(wall_rx - 0.065, -0.28, 0.74),
        segs=12,
        rings=10,
        role="brass",
    )
    c.apply_transform(door_leaf)
    c.set_pivot(door_leaf, hinge_pt)
    for ch in (door_panel_hi, door_panel_lo, door_handle):
        c.apply_transform(ch)
        c.parent_keep_world(ch, door_leaf)

    # 4. Fluted Fireplace Mantel + Hollow Empty Mirror Frame (NO Mirror Glass!)
    c.make_box("part_mantel-no-mirror__hearth", size=(1.18, 0.30, 0.06), center=(0.0, wall_y - 0.20, 0.03), role="obsidian", bevel=0.006)
    for sx in (-0.42, 0.42):
        c.make_box(f"part_mantel-no-mirror__jamb_{sx}", size=(0.18, 0.24, 0.88), center=(sx, wall_y - 0.16, 0.48), role="obsidian", bevel=0.01)
    c.make_box("part_mantel-no-mirror__firebox", size=(0.68, 0.14, 0.76), center=(0.0, wall_y - 0.10, 0.42), role="obsidian", bevel=0.004)
    c.make_box("part_mantel-no-mirror__shelf", size=(1.22, 0.30, 0.075), center=(0.0, wall_y - 0.16, 0.94), role="brass", bevel=0.008)

    # Empty Mirror Frame (Strictly hollow interior -> dark wall, zero glass!)
    for sx in (-0.34, 0.34):
        c.make_box(f"part_mantel-no-mirror__m_v_{sx}", size=(0.055, 0.045, 0.68), center=(sx, wall_y - 0.08, 1.38), role="brass", bevel=0.005)
    c.make_box("part_mantel-no-mirror__m_top", size=(0.74, 0.055, 0.06), center=(0.0, wall_y - 0.08, 1.72), role="brass", bevel=0.006)
    c.make_box("part_mantel-no-mirror__m_bot", size=(0.74, 0.055, 0.05), center=(0.0, wall_y - 0.08, 1.04), role="brass", bevel=0.006)

    # 5. Barbedienne Bronze Statue perched atop Mantel Shelf
    st_x, st_y, st_z = 0.0, wall_y - 0.18, 0.98
    c.make_box("part_bronze-statue__pedestal", size=(0.24, 0.18, 0.08), center=(st_x, st_y, st_z + 0.04), role="obsidian", bevel=0.006)
    statue_prof = [
        (0.0, 0.0),
        (0.085, 0.0),
        (0.075, 0.06),
        (0.045, 0.14),
        (0.068, 0.24),
        (0.032, 0.34),
        (0.052, 0.40),
        (0.014, 0.48),
        (0.0, 0.50),
    ]
    c.make_lathe("part_bronze-statue__spire", statue_prof, center=(st_x, st_y, st_z + 0.08), segs=24, role="brass")
    c.make_torus("part_bronze-statue__halo", major_radius=0.09, minor_radius=0.011, center=(st_x, st_y, st_z + 0.42), rotation=(math.pi / 2, 0.0, 0.0), major_segs=24, minor_segs=8, role="brass")

    # 6. Center Low Pedestal Table & Ornate Brass Paper-Knife
    tbl_x, tbl_y = 0.0, -0.05
    c.make_cylinder("part_paper-knife__top", radius_bottom=0.28, radius_top=0.29, height=0.04, center=(tbl_x, tbl_y, 0.44), segs=24, role="wood", bevel=0.006)
    c.make_cylinder("part_paper-knife__stem", radius_bottom=0.045, radius_top=0.035, height=0.40, center=(tbl_x, tbl_y, 0.22), segs=16, role="brass", bevel=0.004)
    c.make_cylinder("part_paper-knife__foot", radius_bottom=0.18, radius_top=0.14, height=0.045, center=(tbl_x, tbl_y, 0.022), segs=24, role="obsidian", bevel=0.006)

    knife_blade = c.make_box("part_paper-knife__blade", size=(0.30, 0.04, 0.012), center=(tbl_x + 0.03, tbl_y, 0.468), rotation=(0.0, 0.0, math.radians(24)), role="brass", bevel=0.003)
    knife_hilt = c.make_cylinder("part_paper-knife__hilt", radius_bottom=0.022, radius_top=0.016, height=0.11, center=(tbl_x - 0.13, tbl_y - 0.07, 0.472), rotation=(0.0, math.pi / 2, math.radians(24)), segs=12, role="obsidian", bevel=0.003)

    # 7. Three Second-Empire Velvet Sofas in Tight Psychological Triangle + 2D Silhouettes
    # Estelle (Burgundy, left-back), Ines (Emerald, right-back), Garcin (Indigo, front-center)
    build_sofa(0, "burgundy", (-0.82, 0.34), -52.0)
    build_sofa(1, "emerald", (0.72, 0.30), 54.0)
    build_sofa(2, "indigo", (0.0, -0.68), 180.0)

    c.export_glb(OUT_PATH)


if __name__ == "__main__":
    build()
