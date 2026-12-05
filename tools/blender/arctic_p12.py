# Arctic P12 (noir, PB00658862 - pack de 5) : ventilateur 120 x 25 mm, 5 pales en faucille, cadre ajouré à nervures d'angle.
# Modélisé de zéro sous Blender (module bpy) d'après les photos LDLC de la SKU ; aucune image embarquée, marque = texte dans l'app.
# Licence du fichier produit : CC0 1.0 (travail propre au projet).
# Usage : python tools/blender/arctic_p12.py -- <sortie.glb>
import bpy, bmesh, sys, math
from mathutils import Vector, Matrix
OUT = sys.argv[sys.argv.index('--') + 1:][0]
MM = 0.001
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
col = bpy.context.scene.collection
COL = {'frame': ((0.016, 0.016, 0.017), 0.0, 0.62), 'blade': ((0.012, 0.012, 0.013), 0.0, 0.5), 'rib': ((0.05, 0.05, 0.052), 0.0, 0.55), 'duct': ((0.012, 0.012, 0.013), 0.0, 0.85),
       'sticker': ((0.01, 0.01, 0.01), 0.0, 0.4), 'sticker_white': ((0.85, 0.85, 0.85), 0.0, 0.45),
       'wire': ((0.009, 0.010, 0.012), 0.0, 0.82), 'plug': ((0.045, 0.048, 0.052), 0.0, 0.62), 'pin': ((0.62, 0.64, 0.67), 0.72, 0.28)}
M = {}
for n, (c, me, ro) in COL.items():
    m = bpy.data.materials.new('p12_' + n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = me; b.inputs['Roughness'].default_value = ro; M[n] = m
T = 25.0; H = T / 2; S = 60.0; BORE = 58.2

def new(name, m, bm):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); col.objects.link(o); me.materials.append(M[m]); return o
def cube(name, m, x0, x1, y0, y1, z0, z1):
    bm = bmesh.new(); r = bmesh.ops.create_cube(bm, size=1.0)
    for v in r['verts']: v.co = Vector((x0 + (v.co.x + .5) * (x1 - x0), y0 + (v.co.y + .5) * (y1 - y0), z0 + (v.co.z + .5) * (z1 - z0))) * MM
    return new(name, m, bm)
def cylo(name, m, r, z0, z1, x=0, y=0, seg=64):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r * MM, radius2=r * MM, depth=(z1 - z0) * MM)
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector((x, y, (z0 + z1) / 2)) * MM); return new(name, m, bm)
def cut(o, tool):
    md = o.modifiers.new('b', 'BOOLEAN'); md.operation = 'DIFFERENCE'; md.object = tool; md.solver = 'EXACT'
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier=md.name); bpy.data.objects.remove(tool)

# ---- cadre : 2 flasques 3 mm (avant/arrière) carrées percées Ø116,4, virole, 4 piliers d'angle ; côtés ouverts entre les flasques
def flange(z0, z1, n=96):
    bm = bmesh.new(); inner = []; outer = []
    for i in range(n):
        a = 2 * math.pi * i / n; c, s_ = math.cos(a), math.sin(a); k = S / max(abs(c), abs(s_))
        for z, lst in ((z0, None), (z1, None)): pass
        inner.append((Vector((BORE * c, BORE * s_, 0)), )); outer.append(Vector((k * c, k * s_, 0)))
    vi = [[bm.verts.new((inner[i][0] + Vector((0, 0, z))) * MM) for i in range(n)] for z in (z0, z1)]
    vo = [[bm.verts.new((outer[i] + Vector((0, 0, z))) * MM) for i in range(n)] for z in (z0, z1)]
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((vi[1][i], vo[1][i], vo[1][j], vi[1][j]))          # dessus
        bm.faces.new((vi[0][j], vo[0][j], vo[0][i], vi[0][i]))          # dessous
        bm.faces.new((vo[0][i], vo[0][j], vo[1][j], vo[1][i]))          # bord extérieur
        f = bm.faces.new((vi[0][j], vi[0][i], vi[1][i], vi[1][j])); f.material_index = 1   # alésage : plastique mat (pas de liseré clair)
    return bm
