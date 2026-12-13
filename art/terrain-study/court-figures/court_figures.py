"""Civilians, the three religious pieces, five Great People and the siege train."""
from math import sin,cos,pi
from carving import (V,M,begin,plinth,pose,shift,rot,about,lathe,panel,pin,
                     sweep,fabric,sections)
import woven_figures as woven
import tailored_figures as court
import procession as team
from travellers_figures import worker as traveller_worker,settler,shawl,hood,alternate_inks
from court_kit import outfit,hand,cape,blade
from draped_figures import scale

height=2.7
unit=1.83
aim=1.198
views=dict(worker=31,settler=-8,trader=-48,rihlaCaravan=-55,
           prophet=-12,apostle=12,inquisitor=-12,greatPerson=11,
           greatPersonArtist=-17,greatPersonEngineer=-5,greatPersonMerchant=19,greatPersonGeneral=-8,
           catapult=-58,trebuchet=-64,hwacha=-44,basilisk=-54)
ranks={k:list(views)[4*i:4*i+4] for i,k in enumerate(['civilians','faith','laurels','siege'])}
layout=list(ranks.values())

def worker():
    traveller_worker(ready=True)

def block(name,x,y,z,w,d,h,mat,edge=None):
    panel(name,[(x+a*w,y+b*d,z-h) for a,b in [(-1,-1),(-1,1),(1,1),(1,-1)]],
          (0,0,2*h),mat,edge)

def disc(p,r=.107,mat='gilt edge',trim='bright brass'):
    with pose(M.Translation(V(p)) @ rot('X',90)):
        lathe('Seal',[(-.027,.9*r,.9*r),(-.019,r,r),(.019,r,r),(.026,.94*r,.94*r),
             (.032,.73*r,.73*r),(.048,.44*r,.44*r)],mat,12,[mat,trim,mat,trim,mat])

def tome(p,colour):
    with pose(M.Translation(p) @ rot('Z',16) @ rot('Y',10)):
        block('Page edges',0,-.096,.051,.122,.053,.166,'parchment')
        for y in [-.15,-.042]:block('Book cover',0,y,.051,.134,.014,.185,colour)
        block('Bound spine',.124,-.099,.051,.018,.075,.185,colour)
        block('Clasp',0,-.167,.053,.136,.006,.014,'old brass')
        disc((0,-.162,.05),.041)

def staff(p,kind):
    with pose(M.Translation(p) @ rot('Y',-5)):
        lathe('Staff',[(.152-p.z,.031,.032),(.218-p.z,.029,.029),
              (.711,.028,.028),(.737,.061,.061),(.792,.041,.041)],'bark',9,
              ['old brass','calfskin' if kind!=1 else 'field','old brass','gilt edge'])
        if kind==0:
            for j in range(8):
                with pose(shift(0,0,.896) @ rot('Y',45*j)):
                    lathe('Sun ray',[(.072,.025,.025),(.123,.035,.035),(.194,.004,.004)],
                          'bright brass',6)
            disc((0,0,.896),.127,'old brass')
        elif kind==1:
            sweep('Crook',[((x,0,z),r) for x,z,r in [
                (0,.769,.041),(0,.927,.037),(.052,1.019,.034),(.158,1.029,.032),
                (.221,.963,.031),(.198,.887,.024),(.129,.878,.017)]],'bright brass',8)
        else:
            lathe('Lozenge',[(.767,.029,.029),(.907,.107,.085),(1.069,.008,.008)],'old brass',4)
            disc((0,-.062,.907),.055,'device')

