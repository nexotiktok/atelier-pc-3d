import math, os, gzip, sys
import trimesh
import numpy as np
from trimesh.visual.material import PBRMaterial

OUT = sys.argv[1] if len(sys.argv) > 1 else '/mnt/data/samsung-990pro.glb'
MM = 0.001
scene = trimesh.Scene()
M = {
    'pcb': PBRMaterial(name='pcb', baseColorFactor=[17,22,25,255], metallicFactor=.15, roughnessFactor=.56),
    'soldermask': PBRMaterial(name='soldermask', baseColorFactor=[26,34,38,255], metallicFactor=.18, roughnessFactor=.48),
    'gold': PBRMaterial(name='gold', baseColorFactor=[204,158,74,255], metallicFactor=.86, roughnessFactor=.26),
    'gold_edge': PBRMaterial(name='gold_edge', baseColorFactor=[231,190,103,255], metallicFactor=.9, roughnessFactor=.21),
    'chip': PBRMaterial(name='chip', baseColorFactor=[10,12,15,255], metallicFactor=.08, roughnessFactor=.32),
    'chip2': PBRMaterial(name='chip2', baseColorFactor=[25,29,34,255], metallicFactor=.12, roughnessFactor=.36),
    'metal': PBRMaterial(name='metal', baseColorFactor=[133,144,153,255], metallicFactor=.82, roughnessFactor=.24),
    'label': PBRMaterial(name='label', baseColorFactor=[13,16,19,255], metallicFactor=.3, roughnessFactor=.38),
    'red': PBRMaterial(name='red', baseColorFactor=[183,29,39,255], metallicFactor=.28, roughnessFactor=.37),
    'white': PBRMaterial(name='white', baseColorFactor=[224,229,232,255], metallicFactor=.08, roughnessFactor=.42),
    'dark': PBRMaterial(name='dark', baseColorFactor=[4,5,7,255], metallicFactor=.1, roughnessFactor=.68),
    'copper': PBRMaterial(name='copper', baseColorFactor=[158,91,53,255], metallicFactor=.8, roughnessFactor=.3),
}

def add_box(name, dims_mm, pos_mm, mat):
    mesh = trimesh.creation.box(extents=np.array(dims_mm) * MM)
    mesh.apply_translation(np.array(pos_mm) * MM)
    mesh.visual = trimesh.visual.TextureVisuals(material=M[mat])
    scene.add_geometry(mesh, geom_name=name, node_name=name)
    return mesh

def add_cyl(name, radius_mm, height_mm, pos_mm, mat, sections=48, axis='z'):
    mesh = trimesh.creation.cylinder(radius=radius_mm*MM, height=height_mm*MM, sections=sections)
    if axis == 'x':
        mesh.apply_transform(trimesh.transformations.rotation_matrix(math.pi/2, [0,1,0]))
    elif axis == 'y':
        mesh.apply_transform(trimesh.transformations.rotation_matrix(math.pi/2, [1,0,0]))
    mesh.apply_translation(np.array(pos_mm) * MM)
    mesh.visual = trimesh.visual.TextureVisuals(material=M[mat])
    scene.add_geometry(mesh, geom_name=name, node_name=name)
    return mesh

def add_torus(name, major_mm, minor_mm, pos_mm, mat):
    mesh = trimesh.creation.torus(major_radius=major_mm*MM, minor_radius=minor_mm*MM, major_sections=64, minor_sections=12)
    mesh.apply_translation(np.array(pos_mm) * MM)
    mesh.visual = trimesh.visual.TextureVisuals(material=M[mat])
    scene.add_geometry(mesh, geom_name=name, node_name=name)
    return mesh

# Samsung 990 PRO M.2 2280 : original volumetric model with PBR materials.
add_box('990pro_pcb_80x22', [80,22,1.2], [0,0,0], 'pcb')
add_box('pcb_edge_top', [77,0.35,0.32], [0,10.82,0.15], 'soldermask')
add_box('pcb_edge_bottom', [77,0.35,0.32], [0,-10.82,0.15], 'soldermask')

# M.2 gold edge fingers and insulating separators.
for row_y in [-7.8,-5.7,-3.6,-1.5,0.6,2.7,4.8,6.9]:
    add_box('gold_contact_top', [5.2,1.4,0.12], [35.8,row_y,0.68], 'gold_edge')
    add_box('gold_contact_inner', [3.1,0.9,0.08], [32.1,row_y,0.67], 'gold')
