"""The spear, bow and scouting pieces of the court set."""
from math import pi,sin,cos
from carving import V,M,pose,shift,rot,about,pin,lathe,panel,fabric,sections,sweep,pigments,pieces
import woven_figures as woven
import bronze_figures as bronze
import tailored_figures as court
from travellers_figures import spearman, hood, shawl, alternate_inks
from court_kit import outfit,hand,helmet,cape,pauldrons,cuirass,roundel,shield_frame,handle,boss
from draped_figures import scale

height=2.86
aim=1.298
views=dict(spearman=-13,phalanx=-17,spearWall=-8,pikeman=10,archer=13,bowman=-9,
           compositeBowman=8,crossbowman=11,sparabara=-14,slinger=-8,qinCrossbowman=-13,scout=14)
ranks=dict(polearms=list(views)[:4],bows=list(views)[4:8],skirmishers=list(views)[8:])
layout=[list(views)[:4]+['sparabara','scout'],list(views)[4:8]+['slinger','qinCrossbowman']]

def spear(p,top,tilt=-5,flag=False):
    with pose(M.Translation(p) @ rot('Y',tilt) @ rot('Z',12)):
        z=top-p.z
        lathe('Staff',[(.156-p.z,.032,.032),(.217-p.z,.027,.027),(z-.225,.026,.026),
             (z-.18,.043,.043),(z-.141,.037,.037)],'bark',8,['old brass','bark','old brass','bright brass'])
        lathe('Point',[(z-.184,.018,.017),(z-.122,.052,.044),(z,.004,.004)],'tin',4,
              lambda j,i:'silver' if i==0 else 'pewter')
        if flag:
            fabric('Forked silk',[[(x,y,z+dz-0.291) for dz in (a,b,c)]
                  for x,y,a,b,c in [(0,0,.085,.004,-.079),(.124,-.018,.096,.006,-.077),
                    (.235,.02,.047,-.035,-.113),(.419,.049,.063,-.017,-.09)]],
                    (0,.018,0),'device',['old brass','field','device'])

def high_shield(p,reed=False):
    with pose(shield_frame(p,29)):
        handle()
        if reed:
            for i in range(-5,6):
                u=i/5
                x=.055*i
                pin('Wicker',(x,.064*u*u,-.472),(x,.064*u*u,.45+.031*(1-u*u)),
                    .037,'reed' if i%2 else 'buckskin',7)
            for z in (-.427,-.294,.319,.424):
                rows=[[(.309*u,.064*u*u-.048,z+v) for v in (-.035,.035)] for u in (-1,-.6,0,.6,1)]
                fabric('Bound edge',rows,(0,.04,0),'device' if abs(z)>.4 else 'field')
            with pose(shift(0,-.03,0) @ rot('X',90)):boss(.106)
        else:
            for j,(w,d,ink) in enumerate([(.304,.534,'old brass'),(.282,.505,'device')]):
                rows=[]
                for t,u in [(1,.26),(.92,.79),(.73,1),(-.184,.938),(-.7,.71),(-1,.11)]:
                    rows.append([(v*w*u,.103*v*v*u*u-.034*j,t*d) for v in (-1,-.6,0,.6,1)])
                fabric('High kite',rows,(0,.048,0),ink)
            panel('Ivory stripe',[(-.044,-.046,.483),(.044,-.046,.483),(.043,-.046,.15),
                  (.01,-.046,-.474),(-.01,-.046,-.474),(-.043,-.046,.15)],(0,.024,0),'field')
            with pose(shift(0,-.039,.14) @ rot('X',90)):boss(.098)

def pole(key,kind):
    skin='ochre' if kind!=3 else 'cocoa'
    outfit(key,skin,body='field' if kind in (0,3) else 'device',boots=kind>0,
           guard=['burnished','gunmetal','pewter',None][kind],hem=[.61,.539,.584,.411][kind])
    if kind==3:
        woven.shoulders('field')
        shawl('device',pinch=-.66,cloak=.671)
        hood(skin,-6)
        court.wrap('device','wool recess',1.337,1.423,.224)
    else:
        cape('device' if kind==0 else 'field',.535,.075)
        cuirass(['burnished','gunmetal','cold steel'][kind],'gilt edge',stepped=kind==1)
        if kind:pauldrons('cold steel','tin',2)
        court.wrap('device' if kind!=1 else 'field','fold',1.398,1.49,.218)
        helmet(skin,-9,['oiled bronze','cold steel','pewter'][kind],
               'bright brass' if not kind else 'tin',style=['open','legion','slit'][kind],
               crest='device' if not kind else None)
    p=hand(-1,(-.323,-.071,1.113),(-.43,-.209,1.23),skin if kind==0 else 'cordovan',skin,
           bracer='pewter' if kind==2 else 'calfskin')
    spear(p,[2.455,2.391,2.589,2.328][kind],[-9,-3,-5,-7][kind],kind==2)
    q=hand(1,(.289,.024,1.115),(.344,-.247,1.031),skin)
    if kind==0:roundel(q,.422,34,colour='device',trim='field',design='petals')
    elif kind==2:roundel(q,.225,36,colour='field',design='rim',trim='device')
    else:high_shield(q,kind==3)

