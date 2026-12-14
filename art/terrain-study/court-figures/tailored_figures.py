"""Third study. Shoulder lines and sleeve cuts follow the gesture of each figure."""
from math import cos, sin, pi
from carving import (V, M, begin, pose, shift, rot, about, plinth, paint, roles,
                     lathe, sweep, sections, fabric, panel, pin)
from draped_figures import scale, veil
from wardrobe import helmet, fist, satchel
from figures import field_hat, pack, club, quiver, shield, spear, standard, mattock, charter

# The same player channels in a softer sample palette.
for pigment, rgb in {
    'red ochre':'B94931', 'turnback':'883B2D', 'shadow red':'602D25',
    'jade':'3C6155', 'fir':'2C4C46', 'shale':'595355',
    'sandstone':'DEC393', 'canvas':'C6A578', 'wheat':'E9D6B1',
    'worn hide':'945B35', 'rawhide':'B38451', 'russet':'71442F',
    'shoe':'4F3427', 'warm grey':'756356', 'shadow cloth':'4B3830'
}.items():
    paint(pigment,rgb)
roles.update({'red ochre':1,'turnback':2,'shadow red':2})

# Folds run from one cross section to the next. Their depth grows as the
# fabric falls away from the fastening, and is pinched at the belt.
RIBS=(.44,-.67,.68,-.16,.28,-.27,.6,-.42,.31,-.21,.66,-.41,.26,-.55,.71,-.23)
def gown(name,profile,mat,*,lean=0,tilt=0,phase=0,hem=None,back=0):
    rings=[]
    for z,w,d,crease,hang in profile:
        ring=[]
        for i,f in enumerate(RIBS):
            a=phase+i*pi/8+.087*hang+.026*sin(i*1.412+hang)
            x=(w+crease*f)*sin(a)+lean*hang
            y=-(d+crease*f)*cos(a)+back*hang*max(0,-cos(a))-.005
            edge=hang*(tilt*sin(a)+.015*sin(3*a+.5)-.009*cos(5*a-.74))
            ring.append((x,y,z+edge))
        rings.append(ring)
    sections(name,rings,mat,lambda j,i:hem if j==1 and hem else mat)

def shod(side,foot,yaw,cloth,boot,wraps,breeches):
    # The toe turns out under the sole, while the shin narrows to the ankle.
    x,y=foot
    with pose(shift(x,y) @ rot('Z',yaw)):
        sole=[(-.04,.05),(-.051,-.005),(-.064,-.118),(-.044,-.167),
              (.027,-.175),(.063,-.139),(.054,-.017),(.035,.06)]
        rings=[]
        for z,w,d,offset in [(.148,.99,1,0),(.164,1,1,0),(.198,.99,.97,0),
                              (.235,.861,.57,.016),(.251,.81,.387,.002)]:
            rings.append([(w*a,b*d+offset,z+min(b,0)*(.208 if z>.181 else 0)) for a,b in sole])
        sections('Sloped toe',rings,boot,['espresso',boot,boot,boot])
        shin='canvas' if wraps else boot
        lathe('Calf',[(.19,.042,.048),(.253,.043,.047),(.403,.059,.061,0,.003),
              (.502,.057,.061,-side*.006,-.015),(.663,.062,.068,-side*.017,-.016)],shin,8,phase=.5)
        if wraps:
            for j in range(3):
                z=.274+.074*j
                with pose(about((0,0,z),rot('Y',side*(23 if j==1 else -21)))):
                    r=.051+.006*j
                    lathe('Puttee',[(z-.015,r,r+.007),(z+.013,r+.003,r+.006)],'linen',8)
        if breeches:
            lathe('Loose breeches',[(.443,.084,.084,0,-.003),(.473,.108,.104,-side*.008,-.009),
                (.54,.095,.088,-side*.019,-.011),(.638,.073,.074,-side*.047,.001),
                (.842,.086,.088,-side*.072,-y*.7)],cloth,9,phase=.17)

