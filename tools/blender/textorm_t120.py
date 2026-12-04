# Textorm T120 (PB00765346) : ventirad tour unique, 4 caloducs cuivre, ailettes alu, ventilateur 120 mm gris anthracite.
# Base : « CPU tower cooler, 120 mm fan, 4 heat pipes » d'Innerscene (CC0 1.0, https://www.innerscene.com/) -
# on garde le cadre du ventilateur, on remplace caloducs/base/pales/ailettes/clips pour coller aux photos LDLC de la SKU.
# Usage : python tools/blender/textorm_t120.py -- <innerscene.glb> <sortie.glb>   (module bpy 5.x)
import bpy, bmesh, sys, math
from mathutils import Vector, Matrix
argv = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT = argv[0], argv[1]
MM = 0.001
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
bpy.ops.import_scene.gltf(filepath=SRC)
keep = {'Fan frame'}
for o in list(bpy.data.objects):
    if o.name not in keep: bpy.data.objects.remove(o)
col = bpy.context.scene.collection

def mat(name):
    return bpy.data.materials.get(name) or bpy.data.materials.new(name)
M = {n: mat(n) for n in ('t120_alu_fin', 't120_alu_base', 't120_copper', 't120_frame', 't120_blade', 't120_wire')}
for n, (c, me, ro) in {'t120_alu_fin': ((0.80, 0.82, 0.84), 1.0, 0.35), 't120_alu_base': ((0.78, 0.79, 0.80), 1.0, 0.45), 't120_copper': ((0.93, 0.55, 0.38), 1.0, 0.3),
                       't120_frame': ((0.030, 0.031, 0.034), 0.0, 0.6), 't120_blade': ((0.018, 0.018, 0.020), 0.0, 0.42), 't120_wire': ((0.02, 0.02, 0.02), 0.6, 0.4)}.items():
    m = M[n]; m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = me; b.inputs['Roughness'].default_value = ro

def obj(name, bm, m):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); col.objects.link(o); me.materials.append(M[m]); return o

def box(bm, x0, x1, y0, y1, z0, z1):
    r = bmesh.ops.create_cube(bm, size=1.0)
    for v in r['verts']: v.co = Vector((x0 + (v.co.x + .5) * (x1 - x0), y0 + (v.co.y + .5) * (y1 - y0), z0 + (v.co.z + .5) * (z1 - z0))) * MM

# ---- cadre ventilateur (Innerscene) : z 37..157 -> 20..140, face avant y=-52 ; matériau gris anthracite
fr = bpy.data.objects['Fan frame']; fr.data.transform(Matrix.Translation((0, 0, -13 * MM))); fr.data.materials.clear(); fr.data.materials.append(M['t120_frame'])
FZ = 84.0  # centre ventilateur (mm)
# lèvre circulaire autour de l'ouïe (anneau visible sur la photo)
bm = bmesh.new(); seg = 72
# anneau = tube torique aplati
bmesh.ops.create_cone(bm, cap_ends=False, segments=seg, radius1=59.6 * MM, radius2=59.6 * MM, depth=2.0 * MM)
bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'X'))
bmesh.ops.translate(bm, verts=bm.verts, vec=Vector((0, -52.6, FZ)) * MM)
lip = obj('frame_lip', bm, 't120_frame')
sol = lip.modifiers.new('s', 'SOLIDIFY'); sol.thickness = 1.6 * MM

# coins du cadre : plateaux triangulaires (photo de face)
bm = bmesh.new()
for sx in (-1, 1):
    for sz in (-1, 1):
        a = bm.verts.new(Vector((sx * 59.5, -52.4, FZ + sz * 59.5)) * MM); b = bm.verts.new(Vector((sx * 59.5 - sx * 26, -52.4, FZ + sz * 59.5)) * MM); c = bm.verts.new(Vector((sx * 59.5, -52.4, FZ + sz * 59.5 - sz * 26)) * MM)
        bm.faces.new((a, b, c))
