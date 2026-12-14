"""Countryside models for the painted renderer. See build_improvement_studies.py.

Run through build_settlement_assets.py -- --improvement-study --countryside-studies.
Coordinates are Z-up with -Y facing the play camera. One hex has unit radius.
"""
from pathlib import Path
from math import pi, cos, sin, tau
from random import Random

STUDY = Path(__file__).resolve().parents[2] / 'art/terrain-study/countryside-studies'
STUDY.mkdir(parents=True, exist_ok=True)

PLASTER = pigment('Warm plaster', 'f3dbab')
CLOTH = pigment('Ochre cloth', 'dc9041')
SELVEDGE = pigment('Red selvage', 'b44e36')
SKIN = pigment('Hide', 'b87343')
LINT = pigment('Cotton', 'fff2cf')
GRAPE = pigment('Damson grapes', '614675')
FRESH = pigment('Leaves in sunlight', 'afbb41')
VINE = pigment('Vine', '678a39')
FERN = pigment('Field leaves', '749b54')
FURROW = pigment('Furrow', 'a57444')
FISSURE = pigment('Rock fissures', '595c65')
GNEISS = pigment('Grey gneiss', '8a8590')
BLUE = pigment('Slate shadow', '666e82')
LIMESTONE = pigment('Limestone cut', 'debb89')
PALE = pigment('Sunlit limestone', 'f3d799')
RED = pigment('Red ore', 'a75230')
GLINT = pigment('Copper glint', 'da8642')
CAVE = pigment('Adit', '272331')
SNOW = pigment('Snow in sun', 'fff5d9')
ICE = pigment('Snow in shade', 'becddd')


def bar(a, b, r, material, n=6):
    return tube([a, b], [r, r], material, n)


def bush(x, y, z, rx, ry, rz, mat):
    obj = leaf((x, y, z), (rx, ry, rz), mat)
    for face in obj.data.polygons:
        face.use_smooth = True
    return obj


def farmhouse(x, y):
    block((x, y, .103), (.257, .23, .275), PLASTER, .008)
    roof(x, y, .24, .33, .29, .118, ROOF)
    bar((x, y-.144, .357), (x, y+.144, .357), .013, RIDGE)
    block((x, y-.118, .092), (.088, .016, .173), WOOD, 0)
    block((x, y-.123, .179), (.123, .026, .022), WATTLE, 0)
    block((x-.12, y-.014, .133), (.022, .067, .075), DARK, 0)
    block((x+.081, y+.059, .33), (.054, .053, .14), CREAM, .005)


def plantation(cotton=False):
    rng = Random(798 if cotton else 135)
    farmhouse(.355, .238)
    for j in range(3):
        y = -.383 + j*.32
        left = -.48 if j == 0 else -.552
        right = .435 if j < 2 else .095
        count = 5 if j < 2 else 4

        def line(x):
            return y + .06*sin(5*x+.74*j) + .014*x

        sides = [(left+(right-left)*i/6, line(left+(right-left)*i/6)) for i in range(7)]
        outline = [(x, v-.087) for x,v in sides] + [(x, v+.087) for x,v in reversed(sides)]
        polygon_solid('Bed of earth', outline, -.065, .032, FURROW)
        if not cotton:
            for edge in (left, (left+right)/2, right):
                bar((edge, line(edge), .01), (edge, line(edge), .293), .017, REED)
            for a,b in zip(sides,sides[1:]):
                bar((*a,.161), (*b,.161), .012, WOOD)
        for i in range(count):
            x = left + (i+.5)*(right-left)/count
            z = line(x) + rng.uniform(-.017,.017)
            if cotton:
                top = rng.uniform(.108, .146)
                bush(x, z, top-.031, .134, .108, .089, FERN if i%2 else VINE)
                for k in range(3):
                    a = 2.09*k + i
                    bush(x+.055*cos(a),z+.045*sin(a),top+.039+.022*(k%2),.042,.043,.043,LINT)
            else:
                top = rng.uniform(.18,.215)
                bar((x,z,.015),(x+.024,z,top),.016,BARK)
                bush(x,z,top,.156,.093,.082,VINE if i%2 else CANOPY[1])
                bush(x-.045,z+.019,top+.049,.083,.078,.051,CANOPY[2] if i%3 else FRESH)
                leaf((x+.03,z-.073,top-.043),(.042,.041,.061),GRAPE)
    for i in (0,1):
        x,y = (.53,.071) if i else (.17,.157)
        cylinder((x,y,.056),.049,.131,REED,8)
        cylinder((x,y,.117),.044,.02,LINT if cotton else GRAPE,8)