for y in [-9.0,-6.9,-4.8,-2.7,-0.6,1.5,3.6,5.7,7.8]:
    add_box('contact_separator', [0.8,0.28,0.035], [37.6,y,0.64], 'dark')
add_box('key_edge_reinforcement', [2.4,17.2,0.18], [38.5,0,0.76], 'soldermask')
add_torus('mounting_hole_plated_ring', 2.45, 0.42, [-37.2,0,0.73], 'gold')
add_cyl('mount_hole_dark_recess', 1.95, 0.18, [-37.2,0,0.67], 'dark')

# Four NAND packages with moulded package edges and raised markings.
for idx, x in enumerate([-25,-10,5,20]):
    add_box(f'nand_{idx}_package', [10.6,8.0,1.35], [x,0.0,1.45], 'chip')
    add_box(f'nand_{idx}_lid', [9.4,6.8,0.18], [x,0.0,2.19], 'chip2')
    for k in range(3):
        add_box(f'nand_{idx}_mark_{k}', [4.6,0.12,0.05], [x-1.6,-1.6+k*1.35,2.31], 'metal')

# Main controller and power-management IC.
add_box('controller_underfill', [9.5,8.2,0.36], [-1,0,1.23], 'soldermask')
add_box('controller_pkg', [8.8,7.4,1.35], [-1,0,2.05], 'chip')
add_box('controller_silicon', [6.8,5.4,0.12], [-1,0,2.79], 'chip2')
add_box('pmic_package', [4.6,4.0,0.95], [29.5,0,1.78], 'chip')
add_box('pmic_top', [3.5,3.0,0.12], [29.5,0,2.31], 'metal')

# Separate physical carrier, adhesive, label plate and raised label strokes.
add_box('label_adhesive', [61,19.1,0.12], [-1.0,0,2.93], 'dark')
add_box('990pro_label_plate', [60.2,18.3,0.22], [-1.0,0,3.10], 'label')
add_box('label_red_index', [2.1,12.3,0.08], [-29.2,0,3.26], 'red')
add_box('label_brand_bar', [15.2,1.0,0.08], [-17.2,5.0,3.26], 'white')
add_box('label_model_bar', [23.5,0.58,0.08], [9.0,4.8,3.26], 'white')
add_box('label_serial_bar', [17.8,0.42,0.06], [8.8,-5.2,3.25], 'metal')
for j, x in enumerate([-21,-14,-7,4,11,18]):
    add_box(f'label_glyph_stroke_{j}', [0.5,5.3,0.08], [x,0.1,3.27], 'white')
for y in [-7.8,7.8]:
    add_box('label_edge_rule', [43,0.22,0.055], [-1,y,3.24], 'metal')

# Edge passives, copper routing, backside packages and tiny solder joints.
for i in range(12):
    x = -29 + i*5.0
    add_box(f'passive_top_{i}', [1.8,1.2,0.65], [x,8.6,1.02], 'chip2')
    add_box(f'passive_bottom_{i}', [1.8,1.2,0.65], [x,-8.6,1.02], 'chip2')
    add_box(f'passive_contact_{i}', [1.9,0.22,0.08], [x,8.6,1.38], 'gold')
for i in range(7):
    x = -27 + i*8
    add_box(f'copper_track_top_{i}', [6.8,0.22,0.06], [x,7.25,0.66], 'copper')
    add_box(f'copper_track_bottom_{i}', [6.8,0.22,0.06], [x,-7.25,0.66], 'copper')
for idx, x in enumerate([-22,0,22]):
    add_box(f'underside_nand_{idx}', [11.0,8.2,1.1], [x,0,-1.12], 'chip')
    add_box(f'underside_nand_lid_{idx}', [9.2,6.7,0.12], [x,0,-1.74], 'chip2')
for i in range(8):
    for side in [-1,1]:
        add_box('controller_solder_joint', [0.45,0.45,0.16], [-1+(i-3.5)*1.0,side*4.25,0.88], 'gold')

scene.export(OUT, file_type='glb')
with open(OUT,'rb') as src:
    raw = src.read()
with open(OUT + '.gz','wb') as dst:
    dst.write(gzip.compress(raw, compresslevel=9, mtime=0))
print('GLB bytes:', len(raw), 'gzip bytes:', os.path.getsize(OUT+'.gz'),
      'geometries:', len(scene.geometry),
      'faces:', sum(len(g.faces) for g in scene.geometry.values()))
