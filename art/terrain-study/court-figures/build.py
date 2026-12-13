"""Run Blender in background mode. No source mesh files or external libraries required."""
import sys
from pathlib import Path
import bpy

SOURCE=Path(__file__).resolve().parent
sys.path.insert(0,str(SOURCE))
sys.dont_write_bytecode=True
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['deliver']
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
import figures
from carving import *

previous=figures
procession='procession' in args
bronze=any(name in args for name in ('bronze','woven','travellers'))
collection=next((name for name in ('infantry','foot','mounted','court') if name in args),None)
if collection:
    import importlib
    sculpt=importlib.import_module(collection+'_figures')
    ROOT=SOURCE/collection
elif 'travellers' in args:
    import travellers_figures as sculpt
    ROOT=SOURCE/'travellers'
elif 'woven' in args:
    import woven_figures as sculpt
    ROOT=SOURCE/'woven'
elif bronze:
    import bronze_figures as sculpt
    ROOT=SOURCE/'bronze'
elif procession:
    import procession as sculpt
    ROOT=SOURCE/'procession'
elif 'tailored' in args:
    import draped_figures as previous
    import tailored_figures as sculpt
    ROOT=SOURCE/'tailored'
elif 'draped' in args:
    import draped_figures as sculpt
    ROOT=SOURCE/'draped'
else:
    sculpt=figures
    ROOT=SOURCE
ROOT.mkdir(exist_ok=True)

proof=Path('/private/tmp/court-check')
proof.mkdir(exist_ok=True,parents=True)
studio=bpy.data.collections.new('Photography')
scene.collection.children.link(studio)
scene.render.engine='CYCLES'
scene.cycles.device='CPU'
scene.cycles.max_bounces=3
scene.cycles.use_denoising=True
scene.render.threads_mode='FIXED'
scene.render.threads=2
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGB'
scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.world=bpy.data.worlds.new('Sky light')
scene.world.use_nodes=True
bg=scene.world.node_tree.nodes['Background']
bg.inputs[0].default_value=(.78,.88,1,1)
bg.inputs[1].default_value=.42

def solar(name,direction,power,spread,color):
    lamp=bpy.data.lights.new(name,'SUN')
    lamp.energy=power
    lamp.angle=radians(spread)
    lamp.color=color
    obj=bpy.data.objects.new(name,lamp)
    studio.objects.link(obj)
    obj.rotation_euler=(-V(direction)).to_track_quat('-Z','Y').to_euler()

solar('Grazing key',(-5.85,-4.22,6.49),4.13,9,(1,.908,.775))
solar('Rim',(2.6,3.9,3.3),2.26,18,(1,.898,.731))
floor=bpy.data.meshes.new('Ground')
floor.from_pydata([(-80,-80,-.0001),(80,-80,-.0001),(80,80,-.0001),(-80,80,-.0001)],[],[[0,1,2,3]])
floor.materials.append(paint('vellum','999487'))
studio.objects.link(bpy.data.objects.new('Ground',floor))
cam=bpy.data.objects.new('Camera',bpy.data.cameras.new('Ortho'))
studio.objects.link(cam)
scene.camera=cam
cam.data.type='ORTHO'

