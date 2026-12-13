"""Seventh study. Pinned cloth, an upright working pose and a map reader."""
from functools import partial
from math import sin, cos, pi
from carving import (V, M, shift, rot, about, pose, paint, lathe, pin, sections,
                     fabric)
from draped_figures import scale
import bronze_figures as bronze
import woven_figures as woven
import tailored_figures as court
from woven_figures import alternate_inks

for name,rgb in {
    'woven rush':'DDA962','rush shadow':'A7733E','rush lip':'E5C183',
    'old metal':'645354','cut metal':'9A8063','lit edge':'D8B687',
    'vellum map':'EABD77','map fold':'C88D55','map ink':'935130','clay stamp':'B34827',
    'wool recess':'252337'
}.items():
    paint(name,rgb)

def short_brim(skin):
    # A soft-sided hat. The front lifts slightly off the face.
    with pose(shift(0,-.019) @ rot('Z',7)):
        woven.blank_face(skin)
        with pose(about((0,-.01,1.7),rot('Y',-6) @ rot('X',-4))):
            rings=[]
            for z,w,d,bias,curl in [
                (1.699,.121,.125,0,0),(1.655,.193,.192,0,1),
                (1.664,.201,.197,0,1),(1.674,.2,.194,0,.98),
                (1.709,.155,.163,.002,.27),(1.737,.151,.158,.004,.15),
                (1.809,.136,.145,-.003,.04),(1.86,.084,.11,-.025,0),
                (1.872,.045,.071,-.021,0)]:
                row=[]
                for i in range(12):
                    a=i*pi/6+.083
                    fold=.008*cos(3*a-.9)+.004*sin(5*a)
                    lift=curl*(.017*cos(a)+.009*sin(3*a)+.01*sin(a-.34))
                    row.append((bias+(w+fold)*sin(a),-.015-(d+fold)*cos(a),
                                z+lift+fold*.49))
                rings.append(row)
            sections('Turned down brim',rings,'woven rush',
                     ['rush shadow','rush shadow','rush lip','woven rush',
                      'device','woven rush','woven rush','rush lip'])

def upright_pick(p,*,frame=None):
    # The wrist and the pick can share one frame, with the brim clear of the tip.
    if frame is None:frame=rot('Z',9) @ rot('Y',13) @ rot('X',-3)
    with pose(M.Translation(p) @ frame):
        lathe('Ash haft',[(-.592,.041,.041),(-.56,.036,.036),(-.159,.032,.032),
              (.48,.036,.036),(.584,.043,.043),(.683,.04,.04)],
              'buff',9,['bark','cedar','buff','cedar','buff'])
        lathe('Winding',[(.494,.04,.04),(.523,.046,.046),(.605,.048,.048)],
              'shoe',9,['rawhide','russet'])
        # Broad silhouette with a light top facet and a dark underside.
        rows=[]
        for x,z,w,h in [(-.282,.515,.008,.009),(-.238,.561,.025,.024),
                     (-.138,.616,.038,.04),(-.046,.635,.058,.049),
                     (.049,.633,.061,.051),(.158,.611,.058,.049),
                     (.264,.572,.079,.046),(.314,.549,.105,.025),(.33,.539,.108,.011)]:
            row=[]
            for depth,rise in [(0,-1),(.83,-.52),(1,.34),(.54,.94),(-.57,1),(-1,.28),(-.85,-.54)]:
                row.append((x,depth*w,z+rise*h))
            rows.append(row)
        sections('Curved pick head',rows,'old metal',lambda j,i:
                 'lit edge' if j==7 else 'cut metal' if i in (2,3,4) else 'old metal')
        lathe('Pick eye',[(.567,.055,.059),(.593,.064,.067),(.679,.062,.064),
              (.697,.052,.059),(.712,.039,.039)],'old metal',8,
              ['cut metal','old metal','cut metal','cedar'],.5,('old metal','buff'))

arm=partial(bronze.limb,bent=True)