def start(key,left,right,cloth='warm grey',boot='shoe',wraps=False,breeches=True):
    begin(key)
    plinth()
    shod(-1,left[:2],left[2],cloth,boot,wraps,breeches)
    shod(1,right[:2],right[2],cloth,boot,wraps,breeches)
    lathe('Nape',[(1.397,.083,.079),(1.53,.074,.071,0,-.006),
          (1.624,.063,.071,0,-.023)],'skin',9)

def helm(point):
    with pose(shift(.003,-.012,1.548) @ scale(.586,.655,.678) @ shift(0,0,-1.415)):
        helmet(point,-6 if point else 2,-2,'skin')

def hood(linen,yaw):
    # Keep the folded lip over the face, and nest the rear of the hood in the scarf.
    with pose(shift(0,-.002,.02) @ about((0,0,1.62),scale(.831 if linen else .953,.905,.94))):
        veil(linen,yaw)

def palm(p,angle,side,mat='skin',pitch=0):
    with pose(about(p,rot('X',pitch) @ scale(.652,.715,.684))):
        fist(p,angle,mat,side)

def arm(side,elbow,hand,cloth='russet',guard=False,*,guard_end=.821):
    p=V((side*.189,.002,1.419))
    e=V(elbow)
    h=V(hand)
    sweep('Elbow and wrist',[(p.lerp(e,.352),.032),(p.lerp(e,.853),.049),(e,.059),
            (e.lerp(h,.235),.064),(e.lerp(h,.831),.042),(h,.034)],cloth,8)
    if guard:
        sweep('Tapered bracer',[(e.lerp(h,k),r) for k,r in
              [(.129,.062),(.18,.069),(.294,.067),(guard_end-.065,.049),(guard_end,.048)]],
              'shoe',8,['russet','rawhide','shoe','russet'])
    return h

def tunic(ground,base,width,trim=None,slant=0,drift=0):
    # Single continuous garment from the neckline to the flared hem.
    gown('Belted tunic',[(base,width-.012,.202,.028,1),(base+.012,width,.216,.029,1),
          (base+.034,width-.002,.217,.029,.963),(.897,.235,.167,.018,.285),
          (1.037,.188,.138,.003,0),(1.081,.194,.148,.007,0),
          (1.129,.212,.167,.032,.16),(1.328,.22,.167,.016,.096),
          (1.424,.221,.13,.007,0),(1.481,.17,.113,.003,0),
          (1.532,.081,.078,0,0)],ground,lean=drift,tilt=slant,hem=trim,back=.009)

def belt(slope=-3,apron=False):
    d=.18 if apron else .163
    with pose(about((0,0,1.045),rot('Y',slope))):
        lathe('Belt',[(1.004,.198,d-.003),(1.012,.216,d+.004),(1.069,.214,d),
                       (1.077,.201,d-.008)],'shoe',14,['espresso','russet','shoe'],.5)
        panel('Clasp',[(-.032,-d+.013,1.064),(.02,-d+.013,1.068),(.052,-d+.013,1.039),
              (.019,-d+.013,1.012),(-.031,-d+.013,1.018)],(0,-.024,0),'brass','bronze')
        pin('Clasp stud',(.007,-d-.006,1.04),(.007,-d-.024,1.04),.013,'gold',7)

def strap(points,width=.027,mat='russet',direction=1):
    grid=[[(x+k*width,y,z+direction*k*width*.63) for k in (-1,1)] for x,y,z in points]
    fabric('Sling',grid,(0,.014,-.006),mat)

def wallet(x,y,z,yaw=0,size=1):
    with pose(shift(x,y,z) @ rot('Z',yaw) @ scale(.802*size,.845*size,.923*size)):
        satchel(0,0,0)