def phalanx():pole('phalanx',0)
def spearWall():pole('spearWall',1)
def pikeman():pole('pikeman',2)
def sparabara():pole('sparabara',3)

def quiver(key):
    with pose(shift(-.042,.203,1.092) @ scale(.861,.829,.779) @ shift(.049,-.196,-1.082)):
        court.quiver()
    for obj in pieces[key][-8:]:
        for i,mat in enumerate(obj.data.materials):
            if mat.name=='vermilion':obj.data.materials[i]=pigments['device']

def bow(p,recurved=False,side=-1):
    arc=[(0,0,.036),(-.016,.119,.034),(.02,.246,.035),(.135,.385,.029),
         (.132,.476,.026),(.075,.564,.012)] if recurved else [
         (0,0,.032),(.014,.129,.031),(.041,.268,.03),(.086,.466,.024),(.176,.632,.02),(.249,.749,.009)]
    with pose(M.Translation(p) @ rot('Y',6*side)):
        for s in [-1,1]:
            sweep('Bow',[((-x*side,0,s*z),r) for x,z,r in arc],'maple',7,
                  ['shoe','bright brass','cordovan' if recurved else 'maple','maple','milk'])
        x,z,_=arc[-2 if recurved else -1]
        pin('String',(-x*side,0,-z),(-x*side,0,z),.005,'linen',5)

def cross(p,tilt=10):
    with pose(M.Translation(p) @ rot('Y',tilt) @ rot('Z',-21)):
        pin('Carved crossbow',(-.481,0,0),(.494,0,0),.053,'maple',8,.036)
        pin('Dark spine',(-.23,0,.027),(.527,0,.027),.03,'gunmetal')
        with pose(shift(.343,0,0) @ rot('X',-38)):
            for s in (-1,1):
                sweep('Cross curve',[((x,s*y,0),r) for x,y,r in [
                    (0,0,.042),(.018,.167,.036),(-.039,.286,.026),(-.157,.41,.018)]],
                    'cold steel',7,['gilt edge','cold steel','pewter'],ref=(0,0,1))
                pin('Cord',(-.157,s*.41,0),(-.428,0,.042),.008,'parchment',5)


def marksman(key,kind):
    skin=['clay flesh','honey','ochre','honey'][kind]
    outfit(key,skin,body='device' if kind in (0,2) else 'field',boots=True,
           legs='warm grey',hem=[.457,.558,.533,.428][kind])
    if kind==0:
        woven.shoulders('device')
        shawl('field',pinch=.617)
        woven.hood(skin,True,-10)
    elif kind==1:
        woven.shoulders('field')
        cuirass('cordovan','old brass',stepped=True)
        with pose(scale(1,1.182,1)):
            court.wrap('device','shade',1.363,1.474,.218)
        helmet(skin,6,'oiled bronze','bright brass')
    elif kind==2:
        pauldrons('pewter','tin')
        cuirass('pewter','tin')
        court.wrap('field','fold',1.415,1.51,.217)
        helmet(skin,-12,'pewter','tin',style='legion')
        cape('device',.571)
    else:
        woven.shoulders('device')
        cuirass('gunmetal','old brass',stepped=True)
        court.wrap('device','wool recess',1.419,1.482,.214)
        with pose(shift(0,-.023) @ rot('Z',15)):
            woven.blank_face(skin)
            lathe('Bound hair',[(1.699,.14,.151,0,-.022),(1.758,.141,.153,0,-.024),
                  (1.824,.102,.109,0,.003),(1.851,.046,.051,0,.015)],'charcoal',10,
                  ['device','charcoal','charcoal'])
            lathe('Topknot',[(1.818,.049,.05,0,.011),(1.861,.058,.06,0,.031),
                  (1.895,.085,.074,0,.042),(1.941,.073,.077,0,.057),
                  (1.964,.029,.05,0,.052)],'charcoal',9,['gilt edge','charcoal','charcoal','charcoal'])
    quiver(key)
    court.wallet(.165,-.137,.939,21,.84)
    if kind<2:
        s=1 if not kind else -1
        p=hand(s,(s*.304,-.071,1.093),(s*.413,-.246,1.149),'cordovan',skin,band='old brass')
        bow(p,kind==1,s)
        hand(-s,(-s*.33,-.028,1.07),(-s*.119,-.283,1.054),'cordovan',skin,band='device')
    else:
        tilt=15 if kind==2 else -28
        p=V((-.019,-.348,1.103))
        axis=rot('Y',tilt) @ rot('Z',-21)
        for s in [-1,1]:
            q=p+axis.to_3x3() @ V((.208*s,0,0))
            hand(s,(s*.328,-.05,1.119),q,'cordovan',skin,band='old brass')
        cross(p,tilt)