def worker(*,ready=False):
    skin='ochre'
    bronze.base('worker',skin,(-.148,-.041,-21),(.158,.034,16))
    woven.work_clothes(skin,raised=True)
    short_brim(skin)
    court.wallet(-.168,-.119,.943,-21,.884)
    p=arm(-1,(-.298,.004,1.126),(-.327,-.082,.906),skin)
    if ready:
        q=arm(1,(.306,.043,1.111),(.397,-.193,1.266),skin,'device')
        wrist=rot('Y',7) @ rot('X',4)
        court.palm(p,-12,-1,skin)
        with pose(about(q,wrist)):court.palm(q,0,1,skin)
        court.pail(p)
        upright_pick(q,frame=wrist @ rot('Z',101))
    else:
        q=arm(1,(.340,-.054,1.143),(.487,-.212,1.316),skin,'device')
        court.palm(p,-12,-1,skin)
        court.palm(q,13,1,skin,-3)
        court.pail(p)
        upright_pick(q)
    bronze.finish('worker')

def travelling_pack():
    # Lift the roll above both shoulders, so its ends show on either side of the head.
    with pose(shift(.015,.296,1.172) @ rot('Y',2) @ scale(1.085,.942,1.108)
              @ shift(-.036,-.263,-1.054)):
        court.pack()
    for s in (-1,1):
        rows=[]
        for x,y,z in [(.22,.29,1.466),(.153,.146,1.457),(.128,.037,1.435),
                     (.155,-.098,1.441),(.151,-.2,1.302),(.176,-.166,1.137),
                     (.229,-.118,1.061)]:
            rows.append([(s*(x+u*.022),y+.016*u,z+.003*u) for u in (-1,1)])
        fabric('Shoulder harness',rows,(0,.016,-.014),'russet')

def travel_map(skin):
    # A broad parchment in both hands with the top laid open and the near
    # edge falling over the knuckles. Readable from above and in elevation.
    frame=shift(.006,-.346,1.151) @ rot('Z',-4) @ rot('Y',-5)
    for s in (-1,1):
        h=frame @ V((s*.305,-.004,.012))
        p=arm(s,(s*.313,-.062,1.096),h,skin,'device')
        court.palm(p,-6,s,skin,43)
    with pose(frame):
        def point(u,v):
            return V((.289*u,-.213*v+.01*sin(4*u),
                      .066-.029*(1-u*u)+.019*cos(4*u+v)-.14*max(v,0)**2+.018*v))
        rows=[[point(i/5,v) for i in range(-5,6)]
              for v in (-.565,-.457,-.12,.2,.45,.74,.927,1)]
        fabric('Unfurled map',rows,(0,.006,-.011),'vellum map',
               ['map fold','vellum map','vellum map','vellum map','vellum map','vellum map','map fold'])
        for s in (-1,1):
            x=s*.272
            pin('Loose roll',(x,.122,.066),(x,-.126,.035),.045,'parchment',10)
            pin('Roll core',(x,-.121,.035),(x,-.132,.033),.029,'map fold',9)
        # One broken line, with a wax mark at its end.
        path=[(-.69,.49),(-.57,.44),(-.43,.27),(-.31,.285),(-.21,.38),
              (-.11,.41),(.04,.32),(.15,.103),(.29,.06),(.46,.12)]
        for (u,v),(x,y) in zip(path[::2],path[1::2]):
            pin('Way mark',point(u,v),point(x,y),.009,'map ink',6)
        c=point(.49,.139)
        pin('Wax seal',c-V((0,0,.012)),c+V((0,0,.014)),.039,'clay stamp',8)

def settler():
    skin='honey'
    bronze.base('settler',skin,(-.125,-.054,-11),(.129,.044,15))
    woven.travel_coat(skin,lined=True)
    with pose(about((0,0,1.545),rot('X',10))):
        woven.hood(skin,True,4)
    travelling_pack()
    travel_map(skin)
    bronze.finish('settler')

