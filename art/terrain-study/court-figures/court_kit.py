"""Hand-carved infantry details. Coordinates match the traveller figures."""
from math import cos, sin, pi
from carving import (V,M,about,shift,rot,pose,begin,plinth,lathe,pin,sweep,
                     panel,fabric,sections,paint,pigments)
import bronze_figures as bronze
import woven_figures as woven
import tailored_figures as court
import travellers_figures as travel

for name,rgb in {
    'pewter':'797A80','tin':'AAA9A3','silver':'E7DDCC','gunmetal':'464451',
    'cold steel':'606471','black iron':'35343D','shadow':'241E26',
    'bright brass':'EFC578','old brass':'A6763E','reed':'BF8D54',
    'calfskin':'905336','felt':'504143','cordovan':'663B32','charcoal':'352C32',
    'suede':'A0673B','cocoa':'965039','sienna':'AF5837','wheat gold':'E3A445',
    'plume':'34252B','walnut shell':'563B31','gilt edge':'D79B50',
}.items():
    mat=paint(name,rgb)
    if name in ('pewter','tin','silver','cold steel','gunmetal','old brass','bright brass'):
        shader=mat.node_tree.nodes.get('Principled BSDF')
        shader.inputs['Metallic'].default_value=.38
        shader.inputs['Roughness'].default_value=.53

def outfit(key,skin,*,hem=.605,body='field',boots=False,legs='felt',guard=None,
           left=(-.156,-.063,-17),right=(.164,.065,16),slope=-.023,width=.288,breeches=None):
    begin(key)
    plinth()
    for s,(x,y,a) in [(-1,left),(1,right)]:
        if boots:court.shod(s,(x,y),a,legs,'shoe',False,hem>=.49 if breeches is None else breeches)
        else:bronze.foot(s,x,y,a,skin)
        if guard:
            with pose(shift(x,y) @ rot('Z',a)):
                edge='old brass' if guard=='burnished' else 'gunmetal'
                lathe('Shin plate',[(.222,.053,.057),(.254,.055,.059),
                    (.354,.064,.078,0,.008),(.442,.078,.086,0,-.006),
                    (.477,.077,.078,0,-.015),(.493,.068,.074,0,-.013)],
                    guard,9,[edge,guard,guard,guard,edge],.5)
    woven.neck(skin)
    woven.smock(hem,width,body,'device' if body=='field' else 'field',slope,.01)

def hand(side,elbow,target,cloth,glove=None,*,band=None,bracer=None,pitch=0,grip=None):
    p=travel.arm(side,elbow,target,cloth,band)
    if bracer:
        start=V(elbow)
        axis=(start-V((side*.163,.002,1.421))).cross(p-start)
        cuff=1-.106/(p-start).length if grip is not None else .82
        sweep('Vambrace',[(start.lerp(p,t),r) for t,r in
              [(.17,.064),(.227,.071),(.275,.07),(cuff-.092,.055),(cuff,.053)]],bracer,9,
              ['shoe','old brass',bracer,'old brass'],ref=axis)
    if grip is None:court.palm(p,side*11,side,glove or cloth,pitch)
    else:
        with pose(about(p,grip)):court.palm(p,0,side,glove or cloth)
    return p

def cape(colour,hem,drift=.04,width=.351,trim=None):
    rows=[]
    for t,w,y in [(0,.131,.071),(.076,.227,.221),(.18,.26,.279),
                  (.62,.305,.326),(.943,width-.007,.356),(.979,width,.362),(1,width,.365)]:
        row=[]
        for i in range(17):
            u=(i-8)/8
            fold=.037*cos(11*u+.52*t)+.009*sin(19*u+1.61*t)
            row.append((u*w+drift*t*t,y*(1-.24*u*u)+fold*(.25+.75*t),
                        1.505+(hem-1.505)*t+t*(.087*u*u+.047*sin(2.3*u)+.022*cos(7*u))))
        rows.append(row)
    fabric('Mantle train',rows,(0,-.027,0),colour,[colour]*4+[trim or colour,colour],
           'fold' if colour=='field' else 'wool recess')

def cuirass(ground='pewter',edge='tin',*,stepped=False):
    # A single broad breast with a high plane catching light from overhead.
    levels=[(1.07,.195,.164),(1.107,.237,.209),(1.151,.239,.209),
            (1.319,.26,.216),(1.402,.245,.182),(1.467,.187,.151),(1.496,.1,.12)]
    rings=[]
    for z,w,d in levels:
        ring=[]
        for i in range(14):
            a=i*pi/7
            f=max(0,cos(a))
            ring.append((w*sin(a),-d*cos(a)-.009-.012*f**10,z+(.036 if z>1.35 else -.014)*f**5))
        rings.append(ring)
    sections('Breastplate',rings,ground,[edge,ground,ground,ground,ground,edge])
    if stepped:
        for j,(z,w,d) in enumerate([(1.086,.231,.208),(1.171,.24,.219),(1.248,.261,.238)]):
            lathe('Overlapping band',[(z,w-.011,d-.01),(z+.015,w,d),
                   (z+.085,w+.012,d+.009),(z+.089,w-.009,d-.02)],ground,14,
                   ['gunmetal',ground,edge])