pad = obj('frame_pads', bm, 't120_frame'); s2 = pad.modifiers.new('s', 'SOLIDIFY'); s2.thickness = 0.5 * MM
# ---- ailettes : 120 x 50 mm, pas 2,0 mm, z 22..141.5
bm = bmesh.new(); z = 26.0; nf = 0
while z <= 143.6:
    box(bm, -60, 60, -25, 25, z, z + 0.45); z += 2.0; nf += 1
fins = obj('fins', bm, 't120_alu_fin')
# bords repliés (collerettes) : fines bandes verticales sur les 2 tranches latérales, comme sur la photo de profil
bm = bmesh.new()
for sx in (-1, 1):
    for yy in (-25, -8.5, 8.5):
        box(bm, sx * 60 - 0.3, sx * 60 + 0.3, yy, yy + 1.2, 26, 144.0) if sx > 0 else box(bm, -60.3, -59.7, yy, yy + 1.2, 26, 144.0)
obj('fin_edges', bm, 't120_alu_fin')

# ---- base alu rainurée (photo face : bloc ~36 mm de large, ~16 mm de haut, rainures horizontales)
bm = bmesh.new()
box(bm, -18, 18, -28, 28, 0, 4)           # semelle (photo de profil : plaque large en profondeur)
box(bm, -18, 18, -20, 20, 4, 7)
for i in range(5): box(bm, -18, 18, -20, 20, 7.6 + i * 1.7, 8.6 + i * 1.7)  # lamelles horizontales (photo de face)
box(bm, -6, 6, -21, 21, 7, 16)            # âme centrale
obj('base', bm, 't120_alu_base')

# ---- caloducs : 4 U dans le plan x-z (vus en U depuis la face), empilés en y dans la base
def path(pts, r=3.0):
    # polyligne -> courbe lissée (congés quadratiques)
    out = [Vector(pts[0])]
    for i in range(1, len(pts) - 1):
        a, b, c = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[i + 1])
        d1 = (a - b); d2 = (c - b); l = min(d1.length, d2.length) * 0.45
        p0 = b + d1.normalized() * l; p2 = b + d2.normalized() * l
        for k in range(13):
            t = k / 12; out.append((1 - t) ** 2 * p0 + 2 * (1 - t) * t * b + t * t * p2)
    out.append(Vector(pts[-1])); return out

def tube(name, pts, r, m, tip=False):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r * MM; cu.bevel_resolution = 3; cu.use_fill_caps = True
    sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
    for p, v in zip(sp.points, pts): p.co = (v.x * MM, v.y * MM, v.z * MM, 1)
    o = bpy.data.objects.new(name, cu); col.objects.link(o); cu.materials.append(M[m]); return o

Ys = [-10.5, -3.5, 3.5, 10.5]           # caloducs dans la base
legs = [(46, -13), (30, -4.5), (38, 4.5), (22, 13)]   # (|x| des jambes, y) : bouts décalés en quinconce (photo du dessus)
TOP = 143.5
for i, y in enumerate(Ys):
    L, ly = legs[i]
    pts = path([(-L, ly, TOP), (-L, ly, 27), (-L + 5, (ly + y) / 2, 11), (-15, y, 9), (15, y, 9), (L - 5, (y - ly) / 2, 11), (L, -ly, 27), (L, -ly, TOP)])
    tube(f'pipe{i}', pts, 3.0, 't120_copper')
    for sx, yy in ((-L, ly), (L, -ly)):  # embout serti (dépasse ~5 mm, pointe arrondie)
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=3.0 * MM, radius2=1.6 * MM, depth=3.2 * MM)
        bmesh.ops.translate(bm, verts=bm.verts, vec=Vector((sx, yy, TOP + 1.6)) * MM)
        c = bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=6, radius=1.7 * MM)
        bmesh.ops.translate(bm, verts=c['verts'], vec=Vector((sx, yy, TOP + 3.3)) * MM)
        obj(f'tip{i}{sx>0}', bm, 't120_copper')

