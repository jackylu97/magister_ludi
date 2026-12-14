"""Dress, gesture and head sculpts shared by the court miniatures."""
from carving import *

def legs(left,right,cloth='umber',wrap='oat',shoes='bark'):
    for s,(x,y,yaw) in [(-1,left),(1,right)]:
        with pose(shift(x,y) @ rot('Z',yaw)):
            # The heel sits under the ankle, the front of the toe turns out.
            foot=[(-.044,.081),(-.072,.041),(-.081,-.078),(-.074,-.151),(-.038,-.18),
                  (.045,-.172),(.085,-.136),(.085,-.061),(.068,.058),(.036,.085)]
            rows=[]
            for z,w,d,dy in [(.148,.98,.98,0),(.173,1,1,0),(.205,.96,.96,.003),
                             (.258,.85,.6,.023),(.283,.84,.454,.009)]:
                rows.append([(a*w,b*d+dy,z+.12*min(0,b)*(z>.2)) for a,b in foot])
            sections('Turned shoe',rows,shoes,['espresso',shoes,shoes,shoes])
            lathe('Trouser',[(.235,.059,.057),(.414,.068,.067),(.545,.079,.073,-s*.023,-.009),
                  (.692,.079,.069,-s*.056,-y*.46),(.898,.051,.051,-s*.074,-y*.67)],cloth,9)
            rows=[]
            for z,r,bias in [(.238,.066,0),(.28,.08,.014),(.398,.083,-.024),(.41,.09,-.021),
                             (.461,.091,.013),(.465,.074,.012)]:
                ring=oval(z,r,r*.99,-s*(z-.238)*.051,-.01,9)
                for p in ring:p.z+=bias*p.x/.09
                rows.append(ring)
            sections('Folded gaiter',rows,wrap)
            lathe('Boot collar',[(.241,.077,.08),(.258,.08,.082),(.278,.078,.079)],shoes,10)

def skirt(mat,bottom,span,depth,trim=None,lean=0,slant=0,flare=0,top=.99,phase=.0):
    rows=[]
    # Broad alternating planes and a few deep valleys, wider at the hem.
    for t,r in [(0,.94),(.014,1),(.077,.995),(.64,.32),(1,0)]:
        row=[]
        for j in range(20):
            a=j*pi/10+phase+.105*t
            fan=(1-t)
            width=span*r+.218*(1-r)
            deep=depth*r+.158*(1-r)
            groove=[.006,.018,-.026,.022,.005,-.016,.009,.013,-.011,.024,
                    -.02,.018,-.016,.013,.012,-.007,.014,-.018,.021,-.009][j]
            f=groove*(.29+.71*fan)
            z=bottom+(top-bottom)*t+fan*(slant*sin(a)+.024*sin(3*a+.37)+.012*cos(5*a))
            row.append(((width+f)*sin(a)+lean*fan,
                        -(deep+f)*cos(a)+flare*fan*max(0,-cos(a)),z))
        rows.append(row)
    sections('Knife pleats',rows,mat,[mat,trim or mat,mat,mat])

def shirt(mat):
    rows=[]
    for j,(z,w,d,x,y) in enumerate([(.922,.211,.16,0,0),(1.005,.216,.154,0,0),
              (1.046,.241,.179,0,0),(1.225,.279,.19,0,-.017),
              (1.334,.294,.152,0,-.004),(1.415,.139,.116,0,-.009)]):
        ring=oval(z,w,d,x,y,n=14)
        for i,p in enumerate(ring):
            if i in (1,5,8,12) and j in (2,3):
                p.y*=.88
                p.x*=.914
                p.z+=.022
            if j==2:p.z+=p.x*.102
        rows.append(ring)
    sections('Gathered tunic',rows,mat)
    lathe('Neck',[(1.288,.127,.124),(1.474,.113,.122),(1.59,.1,.105)],'soot',10)