def bowman():marksman('bowman',0)
def compositeBowman():marksman('compositeBowman',1)
def crossbowman():marksman('crossbowman',2)
def qinCrossbowman():marksman('qinCrossbowman',3)

def archer():
    """Ancient Slinger. The export key follows the saved unit ID."""
    skin='clay flesh'
    outfit('archer',skin,hem=.63,width=.293,slope=.042,
           left=(-.168,-.05,-18),right=(.178,.059,18))
    woven.shoulders('field',raised=True)
    bronze.head(skin,'bound',-12)
    court.wrap('device','shade',1.368,1.477,.203,slope=-.082)
    court.wallet(-.196,-.146,.953,-23,1.14)
    court.strap([(.135,-.129,1.402),(.086,-.18,1.314),(.01,-.202,1.216),
                 (-.114,-.189,1.096),(-.181,-.16,1.013)],.034,direction=-1)
    hand(-1,(-.323,.013,1.1),(-.238,-.202,1.022),skin)
    p=hand(1,(.34,-.041,1.117),(.534,-.211,1.39),skin,band='device')
    # A loose teardrop silhouette leaves daylight between the loop and tunic.
    for side in (-1,1):
        sweep('Loop',[(p,.022),((.562+side*.076,-.225,1.206),.021),
              ((.568+side*.105,-.226,1.013),.023),
              ((.562+side*.081,-.228,.936),.025)],'cordovan',6)
    lathe('Leather pocket',[(.855,.053,.032,.562,-.228),
          (.901,.099,.047,.562,-.228),(.958,.113,.049,.562,-.228),
          (.979,.091,.043,.562,-.228)],'calfskin',9,['cordovan','calfskin','buckskin'])

def slinger():
    """Pachacuti's Highland Slinger."""
    skin='ochre'
    outfit('slinger',skin,hem=.613)
    woven.shoulders('field')
    court.wrap('device','shade',1.323,1.469,.232,slope=.082)
    woven.blank_face(skin)
    lathe('Head cloth',[(1.701,.133,.149,0,-.026),(1.767,.144,.157,0,-.026),
          (1.818,.117,.13,0,-.015),(1.835,.063,.067)],'device',10,['device','linen','linen'])
    court.wallet(.178,-.14,.963,25,1.21)
    hand(1,(.316,-.008,1.096),(.252,-.183,.969),skin)
    p=hand(-1,(-.338,-.048,1.091),(-.504,-.166,1.31),skin,band='russet')
    for s in [-1,1]:
        sweep('Hanging sling',[(p,.015),((-.479+s*.061,-.162,1.05),.014),
              ((-.481+s*.066,-.171,.848),.014),((-.486+s*.048,-.168,.739),.016)],'bark',6)
    lathe('Sling pocket',[(.673,.052,.037,-.486,-.169),(.748,.081,.054,-.486,-.167),
          (.795,.052,.036,-.486,-.168)],'calfskin',8)

def scout():
    skin='clay flesh'
    outfit('scout',skin,boots=True,body='field',hem=.62,legs='cordovan')
    woven.shoulders('field')
    shawl('device',pinch=.42,hooded=True,cloak=.398)
    hood(skin,18)
    court.wallet(.16,-.151,.94,12,1.087)
    court.strap([(-.082,-.171,1.278),(.044,-.204,1.141),(.162,-.141,1.033)],.026)
    hand(-1,(-.317,.022,1.097),(-.369,-.17,.876),'calfskin',skin,band='device')
    p=hand(1,(.325,-.041,1.101),(.426,-.261,1.21),'calfskin',skin,band='device')
    sweep('Walking stick',[((.314,-.234,.142),.029),((.389,-.244,1.002),.034),
          (p,.036),((.45,-.25,1.46),.047),((.514,-.243,1.536),.054)],'hazel',8)
    with pose(shift(-.054,.284,1.282) @ rot('Y',-51)):
        lathe('Shoulder roll',[(-.341,.096,.097),(-.324,.115,.118),(.367,.117,.119),
             (.39,.105,.101)],'buckskin',10)
        for z in (-.237,.26):
            lathe('Bindings',[(z,.121,.124),(z+.05,.121,.124)],'shoe',10)
