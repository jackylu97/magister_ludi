"""Five independent Age I silhouettes, authored in this file and wardrobe.py."""
from wardrobe import *

def warrior():
    begin('warrior')
    plinth()
    legs((-.155,-.062,-16),(.168,.074,17),'espresso','parchment')
    shirt('petrol')
    skirt('petrol',.534,.317,.217,'mute',lean=.017,slant=-.025)
    belt(-3)
    cape('vermilion',.515,.125,.397)
    mantle(slope=-.091,point=.127,bias=.217,drop=.179)
    cowl('lake',high=1.478,low=1.362,w=.184)
    helmet()
    h=arm(-1,(-.351,-.026,1.009),(-.435,-.231,1.102),brace=True)
    fist(h,-19,side=-1)
    club(h)
    fist(arm(1,(.324,.009,1.023),(.356,-.146,.806),brace=True),11)

def club(h):
    with pose(M.Translation(h) @ rot('Y',-19) @ rot('X',-8)):
        lathe('Carved club',[(-.247,.038,.038),(-.218,.049,.049),(-.174,.035,.035),
              (.155,.039,.039),(.328,.079,.074),(.532,.112,.104),(.598,.089,.089),
              (.617,.075,.075)],'cedar',8,['bark','bark','bark','cedar','cedar','cedar','buff'],.5,('bark','buff'))
        lathe('Leather binding',[(.11,.041,.041),(.142,.045,.045),(.19,.051,.051)],
              'parchment',8,['oat','parchment'],.5)

def spear(p):
    with pose(M.Translation(p) @ rot('Y',-5)):
        lathe('Pole',[(-1.04,.032,.032),(.917,.032,.032)],'bark',9)
        lathe('Socket',[(.856,.039,.039),(.922,.039,.039),(.964,.023,.023)],'bronze',9,['brass','bronze'])
        lathe('Leaf',[(.931,.024,.019),(1.011,.072,.044),(1.226,.005,.003)],'iron',4,
              lambda j,k:'edge' if k in (0,1) else 'iron')

def shield():
    with pose(shift(.403,-.313,.924) @ rot('Z',31) @ rot('X',-12) @ rot('Y',-10)):
        pin('Hand grip',(0,.112,-.128),(0,.112,.126),.034,'umber')
        for dz in (-.132,.132):pin('Grip rest',(0,.116,dz),(0,.007,dz),.027,'bronze')
        with pose(rot('X',90)):
            lathe('Painted disk',[(-.024,.32,.32),(-.005,.362,.362),(.043,.362,.362),
                  (.054,.346,.346),(.06,.331,.331),(.091,.113,.113)],'vermilion',16,
                  ['walnut','bronze','gold','tip','vermilion'],.5,('walnut','lake'))
            for j in range(4):
                with pose(rot('Z',90*j)):
                    panel('Ochre lozenge',[(0,.315,.065),(-.043,.147,.089),(0,.065,.094),
                          (.043,.147,.089)],(0,0,-.007),'tip')
            lathe('Boss',[(.083,.118,.118),(.104,.102,.102),(.118,.081,.081),
                  (.159,.063,.063),(.178,.031,.031)],'gold',12,['bronze','brass','gold','gold'])

def spearman():
    begin('spearman')
    plinth()
    legs((-.136,.064,-13),(.153,-.08,12),'bark','oat')
    shirt('parchment')
    skirt('spruce',.477,.325,.225,'oat',lean=-.015,slant=.017)
    fabric('Tabard',[[(-.092,-.174,.994),(.071,-.192,.988),(.128,-.156,.974)],
           [(-.143,-.231,.55),(.024,-.262,.48),(.119,-.222,.523)],
           [(-.15,-.235,.508),(.021,-.263,.438),(.119,-.222,.486)]],
           (0,.021,0),'parchment',['milk','tip'])
    strap(-1)
    belt(2)
    cape('vermilion',.46,-.061,.354)
    mantle(slope=.038,point=.139,bias=-.109,drop=.178,trim='tip')
    cowl('lake',high=1.473,low=1.37,w=.191)
    helmet(True,-12,-2)
    p=arm(-1,(-.369,-.027,1.046),(-.417,-.234,1.188))
    fist(p,-5,side=-1)
    spear(p)
    grip=arm(1,(.354,.012,1.01),(.349,-.211,.949),brace=True)
    fist(grip)
    shield()

