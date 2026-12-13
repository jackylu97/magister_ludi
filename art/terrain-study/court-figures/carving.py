"""Closed flat-shaded meshes. Artist units are one plinth across, with -Y forward."""
from math import sin, cos, pi, radians
from contextlib import contextmanager

import bpy
import bmesh
from mathutils import Vector as V, Matrix as M

scene = bpy.context.scene
pieces = {}
pigments = {}
palette = {
    'vermilion':'C83F26', 'lake':'8F291E', 'lining':'5C211D', 'tip':'EDC285',
    'milk':'F4E7CA', 'parchment':'E2C697', 'oat':'CFAB77', 'camel':'B98949',
    'straw':'DFAB58', 'gold':'E5A74C', 'brass':'B97A36', 'bronze':'84512F',
    'petrol':'245250', 'spruce':'173738', 'pine':'102729', 'mute':'355651',
    'umber':'533427', 'espresso':'302325', 'bark':'71432A', 'cedar':'9B5431',
    'buff':'B67543', 'walnut':'614432', 'cherry':'863E24', 'saddle':'874823',
    'soil':'B6905B', 'biscuit':'D1AF78', 'clay':'A56540', 'soot':'201D23',
    'veil':'25232A', 'slate':'53545A', 'iron':'88827A', 'edge':'C2B7A2',
}
roles = {'vermilion':1, 'lake':2, 'lining':2, 'tip':3}
def paint(name, value):
    def channel(i):
        t=int(value[i:i+2],16)/255
        return t/12.92 if t<=.04045 else ((t+.055)/1.055)**2.4
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    rgba=[channel(i) for i in (0,2,4)]+[1]
    mat.diffuse_color=rgba
    node=mat.node_tree.nodes.get('Principled BSDF')
    node.inputs['Base Color'].default_value=rgba
    metal=name in ('gold','brass','bronze','iron','edge')
    node.inputs['Metallic'].default_value=.43 if metal else 0
    node.inputs['Specular IOR Level'].default_value=.3 if metal else .19
    node.inputs['Roughness'].default_value=.45 if metal else .77
    pigments[name]=mat
    return mat

for k,color in palette.items():
    paint(k,color)

def begin(name):
    global group, parts
    group=bpy.data.collections.new(name.title())
    scene.collection.children.link(group)
    parts=pieces[name]=[]

def rot(axis,deg):
    return M.Rotation(radians(deg),4,axis)

def shift(x=0,y=0,z=0):
    return M.Translation((x,y,z))

def about(center,matrix):
    return M.Translation(center) @ matrix @ M.Translation(-V(center))

@contextmanager
def pose(matrix):
    start=len(parts)
    yield
    for obj in parts[start:]:
        obj.data.transform(matrix)
        obj.data.update()

def solid(name,points,faces,colors):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(points,[],faces)
    if isinstance(colors,str): colors=[colors]*len(faces)
    assert len(colors)==len(faces),name
    names=list(dict.fromkeys(colors))
    for mat in names:mesh.materials.append(pigments[mat])
    for poly,m in zip(mesh.polygons,colors):
        poly.material_index=names.index(m)
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    assert all(e.is_manifold for e in bm.edges),name
    assert all(f.calc_area()>1e-10 for f in bm.faces),name
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    o=bpy.data.objects.new(name,mesh)
    group.objects.link(o)
    parts.append(o)
    return o

def sections(name,rows,mat,bands=None,caps=None):
    n=len(rows[0])
    assert all(len(row)==n for row in rows)
    fs=[]; cs=[]
    for j in range(len(rows)-1):
        for i in range(n):
            a=n*j+i
            b=n*j+(i+1)%n
            fs.append((a,b,b+n,a+n))
            cs.append(bands(j,i) if callable(bands) else bands[j] if bands else mat)
    end=n*(len(rows)-1)
    fs.extend([list(range(n))[::-1],list(range(end,end+n))])
    return solid(name,[v for row in rows for v in row],fs,cs+list(caps or (mat,mat)))

def oval(z,w,d,x=0,y=0,n=12,phase=0):
    return [V((x+w*sin(a),y-d*cos(a),z)) for a in [(i+phase)*2*pi/n for i in range(n)]]

def lathe(name,levels,mat,n=12,bands=None,phase=0,caps=None):
    return sections(name,[oval(*row,n=n,phase=phase) for row in levels],mat,bands,caps)

def sweep(name,path,mat,n=8,bands=None,ref=(0,1,0),caps=None):
    centers=[V(p[0]) for p in path]
    rows=[]
    for i,item in enumerate(path):
        t=(centers[min(i+1,len(path)-1)]-centers[max(i-1,0)]).normalized()
        u=V(ref).cross(t)
        if u.length<.001:u=V((0,0,1)).cross(t)
        u.normalize()
        v=t.cross(u)
        rows.append([centers[i]+u*(item[1]*cos(a))+v*(item[-1]*sin(a))
                     for a in [j*2*pi/n for j in range(n)]])
    return sections(name,rows,mat,bands,caps)

def pin(name,a,b,r,mat,n=8,r2=None):
    return sweep(name,[(a,r),(b,r2 or r)],mat,n)

def panel(name,outline,depth,mat,edge=None):
    return sections(name,[outline,[V(v)+V(depth) for v in outline]],mat,[edge or mat])

def fabric(name,rows,offset,mat,bands=None,inside=None):
    # A sheet with a cut hem and lining. Offsets can follow a curved surface.
    h,w=len(rows),len(rows[0])
    count=h*w
    vs=[V(v) for row in rows for v in row]
    delta=[V(offset(i//w,i%w) if callable(offset) else offset) for i in range(count)]
    fs=[];cs=[]
    for j in range(h-1):
        for i in range(w-1):
            a=w*j+i
            face=[a,a+1,a+w+1,a+w]
            c=bands(j,i) if callable(bands) else bands[j] if bands else mat
            fs.extend([face,[k+count for k in reversed(face)]])
            cs.extend((c,inside or c))
    rim=list(range(w))+list(range(2*w-1,count,w))+list(range(count-2,count-w-1,-1))+list(range(count-2*w,0,-w))
    for a,b in zip(rim,rim[1:]+rim[:1]):
        fs.append([a,b,count+b,count+a])
        cs.append(mat)
    return solid(name,vs+[v+d for v,d in zip(vs,delta)],fs,cs)

def plinth():
    lathe('Carved foot',[(0,.456,.456),(.022,.494,.494),(.085,.494,.494),
          (.096,.488,.488),(.108,.488,.488),(.136,.464,.464),(.144,.454,.454)],
          'walnut',18,['espresso','walnut','bark','brass','soil','biscuit'],.5,('walnut','soil'))
    lathe('Painted top',[(.143,.435,.435),(.148,.43,.43)],'soil',18,phase=.5)