# ---- rotor : moyeu Ø44 + 7 pales en faucille (axe local +Z = soufflage vers l'avant du ventilateur)
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, segments=64, radius1=22 * MM, radius2=22 * MM, depth=16 * MM)
NB, R0, R1 = 7, 20.0, 57.0
NS, NT = 14, 10
for b in range(NB):
    base = b * 2 * math.pi / NB
    grid = []
    for i in range(NS + 1):
        s = i / NS; r = R0 + (R1 - R0) * s
        span = math.radians(42 - 4 * s)            # corde angulaire
        sweep = -math.radians(75) * s ** 1.2       # faucille
        row = []
        for j in range(NT + 1):
            t = j / NT; th = base + sweep - span * (t - 0.5)
            zz = (6.5 - 2.5 * s) * (t - 0.5) * 2 + 0.8 * math.sin(math.pi * t)   # pas + cambrure
            row.append(bm.verts.new((r * math.cos(th) * MM, r * math.sin(th) * MM, zz * MM)))
        grid.append(row)
    for i in range(NS):
        for j in range(NT): bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))
rot = obj('rotor', bm, 't120_blade')
so = rot.modifiers.new('s', 'SOLIDIFY'); so.thickness = 1.3 * MM; so.offset = 0
# moyeu : matériau cadre (gris un peu plus clair que les pales sur la photo)
rot.data.materials.append(M['t120_frame'])
bm2 = bmesh.new(); bm2.from_mesh(rot.data)
for f in bm2.faces:
    c = f.calc_center_median()
    if math.hypot(c.x, c.y) < 21.5 * MM and abs(c.z) > 7.9 * MM: f.material_index = 1
bm2.to_mesh(rot.data); bm2.free()
# rotor : axe Z local -> -Y monde (face avant du ventilateur à y=-52), centre à z=FZ
rot.rotation_euler = (math.pi / 2, 0, 0); rot.location = Vector((0, -40.5, FZ)) * MM

# ---- clips fil (photo de profil : fil acier noir depuis les coins vers les ailettes)
for zc, zf in ((FZ + 55, FZ + 26), (FZ - 55, FZ - 26)):
    for sx in (-1, 1):
        pts = path([(sx * 55, -53.2, zc), (sx * 61.2, -53.2, zc), (sx * 61.2, -26, zf), (sx * 61.2, -14, zf), (sx * 58.5, -14, zf)])
        tube(f'clip{zc>FZ}{sx}', pts, 0.6, 't120_wire')

# ---- application des modificateurs, conversion des courbes, orientation finale (ventilateur vers +X)
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
for o in list(bpy.data.objects):
    if o.type == 'CURVE' or o.modifiers:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.materials.clear()
        for m in (o.data.materials if o.type != 'CURVE' else o.data.materials): me.materials.append(m)
        n = bpy.data.objects.new(o.name + '_m', me); n.matrix_world = o.matrix_world; col.objects.link(n); bpy.data.objects.remove(o)
        n.name = n.name[:-2]
# jointure par matériau (sauf rotor)
groups = {}
for o in bpy.data.objects:
    if o.name.startswith('rotor'): continue
    groups.setdefault(o.data.materials[0].name, []).append(o)
for mname, objs in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); objs[0].name = mname.replace('t120_', '')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
R = Matrix.Rotation(math.pi / 2, 4, 'Z')
for o in bpy.data.objects:
    o.matrix_world = R @ o.matrix_world
    if not o.name.startswith('rotor'):
        bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in bpy.data.objects:
    me = o.data
    me.shade_flat()
    if o.name.startswith(('copper', 'rotor', 'wire', 'frame')):
        me.shade_smooth()
        bm = bmesh.new(); bm.from_mesh(me)
        for e in bm.edges:
            if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(35): e.smooth = False
        bm.to_mesh(me); bm.free()
print('fins', nf, [(o.name, len(o.data.polygons)) for o in bpy.data.objects])
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=False, export_apply=True, export_materials='EXPORT', export_image_format='NONE', export_texcoords=False, export_normals=True,
    export_copyright='Textorm T120 (approx.) derived from Innerscene "CPU tower cooler, 120 mm fan, 4 heat pipes" (CC0 1.0). Modifications CC0.')