def belt(angle=0,clasp=True,mat='umber'):
    with pose(about((0,0,.98),rot('Y',angle))):
        lathe('Girdle',[(.909,.235,.171),(.919,.248,.186),(.992,.242,.18),(1.003,.223,.172)],
              mat,14,['espresso',mat,'bark'])
        if clasp:
            panel('Buckle',[(-.078,-.185,.933),(-.064,-.185,.921),(.045,-.185,.921),
                  (.049,-.185,.987),(-.064,-.185,.987),(-.078,-.185,.974)],(0,-.016,0),'brass')
            panel('Belt end',[(-.048,-.198,.934),(.059,-.198,.934),(.059,-.198,.972),
                  (-.048,-.198,.972)],(0,-.01,0),mat)

def satchel(x,y,z,turn=0):
    with pose(shift(x,y,z) @ rot('Z',turn) @ rot('Y',-7)):
        lathe('Belt wallet',[(-.092,.068,.036),(-.066,.093,.058),(.041,.089,.053),(.08,.069,.031)],'bark',8,phase=.5)
        panel('Envelope',[(-.083,-.049,.066),(.083,-.049,.066),(.088,-.063,.011),
              (0,-.077,-.026),(-.089,-.062,.009)],(0,.018,0),'buff','saddle')
        pin('Toggle',(0,-.057,-.003),(0,-.084,-.003),.014,'gold')

def strap(s=1):
    row=[]
    for x,y,z in [(.203,.125,1.295),(.205,.003,1.369),(.219,-.115,1.341),(.171,-.184,1.274),
                  (.065,-.217,1.178),(-.065,-.203,1.064),(-.19,-.147,.964)]:
        row.append([(s*(x+u*.022),y,z-u*.028) for u in (-1,1)])
    fabric('Sling',row,(0,.019,-.008),'saddle')

def cape(mat,hem=.52,drift=.11,width=.409):
    # Wind catches one edge. Valleys converge at the roots of the shoulders.
    rows=[]
    for j,(t,w,d) in enumerate([(0,.234,.125),(.19,.301,.214),(.66,.351,.288),
                                  (.954,width-.004,.37),(1,width,.385)]):
        row=[]
        for k in range(13):
            u=k/6-1
            dy=(.028 if k%3 else -.036)*(.3+.7*t)
            x=u*w+drift*t*t+.019*sin(5*u)*t
            y=d*(1-.49*u*u)+dy+.041*t*u+.021*t
            z=1.365+(hem-1.365)*t+t*(.048*u+.067*u*u+.021*sin(7*u))
            row.append((x,y,z))
        rows.append(row)
    fabric('Trailing cloak',rows,(0,-.032,0),mat,[mat,mat,mat,'lake'],'lining')

def mantle(mat='vermilion',slope=0,point=0,wide=.385,drop=.19,bias=0,trim=None):
    # Cut on the bias. A diagonal shoulder break and longer back give each
    # miniature an individual profile above the belt.
    rows=[]
    for j,(t,dx,d) in enumerate([(0,.13,.125),(.235,.218,.181),(.46,wide*.839,.23),
                                 (.562,wide*.837,.226),(.808,wide+.022,.277),
                                 (.937,wide+.039,.293),(1,wide+.042,.299),(1.019,wide+.019,.282)]):
        row=[]
        for k in range(16):
            a=k*pi/8+(1-t)*.26+bias
            front=max(0,cos(a))
            f=(.026 if k in (0,3,6,10,13) else -.019 if k in (1,5,8,12,15) else .004)*t
            z=1.472-t*drop+t*(slope*sin(a)-point*front**5-.058*max(0,-cos(a))+.022*cos(3*a+.42))
            if j==1:z+=.029*sin(a+.7)
            if j in (2,3):
                z+=.033*sin(2*a+.52)+.023*abs(sin(a))+.015*cos(3*a-.85)
                if abs(sin(a))>.78:z=max(z,1.363-.023*(j-2))
            if j==4:
                z+=.014*cos(3*a+.71)+.033*abs(sin(a))
            if k in (1,8,13) and j>=4:z+=.023*t
            if k in (5,10) and j>=4:z-=.029*t
            row.append(((dx+f)*sin(a),-(d+f)*cos(a)-.012,z))
        rows.append(row)
    fold='lake' if mat=='vermilion' else 'oat'
    sections('Shoulder mantle',rows,mat,[mat,mat,fold,mat,mat,trim or mat,fold])

