"""
Build Nietzsche Extinguished 4-Point Star + 14 Shards + 3-Axis Eternal Recurrence Armillary -> apps/web/public/models/inst-nihilism.glb.
Coordinates: Z = 0 stepped octagonal obsidian altar; Core suspended at (0, 0, 1.18);
anim_shard_0..13 individually pivoted for dynamic phase morphing (Crack -> Collapse/Ember -> Eternal Recurrence).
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
    OUT_PATH = os.path.join(ROOT, "apps", "web", "public", "models", "inst-nihilism.glb")

    # 1. Stepped Octagonal Abyssal Altar Plinth
    for idx, (r, h, zc, r_role) in enumerate([
        (1.68, 0.08, 0.04, "obsidian"),
        (1.22, 0.08, 0.12, "obsidian"),
        (0.84, 0.07, 0.195, "obsidian"),
    ]):
        c.make_cylinder(
            f"part_ember-plinth__tier_{idx}",
            radius_bottom=r,
            radius_top=r * 0.96,
            height=h,
            center=(0.0, 0.0, zc),
            segs=8,
            role=r_role,
            bevel=0.008,
            smooth=False,
        )
    c.make_torus("part_ember-plinth__ring", major_radius=0.84, minor_radius=0.015, center=(0.0, 0.0, 0.23), major_segs=48, minor_segs=8, role="brass")
    c.make_cylinder("part_ember-plinth__ember_plate_noedge", radius_bottom=0.52, radius_top=0.52, height=0.015, center=(0.0, 0.0, 0.235), segs=24, role="emissive", bevel=0.002)

    center_pt = (0.0, 0.0, 1.18)

    # 2. Inner Glowing Solar Heart + Faceted Star Core Husk
    glow = c.make_sphere("anim_core_glow_noedge", radius=0.14, center=center_pt, segs=18, rings=12, role="emissive")
    c.apply_transform(glow)
    c.set_pivot(glow, center_pt)

    core_husk = c.make_cylinder(
        "anim_star_core",
        radius_bottom=0.24,
        radius_top=0.04,
        height=0.38,
        center=center_pt,
        segs=4,
        role="obsidian",
        bevel=0.008,
        smooth=False,
    )
    husk_bot = c.make_cylinder(
        "part_star-core__lower",
        radius_bottom=0.04,
        radius_top=0.24,
        height=0.38,
        center=(0.0, 0.0, 1.18 - 0.19),
        segs=4,
        role="obsidian",
        bevel=0.008,
        smooth=False,
    )
    husk_collar = c.make_torus("part_star-core__collar", major_radius=0.25, minor_radius=0.014, center=center_pt, major_segs=16, minor_segs=6, role="brass")
    # Adjust upper tip slightly up
    core_husk.location = c.Vector((0.0, 0.0, 1.18 + 0.19))
    c.apply_transform(core_husk)
    c.set_pivot(core_husk, center_pt)
    for ch in (husk_bot, husk_collar):
        c.apply_transform(ch)
        c.parent_keep_world(ch, core_husk)

    # 3. 14 Faceted Obsidian & Brass Star Shards on Spherical Shell (anim_shard_0..13)
    # Golden spiral distribution + 4 cardinal spikes so both star silhouette & circular crown read cleanly
    for i in range(14):
        if i < 4:
            # 4 strong cardinal 4-point star tips in the X-Z / equatorial belt
            ang = i * (math.pi / 2)
            px = math.cos(ang) * 0.56
            py = math.sin(ang) * 0.56
            pz = center_pt[2]
        else:
            k = i - 4
            phi = math.acos(1 - 2 * (k + 0.5) / 10.0)
            theta = math.pi * (1 + math.sqrt(5)) * k
            r_shell = 0.46 + (k % 2) * 0.08
            px = r_shell * math.sin(phi) * math.cos(theta)
            py = r_shell * math.sin(phi) * math.sin(theta)
            pz = center_pt[2] + r_shell * math.cos(phi)

        dx, dy, dz = px, py, pz - center_pt[2]
        dist = math.sqrt(dx * dx + dy * dy + dz * dz) or 1.0
        # Orient radial outward spire direction
        dir_vec = c.Vector((dx / dist, dy / dist, dz / dist))
        quat = dir_vec.to_track_quat("Z", "Y")
        rot_eul = quat.to_euler("XYZ")

        shard = c.make_cylinder(
            f"anim_shard_{i}",
            radius_bottom=0.088,
            radius_top=0.012,
            height=0.28,
            center=(px, py, pz),
            rotation=(rot_eul.x, rot_eul.y, rot_eul.z),
            segs=4,
            role="obsidian",
            bevel=0.005,
            smooth=False,
        )
        accent = c.make_cylinder(
            f"part_shards-outer__tip_{i}",
            radius_bottom=0.055,
            radius_top=0.006,
            height=0.09,
            center=(px + dir_vec.x * 0.14, py + dir_vec.y * 0.14, pz + dir_vec.z * 0.14),
            rotation=(rot_eul.x, rot_eul.y, rot_eul.z),
            segs=4,
            role="brass",
            bevel=0.003,
            smooth=False,
        )
        c.apply_transform(shard)
        c.set_pivot(shard, (px, py, pz))
        c.apply_transform(accent)
        c.parent_keep_world(accent, shard)

    # 4. 3 Concentric Brass Eternal Recurrence Armillary Gyroscope Rings around (0, 0, 1.18)
    ring_specs = [
        ("anim_ring_outer", 1.14, 0.022, (math.radians(65), math.radians(12), 0.0)),
        ("anim_ring_mid", 0.94, 0.018, (math.radians(-42), math.radians(38), 0.0)),
        ("anim_ring_inner", 0.76, 0.015, (math.radians(18), math.radians(-58), 0.0)),
    ]
    for r_name, maj_r, min_r, r_rot in ring_specs:
        ring = c.make_torus(
            r_name,
            major_radius=maj_r,
            minor_radius=min_r,
            center=center_pt,
            rotation=r_rot,
            major_segs=56,
            minor_segs=10,
            role="brass",
        )
        c.apply_transform(ring)
        c.set_pivot(ring, center_pt)

    c.export_glb(OUT_PATH)


if __name__ == "__main__":
    build()
