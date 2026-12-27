"""Board models for improvements unlocked by charters.

Run build_settlement_assets.py with -- --improvement-study --charter-studies.
The parent recipe supplies Blender primitives, the approved palette and exports.
The approved work catalog selects the models used on the board.
"""
from pathlib import Path
from math import cos, sin, tau, pi
from mathutils import Vector

STUDY = Path(__file__).resolve().parents[2] / 'art/terrain-study/charter-studies'
STUDY.mkdir(parents=True, exist_ok=True)

FLAG = pigment('Madder red', 'cf4830')
FLAG_LIGHT = pigment('Flag in sunlight', 'ec7140')
PINE = pigment('Sun bleached pine', 'bf8b51')
LARCH = pigment('Heartwood', '965431')
TILE = pigment('Blue tile', '416472')
FLINT = pigment('Ashlar', '9b9882')
CROP = pigment('Young shoots', 'a1b846')
STRAW = pigment('Wheat heads', 'f0c352')
MAUVE = pigment('Lavender', 'a378bd')
LILAC = pigment('Sage flowers', 'ddbeed')
MINT = pigment('Glass under sky', '8ad3c2')
GLASS = pigment('Reflected garden', '33887f')
FERN = pigment('Bay leaf', '44734a')
BLOOM = pigment('Calendula', 'ffac35')
EMBER = pigment('Hot clay', 'ef5930')
FIRE = pigment('Coals in light', 'ffb834')
WELL = pigment('Open channel', '388691')
FRESH = pigment('Sun on water', '51b9be')


def beam(a, b, r, m, n=6):
    return tube([a, b], [r, r], m, n)


def course(x, y, z, width, depth, height, color, bevel=.006):
    return block((x, y, z + height / 2), (width, depth, height), color, bevel)


def rim(x, y, z, rx, ry, width, height, m):
    """One course of a wall with a hollow centre."""
    for s in [-1, 1]:
        course(x, y + s*(ry-width/2), z, rx*2, width, height, m)
        course(x + s*(rx-width/2), y, z, width, 2*(ry-width), height, m)


def pennant(x, y, z, span, h, pole, material):
    """Fold the cloth in the wind. The red swallowtail can be seen from both sides."""
    beam((x,y,z), (x,y,z+pole), .014, DARK)
    leaf((x,y,z+pole+.012), (.026,)*3, GOLD)
    top = z + pole - .02
    profile = [(0,0,0),(.32,.12,.07),(.63,-.02,-.05),(1,.04,.04)]
    verts=[]
    for u,offset,lift in profile:
        for v in (0,1):
            verts.append((x+span*u, y+span*offset, top+h*(lift-v)))
    verts.append((x+span*.765,y+span*.005,top-h*.525))
    faces=[(0,1,3,2),(2,3,5,4),(4,5,8),(4,8,6),(5,7,8)]
    flag=mesh('Forked pennant',verts,faces,material)
    flag.data.materials.append(FLAG_LIGHT if material==FLAG else HONEY)
    flag.data.polygons[1].material_index=1
    # Give the pennant physical thickness so it also reads from the rear.
    mod=flag.modifiers.new('Double cloth','SOLIDIFY')
    mod.thickness=.005
    bpy.context.view_layer.objects.active=flag
    bpy.ops.object.modifier_apply(modifier=mod.name)


def blades(x, y, z, m, h=.11):
    for i in range(5):
        a=i*tau/5
        r=.035 + .011*sin(12*x+i)
        tip=(x+r*cos(a), y+r*sin(a), z+h*(1+.26*sin(4*y+i)))
        tube([(x,y,z),tip],[.015,.003],m,4)