def mine():
    rock_slab('Bedrock',0,.016,-.10,.637,.545,.17,GRANITE[2],19)
    for i,(x,y,a,b,h) in enumerate([
        (-.27,.064,.275,.322,.382),(.073,.256,.388,.29,.537),
        (.31,.103,.206,.308,.371),(-.39,-.14,.19,.188,.233),(.22,-.105,.134,.157,.247),
        (-.14,.18,.227,.211,.479)]):
        rock_slab('Slate',x,y,-.033,a,b,h,[BLUE,GNEISS,GRANITE[0]][i%3],i+88,.47*i)
    rock_slab('Split top',-.097,.214,.432,.199,.159,.119,GRANITE[2],192,.43)
    bush(.266,.146,.452,.082,.098,.056,MOSS)
    block((-.027,-.216,.21),(.31,.154,.319),CAVE,.015)
    for x in (-.198,.144):
        block((x,-.298,.211),(.056,.093,.37),CEDAR,.007)
        block((x,-.301,.089),(.091,.117,.089),GRANITE[1],.008)
    for sign in (-1,1):
        bar((-.027+sign*.159,-.347,.233),(-.027+sign*.076,-.349,.354),.022,REED)
    block((-.027,-.294,.39),(.493,.134,.061),REED,.007)
    for j in range(4):
        block((-.027,-.33+j*.074,.431+j*.01),(.483,.086,.026),WOOD if j%2 else BARK,.004)
    for i in range(4):
        block((-.027,-.318-i*.075,.073),(.207,.057,.027),WATTLE,.004)
    for x,y in ((.34,-.288),(-.348,.336)):
        for i in range(8):
            a=i*2.4
            r=.122 if i<5 else .055
            leaf((x+r*cos(a),y+r*sin(a),.082+.095*(i>=5)),(.088,.082,.084),GLINT if i%3==1 else RED)
    for x,y in ((-.443,-.319),(.511,.085),(-.54,.143)):
        bush(x,y,.043,.096,.08,.072,CANOPY[1])


def quarry():
    slab = [(-.56,-.298),(-.444,-.453),(.394,-.446),(.558,-.242),
            (.525,.395),(.32,.496),(-.37,.478),(-.59,.272)]
    polygon_solid('Pale quarry floor',slab,-.076,.06,LIMESTONE)
    # Terraced faces on two sides leave an open working floor.
    for i in range(3):
        x,y=-.157-i*.116,.034+i*.131
        s=.062+.094*i
        # One continuous L avoids coplanar faces at the inside corner.
        outline=[(-.548+i*.018,-.233+i*.102),(x,-.27+i*.128),(x,y),
                 (.497-.05*i,y),(.457-.048*i,.365),(.277,.469-.012*i),
                 (-.354,.468-.012*i),(-.55+.018*i,.266)]
        polygon_solid('Stepped cut',outline,s-.008,s+.094,PALE if i!=1 else LIMESTONE)
    for i in range(3):
        block((-.42+.204*i,-.348,.108),(.183,.129,.128),CREAM,.008)
    block((-.32,-.347,.224),(.187,.128,.11),EDGE,.008)
    cylinder((.315,-.227,.111),.107,.12,GRANITE[0],8)
    bar((.315,-.227,.149),(.315,-.227,.61),.04,WOOD,8)
    bar((.416,-.227,.463),(-.081,-.227,.557),.034,CEDAR)
    bar((.315,-.227,.192),(.035,-.227,.532),.026,WOOD)
    bar((-.048,-.227,.56),(-.048,-.227,.277),.009,DARK,5)
    bar((-.046,-.227,.54),(.315,-.227,.615),.008,DARK,5)
    block((-.048,-.227,.228),(.156,.107,.102),EDGE,.008)
    block((-.048,-.227,.227),(.018,.119,.115),BARK,0)
    for i in range(6):
        leaf((.427+.076*cos(2.4*i),-.025+.059*sin(i*2.4),.086),(.048,.044,.043),GRANITE[3])


