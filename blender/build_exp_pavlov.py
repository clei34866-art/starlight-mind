"""
Build 1903 Pavlov Classical Conditioning Apparatus -> apps/web/public/models/exp-pavlov.glb.
Coordinates: Z = 0 stage deck top, Tabletop top = Z = 0.72.
"""

import math
import os
import sys
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import common as c  # noqa: E402


def build():
    c.reset_scene()
    ROOT = os.path.dirname(SCRIPT_DIR)
    OUT_PATH = os.path.join(ROOT, "apps", "web", "public", "models", "exp-pavlov.glb")

    # 1. Museum Astrolabe Stage Disc
    c.make_stage_disc(radius=2.1, height=0.06)

    # 2. Turned-Leg 1903 Mahogany Laboratory Table (tabletop top at Z = 0.72)
    c.make_box(
        "part_bench__tabletop",
        size=(2.95, 1.54, 0.065),
        center=(0.0, 0.0, 0.6875),
        role="wood",
        bevel=0.012,
    )
    # Recessed brass drip & experimental mat inlay on tabletop
    c.make_box(
        "part_bench__tray",
        size=(1.68, 0.88, 0.012),
        center=(-0.22, 0.0, 0.722),
        role="obsidian",
        bevel=0.004,
    )
    # Brass corner brackets on tabletop corners
    for sx in (-1, 1):
        for sy in (-1, 1):
            c.make_box(
                f"part_bench__bracket_{sx}_{sy}",
                size=(0.14, 0.14, 0.072),
                center=(sx * 1.41, sy * 0.71, 0.688),
                role="brass",
                bevel=0.004,
            )

    # Table apron rails
    for sy in (-0.64, 0.64):
        c.make_box(
            f"part_bench__apron_long_{sy}",
            size=(2.58, 0.04, 0.09),
            center=(0.0, sy, 0.61),
            role="wood",
            bevel=0.004,
        )
    for sx in (-1.28, 1.28):
        c.make_box(
            f"part_bench__apron_side_{sx}",
            size=(0.04, 1.24, 0.09),
            center=(sx, 0.0, 0.61),
            role="wood",
            bevel=0.004,
        )

    # 4 Lathed Baluster Table Legs with Brass Ferrules
    leg_profile = [
        (0.036, 0.0),
        (0.045, 0.04),
        (0.032, 0.10),
        (0.056, 0.24),
        (0.036, 0.42),
        (0.058, 0.54),
        (0.058, 0.66),
        (0.0, 0.66),
    ]
    for sx in (-1.26, 1.26):
        for sy in (-0.60, 0.60):
            c.make_lathe(
                f"part_bench__leg_{sx}_{sy}",
                profile_rz=leg_profile,
                center=(sx, sy, 0.0),
                segs=24,
                role="wood",
            )
            c.make_cylinder(
                f"part_bench__ferrule_{sx}_{sy}",
                radius_bottom=0.044,
                radius_top=0.04,
                height=0.05,
                center=(sx, sy, 0.025),
                segs=20,
                role="brass",
                bevel=0.004,
            )

    # 3. Tubular Brass Pavlov Harness Arch Frame
    for idx, hx in enumerate((-0.78, 0.26)):
        for sy in (-0.42, 0.42):
            c.make_cylinder(
                f"part_bench__socket_{idx}_{sy}",
                radius_bottom=0.055,
                radius_top=0.042,
                height=0.05,
                center=(hx, sy, 0.745),
                segs=20,
                role="brass",
                bevel=0.004,
            )
        arch_pts = [
            (hx, -0.42, 0.75),
            (hx, -0.42, 1.54),
            (hx, -0.26, 1.72),
            (hx, 0.26, 1.72),
            (hx, 0.42, 1.54),
            (hx, 0.42, 0.75),
        ]
        c.make_tube(
            f"part_bench__arch_{idx}",
            arch_pts,
            radius=0.022,
            bevel_res=4,
            curve_res=10,
            role="brass",
        )

    # Top longitudinal brass harness bars + cross clamps + vertical restraint straps
    for sy in (-0.22, 0.22):
        c.make_tube(
            f"part_bench__rail_{sy}",
            [(-0.92, sy, 1.72), (0.40, sy, 1.72)],
            radius=0.018,
            bevel_res=4,
            curve_res=6,
            role="brass",
        )
        for hx in (-0.78, 0.26):
            c.make_cylinder(
                f"part_bench__clamp_{hx}_{sy}",
                radius_bottom=0.036,
                radius_top=0.036,
                height=0.06,
                center=(hx, sy, 1.72),
                rotation=(0.0, math.pi / 2, 0.0),
                segs=16,
                role="brass",
                bevel=0.004,
            )
    # Suspension straps down toward collar
    for sx, top_y, z_bot in ((-0.52, 0.0, 1.24), (0.14, 0.0, 1.32)):
        c.make_box(
            f"part_bench__strap_{sx}",
            size=(0.032, 0.024, 1.72 - z_bot),
            center=(sx, top_y, 0.5 * (1.72 + z_bot)),
            role="obsidian",
            bevel=0.004,
        )

    # 4. Graceful Smooth Catmull-Rom Canine Silhouette (STRICTLY NO 3D animal mesh!)
    # Coordinates in X-Z plane relative to Z=0.72 floor; calm standing hound facing +X
    dog_pts = [
        (-0.74, 0.72),   # Left hind paw back
        (-0.64, 0.72),   # Left hind paw front
        (-0.60, 1.00),   # Hind leg knee
        (-0.48, 1.12),   # Belly back
        (0.02, 1.12),    # Chest underside
        (0.10, 0.96),    # Foreleg upper
        (0.12, 0.72),    # Foreleg front paw
        (0.22, 0.72),    # Foreleg front toe
        (0.24, 1.08),    # Front chest curve
        (0.32, 1.26),    # Throat
        (0.46, 1.33),    # Lower jaw
        (0.56, 1.35),    # Nose bridge lower
        (0.56, 1.43),    # Nose tip
        (0.42, 1.46),    # Muzzle top
        (0.35, 1.54),    # Forehead
        (0.31, 1.66),    # Ear tip
        (0.22, 1.55),    # Ear back
        (0.16, 1.48),    # Neck crest
        (-0.08, 1.36),   # Withers / shoulders
        (-0.52, 1.34),   # Back spine
        (-0.68, 1.38),   # Tail base top
        (-0.84, 1.52),   # Tail curved tip
        (-0.82, 1.42),   # Tail under
        (-0.72, 1.26),   # Rump
        (-0.76, 1.00),   # Hind thigh
    ]
    c.make_silhouette_plate(
        "part_subject__dog_noedge",
        control_pts_xz=dog_pts,
        center=(0.0, 0.0, 0.0),
        thickness=0.018,
        samples_per_seg=5,
        role="silhouette",
    )
    # Subtle brass collar ring on neck profile
    c.make_torus(
        "part_subject__collar",
        major_radius=0.055,
        minor_radius=0.012,
        center=(0.24, 0.0, 1.36),
        rotation=(0.0, math.radians(-35), 0.0),
        major_segs=24,
        minor_segs=8,
        role="brass",
    )

    # 5. Salivary Fistula Cannula, Curved Glass Siphon & Graduated Glass Collector
    # Cannula cheek nozzle at dog's parotid duct
    c.make_cylinder(
        "part_saliva-tube__cannula",
        radius_bottom=0.022,
        radius_top=0.016,
        height=0.06,
        center=(0.33, -0.02, 1.35),
        rotation=(math.pi / 2, 0.0, 0.0),
        segs=16,
        role="brass",
        bevel=0.003,
    )
    # S-curved blown-glass siphon tube arching right to collector top
    siphon_pts = [
        (0.33, -0.045, 1.35),
        (0.42, -0.065, 1.36),
        (0.56, -0.07, 1.42),
        (0.70, -0.065, 1.39),
        (0.76, -0.06, 1.28),
    ]
    c.make_tube(
        "part_saliva-tube__siphon_noedge",
        siphon_pts,
        radius=0.018,
        bevel_res=4,
        curve_res=16,
        role="glass",
    )
    # Tall brass laboratory ring-stand & C-clamp
    stand_base_prof = [(0.0, 0.0), (0.17, 0.0), (0.17, 0.024), (0.14, 0.042), (0.04, 0.048), (0.02, 0.06), (0.0, 0.06)]
    c.make_lathe("part_saliva-tube__stand_base", stand_base_prof, center=(0.76, -0.06, 0.72), segs=32, role="brass")
    c.make_cylinder(
        "part_saliva-tube__stand_rod",
        radius_bottom=0.014,
        radius_top=0.014,
        height=0.72,
        center=(0.60, -0.06, 1.08),
        segs=16,
        role="brass",
        bevel=0.002,
    )
    c.make_box(
        "part_saliva-tube__clamp_arm",
        size=(0.16, 0.028, 0.028),
        center=(0.68, -0.06, 1.18),
        role="brass",
        bevel=0.003,
    )
    c.make_torus(
        "part_saliva-tube__clamp_ring",
        major_radius=0.115,
        minor_radius=0.011,
        center=(0.76, -0.06, 1.18),
        major_segs=32,
        minor_segs=8,
        role="brass",
    )
    # Graduated Glass Collector Cylinder
    collector_prof = [
        (0.0, 0.0),
        (0.115, 0.0),
        (0.115, 0.02),
        (0.102, 0.025),
        (0.102, 0.45),
        (0.122, 0.47),
        (0.108, 0.475),
        (0.092, 0.44),
        (0.092, 0.025),
        (0.0, 0.025),
    ]
    c.make_lathe(
        "part_saliva-tube__collector_noedge",
        collector_prof,
        center=(0.76, -0.06, 0.77),
        segs=36,
        role="glass",
    )
    # Brass graduation tick rings on glass cylinder
    for gz in (0.86, 0.94, 1.02, 1.10, 1.18):
        c.make_torus(
            f"part_saliva-tube__grad_{gz}",
            major_radius=0.105,
            minor_radius=0.004,
            center=(0.76, -0.06, gz),
            major_segs=28,
            minor_segs=6,
            role="brass",
        )
    # Animated rising golden fluid column inside collector (pivoted at bottom Z = 0.795)
    fluid = c.make_cylinder(
        "anim_fluid_column_noedge",
        radius_bottom=0.082,
        radius_top=0.082,
        height=0.38,
        center=(0.76, -0.06, 0.795 + 0.19),
        segs=24,
        role="emissive",
        bevel=0.0,
    )
    c.apply_transform(fluid)
    c.set_pivot(fluid, (0.76, -0.06, 0.795))

    # Animated falling golden saliva drop bead
    drop_prof = [(0.0, 0.0), (0.024, 0.015), (0.022, 0.032), (0.008, 0.056), (0.0, 0.068)]
    drop = c.make_lathe("anim_drop_bead_noedge", drop_prof, center=(0.76, -0.06, 1.24), segs=18, role="emissive")
    c.apply_transform(drop)
    c.set_pivot(drop, (0.76, -0.06, 1.24))

    # 6. Clockwork Kymograph Recorder (Right-Rear corner at x = 1.08, y = 0.36, Z = 0.72)
    c.make_box(
        "part_drop-counter__base",
        size=(0.56, 0.44, 0.14),
        center=(1.08, 0.36, 0.79),
        role="obsidian",
        bevel=0.01,
    )
    c.make_box(
        "part_drop-counter__plaque",
        size=(0.34, 0.02, 0.07),
        center=(1.08, 0.138, 0.79),
        role="brass",
        bevel=0.003,
    )
    # Brass clockwork winding key on side
    c.make_cylinder(
        "part_drop-counter__key_shaft",
        radius_bottom=0.016,
        radius_top=0.016,
        height=0.09,
        center=(1.08, 0.10, 0.79),
        rotation=(math.pi / 2, 0.0, 0.0),
        segs=16,
        role="brass",
        bevel=0.002,
    )
    # Rotating Kymograph Smoked-Paper Drum (pivoted around vertical axis at 1.08, 0.36, 0.86)
    drum = c.make_cylinder(
        "anim_kymograph_drum",
        radius_bottom=0.19,
        radius_top=0.19,
        height=0.46,
        center=(1.08, 0.36, 1.11),
        segs=36,
        role="ceramic",
        bevel=0.004,
    )
    drum_cap_bot = c.make_cylinder(
        "part_drop-counter__drum_bot",
        radius_bottom=0.20,
        radius_top=0.20,
        height=0.026,
        center=(1.08, 0.36, 0.88),
        segs=36,
        role="brass",
        bevel=0.004,
    )
    drum_cap_top = c.make_cylinder(
        "part_drop-counter__drum_top",
        radius_bottom=0.20,
        radius_top=0.20,
        height=0.026,
        center=(1.08, 0.36, 1.34),
        segs=36,
        role="brass",
        bevel=0.004,
    )
    spindle = c.make_cylinder(
        "part_drop-counter__spindle",
        radius_bottom=0.02,
        radius_top=0.014,
        height=0.58,
        center=(1.08, 0.36, 1.12),
        segs=16,
        role="brass",
        bevel=0.003,
    )
    c.apply_transform(drum)
    c.set_pivot(drum, (1.08, 0.36, 0.88))
    for child_obj in (drum_cap_bot, drum_cap_top, spindle):
        c.apply_transform(child_obj)
        c.parent_keep_world(child_obj, drum)

    # Kymograph Tambour Stylus Pivot Pillar & Stylus Arm
    c.make_cylinder(
        "part_drop-counter__stylus_post",
        radius_bottom=0.026,
        radius_top=0.018,
        height=0.42,
        center=(0.88, 0.14, 0.93),
        segs=16,
        role="brass",
        bevel=0.004,
    )
    stylus_arm = c.make_tube(
        "anim_kymograph_stylus",
        [(0.88, 0.14, 1.14), (0.91, 0.24, 1.14), (0.935, 0.31, 1.14)],
        radius=0.009,
        bevel_res=3,
        curve_res=6,
        role="brass",
    )
    c.apply_transform(stylus_arm)
    c.set_pivot(stylus_arm, (0.88, 0.14, 1.14))

    # 7. 1903 Pyramid Mahogany Metronome (Left-front at -1.14, -0.34, Z=0.72)
    metro_cx, metro_cy, metro_z = -1.14, -0.34, 0.72
    metro_yaw = math.radians(15)
    c.make_box(
        "part_metronome__foot",
        size=(0.38, 0.34, 0.06),
        center=(metro_cx, metro_cy, metro_z + 0.03),
        rotation=(0.0, 0.0, metro_yaw),
        role="wood",
        bevel=0.008,
    )
    c.make_cylinder(
        "part_metronome__case",
        radius_bottom=0.18,
        radius_top=0.075,
        height=0.58,
        center=(metro_cx, metro_cy, metro_z + 0.34),
        rotation=(0.0, 0.0, math.radians(45) + metro_yaw),
        segs=4,
        role="wood",
        bevel=0.012,
        smooth=False,
    )
    # Brass front tempo scale backing & brass finial tip
    c.make_box(
        "part_metronome__scale",
        size=(0.085, 0.016, 0.40),
        center=(metro_cx + 0.025, metro_cy - 0.105, metro_z + 0.34),
        rotation=(math.radians(-10), 0.0, metro_yaw),
        role="ceramic",
        bevel=0.003,
    )
    c.make_sphere(
        "part_metronome__finial",
        radius=0.024,
        center=(metro_cx, metro_cy, metro_z + 0.65),
        segs=16,
        rings=12,
        role="brass",
    )
    # Metronome Pendulum Rod + Sliding Brass Weight (pivoted in front of tempo plate)
    pend_pivot_pt = (metro_cx + 0.035, metro_cy - 0.142, metro_z + 0.09)
    pend_rod = c.make_cylinder(
        "anim_metronome_pendulum",
        radius_bottom=0.009,
        radius_top=0.007,
        height=0.56,
        center=(pend_pivot_pt[0], pend_pivot_pt[1], pend_pivot_pt[2] + 0.25),
        segs=12,
        role="brass",
        bevel=0.002,
    )
    pend_bob = c.make_box(
        "part_metronome__weight",
        size=(0.056, 0.024, 0.072),
        center=(pend_pivot_pt[0], pend_pivot_pt[1], pend_pivot_pt[2] + 0.34),
        rotation=(0.0, 0.0, metro_yaw),
        role="brass",
        bevel=0.006,
    )
    c.apply_transform(pend_rod)
    c.set_pivot(pend_rod, pend_pivot_pt)
    c.apply_transform(pend_bob)
    c.parent_keep_world(pend_bob, pend_rod)

    # 8. Mechanical Swivel Brass Food-Powder Bowl (US) - pivots at (0.44, -0.46, 0.72), swings forward to snout (0.52, -0.18)
    pivot_xy = (0.44, -0.46)
    c.make_cylinder(
        "part_food-dish__pedestal",
        radius_bottom=0.065,
        radius_top=0.048,
        height=0.08,
        center=(pivot_xy[0], pivot_xy[1], 0.76),
        segs=20,
        role="brass",
        bevel=0.005,
    )
    food_arm = c.make_tube(
        "anim_food_arm",
        [(pivot_xy[0], pivot_xy[1], 0.80), (0.48, -0.32, 0.83), (0.52, -0.18, 0.84)],
        radius=0.018,
        bevel_res=4,
        curve_res=10,
        role="brass",
    )
    dish_prof = [
        (0.0, 0.0),
        (0.11, 0.0),
        (0.125, 0.025),
        (0.20, 0.09),
        (0.215, 0.115),
        (0.195, 0.12),
        (0.18, 0.11),
        (0.115, 0.045),
        (0.0, 0.032),
    ]
    food_bowl = c.make_lathe(
        "part_food-dish__bowl",
        dish_prof,
        center=(0.52, -0.18, 0.82),
        segs=32,
        role="brass",
    )
    food_mound = c.make_sphere(
        "part_food-dish__powder_noedge",
        radius=0.135,
        center=(0.52, -0.18, 0.865),
        segs=24,
        rings=12,
        role="ceramic",
        scale=(1.0, 1.0, 0.36),
    )
    c.apply_transform(food_arm)
    c.set_pivot(food_arm, (pivot_xy[0], pivot_xy[1], 0.80))
    for ch in (food_bowl, food_mound):
        c.apply_transform(ch)
        c.parent_keep_world(ch, food_arm)

    c.export_glb(OUT_PATH)


if __name__ == "__main__":
    build()