def frame(items,elevation,target,span,width,height):
    for group in pieces.values():
        for obj in group:obj.hide_render=True
    for name,x,y,yaw in items:
        for obj in pieces[name]:
            obj.hide_render=False
            obj.matrix_world=shift(x,y) @ rot('Z',yaw)
    aim=V((0,0,target))
    angle=radians(elevation)
    cam.location=aim+32*V((0,-cos(angle),sin(angle)))
    cam.rotation_euler=(aim-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.ortho_scale=span
    scene.render.resolution_x=width
    scene.render.resolution_y=height
    bpy.context.view_layer.update()

def render(name,items,elevation,target,span,width,height,samples=4):
    frame(items,elevation,target,span,width,height)
    scene.cycles.samples=samples
    scene.render.filepath=str(name)+'.png'
    bpy.ops.render.render(write_still=True)

yaw={'warrior':-9,'archer':13,'spearman':-13,'worker':-14,'settler':-8}
if procession or bronze:
    yaw.update(chariot=-47,chariotArcher=-54)
if collection:yaw=sculpt.views
keys=[k for k in yaw if k in args] or list(yaw)
for k in keys:
    getattr(sculpt,k)()
    print(k,len(pieces[k]),sum(len(f.vertices)-2 for o in pieces[k] for f in o.data.polygons),flush=True)
def rank(turn=0,gap=1.686):
    return [(k,(j-(len(keys)-1)/2)*gap,0,yaw[k]+turn) for j,k in enumerate(keys)]

if 'profile' in args:
    render(proof/'profile',rank(gap=1.39),6,1.17,max(3.2,1.39*len(keys)+.2),max(850,377*len(keys)),790)
if 'proof' in args:
    render(proof/'front',rank(),12,1.153,max(3,1.686*len(keys)),max(660,371*len(keys)),648)
if 'side' in args:
    render(proof/'side',rank(86),13,1.1,max(3,1.686*len(keys)),max(630,305*len(keys)),515)
if 'back' in args:
    render(proof/'back',rank(168,1.89),23,1.03,max(3,1.89*len(keys)),max(620,350*len(keys)),536)
if 'high' in args:
    render(proof/'high',rank(),50,.779,max(3,1.686*len(keys)),max(620,311*len(keys)),459)


def export_piece(key):
    # Bake the paint once on the unposed mesh. Keep material identities in
    # Blender and use one draw per figure in a conventional GLTF viewer.
    verts=[]; faces=[]; rgba=[]; tint=[]
    for source in pieces[key]:
        mesh=source.data
        index=len(verts)
        verts.extend([v.co*.5 for v in mesh.vertices])
        for poly in mesh.polygons:
            paint=mesh.materials[poly.material_index]
            faces.append(tuple(i+index for i in poly.vertices))
            rgba.extend([paint.diffuse_color[:]]*len(poly.vertices))
            tint.extend([roles.get(paint.name,0)]*len(poly.vertices))
    mesh=bpy.data.meshes.new(key)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    layer=mesh.color_attributes.new(name='Pigment',type='BYTE_COLOR',domain='CORNER')
    layer.data.foreach_set('color',[v for c in rgba for v in c])
    mask=mesh.attributes.new('_TINT',type='FLOAT',domain='CORNER')
    mask.data.foreach_set('value',tint)
    mat=bpy.data.materials.get('Baked paint')
    if mat is None:
        mat=bpy.data.materials.new('Baked paint')
        mat.use_nodes=True
        tree=mat.node_tree
        source=tree.nodes.new('ShaderNodeVertexColor')
        source.layer_name='Pigment'
        shader=tree.nodes['Principled BSDF']
        shader.inputs['Roughness'].default_value=.73
        tree.links.new(source.outputs['Color'],shader.inputs['Base Color'])
    mesh.materials.append(mat)
    obj=bpy.data.objects.new(key,mesh)
    studio.objects.link(obj)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active=obj
    bpy.ops.export_scene.gltf(filepath=str(ROOT/(key+'.glb')),export_format='GLB',
             use_selection=True,export_yup=True,export_animations=False,export_texcoords=False,
             export_normals=True,export_vertex_color='MATERIAL',export_attributes=True)
    bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.meshes.remove(mesh)

lineup_height=1.153 if 'tailored' in args else 1.089

def save(view=None):
    frame(*(view or (rank(gap=1.72),12,lineup_height,8.89,2560,844)))
    scene.cycles.samples=14
    for k,objs in pieces.items():
        # One handle per piece, with editable local meshes and a centred pivot.
        pivot=bpy.data.objects.new(k.title(),None)
        pivot.empty_display_size=.29
        objs[0].users_collection[0].objects.link(pivot)
        pivot.matrix_world=objs[0].matrix_world
        for obj in objs:
            obj.parent=pivot
            obj.matrix_basis=M.Identity(4)
    bpy.context.view_layer.update()
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                view=area.spaces.active
                view.region_3d.view_perspective='CAMERA'
                view.region_3d.view_camera_zoom=4
                view.clip_start=.005
                view.shading.color_type='MATERIAL'
                view.overlay.show_overlays=False
    bpy.context.view_layer.objects.active=None
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'court.blend'),compress=True)

