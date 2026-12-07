"""
Build Seligman PERMA Flourishing Tree inside Glass Cutaway Root Terrarium -> apps/web/public/models/inst-positive-psychology.glb.
Coordinates: Z = 0 astrolabe disc; glass cutaway soil cylinder Z = 0..0.46 exposing 5 sinuous brass roots;
branching trunk Z = 0.44..1.84; 10 faceted copperplate leaves (anim_leaf_0..9); 5 star blossoms (anim_blossom_0..4);
dual brass flourishing crown halos (anim_aura_ring_0, anim_aura_ring_1).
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
    OUT_PATH = os.path.join(ROOT, "apps", "web", "public", "models", "inst-positive-psychology.glb")

    # 1. Astrolabe Stage Disc
    c.make_stage_disc(radius=1.95, height=0.055)

    # 2. Cutaway Glass Botanical Soil Terrarium & 5 Exposed Brass Roots (Z = 0..0.46)
    c.make_cylinder(
        "part_tree-roots__tray",
        radius_bottom=0.90,
        radius_top=0.92,
        height=0.06,
        center=(0.0, 0.0, 0.03),
        segs=40,
        role="brass",
        bevel=0.006,
    )
    c.make_cylinder(
        "part_tree-roots__soil_core",
        radius_bottom=0.68,
        radius_top=0.72,
        height=0.38,
        center=(0.0, 0.0, 0.25),
        segs=36,
        role="obsidian",
        bevel=0.01,
    )
    c.make_cylinder(
        "part_tree-roots__glass_wall_noedge",
        radius_bottom=0.88,
        radius_top=0.88,
        height=0.40,
        center=(0.0, 0.0, 0.26),
        segs=44,
        role="glass",
        bevel=0.0,
    )
    c.make_torus("part_tree-roots__rim", major_radius=0.885, minor_radius=0.016, center=(0.0, 0.0, 0.46), major_segs=44, minor_segs=8, role="brass")

    # Root Pivot Group at (0, 0, 0.46) with 5 sinuous exposed roots arching cleanly behind glass wall
    for r_idx in range(5):
        ang = r_idx * (math.tau / 5) + 0.15
        ca, sa = math.cos(ang), math.sin(ang)
        root_pts = [
            (ca * 0.06, sa * 0.06, 0.46),
            (ca * 0.34, sa * 0.34, 0.35),
            (ca * 0.62, sa * 0.62, 0.20),
            (ca * 0.78, sa * 0.78, 0.09),
        ]
        rt = c.make_tube(
            f"anim_root_{r_idx}",
            root_pts,
            radius=0.032,
            bevel_res=4,
            curve_res=10,
            role="brass",
        )
        c.apply_transform(rt)
        c.set_pivot(rt, (0.0, 0.0, 0.46))

    # 3. Sculpted Fluted Trunk + 5 Arching Primary Boughs + 10 Secondary Twigs (P · Branches)
    trunk_pivot = (0.0, 0.0, 0.44)
    trunk = c.make_cylinder(
        "anim_tree_trunk",
        radius_bottom=0.115,
        radius_top=0.072,
        height=0.58,
        center=(0.0, 0.0, 0.72),
        segs=14,
        role="wood",
        bevel=0.008,
    )
    trunk_collar = c.make_torus("part_tree-branches__collar", major_radius=0.125, minor_radius=0.014, center=(0.0, 0.0, 0.46), major_segs=24, minor_segs=8, role="brass")
    bough_children = [trunk_collar]

    blossom_tips = []
    twig_tips = []

    for b_idx in range(5):
        ang = b_idx * (math.tau / 5) + 0.18
        ca, sa = math.cos(ang), math.sin(ang)
        b_mid = (ca * 0.28, sa * 0.28, 1.24)
        b_tip = (ca * 0.56, sa * 0.56, 1.50)
        bough = c.make_tube(
            f"part_tree-branches__bough_{b_idx}",
            [(0.0, 0.0, 0.96), b_mid, b_tip],
            radius=0.036,
            bevel_res=4,
            curve_res=10,
            role="wood",
        )
        bough_children.append(bough)
        blossom_tips.append((b_tip, ang))

        # 2 forked secondary twigs per primary bough -> 10 leaf anchors
        for side in (-1, 1):
            t_ang = ang + side * 0.42
            ct, st = math.cos(t_ang), math.sin(t_ang)
            t_end = (ct * 0.84, st * 0.84, 1.66 + (side > 0) * 0.14)
            twig = c.make_tube(
                f"part_tree-branches__twig_{b_idx}_{side}",
                [b_mid, (ct * 0.58, st * 0.58, 1.50), t_end],
                radius=0.018,
                bevel_res=3,
                curve_res=8,
                role="brass",
            )
            bough_children.append(twig)
            twig_tips.append((t_end, t_ang))

    c.apply_transform(trunk)
    c.set_pivot(trunk, trunk_pivot)
    for ch in bough_children:
        c.apply_transform(ch)
        c.parent_keep_world(ch, trunk)

    # 4. 10 Faceted Copperplate Botanical Leaf Clusters (E · Engagement, anim_leaf_0..9)
    for l_idx, (t_pos, t_ang) in enumerate(twig_tips):
        leaf = c.make_cylinder(
            f"anim_leaf_{l_idx}",
            radius_bottom=0.14,
            radius_top=0.03,
            height=0.055,
            center=(t_pos[0], t_pos[1], t_pos[2] + 0.02),
            rotation=(math.radians(18), 0.0, t_ang),
            segs=6,
            role="emerald",
            bevel=0.005,
            smooth=False,
        )
        vein = c.make_torus(
            f"part_tree-leaves__rim_{l_idx}",
            major_radius=0.115,
            minor_radius=0.008,
            center=(t_pos[0], t_pos[1], t_pos[2] + 0.01),
            rotation=(math.radians(18), 0.0, t_ang),
            major_segs=18,
            minor_segs=6,
            role="brass",
        )
        c.apply_transform(leaf)
        c.set_pivot(leaf, t_pos)
        c.apply_transform(vein)
        c.parent_keep_world(vein, leaf)

    # 5. 5 Sculpted Star Blossoms at Bough Tips (R · Relationships, anim_blossom_0..4)
    for bl_idx, (b_tip, ang) in enumerate(blossom_tips):
        calyx = c.make_torus(
            f"anim_blossom_{bl_idx}_noedge",
            major_radius=0.095,
            minor_radius=0.014,
            center=(b_tip[0], b_tip[1], b_tip[2] + 0.05),
            rotation=(math.radians(22), 0.0, ang),
            major_segs=6,
            minor_segs=6,
            role="brass",
        )
        jewel = c.make_sphere(
            f"part_tree-blossoms__jewel_{bl_idx}_noedge",
            radius=0.058,
            center=(b_tip[0], b_tip[1], b_tip[2] + 0.06),
            segs=12,
            rings=10,
            role="emissive",
        )
        c.apply_transform(calyx)
        c.set_pivot(calyx, b_tip)
        c.apply_transform(jewel)
        c.parent_keep_world(jewel, calyx)

    # 6. Dual Crown Flourishing Brass Halos (A · Accomplishment, anim_aura_ring_0..1)
    halo_pivot = (0.0, 0.0, 1.84)
    for a_idx, (maj_r, min_r, h_rot) in enumerate([
        (0.96, 0.016, (math.radians(12), math.radians(-10), 0.0)),
        (0.68, 0.014, (math.radians(-14), math.radians(16), 0.0)),
    ]):
        halo = c.make_torus(
            f"anim_aura_ring_{a_idx}",
            major_radius=maj_r,
            minor_radius=min_r,
            center=halo_pivot,
            rotation=h_rot,
            major_segs=56,
            minor_segs=8,
            role="brass",
        )
        c.apply_transform(halo)
        c.set_pivot(halo, halo_pivot)

    c.export_glb(OUT_PATH)


if __name__ == "__main__":
    build()