parts = [new('fl1', 'frame', flange(H - 3, H)), new('fl2', 'frame', flange(-H, -H + 3))]
for p_ in parts: p_.data.materials.append(M['duct'])
bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=False, segments=96, radius1=(BORE + 0.8) * MM, radius2=(BORE + 0.8) * MM, depth=(T - 5) * MM)
ring = new('duct', 'duct', bm); sm = ring.modifiers.new('s', 'SOLIDIFY'); sm.thickness = 1.6 * MM; sm.offset = 0
bpy.ops.object.select_all(action='DESELECT'); ring.select_set(True); bpy.context.view_layer.objects.active = ring; bpy.ops.object.modifier_apply(modifier=sm.name)
parts.append(ring)
for sx in (-1, 1):
    for sy in (-1, 1):
        x0, x1 = sorted((sx * (S - 10), sx * S)); y0, y1 = sorted((sy * (S - 10), sy * S))
        parts.append(cube('pil', 'frame', x0, x1, y0, y1, -H + 3, H - 3))
bpy.ops.object.select_all(action='DESELECT')
for p in parts:
    if p is not ring: p.select_set(True)
bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); fr = parts[0]; fr.name = 'frame'
# trous de vis : anneaux sombres (pas de booléen)
bm = bmesh.new()
for sx in (-1, 1):
    for sy in (-1, 1):
        for zf in (H + 0.05, -H - 0.05):
            c = bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=2.4 * MM, radius2=2.4 * MM, depth=0.2 * MM)
            bmesh.ops.translate(bm, verts=c['verts'], vec=Vector((sx * 52.5, sy * 52.5, zf)) * MM)
new('holes', 'sticker', bm)
# ---- nervures d'angle (photo : 4 barrettes obliques le long de chaque bord, près de chaque coin, faces avant et arrière)
bm = bmesh.new()
for zf, sz in ((H, 1), (-H, -1)):
    for ang in range(4):
        R = Matrix.Rotation(ang * math.pi / 2, 3, 'Z')
        for mirror in (1, -1):
            for i in range(4):
                along = 14.0 + i * 5.0          # distance au coin le long du bord
                c = Vector((mirror * (S - along), S - 5.0, zf + sz * 0.5))
                r = bmesh.ops.create_cube(bm, size=1.0)
                for v in r['verts']:
                    v.co = Vector((v.co.x * 1.4, v.co.y * 6.0, v.co.z * 1.0))
                    v.co = Matrix.Rotation(mirror * math.radians(35), 3, 'Z') @ v.co
                    v.co = R @ (v.co + c); v.co *= MM
new('ribs', 'rib', bm)
# ---- stator arrière : moyeu moteur + 4 bras
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=21 * MM, radius2=21 * MM, depth=4 * MM); bmesh.ops.translate(bm, verts=bm.verts, vec=Vector((0, 0, -H + 2)) * MM)
for i in range(4):
    r = bmesh.ops.create_cube(bm, size=1.0); a = math.radians(45 + 90 * i)
    for v in r['verts']:
        v.co = Vector((v.co.x * 3.0, (v.co.y + 0.5) * (BORE - 19), v.co.z * 3.0 - H + 1.5 + 0.0))
        v.co = Matrix.Rotation(a, 3, 'Z') @ (v.co + Vector((0, 19, 0))); v.co *= MM
new('stator', 'frame', bm)

# ---- rotor : moyeu Ø33 + 5 pales larges en faucille (sens horaire vers l'extérieur, vu de face comme sur la photo)
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, segments=64, radius1=16.5 * MM, radius2=16.5 * MM, depth=15 * MM)
NB, R0, R1 = 5, 15.5, 57.2; NS, NT = 18, 12
for b in range(NB):
    base = b * 2 * math.pi / NB; grid = []
    for i in range(NS + 1):
        s = i / NS; r = R0 + (R1 - R0) * s
        span = math.radians(40 + 20 * s)
        sweep = math.radians(72) * s ** 1.2
        row = []
        for j in range(NT + 1):
            t = j / NT; th = base + sweep + span * (t - 0.5)
            zz = (7.0 - 2.0 * s) * (t - 0.5) * 2 + 1.0 * math.sin(math.pi * t)
            row.append(bm.verts.new((r * math.cos(th) * MM, r * math.sin(th) * MM, zz * MM)))
        grid.append(row)
    for i in range(NS):
        for j in range(NT): bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))