def cowl(mat,shadow=None,high=1.57,low=1.334,w=.228,bias=1):
    # Two overlapping rolls. Fold direction reverses across the throat.
    rows=[]
    for i,(t,rad,swing) in enumerate([(0,.71,.02),(.22,.949,.056),(.407,.914,.065),
                 (.52,1,.056),(.784,.959,.001),(.921,.891,-.044),(1,.749,-.039)]):
        row=[]
        for k in range(14):
            a=k*pi/7+.14*t
            offset=.009*sin(4*a+1.8)
            fall=(.5+.5*cos(a))**2
            height=low+t*(high-low)+swing*min(1,(high-low)*4.1)*sin(a)*bias+(1-t)*(.03-.085*fall)+offset
            row.append(((rad*w+offset)*sin(a),-(rad*w*.94+offset)*cos(a)-.038,height))
        rows.append(row)
    sections('Crossed muffler',rows,mat,[mat,shadow or mat,mat,mat,mat,mat])

def face(skin='veil'):
    lathe('Faceless carving',[(1.415,.081,.072,0,-.054),(1.472,.132,.107,0,-.051),
             (1.584,.157,.15,0,-.044),(1.715,.164,.151,0,-.024),
             (1.783,.116,.103)],skin,10,phase=.5)

def helmet(point=False,turn=-9,tilt=-4,skin='veil'):
    with pose(shift(-.014,-.023) @ rot('Z',turn) @ about((0,0,1.468),rot('X',tilt))):
        face(skin)
        levels=[(1.669,.201,.211),(1.762,.198,.207),(1.837,.153,.163),
                (1.889,.085,.089),(1.901,.048,.051)]
        if point:
            levels[-2:]=[(1.882,.088,.095),(1.917,.053,.056),(2.016,.008,.01,0,.017)]
        lathe('Ivory cap',levels,'milk',12,phase=.5)
        lathe('Dyed brow',[(1.628,.202,.213),(1.639,.219,.226),(1.708,.22,.227),
                          (1.719,.205,.213)],'vermilion',12,['lake','vermilion','vermilion'],.5)
        for s in (-1,1):
            panel('Cheek flap',[(s*x,y,z) for x,y,z in [(.16,-.134,1.662),
                  (.208,-.014,1.684),(.199,.069,1.638),(.174,.058,1.486),
                  (.145,-.069,1.463),(.143,-.117,1.519)]],(-s*.036,.006,0),'milk','parchment')
        panel('Nasal',[(-.022,-.214,1.649),(.022,-.214,1.649),(.018,-.217,1.533),
                       (0,-.214,1.514),(-.018,-.217,1.533)],(0,.026,0),'milk','parchment')
        rows=[]
        for z,r in [(1.465,.187),(1.548,.193),(1.67,.201)]:
            rows.append([(r*sin(a),r*cos(a),z-.035*cos(a)) for a in [j*pi/9 for j in range(-4,5)]])
        fabric('Neck flap',rows,(0,-.025,0),'parchment')

def arm(s,elbow,hand,sleeve='petrol',skin='clay',cuff='oat',size=1,brace=False):
    h,e=V(hand),V(elbow)
    a=V((s*.244,0,1.299))
    def span(p,q,t):return p+(q-p)*t
    sweep('Bent arm',[(span(a,e,.34),.081),(span(a,e,.82),.087),(e,.076),
          (span(e,h,.25),.079),(span(e,h,.92),.054),(h,.048)],skin,9)
    sweep('Sleeve',[(span(a,e,-.154),.047*size),(span(a,e,.081),.079*size),
          (span(a,e,.49),.099*size),(span(a,e,.668),.121*size),(span(a,e,.814),.13*size),
          (span(a,e,.87),.094*size)],sleeve,9,[sleeve,sleeve,sleeve,cuff,cuff])
    if brace:
        sweep('Vambrace',[(span(e,h,.15),.079),(span(e,h,.22),.086),(span(e,h,.67),.071),
              (span(e,h,.764),.071),(span(e,h,.8),.063)],'bark',9,['buff','bark','buff','saddle'])
    return h