def compare_cuts():
    # Use the same bases, yaw, orthographic camera and lighting for both rows.
    # Build the earlier versions only after the new scene has been saved.
    separation=1.335/sin(radians(12))
    pair=[]
    for k,x,_,a in rank(gap=1.72):
        revised=pieces[k]
        getattr(previous,k)()
        pieces['original-'+k]=pieces[k]
        pieces[k]=revised
        pair.extend([('original-'+k,x,separation,a),(k,x,-separation,a)])
    render(ROOT/'comparison',pair,12,lineup_height,8.89,2150,1330,8)

def game_angle(draft,group=None):
    # A palette and scale study. Use the game's own field colours and camera
    # angle on a few clean presentation tiles without importing the game.
    import json
    data=json.loads((SOURCE.parents[2]/'data/view3d.json').read_text())
    palette=data['palette']
    for color in ('sage','wheat','sand','lichen','earth'):
        paint(color,palette[color][1:])
    interval=2.388
    radius=interval/3**.5
    for j in range(-1,3):
        for i in range(-4,4):
            x=interval*(i+.5*(j%2))
            y=radius*j*1.5
            tone={-1:'lichen',0:('wheat' if i%2 else 'sage'),1:'sand',2:'wheat'}[j]
            mesh=bpy.data.meshes.new('Hex')
            points=[]
            for inset,z in [(.021,-.0001),(.004,-.017),(.003,-.055)]:
                points.extend(oval(z,radius-inset,radius-inset,x,y,6))
            fs=[tuple(range(6))]
            for start in (0,6):
                for k in range(6):
                    a=start+k
                    b=start+(k+1)%6
                    fs.append((b,a,a+6,b+6))
            mesh.from_pydata(points,[],fs)
            mesh.materials.append(pigments[tone])
            studio.objects.link(bpy.data.objects.new('Tile',mesh))
    bpy.data.objects['Ground'].location.z=-.066
    floor.materials[0]=pigments['earth']
    angle=data['camera']['elevation']
    if group:
        row=[(k,(i-1)*interval,0,yaw[k]) for i,k in enumerate(group)]
        if draft:
            render(proof/'tiles',row,angle,.94,interval*3,1120,478,4)
        else:
            render(ROOT/'from-above',row,angle,.94,interval*3,1910,812,10)
            render(ROOT/'small',row,angle,.94,interval*3,346,148,15)
        return
    row=rank(gap=interval)
    if draft:
        render(proof/'tiles',row,angle,.801,interval*5,1440,357,4)
    else:
        render(ROOT/'from-above',row,angle,.801,interval*5,2250,558,10)
        render(ROOT/'small',row,angle,.801,interval*5,576,143,15)

def run_study():
    if 'deliver' in args or 'portraits' in args:
        assert len(keys)==5
        render(ROOT/'lineup',rank(gap=1.72),12,lineup_height,8.89,2560,844,12)
        if 'tailored' in args:
            render(ROOT/'silhouettes',rank(gap=1.43),6.5,1.177,7.57,2420,964,11)
        render(ROOT/'reverse',rank(155,1.886),25,1,9.818,2050,624,8)
    if 'deliver' in args or 'export' in args:
        assert len(keys)==5
        for k in keys:export_piece(k)
        save()
        # The saved file keeps the handles. Restore the unparented arrangement
        # in memory before posing on the hexes for any subsequent camera views.
        for group in pieces.values():
            for obj in group:obj.parent=None
    if sculpt is not figures and ('compare' in args or 'deliver' in args):
        assert len(keys)==5
        compare_cuts()
    if 'check' in args:
        render(proof/'revised',rank(gap=1.72),12,lineup_height,8.89,1800,594)
    if any(mode in args for mode in ('deliver','tiles','check')):
        assert len(keys)==5
        game_angle('check' in args and not ('deliver' in args or 'tiles' in args))

if collection:
    import roster_views
    roster_views.show(args,keys,ROOT,proof,render,export_piece,save,sculpt)
elif bronze:
    import bronze_views
    bronze_views.show(args,keys,ROOT,proof,render,export_piece,save,getattr(sculpt,'alternate_inks',None))
elif procession:
    import procession_views
    procession_views.show(args,keys,ROOT,proof,render,export_piece,save,game_angle)
else:
    run_study()
