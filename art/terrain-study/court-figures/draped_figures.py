"""Second cut. Volume comes from the garments, with a smaller head over each collar."""
from math import cos, sin, pi
from carving import V, M, begin, pose, rot, about, shift, paint, plinth, lathe, sweep, sections, fabric, pin
from wardrobe import legs, belt, satchel, helmet, fist, cowl
from figures import apron, field_hat, club, spear, shield, quiver, bow, pack, charter, standard, mattock

paint('skin','E9A976')
paint('linen','E7CC9E')
paint('flax','C5A073')
paint('wool','285754')
paint('glove','654331')

def scale(x,y,z):
    return M.Diagonal((x,y,z,1))

def start(key,left,right,cloth='umber',wrap='bark',shoes='umber'):
    begin(key)
    plinth()
    with pose(scale(.937,.89,1)):
        legs(left,right,cloth,wrap,shoes)
    lathe('Neck',[(1.28,.105,.101),(1.536,.088,.09),(1.632,.08,.081,0,-.022)],'skin',9)

def cap(point=False):
    with pose(shift(0,-.009,1.513) @ scale(.706,.742,.79) @ shift(0,0,-1.415)):
        helmet(point,-10 if point else -6,-2,'skin')

def hand(p,tilt=0,s=1,material='skin'):
    with pose(about(p,scale(.854,.835,.868))):
        fist(p,tilt,material,s)

def forearm(s,elbow,grip,mat,guard=False):
    a=V((s*.248,0,1.406))
    b=V(elbow)
    h=V(grip)
    sweep('Arm',[(a.lerp(b,.264),.049),(a.lerp(b,.706),.069),(b,.071),
          (b.lerp(h,.27),.07),(b.lerp(h,.86),.043),(h,.039)],mat)
    if guard:
        sweep('Wrist wrap',[(b.lerp(h,t),r) for t,r in
              ((.19,.073),(.246,.076),(.689,.054),(.768,.054))],
              'bark',9,['buff','bark','buff'])
    return h

def belted(turn=0):
    with pose(shift(0,0,.065) @ scale(1.165,1.17,.994)):
        belt(turn)

# Pleat depths follow the same cutting pattern from throat to hem. Long vertical
# ridges alternate with shallow valleys and bend at the waist or the knee.
CREASES=(.011,-.024,.023,.006,-.017,.011,-.003,.016,-.017,.024,
         -.006,-.012,.023,.011,-.023,.012,.019,-.018,.023,-.009)

def coat(name,levels,mat,trim=None,tilt=0,drift=0,back=0,phase=0,creases=1):
    rows=[]
    for z,w,d,fall,fold in levels:
        row=[]
        for i,depth in enumerate(CREASES):
            a=i*pi/10+phase+.13*(1-fall)+.052*sin(i*2.19)*fall
            f=depth*fold*creases
            h=fall*(tilt*sin(a-.09)+.025*sin(3*a+.17)+.015*cos(5*a))
            x=(w+f)*sin(a)+drift*fall
            y=-(d+f)*cos(a)+back*fall*max(0,-cos(a))-.009
            row.append((x,y,z+h))
        rows.append(row)
    sections(name,rows,mat,lambda j,i:trim if j==1 and trim else mat)

def tunic(mat,hem=.6,width=.36,trim=None,slant=0,drift=0):
    coat('Gathered skirt',[
        (hem,width-.017,.245,1,.97),(hem+.012,width,.265,1,1),
        (hem+.04,width-.003,.261,.939,.98),(.896,.296,.216,.231,.69),
        (1.018,.247,.183,0,.21)],mat,trim,slant,drift,.049)
    coat('Bloused tunic',[(.985,.242,.176,0,.26),(1.058,.249,.18,0,.46),
        (1.093,.291,.211,.19,1),(1.304,.304,.221,.136,.72),
        (1.401,.275,.151,0,.34),(1.524,.124,.115,0,0)],mat,phase=.076)