def archer():
    begin('archer')
    plinth()
    legs((-.164,.056,-11),(.179,-.066,27),'spruce','bark','umber')
    shirt('petrol')
    skirt('parchment',.479,.319,.231,'oat',lean=-.024,slant=.048,flare=.1)
    skirt('petrol',.678,.309,.225,lean=-.021,slant=.091,flare=.082)
    strap(-1)
    belt(4)
    satchel(-.191,-.152,.888,-22)
    quiver()
    mantle(slope=.09,point=.167,bias=-.276,drop=.216,wide=.422)
    hood(False,26)
    p=arm(1,(.431,-.105,1.192),(.611,-.299,1.153),'petrol','bark','oat',1.08,True)
    fist(p,12)
    q=arm(-1,(-.36,-.065,1.021),(-.103,-.333,1.166),'petrol','bark','petrol',.91,True)
    fist(q,13,side=-1)
    bow(p,q)

def quiver():
    with pose(shift(-.049,.196,1.082) @ rot('Y',-31)):
        lathe('Quiver',[(-.345,.074,.075),(-.256,.09,.093),(.415,.115,.115),
              (.464,.124,.124),(.501,.123,.123)],'umber',10,['bark','saddle','brass','bark'])
        for i,(x,y,z) in enumerate([(-.077,-.032,.799),(.016,-.052,.743),(.088,.018,.776),(-.03,.069,.726)]):
            with pose(rot('Y',x*49) @ shift(x*.55,y)):
                pin('Reed',(0,0,.47),(0,0,z),.012,'oat',6)
                lathe('Fletching',[(z-.138,.014,.014),(z-.095,.031,.021),
                      (z-.027,.034,.025),(z,.034,.026)],'milk',5,['oat','milk','vermilion'])

def bow(p,q):
    with pose(M.Translation(p) @ rot('Y',12)):
        for s in [-1,1]:
            sweep('Bent yew',[((x,0,s*z),r,r*.86) for x,z,r in [(0,0,.041),(.012,.15,.046),
                (-.006,.302,.045),(-.067,.454,.04),(-.173,.589,.031),(-.239,.646,.024),(-.237,.719,.012)]],
                'buff',8,['bark','buff','buff','buff','bark','parchment'])
        pin('String',(-.237,0,-.671),(-.237,0,.671),.006,'parchment',5)
    d=V((.98,.036,.144))
    pin('Nocked reed',q-.197*d,q+.761*d,.013,'straw',7)
    sweep('Fletch',[(q-.198*d,.027),(q-.103*d,.024),(q-.069*d,.013)],'milk',5)
    sweep('Point',[(q+.696*d,.017),(q+.731*d,.046),(q+.815*d,.003)],'iron',4)


def field_hat(skin='veil'):
    with pose(shift(.008,-.024) @ rot('Z',-2) @ about((0,0,1.644),rot('X',-3) @ rot('Y',6))):
        face(skin)
        rows=[]
        for z,r in [(1.677,.163),(1.64,.371),(1.633,.429),(1.657,.437),
                    (1.705,.324),(1.736,.216),(1.847,.181),(1.879,.139),(1.891,.086)]:
            ring=oval(z,r,.943*r,n=16)
            for j,p in enumerate(ring):
                a=j*pi/8
                p.z+=((r/.433)**3)*(.036*sin(3*a-.56)+.021*cos(5*a)+.052*cos(a))
                p.y-=.034*max(0,r-.2)*4
                if z>1.8:p.x-=.023
            rows.append(ring)
        sections('Field hat',rows,'straw',['camel','oat','camel','straw','straw','straw','oat','straw'])
        lathe('Hat ribbon',[(1.724,.235,.229,0,-.005),(1.81,.208,.199,-.014,0)],'vermilion',16)
        fabric('Shade cloth',[[(-.19,.02,1.694),(-.133,.156,1.69),(.043,.204,1.69),(.171,.094,1.688)],
             [(-.185,.05,1.456),(-.15,.169,1.475),(.086,.211,1.445),(.184,.071,1.484)],
             [(-.23,.146,1.308),(-.086,.239,1.266),(.093,.248,1.336),(.18,.144,1.329)]],
             (0,-.029,0),'lake')

