"""Old Kingdom-inspired costume study. The two paints come from the live roster."""
from math import sin, cos, pi
from pathlib import Path
import json
from carving import (V, paint, roles, pigments, pieces, begin, pose, shift, rot,
                     about, sections, sweep, fabric, lathe, plinth)
import tailored_figures as court
import procession as wheels
from draped_figures import scale

DATA=Path(__file__).resolve().parents[3]/'data'
inks=json.loads((DATA/'leaders.json').read_text())['leaders']['cleopatra']['colors']
for name,code in {
    'field':inks['primary'][1:], 'device':inks['secondary'][1:],
    'fold':'C2AB7D', 'fibre':'FFF2C8', 'beads':'549397',
    'ebony':'29232A', 'locks':'393035', 'ends':'473336',
    'ochre':'B86B43','clay flesh':'C87D52','honey':'D29160',
    'sole':'7A4731', 'copper':'B67A42', 'rush':'B58750',
}.items():
    paint(name,code)
roles.update({'field':1,'fold':2,'device':3})

def finish(key):
    # Repaint shared accessories in this collection without touching the
    # source materials, so the other studies can be rendered alongside.
    substitutions={'vermilion':'field','lake':'device','lining':'fold',
        'red ochre':'field','shadow red':'device','turnback':'device','tip':'device',
        'jade':'device','fir':'device','iron':'copper','edge':'rim','slate':'bronze'}
    for obj in pieces[key]:
        for i,original in enumerate(obj.data.materials):
            target=substitutions.get(original.name)
            if target:obj.data.materials[i]=pigments[target]

def foot(s,x,y,angle,skin):
    # Bare ankle and low, slightly upturned toes on a reed sole.
    with pose(shift(x,y) @ rot('Z',angle)):
        outline=[(-.043,.051),(-.053,-.014),(-.069,-.122),(-.051,-.169),
                 (.024,-.176),(.064,-.147),(.059,-.027),(.041,.049)]
        rings=[]
        for z,w,d in [(.148,.99,.994),(.162,1,1),(.193,.925,.956),
                      (.227,.81,.594),(.247,.77,.328)]:
            rings.append([(u*w,v*d,z+min(0,v)*(.159 if z>.18 else 0)) for u,v in outline])
        sections('Sandal',rings,skin,['sole',skin,skin,skin])
        lathe('Calf and thigh',[(.189,.042,.051),(.262,.045,.05),
            (.402,.063,.073,0,.018),(.522,.057,.061,-s*.004,-.009),
            (.568,.064,.067,-s*.005,-.021),(.627,.067,.071,-s*.015,-.005),
            (.744,.071,.069,-s*.049,-y*.53),(.873,.061,.064,-s*.082,-y*.84)],skin,9,phase=.5)
        for side in (-1,1):
            sweep('Sandal tie',[((x*side,v,z),.009) for x,v,z in [
                (0,-.129,.181),(.013,-.109,.207),(.038,-.077,.218),
                (.06,-.064,.193),(.055,-.055,.159)]],'russet',5)

def body(skin,slender=False):
    # One long plane from the neck into each shoulder. The waist narrows above the wrap.
    rows=[]
    for z,w,d,x,y in [(.876,.179,.128,0,0),(1.025,.164,.125,.002,-.003),
                      (1.102,.166,.131,0,-.004),(1.239,.201,.149,0,-.012),
                      (1.343,.229,.152,0,-.013),(1.427,.227,.123,0,-.006),
                      (1.469,.176,.106,0,0),(1.51,.086,.078,0,-.016),
                      (1.566,.069,.072,0,-.027),(1.628,.062,.065,0,-.021)]:
        row=[]
        for i in range(12):
            a=(i+.5)*pi/6
            row.append((x+w*sin(a)*(.917 if slender else 1),y-d*cos(a),
                        z-(.012*abs(sin(a)) if z>1.39 else 0)))
        rows.append(row)
    sections('Carved torso',rows,skin)

def limb(s,e,h,skin,band=None,*,bent=False):
    a=V((s*.163,.002,1.421))
    e=V(e); h=V(h)
    if bent:
        # Keep every ring aligned to the plane of the elbow, even when
        # the forearm points directly forward. Leave room inside the bend.
        axis=(e-a).cross(h-e).normalized()
        elbow=[(a.lerp(e,.58),.07,.073),(a.lerp(e,.726),.061,.062),
               (e,.056,.063),(e.lerp(h,.36),.054,.057)]
    else:
        axis=(0,1,0)
        elbow=[(a.lerp(e,.66),.068,.071),(a.lerp(e,.9),.054,.057),
               (e,.055,.059),(e.lerp(h,.19),.061,.064)]
    # Taper the hidden part of a bent arm inside its short sleeve.
    upper=[(.056,.063),(.065,.068)] if bent else [(.081,.091),(.082,.086)]
    sweep('Shoulder to wrist',[(a,.042,.052),(a.lerp(e,.166),*upper[0]),
        (a.lerp(e,.311),*upper[1]),*elbow,
        (e.lerp(h,.76),.044,.048),(h,.035,.037)],skin,9,ref=axis)
    if band:
        sweep('Woven cuff',[(e.lerp(h,f),r) for f,r in
              [(.433,.059),(.476,.062),(.61,.056),(.664,.052)]],
              band,9,['copper',band,'copper'])
    return h