def keep():
    # A heavy, slightly battered square tower. The hollow crown and red roof of
    # the stair turret read from the orthographic camera long before the windows.
    x,y=.07,.088
    rock_slab('Keep mound',0,0,-.086,.56,.48,.144,MOSS,131)
    course(x,y,.024,.61,.55,.097,FLINT,.019)
    course(x,y,.102,.532,.478,.486,CREAM,.014)
    course(x,y,.125,.56,.502,.034,HONEY)
    for j in (-1,1):
        for k in (-1,1):
            course(x+j*.239,y+k*.216,.096,.085,.081,.494,EDGE,.005)
    # Narrow slits sit far apart so that they do not read like a house.
    for side in (-1,1):
        for d in (-.109,.109):
            course(x+d,y+side*.239,.388,.039,.012,.118,DARK,.003)
            course(x+side*.266,y+d,.388,.012,.039,.118,DARK,.003)
    course(x,y,.558,.571,.499,.035,FLINT)
    course(x,y,.589,.611,.541,.052,EDGE)
    course(x,y,.64,.511,.434,.008,BARK)
    rim(x,y,.634,.303,.267,.061,.057,CREAM)
    for i in (-1,0,1):
        for j in (-1,1):
            course(x+i*.254,y+j*.226,.683,.101,.081,.083,EDGE)
    for s in (-1,1):
        course(x+s*.264,y,.683,.081,.094,.083,EDGE)
    pennant(x-.165,y+.117,.642,.276,.108,.354,FLAG)
    # The entrance sits in the shadow of the lower gatehouse.
    course(-.106,-.237,.037,.379,.227,.236,SHADE)
    course(-.106,-.35,.049,.15,.021,.173,BARK)
    arch(-.106,-.366,.057,.134,.174,.035,EDGE)
    roof(-.106,-.239,.273,.436,.282,.149,OXIDE)
    beam((-.106,-.39,.422),(-.106,-.08,.422),.016,RIDGE)
    course(-.106,-.401,.016,.267,.081,.049,CREAM)
    course(-.106,-.468,-.012,.313,.071,.046,FLINT)
    for i in range(3):
        course(.208+.102*i,-.224,.022,.11,.082,.13-.017*i,CREAM,.01)
    for s in (-1,1):
        for i in range(3):
            leaf((s*(.414+i*.048),.053-i*.038,.071),(.106,.094,.092-i*.012),FERN if i!=1 else CANOPY[1])


def outpost():
    # A roofed timber lookout, open on all four sides, with a staggered fence.
    x,y=-.112,.106
    rock_slab('Cleared ground',0,0,-.052,.496,.424,.082,DIRT,155)
    for s in (-1,1):
        for t in (-1,1):
            beam((x+s*.158,y+t*.132,-.066),(x+s*.129,y+t*.102,.54),.033,BARK,7)
        beam((x+s*.149,y-.129,.018),(x-s*.13,y-.107,.288),.021,LARCH)
        beam((x+s*.155,y-.127,.026),(x+s*.13,y+.109,.29),.019,LARCH)
    for j in range(5):
        course(x,y+(j-2)*.069,.273,.425,.065,.038,CEDAR if j%2 else PINE,.003)
    rim(x,y,.314,.175,.147,.024,.079,PINE)
    course(x,y,.523,.413,.363,.034,WOOD)
    roof(x,y,.556,.464,.413,.13,REED)
    beam((x,y-.211,.688),(x,y+.21,.688),.021,WATTLE)
    # A single wide streamer keeps the small outline distinct from a Keep.
    pennant(x+.115,y+.035,.565,.348,.136,.356,FLAG)
    for s in (-1,1):
        beam((x+.309,s*.061-.031,.012),(x+.188,s*.061+.034,.319),.014,HONEY)
    for i in range(1,5):
        t=i/5
        beam((x+.309-t*.121,-.092+t*.065,.012+t*.307),
             (x+.309-t*.121,.03+t*.065,.012+t*.307),.013,REED)
    for i in range(12):
        a=.10 + i*.31
        px,py=.458*cos(a),.356*sin(a)
        h=.126+.034*sin(i*2.3)
        tube([(px,py,-.036),(px,py,h),(px,py,h+.046)],[.042,.038,.005],PINE if i%3 else LARCH,6)
    # Embers only at ground level so this cannot resemble an active pillage.
    for i in range(6):
        a=i*tau/6
        leaf((.235+.094*cos(a),-.221+.081*sin(a),.037),(.049,.046,.043),GRANITE[i%3])
    cylinder((.235,-.221,.048),.069,.021,OXIDE,9)
    leaf((.241,-.216,.065),(.043,.046,.022),FIRE)
    for i in range(3):
        beam((-.385,-.24+i*.052,.044),(-.114,-.277+i*.052,.044),.025,WOOD)