def short_sleeve(side,end,mat,edging=None,flare=.095):
    # Section centres follow the humerus. The pit is cut higher than the outside.
    x,y,z=end
    rings=[]
    for k,(t,w,d) in enumerate([(0,.026,.054),(.144,.06,.098),(.537,.083,.116),
                           (.947,flare,.14),(1,flare+.005,.142),(1,flare-.011,.129),
                           (.68,.065,.082)]):
        row=[]
        for i in range(10):
            a=i*pi/5+.051*side
            x0=side*.159*(1-t)+x*t+.015*side*sin(pi*t)**2
            f=.006*cos(4*a+.37)
            dz=t*(.033*cos(a)-.042*side*sin(a)+.014*sin(3*a+.63))
            row.append((x0+(w+f)*sin(a),t*y-(d+f)*cos(a),1.495+(z-1.495)*t+dz))
        rings.append(row)
    sections('Sloped sleeve',rings,mat,[mat,mat,mat,edging or mat,edging or mat,mat])

def wrap(mat,shadow,front,side,width,*,slope=0,skew=0):
    # The upper fold changes direction over the collarbone. Below it, the
    # front falls more steeply than the sides and wraps around the back.
    rings=[]
    for j,(t,w,d) in enumerate([(0,.094,.1),(.2,.122,.122),(.48,width*.803,.168),
                              (.845,width*.949,.191),(1,width,.206),(1,width-.014,.186)]):
        row=[]
        for i,f in enumerate(RIBS):
            a=i*pi/8+skew+.27*(1-t)
            c=cos(a); s=sin(a)
            drop=(front-side)*max(0,c)**3-.059*max(0,-c)**2
            z=1.583+(side-1.583)*t+t*(drop+slope*s+.015*sin(3*a-.41))
            if j==1:z+=.021*sin(a-.57)
            if j==2:z+=.018*sin(2*a+.34)+.011*cos(5*a)+.011*abs(s)
            if j==3:z+=.013*sin(2*a-.6)
            ripple=.019*t*f
            row.append(((w+ripple)*s,-(d+ripple)*c-.018,z))
        rings.append(row)
    sections('Falling collar',rings,mat,[mat,mat,mat,mat,shadow],(mat,shadow))

def mantle(drift,length,mat='red ochre',inside='turnback'):
    rows=[]
    for t,w,d in [(0,.122,.108),(.093,.223,.182),(.37,.247,.231),
                  (.83,.289,.304),(1,.313,.333)]:
        row=[]
        for k in range(13):
            v=k/6-1
            fold=(.013 if k%3 else -.027)*(.12+.88*t)
            row.append((v*w+t*t*drift,d*(1-.194*v*v)+fold,
                       1.493-(1.493-length)*t+t*(.067*v+.026*v*v+.013*cos(7*v))))
        rows.append(row)
    fabric('Fall of the cloak',rows,(0,-.019,0),mat,inside=inside)

def warrior(*,raised=False):
    start('warrior',(-.151,-.055,-19),(.147,.055,17),'shadow cloth')
    tunic('shale',.592,.283,'turnback',slant=-.031,drift=.009)
    belt(-4)
    mantle(.086,.456)
    strap([(-.164,.037,1.472),(-.145,-.138,1.39),(-.056,-.188,1.278),
           (.063,-.193,1.149),(.169,-.135,1.047)],.019,direction=1)
    for s in (-1,1):
        if raised and s<0:
            raised_sleeve(False,'shale','sandstone')
            continue
        short_sleeve(s,(s*.276,-.014,1.129),'shale','sandstone',.086)
        if raised:continue
        # Three overlapping leather flaps follow the direction of the arm.
        for tier in range(3):
            rows=[]
            for t in (0,.87,1):
                u=tier+t*1.25
                ring=[]
                for i in range(7):
                    a=(i-3)*.479
                    x=s*(.176+.036*u+(.082+.005*u+.017*t)*cos(a))
                    y=-.016+(.112+.007*u+.016*t)*sin(a)
                    z=1.458-u*.088+.014*sin(a-.22)-.035*cos(a)
                    ring.append((x,y,z))
                rows.append(ring)
            fabric('Overlapping shoulder',rows,
                   lambda j,i:(-s*.029*cos((i-3)*.479),-.022*sin((i-3)*.479),.002),
                   'russet',['warm grey','shadow cloth'],inside='shoe')
    wrap('red ochre','turnback',1.374,1.416,.271,slope=-.006,skew=.181)
    helm(False)
    wallet(.177,-.131,.966,24,.905)
    if raised:
        p=arm(-1,(-.319,-.073,1.098),(-.448,-.247,1.218),'russet',True)
        palm(p,-18,-1,'glove')
        with pose(about(p,rot('X',10) @ scale(.944,.944,.967))):
            club(p)
    else:
        p=arm(-1,(-.296,-.033,1.091),(-.334,-.18,.856),'glove',True)
        palm(p,30,-1,'glove')
        with pose(M.Translation(p) @ rot('Y',-134) @ scale(.78,.78,.825) @ M.Translation(-p)):
            club(p)
    q=arm(1,(.298,.01,1.1),(.324,-.138,.841),'glove',True)
    palm(q,6,1,'glove')