def apron(ties=None):
    rows=[]
    for z,w,d,r,dx in [(1.241,.126,.246,.036,.012),(1.096,.158,.215,.026,.006),
                       (.95,.189,.205,.045,0),(.862,.196,.253,.059,-.005),
                       (.571,.219,.303,.051,-.011),(.538,.225,.304,.051,-.008)]:
        row=[]
        for j in range(-3,4):
            u=j/3
            row.append((dx+w*u,-d+r*u*u+.012*sin(6*u),z+.022*u+.012*cos(4*u)))
        rows.append(row)
    fabric('Hide apron',rows,(0,.019,0),'saddle',['buff','buff','saddle','saddle','bark'])
    if ties is None:
        ties=[(.049,.17,.932),(.089,.202,1.174),(.137,.149,1.321),(.175,.01,1.404),
              (.146,-.139,1.339),(.129,-.201,1.269),(.103,-.227,1.198)]
    for s in [-1,1]:
        fabric('Apron tie',[[((x+u*.026)*s,y,z) for u in [-1,1]]
               for x,y,z in ties],(0,.013,-.012),'saddle')
        pin('Apron stud',(s*.099,-.208,1.201),(s*.099,-.242,1.201),.018,'brass')

def worker():
    begin('worker')
    plinth()
    legs((-.155,-.028,-23),(.168,.063,17),'umber','bark','umber')
    shirt('milk')
    skirt('parchment',.58,.347,.24,'milk',slant=-.023)
    apron()
    belt(2,False)
    satchel(.224,-.126,.866,37)
    cowl('vermilion','lake',1.518,1.233,.242,-1)
    field_hat()
    # Both hands follow the handle, the left one higher out on the shaft.
    origin=V((-.053,-.349,1.015))
    axis=V((.928,.018,-.372)).normalized()
    for s in (-1,1):
        h=arm(s,(.362*s,-.073,1.008),origin+axis*(s*.237),'milk','clay','parchment',1.13)
        fist(h,22,'bark',s)
    mattock(origin)

def mattock(origin):
    with pose(M.Translation(origin) @ rot('Z',1.11) @ rot('Y',21.84)):
        pin('Ash handle',(-.601,0,0),(.613,0,0),.033,'buff',9,.041)
        pin('Collar',(-.574,0,0),(-.443,0,0),.047,'bronze',9)
        with pose(shift(-.065)):
            sweep('Mattock',[((-.358,0,-.339),.008,.019),((-.47,0,-.171),.032,.044),
             ((-.504,0,-.061),.041,.058),((-.503,0,.069),.05,.079),
             ((-.47,0,.167),.039,.091),((-.434,0,.244),.021,.116),
             ((-.421,0,.27),.013,.12)],'slate',7,['iron','slate','slate','slate','iron','edge'])
        pin('Wedge',(-.555,0,0),(-.628,0,0),.048,'saddle')

def pack():
    with pose(shift(.036,.263,1.054) @ rot('Z',-7) @ rot('Y',-6)):
        lathe('Satchel',[(-.292,.204,.128),(-.25,.277,.159),(.181,.254,.152),
             (.235,.215,.131)],'saddle',8,phase=.5)
        lathe('Flap',[(.014,.27,.169),(.159,.268,.165),(.245,.21,.132)],'buff',8,phase=.5)
        pin('Travel roll',(-.401,0,.294),(.401,0,.294),.142,'oat',12)
        for s in (-1,1):
            pin('Spiral end',(s*.397,0,.294),(s*.411,0,.294),.103,'camel',12)
            pin('Scroll core',(s*.409,0,.294),(s*.415,0,.294),.063,'oat',10)
            pin('Roll tie',(s*.236,0,.294),(s*.294,0,.294),.15,'bark',12)
            fabric('Pack strap',[[((x+u*.027)*s,y,z) for u in [-1,1]]
                    for x,y,z in [(.212,.121,.335),(.195,.139,.156),
                                  (.166,.158,-.016),(.157,.142,-.242),(.147,.09,-.279)]],
                    (0,-.014,0),'bark')