def physic_garden():
    # An octagonal bell of pale green glass is distinct from the four long
    # channels of a Paradise Garden and from an orchard's tall fruit trees.
    course(0,0,-.058,1.07,.902,.098,DIRT,.043)
    course(0,0,.024,1.043,.878,.025,HONEY,.013)
    for side in (-1,1):
        course(.508*side,0,.037,.038,.866,.101,CREAM)
        course(0,.416*side,.037,1.043,.042,.106,CREAM)
        for t in (-1,1):
            course(.495*side,.405*t,.033,.069,.07,.145,EDGE)
            leaf((.495*side,.405*t,.19),(.042,.042,.04),FERN)
    for i in range(4):
        s,t=(-1 if i%2 else 1),(-1 if i<2 else 1)
        x,y=.291*s,.205*t
        course(x,y,.046,.348,.302,.064,BARK,.017)
        course(x,y,.095,.348,.304,.031,FERN,.009)
        for j in range(3):
            for k in range(2):
                px,py=x+(j-1)*.098,y+(k-.5)*.126
                leaf((px,py,.153),(.071,.089,.078),CANOPY[(j+k)%2])
                color=(MAUVE,BLOOM,LILAC,MAUVE)[i]
                leaf((px+.013,py-.017,.197),(.033,.039,.068+.013*sin(j*3+k)),color)
                leaf((px-.022,py+.029,.189),(.025,.04,.053),color)
    cylinder((0,0,.114),.184,.131,CREAM,8)
    cylinder((0,0,.191),.194,.032,DARK,8)
    levels=[(.204,.164),(.347,.153),(.432,.104),(.493,.025)]
    tube([(0,0,h) for h,r in levels], [r for h,r in levels], MINT,8)
    for i in range(8):
        a=i*tau/8
        tube([((r+.003)*cos(a),(r+.003)*sin(a),h) for h,r in levels],[.011]*4,TEAL,5)
    cylinder((0,0,.341),.162,.016,GOLD,8)
    cylinder((0,0,.497),.043,.038,GOLD,8)
    leaf((0,0,.54),(.033,.033,.047),GOLD)


def qanat():
    # Three access shafts run toward a spring. The arched outlet and blue
    # forebay communicate fresh water, even when the land is bone dry.
    for i,(x,y,r) in enumerate([(-.36,.319,.142),(-.085,.208,.167),(.207,.096,.192)]):
        tube([(x,y,-.061),(x,y,.044),(x,y,.159+.029*i)],
             [r*1.33,r*1.36,r*.923],SAND,10)
        cylinder((x,y,.171+.029*i),r,.049,CHALK,10)
        cylinder((x,y,.199+.029*i),r*.699,.012,DARK,10)
        cylinder((x,y,.206+.029*i),r*.474,.005,CYAN,10)
        for k in range(3):
            a=.22+tau*k/3
            px,py=x+cos(a)*r*.81,y+sin(a)*r*.81
            cap=course(px,py,.198+.029*i,.041,.06,.016,HONEY,.003)
            cap.rotation_euler.z=a
    # Water emerges below the frontmost shaft.
    x,y=.206,-.12
    course(x,y,.015,.418,.196,.217,RUST,.014)
    course(x,y,.213,.461,.224,.049,HONEY)
    arch(x,y-.103,.031,.171,.167,.042,CHALK)
    course(x,y-.102,.026,.168,.017,.091,DARK)
    beam((x,y-.127,.108),(x,y-.113,.108),.079,DARK,12)
    course(.021,-.349,-.041,.834,.296,.089,CREAM,.026)
    course(.024,-.344,.044,.748,.207,.019,FRESH,.01)
    for s in (-1,1):
        course(-.361 if s<0 else .417,-.349,.038,.042,.265,.06,SAND)
    course(.019,-.469,.038,.773,.043,.055,HONEY)
    course(-.131,-.211,.023,.53,.049,.065,HONEY)
    course(.377,-.213,.032,.091,.049,.053,HONEY)
    for i in range(3):
        x0=.119-.18*i
        stroke([(x0,-.374),(x0+.038,-.368),(x0+.085,-.368)],.015,.065,RIPPLE)
    for x,y in [(-.451,-.28),(-.404,-.387),(.477,-.225),(-.30,-.124)]:
        blades(x,y,.008,LEAF,.124)


