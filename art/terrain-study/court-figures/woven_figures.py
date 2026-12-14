"""Shared Age I clothing. Each figure keeps its pose from the bronze study."""
import json
from functools import partial
from math import cos, sin, pi
import carving
from carving import (pose, shift, rot, about, paint, pigments,
                     lathe, sections, fabric, pin)
import bronze_figures as bronze
import tailored_figures as court
from draped_figures import scale

for name, rgb in {
    'braid':'46312A', 'shade':'2E2526',
    'buckskin':'AC6E3D', 'hide shade':'83502F', 'flax cloth':'D5B786',
    'oiled bronze':'815D43', 'burnished':'B88B51', 'tarnish':'624431',
    'linen shade':'D6BE94', 'bark cloth':'795542',
}.items():
    paint(name,rgb)

def neck(skin):
    lathe('Neck',[(1.404,.087,.088),(1.541,.076,.076,0,-.018),
          (1.635,.069,.074,0,-.024)],skin,9)

def blank_face(skin):
    lathe('Unmarked face',[(1.533,.044,.048,0,-.065),
          (1.569,.079,.075,0,-.047),(1.666,.105,.102,0,-.036),
          (1.749,.105,.097,0,-.028),(1.792,.079,.086,0,-.017)],skin,10,phase=.5)
    # Short locks break up the edge of the cap at the temples and nape.
    rows=[]
    for j,(w,d,z) in enumerate([(.123,.12,1.74),(.131,.122,1.633),(.127,.119,1.561)]):
        row=[]
        for i in range(14):
            a=1.013+i*(2*pi-2.026)/13
            r=.016*(i%2)*j/2
            row.append(((w-r)*sin(a),-.027-(d-r)*cos(a),
                        z+.037*cos(a)*j/2+.016*sin(3.72*i)*j/2))
        rows.append(row)
    fabric('Hair under cap',rows,lambda j,i:(-.039*sin(1+i*.327),.039*cos(1+i*.327),0),
           'braid',lambda j,i:'shade' if i%3==2 else 'braid')

def cap(skin,pointed,turn):
    with pose(shift(0,-.023,0) @ rot('Z',turn)):
        blank_face(skin)
        # Rolled edge, open face and a low round crown on the lighter piece.
        levels=[(1.684,.131,.144),(1.695,.145,.158),(1.718,.144,.156),
                (1.724,.139,.151),(1.757,.133,.14)]
        levels+=([(1.814,.095,.101),(1.875,.029,.035),(1.895,.012,.016)]
                 if pointed else [(1.815,.11,.117),(1.859,.056,.061),(1.865,.025,.029)])
        rings=[]
        for z,w,d in levels:
            ring=[]
            for i in range(12):
                a=(i+.5)*pi/6
                fall=max(0,(1.799-z)/.115)
                ring.append((w*sin(a),-.017-d*cos(a)+.033*(z-1.73),
                             z-fall*.044*(1-cos(a))))
            rings.append(ring)
        sections('Open bronze cap',rings,'oiled bronze',
                 ['tarnish','burnished','tarnish']+['oiled bronze']*4)

def hood(skin,light,turn):
    start=len(carving.parts)
    court.hood(light,turn)
    for obj in carving.parts[start:]:
        if obj.name.startswith('Plain carved face') and not light:
            obj.data.transform(shift(.002,-.018,.003))
        for i,mat in enumerate(obj.data.materials):
            colour={'milk':'field','linen':'fold','petrol':'device',
                    'spruce':'device','skin':skin}.get(mat.name)
            if colour:obj.data.materials[i]=pigments[colour]

def mantle(mat,depth,tilt,side,*,fall=None,lining='fold',brooch=False):
    # The fold rises at the fastening. The lower edge trails down the other arm.
    if fall:
        with pose(scale(.949,.946,1)):
            court.mantle(-tilt*.48,fall,mat,lining)
    rings=[]
    for j,(t,w,d) in enumerate([(0,.087,.091),(.174,.144,.146),(.366,.211,.177),
                               (.75,.303,.217),(1,.343,.236),(1,.306,.199)]):
        row=[]
        for i,f in enumerate(court.RIBS):
            a=i*pi/8+.35*(1-t)-.109
            u,v=sin(a),cos(a)
            drop=depth*max(0,v)**3+.076*max(0,-v)**2
            fold=.021*sin(2*a+.5*j)+.009*cos(4*a-.7)
            z=1.567+(side-1.567)*t+(tilt*u-drop+fold)*t+.029*abs(u)*sin(pi*t)
            if j==1:z+=.026*cos(a+.33)
            if j==2:z+=.019*sin(2*a+.7)
            row.append(((w+.016*f*t)*u,-(d+.013*f*t)*v-.017,z))
        rings.append(row)
    sections('Folded shawl',rings,mat,[mat,mat,mat,mat,lining],(mat,lining))
    if brooch:
        pin('Mantle pin',(.112,-.156,1.401),(.122,-.216,1.412),.032,'brass',8,.029)