def faith(key,kind):
    skin=['honey','ochre','clay flesh'][kind]
    colour='device' if kind!=1 else 'field'
    trim='field' if kind!=1 else 'device'
    outfit(key,skin,hem=.229,width=.32,body=colour,boots=True)
    woven.shoulders(colour,True)
    shawl(trim,cloak=.297,pinch=.76,hooded=kind==2)
    if kind==2:hood(skin,-6)
    else:
        with pose(shift(0,-.012) @ rot('Z',-6)):
            woven.blank_face(skin)
            high=2.031 if not kind else 1.908
            lathe('Mitre',[(1.686,.151,.169,0,-.029),(1.726,.157,.176,0,-.027),
                 (1.842,.164,.16,0,-.024),(high,.024,.108,0,-.014)],
                 trim,10,['old brass',trim,trim])
            fabric('Mitre seam',[[(-w,y,z),(w,y,z)] for w,y,z in [
                   (.02,-.214,1.703),(.017,-.195,1.842),(.009,-.129,high)]],
                   (0,.038,0),'gilt edge')
    for s in [-1,1]:
        fabric('Stole',[[(s*(x+f*.038),y,z) for f in (-1,1)] for x,y,z in [
               (.143,-.126,1.398),(.097,-.214,1.221),(.102,-.196,1.058),
               (.123,-.217,.773),(.133,-.253,.376),(.131,-.257,.337),(.139,-.261,.308)]],
               (0,.04,0),trim,[trim,trim,trim,trim,'gilt edge',trim])
    p=hand(-1,(-.319,-.031,1.101),(-.416,-.214,1.188),colour,skin,band=trim)
    staff(p,kind)
    q=hand(1,(.321,.019,1.029),(.215,-.234,1.041),colour,skin,band=trim)
    tome(q,'cordovan' if kind!=2 else 'gunmetal')

def prophet():faith('prophet',0)
def apostle():faith('apostle',1)
def inquisitor():faith('inquisitor',2)

def laurel(skin,grey=False):
    with pose(shift(0,-.022) @ rot('Z',-9)):
        woven.blank_face(skin)
        lathe('Hair',[(1.697,.128,.147,0,-.016),(1.766,.145,.151,0,-.016),
              (1.823,.097,.12),(1.854,.048,.062)],'mouse' if grey else 'braid',10)
        lathe('Fillet',[(1.729,.149,.161,0,-.018),(1.749,.152,.163,0,-.016)],
              'gilt edge',14)
        for s in (-1,1):
            for i in range(5):
                a=s*(.336+.438*i)
                with pose(rot('Z',a*180/pi) @ shift(0,-.155,1.734) @ rot('Y',-31*s)):
                    lathe('Bay leaf',[(-.011,.016,.014),(.048,.043,.025),
                          (.131-.011*i,.006,.006)],'bright brass',5,['old brass','bright brass'])

def person(key,k):
    skin=['honey','clay flesh','ochre','cocoa','honey'][k]
    outfit(key,skin,hem=[.302,.439,.566,.39,.655][k],body='device',boots=True,guard='pewter' if k==4 else None)
    woven.shoulders('device')
    shawl('field',pinch=-.934,cloak=.423 if k!=4 else .607)
    laurel(skin,k in [0,3])
    court.strap([(-.17,-.146,1.427),(-.106,-.19,1.312),(-.033,-.211,1.235),
                (.117,-.184,1.126),(.189,-.117,1.023)],.053,'field')
    p=hand(-1,(-.321,-.005,1.071),(-.402,-.236,1.132),'device',skin,band='gilt edge')
    q=hand(1,(.336,-.024,1.073),(.216,-.233,1.048),'device',skin,band='gilt edge')
    if k==0:
        tome(q,'old brass')
        with pose(M.Translation(p) @ rot('Y',-14)):
            block('Scroll',0,-.069,.061,.173,.015,.224,'milk')
            for z in [-.167,.284]:
                pin('Roll',(-.207,-.083,z),(.207,-.083,z),.038,'parchment',10)
            for i in range(3):
                block('Line',0,-.085,.074+i*.041,.11-i*.008,.006,.008,'rawhide')
    if k==1:
        with pose(M.Translation(p) @ rot('Y',-9)):
            for s in (-1,1):
                sweep('Lyre',[((x*s,0,z),r) for x,z,r in [(0,.027,.061),
                    (.121,.081,.046),(.169,.21,.035),(.163,.382,.028),(.204,.469,.033)]],
                    'gilt edge',8)
            pin('Cross rail',(-.175,0,.38),(.175,0,.38),.026,'old brass')
            for i in range(-2,3):pin('String',(i*.03,0,.042),(i*.03,0,.382),.007,'parchment',5)
    if k==2:
        with pose(M.Translation(p) @ rot('Y',6)):
            for s in (-1,1):
                pin('Divider',(0,0,.114),(s*.177,0,-.325),.041,'old brass',6,.008)
            disc((0,0,.123),.058)
        court.charter(q)
    if k==3:
        disc(p+V((0,-.081,.076)),.161)
        court.wallet(.134,-.18,.946,14,1.145)
    if k==4:
        blade(p,-18,.529)
        pin('Baton',q+V((-.194,0,-.079)),q+V((.283,0,.104)),.039,'old brass',9)