def polder():
    # Low reclaimed soil, three strips of grain and a crooked line of retaining
    # piles. A miniature drainage mill anchors the back corner of the seawall.
    outline=[(-.545,-.264),(-.361,-.483),(.358,-.466),(.555,-.204),
             (.504,.313),(.378,.433),(-.373,.435),(-.546,.218)]
    polygon_solid('Reclaimed soil',outline,-.071,.084,DIRT)
    polygon_solid('Grassy bank',outline,.080,.116,MOSS)
    for i,p in enumerate(outline):
        q=outline[(i+1)%len(outline)]
        for z,r,m in [(.042,.041,BARK),(.106,.03,REED)]:
            beam((*p,z),(*q,z),r,m,6)
        for j in [0,.5]:
            x,y=(p[0]*(1-j)+q[0]*j)*1.04,(p[1]*(1-j)+q[1]*j)*1.04
            cylinder((x,y,.052),.027,.209,WOOD,7)
    for i in range(3):
        x=-.302+i*.301
        y0=-.382 if i==1 else -.317
        y1=.32 if i>0 else .027
        course(x,(y0+y1)/2,.115,.254,y1-y0,.035,(CROP,REED,GRASS)[i],.012)
        for j in range(4):
            p=x+(j-1.5)*.055
            beam((p,y0+.028,.15),(p,y1-.02,.15),.025,(CROP,STRAW,CANOPY[1])[i],6)
    for s in (-1,1):
        course(s*.153,-.007,.119,.031,.692,.011,FRESH,.002)
    # The sails point down toward the camera, above the crop rows.
    x,y=-.283,.191
    tube([(x,y,.112),(x,y,.236),(x,y,.451)],[.158,.152,.111],LIME,9)
    tube([(x,y,.433),(x,y,.471),(x,y,.593)],[.155,.147,.024],OXIDE,9)
    cylinder((x,y,.461),.154,.024,ROOF,9)
    beam((x,y,.429),(x,y-.196,.429),.02,BARK)
    for i in range(4):
        a=i*pi/2+.687
        c,s=cos(a),sin(a)
        beam((x,y-.17,.429),(x+.266*c,y-.17,.429+.266*s),.012,WOOD)
        v=[(x+t*c-w*s,y-.169,.429+t*s+w*c) for t,w in [(.067,.0),(.263,.0),(.263,.062),(.067,.033)]]
        sail=mesh('Linen sail',v,[(0,1,2,3)],EDGE)
        mod=sail.modifiers.new('Double linen','SOLIDIFY');mod.thickness=.006
        bpy.context.view_layer.objects.active=sail
        bpy.ops.object.modifier_apply(modifier=mod.name)
    leaf((x,y-.198,.429),(.034,.025,.034),GOLD)
    for x,y in [(.484,-.214),(.424,.296),(-.455,-.258)]:
        blades(x,y,.098,LEAF,.114)

def revised_circle():
    stone_circle()
    # A paired lintel makes the ring architectural, unlike ordinary boulders.
    for i in (1, 2, 3):
        a,b=tau*i/9,tau*(i+1)/9
        start=Vector((.48*cos(a),.43*sin(a)))
        end=Vector((.48*cos(b),.43*sin(b)))
        mid=(start+end)*.5
        rock_slab('Capstone',mid.x,mid.y,[0,.365,.393,.337][i],.206,.097,.109,
                  GRANITE[(i+2)%4],63+i,a+pi/2+pi/9)
    for x,y in [(-.38,.34),(-.51,-.13),(.56,.03),(.023,.506)]:
        blades(x,y,-.018,MOSS,.104)


def revised_smelter():
    smelter()
    for x,y,k in [(-.18,.11,1),(.26,.20,.73)]:
        for height,r,col in [(.165,.239,OXIDE),(.465,.136,SAND),(.565,.117,RUST)]:
            cylinder((x,y,k*height),r*k,.033*k,col,10)
        cylinder((x,y,.626*k),.061*k,.006*k,OXIDE,10)
        cylinder((x,y,.631*k),.039*k,.005*k,EMBER,10)
        course(x,y-.247*k,.041*k,.131*k,.026*k,.082*k,EMBER)
        course(x,y-.264*k,.043*k,.081*k,.023*k,.06*k,FIRE)
        course(x,y-.308*k,-.019,.174*k,.119*k,.05*k,FLINT)
        for j in (-1,1):
            beam((x+j*.105*k,y-.22*k,.002),(x+j*.091*k,y-.204*k,.164*k),
                 .033*k,SAND)
        beam((x-.11*k,y-.204*k,.16*k),(x+.11*k,y-.204*k,.16*k),.029*k,HONEY)