def smock(hem,width,mat='field',trim='fold',slope=-.028,slant=.012):
    court.tunic(mat,hem,width,trim,slope,slant)
    court.belt(-3 if slope<0 else 3)

def shoulders(mat,deep=False,driving=0,raised=False,extended=False):
    # Set the sleeve opening on the line of the upper arm. Keep the open
    # side of the driver's tunic clear of the hand reaching for the reins.
    for s in (-1,1):
        x=.251 if deep else .236
        y=-.018
        if driving==s:y=-.064
        elif driving:
            x=.281 if driving<0 else .249
            y=-.046
        if driving==0 and s>0:y=0
        z=1.231 if deep else 1.271
        if raised and s>0:x,y,z=.271,-.028,1.255
        if extended and s>0:x,y,z=.304,-.044,1.26
        rings=[]
        for f,w,d in [(0,.037,.054),(.25,.079,.103),(.52,.094,.109),
                      (.913,.097,.124),(1,.102,.128),(1,.087,.116),(.59,.06,.077)]:
            row=[]
            for i in range(10):
                a=i*pi/5+.051*s
                u,v=sin(a),cos(a)
                ripple=.006*cos(4*a+.37)*f
                if extended and s>0:ripple+=.017*f
                hem=f*(.02*v-.04*s*u+.011*sin(3*a+.63))
                row.append((s*(.142+(x-.142)*f+.01*sin(pi*f))+(w+ripple)*u,
                            f*y-(d+ripple)*v,1.487+(z-1.487)*f+hem))
            rings.append(row)
        border='fold' if mat=='field' else mat
        sections('Linen sleeve',rings,mat,[mat,mat,mat,border,border,mat])

def leather_sling():
    court.strap([(-.141,.124,1.37),(-.164,.006,1.49),(-.151,-.14,1.412),
                 (-.074,-.182,1.288),(.049,-.197,1.15),(.159,-.146,1.056),
                 (.183,-.114,.971)],.023,'russet',1)

def warrior_dress(skin):
    neck(skin)
    smock(.605,.283,trim='device')
    shoulders('field')
    leather_sling()
    court.wallet(.172,-.134,.964,17,.919)
    mantle('device',.115,-.078,1.41,fall=.579,lining='shade',brooch=True)
    cap(skin,False,5)

def archer_dress(skin):
    neck(skin)
    smock(.441,.276,trim='fold',slope=.039,slant=-.018)
    shoulders('field',True)
    leather_sling()
    mantle('device',.17,.019,1.396,lining='shade')
    hood(skin,False,9)

def spearman_dress(skin):
    neck(skin)
    smock(.559,.28,'device','field',.019,-.008)
    shoulders('device')
    # A wide undyed cloak over one arm. Keep the larger shield readable below.
    mantle('field',.119,.06,1.407,fall=.573)
    court.wallet(-.168,-.127,.948,-22,.834)
    cap(skin,True,-9)

warrior=partial(bronze.warrior,warrior_dress)
archer=partial(bronze.archer,archer_dress)
spearman=partial(bronze.spearman,spearman_dress)

def worker_dress(skin):
    work_clothes(skin)
    # A straw sunshade with a cloth tie and an uneven brim.
    with pose(shift(-.008,-.013,1.543) @ scale(.696,.712,.714) @ shift(0,0,-1.415)):
        court.field_hat(skin)
    for obj in carving.parts:
        if obj.name.startswith('Hat ribbon'):obj.data.materials[0]=pigments['device']