def spearman():
    start('spearman',(-.159,.028,-12),(.171,-.025,16),'umber','bark',True)
    tunic('jade',.574,.284,'tip',slant=.022,drift=.009)
    belt(4)
    mantle(-.023,.612)
    strap([(.142,.111,1.415),(.191,-.085,1.436),(.14,-.168,1.308),
            (.054,-.193,1.191),(-.051,-.181,1.068),(-.164,-.124,.975)])
    wallet(-.164,-.134,.975,-17,.941)
    raised_sleeve(False)
    short_sleeve(1,(.281,-.055,1.176),'jade','tip')
    wrap('red ochre','turnback',1.284,1.44,.265,slope=.009,skew=-.167)
    helm(True)
    p=arm(-1,(-.317,-.083,1.12),(-.436,-.195,1.257),'russet')
    palm(p,-7,-1)
    with pose(about(p,rot('Y',-2) @ scale(.694,.711,1.082))):
        spear(p)
    q=arm(1,(.329,.007,1.077),(.336,-.122,.966),'glove')
    palm(q,11,1,'glove')
    with pose(shift(.432,-.17,.962) @ rot('Z',27) @ scale(.826,.826,.903) @ shift(-.403,.313,-.924)):
        shield()


def resting_bow(p):
    # Resting gesture, one unbroken carved curve clear of the robe.
    with pose(M.Translation(p) @ rot('Y',-48) @ rot('X',2) @ scale(.939,.96,.912)):
        for s in (-1,1):
            sweep('Bow', [((x,-.008,s*z),r,r*.87) for x,z,r in [
                (0,0,.027),(-.006,.093,.031),(.016,.216,.025),(.068,.336,.019),
                (.126,.437,.014),(.157,.481,.008)]],
                'rawhide',7,['russet','rawhide','rawhide','rawhide','sandstone'])
        pin('String',(.152,-.008,-.477),(.152,-.008,.477),.0042,'wheat',5)