def sleeve(s,mat,end,swing=0,width=.143,trim=None):
    # The cuff is a hollow bell. The low edge drops away from the forearm.
    x,y,z=end
    rings=[]
    for t,r in [(0,.042),(.234,.084),(.661,.118),(.903,width-.009),
                (1,width),(1,width-.022),(.691,.075)]:
        row=[]
        for i in range(12):
            a=i*pi/6+s*.075
            v=r*(1+.085*cos(4*a+.23))
            cx=s*.228*(1-t)+x*t
            cy=t*y
            zz=1.451*(1-t)+z*t
            zz+=t*t*(.044*cos(a)-s*swing*sin(a)+.013*sin(3*a))
            row.append((cx+v*sin(a),cy-v*1.15*cos(a),zz))
        rings.append(row)
    sections('Hanging sleeve',rings,mat,[mat,mat,mat,trim or mat,trim or mat,mat])

def collar(mat,front,side,width,fall=0,turn=0,trim=None):
    # Fold a shorter pointed collar over the long folds below it. The front
    # edge comes to rest on the chest and the side tips fall over the arms.
    rings=[]
    for j,(t,span,d) in enumerate([(0,.117,.117),(.267,.187,.174),
                (.56,width*.838,.22),(.921,width-.008,.254),
                (1,width,.26),(1,width-.025,.234)]):
        row=[]
        for i in range(16):
            a=i*pi/8+turn+.153*(1-t)
            f=max(0,cos(a))
            z=1.565+(side-1.565)*t+t*((front-side)*f**3-.059*max(0,-cos(a))+fall*sin(a))
            z+=.024*t*sin(3*a+.612)+t*.015*sin(5*a+.227)
            if j==2:
                z+=.038*sin(2*a-.12)+.013*cos(6*a)+.039*abs(sin(a))
                z=min(z,1.48-.017*sin(a))
            if j==3:z+=.012*abs(sin(a))
            if j==1:z+=.038*sin(a+.9)
            ripple=t*(.017*cos(5*a)+.013*sin(3*a))
            row.append(((span+ripple)*sin(a),-(d+ripple)*cos(a)-.022,z))
        rings.append(row)
    sections('Pointed capelet',rings,mat,[mat,mat,mat,trim or mat,mat])

def sling(s):
    row=[]
    for x,y,z in [(.18,.101,1.341),(.198,-.052,1.403),(.218,-.171,1.383),
                  (.155,-.228,1.297),(.034,-.249,1.18),(-.057,-.241,1.09),
                  (-.136,-.204,1.035),(-.229,-.151,.965)]:
        row.append([(s*(x+.023*t),y,z-.024*t) for t in (-1,1)])
    fabric('Cross belt',row,(0,.021,-.004),'bark')

def cloak(hem,drift,w):
    # Bring the long pleats out behind the shoulder wrap before they flare.
    rows=[]
    for t,width,d in [(0,.196,.158),(.099,.278,.26),(.41,.342,.344),
                      (.875,w,.402),(1,w,.422)]:
        row=[]
        for k in range(15):
            u=k/7-1
            x=u*width+drift*t*t
            y=d*(1-.249*u*u)+(.024 if k%3 else -.026)*(.31+.69*t)
            z=1.44+(hem-1.44)*t+t*(.038*u+.04*u*u+.018*sin(7*u))
            row.append((x,y,z))
        rows.append(row)
    fabric('Long folds',rows,(0,-.032,0),'vermilion',inside='lake')

def warrior():
    start('warrior',(-.163,-.075,-13),(.177,.051,18),wrap='flax',shoes='bark')
    tunic('wool',.558,.373,'petrol',-.034,.012)
    belted(-2)
    satchel(-.231,-.159,.932,-31)
    cloak(.46,.101,.365)
    sleeve(-1,'wool',(-.342,-.021,1.121),.055,.128,'parchment')
    sleeve(1,'wool',(.34,-.016,1.114),.024,.124,'parchment')
    collar('vermilion',1.241,1.371,.418,-.051,.223)
    cowl('lake','lining',1.559,1.379,.217,-1)
    cap()
    p=forearm(-1,(-.379,-.021,1.012),(-.475,-.241,1.135),'skin',True)
    hand(p,-19,-1,'glove')
    with pose(about(p,scale(.92,.92,.92))):
        club(p)
    hand(forearm(1,(.389,.021,1.053),(.414,-.157,.824),'skin',True),9,1,'glove')

