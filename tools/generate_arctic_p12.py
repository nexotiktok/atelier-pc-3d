import math, os, gzip, sys
import numpy as np
import trimesh
from trimesh.visual.material import PBRMaterial

OUT = sys.argv[1] if len(sys.argv) > 1 else '/mnt/data/arctic-p12-improved.glb'
MM = 0.001
scene = trimesh.Scene()
M = {
    'frame': PBRMaterial(name='frame', baseColorFactor=[20,21,23,255], metallicFactor=.08, roughnessFactor=.58),
    'blade': PBRMaterial(name='blade', baseColorFactor=[14,15,17,255], metallicFactor=.08, roughnessFactor=.48),
    'rib': PBRMaterial(name='rib', baseColorFactor=[53,57,62,255], metallicFactor=.18, roughnessFactor=.5),
    'duct': PBRMaterial(name='duct', baseColorFactor=[9,10,12,255], metallicFactor=.04, roughnessFactor=.82),
    'sticker': PBRMaterial(name='sticker', baseColorFactor=[11,12,14,255], metallicFactor=.1, roughnessFactor=.4),
    'sticker_white': PBRMaterial(name='sticker_white', baseColorFactor=[220,223,226,255], metallicFactor=.05, roughnessFactor=.4),
    'wire': PBRMaterial(name='wire', baseColorFactor=[9,10,12,255], metallicFactor=.02, roughnessFactor=.86),
    'plug': PBRMaterial(name='plug', baseColorFactor=[33,36,40,255], metallicFactor=.02, roughnessFactor=.72),
    'pin': PBRMaterial(name='pin', baseColorFactor=[170,176,183,255], metallicFactor=.78, roughnessFactor=.24),
    'gold': PBRMaterial(name='gold', baseColorFactor=[174,139,74,255], metallicFactor=.8, roughnessFactor=.25),
}

def add_mesh(name, mesh, material):
    mesh.visual = trimesh.visual.TextureVisuals(material=M[material])
    scene.add_geometry(mesh, geom_name=name, node_name=name)
    return mesh

def box(name, dims, pos, material, rot_z=0.0):
    mesh = trimesh.creation.box(extents=np.array(dims, dtype=float) * MM)
    if rot_z:
        mesh.apply_transform(trimesh.transformations.rotation_matrix(rot_z, [0,0,1]))
    mesh.apply_translation(np.array(pos, dtype=float) * MM)
    return add_mesh(name, mesh, material)

def cyl(name, radius, height, pos, material, sections=48, axis='z'):
    mesh = trimesh.creation.cylinder(radius=radius*MM, height=height*MM, sections=sections)
    if axis == 'x': mesh.apply_transform(trimesh.transformations.rotation_matrix(math.pi/2, [0,1,0]))
    elif axis == 'y': mesh.apply_transform(trimesh.transformations.rotation_matrix(math.pi/2, [1,0,0]))
    mesh.apply_translation(np.array(pos, dtype=float) * MM)
    return add_mesh(name, mesh, material)

def torus(name, major, minor, pos, material):
    mesh = trimesh.creation.torus(major_radius=major*MM, minor_radius=minor*MM, major_sections=80, minor_sections=12)
    mesh.apply_translation(np.array(pos, dtype=float) * MM)
    return add_mesh(name, mesh, material)

def blade_mesh(angle0):
    ns, nt = 22, 12
    top, bottom = [], []
    for i in range(ns + 1):
        s = i / ns
        r = 15.5 + (57.2 - 15.5) * s
        chord = math.radians(38 + 22*s)
        sweep = math.radians(72) * s**1.2
        for j in range(nt + 1):
            t = j / nt
            a = angle0 + sweep + chord * (t - .5)
            z = (6.6 - 2.0*s) * (t - .5) * 2 + 1.0*math.sin(math.pi*t)
            x, y = r*math.cos(a), r*math.sin(a)
            top.append([x*MM, y*MM, (z+.7)*MM])
            bottom.append([x*MM, y*MM, (z-.7)*MM])
    verts = np.array(top + bottom)
    faces = []
    layer = (ns+1)*(nt+1)
    for i in range(ns):
        for j in range(nt):
            a=i*(nt+1)+j; b=a+nt+1
            faces += [[a,b,b+1],[a,b+1,a+1]]
            aa=a+layer; bb=b+layer
            faces += [[aa,bb+1,bb],[aa,aa+1,bb+1]]
    boundary=[]
    boundary += [j for j in range(nt+1)]
    boundary += [i*(nt+1)+nt for i in range(1,ns+1)]
    boundary += [ns*(nt+1)+j for j in range(nt-1,-1,-1)]
    boundary += [i*(nt+1) for i in range(ns-1,0,-1)]
    for k,a in enumerate(boundary):
        b=boundary[(k+1)%len(boundary)]
        faces += [[a,b,b+layer],[a,b+layer,a+layer]]
    mesh=trimesh.Trimesh(vertices=verts,faces=np.asarray(faces),process=True)
    mesh.fix_normals()
    return mesh