def revised_monastery():
    cliff_monastery()
    # Tower windows, a bell in the opening and trees which follow the slope.
    course(-.29,.101,.66,.069,.013,.09,DARK,.003)
    leaf((-.29,.095,.698),(.025,.015,.034),GOLD)
    for x,y,h in [(.385,-.067,.38),(.46,.007,.272),(-.43,.069,.457)]:
        tube([(x,y,.025),(x,y,.30),(x,y,.264+.51*h),(x+.022,y,.264+h)],
             [.03,.059,.068,.009],CYPRESS,8)
    # Return from the last step in the first flight to the monastery door.
    course(.039,-.233,-.023,.104,.147,.240,GRANITE[3])
    for j in range(6):
        x,y=.037-j*.031,-.183+j*.009
        course(x,y,-.014,.102,.104,.265+j*.035,GRANITE[3],.003)
    course(-.118,-.052,.313,.105,.121,.113,GRANITE[3],.004)
    course(-.12,-.003,.411,.074,.027,.108,WOOD)
    beam((-.12,-.041,.778),(-.12,.318,.778),.012,RIDGE)


def revised_hillfort():
    hillfort()
    # A taller gate is still visible when an occupying unit hides the roundhouses.
    for s in (-1,1):
        course(.121*s,-.38,.26,.044,.067,.095,BARK)
    course(0,-.383,.345,.351,.164,.053,REED)
    roof(0,-.383,.393,.378,.188,.105,OXIDE)
    beam((0,-.486,.496),(0,-.277,.496),.013,WATTLE)
    for j in range(3):
        course(0,-.463-.059*j,-.005,.181,.058,.066-.014*j,PINE)
    for i in (1,4,5,8):
        a=tau*i/10
        leaf((.6*cos(a),.51*sin(a),.097),(.108,.073,.066),CANOPY[i%3])


def revised_baray():
    baray()
    # The gate at the far bank frames the descending stair and leaves almost
    # the entire reservoir open when viewed from above.
    for s in (-1,1):
        course(.26+.103*s,.351,.105,.043,.086,.185,HONEY)
        course(.26+.103*s,.351,.27,.064,.099,.039,CHALK)
    course(.26,.35,.298,.302,.164,.04,SAND)
    roof(.26,.352,.337,.334,.188,.114,TEAL)
    beam((.26,.25,.451),(.26,.455,.451),.012,GOLD)
    for j in range(4):
        x,y=-.48+.066*j,.257-.066*(j%2)
        cylinder((x,y,.059),.05-.004*j,.009,CYPRESS,7)
        if j%2:
            leaf((x,y,.076),(.023,.023,.023),LIME)
    for x,y in [(-.614,.302),(.524,-.387),(-.551,-.369)]:
        blades(x,y,.057,CANOPY[1],.131)


def revised_stepwell():
    stepwell()
    # Tiled canopy above the shaded gallery.
    tube([(0,.397,.584),(0,.397,.606),(0,.397,.719)],
         [.152,.156,.038],TEAL,8)
    cylinder((0,.397,.738),.034,.053,HONEY,8)
    leaf((0,.397,.777),(.019,.019,.038),GOLD)
    for s in (-1,1):
        course(.21*s,.406,.581,.086,.169,.032,CHALK)
    for y in (-.489,.502):
        for x in (-.523,.524):
            course(x,y,.284,.088,.078,.06,RUST)
            course(x,y,.336,.103,.089,.026,CHALK)


def revised_traps():
    fish_traps()
    # Reed floats and a hooped collection basket lift the strongly graphic V
    # above the water. The centre stays empty and the enclosed tip stays dark.
    for s in (-1,1):
        for i in range(4):
            t=(2*i+.38)/7
            x=s*(.616-.516*t)
            y=.378-.60*t
            leaf((x,y,.127),(.041,.041,.032),PEAR if i%2 else OXIDE)
    x,y=.324,-.218
    tube([(x,y,.147),(x,y,.221)],[.046,.063],WATTLE,8)
    cylinder((x,y,.221),.066,.021,REED,8)
    cylinder((x,y,.234),.046,.006,BARK,8)
    for s in (-1,1):
        beam((s*.607,.388,.119),(s*.633,.407,.246),.018,BARK)
        cylinder((s*.633,.407,.248),.023,.032,CREAM,7)


