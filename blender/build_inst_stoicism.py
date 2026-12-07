"""
Build Stoic Dichotomy of Control Scale on Fluted Doric Stoa Column -> apps/web/public/models/inst-stoicism.glb.
Coordinates: Z = 0 astrolabe stage disc; 16-flute Doric column to Z = 1.66 fulcrum;
anim_scale_beam pivoted at (0, 0, 1.66); anim_pan_within (-0.98) & anim_pan_outside (+0.98) parented via parent_keep_world;
angled Enchiridion stele at front right.
"""

import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import common as c  # noqa: E402


def build_pan(name: str, part_id: str, hook_x: float, hook_z: float, beam_parent):
    dish_z = hook_z - 0.80
    dish_r = 0.36
    # Shallow lathed brass scale dish
    dish_prof = [
        (0.0, 0.0),
        (dish_r * 0.65, 0.0),
        (dish_r * 0.92, 0.03),
        (dish_r, 0.075),
        (dish_r - 0.015, 0.082),
        (dish_r * 0.86, 0.04),
        (0.0, 0.018),
    ]
    pan_root = c.make_lathe(
        name,
        dish_prof,
        center=(hook_x, 0.0, dish_z),
        segs=32,
        role="brass",
    )
    ring_rim = c.make_torus(
        f"part_{part_id}__rim",
        major_radius=dish_r - 0.008,
        minor_radius=0.010,
        center=(hook_x, 0.0, dish_z + 0.078),
        major_segs=32,
        minor_segs=8,
        role="brass",
    )
    inlay_disc = c.make_cylinder(
        f"part_{part_id}__inlay",
        radius_bottom=dish_r * 0.72,
        radius_top=dish_r * 0.72,
        height=0.012,
        center=(hook_x, 0.0, dish_z + 0.022),
        segs=28,
        role="obsidian",
        bevel=0.002,
    )
    hook_cap = c.make_sphere(
        f"part_{part_id}__hook_noedge",
        radius=0.028,
        center=(hook_x, 0.0, hook_z),
        segs=12,
        rings=10,
        role="brass",
    )

    children = [ring_rim, inlay_disc, hook_cap]
    # 3 Brass suspension chains from top hook to dish rim
    for k in range(3):
        ang = (k / 3.0) * math.tau + (math.pi / 6 if hook_x < 0 else -math.pi / 6)
        rx = hook_x + math.cos(ang) * (dish_r - 0.02)
        ry = math.sin(ang) * (dish_r - 0.02)
        chain = c.make_tube(
            f"part_{part_id}__chain_{k}",
            [(hook_x, 0.0, hook_z - 0.01), (rx, ry, dish_z + 0.075)],
            radius=0.008,
            bevel_res=3,
            curve_res=6,
            role="brass",
        )
        children.append(chain)

    c.apply_transform(pan_root)
    c.set_pivot(pan_root, (hook_x, 0.0, hook_z))
    for ch in children:
        c.apply_transform(ch)
        c.parent_keep_world(ch, pan_root)

    c.parent_keep_world(pan_root, beam_parent)
    return pan_root