def archer():
    start('archer',(-.15,.026,-13),(.152,-.036,22),boot='shadow cloth',breeches=False)
    # Two long panels overlap below the short riding mantle.
    gown('Long linen',[(.232,.263,.187,.019,1),(.249,.276,.198,.022,1),
        (.818,.239,.164,.021,.43),(1.124,.213,.15,.017,.23),
        (1.391,.214,.138,.006,.07),(1.517,.097,.085,0,0)],
        'sandstone',lean=.014,tilt=.012,back=.039,phase=.02)
    fabric('Linen overlap',[[(-.139,-.126,1.082),(-.044,-.178,1.103),(.029,-.177,1.113)],
           [(-.163,-.14,.719),(-.058,-.207,.731),(.016,-.189,.74)],
           [(-.173,-.167,.253),(-.066,-.231,.226),(.009,-.22,.241)]],
           (0,.018,0),'sandstone')
    with pose(shift(-.029,.162,1.074) @ scale(.872,.897,.803) @ shift(.049,-.196,-1.082)):
        quiver()
    # The edge is cut at the wrist on the bow side and over the bag on the other.
    rows=[]
    for j,(t,w,d) in enumerate([(0,.088,.108),(.139,.162,.156),(.208,.217,.17),
              (.335,.246,.196),(.406,.271,.21),(.423,.247,.188),
              (.719,.247,.212),(1,.28,.24),(1,.259,.222)]):
        row=[]
        for i,f in enumerate(RIBS):
            a=i*pi/8+.074*t
            u,v=sin(a),cos(a)
            z=1.575-t*.516-.097*max(v,0)**3*t+.045*u*t
            if j in (2,3,4,5):
                z+=.022*sin(3*a-.83)+.012*sin(5*a+.067)+.017*abs(u)-.053*max(0,v)**2
            if j>=6:
                z+=t*.024*sin(4*a-.2)
                if i in (15,3,11):z+=.046*t
                if i in (1,13):z-=.034*t
                if i in (12,13):z-=.012*t
            row.append(((w+t*f*.029)*u,-.017-(d+f*t*.032)*v,z))
        rows.append(row)
    sections('Layered shoulder cloth',rows,'fir',['jade','jade','jade','jade','fir',
             'red ochre','red ochre','turnback'])
    for s in (-1,1):
        with pose(shift(-s*.012,0,-.082) @ about((0,0,1.495),scale(1,.915,.807))):
            short_sleeve(s,(s*.283,-.076,1.047 if s<0 else 1.116),'red ochre','turnback',.095)
    hood(False,15)
    p=arm(-1,(-.266,-.033,1.099),(-.332,-.3,.877),'shadow cloth',True)
    q=arm(1,(.26,-.051,1.128),(.295,-.145,.867),'shadow cloth')
    palm(p,28,-1)
    palm(q,-7,1)
    resting_bow(p)
    strap([(-.137,-.115,1.434),(-.059,-.171,1.327),(.025,-.237,1.216),(.071,-.241,1.115),
            (.137,-.225,.963),(.19,-.224,.848)],.016,'worn hide',-1)
    with pose(shift(.231,-.181,.751) @ rot('Z',18) @ rot('Y',-9)):
        lathe('Slung pouch',[(-.135,.076,.054),(-.11,.112,.091),(.021,.099,.081),
              (.133,.084,.063)],'russet',8,phase=.5)
        lathe('Wide flap',[(.02,.12,.098),(.105,.101,.083),(.139,.082,.066)],
              'worn hide',8,phase=.5)
        pin('Catch',(0,-.061,.003),(0,-.102,.003),.016,'brass',7)

def worker():
    start('worker',(-.154,-.048,-21),(.173,.034,16),'canvas','shoe')
    tunic('wheat',.619,.268,'sandstone',-.031,.017)
    mantle(.025,.547,'canvas','warm grey')
    for s in (-1,1):
        short_sleeve(s,(s*.26,-.021,1.196),'wheat','sandstone',.088)
    # Broad apron narrowing at the bib. Its straps cross over the shoulder seam.
    rows=[]
    for z,w,d,cut in [(1.314,.136,.191,.032),(1.15,.156,.193,.023),
                      (1.024,.191,.172,.048),(.914,.202,.211,.052),
                      (.689,.237,.253,.078),(.662,.244,.257,.073)]:
        row=[]
        for k in range(-3,4):
            u=k/3
            row.append((w*u,-d+cut*u*u+.009*sin(7*u),z+.023*u+.009*cos(3*u)))
        rows.append(row)
    fabric('Apron',rows,(0,.017,0),'worn hide',['rawhide','worn hide','worn hide','worn hide','russet'])
    for s in (-1,1):
        strap([(s*x,y,z) for x,y,z in [(.085,.127,1.136),(.132,.152,1.379),
            (.155,.083,1.469),(.148,.007,1.515),(.143,-.089,1.478),(.119,-.154,1.39),
            (.102,-.186,1.283)]],.028,'russet',0)
        pin('Rivet',(s*.106,-.168,1.289),(s*.106,-.191,1.289),.015,'brass',7)
    belt(1,True)
    wallet(-.186,-.134,.955,-21,.956)
    wrap('red ochre','turnback',1.432,1.499,.153,skew=.17)
    with pose(shift(-.009,-.016,1.543) @ scale(.641,.662,.704) @ shift(0,0,-1.415)):
        field_hat('skin')
    p=arm(-1,(-.305,.004,1.126),(-.327,-.082,.906),'red ochre')
    q=arm(1,(.307,-.058,1.114),(.146,-.274,1.142),'red ochre')
    palm(p,-12,-1,'glove')
    palm(q,-15,1,'glove',-26)
    worker_tools(p,q)