def head(skin,style,turn=0):
    # Keep the little unmarked face of the court figures.
    with pose(shift(0,-.024,0) @ rot('Z',turn)):
        lathe('Plain face',[(1.541,.049,.047,0,-.062),(1.57,.076,.068,0,-.046),
              (1.646,.102,.093,0,-.038),(1.728,.104,.097,0,-.028),
              (1.787,.081,.086,0,-.017)],skin,10,phase=.5)
        cloth=style in ('tied','linen')
        long=style in ('tripartite','linen')
        top='field' if cloth else 'ebony'
        fringe='fold' if cloth else 'locks'
        w=.142 if long else .133
        # The sloping hairline leaves the chin and face entirely open.
        rows=[]
        for j,(z,r) in enumerate([(1.706,1),(1.75,1.008),(1.807,.817),
                                   (1.842,.474),(1.852,.168)]):
            rows.append([(w*r*sin(a),-.014-w*r*1.062*cos(a),
                         z-(.048 if j==0 else .021 if j==1 else 0)*(1-cos(a)))
                         for a in [(i+.5)*pi/7 for i in range(14)]])
        sections('Linen crown' if cloth else 'Cropped hair',rows,top)
        locks=[]
        for j,(z,r) in enumerate([(1.737,.942),(1.66,1),(1.592,1.022 if long else .964),
                                    (1.406 if long else 1.531,1.216 if long else .983)]):
            row=[]
            for i in range(15):
                a=.776+i*(2*pi-1.552)/14
                f=r+(.036 if i%2 else -.012)*j/3
                drop=.056 if long and j==3 and i in (0,1,13,14) else 0
                row.append((w*f*sin(a),-.012-w*f*cos(a)+j*.013,
                            z-drop+.029*cos(a)*j/3+.01*sin(i*2.137)*j/3))
            locks.append(row)
        def lining(j,i):
            a=.776+i*(2*pi-1.552)/14
            return (-.045*sin(a),.045*cos(a),0)
        fabric('Side folds',locks,lining,top,lambda j,i:fringe if i%3==0 else top)
        if style=='crop':
            return
        band='field' if style=='bound' else 'device'
        if style=='tied':
            band='fold'
        ranks=[(1.698,w+.003,w+.014,0,-.015),(1.709,w+.006,w+.016,0,-.015),
               (1.737,w+.005,w+.015,0,-.015),(1.743,w+.001,w+.01,0,-.015)]
        lathe('Woven headband',ranks,band,14,
              ['copper' if style in ('tripartite','band') else band,band,band],.5)
        if style in ('bound','tied','band'):
            for s in (-1,1):
                u=.074*s
                fabric('Tie end',[[(-.022,.103,1.736),(.022,.103,1.744)],
                    [(u*.51-.024,.162,1.675),(u*.51+.024,.159,1.68)],
                    [(u-.029,.205,1.501+.05*s),(u+.016,.196,1.51+.051*s)]],(0,-.013,0),band)

def collar(skin,kind='full'):
    if kind=='plain':return
    small=kind=='narrow'
    rows=[]
    for f in [0,.15,.31,.41,.78,.94,1]:
        row=[]
        for i in range(18):
            a=(i+.5)*pi/9
            t=f*(.593 if small else 1)
            x=(.082+.14*t)*sin(a)
            y=-(.096+.089*t)*cos(a)-.012
            z=1.536-t*(.09+.092*max(0,cos(a))**2+.038*max(0,-cos(a)))
            row.append((x,y,z))
        rows.append(row)
    sections('Broad collar',rows,'device',['copper','device','field',
             'device','beads' if kind=='full' else 'field','copper'],('copper','fold'))