def camp():
    # Ridgeline, dropped eaves and one rolled-back door.
    x,y=-.17,.13
    for i in (-1,1):
        bar((x,y+i*.26,-.034),(x,y+i*.26,.443),.019,WOOD)
    bar((x,y-.29,.419),(x,y+.286,.419),.023,BARK)
    for sign in (-1,1):
        for i in range(6):
            def line(k):
                at=y-.243+.081*k
                return [(x,at,.419-.018*sin(pi*k/6)),(x+sign*.139,at,.218-.028*sin(pi*k/6)),
                        (x+sign*.306,at,.036+.015*cos(k*1.6))]
            obj=mesh('Stretched cloth',line(i)+line(i+1),[(0,1,4,3),(1,2,5,4)],
                     SELVEDGE if i in (0,5) else CLOTH)
            thick=obj.modifiers.new('Cloth thickness','SOLIDIFY')
            thick.thickness=.009
            bpy.context.view_layer.objects.active=obj
            bpy.ops.object.modifier_apply(modifier=thick.name)
        for edge in (-1,1):
            bar((x+sign*.195,y+edge*.24,.169),(x+sign*.384,y+edge*.245,.002),.009,REED)
            cylinder((x+sign*.378,y+edge*.245,.022),.016,.085,WOOD,6)
    cross_section('Shade inside',[(-.444,.003),(-.17,.398),(.112,.003)],-.096,-.075,BARK)
    cross_section('Rolled flap',[(-.457,.012),(-.174,.403),(-.264,.038)],-.122,-.106,LIME)
    cross_section('Folded flap',[(-.072,.045),(-.165,.401),(.11,.011)],-.123,-.107,LIME)
    for i in (-1,1):
        for j in (-1,1):
            bar((.303+i*.137+j*.022,.107+j*.08,-.018),(.305+i*.137,.107,.327),.014,WOOD)
    bar((.106,.107,.29),(.511,.107,.29),.019,CEDAR)
    for i in range(3):
        xx=.155+i*.098
        block((xx,.085,.21),(.073,.026,.135+.033*(i%2)),SKIN if i!=1 else LIME,.008)
    for i in range(8):
        a=tau*i/8
        leaf((.117+.107*cos(a),-.326+.087*sin(a),.033),(.048,.042,.04),GRANITE[i%3])
    cylinder((.117,-.326,.021),.088,.048,FISSURE,9)
    for i in (-1,1):
        bar((-.019,-.326+.045*i,.062),(.24,-.326-.045*i,.066),.018,CEDAR)
    for i in range(3):
        bar((-.442,-.289+.056*i,.033),(-.251,-.289+.056*i,.033),.034,WOOD)


def mountain():
    # An offset summit, a saddle and two stepped shoulders. The snow line
    # wraps around the peak so the mass remains legible from above.
    rng = Random(62)

    def ridge(x,y,rx,ry,h,lean,snow):
        phases = [tau*(j+rng.uniform(-.16,.16))/9 for j in range(9)]
        offsets = [rng.uniform(.83,1.12) for _ in phases]
        rings = [(-.08,.86),(.19,1),(.39,.90),(.56,.62),(.76,.50),(.93,.262),(1,.11)]
        verts,faces,slots=[],[],[]
        for i,(z,span) in enumerate(rings):
            for j,a in enumerate(phases):
                lift=(rng.uniform(-.092,.045) if i==4 else rng.uniform(-.036,.027))
                r=span*offsets[j]*rng.uniform(.94,1.05)
                verts.append((x+lean*z**2+rx*r*cos(a),y+.044*z+ry*r*sin(a),h*(z+lift)))
                if i:
                    p=(i-1)*9+j
                    q=(i-1)*9+(j+1)%9
                    faces.append((p,q,q+9,p+9))
                    if snow and i>=5:
                        slots.append(5 if i==6 or j%4 else 4)
                    elif i==1:
                        slots.append(6 if j%3 else 0)
                    else:
                        slots.append([1,2,1,0,0,1,2,1,2][j] if i>2 else 0 if j%3 else 1)
        faces.extend([tuple(range(8,-1,-1)),tuple(range(54,63))])
        slots.extend([0,5 if snow else 3])
        obj=mesh('High ridge',verts,faces,BLUE)
        for pigment_ in [GNEISS,GRANITE[2],GRANITE[1],ICE,SNOW,MOSS]:
            obj.data.materials.append(pigment_)
        for face,slot in zip(obj.data.polygons,slots):
            face.material_index=slot
        chamfer=obj.modifiers.new('Worn edges','BEVEL')
        chamfer.width=.018
        chamfer.segments=1
        chamfer.angle_limit=.6
        bpy.context.view_layer.objects.active=obj
        bpy.ops.object.modifier_apply(modifier=chamfer.name)

    ridge(-.096,.128,.495,.437,1.206,.126,True)
    ridge(.328,.037,.381,.372,.717,.062,False)
    ridge(-.392,-.06,.31,.339,.616,.119,False)
    ridge(.056,-.262,.344,.263,.435,-.101,False)
    for j in range(13):
        a=j*tau/13
        r=rng.uniform(.476,.60)
        x,y=r*cos(a),r*sin(a)
        rock_slab('Foothill',x,y,-.092,.172,.134,rng.uniform(.146,.252),MOSS if j%3 else GRANITE[2],j)
        bush(x-.057,y-.073,.107,.098,.103,.082,CANOPY[j%3])


MODELS = [
    ('vineyard', plantation, 'grove'), ('cotton', lambda: plantation(True), 'grove'),
    ('camp', camp, 'forest'), ('mine', mine, 'hill'), ('quarry', quarry, 'dry'),
    ('mountain', mountain, 'hill'),
]
