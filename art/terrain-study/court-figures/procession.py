"""Age I chariots and raised-club Warrior, in the proportions of the third study."""
from math import sin, cos, pi
import tailored_figures as court
from carving import (V, M, begin, solid, sections, sweep, pin, fabric, panel, lathe,
                     pose, shift, rot, about, plinth, paint)
from tailored_figures import (scale, arm, palm, wrap, helm, hood, belt, strap, shod,
                              short_sleeve, shield, quiver)
from tailored_figures import archer, spearman, worker, settler

def warrior():
    court.warrior(raised=True)


for pigment, rgb in {
    'sorrel':'AC5834','chestnut':'8B452B','chocolate':'613528',
    'seal':'412728','chestnut mane':'412628','coal':'30242A',
    'pearl grey':'DFD6BD','pearl shade':'C1B49C','chalk':'F9EBCF','mouse':'98826B',
    'silver mane':'726658','silver tip':'514C4A','thong':'5F3625','hazel':'93603A',
    'maple':'B07A45','rim':'D6A366','blaze':'FFE9BC',
}.items():
    paint(pigment,rgb)

def barrel(bow):
    # The line of the back falls behind the withers and rises at the croup.
    coat='pearl grey' if bow else 'sorrel'
    shade='pearl shade' if bow else 'chestnut'
    body=[]
    for y,z,w,h in [(-.705,.802,.063,.119),(-.656,.791,.139,.195),
                    (-.54,.788,.178,.244),(-.412,.782,.173,.216),
                    (-.263,.774,.171,.199),(-.144,.783,.149,.166),
                    (-.04,.814,.18,.179),(.061,.82,.157,.151),(.125,.811,.085,.084)]:
        body.append([(w*sin(a),y,z+h*cos(a)) for a in [pi*i/5 for i in range(10)]])
    sections('Barrel',body,coat,lambda j,i:shade if i in (4,5) else coat)
    lathe('Neck',[(.717,.143,.133,0,-.545),(.861,.156,.186,0,-.54),
            (.984,.144,.179,0,-.522),(1.129,.106,.161,0,-.564),
            (1.226,.094,.147,0,-.635),(1.311,.085,.138,0,-.693),
            (1.357,.063,.081,0,-.734)],coat,10)
    # The longer front stride belongs to the light cart. One hoof clears the base.
    for side in (-1,1):
        x=side*.106
        knee,ankle,front=(
            ((-.775,.496),(-.834,.317),(-.865,.233)) if bow else
            ((-.783,.551),(-.71,.368),(-.726,.278))
        ) if side>0 else ((-.504,.473),(-.431,.238),(-.466,.148))
        def band(j,i):
            if j<2:return coat
            if j in (2,3):return shade
            return ('mouse' if bow else 'seal') if j<6 else 'chalk'
        def leg(name,points):
            # Cross-sections in the plane of the muscle, with the lower leg
            # tapering into the fetlock and widening slightly at the hoof.
            sweep(name,[((x,y,z),d,w) for y,z,d,w in points],coat,8,band,ref=(1,0,0))
        fy,fz=front
        leg('Foreleg',[(-.529,.913,.107,.056),(-.552,.768,.127,.091),
               (-.568,.641,.076,.068),(*knee,.052,.047),
               ((knee[0]+ankle[0])*.5,(knee[1]+ankle[1])*.5,.032,.031),
               (*ankle,.039,.037),(fy+.017,fz+.045,.038,.036),(fy+.005,fz+.023,.034,.031)])
        hy=(.149 if side>0 else -.226) if bow else (.129 if side>0 else -.159)
        hock=.077 if side>0 else -.008
        leg('Haunch',[(-.01,.93,.093,.056),(-.022,.813,.145,.089),
              (-.069,.653,.103,.073),(hock-.025,.515,.058,.052),(hock,.454,.047,.044),
              (hy+.037,.267,.035,.031),(hy+.021,.206,.039,.034),(hy+.002,.18,.033,.03)])
        for y,z in (front,(hy,.148)):
            lathe('Hoof',[(z,.049,.067,x,y-.013),(z+.014,.047,.067,x,y-.01),
                (z+.055,.041,.051,x,y+.001),(z+.069,.033,.034,x,y+.009)],
                'coal',8,['coal','seal' if not bow else 'silver tip','chalk'],phase=.5)