def kilt(hem,pleats=False,lean=0):
    # Plain folded linen behind a single overlapping front end.
    court.gown('Wrapped linen',[(hem,.26,.197,.013,1),(hem+.013,.265,.206,.015,1),
          (hem+.037,.262,.204,.012,.91),(.899,.217,.172,.009,.36),
          (1.008,.185,.146,.002,.015),(1.071,.183,.142,.003,0)],
          'field',lean=lean,tilt=.026,back=.014,hem='fold')
    rows=[]
    for t in (0,.3,.94,1):
        z=1.044-(1.058-hem)*t
        row=[]
        for j in range(9):
            q=j/8
            x=(-.043-.102*t)+q*(.135+.155*t)
            y=-.164-.092*t+.043*(2*q-1)**2
            if pleats:y+=.015*(j%2)*t
            row.append((x+lean*t,y,z+.065*q*t-.012*sin(pi*q)*t))
        rows.append(row)
    fabric('Front pleat',rows,(0,.026,0),'field',['field','field','device' if pleats else 'fold'])
    lathe('Woven girdle',[(.994,.204,.168),(1.006,.208,.174),(1.057,.206,.174),
          (1.072,.203,.17)],'device',14,['copper','device','device'],phase=.5)
    if pleats:
        fabric('Girdle end',[[(x,y,z) for x in (u-.034,u+.036)] for u,y,z in [
              (-.041,-.179,1.051),(-.05,-.217,.935),(-.043,-.263,hem+.069),
              (-.04,-.267,hem+.036)]],(0,.021,0),'device',['device','device','copper'])

def base(key,skin,left,right):
    begin(key)
    plinth()
    foot(-1,*left,skin)
    foot(1,*right,skin)


def warrior_dress(skin):
    body(skin)
    kilt(.643,True,.018)
    collar(skin,'striped')
    head(skin,'band',4)

def warrior(dress=warrior_dress,arm=limb):
    skin='ochre'
    base('warrior',skin,(-.155,-.055,-17),(.148,.056,15))
    dress(skin)
    p=arm(-1,(-.304,-.073,1.111),(-.448,-.247,1.218),skin,'device')
    court.palm(p,-18,-1,skin)
    with pose(about(p,rot('X',10) @ scale(.944,.944,.967))):
        court.club(p)
    q=arm(1,(.293,.01,1.101),(.305,-.114,.845),skin,'device')
    court.palm(q,7,1,skin)
    finish('warrior')

def sling():
    court.strap([(-.147,.126,1.402),(-.174,.021,1.471),
           (-.155,-.098,1.428),(-.076,-.165,1.305),(.027,-.162,1.176),
           (.134,-.128,1.053),(.177,-.093,.979)],.022,'thong',1)

def archer_dress(skin):
    body(skin)
    kilt(.517,False,.013)
    sling()
    collar(skin,'narrow')
    head(skin,'linen',14)

def archer(dress=archer_dress,arm=limb):
    skin='clay flesh'
    base('archer',skin,(-.153,.02,-13),(.162,-.035,18))
    dress(skin)
    with pose(shift(-.029,.162,1.074) @ scale(.872,.897,.803) @ shift(.049,-.196,-1.082)):
        court.quiver()
    p=arm(-1,(-.266,-.052,1.099),(-.332,-.3,.877),skin,'device')
    q=arm(1,(.278,-.051,1.128),(.304,-.166,.887),skin)
    court.palm(p,28,-1,skin)
    court.palm(q,-7,1,skin)
    court.resting_bow(p)
    court.wallet(.185,-.126,.92,23,.82)
    finish('archer')

def spearman_dress(skin):
    body(skin)
    kilt(.591,True,-.012)
    collar(skin)
    head(skin,'bound',-5)

def spearman(dress=spearman_dress,arm=limb):
    skin='ochre'
    base('spearman',skin,(-.157,.045,-12),(.148,-.041,14))
    dress(skin)
    p=arm(-1,(-.317,-.083,1.12),(-.436,-.195,1.257),skin,'device')
    court.palm(p,-7,-1,skin)
    with pose(about(p,rot('Y',-2) @ scale(.694,.711,1.082))):
        court.spear(p)
    q=arm(1,(.293,.003,1.113),(.336,-.122,.966),skin)
    court.palm(q,11,1,skin)
    with pose(shift(.432,-.17,.962) @ rot('Z',27) @ scale(.826,.826,.903) @ shift(-.403,.313,-.924)):
        court.shield()
    finish('spearman')

def worker_dress(skin):
    body(skin)
    kilt(.681,False,-.012)
    # A folded length of working linen over one shoulder.
    cloth=[]
    for i,(x,y,z,width) in enumerate([(-.113,.083,.962,.047),
             (-.113,.143,1.219,.064),(-.129,.145,1.344,.064),
             (-.136,.113,1.437,.064),
             (-.127,-.008,1.509,.068),(-.126,-.126,1.447,.071),
             (-.11,-.177,1.342,.074),(-.045,-.171,1.196,.071),
             (.031,-.151,1.065,.057),(.055,-.137,1.026,.053)]):
        tilt=.026 if 1<=i<=3 else -.019 if 5<=i<=6 else 0
        cloth.append([(x+w*width,y+(.007 if j==1 else 0)+tilt*w,z+(.037 if i==4 else .018)*w)
                      for j,w in enumerate([-1,-.48,.31,.78,1])])
    fabric('Cloth over shoulder',cloth,lambda j,i:(0,-.016 if j<4 else .016,-.017),
           'field',lambda j,i:'device' if i==3 else 'field')
    head(skin,'tied',-9)
    with pose(shift(-.011,-.019,1.756) @ rot('Y',-9)):
        lathe('Twisted linen',[(-.04,.13,.142),(0,.155,.157),(.039,.151,.15),
             (.079,.133,.132),(.111,.081,.091)],'field',12,['fold','field','field','field'])

