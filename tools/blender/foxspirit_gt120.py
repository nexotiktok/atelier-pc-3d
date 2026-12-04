# Fox Spirit GT120 (PB00691403) : ventirad tour unique tout noir, 4 caloducs à contact direct, ailettes ondulées, capot épais.
# Base : « CPU tower cooler, 120 mm fan, 4 heat pipes » d'Innerscene (CC0 1.0, https://www.innerscene.com/) -
# on garde le cadre du ventilateur ; capot, ailettes ondulées, caloducs, base à contact direct, barrette de fixation,
# rotor et clips remodélisés d'après les photos LDLC de la SKU (aucune image embarquée ; marque = texte ajouté dans l'app).
# Usage : python tools/blender/foxspirit_gt120.py -- <innerscene.glb> <sortie.glb>   (module bpy 5.x)
import bpy, bmesh, sys, math
from mathutils import Vector, Matrix
argv = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT = argv[0], argv[1]
MM = 0.001
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
bpy.ops.import_scene.gltf(filepath=SRC)
for o in list(bpy.data.objects):
    if o.name != 'Fan frame': bpy.data.objects.remove(o)
col = bpy.context.scene.collection
P = 'gt_'
COL = {'fin_black': ((0.02, 0.021, 0.023), 0.3, 0.6), 'pipe_black': ((0.025, 0.025, 0.027), 0.9, 0.38), 'cover': ((0.022, 0.023, 0.025), 0.3, 0.5),
       'perf': ((0.01, 0.01, 0.011), 0.2, 0.6), 'frame': ((0.022, 0.023, 0.025), 0.0, 0.66), 'blade': ((0.012, 0.012, 0.013), 0.0, 0.55),
       'hub_silver': ((0.42, 0.44, 0.46), 1.0, 0.32), 'wire': ((0.02, 0.02, 0.02), 0.6, 0.4), 'alu_base': ((0.6, 0.62, 0.64), 1.0, 0.35), 'contact': ((0.85, 0.5, 0.35), 1.0, 0.25)}
M = {}
for n, (c, me, ro) in COL.items():
    m = bpy.data.materials.new(P + n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = me; b.inputs['Roughness'].default_value = ro; M[n] = m

def obj(name, bm, m):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); col.objects.link(o); me.materials.append(M[m]); return o

def box(bm, x0, x1, y0, y1, z0, z1):
    r = bmesh.ops.create_cube(bm, size=1.0)
    for v in r['verts']: v.co = Vector((x0 + (v.co.x + .5) * (x1 - x0), y0 + (v.co.y + .5) * (y1 - y0), z0 + (v.co.z + .5) * (z1 - z0))) * MM
    return r

def cyl(bm, r, h, x, y, z, seg=24, axis='Z'):
    c = bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r * MM, radius2=r * MM, depth=h * MM)
    if axis == 'Y': bmesh.ops.rotate(bm, verts=c['verts'], cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'X'))
    bmesh.ops.translate(bm, verts=c['verts'], vec=Vector((x, y, z)) * MM)

# Repère de travail (comme Innerscene) : ventilateur côté -Y, hauteur +Z ; tourné de 90° en fin de script (ventilateur vers +X).
FD = 31.0          # demi-profondeur des ailettes (62 mm, relevé photo)
FZ = 84.0          # centre ventilateur
Z0, Z1 = 28.0, 134.0   # empilement d'ailettes (photo arrière : ailettes de 27-28 mm à ~134 mm)
CT = 150.0         # dessus du capot = cote fiche

# ---- cadre ventilateur (Innerscene) : z 37..157 -> 24..144 ; face avant contre les ailettes
fr = bpy.data.objects['Fan frame']; fr.data.transform(Matrix.Translation((0, (-FD + 25) * MM, -13 * MM))); fr.data.materials.clear(); fr.data.materials.append(M['frame'])
FY = -FD - 27.0 + 0.0   # face avant du cadre
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=False, segments=72, radius1=59.6 * MM, radius2=59.6 * MM, depth=2.0 * MM)
bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, 'X'))
bmesh.ops.translate(bm, verts=bm.verts, vec=Vector((0, FY - 0.6, FZ)) * MM)
lip = obj('frame_lip', bm, 'frame'); s = lip.modifiers.new('s', 'SOLIDIFY'); s.thickness = 1.6 * MM