def horse_hair(bow):
    main='silver mane' if bow else 'chestnut mane'
    dark='silver tip' if bow else 'coal'
    # A single scalloped crest, broken into locks on the visible side.
    rows=[]
    for y,z,w,h in [(-.771,1.37,.049,.028),(-.681,1.384,.066,.05),
              (-.59,1.357,.062,.061),(-.477,1.271,.057,.075),
              (-.391,1.142,.055,.078),(-.323,.985,.041,.064),
              (-.291,.932,.017,.023)]:
        rows.append([(x*w,y+dy*h,z+dz*h) for x,dy,dz in [
            (0,-1,-1),(-1,-.3,-.33),(-.84,.36,.61),(-.3,.73,.88),
            (.35,.68,1),(.94,.31,.68),(.97,-.32,-.33)]])
    sections('Crest',rows,main,lambda j,i:dark if i in (0,6) else main)
    for y,z in [(-.575,1.35),(-.489,1.271),(-.412,1.144)]:
        sweep('Mane lock',[((.04,y,z),.038,.031),((.078,y+.012,z-.069),.068,.02),
            ((.082,y+.051,z-.153),.012,.01)],main,5,ref=(1,0,0))
    sweep('Tail',[((.0,.04,.9),.041),((-.008,.139,.824),.064),
          ((-.039,.146,.658),.049),((-.079,.162,.507),.067),
          ((-.121,.103,.389),.042),((-.129,.047,.34),.011)],main,7,[main,main,main,dark,dark])

def horse_head(bow):
    coat='pearl grey' if bow else 'sorrel'
    shade='pearl shade' if bow else 'chestnut'
    muzzle='mouse' if bow else 'chocolate'
    leather='thong'
    # A slight inward turn opens the cheek in three-quarter view.
    turn=about((0,-.714,1.255),rot('Z',11 if bow else 7) @ rot('X',7 if bow else -2))
    with pose(turn):
        rings=[]
        for z,y,w,d in [(1.017,-.948,.058,.062),(1.054,-.954,.082,.092),
                (1.101,-.946,.084,.093),(1.157,-.922,.079,.087),
                (1.219,-.846,.104,.136),(1.278,-.808,.119,.154),
                (1.355,-.773,.103,.123),(1.385,-.753,.064,.093)]:
            rings.append([(w*x,y+d*v,z) for x,v in [
                (-.36,-1),(.36,-1),(.82,-.69),(1,-.095),(.91,.558),
                (.36,1),(-.36,1),(-.91,.558),(-1,-.095),(-.82,-.69)]])
        def blaze(j,i):
            if j<2:return muzzle
            if i==0 and j<6:return 'chalk' if bow else 'blaze'
            return shade if i in (4,5,6) else coat
        sections('Face',rings,coat,blaze)
        for s in (-1,1):
            lathe('Ear',[(1.327,.043,.041,s*.064,-.73),
                  (1.406,.036,.045,s*.08,-.738),(1.487,.004,.005,s*.109,-.758)],
                  coat,5,lambda j,i:shade if i==0 else coat,phase=.5)
            pin('Dark eye',(s*.085,-.874,1.281),(s*.114,-.891,1.284),.019,'coal',7,.014)
            pin('Nostril',(s*.054,-1.008,1.073),(s*.073,-1.021,1.069),.012,'coal',6)
            sweep('Headstall',[((s*.063,-.724,1.367),.013),
                  ((s*.121,-.797,1.293),.016),((s*.088,-.931,1.134),.015)],leather,6)
            pin('Bridle ring',(s*.078,-.931,1.136),(s*.11,-.931,1.136),.023,'brass',8)
        lathe('Nose band',[(1.114,.095,.107,0,-.945),(1.15,.09,.103,0,-.928)],leather,10)
        sweep('Forelock',[((-.011,-.721,1.366),.049),((.004,-.813,1.393),.051),
             ((.034,-.907,1.329),.015)],'silver mane' if bow else 'chestnut mane',6)
    return [turn @ V((s*.1,-.931,1.136)) for s in (-1,1)]


def carriage(bow,ride=None):
    with pose(scale(1.27,2.052,1)):plinth()
    barrel(bow)
    horse_hair(bow)
    bits=horse_head(bow)
    harness(bow)
    cart(bow)
    reins(bits,(ride or driver)(bow))

def chariot():
    begin('chariot')
    carriage(False)

def chariotArcher():
    begin('chariotArcher')
    carriage(True)