def work_clothes(skin,raised=False):
    neck(skin)
    court.tunic('field',.648,.268,'fold',-.039,.014)
    shoulders('field',raised=raised)
    # A short leather work apron below a plain tied belt.
    rows=[]
    for z,w,d,cut in [(1.079,.133,.164,.034),(1.015,.17,.166,.044),
                      (.921,.19,.202,.058),(.728,.218,.243,.065),(.692,.224,.25,.069)]:
        row=[]
        for k in range(-3,4):
            u=k/3
            row.append((w*u+.018,-d+cut*u*u+.008*sin(6*u),z-.041*u+.01*cos(4*u)))
        rows.append(row)
    fabric('Half apron',rows,(0,.019,0),'buckskin',['hide shade','buckskin','buckskin','hide shade'])
    court.belt(2,True)
    court.wrap('device','shade',1.377,1.503,.16,skew=.292)

def settler_dress(skin):
    travel_coat(skin)
    hood(skin,True,-16)

def travel_coat(skin,*,lined=False):
    neck(skin)
    court.gown('Long linen tunic',[(.264,.285,.212,.023,1),(.284,.293,.23,.022,1),
         (.315,.292,.225,.022,.95),(.75,.251,.196,.013,.44),(.915,.22,.174,.012,.21),
         (1.038,.183,.145,.002,0),(1.104,.207,.158,.017,.19),
         (1.343,.226,.171,.011,.21),(1.434,.22,.131,.008,.13),
         (1.475,.156,.095,.004,0),(1.515,.074,.073,0,0)],
         'flax cloth',hem='linen shade',tilt=-.027,lean=.009,back=.014)
    court.belt()
    shoulders('field',True)
    # A loose, open outer cloth. The front corners part towards the ankles.
    panels=[]
    lining=[]
    for t,w,d,z in [(0,.139,.104,1.49),(.14,.253,.165,1.392),
             (.38,.259,.206,1.16),(.59,.302,.252,.91),
             (.944,.351,.299,.509),(1,.358,.303,.458)]:
        row=[]
        for i in range(19):
            k=i/18
            gap=.054+.398*t*t
            a=gap+(2*pi-2*gap)*k
            lining.append((-.018*sin(a),.018*cos(a),.003))
            f=.026*t*cos(i*2.07)
            row.append(((w+f)*sin(a)-.017*t,-(d+f)*cos(a)-.012,
                        z+t*(.051*sin(a-.63)-.029*cos(a*2)+.017*sin(a*4+.37))))
        panels.append(row)
    def inset(j,i):
        if lined:return lining[j*19+i]
        return (-.018*sin(i*pi/9),.018*cos(i*pi/9),.003)
    fabric('Travelling wrap',panels,inset,
           'device',['device']*4+['field'],inside='bark cloth')
    with pose(about((0,0,1.5),scale(1.115,1.06,1.094))):
        court.scarf()
    for i,mat in enumerate(carving.parts[-1].data.materials):
        carving.parts[-1].data.materials[i]=pigments['field' if mat.name!='wheat' else 'fold']

def driver_dress(skin,bow):
    neck(skin)
    smock(.584,.261,'field' if bow else 'device','fold' if bow else 'field')
    shoulders('field' if bow else 'device',driving=-1 if bow else 1)
    if bow:
        leather_sling()
        mantle('device',.114,.024,1.434,lining='shade')
        hood(skin,False,-11)
    else:
        mantle('field',.121,-.027,1.441,fall=.835)
        cap(skin,False,-8)

worker=partial(bronze.worker,worker_dress)
settler=partial(bronze.settler,settler_dress)
driver=partial(bronze.driver,dress=driver_dress)
chariot=partial(bronze.chariot,driver)
chariotArcher=partial(bronze.chariotArcher,driver)

def alternate_inks():
    """Repaint only the player channels for the second studio photograph."""
    inks=json.loads((bronze.DATA/'leaders.json').read_text())['leaders']['pachacuti']['colors']
    field=paint('maroon',inks['primary'][1:])
    device=paint('sun gold',inks['secondary'][1:])
    shade=paint('maroon shadow',inks['primary'][1:])
    colour=list(field.diffuse_color)
    for i in range(3):
        colour[i]*=pigments['fold'].diffuse_color[i]/pigments['field'].diffuse_color[i]
    shade.diffuse_color=colour
    shade.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=colour
    for parts in carving.pieces.values():
        for obj in parts:
            for i,mat in enumerate(obj.data.materials):
                replacement={'field':field,'fold':shade,'device':device}.get(mat.name)
                if replacement:obj.data.materials[i]=replacement