def robe():
    skirt('milk',.215,.333,.246,'oat',lean=.02)
    rows=[]
    for z,w,d,gap,flow in [(.281,.432,.303,.104,1),(.314,.427,.303,.103,.94),
                           (.729,.316,.242,.058,.38),(1.009,.249,.198,.01,0),
                           (1.226,.298,.227,0,0),(1.317,.278,.171,.006,0),
                           (1.369,.141,.116,.01,0)]:
        row=[]
        for k in range(19):
            a=gap*pi+k/18*(2*pi-2*gap*pi)
            groove=.023*sin(7*a-.61)+.012*cos(5*a)
            x=(w+groove)*sin(a)+flow*(.059-.043*cos(a))
            y=-(d+groove)*cos(a)+flow*.118*max(0,-cos(a))
            height=z+flow*(.044*sin(a)+.028*cos(3*a+.411))-.012*sin(2*a)
            row.append((x,y,height))
        rows.append(row)
    fabric('Travelling coat',rows,lambda j,k:(-.033*sin(k*pi/9),.034*cos(k*pi/9),0),
           'vermilion',lambda j,k:'lake' if j==0 or k in (0,17) else 'vermilion','lining')

def standard(p):
    with pose(M.Translation(p) @ rot('Y',-4.1)):
        lathe('Walking stave',[(-.952,.034,.034),(.959,.031,.031)],'bark',9)
        lathe('Finial',[(.889,.052,.052),(.925,.045,.045),(.949,.024,.024),
              (1.027,.078,.055),(1.14,.007,.006)],'gold',7,['brass','brass','gold','gold'])
        rows=[]
        for j in range(5):
            row=[]
            for i,(x,y,z) in enumerate([(0,0,0),(-.126,.017,.036),(-.248,.067,.042),
                                        (-.396,.039,.015),(-.549,.069,.067)]):
                x+=.134 if j==2 and i==4 else 0
                row.append((x,y+.01*j,.86+z-j*.066-.024*(i/4)*(j/4)))
            rows.append(row)
        fabric('Forked flag',rows,(0,.016,0),'vermilion',lambda j,k:'lake' if k==1 else 'vermilion')
        for z in [.601,.859]:pin('Cord',(0,0,z-.019),(0,0,z+.019),.039,'brass')
        # Follow one facet of the cloth so the seal sits flush at any angle.
        def flag_point(u,v):
            a=V(rows[0][1]).lerp(V(rows[0][2]),u)
            b=V(rows[4][1]).lerp(V(rows[4][2]),u)
            return a.lerp(b,v)+V((0,-.004,0))
        panel('Charter seal',[flag_point(.5,.156),flag_point(.98,.5),flag_point(.5,.844),
                             flag_point(.02,.5)],(0,.009,0),'milk')

def settler():
    begin('settler')
    plinth()
    legs((-.145,-.065,-13),(.144,.071,12),'bark','bark')
    shirt('parchment')
    robe()
    pack()
    fabric('Travelling sash',[[((x+a*.022),y,z-a*.034) for a in (-1,1)]
              for x,y,z in [(.203,-.083,1.337),(.205,-.19,1.255),(.116,-.229,1.188),
                             (.019,-.243,1.117),(-.116,-.21,1.019),(-.199,-.166,.949),
                             (-.254,-.057,.916),(-.245,.068,.903),(-.173,.178,.899)]],
            (0,.018,-.008),'bark')
    mantle('parchment',slope=-.073,point=.11,bias=-.35,wide=.385,drop=.195,trim='oat')
    hood(True,-14)
    h=arm(-1,(-.36,-.017,1.012),(-.433,-.214,1.096),'vermilion','saddle','lake',1.215)
    fist(h,-4,side=-1)
    standard(h)
    h=arm(1,(.387,-.071,.932),(.167,-.323,1.05),'vermilion','saddle','lake',1.234)
    fist(h,29)
    charter(h)

def charter(h):
    with pose(M.Translation(h) @ rot('Y',29)):
        lathe('Charter',[(-.193,.049,.049),(-.095,.053,.053),(.119,.052,.052),(.191,.058,.058)],
              'parchment',10,['parchment','milk','parchment'])
        lathe('Roll edge',[(.187,.047,.047),(.194,.046,.046)],'buff',10)