def fist(p,angle=0,mat='bark',side=1):
    with pose(M.Translation(p) @ rot('Y',angle)):
        lathe('Carved fist',[(-.077,.052,.061),(-.041,.084,.086),(.025,.089,.085),(.071,.058,.062)],
              mat,8,phase=.5)
        pin('Thumb',(-side*.052,-.05,.041),(-side*.024,-.079,-.013),.037,mat,7,.027)


def hood(linen=False,turn=16):
    mat='milk' if linen else 'petrol'
    edge='parchment' if linen else 'spruce'
    with pose(shift(-.01,-.017) @ rot('Z',turn)):
        with pose(about((0,0,1.543),M.Diagonal((.91,.93,.9,1)))):
            face()
        # Cross sections measured from the open edge, over the head and down
        # the trailing end. The front comes to a high asymmetric arch.
        rows=[]
        for i,(y,w,z,bot,dx,peak) in enumerate([
            (-.218,.153,1.807,1.456,-.012,.042),
            (-.254,.161,1.841,1.425,-.018,.058),
            (-.236,.196,1.884,1.406,-.026,.063),
            (-.143,.214,1.931,1.393,-.021,.039),
            (-.006,.224,1.976,1.37,.024,.022),
            (.127,.222,1.937,1.364,.048,.019),
            (.237,.199,1.834,1.32,.06,.011),
            (.314,.16,1.717,1.289,.067,0),
            (.364,.097,1.596,1.323,.091,0),
            (.393,.017,1.393,1.352,.124,0)]):
            if linen:
                y*=.901
                bot-=.018
                peak*=.52
                w*=1.055
                dx*=.49
                if i>=6: y-=.006*(i-5)
                if i>4:z-=.023
            def half(s):
                fold=.016*s*sin(i*1.071)
                swing=(.105 if linen else .063)*max(0,1-abs(i-4)/4)
                return [(dx*.82+s*w*.49,y-peak*.66,z-w*(.249+s*.14)),
                        (dx*.58+s*w*.865,y-peak*.23,z-w*(.443+s*.17)),
                        (dx*.25+s*w,y+.009,z-w*.92+fold),
                        (dx*.36+s*w*.937,y+.016,.56*z+.44*bot+fold-.016),
                        (dx*.5+s*(w*.883+.28*swing),y+.034,.35*z+.65*bot+fold),
                        (dx*.62+s*(w+fold+.58*swing),y+.009,bot+.092+fold+.006*i),
                        (dx*.83+s*(w+swing+fold),y-.021,bot+.029*s+.017*sin(i*1.7)+[0,.005,.008,.013,.032,.064,.073,.058,.022,0][i])]
            row=half(-1)[::-1]+[(dx,y-peak,z)]+half(1)
            if i==7:
                row=[V(p).lerp(V((dx,y,(z+bot)*.5)),.16) for p in row]
            if i>=8:
                end=V((dx,y,(z+bot)*.5))
                row=[end+(V(p)-end)*(.83 if i==8 else .18) for p in row]
            rows.append([V(p) for p in row])
        fabric('Draped hood',rows,lambda j,k: ((7-k)*.0038,.015-.0037*j,
               -.019*max(0,1-abs(7-k)/6)),mat,lambda j,k:edge if j==0 else mat,
               'oat' if linen else 'pine')
        cowl(mat,edge,1.574 if linen else 1.548,1.258 if linen else 1.373,
             .273 if linen else .187,-1 if linen else 1)