# ---- ailettes ondulées (photos : chevrons sur les tranches), pas 2,1 mm
bm = bmesh.new(); z = Z0; nf = 0; NX = 24
while z <= Z1 - 0.5:
    top, bot = [], []
    for side in (0, 1):
        row = []
        for i in range(NX + 1):
            x = -60 + 120 * i / NX; w = 0.9 * (1 if i % 2 else -1)   # zigzag ±0,9 mm, période 10 mm
            zz = z + w + (0.45 if side else 0)
            row.append((bm.verts.new(Vector((x, -FD, zz)) * MM), bm.verts.new(Vector((x, FD, zz)) * MM)))
        (top if side else bot).append(row)
    b0, t0 = bot[0], top[0]
    for i in range(NX):
        bm.faces.new((t0[i][0], t0[i + 1][0], t0[i + 1][1], t0[i][1]))
        bm.faces.new((b0[i][1], b0[i + 1][1], b0[i + 1][0], b0[i][0]))
        bm.faces.new((b0[i][0], b0[i + 1][0], t0[i + 1][0], t0[i][0]))
        bm.faces.new((b0[i + 1][1], b0[i][1], t0[i][1], t0[i + 1][1]))
    bm.faces.new((b0[0][0], t0[0][0], t0[0][1], b0[0][1])); bm.faces.new((b0[NX][1], t0[NX][1], t0[NX][0], b0[NX][0]))
    z += 2.1; nf += 1
obj('fins', bm, 'fin_black')
# cœur sombre (on ne voit pas le décor à travers l'empilement)
bm = bmesh.new(); box(bm, -57, 57, -FD + 3, FD - 3, Z0, Z1); obj('fin_core', bm, 'fin_black')

# ---- capot épais (2 marches), plaque centrale, zones microperforées
bm = bmesh.new()
box(bm, -61, 61, -FD - 0.5, FD + 0.5, Z1, CT - 3.0)
box(bm, -59.5, 59.5, -FD + 1.0, FD - 1.0, CT - 3.0, CT)
obj('cover', bm, 'cover')
bm = bmesh.new(); box(bm, -17, 17, -11, 11, CT, CT + 0.8); obj('badge', bm, 'cover')
bm = bmesh.new(); uv = bm.loops.layers.uv.new('UVMap')
for x0, x1 in ((-55, -21), (21, 55)):
    vs = [bm.verts.new(Vector(p) * MM) for p in ((x0, -FD + 5, CT + 0.15), (x1, -FD + 5, CT + 0.15), (x1, FD - 5, CT + 0.15), (x0, FD - 5, CT + 0.15))]
    f = bm.faces.new(vs)
    for l, (u, v) in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[uv].uv = (u, v)
obj('perf', bm, 'perf')

# ---- base à contact direct + barrette de fixation + vis
bm = bmesh.new()
box(bm, -17, 17, -22, 22, 2.5, 9)        # bloc noir (photos : vu dessous, 4 caloducs aplatis)
box(bm, -18.5, 18.5, -47, 47, 9, 12)     # barrette de fixation en travers (photo de dessous)
obj('base_black', bm, 'cover')
bm = bmesh.new()
for i in range(4): box(bm, -15.5, 15.5, -10.6 + i * 5.6, -6.4 + i * 5.6, 0, 2.6)   # semelle cuivre (bandes aplaties)
obj('contact', bm, 'contact')
bm = bmesh.new()
for yy in (-40, 40):
    cyl(bm, 3.4, 4, 0, yy, 14, 20); cyl(bm, 2.4, 10, 0, yy, 19, 16)   # tête + ressort
obj('screws', bm, 'alu_base')

# ---- caloducs noirs : 4 U dans le plan x-z (photo arrière : U jusqu'à ±47 mm), empilés en y
def path(pts):
    out = [Vector(pts[0])]
    for i in range(1, len(pts) - 1):
        a, b, c = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[i + 1])
        d1 = (a - b); d2 = (c - b); l = min(d1.length, d2.length) * 0.45
        p0 = b + d1.normalized() * l; p2 = b + d2.normalized() * l
        for k in range(13):
            t = k / 12; out.append((1 - t) ** 2 * p0 + 2 * (1 - t) * t * b + t * t * p2)
    out.append(Vector(pts[-1])); return out

def tube(name, pts, r, m):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r * MM; cu.bevel_resolution = 3; cu.use_fill_caps = True
    sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
    for p, v in zip(sp.points, pts): p.co = (v.x * MM, v.y * MM, v.z * MM, 1)
    o = bpy.data.objects.new(name, cu); col.objects.link(o); cu.materials.append(M[m]); return o