def revised_inuksuk():
    inuksuk()
    # Snow clings only to the exposed shelves, preserving the gaps between legs.
    for i,(x,y,z,rx,ry) in enumerate([(.054,.049,.914,.123,.101),
                                       (-.303,.018,.687,.163,.117),
                                       (.241,-.011,.691,.091,.114),
                                       (-.343,-.027,.446,.127,.084)]):
        rock_slab('Snow',x,y,z-.009,rx,ry,.038,EDGE,96+i)
    for j in range(3):
        rock_slab('Lichen',.37+j*.042,-.073,.072,.044,.043,.017,MOSS,j*4+7)


def revised_totem():
    totem()
    # Relief wings are broad and nearly flat, with cedar visible between
    # blocks of pigment, like the existing carved faces.
    for s in (-1,1):
        def wing(outline, front, back, color):
            return cross_section('Cedar feathers',[(s*u,v) for u,v in outline],front,back,color)
        wing([(.08,.739),(.212,.704),(.421,.741),(.549,.868),(.57,.994),
              (.427,.931),(.242,.926),(.105,.96)],-.048,.062,CEDAR)
        wing([(.133,.868),(.344,.899),(.524,.955),(.49,.883),(.334,.839),
              (.158,.814)],-.058,-.034,TEAL)
        for i in range(3):
            x=.171+i*.108
            z=.748+.012*i
            wing([(x,z),(x+.064,z),(x+.123,z+.07+.013*i),(x+.045,z+.05+.014*i)],
                 -.059,-.035,OXIDE if i!=1 else HONEY)
    leaf((0,.028,1.032),(.116,.116,.066),OXIDE)


def revised_nazca():
    # Preserve the previously approved outline exactly. Use darker gravel at
    # the edge and warm chalk to keep the shape legible over the new sand wash.
    nazca()
    bird=next(obj for obj in bpy.context.collection.objects if obj.name.startswith("Hummingbird cut"))
    bird.data.materials[0]=pigment('Cut volcanic gravel','573727')
    bird.data.materials[1]=pigment('Heat bleached chalk','fffcf1')


def revised_orchard():
    existing=set(bpy.context.scene.objects)
    orchard()
    # Smooth only the leaf clusters. Keep the warmer fruit and the ladder
    # faceted so they remain readable against the foliage.
    for obj in set(bpy.context.scene.objects)-existing:
        if obj.active_material in CANOPY:
            for face in obj.data.polygons:
                face.use_smooth=True
            for v in obj.data.vertices:
                v.co *= 1+.041*sin(4.1*v.co.x+2.2*v.co.y+.87*v.co.z)
        elif obj.active_material in (PEAR,RED_FRUIT):
            obj.scale*=1.23
    for i in range(5):
        x=.053*i-.108
        leaf((x,-.365+.038*sin(i),.023),(.023,.023,.023),FLAG_LIGHT if i%2 else PEAR)


