"""
Build 1938 Skinner Operant Conditioning Box + Cumulative Recorder -> apps/web/public/models/inst-behaviorism.glb.
Coordinates: Z = 0 museum disc top; mahogany plinth Z = 0..0.14; grid floor Z = 0.175;
chamber glass roof at Z = 1.44; external Cumulative Recorder at X = -1.36.
Strictly NO 3D animal mesh (uses abstract emissive organism light node inside chamber).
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
    OUT_PATH = os.path.join(ROOT, "apps", "web", "public", "models", "inst-behaviorism.glb")

    # 1. Astrolabe Stage Disc
    c.make_stage_disc(radius=2.0, height=0.055)

    # 2. Main Mahogany Laboratory Plinth (cx = -0.18, cy = 0.0, top Z = 0.14)
    c.make_box(
        "part_chamber__plinth",
        size=(2.95, 1.46, 0.14),
        center=(-0.18, 0.0, 0.07),
        role="wood",
        bevel=0.012,
    )
    c.make_box(
        "part_chamber__plinth_trim",
        size=(3.01, 1.52, 0.03),
        center=(-0.18, 0.0, 0.025),
        role="brass",
        bevel=0.004,
    )

    # 3. Skinner Chamber Box Frame (centered at X = +0.26, Y = 0.0, Z = 0.14..1.42)
    box_cx, box_cy = 0.26, 0.0
    box_w, box_d, box_h = 1.54, 1.12, 1.24
    base_z = 0.14

    # Brass corner stanchions & upper/lower frame rails
    for sx in (-1, 1):
        for sy in (-1, 1):
            c.make_box(
                f"part_chamber__post_{sx}_{sy}",
                size=(0.055, 0.055, box_h),
                center=(box_cx + sx * (box_w * 0.5 - 0.025), box_cy + sy * (box_d * 0.5 - 0.025), base_z + box_h * 0.5),
                role="brass",
                bevel=0.005,
            )
    for sz in (base_z + 0.025, base_z + box_h - 0.025):
        for sy in (-1, 1):
            c.make_box(
                f"part_chamber__rail_x_{sz:.2f}_{sy}",
                size=(box_w, 0.04, 0.04),
                center=(box_cx, box_cy + sy * (box_d * 0.5 - 0.025), sz),
                role="brass",
                bevel=0.004,
            )
        for sx in (-1, 1):
            c.make_box(
                f"part_chamber__rail_y_{sz:.2f}_{sx}",
                size=(0.04, box_d, 0.04),
                center=(box_cx + sx * (box_w * 0.5 - 0.025), box_cy, sz),
                role="brass",
                bevel=0.004,
            )

    # Back Acoustic Wall & Right Intelligence Panel Wall (obsidian)
    c.make_box(
        "part_chamber__wall_back",
        size=(box_w - 0.06, 0.045, box_h - 0.08),
        center=(box_cx, box_cy + box_d * 0.5 - 0.02, base_z + box_h * 0.5),
        role="obsidian",
        bevel=0.006,
    )
    c.make_box(
        "part_chamber__wall_right",
        size=(0.055, box_d - 0.06, box_h - 0.08),
        center=(box_cx + box_w * 0.5 - 0.025, box_cy, base_z + box_h * 0.5),
        role="obsidian",
        bevel=0.006,
    )

    # Removable Front & Left Blown-Glass Observation Walls + Ventilated Roof (anim_ for explode view)
    front_glass = c.make_box(
        "anim_chamber_front_noedge",
        size=(box_w - 0.12, 0.018, box_h - 0.12),
        center=(box_cx, box_cy - box_d * 0.5 + 0.02, base_z + box_h * 0.5),
        role="glass",
        bevel=0.0,
    )
    front_glass.name = "part_chamber__anim_chamber_front_noedge"
    # Keep deterministic name directly for loader + part tag via clean parenting or explicit tag:
    # Actually let's use anim_ names inside parent part_ or set parent_keep_world under a part_ wrapper!
    #Wait: loadCopperplateModel extracts partId from ANY ancestor named `part_<id>__`, OR object name!
    # Look at common.py doc & loadCopperplateModel: if we use `bpy.data.objects.new` Empty parent named `part_chamber__explode` and child `anim_chamber_front_noedge`, BOTH `res.byName.get('anim_chamber_front_noedge')` AND `userData.partId === 'chamber'` work simultaneously!
    # Even cleaner: let's parent anim objects to empty `part_<id>__group` when both `partId` and `anim_` lookup are needed!
    # Let's check front_glass / left_glass / roof naming:
    front_glass.name = "anim_chamber_front_noedge"
    c.apply_transform(front_glass)
    c.set_pivot(front_glass, (box_cx, box_cy - box_d * 0.5 + 0.02, base_z + box_h * 0.5))

    left_glass = c.make_box(
        "anim_chamber_left_noedge",
        size=(0.018, box_d - 0.12, box_h - 0.12),
        center=(box_cx - box_w * 0.5 + 0.02, box_cy, base_z + box_h * 0.5),
        role="glass",
        bevel=0.0,
    )
    c.apply_transform(left_glass)
    c.set_pivot(left_glass, (box_cx - box_w * 0.5 + 0.02, box_cy, base_z + box_h * 0.5))

    roof = c.make_box(
        "anim_chamber_roof",
        size=(box_w + 0.04, box_d + 0.04, 0.055),
        center=(box_cx, box_cy, base_z + box_h + 0.015),
        role="obsidian",
        bevel=0.008,
    )
    c.apply_transform(roof)
    c.set_pivot(roof, (box_cx, box_cy, base_z + box_h + 0.015))
    for lx in (-0.36, 0.0, 0.36):
        slat = c.make_box(
            f"part_chamber__roof_slat_{lx}",
            size=(0.24, 0.68, 0.022),
            center=(box_cx + lx, box_cy, base_z + box_h + 0.048),
            role="brass",
            bevel=0.003,
        )
        c.apply_transform(slat)
        c.parent_keep_world(slat, roof)

    # 4. Electrified Copper-Brass Grid Floor inside Chamber (15 bars)
    c.make_box(
        "part_grid-floor__subtray",
        size=(box_w - 0.12, box_d - 0.12, 0.025),
        center=(box_cx, box_cy, base_z + 0.025),
        role="obsidian",
        bevel=0.004,
    )
    for i in range(15):
        gy = box_cy - 0.45 + i * 0.064
        c.make_cylinder(
            f"part_grid-floor__bar_{i}",
            radius_bottom=0.012,
            radius_top=0.012,
            height=box_w - 0.18,
            center=(box_cx, gy, base_z + 0.062),
            rotation=(0.0, math.pi / 2, 0.0),
            segs=10,
            role="brass",
            bevel=0.002,
        )

    # 5. Operant Lever Mechanism mounted cleanly on Right Intelligence Wall (pivoted at X=box_cx+box_w*0.5-0.06)
    wall_in_x = box_cx + box_w * 0.5 - 0.055
    lever_y = -0.14
    lever_z = base_z + 0.34
    c.make_box(
        "part_lever__escutcheon",
        size=(0.032, 0.24, 0.18),
        center=(wall_in_x, lever_y, lever_z),
        role="brass",
        bevel=0.004,
    )
    lever_arm = c.make_box(
        "anim_lever_arm",
        size=(0.24, 0.15, 0.022),
        center=(wall_in_x - 0.12, lever_y, lever_z),
        role="brass",
        bevel=0.004,
    )
    lever_bar = c.make_cylinder(
        "part_lever__roller",
        radius_bottom=0.016,
        radius_top=0.016,
        height=0.17,
        center=(wall_in_x - 0.24, lever_y, lever_z),
        rotation=(math.pi / 2, 0.0, 0.0),
        segs=14,
        role="brass",
        bevel=0.003,
    )
    c.apply_transform(lever_arm)
    c.set_pivot(lever_arm, (wall_in_x - 0.01, lever_y, lever_z))
    c.apply_transform(lever_bar)
    c.parent_keep_world(lever_bar, lever_arm)

    # 6. Overhead Pellet Hopper, Curved Glass Chute & Inner Catch Tray
    chute_y = 0.22
    c.make_lathe(
        "part_pellet-chute__hopper",
        [(0.0, 0.0), (0.04, 0.0), (0.14, 0.14), (0.15, 0.42), (0.17, 0.44), (0.0, 0.44)],
        center=(wall_in_x + 0.22, chute_y, base_z + 0.88),
        segs=24,
        role="brass",
    )
    c.make_tube(
        "part_pellet-chute__siphon_noedge",
        [
            (wall_in_x + 0.22, chute_y, base_z + 0.88),
            (wall_in_x + 0.16, chute_y, base_z + 0.68),
            (wall_in_x - 0.02, chute_y, base_z + 0.54),
            (wall_in_x - 0.12, chute_y, base_z + 0.34),
        ],
        radius=0.024,
        bevel_res=4,
        curve_res=14,
        role="glass",
    )
    c.make_lathe(
        "part_pellet-chute__cup",
        [(0.0, 0.0), (0.10, 0.0), (0.13, 0.08), (0.11, 0.09), (0.08, 0.025), (0.0, 0.025)],
        center=(wall_in_x - 0.12, chute_y, base_z + 0.12),
        segs=24,
        role="brass",
    )
    pellet = c.make_sphere(
        "anim_pellet_bead_noedge",
        radius=0.032,
        center=(wall_in_x - 0.12, chute_y, base_z + 0.38),
        segs=14,
        rings=10,
        role="emissive",
    )
    c.apply_transform(pellet)
    c.set_pivot(pellet, (wall_in_x - 0.12, chute_y, base_z + 0.38))

    # 7. Discriminative Stimulus Signal Lamp above Lever
    lamp_z = base_z + 0.86
    c.make_cylinder(
        "part_signal-lamp__bezel",
        radius_bottom=0.082,
        radius_top=0.068,
        height=0.055,
        center=(wall_in_x - 0.02, lever_y, lamp_z),
        rotation=(0.0, math.pi / 2, 0.0),
        segs=24,
        role="brass",
        bevel=0.004,
    )
    c.make_sphere(
        "anim_signal_bulb_noedge",
        radius=0.056,
        center=(wall_in_x - 0.05, lever_y, lamp_z),
        segs=18,
        rings=12,
        role="emissive",
    )

    # 8. Abstract Light-Point Organism Marker inside Chamber (STRICTLY NO 3D animal mesh)
    org_core = c.make_sphere(
        "anim_organism_core_noedge",
        radius=0.065,
        center=(box_cx - 0.16, 0.0, base_z + 0.24),
        segs=12,
        rings=8,
        role="emissive",
    )
    org_halo = c.make_torus(
        "anim_organism_halo",
        major_radius=0.145,
        minor_radius=0.011,
        center=(box_cx - 0.16, 0.0, base_z + 0.24),
        major_segs=32,
        minor_segs=8,
        role="brass",
    )
    c.apply_transform(org_core)
    c.set_pivot(org_core, (box_cx - 0.16, 0.0, base_z + 0.24))
    c.apply_transform(org_halo)
    c.parent_keep_world(org_halo, org_core)

    # 9. External Harvard Cumulative Recorder (Left of Skinner Box at X = -1.16)
    rec_x, rec_y = -1.16, 0.04
    c.make_box(
        "part_recorder__chassis",
        size=(0.62, 0.62, 0.42),
        center=(rec_x, rec_y, base_z + 0.21),
        role="obsidian",
        bevel=0.01,
    )
    c.make_box(
        "part_recorder__plaque",
        size=(0.38, 0.02, 0.08),
        center=(rec_x, rec_y - 0.315, base_z + 0.22),
        role="brass",
        bevel=0.003,
    )
    # Vertically Rotating Smoked-Paper Drum
    drum_pivot = (rec_x, rec_y + 0.04, base_z + 0.46)
    drum = c.make_cylinder(
        "anim_recorder_drum",
        radius_bottom=0.20,
        radius_top=0.20,
        height=0.52,
        center=(rec_x, rec_y + 0.04, base_z + 0.72),
        segs=36,
        role="ceramic",
        bevel=0.004,
    )
    d_cap_b = c.make_cylinder(
        "part_recorder__cap_bot",
        radius_bottom=0.21,
        radius_top=0.21,
        height=0.025,
        center=(rec_x, rec_y + 0.04, base_z + 0.46),
        segs=36,
        role="brass",
        bevel=0.004,
    )
    d_cap_t = c.make_cylinder(
        "part_recorder__cap_top",
        radius_bottom=0.21,
        radius_top=0.21,
        height=0.025,
        center=(rec_x, rec_y + 0.04, base_z + 0.98),
        segs=36,
        role="brass",
        bevel=0.004,
    )
    d_spindle = c.make_cylinder(
        "part_recorder__spindle",
        radius_bottom=0.02,
        radius_top=0.014,
        height=0.66,
        center=(rec_x, rec_y + 0.04, base_z + 0.74),
        segs=16,
        role="brass",
        bevel=0.003,
    )
    c.apply_transform(drum)
    c.set_pivot(drum, drum_pivot)
    for ch in (d_cap_b, d_cap_t, d_spindle):
        c.apply_transform(ch)
        c.parent_keep_world(ch, drum)

    # Vertical Guide Pillar & Climbing Brass Stylus Carriage
    c.make_cylinder(
        "part_recorder__stylus_post",
        radius_bottom=0.018,
        radius_top=0.018,
        height=0.56,
        center=(rec_x + 0.22, rec_y - 0.14, base_z + 0.72),
        segs=14,
        role="brass",
        bevel=0.002,
    )
    stylus = c.make_box(
        "anim_recorder_pen",
        size=(0.08, 0.16, 0.028),
        center=(rec_x + 0.18, rec_y - 0.08, base_z + 0.56),
        role="emissive",
        bevel=0.004,
    )
    c.apply_transform(stylus)
    c.set_pivot(stylus, (rec_x + 0.22, rec_y - 0.14, base_z + 0.56))

    c.export_glb(OUT_PATH)


if __name__ == "__main__":
    build()