def spearman():
    start('spearman',(-.163,.051,-16),(.17,-.062,14),'umber','linen','bark')
    tunic('petrol',.572,.356,'tip',.02,-.018)
    sling(1)
    belted(3)
    satchel(-.213,-.161,.936,-21)
    cloak(.494,-.058,.343)
    sleeve(-1,'petrol',(-.367,-.061,1.072),.069,.135,'tip')
    sleeve(1,'petrol',(.346,-.006,1.11),.025,.127,'tip')
    collar('vermilion',1.297,1.375,.385,.012,-.139,'tip')
    cowl('lake','lining',1.563,1.42,.169,1)
    cap(True)
    p=forearm(-1,(-.365,-.053,1.038),(-.442,-.217,1.188),'glove')
    hand(p,-5,-1)
    with pose(about(p,scale(.813,.882,1))):
        spear(p)
    hand(forearm(1,(.406,.009,1.047),(.398,-.222,.964),'glove',True))
    with pose(shift(.049,-.015,.014) @ about((.403,-.313,.924),rot('Z',13) @ scale(.92,.92,.931))):
        shield()

def worker():
    start('worker',(-.169,-.037,-16),(.187,.022,16))
    tunic('linen',.539,.356,'flax',-.018)
    for s in (-1,1):
        sleeve(s,'milk',(.336*s,-.038,1.133),.049,.133,'linen')
    with pose(shift(-.004,-.026,.427) @ scale(.709,.718,.78)):
        field_hat('skin')
    cowl('vermilion','lake',1.554,1.347,.213,-1)
    # The apron hangs below the belt and sits clear of the wider undershirt.
    with pose(shift(0,-.005,.034) @ scale(1.279,1.127,1.023)):
        apron([(.078,.146,.94),(.098,.175,1.087),(.104,.177,1.23),
               (.119,.154,1.301),(.139,.106,1.364),(.146,.041,1.401),
               (.15,-.041,1.402),(.143,-.097,1.362),(.126,-.163,1.311),(.117,-.213,1.254),(.103,-.228,1.198)])
    with pose(shift(0,-.038,0) @ scale(1.081,1.296,1)):
        belted(1)
    satchel(-.236,-.197,.891,-28)
    origin=V((-.046,-.414,.978))
    axis=V((.928,.018,-.372)).normalized()
    for s in (-1,1):
        h=forearm(s,(.386*s,-.095,1.007),origin+axis*(s*.245),'lake')
        hand(h,22,s)
    mattock(origin)

def veil(linen,turn):
    # A recess with a small, broad jaw plane. The hood wraps under the chin
    # and converges behind the skull, so its front edge reads from above.
    mat='milk' if linen else 'petrol'
    edge='linen' if linen else 'spruce'
    with pose(shift(.005 if linen else .014,-.041,.009 if linen else -.006) @ rot('Z',turn)):
        lathe('Plain carved face',[(1.536,.047,.052,0,-.071),(1.583,.085,.088,0,-.058),
              (1.668,.103,.104,0,-.038),(1.745,.097,.091,0,-.017),(1.79,.059,.063)],
              'skin',9,phase=.5)
        rings=[]
        for i,(depth,width,roof,base,lean) in enumerate([
                (-.112,.106,1.743,1.531,-.014),(-.137,.116,1.771,1.513,-.012),
                (-.113,.142,1.804,1.511,-.019),(-.039,.153,1.863,1.483,-.011),
                (.056,.146,1.879,1.477,.001),(.141,.127,1.836,1.451,.015),
                (.211,.107,1.753,1.475,.03),(.248,.062,1.652,1.496,.038),
                (.266,.014,1.573,1.531,.052)]):
            if linen:
                lean=-lean
                roof+=.009
                depth*=.962
                width*=.962
            h=roof-base
            def half(s):
                def p(t,fx,y):
                    return V((lean+s*fx*width,depth+y*h,base+t*h))
                return [p(.887+s*.043,.604,-.209),p(.701+s*.055,.927,-.12),
                        p(.483,1.017,.008),p(.243,.91,.126),
                        p(.079-s*.041,.627,.227)]
            row=half(-1)[::-1]+[V((lean,depth-h*.235,roof))]+half(1)
            row.append(V((lean*.6,depth+.197*h,base)))
            rings.append(row)
        lining=[(p.x*.8,p.y+.144,1.655+.865*(p.z-1.655)) for p in rings[0]]
        sections('Cut hood',[lining]+rings,edge,[edge,edge,mat,mat,mat,mat,mat,mat,mat])