def worker_tools(p,q):
    # A long hand tool rests beside one foot. The far hand carries a small pail.
    with pose(shift(q.x,q.y,.692) @ rot('Y',-111.84) @ scale(.859,.794,.841)):
        mattock((0,0,0))
    pin('Tool collar',(q.x,q.y,1.154),(q.x,q.y,1.185),.035,'brass',8)
    pail(p)

def pail(p):
    sweep('Twisted bail',[((p.x-.073,p.y,.798),.011),((p.x-.05,p.y,.885),.011),
          (p,.012),((p.x+.049,p.y,.886),.011),((p.x+.073,p.y,.799),.011)],'shoe',6)
    lathe('Work pail',[(.653,.073,.073,p.x,p.y),(.679,.079,.079,p.x,p.y),
          (.799,.089,.089,p.x,p.y),(.821,.09,.09,p.x,p.y)],
          'worn hide',9,['russet','worn hide','russet'],caps=('worn hide','shadow cloth'))


def travelling_coat():
    # The linen shows between the long fronts and below the lifted hem.
    gown('Linen skirt',[(.327,.249,.177,.019,1),(.341,.26,.192,.023,1),
          (.71,.223,.164,.017,.45),(1.244,.179,.147,.012,0)],
          'linen',tilt=-.02,phase=.04,lean=.004)
    rows=[]
    for z,w,d,gap,t in [(1.534,.094,.089,.016,0),(1.458,.187,.135,.015,.034),
               (1.349,.218,.168,.009,.14),(1.103,.235,.189,.003,.377),
               (.821,.26,.214,.065,.64),(.48,.319,.244,.131,1),
               (.454,.312,.238,.138,1)]:
        row=[]
        for i in range(19):
            a=gap+i*(2*pi-2*gap)/18
            r=(.017*sin(i*2.438+.5)+.009*cos(i*3.248))*(.4+.6*t)
            x=(w+r)*sin(a)-.009*t+.029*(1-t)*cos(a)
            y=-(d+r)*cos(a)-.006+.029*t*max(0,-cos(a))
            row.append((x,y,z+t*(.023*sin(a-.78)+.014*cos(4*a))))
        rows.append(row)
    fabric('Travelling coat',rows,lambda j,i:(-.018*sin(i*pi/9),.018*cos(i*pi/9),.004),
           'red ochre',inside='turnback')

