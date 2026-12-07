# Cuisson d'occlusion ambiante (Cycles) pour les modèles glTF de assets/models/.
# Ajoute un 2e jeu d'UV « ao » (atlas commun à tous les objets) et écrit <modèle>_ao.webp :
# la lumière d'environnement est assombrie dans les creux (entre ailettes, sous le capot, au pied des caloducs),
# ce qui donne l'aspect « photographié » qu'un rendu temps réel ne calcule pas seul.
# Les arêtes vives reçoivent aussi un léger chanfrein (modificateur Bevel limité par angle) + normales pondérées.
#
#   python tools/blender/bake_ao.py assets/models/textorm-t120.glb [taille=1024] [samples=128]
#   (module bpy 5.x : pip install bpy ; fichiers .glb.gz acceptés)
import bpy, bmesh, sys, os, gzip, tempfile, math

args = [a for a in sys.argv[1:] if not a.endswith('.py')]
SRC = os.path.abspath(args[0]); SIZE = int(args[1]) if len(args) > 1 else 1024; SAMPLES = int(args[2]) if len(args) > 2 else 128
gz = SRC.endswith('.gz'); stem = os.path.basename(SRC).replace('.glb.gz', '').replace('.glb', '')
OUT_AO = os.path.join(os.path.dirname(SRC), stem + '_ao.webp')

bpy.ops.wm.read_factory_settings(use_empty=True)
src = SRC
if gz:
    tmp = tempfile.NamedTemporaryFile(suffix='.glb', delete=False); tmp.write(gzip.open(SRC).read()); tmp.close(); src = tmp.name
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.data.objects if o.type == 'MESH']

# 1) chanfreins discrets sur les arêtes vives (cadres, capots, bases) — pas sur les ailettes (trop nombreuses / trop fines)
SKIP_BEVEL = ('fin', 'rotor', 'blade', 'wire', 'pipe', 'copper', 'sticker', 'holes', 'perf')
for o in meshes:
    if any(s in o.name.lower() for s in SKIP_BEVEL): continue
    dims = sorted(o.dimensions)
    if dims[0] < 0.002: continue  # pièce trop fine (plaque, autocollant)
    bevel = o.modifiers.new('bevel', 'BEVEL'); bevel.width = min(0.0006, dims[0] * 0.08); bevel.segments = 2
    bevel.limit_method = 'ANGLE'; bevel.angle_limit = math.radians(40); bevel.harden_normals = True
    wn = o.modifiers.new('wn', 'WEIGHTED_NORMAL'); wn.keep_sharp = True
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)

# 2) UV : canal 0 conservé (ou créé), canal 1 = atlas AO commun
for o in meshes:
    me = o.data
    if len(me.uv_layers) == 0: me.uv_layers.new(name='UVMap')
    while len(me.uv_layers) > 1: me.uv_layers.remove(me.uv_layers[-1])
    ao = me.uv_layers.new(name='ao'); me.uv_layers.active = ao
bpy.ops.object.select_all(action='DESELECT')
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.004, area_weight=0.0, scale_to_bounds=False)
bpy.ops.uv.pack_islands(margin=0.004, rotate=True)
bpy.ops.object.mode_set(mode='OBJECT')

# 3) cuisson AO (Cycles CPU) dans une image partagée
img = bpy.data.images.new(stem + '_ao', SIZE, SIZE, alpha=False, float_buffer=False); img.colorspace_settings.name = 'Non-Color'
img.generated_color = (1, 1, 1, 1)
mats = set()
for o in meshes:
    for slot in o.material_slots:
        if slot.material: mats.add(slot.material)
for m in mats:
    m.use_nodes = True; nt = m.node_tree
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = img; n.name = 'AO_BAKE'
    uvn = nt.nodes.new('ShaderNodeUVMap'); uvn.uv_map = 'ao'; nt.links.new(uvn.outputs[0], n.inputs[0])
    for x in nt.nodes: x.select = False
    n.select = True; nt.nodes.active = n
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES
sc.world = bpy.data.worlds.new('w'); sc.world.light_settings.distance = 0.012  # 12 mm : creux locaux seulement (échelle d'un ventirad)
sc.render.bake.margin = 6; sc.render.bake.use_clear = True
bpy.ops.object.bake(type='AO', use_selected_to_active=False, margin=6)

# léger relèvement : l'AO brut de Cycles est très contrasté (et three l'applique déjà à l'éclairage indirect seulement)
px = list(img.pixels); px = [0.38 + 0.62 * v if (i % 4) != 3 else 1.0 for i, v in enumerate(px)]; img.pixels = px
img.filepath_raw = OUT_AO; img.file_format = 'WEBP'; sc.render.image_settings.quality = 90
img.save(filepath=OUT_AO)
for m in mats:  # retire le nœud de cuisson (l'export ne garde que le nom du matériau, comme avant)
    nt = m.node_tree
    for nn in [x for x in nt.nodes if x.name == 'AO_BAKE' or x.type == 'UVMAP']: nt.nodes.remove(nn)

out = SRC if not gz else os.path.join(tempfile.gettempdir(), stem + '.glb')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True, export_materials='EXPORT',
    export_image_format='NONE', export_texcoords=True, export_normals=True)
if gz:
    with open(out, 'rb') as f, gzip.open(SRC, 'wb', compresslevel=9) as g: g.write(f.read())
print('AO', OUT_AO, os.path.getsize(OUT_AO), 'GLB', SRC, os.path.getsize(SRC))