def greatPerson():person('greatPerson',0)
def greatPersonArtist():person('greatPersonArtist',1)
def greatPersonEngineer():person('greatPersonEngineer',2)
def greatPersonMerchant():person('greatPersonMerchant',3)
def greatPersonGeneral():person('greatPersonGeneral',4)

def wheels(key,count=2):
    begin(key)
    with pose(scale(1.166,1.615,1)):plinth()
    for y in ((-.36,.366) if count==2 else (0,)):
        for s in [-1,1]:
            with pose(shift(.394*s,y,.402) @ scale(.811,.811,.811) @ shift(-s*.339,-team.WHEEL,-team.AXLE)):
                team.wheel(s,False)
        pin('Axle',(-.41,y,.402),(.41,y,.402),.044,'shoe',8)
    block('Platform',0,0,.487,.334,.576,.057,'hazel','walnut')
    block('Piping',0,0,.543,.344,.582,.019,'old brass')

def caravan(key,special):
    wheels(key)
    ink,trim=('device','field') if special else ('field','device')
    block('Body',0,.014,.692,.316,.54,.16,trim,ink)
    block('Rail',0,0,.763,.343,.559,.035,'walnut')
    block('Step',0,-.563,.616,.272,.147,.034,'hazel')
    for s in [-1,1]:
        for y in [-.494,0,.505]:
            block('Upright',s*.305,y,.711,.04,.031,.169,'hazel')
        if special:
            for y in (-.335,.233):
                block('Pannier',s*.335,y,.821,.088,.163,.145,'buckskin','calfskin')
                block('Flap',s*.358,y,.943,.103,.171,.045,'hazel')
                block('Tie',s*.429,y,.841,.017,.023,.137,'shoe')
    rows=[]
    for j in range(11):
        y=-.559+j*.111
        stretch=.032*sin(pi*j/4)**2
        rows.append([((.349-stretch)*cos(i*pi/10),y,.832+(.557-stretch)*sin(i*pi/10)) for i in range(11)])
    fabric('Wagon tilt',rows,lambda j,i:(-.043*cos(i*pi/10),0,-.052*sin(i*pi/10)),
           ink,lambda j,i:trim if j in (0,5,9) else ink)
    for y in [-.494,.516]:
        block('Canvas screen',0,y,.966,.271,.017,.181,'bark cloth')
        lathe('Cargo',[(1.062,.222,.034,0,y),(1.199,.158,.036,0,y),(1.33,.053,.024,0,y)],
              'buckskin',9)
    if special:
        pin('Rolled carpet',(-.297,-.181,1.42),(.295,-.181,1.42),.096,'sienna',10)
        for x in [-.201,.151]:pin('Band',(x,-.181,1.42),(x+.053,-.181,1.42),.103,'old brass',10)
        pin('Banner',(0,.227,1.334),(0,.227,1.959),.021,'hazel')
        panel('Pennant',[(0,.227,1.924),(0,.603,1.809),(0,.227,1.703)],(.026,0,0),'field')