def archer():
    start('archer',(-.172,.057,-14),(.184,-.074,21),'spruce')
    # The oat underdress nearly touches the shoes. Its longest folds fall
    # from the ribs rather than fanning out from a narrow belt.
    coat('Ankle length coat',[(.249,.331,.257,1,.9),(.26,.348,.269,1,1),
        (.286,.348,.27,.975,1),(.809,.302,.225,.41,.95),
        (1.093,.283,.202,.071,.69),(1.384,.301,.176,0,.39),(1.496,.128,.116,0,0)],
        'linen',None,.014,-.02,.059,phase=-.076,creases=1.25)
    fabric('Overlapping lap',[[(-.12,-.216,1.141),(-.043,-.237,1.131),(.048,-.22,1.112)],
             [(-.168,-.206,.753),(-.081,-.261,.719),(.039,-.257,.72)],
             [(-.213,-.238,.271),(-.092,-.313,.236),(.029,-.305,.251)]],(0,.024,0),'linen')
    with pose(shift(-.014,.034,.034) @ about((-.2,.185,1.32),scale(.976,1,.888))):
        quiver()
    # Loose sleeves narrow under the shooting arm.
    sleeve(-1,'spruce',(-.334,-.058,1.028),.033,.116)
    p=forearm(1,(.432,-.131,1.149),(.646,-.351,1.086),'petrol',True)
    q=forearm(-1,(-.367,-.113,.982),(-.086,-.428,1.077),'petrol',True)
    sleeve(1,'spruce',(.377,-.099,1.147),.034,.092)
    # This mantle is cut longer at the still shoulder, with a deeper notch
    # above the extended arm. The hood has a second, shorter collar.
    rows=[]
    for t,w,d in [(0,.13,.122),(.095,.212,.209),(.234,.337,.243),
                  (.384,.436,.298),(.389,.403,.272),(.591,.439,.288),
                  (.873,.483,.324),(1,.51,.341),(1,.496,.325)]:
        row=[]
        for i,f in enumerate(CREASES):
            a=i*pi*.1-.151*(1-t)
            free=max(0,sin(a))
            length=.518-.252*free**2+.032*cos(5*a-.44)
            if i in (1,16,18):length-=.069
            if i==19:length+=.052
            z=1.554-length*t+.025*sin(3*a)*t
            if .2<t<.39:
                z+=.047*sin(2*a-.63)-.062*max(0,cos(a))**4
                if t<.3:z+=.032*sin(5*a+.131)
            if t<.12:z+=.03*sin(3*a)
            row.append(((w+f*t)*sin(a),-(d+f*t)*cos(a)-.025,z))
        rows.append(row)
    sections('Asymmetric overcape',rows,'vermilion',
             ['petrol','petrol','petrol','spruce','vermilion','vermilion','vermilion','lake'])
    cowl('petrol','spruce',1.556,1.362,.234,-1)
    veil(False,24)
    hand(p,12)
    hand(q,13,-1)
    with pose(M.Translation(p) @ scale(.923,.941,.918) @ M.Translation(-p)):
        bow(p,p+(q-p)/.923)
    # Long sling and a leather pocket draped over the coat.
    fabric('Hanging bag strap',[[((x+.019*a),y,z+.009*a) for a in (-1,1)] for x,y,z in
           [(.129,-.228,1.403),(.027,-.332,1.265),(-.078,-.368,1.107),
            (-.16,-.348,.977),(-.227,-.222,.811)]],(0,.012,0),'bark')
    with pose(shift(-.244,-.211,.786) @ rot('Z',-22) @ scale(1.317,1.32,1.51)):
        satchel(0,0,0)