Ys = [-8.4, -2.8, 2.8, 8.4]
legs = [(47, -18), (27, -6), (39, 6), (19, 18)]
for i, y in enumerate(Ys):
    L, ly = legs[i]
    pts = path([(-L, ly, Z1 - 1), (-L, ly, 30), (-L + 4, (ly + y) / 2, 9), (-14, y, 5.5), (14, y, 5.5), (L - 4, (y - ly) / 2, 9), (L, -ly, 30), (L, -ly, Z1 - 1)])
    tube(f'pipe{i}', pts, 3.0, 'pipe_black')

# ---- rotor : moyeu noir Ø40 avec disque alu brossé Ø30 (marque = texte dans l'app) + 7 pales larges
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, segments=64, radius1=20 * MM, radius2=20 * MM, depth=16 * MM)
NB, R0, R1 = 7, 18.5, 57.0
NS, NT = 14, 10
for b in range(NB):
    base = b * 2 * math.pi / NB; grid = []
    for i in range(NS + 1):
        s = i / NS; r = R0 + (R1 - R0) * s
        span = math.radians(40 + 2 * s); sweep = math.radians(58) * s ** 1.3
        row = []
        for j in range(NT + 1):
            t = j / NT; th = base + sweep + span * (t - 0.5)
            zz = (6.5 - 2.5 * s) * (t - 0.5) * 2 + 0.8 * math.sin(math.pi * t)
            row.append(bm.verts.new((r * math.cos(th) * MM, r * math.sin(th) * MM, zz * MM)))
        grid.append(row)
    for i in range(NS):
        for j in range(NT): bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))
rot = obj('rotor', bm, 'blade')
so = rot.modifiers.new('s', 'SOLIDIFY'); so.thickness = 1.3 * MM; so.offset = 0
bm = bmesh.new(); cyl(bm, 15, 0.6, 0, 0, 8.2, 64)   # disque alu en façade
d = obj('rotor_disc', bm, 'hub_silver')
rot.rotation_euler = (math.pi / 2, 0, 0); rot.location = Vector((0, FY + 11.5, FZ)) * MM
d.parent = rot

# ---- clips fil
for zc, zf in ((FZ + 55, FZ + 26), (FZ - 55, FZ - 26)):
    for sx in (-1, 1):
        pts = path([(sx * 55, FY - 1.2, zc), (sx * 61.2, FY - 1.2, zc), (sx * 61.2, FY + 26, zf), (sx * 61.2, FY + 38, zf), (sx * 58.5, FY + 38, zf)])
        tube(f'clip{zc>FZ}{sx}', pts, 0.6, 'wire')

# ---- modificateurs, courbes -> maillages, jointure par matériau (sauf rotor/badge), rotation finale
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
for o in list(bpy.data.objects):
    if o.type == 'CURVE' or o.modifiers:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.materials.clear()
        for m in o.data.materials: me.materials.append(m)
        n = bpy.data.objects.new(o.name + '_m', me); n.matrix_world = o.matrix_world.copy(); col.objects.link(n)
        for ch in list(o.children): ch.parent = n; ch.matrix_parent_inverse = Matrix.Identity(4)
        nm = o.name; bpy.data.objects.remove(o); n.name = nm
groups = {}
for o in bpy.data.objects:
    if o.name.startswith(('rotor', 'badge')): continue
    groups.setdefault(o.data.materials[0].name, []).append(o)
for mname, objs in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); objs[0].name = mname.replace(P, '')
R = Matrix.Rotation(math.pi / 2, 4, 'Z')
for o in bpy.data.objects:
    if o.parent is None: o.matrix_world = R @ o.matrix_world
for o in bpy.data.objects:
    if o.parent is None and not o.name.startswith('rotor'):
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in bpy.data.objects:
    me = o.data; me.shade_flat()
    if o.name.startswith(('pipe', 'rotor', 'wire', 'frame', 'alu_base')):
        me.shade_smooth(); bm = bmesh.new(); bm.from_mesh(me)
        for e in bm.edges:
            if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(35): e.smooth = False
        bm.to_mesh(me); bm.free()
print('fins', nf, [(o.name, len(o.data.polygons)) for o in bpy.data.objects])
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=False, export_apply=True, export_materials='EXPORT', export_image_format='NONE', export_texcoords=True, export_normals=True,
    export_copyright='Fox Spirit GT120 (approx.) derived from Innerscene "CPU tower cooler, 120 mm fan, 4 heat pipes" (CC0 1.0). Modifications CC0.')