def add_tube(name, control, radius, material, steps=48, sides=10):
    pts=np.asarray(control,dtype=float)
    def catmull(p0,p1,p2,p3,t):
        t2=t*t; t3=t2*t
        return .5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t2+(-p0+3*p1-3*p2+p3)*t3)
    samples=[]
    for seg in range(len(pts)-1):
        p0=pts[max(0,seg-1)]; p1=pts[seg]; p2=pts[seg+1]; p3=pts[min(len(pts)-1,seg+2)]
        for j in range(steps//(len(pts)-1)):
            samples.append(catmull(p0,p1,p2,p3,j/(steps//(len(pts)-1))))
    samples.append(pts[-1])
    vertices=[]
    for i,p in enumerate(samples):
        tangent=samples[min(i+1,len(samples)-1)]-samples[max(i-1,0)]
        tangent=tangent/(np.linalg.norm(tangent)+1e-12)
        ref=np.array([0.,0.,1.]) if abs(tangent[2])<.9 else np.array([0.,1.,0.])
        normal=np.cross(tangent,ref); normal/=np.linalg.norm(normal)+1e-12
        binormal=np.cross(tangent,normal); binormal/=np.linalg.norm(binormal)+1e-12
        for j in range(sides):
            a=2*math.pi*j/sides
            v=p+radius*(math.cos(a)*normal+math.sin(a)*binormal)
            vertices.append(v*MM)
    faces=[]
    for i in range(len(samples)-1):
        for j in range(sides):
            a=i*sides+j; b=i*sides+(j+1)%sides
            faces += [[a,b,b+sides],[a,b+sides,a+sides]]
    for j in range(1,sides-1):
        faces.append([0,j+1,j])
    last=(len(samples)-1)*sides
    for j in range(1,sides-1):
        faces.append([last,last+j,last+j+1])
    mesh=trimesh.Trimesh(vertices=np.asarray(vertices),faces=np.asarray(faces),process=True)
    mesh.fix_normals()
    return add_mesh(name,mesh,material)

# 120 x 120 x 25 mm square frame: separate front/rear rails and four corner pillars.
for z in (-11.0, 11.0):
    box('frame_side_left', [3,120,3], [-58.5,0,z], 'frame')
    box('frame_side_right', [3,120,3], [58.5,0,z], 'frame')
    box('frame_top', [114,3,3], [0,58.5,z], 'frame')
    box('frame_bottom', [114,3,3], [0,-58.5,z], 'frame')
for x in (-57.0,57.0):
    for y in (-57.0,57.0):
        box('corner_pillar', [6,6,19], [x,y,0], 'frame')
        cyl('rubber_mount_grommet', 3.0, 2.2, [x,y,12.4], 'duct', 24)
        cyl('rubber_mount_grommet_rear', 3.0, 2.2, [x,y,-12.4], 'duct', 24)
torus('inner_sleeve_front', 57.4, .75, [0,0,10.9], 'duct')
torus('inner_sleeve_rear', 57.4, .75, [0,0,-10.9], 'duct')
for ang in (45,135,225,315):
    a=math.radians(ang)
    box('corner_diagonal_rib', [18,2.0,1.4], [math.cos(a)*50, math.sin(a)*50, 11.7], 'rib', rot_z=a)
for x in (-52.5,52.5):
    for y in (-52.5,52.5):
        for z in (-12.7,12.7):
            cyl('mount_screw_washer', 3.2, .55, [x,y,z], 'duct', 32)
            cyl('mount_screw_head', 2.2, .95, [x,y,z+(.62 if z>0 else -.62)], 'pin', 6)
            box('screw_drive_slot', [2.0,.38,.16], [x,y,z+(.98 if z>0 else -.98)], 'duct', rot_z=math.radians(45))

# Rear stator: central bearing cap, four physical arms and support pads.
cyl('stator_motor_housing', 21, 4.2, [0,0,-8.7], 'frame', 64)
cyl('stator_bearing', 8.2, 1.4, [0,0,-11.2], 'duct', 48)
for ang in (45,135,225,315):
    a=math.radians(ang)
    box('stator_support_arm', [3.4,39,2.0], [math.cos(a)*38,math.sin(a)*38,-10.2], 'frame', rot_z=a-math.pi/2)
    box('stator_arm_end_pad', [5.4,5.4,2.5], [math.cos(a)*54,math.sin(a)*54,-10.1], 'rib', rot_z=a)

# Five swept airfoil blades, individually modelled and closed with real thickness.
for i in range(5):
    add_mesh('rotor_blade_%d'%i, blade_mesh(i*2*math.pi/5), 'blade')
cyl('rotor_hub', 16.5, 15.0, [0,0,0], 'frame', 64)
cyl('hub_front_cap', 15.2, .75, [0,0,7.9], 'sticker', 64)
torus('hub_sticker_rim', 13.8, .8, [0,0,8.35], 'sticker_white')
cyl('hub_rear_cap', 15.0, .6, [0,0,-7.8], 'duct', 64)
torus('hub_inner_ring', 10.2, .32, [0,0,8.4], 'rib')
torus('hub_outer_ring', 12.0, .18, [0,0,8.4], 'sticker_white')

# PWM cable and 4-pin connector: curved tube, strain relief and four metal contacts.
add_tube('pwm_cable_sleeve', [[53,-39,-12.5],[57,-44,-16],[59,-48,-28],[59,-50,-42],[58,-50,-50]], 2.1, 'wire')
box('pwm_connector_shell', [11,9,8], [54,-50,-54], 'plug')
box('pwm_connector_latch', [6.5,3.0,1.2], [54,-50,-49.2], 'rib')
for i in range(4):
    x=50.4+i*2.4
    cyl('pwm_contact_%d'%i, .55, 1.0, [x,-50,-58.3], 'pin', 16, axis='z')
for x in (51.0,53.0,55.0,57.0):
    add_tube('pwm_exposed_wire', [[x,-50,-47],[x,-50,-51],[x,-50,-53]], .38, 'wire', steps=12, sides=8)

scene.export(OUT, file_type='glb')
with open(OUT,'rb') as src: raw=src.read()
with open(OUT+'.gz','wb') as dst: dst.write(gzip.compress(raw,compresslevel=9,mtime=0))
print('GLB bytes:',len(raw),'gzip bytes:',os.path.getsize(OUT+'.gz'),'geometries:',len(scene.geometry),'faces:',sum(len(g.faces) for g in scene.geometry.values()))