def mill_pond():
    # Cut a bright mill race into a broad, darker pool.
    bank=[(-.37,-.45),(-.16,-.57),(.19,-.58),(.43,-.45),(.64,-.18),
          (.64,.13),(.44,.41),(.19,.54),(-.19,.46),(-.37,.17)]
    polygon_solid('Earth bank',bank,-.062,.044,DIRT)
    for scale,z,m in [(.973,.062,MOSS),(.887,.071,WELL),(.804,.078,FRESH)]:
        polygon_solid('Millpond',[(.12+(x-.12)*scale,y*scale) for x,y in bank],.035,z,m)
    for x,y,w in [(.304,.19,.114),(.405,.153,.063),(.415,-.034,.149),
                  (.245,-.31,.103),(.07,-.394,.082),(.305,-.22,.039)]:
        course(x,y,.078,w,.017,.004,RIPPLE,0)
    for x,y,h in [(.515,.256,.16),(.455,.318,.09),(.55,-.208,.11),(-.275,-.385,.106)]:
        blades(x,y,.045,LEAF,h)
    for i,(x,y) in enumerate([(.535,-.228),(.432,-.348),(.58,.098),(.345,.423),
                              (-.24,-.364),(-.327,-.284),(.303,-.469)]):
        rock_slab('Bank stone',x,y,.014,.095,.075,.087+.023*(i%3),SHADE if i%2 else FLINT,57+i)
    # Timber frame with a white gable and open loft.
    course(-.25,.168,-.057,.57,.503,.209,FLINT)
    course(-.25,.168,.145,.503,.445,.33,CREAM)
    for x in (-.491,-.263,-.007):
        course(x,-.058,.148,.035,.036,.335,WOOD,0)
    for y in (.158,.38):
        course(.001,y,.15,.037,.037,.324,WOOD,0)
    for z in (.15,.413):
        course(-.25,.168,z,.527,.47,.035,WOOD,0)
    course(-.374,-.071,.15,.123,.02,.217,DARK,0)
    course(-.365,-.084,.151,.09,.02,.19,LARCH,0)
    course(-.38,-.154,-.05,.203,.181,.18,SHADE)
    course(-.38,-.242,-.04,.221,.094,.12,FLINT)
    for y in (.065,.264):
        course(.006,y,.234,.021,.086,.116,DARK,0)
        course(.019,y,.218,.036,.115,.019,PINE,0)
    roof(-.25,.17,.427,.518,.477,.214,EDGE)
    course(-.25,-.075,.446,.103,.016,.104,DARK,0)
    roof(-.25,.17,.458,.635,.574,.239,ROOF)
    course(-.25,.17,.667,.065,.597,.048,RIDGE)
    for x in (-.55,.05):
        course(x,.17,.431,.04,.562,.035,RIDGE,0)
    course(-.103,.307,.512,.104,.116,.205,CREAM)
    course(-.103,.307,.706,.138,.15,.049,ROOF)
    course(-.103,.307,.756,.075,.092,.005,DARK,0)
    # Open spoked wheel, with two timber hoops bridged by the paddles.
    cx,cy,cz=.007,-.192,.309
    def radial(a,r,y):
        return (cx+r*cos(a),y,cz+r*sin(a))
    beam((cx,-.351,cz),(cx,.067,cz),.041,MANE,10)
    beam((cx,-.367,cz),(cx,-.273,cz),.063,PINE,10)
    beam((cx,-.378,cz),(cx,-.36,cz),.034,GOLD,8)
    for i in range(12):
        a=tau*i/12
        for y in (-.272,-.115):
            beam(radial(a,.219,y),radial(a+tau/12,.219,y),.023,WOOD,5)
        if i%2==0:
            beam(radial(a,0,-.27),radial(a,.219,-.27),.021,LARCH,5)
        block(radial(a,.245,cy),(.033,.195,.082),PINE if i%3 else LARCH,0).rotation_euler.y=-a
    for s in (-1,1):
        beam((cx,-.33,cz),(cx+s*.122,-.33,.051),.022,WOOD,5)
    for x,y,h in [(-.566,-.056,.368),(-.6,.085,.492),(.139,.443,.36)]:
        cylinder((x,y,.078),.026,.215,WOOD,6)
        tube([(x,y,.076),(x,y,h*.48),(x+.02,y,h)],[.056,.092,.009],CYPRESS,7)


def pack_horse(x,y):
    # A stocky, laden traveller at the rail.
    def at(u,h,v=0):
        return (x+u,y+v,h)
    for s in (-1,1):
        for v in (-1,1):
            foot=.107*s+.025*v
            tube([at(.099*s,.211,.04*v),at(.102*s,.118,.046*v),at(foot,.022,.048*v)],
                 [.048,.023,.014],BROWN,6)
            cylinder(at(foot,.008,.048*v),.022,.054,MANE,6)
    leaf(at(0,.223),(.199,.104,.109),BROWN)
    tube([at(.095,.228),at(.138,.316),at(.175,.398)],[.09,.066,.049],BROWN,8)
    tube([at(.047,.293),at(.098,.374),at(.171,.415)],[.037,.033,.023],MANE,6)
    tube([at(.146,.38),at(.196,.388),at(.272,.333)],[.039,.062,.036],BROWN,8)
    beam(at(.249,.352),at(.281,.327),.039,MANE)
    beam(at(.224,.36),at(.238,.353),.052,GOLD,8)
    for s in (-1,1):
        tube([at(.167,.415,.025*s),at(.161,.472,.046*s)],[.021,.004],BROWN,5)
        leaf(at(.194,.397,.054*s),(.009,)*3,MANE)
        block(at(-.021,.244,.089*s),(.125,.06,.107),HONEY,.014)
        block(at(-.021,.244,.091*s),(.025,.065,.114),WOOD,0)
    tube([at(-.136,.26),at(-.204,.201),at(-.23,.075)],[.027,.036,.013],MANE,6)
    block(at(-.021,.291),(.159,.211,.057),FLAG,.013)
    block(at(-.026,.327),(.115,.136,.048),WOOD,.01)