def worker(dress=worker_dress):
    skin='ochre'
    base('worker',skin,(-.148,-.041,-21),(.158,.034,16))
    dress(skin)
    court.wallet(-.168,-.119,.943,-21,.884)
    p=limb(-1,(-.298,.004,1.126),(-.327,-.082,.906),skin)
    q=limb(1,(.303,-.047,1.106),(.146,-.274,1.142),skin,'device')
    court.palm(p,-12,-1,skin)
    court.palm(q,-15,1,skin,-26)
    court.worker_tools(p,q)
    finish('worker')

def settler_dress(skin):
    body(skin,True)
    court.gown('Long sheath',[(.247,.238,.166,.016,1),(.267,.25,.191,.022,1),
         (.312,.247,.19,.02,.95),(.718,.217,.179,.009,.264),(.87,.227,.17,.007,.132),
         (1.055,.177,.154,.004,0),(1.252,.202,.18,.002,0),(1.361,.229,.183,.002,0),
         (1.392,.224,.177,.003,0)],'field',hem='device',lean=.007,tilt=-.01)
    lathe('Waist sash',[(.986,.199,.166),(1.001,.2,.171),(1.043,.193,.167),
              (1.057,.192,.16)],'device',14,['copper','device','device'],phase=.5)
    fabric('Long tie',[[(x-.048,y,z),(x+.043,y+.005,z)] for x,y,z in [
           (.044,-.166,1.023),(.048,-.186,.896),(.094,-.202,.441),(.096,-.211,.413)]],
           (0,.023,0),'device',['device','device','copper'])
    head(skin,'tripartite',-12)
    with pose(about((0,0,1.53),scale(1.066,1.112,1.145))):
        collar(skin)

def settler(dress=settler_dress):
    skin='honey'
    begin('settler')
    plinth()
    foot(-1,-.125,-.054,-11,skin)
    foot(1,.129,.044,15,skin)
    dress(skin)
    with pose(shift(.008,.198,1.047) @ scale(.768,.791,.792) @ shift(-.036,-.263,-1.054)):
        court.pack()
    a=limb(-1,(-.291,-.029,1.121),(-.345,-.293,1.056),skin,'device')
    court.palm(a,-3,-1,skin)
    with pose(about(a,scale(.735,.785,.958))):
        court.standard(a)
    b=limb(1,(.286,.007,1.098),(.318,-.147,.817),skin,'device')
    court.palm(b,14,1,skin)
    with pose(about(b,rot('Y',-11) @ scale(.771,.771,.755))):
        court.charter(b)
    finish('settler')

def driver_dress(skin,bow):
    body(skin)
    kilt(.573,not bow)
    if bow:sling()
    collar(skin,'narrow' if bow else 'full')
    head(skin,'linen' if bow else 'bound',-10 if bow else -4)

def driver(bow,dress=driver_dress,arm=limb):
    skin='clay flesh' if bow else 'ochre'
    placement=shift(0,.533,.557) @ rot('Z',32 if bow else 15) @ scale(.757,.757,.757) @ shift(0,0,-.148)
    with pose(placement):
        for s in (-1,1):
            foot(s,s*.14,s*.051,s*17,skin)
        dress(skin,bow)
        if bow:
            with pose(shift(-.113,.138,1.112) @ rot('Y',-13) @
                      scale(.887,.914,.899) @ shift(.049,-.196,-1.082)):
                court.quiver()
        s=-1 if bow else 1
        hand=arm(s,(s*.295,-.12,1.117),(s*.171,-.404,1.195),skin)
        court.palm(hand,13*s,s,skin,-28)
        if bow:
            palm_bow=arm(1,(.388,-.06,1.16),(.624,-.192,1.289),skin,'device')
            court.palm(palm_bow,12,1,skin)
            wheels.archer_bow(palm_bow)
        else:
            grip=arm(-1,(-.317,-.083,1.12),(-.436,-.195,1.257),skin,'device')
            court.palm(grip,-7,-1,skin)
            with pose(about(grip,rot('Y',-9) @ rot('X',-4) @ scale(.81,.81,1.058))):
                court.spear(grip)
    return placement @ hand

def chariot(ride=driver):
    begin('chariot')
    wheels.carriage(False,ride)
    finish('chariot')

def chariotArcher(ride=driver):
    begin('chariotArcher')
    wheels.carriage(True,ride)
    finish('chariotArcher')