def harness(bow):
    cloth='jade' if bow else 'red ochre'
    edge='fir' if bow else 'turnback'
    rings=[]
    for z,w,d in [(.81,.185,.212),(.839,.196,.223),(.91,.192,.226),
                  (.936,.189,.224),(.951,.176,.215)]:
        rings.append([(w*sin(a),-.533-d*cos(a),z-.087*cos(a)-.037*max(0,cos(a))**4)
                      for a in [pi*i/6 for i in range(12)]])
    sections('Dyed collar',rings,cloth,[edge,cloth,'wheat',edge])
    # The blanket folds over the spine and ends in a low centre point.
    rows=[]
    for y,b,z in [(-.4,.7,1.02),(-.318,.647,1.011),(-.218,.58,1.002),
                  (-.111,.658,1.002),(-.065,.698,1.002)]:
        half=[(.192,b),(.197,b+.028),(.193,b+.053),(.187,.817),
              (.159,.919),(.103,z-.018),(.046,z)]
        rows.append([(x,y,h) for x,h in half]+[(-x,y,h) for x,h in reversed(half)])
    fabric('Saddlecloth',rows,lambda j,i:(-.017*cos(i*pi/13),0,-.02*sin(i*pi/13)),
           'red ochre',lambda j,i:'wheat' if i in (1,11) else
           'turnback' if i in (0,12) else 'red ochre',inside='turnback')
    for s in (-1,1):
        pin('Shaft',(s*.219,-.534,.669),(s*.213,.478,.474),.023,'thong',7,.03)
        sweep('Breast strap',[((0,-.731,.717),.021),((s*.136,-.677,.705),.022),
              ((s*.213,-.526,.665),.028),((s*.201,-.335,.832),.023),
              ((s*.164,-.319,.91),.018)],'thong',6,ref=(0,0,1))
        pin('Roundel',(s*.187,-.525,.664),(s*.246,-.525,.664),.046,'brass',9,.042)
        pin('Rivet',(s*.239,-.525,.664),(s*.257,-.525,.664),.021,'bronze',7)

AXLE=.461
WHEEL=.528

def wheel(s,bow):
    centre=V((s*.339,WHEEL,AXLE))
    profile=[(-.032,.263),(-.04,.27),(-.04,.3),(-.032,.314),
             (.032,.314),(.04,.3),(.04,.27),(.032,.263)]
    points=[];faces=[];colors=[]
    # Make the rim hollow all the way through, even in the board view.
    for i in range(20):
        a=pi*i/10
        points.extend([centre+V((x,r*sin(a),-r*cos(a))) for x,r in profile])
        for j,color in enumerate(['hazel','rim','walnut','shoe','walnut','rim','hazel','thong']):
            k=(j+1)%8
            m=i*8
            n=(i+1)%20*8
            faces.append((m+j,m+k,n+k,n+j))
            colors.append(color)
    solid('Wheel rim',points,faces,colors)
    count=3 if bow else 4
    for i in range(count):
        a=i*pi/count+.2
        d=V((0,.278*sin(a),.278*cos(a)))
        pin('Spoke',centre-d,centre+d,.021 if bow else .018,'maple',5)
    with pose(M.Translation(centre) @ rot('Y',90*s)):
        lathe('Hub',[(-.058,.067,.067),(0,.077,.077),(.046,.083,.083),
              (.057,.072,.072),(.069,.064,.064),(.079,.036,.036)],'brass',10,
              ['hazel','walnut','brass','bronze','gold'])

def cart(bow):
    for s in [-1,1]:wheel(s,bow)
    pin('Axle',(-.372,WHEEL,AXLE),(.372,WHEEL,AXLE),.046,'walnut',9)
    plan=[(-.259,.769),(-.268,.507),(-.264,.327),(-.197,.22),
          (-.1,.175),(0,.164),(.1,.175),(.197,.22),(.264,.327),(.268,.507),(.259,.769)]
    panel('Deck',[(x,y,.489) for x,y in plan],(0,0,.07),'cedar','walnut')
    height=[.598,.737,.869,.931,.96,.97] if bow else [.626,.828,.961,1.012,1.041,1.053]
    rows=[]
    for u in [0,.09,.78,.88,.958,1]:
        row=[]
        for i,(x,y) in enumerate(plan):
            top=height[5-abs(i-5)]
            z=.547+u*(top-.547)
            row.append((x*(1+.051*u),y-u*.012,z))
        rows.append(row)
    def lining(j,i):
        a=(i-5)*.485
        a=max(-pi/2,min(pi/2,a))
        return (-.029*sin(a),.029*cos(a),0)
    wall='fir' if bow else 'turnback'
    fabric('Curved chariot',rows,lining,wall,['thong',wall,'wheat',wall,'maple'],inside='hazel')
    for s in (-1,1):
        pin('Stanchion',(s*.262,.318,.524),(s*.28,.313,height[2]),.019,'maple',7)
        if bow:
            # Raised open side rail on the light car.
            sweep('Open rail',[((s*.272,.315,.86),.016),((s*.275,.43,.865),.018),
                  ((s*.268,.68,.817),.018),((s*.258,.745,.602),.018)],'maple',7)
        else:
            # Pick up the four-point field of the Spearman's painted shield.
            with pose(shift(s*.288,.366,.946) @ rot('Z',s*76-31)
                      @ rot('Y',10) @ rot('X',12) @ scale(.523,.523,.523)
                      @ shift(-.403,.313,-.924)):
                shield()