def pauldrons(ground,trim,count=2):
    for s in [-1,1]:
        with pose(shift(.201*s,0,1.39) @ rot('Y',-s*24)):
            for j in range(count):
                z=-.078*j
                w=.151-j*.01
                d=.176-j*.009
                lathe('Articulated shoulder',[(z-.027,w-.009,d-.01),(z-.016,w,d),
                      (z+.008,w,d),(z+.09,w*.82,d*.81),(z+.124,w*.46,d*.46),
                      (z+.13,w*.21,d*.21)],ground,10,
                      ['black iron',trim,ground,ground,ground],.5)

def helmet(skin,turn=0,metal='burnished',edge='bright brass',*,style='open',crest=None):
    with pose(shift(0,-.019) @ rot('Z',turn)):
        woven.blank_face(skin)
        close=style in ('visor','slit')
        with pose(shift(0,-.02,0)):
            rings=[]
            for z,w,d,k in [(1.688,.147,.169,1),(1.704,.16,.179,1),(1.722,.159,.178,1),
                         (1.73,.148,.163,.9),(1.788,.135,.145,.4),
                         (1.848,.097,.101,.14),(1.877,.049,.055,0),(1.885,.022,.023,0)]:
                row=[]
                for i in range(14):
                    a=i*pi/7
                    fall=k*(.05*(1-cos(a))+.016*abs(sin(a)))
                    row.append((w*sin(a),-d*cos(a)+.022*(1-k),z-fall))
                rings.append(row)
            sections('Brow and crown',rings,metal,['gunmetal',edge,metal,metal,metal,metal,metal])
            if style in ('legion','slit'):
                lathe('Neck flange',[(1.54,.155,.112,0,.081),(1.559,.162,.118,0,.075),
                     (1.606,.136,.096,0,.051)],metal,10,[edge,metal])
            for s in ([] if close else [-1,1]):
                # Face remains open on earlier units.
                u=.077
                panel('Cheek guard',[(s*.149,-.003,1.612),(s*.089,-.136,1.67),
                    (s*u,-.139,1.611),(s*(u-.009),-.116,1.536),
                    (s*.15,-.037,1.552)],(-s*.018,.019,0),metal,edge)
            if close:
                lathe('Dark sight',[(1.56,.127,.149),(1.682,.143,.16),
                      (1.713,.138,.16)],'shadow',12)
                rings=[]
                for z,w,d in [(1.509,.098,.119),(1.536,.119,.142),
                               (1.626,.151,.193),(1.648,.154,.19),(1.656,.146,.182)]:
                    rings.append([(w*sin(i*pi/6),-d*cos(i*pi/6)-.008,
                                  z-.02*max(0,cos(i*pi/6))**5) for i in range(12)])
                sections('Folded visor',rings,metal,['gunmetal',metal,metal,edge])
                if style=='slit':
                    panel('Nasal ridge',[(-.013,-.175,1.718),(.013,-.175,1.718),
                           (.019,-.203,1.624),(0,-.197,1.603),(-.019,-.203,1.624)],
                           (0,.036,0),edge)
            if crest:
                # A broad arc, deliberately short beside the whole figure.
                for j,(low,high,w,colour) in enumerate([(.131,.214,.045,edge),(.201,.305,.058,crest)]):
                    rows=[]
                    for i in range(10):
                        a=-1.22+i*.314
                        h=high+(.03*cos(1.57*a) if j else 0)
                        rows.append([(x,r*sin(a)+.02,1.693+r*cos(a)) for x,r in
                            [(-w*.72,low),(-w,h),(w,h),(w*.72,low)]])
                    sections('Crest' if j else 'Crest foot',rows,colour)
            elif close:
                sweep('Low comb',[((0,y,z),r) for y,z,r in [(-.157,1.722,.019),
                      (-.106,1.835,.025),(.007,1.887,.027),(.132,1.817,.024),
                      (.153,1.72,.013)]],edge,6,ref=(1,0,0))