def build():
    c.reset_scene()
    ROOT = os.path.dirname(SCRIPT_DIR)
    OUT_PATH = os.path.join(ROOT, "apps", "web", "public", "models", "inst-stoicism.glb")

    # 1. Astrolabe Stage Disc
    c.make_stage_disc(radius=1.95, height=0.055)

    # 2. 3-Step Circular Doric Temple Stylobate & Fluted Doric Column
    for idx, (rad, h, zc, r_role) in enumerate([
        (0.74, 0.08, 0.04, "obsidian"),
        (0.56, 0.08, 0.12, "obsidian"),
        (0.40, 0.07, 0.195, "brass"),
    ]):
        c.make_cylinder(
            f"part_column-base__step_{idx}",
            radius_bottom=rad,
            radius_top=rad * 0.96,
            height=h,
            center=(0.0, 0.0, zc),
            segs=36,
            role=r_role,
            bevel=0.006,
        )

    # Fluted 16-Rib Doric Shaft (Z = 0.23..1.46)
    c.make_cylinder(
        "part_column-base__shaft",
        radius_bottom=0.22,
        radius_top=0.175,
        height=1.22,
        center=(0.0, 0.0, 0.84),
        segs=16,
        role="ceramic",
        bevel=0.006,
        smooth=False,
    )
    # Torus collar + Doric echinus capital + square abacus block
    c.make_torus("part_column-base__necking", major_radius=0.185, minor_radius=0.016, center=(0.0, 0.0, 1.44), major_segs=32, minor_segs=8, role="brass")
    cap_prof = [(0.175, 0.0), (0.20, 0.03), (0.28, 0.09), (0.28, 0.115), (0.0, 0.115)]
    c.make_lathe("part_column-base__echinus", cap_prof, center=(0.0, 0.0, 1.445), segs=32, role="ceramic")
    c.make_box("part_column-base__abacus", size=(0.60, 0.60, 0.065), center=(0.0, 0.0, 1.59), role="obsidian", bevel=0.008)

    # Brass Knife-Edge Fulcrum Yoke & Graduated Arc above Abacus (Z = 1.62..1.88)
    c.make_box("part_balance-beam__yoke_base", size=(0.24, 0.16, 0.05), center=(0.0, 0.0, 1.645), role="brass", bevel=0.005)
    for sy in (-0.065, 0.065):
        c.make_box(f"part_balance-beam__yoke_arm_{sy}", size=(0.09, 0.024, 0.12), center=(0.0, sy, 1.70), role="brass", bevel=0.004)
    c.make_cylinder(
        "part_balance-beam__pivot_pin",
        radius_bottom=0.022,
        radius_top=0.022,
        height=0.18,
        center=(0.0, 0.0, 1.73),
        rotation=(math.pi / 2, 0.0, 0.0),
        segs=16,
        role="brass",
        bevel=0.002,
    )
    # Engraved degree arch above fulcrum
    c.make_torus(
        "part_balance-beam__degree_ring",
        major_radius=0.22,
        minor_radius=0.012,
        center=(0.0, 0.0, 1.73),
        rotation=(math.pi / 2, 0.0, 0.0),
        major_segs=36,
        minor_segs=8,
        role="brass",
    )

    # 3. Balanced Tapered Brass Scale Beam (Pivoted at Z = 1.73)
    fulcrum_pt = (0.0, 0.0, 1.73)
    beam = c.make_box(
        "anim_scale_beam",
        size=(2.10, 0.056, 0.058),
        center=(0.0, 0.0, 1.73),
        role="brass",
        bevel=0.006,
    )
    beam_hub = c.make_cylinder(
        "part_balance-beam__hub",
        radius_bottom=0.068,
        radius_top=0.068,
        height=0.08,
        center=(0.0, 0.0, 1.73),
        rotation=(math.pi / 2, 0.0, 0.0),
        segs=20,
        role="obsidian",
        bevel=0.005,
    )
    pointer = c.make_cylinder(
        "part_balance-beam__pointer",
        radius_bottom=0.016,
        radius_top=0.004,
        height=0.24,
        center=(0.0, 0.0, 1.85),
        segs=12,
        role="emissive",
        bevel=0.002,
    )
    # Finial end caps at X = +/- 1.05
    finials = []
    for sx in (-1, 1):
        finials.append(
            c.make_sphere(
                f"part_balance-beam__finial_{sx}_noedge",
                radius=0.036,
                center=(sx * 1.05, 0.0, 1.73),
                segs=14,
                rings=10,
                role="brass",
            )
        )

    c.apply_transform(beam)
    c.set_pivot(beam, fulcrum_pt)
    for ch in [beam_hub, pointer, *finials]:
        c.apply_transform(ch)
        c.parent_keep_world(ch, beam)

    # 4. Suspended Brass Pans (Left: Within Control at -0.98; Right: Outside Control at +0.98)
    build_pan("anim_pan_within", "pan-within", -0.98, 1.70, beam)
    build_pan("anim_pan_outside", "pan-outside", 0.98, 1.70, beam)

    # 5. Engraved Enchiridion Chapter 1 Stele at Front Right (X = +0.86, Y = -0.78)
    stele_pos = (0.86, -0.78, 0.24)
    stele_rot = (math.radians(-18), 0.0, math.radians(-24))
    c.make_box("part_enchiridion-tablet__base", size=(0.48, 0.28, 0.08), center=(0.86, -0.78, 0.04), rotation=(0.0, 0.0, math.radians(-24)), role="obsidian", bevel=0.006)
    c.make_box("part_enchiridion-tablet__slab", size=(0.42, 0.055, 0.44), center=stele_pos, rotation=stele_rot, role="brass", bevel=0.006)
    c.make_box("part_enchiridion-tablet__face", size=(0.34, 0.062, 0.36), center=(0.85, -0.79, 0.24), rotation=stele_rot, role="ceramic", bevel=0.004)

    c.export_glb(OUT_PATH)


if __name__ == "__main__":
    build()
