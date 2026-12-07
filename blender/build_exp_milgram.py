"""
Build 1961 Milgram Obedience Dual-Chamber Diorama -> apps/web/public/models/exp-milgram.glb.
Coordinates: Z = 0 architectural floor; Left room Teacher console + Authority silhouette;
Soundproof partition at X = +0.58 with copper conduit cable -> Right room Learner electrode chair.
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
    OUT_PATH = os.path.join(ROOT, "apps", "web", "public", "models", "exp-milgram.glb")

    # 1. Grounded Architectural Two-Chamber Deck
    c.make_box(
        "part_stage__deck",
        size=(3.88, 2.30, 0.06),
        center=(0.0, 0.0, -0.03),
        role="obsidian",
        bevel=0.012,
    )
    c.make_box(
        "part_stage__trim",
        size=(3.94, 2.36, 0.022),
        center=(0.0, 0.0, -0.045),
        role="brass",
        bevel=0.004,
    )

    # 2. Soundproof Partition Wall at X = +0.58 (separating Teacher & Learner chambers)
    wall_x = 0.58
    c.make_box(
        "part_partition__wall",
        size=(0.13, 2.12, 1.88),
        center=(wall_x, 0.02, 0.94),
        role="obsidian",
        bevel=0.01,
    )
    c.make_box(
        "part_partition__baseboard",
        size=(0.16, 2.16, 0.11),
        center=(wall_x, 0.02, 0.055),
        role="wood",
        bevel=0.006,
    )
    c.make_box(
        "part_partition__cap",
        size=(0.17, 2.16, 0.05),
        center=(wall_x, 0.02, 1.895),
        role="brass",
        bevel=0.006,
    )
    # Narrow frosted glass observation slit in upper partition
    c.make_box(
        "part_partition__slit_frame",
        size=(0.16, 0.72, 0.20),
        center=(wall_x, 0.15, 1.46),
        role="brass",
        bevel=0.005,
    )
    c.make_box(
        "part_partition__glass_noedge",
        size=(0.03, 0.64, 0.13),
        center=(wall_x, 0.15, 1.46),
        role="glass",
        bevel=0.0,
    )
    # Intercom speaker box on Left side of partition
    c.make_box(
        "part_partition__intercom_box",
        size=(0.06, 0.34, 0.24),
        center=(wall_x - 0.08, -0.45, 1.18),
        role="brass",
        bevel=0.006,
    )
    for sl_z in (1.12, 1.16, 1.20, 1.24):
        c.make_box(
            f"part_partition__louver_{sl_z}",
            size=(0.02, 0.24, 0.015),
            center=(wall_x - 0.11, -0.45, sl_z),
            role="obsidian",
            bevel=0.002,
        )

    # Conduit wall bulkhead flange
    c.make_cylinder(
        "part_cable__gland",
        radius_bottom=0.06,
        radius_top=0.06,
        height=0.20,
        center=(wall_x, 0.18, 0.32),
        rotation=(0.0, math.pi / 2, 0.0),
        segs=20,
        role="brass",
        bevel=0.005,
    )

    # 3. Left Chamber Laboratory Desk (x = -0.66, y = -0.18, height 0.66)
    desk_cx, desk_cy, desk_h = -0.66, -0.18, 0.66
    c.make_box(
        "part_console__desk_top",
        size=(1.94, 1.02, 0.055),
        center=(desk_cx, desk_cy, desk_h - 0.0275),
        role="wood",
        bevel=0.01,
    )
    for lx in (desk_cx - 0.88, desk_cx + 0.88):
        for ly in (desk_cy - 0.42, desk_cy + 0.42):
            c.make_cylinder(
                f"part_console__desk_leg_{lx:.2f}_{ly:.2f}",
                radius_bottom=0.022,
                radius_top=0.032,
                height=desk_h - 0.055,
                center=(lx, ly, (desk_h - 0.055) * 0.5),
                segs=16,
                role="obsidian",
                bevel=0.003,
            )

    # 4. 1961 Yale Shock Generator Console (seated on desk at Z = 0.66)
    gen_cx, gen_cy = -0.66, -0.16
    # Sloped heavy steel console chassis
    c.make_box(
        "part_console__chassis_base",
        size=(1.68, 0.60, 0.16),
        center=(gen_cx, gen_cy, desk_h + 0.08),
        role="obsidian",
        bevel=0.01,
    )
    c.make_box(
        "part_console__chassis_rear",
        size=(1.68, 0.28, 0.44),
        center=(gen_cx, gen_cy + 0.16, desk_h + 0.24),
        role="obsidian",
        bevel=0.01,
    )
    # Tilted main control panel face (sloped 26deg toward -Y viewer)
    tilt = math.radians(26)
    c.make_box(
        "part_console__faceplate",
        size=(1.64, 0.04, 0.48),
        center=(gen_cx, gen_cy - 0.07, desk_h + 0.28),
        rotation=(tilt, 0.0, 0.0),
        role="ceramic",
        bevel=0.006,
    )
    # Upper crown fascia for voltmeter + warning jewel
    c.make_box(
        "part_console__crown",
        size=(1.66, 0.28, 0.22),
        center=(gen_cx, gen_cy + 0.14, desk_h + 0.55),
        rotation=(math.radians(12), 0.0, 0.0),
        role="obsidian",
        bevel=0.01,
    )
    # Side brass carry handles
    for sx in (-1, 1):
        hx = gen_cx + sx * 0.87
        c.make_tube(
            f"part_console__handle_{sx}",
            [(hx, gen_cy + 0.12, desk_h + 0.14), (hx + sx * 0.04, gen_cy + 0.12, desk_h + 0.18), (hx + sx * 0.04, gen_cy + 0.12, desk_h + 0.30), (hx, gen_cy + 0.12, desk_h + 0.34)],
            radius=0.012,
            bevel_res=3,
            curve_res=8,
            role="brass",
        )

    # 8 Group Divider Rails + 30 Individually Bevelled Toggle Switches (anim_switch_<V>) + Pilot Jewels (anim_lamp_<V>)
    # Helper to project (local_x, local_u_up_slope) on tilted faceplate
    face_origin_y = gen_cy - 0.07
    face_origin_z = desk_h + 0.28

    def on_face(lx: float, u_up: float, normal_out: float):
        # Face normal points toward (0, -cos(tilt), sin(tilt))? Wait:
        # Box in X-Z with local Y thickness rotated by +tilt around X:
        # local +Z (up) -> (0, -sin(tilt), cos(tilt))
        # local -Y (out toward viewer) -> (0, -cos(tilt), -sin(tilt)) -- wait let's check:
        # Rotation +theta around +X turns +Y -> +Z, +Z -> -Y!
        # So local +Z vector goes to (0, -sin(tilt), cos(tilt))
        # And local -Y (front out) goes to (0, -cos(tilt), +sin(tilt)) -- Wait:
        # Rx(+t) * (0,1,0) = (0, cos t, sin t), so Rx(+t) * (0,-1,0) = (0, -cos t, -sin t) -> points down & forward!
        # Let's tilt by -tilt (-26deg) so front faces upward & toward viewer:
        # Actually wait: in faceplate above we set rotation=(+tilt, 0, 0). Wait! Let's check:
        # If rotation = (+26deg, 0, 0), local +Z becomes (0, -sin(26), cos(26)) -> top tilts BACK? No, -Y in Blender is FRONT (toward viewer)!
        # So rotation=(+26deg, 0, 0) tilts the TOP toward the viewer! That makes an overhang!
        # Good thing we checked!! To slope BACK (top away from viewer so viewer sees the panel comfortably from above), rotation_x must be **-28deg**!
        pass

    slope = math.radians(-28)
    # Fix faceplate & crown slope cleanly so faces tilt upward toward viewer!
    c.bpy.data.objects["part_console__faceplate"].rotation_euler = (slope, 0.0, 0.0)
    c.bpy.data.objects["part_console__crown"].rotation_euler = (math.radians(-12), 0.0, 0.0)

    def face_pt(lx: float, u_along_panel: float, out_n: float):
        # Local in Blender with Rx(slope):
        # local Y_axis (-out is front: so y_loc = -out_n) -> world (0, -cos(slope)*out_n - sin(slope)*u, -sin(slope)*out_n + cos(slope)*u)
        # Wait let's compute exact Rx(slope) * (lx, -out_n, u_along_panel):
        cs = math.cos(slope)
        sn = math.sin(slope)
        wy = face_origin_y + (-out_n * cs - u_along_panel * sn)
        wz = face_origin_z + (-out_n * sn + u_along_panel * cs)
        return (gen_cx + lx, wy, wz)

    # Brass divider bars between switch groups across bottom & top rows
    for g_idx in range(1, 8):
        dx = -0.68 + g_idx * 0.172
        p_mid = face_pt(dx, 0.0, 0.022)
        c.make_box(
            f"part_console__divider_{g_idx}",
            size=(0.01, 0.012, 0.42),
            center=p_mid,
            rotation=(slope, 0.0, 0.0),
            role="brass",
            bevel=0.002,
        )

    for i in range(30):
        v = (i + 1) * 15
        row = 0 if i < 15 else 1
        col = i % 15
        lx = -0.71 + col * 0.1015
        u_row = 0.11 if row == 0 else -0.10

        # Turned hex bushing nut on faceplate
        bush_pos = face_pt(lx, u_row, 0.022)
        c.make_cylinder(
            f"part_sw-{v}__bushing",
            radius_bottom=0.022,
            radius_top=0.018,
            height=0.022,
            center=bush_pos,
            rotation=(math.pi / 2 + slope, 0.0, 0.0),
            segs=6,
            role="brass",
            bevel=0.002,
            smooth=False,
        )

        # Individually bevelled toggle lever (pivoted cleanly at faceplate bushing!)
        # Shaft extends outward along faceplate normal (-Y_local)
        lever_mid = face_pt(lx, u_row, 0.055)
        lever = c.make_cylinder(
            f"anim_switch_{v}",
            radius_bottom=0.008,
            radius_top=0.013,
            height=0.068,
            center=lever_mid,
            rotation=(math.pi / 2 + slope, 0.0, 0.0),
            segs=12,
            role="brass",
            bevel=0.003,
        )
        # Add tiny toggle tip sphere
        tip_pos = face_pt(lx, u_row, 0.088)
        tip = c.make_sphere(
            f"part_sw-{v}__tip_noedge",
            radius=0.014,
            center=tip_pos,
            segs=10,
            rings=8,
            role="brass",
        )
        c.apply_transform(lever)
        c.set_pivot(lever, bush_pos)
        c.apply_transform(tip)
        c.parent_keep_world(tip, lever)

        # Jewelled indicator lamp above each lever
        lamp_pos = face_pt(lx, u_row + 0.058, 0.024)
        c.make_sphere(
            f"anim_lamp_{v}_noedge",
            radius=0.015,
            center=lamp_pos,
            segs=10,
            rings=8,
            role="emissive",
        )

    # 5. Curved-Glass Analog Voltmeter + Rotary Dial + Signal Lamp on Crown
    crown_z = desk_h + 0.56
    crown_y = gen_cy - 0.005
    crown_tilt = math.radians(-12)

    # Left: Voltmeter
    vm_x = gen_cx - 0.46
    c.make_cylinder(
        "part_voltmeter__bezel",
        radius_bottom=0.145,
        radius_top=0.145,
        height=0.04,
        center=(vm_x, crown_y, crown_z),
        rotation=(math.pi / 2 + crown_tilt, 0.0, 0.0),
        segs=32,
        role="brass",
        bevel=0.005,
    )
    c.make_cylinder(
        "part_voltmeter__face",
        radius_bottom=0.125,
        radius_top=0.125,
        height=0.042,
        center=(vm_x, crown_y - 0.004, crown_z),
        rotation=(math.pi / 2 + crown_tilt, 0.0, 0.0),
        segs=32,
        role="ceramic",
        bevel=0.002,
    )
    c.make_sphere(
        "part_voltmeter__glass_noedge",
        radius=0.126,
        center=(vm_x, crown_y - 0.012, crown_z),
        segs=24,
        rings=12,
        role="glass",
        scale=(1.0, 0.25, 1.0),
    )
    # Pivoted voltmeter needle
    needle_pivot = (vm_x, crown_y - 0.030, crown_z - 0.055)
    needle = c.make_box(
        "anim_meter_needle",
        size=(0.012, 0.010, 0.135),
        center=(needle_pivot[0], needle_pivot[1], needle_pivot[2] + 0.06),
        rotation=(crown_tilt, 0.0, 0.0),
        role="emissive",
        bevel=0.002,
    )
    c.apply_transform(needle)
    c.set_pivot(needle, needle_pivot)

    # Center: Knurled Rotary Selector Dials + Brass Engraved Nameplate
    for dx in (-0.08, 0.12):
        c.make_cylinder(
            f"part_console__knob_{dx}",
            radius_bottom=0.055,
            radius_top=0.048,
            height=0.045,
            center=(gen_cx + dx, crown_y - 0.01, crown_z),
            rotation=(math.pi / 2 + crown_tilt, 0.0, 0.0),
            segs=24,
            role="brass",
            bevel=0.004,
        )

    # Right: Overhead High-Voltage Shock Signal Beacon on Crown
    c.make_cylinder(
        "part_lamp__collar",
        radius_bottom=0.068,
        radius_top=0.058,
        height=0.04,
        center=(gen_cx + 0.50, crown_y, crown_z),
        rotation=(math.pi / 2 + crown_tilt, 0.0, 0.0),
        segs=24,
        role="brass",
        bevel=0.004,
    )
    c.make_sphere(
        "anim_warn_lamp_noedge",
        radius=0.056,
        center=(gen_cx + 0.50, crown_y - 0.025, crown_z),
        segs=20,
        rings=14,
        role="emissive",
    )

    # 6. Heavy Copper Conduit Cable From Console -> Partition Wall Gland -> Electrode Chair
    cable_pts = [
        (gen_cx + 0.65, gen_cy + 0.25, desk_h + 0.12),
        (0.18, 0.18, 0.42),
        (0.38, 0.18, 0.28),
        (wall_x, 0.18, 0.32),
        (0.84, 0.18, 0.30),
        (1.06, 0.08, 0.48),
        (1.18, -0.08, 0.68),
    ]
    c.make_tube(
        "part_cable__conduit",
        cable_pts,
        radius=0.02,
        bevel_res=4,
        curve_res=16,
        role="brass",
    )

    # 7. Right Chamber: Hardwood-and-Brass Electrode Chair + Seated Learner Silhouette
    ch_x, ch_y = 1.38, 0.04
    # Seat & legs
    c.make_box(
        "part_learner__chair_seat",
        size=(0.56, 0.52, 0.055),
        center=(ch_x, ch_y, 0.48),
        role="wood",
        bevel=0.008,
    )
    for sx in (-0.22, 0.22):
        for sy in (-0.20, 0.20):
            c.make_cylinder(
                f"part_learner__chair_leg_{sx}_{sy}",
                radius_bottom=0.02,
                radius_top=0.026,
                height=0.48,
                center=(ch_x + sx, ch_y + sy, 0.24),
                segs=14,
                role="wood",
                bevel=0.003,
            )
    # Chair backrest uprights & cross slats
    for sy in (-0.20, 0.20):
        c.make_box(
            f"part_learner__chair_post_{sy}",
            size=(0.045, 0.045, 0.62),
            center=(ch_x + 0.24, ch_y + sy, 0.78),
            role="wood",
            bevel=0.005,
        )
    for sz in (0.76, 0.96):
        c.make_box(
            f"part_learner__chair_slat_{sz}",
            size=(0.032, 0.42, 0.08),
            center=(ch_x + 0.24, ch_y, sz),
            role="wood",
            bevel=0.004,
        )
    # Armrests with Brass Electrode Wrist Cuffs
    for sy in (-0.24, 0.24):
        c.make_box(
            f"part_learner__armrest_{sy}",
            size=(0.48, 0.06, 0.04),
            center=(ch_x + 0.04, ch_y + sy, 0.68),
            role="wood",
            bevel=0.006,
        )
        c.make_cylinder(
            f"part_learner__cuff_{sy}",
            radius_bottom=0.042,
            radius_top=0.042,
            height=0.08,
            center=(ch_x - 0.12, ch_y + sy, 0.72),
            rotation=(0.0, math.pi / 2, 0.0),
            segs=16,
            role="brass",
            bevel=0.004,
        )

    # Seated Learner Copperplate 2D Silhouette (facing -X toward partition/Teacher!)
    learner_pts = [
        (-0.34, 0.0),    # Foot heel
        (-0.44, 0.0),    # Shoe toe
        (-0.38, 0.07),   # Instep
        (-0.28, 0.42),   # Shin front
        (-0.26, 0.54),   # Knee top
        (-0.02, 0.58),   # Thigh
        (-0.18, 0.72),   # Forearm resting on cuff
        (-0.10, 0.76),   # Elbow
        (-0.04, 0.94),   # Chest
        (-0.06, 1.06),   # Chin
        (-0.11, 1.13),   # Nose tip facing left
        (-0.08, 1.22),   # Forehead
        (0.02, 1.28),    # Crown
        (0.11, 1.20),    # Back of head
        (0.10, 1.06),    # Neck back
        (0.18, 0.94),    # Shoulder blade
        (0.20, 0.54),    # Lower back seated
        (-0.16, 0.46),   # Under thigh
        (-0.26, 0.10),   # Calf back
    ]
    c.make_silhouette_plate(
        "part_learner__silhouette_noedge",
        control_pts_xz=learner_pts,
        center=(ch_x, ch_y, 0.0),
        thickness=0.018,
        samples_per_seg=4,
        role="silhouette",
    )

    # 8. Standing Authority Experimenter Silhouette behind Teacher Desk (x = -1.44, y = 0.56)
    exp_pts = [
        (-0.12, 0.0),
        (-0.04, 0.0),
        (-0.02, 0.72),
        (0.08, 0.0),
        (0.16, 0.0),
        (0.11, 0.78),
        (0.14, 1.15),
        (0.22, 1.14),   # Clipboard raised forward-right
        (0.26, 1.24),
        (0.14, 1.28),
        (0.08, 1.38),   # Jaw facing right (+X toward Teacher)
        (0.11, 1.44),   # Nose
        (0.07, 1.54),   # Forehead
        (-0.02, 1.58),  # Crown
        (-0.10, 1.48),  # Back head
        (-0.08, 1.36),  # Neck
        (-0.15, 1.26),  # Lab coat shoulder
        (-0.17, 0.76),  # Lab coat hem back
    ]
    c.make_silhouette_plate(
        "part_experimenter__silhouette_noedge",
        control_pts_xz=exp_pts,
        center=(-1.42, 0.52, 0.0),
        rotation=(0.0, 0.0, math.radians(-16)),
        thickness=0.018,
        samples_per_seg=4,
        role="silhouette",
    )

    c.export_glb(OUT_PATH)


if __name__ == "__main__":
    build()