rot = new('rotor', 'blade', bm)
so = rot.modifiers.new('s', 'SOLIDIFY'); so.thickness = 1.4 * MM; so.offset = 0
# autocollant : disque noir + anneau blanc (la marque est ajoutée en texte dans l'app)
bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=64, radius1=15.2 * MM, radius2=15.2 * MM, depth=0.6 * MM); bmesh.ops.translate(bm, verts=bm.verts, vec=Vector((0, 0, 7.8)) * MM)
st = new('rotor_sticker', 'sticker', bm); st.parent = rot
bm = bmesh.new(); n = 64
vo = [bm.verts.new((13.8 * math.cos(2 * math.pi * i / n) * MM, 13.8 * math.sin(2 * math.pi * i / n) * MM, 8.25 * MM)) for i in range(n)]
vi = [bm.verts.new((12.2 * math.cos(2 * math.pi * i / n) * MM, 12.2 * math.sin(2 * math.pi * i / n) * MM, 8.25 * MM)) for i in range(n)]
for i in range(n): j = (i + 1) % n; bm.faces.new((vi[i], vo[i], vo[j], vi[j]))   # normale +Z
sw = new('rotor_ring', 'sticker_white', bm); sw.parent = rot
rot.location = (0, 0, 1.0 * MM)

# ---- câble PWM quatre conducteurs et connecteur 4 broches (géométrie réelle, non texturée)
def cable_curve(name, points, radius):
    data = bpy.data.curves.new(name, 'CURVE')
    data.dimensions = '3D'
    data.resolution_u = 18
    data.bevel_depth = radius * MM
    data.bevel_resolution = 5
    spline = data.splines.new('BEZIER')
    spline.bezier_points.add(len(points) - 1)
    for bp, point in zip(spline.bezier_points, points):
        bp.co = Vector(point) * MM
        bp.handle_left_type = 'AUTO'
        bp.handle_right_type = 'AUTO'
    obj = bpy.data.objects.new(name, data)
    col.objects.link(obj)
    data.materials.append(M['wire'])
    return obj

cable_curve('pwm_cable_outer_sleeve',
    [(53,-39,-12.5),(57,-48,-14),(58,-61,-19),(56,-72,-23),(54,-78,-23)], 2.15)
# quatre fils colorés apparaissent uniquement au niveau du connecteur, sous la gaine.
for i, mat_name in enumerate(('wire','pin','wire','pin')):
    x = 50.5 + i * 2.3
    cable_curve('pwm_conductor_%d' % i,
        [(x,-76,-23),(x,-80,-23),(x,-83,-23)], 0.48)
cube('pwm_connector_shell','plug',48.5,59.5,-89,-80,-27,-18)
cube('pwm_connector_latch','frame',51,57,-82,-79,-19.2,-17.8)
for i in range(4):
    x = 50.1 + i * 2.55
    cylo('pwm_contact_%d' % i,'pin',0.62,-27.1,-26.4,x,-84.4,16)
# reliefs de verrouillage et détrompeur sur le corps du connecteur.
cube('pwm_latch_left','plug',48.2,50.2,-84,-81,-20,-18)
cube('pwm_latch_right','plug',57.8,59.8,-84,-81,-20,-18)

# ---- convertir le câble Bezier en maillage avant les opérations mesh et l'export glTF
for obj in list(bpy.data.objects):
    if obj.type == 'CURVE':
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.convert(target='MESH')

# ---- appliquer, lisser, exporter (Z = axe, +Z = face avant/aspiration, centré)
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
for o in list(bpy.data.objects):
    if o.modifiers:
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
for o in bpy.data.objects:
    if o.type != 'MESH': continue
    me = o.data; me.shade_flat()
    if o.name.startswith(('rotor', 'frame', 'pwm_cable', 'pwm_conductor')):
        me.shade_smooth(); bm = bmesh.new(); bm.from_mesh(me)
        for e in bm.edges:
            if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(35): e.smooth = False
        bm.to_mesh(me); bm.free()
print([(o.name, len(o.data.polygons)) for o in bpy.data.objects])
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=False, export_apply=True, export_materials='EXPORT', export_image_format='NONE', export_texcoords=False, export_normals=True,
    export_copyright='Arctic P12 (approx.) modelled from scratch for atelier-pc-3d, CC0 1.0. Not affiliated with ARCTIC.')