def sleeves_of_travel(s,p):
    # Cloth hanging under the wrist. The turned cuff faces forwards and the
    # lower corner extends well beyond the hand, as in a travelling gown.
    x=.278*s
    y=-.012
    rows=[]
    for i,(cx,cy,cz,w,h,drop) in enumerate([
        (x,y,1.351,.077,.079,.013),(.318*s,.077,1.219,.105,.131,.034),
        (.373*s,.057,1.084,.127,.193,.081),(.391*s,-.093,1.028,.156,.227,.129),
        (.409*s,-.211,1.017,.153,.218,.12),(.409*s,-.225,1.018,.147,.219,.125),
        (.409*s,-.215,1.019,.123,.195,.11),(.393*s,-.087,1.048,.101,.141,.049)]):
        row=[]
        for j in range(12):
            a=j*pi/6
            f=.009*sin(5*a+.43)
            u=max(0,-cos(a))
            t=min(1,i/4)
            row.append((cx+(w+f)*sin(a)+t*(p.x-.41*s)*.82*max(0,cos(a)+.5)/1.5,
                        cy+.55*drop*(u-.4)+.014*sin(3*a+.3)+t*(p.y+.23)*.4,
                        cz+(h+f)*cos(a)-drop*.32+drop*.62*sin(a)*s+t*(p.z-1.068)))
        rows.append(row)
    sections('Bell sleeve',rows,'vermilion',['vermilion']*4+['lake','lake','lining'])

def settler():
    start('settler',(-.143,-.04,-12),(.16,.061,21))
    coat('Pale underskirt',[(.304,.324,.235,1,.7),(.322,.349,.25,1,1),
          (.34,.351,.251,1,1),(.851,.286,.211,.21,.61),(1.29,.222,.169,0,0)],
          'linen',None,-.02,.003,.06)
    coat('Pilgrim gown',[(.438,.377,.284,1,.96),(.449,.393,.298,1,1),
         (.48,.396,.296,.968,1),(.944,.331,.248,.317,.799),
         (1.237,.318,.226,.162,.867),(1.386,.282,.176,0,.307),
         (1.517,.127,.11,0,0)],'vermilion','lake',-.032,.018,.063,phase=.141,creases=1.31)
    fabric('Placket',[[(-.097,-.21,1.349),(.062,-.247,1.33),(.093,-.22,1.342)],
          [(-.148,-.238,.917),(.046,-.281,.942),(.064,-.255,.944)],
          [(-.181,-.293,.447),(.06,-.334,.428),(.075,-.308,.443)]],
          (0,.021,0),'vermilion',lambda j,k:'lake' if k else 'vermilion')
    with pose(shift(.032,.042,.026) @ about((0,.26,1.054),scale(.879,.935,.961))):
        pack()
    a=forearm(-1,(-.359,.018,1.026),(-.459,-.284,1.099),'bark')
    b=forearm(1,(.374,-.019,1.051),(.291,-.348,1.042),'bark')
    sleeves_of_travel(-1,a)
    sleeves_of_travel(1,b)
    hand(a,-4,-1)
    hand(b,29)
    standard(a)
    charter(b)
    collar('linen',1.262,1.32,.418,-.026,.237)
    cowl('milk','linen',1.544,1.303,.284,1)
    veil(True,-13)