def hood(skin,turn,*,riding=False):
    # Work from the opening outward. The leading fold turns over the brow,
    # draws close to the temples and runs down past the jaw into the cowl.
    with pose(shift(0,-.019,0) @ rot('Z',turn)):
        lathe('Carved face',[(1.546,.045,.044,0,-.076),(1.573,.077,.07,0,-.058),
              (1.648,.099,.098,0,-.04),(1.73,.096,.095,0,-.026),
              (1.785,.067,.069,0,-.015)],skin,10,phase=.5)
        # Arc from brow to throat on each side. A higher crown on foot, with
        # the same fabric tucked back a little further for the rider.
        profiles=[
          [(0,-.176,1.758),(.058,-.162,1.734),(.093,-.134,1.69),
           (.094,-.117,1.605),(.073,-.138,1.542),(.054,-.147,1.492),(0,-.164,1.478)],
          [(0,-.198,1.792),(.072,-.182,1.755),(.112,-.156,1.697),
           (.116,-.133,1.61),(.103,-.157,1.534),(.067,-.169,1.485),(0,-.178,1.463)],
          [(0,-.16,1.836),(.088,-.149,1.793),(.132,-.118,1.716),
           (.138,-.098,1.624),(.146,-.124,1.524),(.075,-.113,1.436),(0,-.119,1.414)],
          [(0,-.061,1.871),(.096,-.059,1.835),(.139,-.045,1.762),
           (.131,-.038,1.642),(.176,-.055,1.51),(.104,-.061,1.423),(0,-.036,1.407)],
          [(0,.028,1.878),(.082,.041,1.837),(.132,.058,1.748),
           (.138,.055,1.649),(.173,.04,1.524),(.112,.054,1.431),(0,.055,1.42)],
          [(0,.103,1.816),(.074,.103,1.791),(.104,.115,1.724),
           (.12,.121,1.651),(.14,.115,1.538),(.105,.12,1.442),(0,.119,1.417)],
          [(0,.139,1.737),(.052,.144,1.722),(.08,.149,1.676),
           (.097,.157,1.616),(.114,.174,1.548),(.079,.165,1.478),(0,.168,1.439)],
          [(0,.163,1.624),(.037,.167,1.617),(.063,.181,1.587),
           (.081,.19,1.55),(.082,.197,1.509),(.043,.193,1.474),(0,.19,1.462)]]
        rings=[]
        for j,half in enumerate(profiles):
            row=[]
            for k in range(-5,7):
                x,y,z=half[abs(k)]
                side=-1 if k<0 else 1
                drop=max(0,(z-1.65)/.23)
                centre=.012*sin(j*.93-1.2)*drop
                if riding:
                    z-=.016*drop
                    y+=.014*drop
                x=side*x+centre+.012*max(0,1.636-z)*5
                z+=side*(.009*sin(k*k*.58+.33*j)) if abs(k) in (1,2,3,4,5) else 0
                row.append((x,y,z))
            rings.append(row)
        inner=[(x*.73,y+.108,1.648+(z-1.648)*.83) for x,y,z in rings[0]]
        sections('Turned hood',[inner]+rings,'device',
                 ['wool recess']+['device']*7,('wool recess','device'))