def raised_sleeve(long,ground='jade',trim='tip'):
    # Turn the opening towards the hand. Most of the cloth hangs underneath
    # the elbow, leaving the top of the forearm almost flush with the cuff.
    if long:
        path=[(-.142,0,1.465,.035,.065,0),(-.207,0,1.346,.064,.106,.16),
              (-.272,-.006,1.165,.099,.152,.492),(-.304,-.083,1.012,.11,.161,.954),
              (-.321,-.211,.956,.105,.168,1.216),(-.324,-.242,.963,.108,.17,1.26),
              (-.322,-.237,.962,.09,.154,1.26),(-.303,-.099,.994,.077,.129,1.16)]
        ground='red ochre'
        trim='turnback'
        lining='shadow red'
    else:
        path=[(-.155,0,1.492,.034,.062,0),(-.215,0,1.368,.069,.098,.082),
              (-.262,-.014,1.257,.082,.117,.177),(-.288,-.032,1.186,.096,.133,.354),
              (-.31,-.077,1.138,.106,.142,.578),(-.314,-.084,1.128,.109,.142,.604),
              (-.312,-.08,1.131,.095,.129,.604),(-.271,-.017,1.259,.062,.081,.177)]
        lining='fir' if ground=='jade' else 'shadow cloth'
    rings=[]
    for j,(x,y,z,w,d,angle) in enumerate(path):
        row=[]
        for i in range(12):
            a=pi*i/6-.083
            f=.009*sin(3*a-.48)
            v=(d+f)*cos(a)
            u=(w+f)*sin(a)
            row.append((x+u+(-.23 if not long else -.062)*v,
                        y-v*cos(angle),z+v*sin(angle)+u*(.44 if long else -.55)))
        rings.append(row)
    sections('Raised sleeve',rings,ground,[ground]*4+[trim,lining,lining])

def bell_sleeve():
    rings=[]
    for j,(t,w,d) in enumerate([(0,.03,.059),(.22,.059,.084),(.61,.092,.139),
                               (.953,.112,.169),(1,.117,.17),(1,.098,.15),(.72,.069,.116)]):
        ring=[]
        for i in range(10):
            a=i*pi/5+.23
            ripple=.01*cos(3*a-.25)*t
            x=.128+.181*t+.009*sin(pi*t)+(w+ripple)*sin(a)
            y=-t*t*.016-(d+ripple)*cos(a)
            z=1.459-t*.598
            z+=t*(.068*cos(a)-.046*sin(a)+.013*sin(4*a))
            ring.append((x,y,z))
        rings.append(ring)
    sections('Bell sleeve',rings,'red ochre',
             ['red ochre','red ochre','red ochre','turnback','shadow red','shadow red'])

def scarf():
    # A diagonal end crosses the chest and turns back over the opposite shoulder.
    rows=[]
    for j,(w,d,z,slope) in enumerate([(.122,.15,1.574,-.029),(.17,.184,1.534,-.077),
          (.228,.209,1.478,-.092),(.215,.203,1.462,-.048),(.249,.232,1.444,.065),
          (.282,.221,1.361,.078),(.253,.187,1.376,.078)]):
        row=[]
        for i,f in enumerate(RIBS):
            a=i*pi/8+j*.118
            u,v=sin(a),cos(a)
            x=(w+.014*f)*u
            y=-(d+.013*f)*v-.017
            h=z+slope*u*max(0,v)+.017*sin(3*a-.25)
            if j>1:h+=.018*cos(6*a)-.037*max(0,v)**2
            if j==4:h+=.021*max(0,v)**2
            row.append((x,y,h))
        rows.append(row)
    sections('Folded linen',rows,'milk',['linen','milk','wheat','linen','milk','wheat'])

def settler():
    start('settler',(-.14,-.048,-13),(.131,.052,17),breeches=False)
    travelling_coat()
    with pose(shift(.008,.208,1.067) @ scale(.705,.783,.798) @ shift(-.036,-.263,-1.054)):
        pack()
    raised_sleeve(True)
    bell_sleeve()
    hood(True,-19)
    scarf()
    a=arm(-1,(-.293,-.034,1.123),(-.345,-.293,1.056),'shadow red')
    palm(a,-3,-1)
    with pose(about(a,scale(.735,.785,.958))):
        standard(a)
    b=arm(1,(.285,.008,1.105),(.337,-.155,.786),'turnback')
    palm(b,14,1)
    with pose(about(b,rot('Y',-11) @ scale(.771,.771,.755))):
        charter(b)