def trader():caravan('trader',False)
def rihlaCaravan():caravan('rihlaCaravan',True)

def catapult():
    wheels('catapult')
    for s in (-1,1):
        block('Tower',s*.238,-.25,.872,.058,.068,.334,'hazel','calfskin')
        pin('Timber',(s*.238,.21,.556),(s*.238,-.25,1.035),.067,'maple',5)
    pin('Trim',(-.321,-.25,1.16),(.321,-.25,1.16),.073,'device',8)
    pin('Rod',(-.314,-.127,.623),(.314,-.127,.623),.089,'old brass')
    pin('Carved handle',(0,-.132,.61),(0,.531,1.484),.069,'maple',7)
    with pose(shift(0,.517,1.463) @ rot('X',31)):
        lathe('Cup',[(-.134,.076,.082),(-.042,.189,.198),(.028,.21,.209),
              (.061,.212,.216)],'device',10,['walnut','device','field'])
        lathe('Stone',[(0,.126,.123),(.096,.143,.151),(.183,.103,.105),
              (.223,.048,.058)],'gunmetal',8)
    block('Cloth',0,-.569,.673,.246,.026,.114,'device')
    disc((0,-.601,.674),.071)

def trebuchet():
    wheels('trebuchet')
    for s in [-1,1]:
        for a in [-1,1]:
            pin('Frame',(s*.26,a*.518,.556),(s*.21,-.023,1.447),.078,
                'hazel' if a>0 else 'maple',5)
        block('Cross brace',s*.244,.019,.733,.03,.418,.048,'device')
    pin('Crosspiece',(-.33,-.023,1.421),(.33,-.023,1.421),.074,'old brass')
    pin('Arm',(0,-.456,1.09),(0,.841,2.105),.064,'walnut')
    block('Counterweight',0,-.466,.97,.174,.141,.171,'field','device')
    block('Belt',0,-.468,.97,.18,.146,.041,'old brass')
    for s in [-1,1]:
        pin('Line',(0,.838,2.099),(s*.089,.712,1.319),.013,'rawhide',6)
    lathe('Cradle',[(1.204,.067,.068,0,.709),(1.318,.119,.111,0,.711),
          (1.411,.051,.062,0,.713)],'shoe',8,['shoe','cold steel'])

def hwacha():
    wheels('hwacha',1)
    for s in [-1,1]:
        block('Painted side',s*.269,0,.723,.052,.28,.175,'device')
    with pose(shift(0,0,1.07) @ rot('X',-31)):
        block('Scarlet rack',0,0,0,.386,.198,.34,'calfskin','sienna')
        for z in [-.344,.345]:block('Trim',0,0,z,.414,.23,.037,'old brass')
        for i in range(-2,3):
            for j in [-1,0,1]:
                x,z=i*.141,j*.196
                pin('Painted reed',(x,.459,z),(x,-.313,z),.037,'old brass',6)
                pin('Tip',(x,-.311,z),(x,-.434,z),.054,'gunmetal',6,.004)
                pin('Feather',(x,.348,z),(x,.476,z),.056,'field',6,.043)

def basilisk():
    wheels('basilisk',1)
    for s in [-1,1]:
        block('Cheek',s*.205,-.076,.672,.074,.391,.156,'device')
        disc((s*.205,-.471,.685),.061)
    with pose(shift(0,0,.917) @ rot('X',69)):
        lathe('Bell silhouette',[(-.504,.073,.073),(-.423,.226,.226),(-.354,.246,.246),
             (-.272,.233,.233),(.407,.161,.161),(.531,.192,.192),(.622,.199,.199),
             (.636,.131,.131)],'gunmetal',12,
             ['pewter','old brass','old brass','gunmetal','gunmetal','old brass','cold steel'],
             caps=('gunmetal','shadow'))
        lathe('Stripe',[(.022,.21,.21),(.071,.208,.208)],'field',12)