def blade(p,grip,reach,*,broad=.069,guard=.148,curve=0,lower=.218,metal='tin',edging='silver',yaw=0):
    if isinstance(grip,(int,float)):grip=rot('Y',grip)
    with pose(M.Translation(p) @ grip @ rot('Z',yaw)):
        lathe('Leather handhold',[(-lower,.034,.034),(.139,.033,.033)],'shoe',8)
        lathe('Counterweight',[(-lower-.047,.024,.025),(-lower-.011,.053,.047),
              (-lower+.026,.04,.039)],'old brass',8,['gilt edge','old brass'])
        sweep('Crosspiece',[((x*guard,0,.13-.028*x*x),r) for x,r in
              [(-1,.021),(-.91,.029),(0,.036),(.91,.029),(1,.021)]],
              'old brass',7,['bright brass','old brass','old brass','bright brass'])
        rings=[]
        for t,w in [(0,.78),(.144,1),(.66,.84),(.788,.79),(1,.041)]:
            x0=curve*t*t
            rings.append([(x0+x*w*broad,y*w*broad,.139+reach*t) for x,y in
                         [(-1,0),(-.69,-.19),(0,-.41),(.69,-.19),(1,0),(0,.4)]])
        sections('Painted blade',rings,metal,lambda j,i:
                 edging if i in (0,3) else 'pewter' if metal=='tin' and i==2 else metal)

def boss(r=.095):
    lathe('Raised boss',[(0,r,r),(.016,r*1.02,r*1.02),(.023,r*.83,r*.83),
           (.064,r*.55,r*.55),(.074,r*.26,r*.26)],'old brass',10,
           ['old brass','bright brass','old brass','gilt edge'])

def shield_frame(p,angle):
    return M.Translation(p) @ rot('Z',angle) @ rot('X',-8) @ shift(0,-.098,0)

def handle():
    pin('Shield grip',(0,.099,-.122),(0,.099,.122),.027,'shoe')
    for h in [-.121,.121]:
        pin('Grip mount',(0,.112,h),(0,-.004,h),.025,'old brass')

def roundel(p,r=.315,angle=29,*,colour='device',trim='field',design='rim'):
    with pose(shield_frame(p,angle)):
        handle()
        with pose(rot('X',90)):
            lathe('Convex shield',[(-.025,r*.94,r*.94),(-.013,r,r),(.018,r,r),
                 (.031,.95*r,.95*r),(.039,.856*r,.856*r),(.046,.812*r,.812*r),
                 (.081,r*.31,r*.31)],colour,16,
                 ['walnut shell','old brass','bright brass',colour,trim,colour],.5,('bark',colour))
            if design in ('suns','rays','petals'):
                n={'suns':7,'rays':4,'petals':9}[design]
                for i in range(n):
                    with pose(rot('Z',360*i/n)):
                        if design=='suns':
                            x=.615*r
                            lathe('Roundel',[(.035,x*.32,x*.32,0,x),(.073,x*.25,x*.25,0,x),
                                  (.089,x*.146,x*.146,0,x)],trim,9,[trim,'gilt edge'])
                        else:
                            span=.136 if n==4 else .107
                            panel('Ray',[(0,r*.8,.053),(-r*span,.48*r,.072),
                                (0,.15*r,.105),(r*span,.48*r,.072)],(0,0,-.02),trim)
            with pose(shift(0,0,.063)):boss(.282*r)

def rectangle(p):
    with pose(shield_frame(p,22) @ rot('Y',-6)):
        handle()
        for j,(w,h,col) in enumerate([(.314,.478,'old brass'),(.294,.458,'device')]):
            rows=[]
            for i in range(11):
                u=(i-5)/5
                y=.133*u*u-.027*j
                height=h-.039*abs(u)**8
                rows.append([(w*u,y,z) for z in (-height,0,height)])
            fabric('Vaulted shield',rows,(0,.041,0),col,inside='walnut shell' if not j else col)
        for s in (-1,1):
            for v in (-1,1):
                # Broad painted rays on the curved board, no fine linework.
                row=[]
                for t,lo,hi in [(.002,.063,.184),(.097,.139,.241),(.189,.238,.28),(.257,.316,.338)]:
                    row.append([(s*t,.133*(t/.294)**2-.039,v*z) for z in (lo,hi)])
                fabric('Corner fan',row,(0,.023,0),'field')
            panel('Stripe',[(-.023,-.04,.448*s),(.023,-.04,.448*s),(.033,-.04,.093*s),
                  (-.033,-.04,.093*s)],(0,.023,0),'field')
        with pose(shift(0,-.032,0) @ rot('X',90)):boss(.123)

def tabs(colour='russet',trim='gilt edge',hem=.714):
    for i in range(14):
        with pose(rot('Z',i*360/14)):
            bottom=hem+.019*sin(i*1.8)
            rows=[[(-w,y,z),(w,y,z)] for w,y,z in
                 [(.041,-.172,1.024),(.043,-.203,.967),(.049,-.252,bottom+.045),
                  (.049,-.257,bottom+.022),(.046,-.254,bottom)]]
            fabric('Skirt tab',rows,(0,.025,0),colour,[colour,colour,trim,colour])