def driver_coat(bow):
    # A slightly staggered stance under a belted knee-length coat.
    for s in (-1,1):
        shod(s,(s*.14,s*.051),s*17,'umber','shoe',False,True)
    court.tunic('red ochre' if bow else 'jade',.559,.273,'turnback' if bow else 'wheat',
                slant=.022,drift=-.012)
    belt(-4 if bow else 4)
    lathe('Nape',[(1.391,.081,.074),(1.539,.071,.07,0,-.013),
          (1.627,.062,.071,0,-.023)],'skin',9)
    if bow:
        # The reeds peek out on the opposite side to the bow.
        with pose(shift(-.113,.138,1.112) @ rot('Y',-13) @
                  scale(.887,.914,.899) @ shift(.049,-.196,-1.082)):
            quiver()
        strap([(-.164,.037,1.472),(-.145,-.138,1.39),(-.056,-.188,1.278),
               (.063,-.193,1.149),(.169,-.135,1.047)],.019)
        wrap('jade','fir',1.273,1.386,.295,slope=-.019,skew=.107)
        hood(False,-11)
    else:
        strap([(.142,.111,1.415),(.191,-.085,1.436),(.14,-.168,1.308),
               (.054,-.193,1.191),(-.051,-.181,1.068),(-.164,-.124,.975)])
        wrap('red ochre','turnback',1.298,1.419,.267,slope=.011,skew=-.173)
        helm(True)
        rows=[]
        for t,w,d,h in [(0,.132,.102,1.512),(.15,.223,.181,1.402),
                       (.45,.259,.261,1.102),(.82,.303,.39,.897),(1,.32,.456,.76)]:
            row=[]
            for i in range(11):
                v=i/5-1
                row.append((w*v+.049*t*t,d-.054*v*v+(.021 if i%2 else -.015)*t,
                           h+t*(.087*v+.041*v*v+.02*sin(v*6))))
            rows.append(row)
        fabric('Windblown cloak',rows,(0,-.021,.003),'red ochre',inside='turnback')

def archer_bow(h):
    with pose(M.Translation(h) @ rot('Z',17) @ rot('Y',7) @ rot('X',-4)):
        for s in (-1,1):
            sweep('Bow',[((x,0,s*z),r,r*.832) for x,z,r in [
                (0,0,.029),(.007,.108,.037),(-.012,.261,.032),
                (-.095,.439,.027),(-.218,.586,.018),(-.227,.649,.011)]],
                'maple',7,['thong','maple','maple','maple','wheat'])
        pin('String',(-.223,0,-.618),(-.223,0,.618),.0056,'linen',5)

def driver(bow):
    placement=shift(0,.533,.557) @ rot('Z',32 if bow else 15) @ scale(.757,.757,.757) @ shift(0,0,-.148)
    with pose(placement):
        driver_coat(bow)
        s=-1 if bow else 1
        cloth='red ochre' if bow else 'jade'
        edge='turnback' if bow else 'wheat'
        with pose(shift(-s*.009,0,-.055) @ about((0,0,1.495),scale(1,.916,.822))):
            short_sleeve(s,(s*.282,-.081,1.204),cloth,edge,.094)
        hand=arm(s,(s*.295,-.12,1.117),(s*.171,-.404,1.195),'russet',True)
        palm(hand,13*s,s,'glove',-28)
        if bow:
            with pose(shift(-.036,0,-.082) @ about((0,0,1.495),scale(1,.898,.736))):
                short_sleeve(1,(.388,-.041,1.175),cloth,edge,.091)
            palm_bow=arm(1,(.388,-.06,1.16),(.624,-.192,1.289),'russet',True,guard_end=.665)
            palm(palm_bow,12,1)
            archer_bow(palm_bow)
        else:
            court.raised_sleeve(False)
            grip=arm(-1,(-.317,-.083,1.12),(-.436,-.195,1.257),'russet')
            palm(grip,-7,-1)
            with pose(about(grip,rot('Y',-9) @ rot('X',-4) @ scale(.81,.81,1.058))):
                court.spear(grip)
    return placement @ hand

def reins(bits,hand):
    for s,bit in zip((-1,1),bits):
        sweep('Rein',[(bit,.012),((s*.167,-.697,1.045),.011),
              ((s*.193,-.394,1.017),.011),((s*.188,-.172,1.044),.011),
              ((s*.158,-.027,1.085),.011),((s*.136,.042,1.124),.011),
              (hand+V((.009*s,0,.002)),.013)],'thong',5,ref=(0,0,1))
