"""
Build 1924-1932 Hawthorne Works Relay Assembly Room -> apps/web/public/models/exp-hawthorne.glb.
Coordinates: Z = 0 floor, arched factory windows on back wall Y = +0.96,
long bench with 5 seated assembler silhouettes + 5 brass jigs/chutes, 3 pendant lamps,
elevated Observer desk on right, central wall piece-rate tally & Sunday->Monday board.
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
    OUT_PATH = os.path.join(ROOT, "apps", "web", "public", "models", "exp-hawthorne.glb")

    # 1. Workshop Planked Floor Stage
    c.make_box(
        "part_room__floor",
        size=(3.95, 2.35, 0.06),
        center=(0.0, 0.0, -0.03),
        role="obsidian",
        bevel=0.012,
    )
    c.make_box(
        "part_room__trim",
        size=(4.01, 2.41, 0.022),
        center=(0.0, 0.0, -0.045),
        role="brass",
        bevel=0.004,
    )

    # 2. 1920s Factory Back Wall with 2 Multi-Pane Industrial Windows & Central Masonry Pier
    wall_y = 0.94
    # Lower dado wall under windows
    c.make_box("part_room__wall_dado", size=(3.82, 0.12, 0.72), center=(0.0, wall_y, 0.36), role="obsidian", bevel=0.008)
    # 3 vertical piers framing the 2 tall factory window bays
    for px in (-1.75, 0.0, 1.75):
        pw = 0.72 if px == 0.0 else 0.32
        c.make_box(
            f"part_room__pier_{px}",
            size=(pw, 0.14, 2.02),
            center=(px, wall_y, 1.01),
            role="obsidian",
            bevel=0.008,
        )
    # Top lintel beam above windows
    c.make_box("part_room__lintel", size=(3.84, 0.16, 0.22), center=(0.0, wall_y, 1.92), role="obsidian", bevel=0.008)

    # 2 Multi-pane steel-mullion glass factory windows in left (-0.98) & right (+0.98) bays
    for wx in (-0.98, 0.98):
        c.make_box(
            f"part_room__win_glass_{wx}_noedge",
            size=(1.16, 0.02, 1.08),
            center=(wx, wall_y, 1.26),
            role="glass",
            bevel=0.0,
        )
        for mx in (-0.38, 0.0, 0.38):
            c.make_box(
                f"part_room__mullion_v_{wx}_{mx}",
                size=(0.022, 0.04, 1.08),
                center=(wx + mx, wall_y, 1.26),
                role="brass",
                bevel=0.002,
            )
        for mz in (0.98, 1.26, 1.54):
            c.make_box(
                f"part_room__mullion_h_{wx}_{mz}",
                size=(1.16, 0.04, 0.022),
                center=(wx, wall_y, mz),
                role="brass",
                bevel=0.002,
            )

    # 3. Overhead Exposed Steel I-Beam Truss Supporting the 3 Industrial Lamps
    c.make_box("part_room__truss_web", size=(3.78, 0.04, 0.12), center=(-0.05, -0.14, 1.90), role="obsidian", bevel=0.004)
    for fz in (1.84, 1.96):
        c.make_box(f"part_room__truss_flange_{fz}", size=(3.80, 0.14, 0.022), center=(-0.05, -0.14, fz), role="brass", bevel=0.003)

    # 4. Central Masonry Pier: Lower Piece-Rate Tally Board & Upper Mon-Sun 7-Day Production Calendar Strip
    board_x, board_y, board_z = 0.0, wall_y - 0.085, 1.06
    c.make_box("part_feedback__frame", size=(0.64, 0.036, 0.56), center=(board_x, board_y, board_z), role="brass", bevel=0.006)
    c.make_box("part_feedback__slate", size=(0.56, 0.042, 0.48), center=(board_x, board_y - 0.004, board_z), role="ceramic", bevel=0.004)
    # 5 Piece-Rate Output Gauge Bars on board (reflecting Parsons 1974 immediate feedback!)
    for idx in range(5):
        bar_w = 0.24 + idx * 0.048
        bz = board_z + 0.15 - idx * 0.075
        c.make_box(
            f"anim_tally_bar_{idx}",
            size=(bar_w, 0.02, 0.034),
            center=(board_x - 0.22 + bar_w * 0.5, board_y - 0.028, bz),
            role="emissive",
            bevel=0.003,
        )

    # Mon-Sun 7-Day Production Cycle Strip + Sunday Lamp-Swap Beacon (Levitt & List 2011)
    cal_y, cal_z = wall_y - 0.085, 1.56
    c.make_box("part_calendar__frame", size=(0.68, 0.036, 0.24), center=(board_x, cal_y, cal_z), role="brass", bevel=0.006)
    c.make_box("part_calendar__plate", size=(0.61, 0.040, 0.18), center=(board_x, cal_y - 0.004, cal_z), role="obsidian", bevel=0.004)
    for d in range(7):
        dx = -0.228 + d * 0.076
        c.make_box(
            f"anim_cal_day_{d}_noedge",
            size=(0.058, 0.022, 0.088),
            center=(dx, cal_y - 0.022, cal_z - 0.025),
            role="emissive",
            bevel=0.003,
        )
    # Prominent Sunday lamp-swap marker disc above day 6 (Sunday)
    c.make_cylinder(
        "anim_sunday_swap_noedge",
        radius_bottom=0.042,
        radius_top=0.042,
        height=0.024,
        center=(0.228, cal_y - 0.024, cal_z + 0.056),
        rotation=(math.pi / 2, 0.0, 0.0),
        segs=20,
        role="emissive",
        bevel=0.004,
    )

    # 5. Long Heavy Timber Relay Assembly Bench + 3 Cast-Iron A-Frame Trestle Legs
    bench_cx, bench_cy, bench_h = -0.24, -0.14, 0.66
    c.make_box(
        "part_workbench__plank_top",
        size=(2.48, 0.78, 0.055),
        center=(bench_cx, bench_cy, bench_h - 0.0275),
        role="wood",
        bevel=0.01,
    )
    for tx in (-1.34, -0.24, 0.86):
        c.make_box(f"part_workbench__leg_f_{tx}", size=(0.055, 0.055, 0.63), center=(tx, bench_cy - 0.30, 0.315), role="obsidian", bevel=0.006)
        c.make_box(f"part_workbench__leg_b_{tx}", size=(0.055, 0.055, 0.63), center=(tx, bench_cy + 0.30, 0.315), role="obsidian", bevel=0.006)
        c.make_box(f"part_workbench__stretcher_{tx}", size=(0.045, 0.62, 0.045), center=(tx, bench_cy, 0.18), role="obsidian", bevel=0.004)
    c.make_cylinder(
        "part_workbench__tie_rod",
        radius_bottom=0.014,
        radius_top=0.014,
        height=2.28,
        center=(bench_cx, bench_cy, 0.18),
        rotation=(0.0, math.pi / 2, 0.0),
        segs=12,
        role="brass",
        bevel=0.002,
    )

    # 6. 5 Brass Relay Jigs + Parts Cups + Inclined Mechanical Counting Chutes + Mouth Counters + Animated Tokens
    worker_xs = [-1.14, -0.69, -0.24, 0.21, 0.66]
    # Clear 3/4 front-facing seated assembler bust & shoulders (faces -Y toward bench & camera!)
    worker_pts = [
        (-0.11, 0.02),   # Left shoe
        (-0.04, 0.02),
        (-0.03, 0.42),
        (0.03, 0.42),
        (0.04, 0.02),
        (0.11, 0.02),    # Right shoe
        (0.13, 0.44),    # Right hip
        (0.18, 0.68),    # Right forearm above tabletop
        (0.20, 0.88),    # Right shoulder
        (0.13, 0.98),
        (0.06, 1.03),    # Right neck base
        (0.09, 1.13),    # Jaw
        (0.08, 1.22),    # Temple
        (0.01, 1.27),    # Crown
        (-0.07, 1.23),
        (-0.12, 1.18),   # 1920s hair bun
        (-0.08, 1.10),
        (-0.06, 1.03),   # Left neck base
        (-0.14, 0.98),
        (-0.20, 0.88),   # Left shoulder
        (-0.18, 0.68),   # Left forearm above tabletop
        (-0.13, 0.44),   # Left hip
    ]

    for idx, wx in enumerate(worker_xs):
        # Precision Relay Jig
        c.make_box(
            f"part_relay-jigs__jig_{idx}",
            size=(0.18, 0.18, 0.065),
            center=(wx, bench_cy - 0.06, bench_h + 0.032),
            role="brass",
            bevel=0.005,
        )
        # Lathed parts bowl next to jig
        c.make_lathe(
            f"part_relay-jigs__bowl_{idx}",
            [(0.0, 0.0), (0.055, 0.0), (0.072, 0.038), (0.062, 0.042), (0.042, 0.014), (0.0, 0.014)],
            center=(wx + 0.14, bench_cy + 0.06, bench_h),
            segs=18,
            role="brass",
        )
        # Inclined mechanical counting chute extending to front edge of bench -> catch bin
        c.make_box(
            f"part_chutes__slide_{idx}",
            size=(0.08, 0.28, 0.025),
            center=(wx - 0.08, bench_cy - 0.30, bench_h - 0.01),
            rotation=(math.radians(24), 0.0, 0.0),
            role="brass",
            bevel=0.003,
        )
        # Chute mouth brass counter housing & emissive flash badge
        c.make_box(
            f"part_chutes__counter_bezel_{idx}",
            size=(0.092, 0.028, 0.044),
            center=(wx - 0.08, bench_cy - 0.405, bench_h - 0.022),
            role="brass",
            bevel=0.004,
        )
        c.make_box(
            f"anim_chute_flash_{idx}_noedge",
            size=(0.064, 0.032, 0.030),
            center=(wx - 0.08, bench_cy - 0.408, bench_h - 0.020),
            role="emissive",
            bevel=0.002,
        )
        c.make_box(
            f"part_chutes__bin_{idx}",
            size=(0.13, 0.11, 0.07),
            center=(wx - 0.08, bench_cy - 0.44, bench_h - 0.085),
            role="obsidian",
            bevel=0.005,
        )
        # Animated completed relay token sliding down chute
        c.make_cylinder(
            f"anim_chute_tick_{idx}_noedge",
            radius_bottom=0.022,
            radius_top=0.022,
            height=0.026,
            center=(wx - 0.08, bench_cy - 0.26, bench_h + 0.02),
            segs=12,
            role="emissive",
            bevel=0.003,
        )

        # Industrial workshop stool & Seated Assembler Silhouette behind bench
        c.make_cylinder(
            f"part_workers__stool_{idx}",
            radius_bottom=0.14,
            radius_top=0.14,
            height=0.04,
            center=(wx, bench_cy + 0.40, 0.44),
            segs=18,
            role="wood",
            bevel=0.004,
        )
        c.make_cylinder(
            f"part_workers__stool_post_{idx}",
            radius_bottom=0.022,
            radius_top=0.022,
            height=0.44,
            center=(wx, bench_cy + 0.40, 0.22),
            segs=12,
            role="obsidian",
            bevel=0.002,
        )
        # Gently angled 3/4 forward facing toward workbench & viewer (never edge-on!)
        yaw = math.radians(-10 + (idx - 2) * 5)
        c.make_silhouette_plate(
            f"part_workers__sil_{idx}_noedge",
            control_pts_xz=worker_pts,
            center=(wx, bench_cy + 0.34, 0.0),
            rotation=(0.0, 0.0, yaw),
            thickness=0.018,
            samples_per_seg=4,
            role="silhouette",
        )

    # 7. 3 Suspended Porcelain-Enamel Industrial Pendant Lamps
    shade_profile = [
        (0.025, 0.24),
        (0.045, 0.24),
        (0.055, 0.16),
        (0.24, 0.04),
        (0.27, 0.0),
        (0.255, -0.006),
        (0.225, 0.03),
        (0.042, 0.145),
        (0.015, 0.145),
    ]
    for idx, lx in enumerate((-0.94, -0.24, 0.46)):
        # Drop conduit from I-beam (Z = 1.84) to shade crown (Z = 1.66)
        c.make_cylinder(
            f"part_lamps__cord_{idx}",
            radius_bottom=0.01,
            radius_top=0.01,
            height=0.22,
            center=(lx, -0.14, 1.74),
            segs=10,
            role="brass",
            bevel=0.002,
        )
        c.make_lathe(
            f"part_lamps__shade_{idx}",
            shade_profile,
            center=(lx, -0.14, 1.44),
            segs=32,
            role="obsidian",
        )
        c.make_torus(
            f"part_lamps__rim_{idx}",
            major_radius=0.265,
            minor_radius=0.008,
            center=(lx, -0.14, 1.44),
            major_segs=32,
            minor_segs=6,
            role="brass",
        )
        c.make_sphere(
            f"anim_bulb_{idx}_noedge",
            radius=0.055,
            center=(lx, -0.14, 1.49),
            segs=16,
            rings=12,
            role="emissive",
        )

    # 8. Elevated Right Observer Dais, Sloped Ledger Desk & Standing Observer Silhouette
    obs_x, obs_y = 1.44, 0.12
    c.make_box(
        "part_observer__dais",
        size=(0.82, 0.96, 0.18),
        center=(obs_x, obs_y, 0.09),
        role="wood",
        bevel=0.008,
    )
    c.make_box(
        "part_observer__desk_base",
        size=(0.48, 0.62, 0.78),
        center=(obs_x - 0.12, obs_y, 0.57),
        role="wood",
        bevel=0.008,
    )
    c.make_box(
        "part_observer__ledger_top",
        size=(0.52, 0.66, 0.04),
        center=(obs_x - 0.12, obs_y, 0.98),
        rotation=(0.0, math.radians(-16), 0.0),
        role="brass",
        bevel=0.005,
    )
    c.make_box(
        "part_observer__ledger_page",
        size=(0.30, 0.42, 0.02),
        center=(obs_x - 0.12, obs_y, 1.005),
        rotation=(0.0, math.radians(-16), 0.0),
        role="ceramic",
        bevel=0.002,
    )

    obs_pts = [
        (-0.10, 0.0),
        (-0.03, 0.0),
        (-0.02, 0.62),
        (0.08, 0.0),
        (0.15, 0.0),
        (0.11, 0.66),
        (0.10, 1.02),
        (0.20, 0.96),   # Hand holding pen/clipboard toward left desk
        (0.14, 1.08),
        (0.08, 1.24),
        (0.11, 1.30),   # Nose facing left toward assembly line
        (0.07, 1.38),
        (-0.02, 1.42),
        (-0.09, 1.33),
        (-0.07, 1.22),
        (-0.13, 1.12),
        (-0.14, 0.66),
    ]
    c.make_silhouette_plate(
        "part_observer__silhouette_noedge",
        control_pts_xz=obs_pts,
        center=(obs_x + 0.18, obs_y, 0.18),
        rotation=(0.0, 0.0, math.radians(170)),
        thickness=0.016,
        samples_per_seg=4,
        role="silhouette",
    )

    c.export_glb(OUT_PATH)


if __name__ == "__main__":
    build()