def shawl(colour,*,pinch=0,cloak=None,hooded=False,riding=False):
    # The hem sits lower than the shoulders. The free fold falls towards
    # one arm, with two broad ridges running away from the gathered edge.
    lining='wool recess' if colour=='device' else 'fold'
    if cloak:
        rows=[]
        for t,w,y in [(0,.135,.095),(.106,.232,.174),(.291,.26,.226),
                      (.6,.276,.275),(.939,.313,.329),(1,.314,.336)]:
            row=[]
            for i in range(15):
                u=(i-7)/7
                groove=(.029*cos(11*u+.4*t)+.009*sin(18*u))*min(1,.22+t*1.54)
                row.append((w*u-pinch*.059*t*t,y*(1-.21*u*u)+groove,
                            1.493+(cloak-1.493)*t+t*t*(.057*pinch*u+.04*u*u+.026*cos(7*u))))
            rows.append(row)
        fabric('Loose cloak',rows,(0,-.018,0),colour,inside=lining)
    rings=[]
    for f,w,d,h in [(0,.105,.107,1.562),(.123,.152,.148,1.546),
                           (.265,.18,.155,1.521),(.422,.234,.184,1.493),
                           (.655,.281,.205,1.428),(.941,.319,.212,1.339),
                           (1,.32,.213,1.323),(1,.299,.185,1.328)]:
        row=[]
        for i in range(22):
            a=(i+.12)*pi/11+.22*(1-f)
            u,v=sin(a),cos(a)
            front=max(v,0)
            ridges=.019*sin(5*a+f*.78)+.01*cos(8*a-f*1.1)
            creases=.012*cos(3*a+f*2.95)+.007*sin(6*a-1.79*f)
            # Bias folds turn from the clasp to the hem. Let the cloth dip
            # between the shoulder and sternum instead of forming a cone.
            fall=sin(a-.45*pinch*(1-f))
            pleat=cos(10*fall+2.1*f+pinch)
            ridges+=.021*pleat*front
            rise=pinch*.081*u+.02*sin(3*a-.8)+.017*sin(5*a-1.2)
            rise-=(.103 if hooded else .075)*front**3+.045*max(-v,0)**2
            height=h+f*rise+creases*(.51+.49*f)+(.036*f if riding else 0)
            height+=.016*f*front*pleat+.013*cos(12*f-1.8*fall)*front
            dx=(w+f*ridges)*u
            dy=-(d+ridges*f*.83)*v-.013
            # Allow room for the upper sleeve under the long side.
            if not hooded:
                ease=max(0,-u*pinch)*f*f
                dx+=ease*.048*u
                dy-=ease*.067*v
                dy+=.025*max(-v,0)*abs(u)*f
                height+=ease*.022
            if hooded:
                dx+=.012*f*f
                dy-=.015*f*front
            row.append((dx,dy,height))
        rings.append(row)
    sections('Draped mantle',rings,colour,[colour]*6+[lining],(colour,lining))
    if hooded:
        # A soft bias fold crossing under the chin, tying hood and mantle.
        rings=[]
        for j,(w,d,h,slope) in enumerate([(.097,.109,1.559,.026),(.144,.164,1.539,.024),
                         (.158,.182,1.516,.016),(.197,.205,1.497,-.018),
                         (.221,.222,1.441,-.05),(.165,.159,1.433,-.045)]):
            row=[]
            for i in range(16):
                a=(i+.2)*pi/8+.042*j
                u,v=sin(a),cos(a)
                z=h+slope*u*max(v,0)+.015*sin(2*a+.57*j)-.036*max(v,0)**2
                row.append(((w+.009*cos(5*a))*u,-d*v-.018,z))
            rings.append(row)
        sections('Turn of cowl',rings,colour)
    if pinch<0 and not riding:
        pin('Cloak pin',(.134,-.15,1.411),(.142,-.221,1.423),.031,'brass',8,.03)

def warrior_dress(skin):
    woven.neck(skin)
    woven.smock(.605,.283,trim='device')
    woven.shoulders('field')
    woven.leather_sling()
    court.wallet(.172,-.134,.964,17,.919)
    shawl('device',pinch=-1,cloak=.562)
    woven.cap(skin,False,5)

def archer_dress(skin):
    woven.neck(skin)
    woven.smock(.441,.276,trim='fold',slope=.039,slant=-.018)
    woven.shoulders('field',True)
    woven.leather_sling()
    shawl('device',hooded=True,pinch=.31)
    hood(skin,9)

def spearman_dress(skin):
    woven.neck(skin)
    woven.smock(.559,.28,'device','field',.019,-.008)
    woven.shoulders('device')
    shawl('field',pinch=.81,cloak=.557)
    court.wallet(-.168,-.127,.948,-22,.834)
    woven.cap(skin,True,-9)

def driver_dress(skin,bow):
    woven.neck(skin)
    woven.smock(.584,.261,'field' if bow else 'device','fold' if bow else 'field')
    woven.shoulders('field' if bow else 'device',driving=-1 if bow else 1,extended=bow)
    if bow:
        woven.leather_sling()
        shawl('device',hooded=True,pinch=.42,riding=True)
        hood(skin,-8,riding=True)
    else:
        shawl('field',pinch=-.72,cloak=.823,riding=True)
        woven.cap(skin,False,-8)

warrior=partial(bronze.warrior,warrior_dress,arm=arm)
archer=partial(bronze.archer,archer_dress,arm=arm)
spearman=partial(bronze.spearman,spearman_dress,arm=arm)
driver=partial(bronze.driver,dress=driver_dress,arm=arm)
chariot=partial(bronze.chariot,driver)
chariotArcher=partial(bronze.chariotArcher,driver)