def waystation():
    # The stable and hitching rail flank the road, leaving the centre open.
    course(-.046,.31,-.044,.956,.347,.117,FLINT)
    course(-.046,.454,.061,.938,.053,.316,CREAM,0)
    for x in (-.483,-.189,.102,.394):
        course(x,.169,.069,.047,.054,.346,LARCH,0)
        course(x,.169,.052,.079,.079,.078,SHADE)
        for s in (-1,1):
            beam((x,.167,.278),(x+s*.084,.167,.393),.017,WOOD,4)
    for x in (-.34,-.044,.245):
        course(x,.42,.068,.205,.021,.247,WOOD,0)
        course(x,.411,.068,.165,.018,.22,DARK,0)
        course(x,.179,.12,.271,.035,.091,PINE,0)
        course(x,.175,.212,.279,.047,.026,WOOD,0)
    course(-.045,.294,.36,1.012,.418,.047,WOOD)
    mesh('Hipped roof',[(-.596,.049,.398),(.511,.049,.398),(.511,.548,.398),
                        (-.596,.548,.398),(-.381,.301,.601),(.295,.301,.601)],
         [(0,1,5,4),(1,2,5),(2,3,4,5),(3,0,4),(3,2,1,0)],TILE)
    beam((-.416,.301,.601),(.334,.301,.601),.024,GOLD)
    for x,t in [(-.596,-.381),(.511,.295)]:
        for y in (.049,.548):
            beam((x,y,.398),(t,.301,.601),.016,GLASS,5)
    for x in (-.526,.148):
        cylinder((x,.027,.148),.015,.39,MANE,6)
    for i in range(7):
        x=-.476+i*.096
        m=EDGE if i%2 else BLOOM
        block((x,.104,.36),(.096,.204,.017),m,0).rotation_euler.x=.415
        course(x,.013,.27,.096,.018,.056,m,0)
    # Roadside marker high enough to break the roof line at game zoom.
    course(.521,.088,-.037,.122,.122,.154,SHADE)
    pennant(.521,.088,.089,-.311,.151,.665,FLAG)
    course(.521,.088,.101,.037,.036,.419,WOOD,0)
    course(.521,.071,.422,.247,.033,.078,PINE)
    beam((.479,.05,.464),(.432,.05,.46),.017,GOLD)
    pack_horse(-.222,-.307)
    for x in (.081,.492):
        course(x,-.254,-.049,.037,.039,.31,WOOD,0)
    beam((.057,-.254,.229),(.52,-.254,.229),.022,PINE)
    tube([(.034,-.338,.34),(.059,-.32,.239),(.085,-.253,.228)],[.008]*3,MANE,5)
    course(.284,-.381,-.04,.331,.163,.146,FLINT)
    rim(.284,-.381,.094,.172,.091,.03,.045,CREAM)
    course(.284,-.381,.106,.28,.128,.021,FRESH,0)
    for x,y in [(.5,-.342),(-.483,-.17),(.43,-.498)]:
        blades(x,y,0,MOSS,.105)


MODELS = [
    ('town-keep', keep, 'hill'), ('outpost', outpost, 'hill'),
    ('physic-garden', physic_garden, 'grove'), ('qanat', qanat, 'dry'),
    ('stone-circle', revised_circle, 'hill'), ('smelter', revised_smelter, 'dry'),
    ('hillfort', revised_hillfort, 'hill'), ('baray', revised_baray, 'river'),
    ('polder', polder, 'water'), ('stepwell', revised_stepwell, 'dry'),
    ('cliff-monastery', revised_monastery, 'hill'), ('fish-traps', revised_traps, 'water'),
    ('totem-pole', revised_totem, 'forest'), ('wild-orchard', revised_orchard, 'grove'),
    ('inuksuk', revised_inuksuk, 'tundra'), ('nazca-lines', revised_nazca, 'desert'),
    ('mill-pond', mill_pond, 'river'), ('waystation', waystation, 'grove'),
]
