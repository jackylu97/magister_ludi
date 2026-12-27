"""The infantry pieces from the unit art catalogue, in court dress."""
from math import pi, sin, cos
from carving import V,M,paint,pose,shift,rot,about,pin,lathe,panel,fabric,sections,sweep
import woven_figures as woven
import tailored_figures as court
from travellers_figures import warrior_dress, shawl, alternate_inks
import bronze_figures as bronze
from draped_figures import scale
from court_kit import (outfit,hand,helmet,cape,pauldrons,cuirass,blade,roundel,
                       rectangle,tabs)

views={'warrior':-13,'swordsman':-23,'legionary':-17,'longswordsman':-10}
ranks={'line':list(views)}

def warrior():
    skin='ochre'
    bronze.base('warrior',skin,(-.155,-.055,-17),(.148,.056,15))
    warrior_dress(skin)
    p=hand(-1,(-.317,.006,1.091),(-.433,-.224,1.237),skin,band='device',
           grip=rot('X',7) @ rot('Y',-16))
    with pose(about(p,rot('X',15) @ rot('Y',3) @ scale(.944,.944,.967))):
        court.club(p)
    hand(1,(.293,.01,1.101),(.305,-.114,.845),skin,band='device')
    bronze.finish('warrior')

def swordsman():
    skin='honey'
    outfit('swordsman',skin,body='device',guard='burnished',hem=.6)
    woven.shoulders('device')
    court.strap([(-.092,-.161,1.292),(-.032,-.184,1.225),(.048,-.191,1.15),
                 (.158,-.145,1.055),(.184,-.116,.968)],.023,'russet',1)
    shawl('field',pinch=-.84,cloak=.64)
    helmet(skin,-5,'oiled bronze','gilt edge')
    grip=rot('X',12) @ rot('Y',-13)
    p=hand(-1,(-.313,.038,1.083),(-.389,-.22,1.167),skin,bracer='calfskin',grip=grip)
    blade(p,grip,.599,broad=.082,metal='burnished',edging='bright brass',yaw=67)
    q=hand(1,(.287,.019,1.132),(.38,-.215,1.011),skin)
    roundel(q,.323,36,design='rays')

def legionary():
    skin='ochre'
    outfit('legionary',skin,hem=.585,guard='pewter',slope=.019)
    cape('device',.516,-.058,.328,'field')
    tabs('cordovan','old brass',.696)
    cuirass(stepped=True)
    pauldrons('pewter','tin',3)
    with pose(shift(0,-.009,0) @ M.Diagonal(V((1,1.18,1,1)))):
        court.wrap('device','wool recess',1.344,1.474,.223,slope=.024)
    helmet(skin,-7,'pewter','gilt edge',style='legion',crest='device')
    grip=rot('X',6) @ rot('Y',-4)
    p=hand(-1,(-.32,.05,1.105),(-.427,-.223,1.196),skin,bracer='cordovan',grip=grip)
    blade(p,grip,.477,broad=.085,guard=.105,lower=.15,yaw=57)
    q=hand(1,(.28,.02,1.11),(.359,-.236,.988),skin)
    rectangle(q)

def longswordsman():
    outfit('longswordsman','clay flesh',boots=True,legs='gunmetal',body='device',
           left=(-.17,-.053,-17),right=(.18,.041,19),guard='cold steel',hem=.528)
    cape('device',.363,.095,.381,'field')
    cuirass('pewter','tin')
    pauldrons('cold steel','tin',2)
    with pose(shift(0,-.009,0) @ M.Diagonal(V((1,1.18,1,1)))):
        court.wrap('field','fold',1.342,1.489,.227,slope=.031)
    helmet('clay flesh',-20,'pewter','tin',style='visor')
    lathe('Hip plate',[(.846,.268,.216),(.874,.27,.219),(.966,.23,.202),
                        (.99,.246,.2),(1.019,.207,.162)],'cold steel',14,
          ['tin','cold steel','tin','cold steel'])
    grip=rot('X',13) @ rot('Y',-27)
    p=hand(-1,(-.363,-.022,1.097),(-.187,-.366,1.162),'gunmetal','cold steel',
           bracer='pewter',grip=grip)
    q=p+grip.to_3x3() @ V((0,0,-.189))
    hand(1,(.259,-.153,1.085),q,'gunmetal','cold steel',bracer='pewter',grip=grip)
    blade(p,grip,.927,guard=.208,lower=.311,broad=.076,yaw=52)


views.update(conscript=25,hypaspist=-16,eagleWarrior=-21,condottiere=-9)
ranks['variants']=['conscript','hypaspist','eagleWarrior','condottiere']

def conscript():
    skin='clay flesh'
    outfit('conscript',skin,hem=.526,boots=True,legs='warm grey',slope=.046,
           left=(-.136,.047,-6),right=(.161,-.049,17))
    woven.shoulders('field',True)
    court.strap([(-.192,-.132,1.419),(-.133,-.174,1.348),(-.055,-.196,1.241),
                 (.048,-.198,1.15),(.157,-.145,1.057),(.182,-.117,.967)],.026,'russet',1)
    court.wallet(.173,-.126,.954,24,.95)
    court.wrap('device','wool recess',1.31,1.461,.236,slope=-.081)
    with pose(shift(0,-.016) @ rot('Z',-21)):
        woven.blank_face(skin)
        lathe('Tumbled hair',[(1.692,.122,.132,0,-.033),(1.732,.144,.144,-.018,-.032),
              (1.798,.132,.127,.006,-.025),(1.837,.08,.092,.02,-.004),
              (1.844,.047,.039,.034,-.003)],'braid',11)
        with pose(shift(0,-.03) @ rot('Z',9)):
            panel('Loose fringe',[(-.127,-.071,1.736),(.002,-.17,1.786),(.09,-.102,1.743),
                  (-.023,-.161,1.696),(-.088,-.134,1.666)],(0,.053,0),'locks')
    hand(-1,(-.306,-.035,1.122),(-.356,-.123,.874),skin,band='russet')
    grip=rot('X',19) @ rot('Y',23)
    p=hand(1,(.313,.04,1.072),(.354,-.211,1.039),skin,band='device',grip=grip)
    blade(p,grip,.455,broad=.058,guard=.105,lower=.151,yaw=-63)

def hypaspist():
    skin='honey'
    outfit('hypaspist',skin,body='device',guard='burnished',hem=.584)
    cape('field',.466,-.119,.36,'device')
    cuirass('burnished','gilt edge')
    tabs('buckskin','linen shade',.747)
    court.wrap('field','fold',1.439,1.477,.208,slope=.027)
    helmet(skin,-22,'oiled bronze','bright brass',crest='field')
    grip=rot('X',157) @ rot('Y',-10)
    p=hand(-1,(-.302,.07,1.103),(-.408,-.238,1.057),skin,bracer='burnished',grip=grip @ rot('X',180))
    blade(p,grip,.482,curve=-.14,guard=.094,lower=.147,yaw=-53)
    q=hand(1,(.323,.023,1.131),(.286,-.281,1.086),skin)
    roundel(q,.416,32,colour='device',trim='field',design='suns')

def eagleWarrior():
    skin='cocoa'
    outfit('eagleWarrior',skin,body='wheat gold',hem=.642)
    woven.shoulders('wheat gold')
    court.strap([(-.192,-.132,1.419),(-.133,-.174,1.348),(-.055,-.196,1.241),
                 (.048,-.198,1.15),(.157,-.145,1.057),(.182,-.117,.967)],.026,'russet',1)
    shawl('device',pinch=.87,cloak=.521)
    with pose(shift(0,-.017,0) @ rot('Z',-12)):
        woven.blank_face(skin)
        lathe('Eagle hood',[(1.667,.13,.133,0,-.007),(1.711,.168,.176,0,-.019),
              (1.797,.153,.178,0,-.014),(1.861,.115,.112,0,.022),
              (1.886,.053,.073,0,.047)],'wheat gold',11,
              ['old brass','wheat gold','wheat gold','gilt edge'])
        for s in (-1,1):
            panel('Ear flap',[(s*.146,-.048,1.756),(s*.09,-.13,1.709),
                  (s*.097,-.11,1.554),(s*.13,-.019,1.517),
                  (s*.142,.038,1.665)],(-s*.021,0,0),'wheat gold')
            pin('Obsidian eye',(s*.112,-.106,1.765),(s*.138,-.132,1.764),.024,'charcoal')
        sections('Hooked beak',[[(-w,y,z), (0,y,z+h), (w,y,z), (0,y,z-h*.35)]
                 for y,z,w,h in [(-.141,1.695,.089,.098),(-.24,1.708,.063,.062),
                          (-.294,1.672,.037,.035),(-.305,1.624,.006,.01)]],
                 'gunmetal',['old brass','gunmetal','shadow'])
        for i in range(-3,4):
            with pose(shift(0,.091,1.73) @ rot('Y',i*18) @ rot('X',-33)):
                lathe('Crown feather',[(0,.03,.026),(.235,.064,.029),(.303,.054,.024),
                      (.396-.012*abs(i),.012,.007)],'device',6,['device','field','device'])
    grip=rot('X',11) @ rot('Y',-14)
    p=hand(-1,(-.316,.031,1.098),(-.414,-.24,1.202),skin,band='field',grip=grip)
    with pose(M.Translation(p) @ grip @ rot('Z',60)):
        lathe('Carved paddle',[(-.19,.038,.04),(.135,.037,.04),(.235,.091,.044),
              (.646,.104,.043),(.673,.085,.037)],'cedar',8,
              ['russet','wheat gold','cedar','old brass'])
        for s in [-1,1]:
            for j in range(4):
                z=.237+j*.109
                panel('Dark inset',[(s*.072,-.016,z),(s*.122,-.016,z+.015),
                      (s*.124,-.016,z+.102),(s*.072,-.016,z+.091)],(0,.039,0),'shadow')
    q=hand(1,(.3,.02,1.095),(.378,-.179,.965),skin)
    roundel(q,.3,39,colour='field',trim='device',design='petals')


def condottiere():
    outfit('condottiere','honey',body='field',hem=.57,boots=True,guard='pewter',
           legs='device',left=(-.173,.035,-10),right=(.181,-.073,19))
    cape('field',.468,-.064,.354,'device')
    cuirass('pewter','gilt edge')
    pauldrons('pewter','old brass',2)
    court.wrap('device','wool recess',1.404,1.485,.207,slope=.012)
    helmet('honey',8,'cold steel','tin',style='slit')
    for s in [-1,1]:
        with pose(shift(.177*s,0,.991) @ rot('Z',s*22) @ rot('Y',-s*12)):
            for j in range(3):
                z=-.079*j
                lathe('Tasset',[(z-.073,.126,.182),(z-.05,.128,.183),
                      (z+.045,.1,.164)],'pewter',9,['gunmetal','pewter'])
    for j in range(2):
        sweep('Swept plume',[((-.056*j,y,z),w) for y,z,w in [
              (.037,1.835,.032),(.095,1.94,.061),(.192,1.987-.023*j,.068),
              (.304,1.961-.036*j,.055),(.426,1.843-.04*j,.014)]],
              'device' if j==0 else 'field',7,ref=(1,0,0))
    hand(-1,(-.379,-.005,1.089),(-.286,-.191,.953),'gunmetal','shoe',bracer='pewter')
    p=hand(1,(.337,-.012,1.086),(.446,-.222,1.163),'gunmetal','shoe',bracer='pewter')
    with pose(M.Translation(p) @ rot('Y',1) @ rot('Z',-12)):
        lathe('Long stave',[(-.993,.033,.033),(-.943,.028,.028),(.654,.03,.03),
              (.877,.036,.036),(.989,.012,.012)],'shoe',8,['old brass','shoe','old brass','tin'])
        panel('Axe',[(.0,-.026,.797),(.112,-.031,.82),(.21,-.031,.887),
              (.231,-.034,.739),(.196,-.029,.578),(.122,-.033,.682),(.0,-.026,.696)],
              (0,.063,0),'pewter','tin')
        panel('Silver edge',[(.16,-.039,.847),(.21,-.039,.888),(.231,-.039,.739),
              (.196,-.039,.577),(.149,-.039,.64),(.177,-.039,.749)],
              (0,.078,0),'silver','tin')
        panel('Fluke',[(.01,-.027,.824),(-.159,-.027,.799),(-.195,-.027,.72),
              (-.124,-.027,.753),(.007,-.027,.697)],(0,.059,0),'pewter')


views.update(fireLance=-11,arquebusier=7,janissary=-14,companyGuard=-14)
ranks['late']=['fireLance','arquebusier','janissary','companyGuard']

def fireLance():
    skin='ochre'
    outfit('fireLance',skin,hem=.533,body='device',boots=True,legs='warm grey',slope=.014)
    woven.shoulders('field')
    cuirass('cordovan','old brass',stepped=True)
    cape('field',.651,-.056,.302)
    court.wrap('device','wool recess',1.389,1.48,.214,slope=-.018)
    with pose(shift(0,-.022) @ rot('Z',8)):
        woven.blank_face(skin)
        lathe('Broad iron cap',[(1.673,.204,.212),(1.68,.226,.228),
              (1.7,.226,.228),(1.743,.155,.163),(1.79,.129,.134),
              (1.867,.042,.044),(1.889,.021,.021)],'gunmetal',14,
              ['black iron','gilt edge','gunmetal','cold steel','cold steel','old brass'])
        lathe('Button',[(1.851,.043,.043),(1.893,.042,.042),(1.93,.024,.024)],'gilt edge',8)
    p=hand(-1,(-.325,-.031,1.093),(-.379,-.239,1.197),'device',skin,bracer='cordovan')
    hand(1,(.329,-.055,1.058),(.054,-.332,.908),'device',skin,bracer='cordovan')
    # A painted banner and short, banded top are visible above the hat.
    with pose(M.Translation(p) @ rot('Y',-4) @ rot('Z',18)):
        lathe('Pole',[(-1.01,.032,.032),(-.92,.031,.031),(.522,.029,.029),
              (.565,.047,.047),(.592,.046,.046),(.971,.046,.046),
              (.999,.057,.057),(1.025,.057,.057),(1.036,.044,.044)],'cordovan',9,
              ['old brass','calfskin','old brass','gilt edge','gunmetal','old brass','gilt edge','gunmetal'])
        lathe('Binding',[(.771,.048,.048),(.807,.049,.049)],'old brass',9)
        rows=[[(-x,y,h),(-x,y-.008,h-.095-.021*cos(x*18))] for x,y,h in
            [(.01,.004,.519),(.091,-.031,.54),(.159,.034,.49),(.235,.056,.485)]]
        fabric('Pennon',rows,(0,.015,0),'device',['device','field','device'])
    court.wallet(.202,-.116,.952,28,.913)

def long_prop(p,tilt):
    with pose(M.Translation(p) @ rot('Y',tilt)):
        panel('Walnut silhouette',[(-.104,-.043,-.682),(.058,-.043,-.682),
              (.034,-.043,-.257),(.045,-.043,.363),(-.039,-.043,.362),(-.042,-.043,-.263)],
              (0,.086,0),'walnut shell','calfskin')
        lathe('Dark shaft',[(.231,.036,.036),(.319,.037,.037),(.332,.04,.04),(.336,.056,.056),(.388,.056,.056),
              (.827,.037,.037),(.855,.043,.043),(.91,.043,.043)],'gunmetal',9,
              ['black iron','old brass','gilt edge','old brass','gunmetal','old brass','cold steel'])
        pin('Brass disc',(0,0,-.169),(0,-.054,-.169),.037,'old brass',8)

def arquebusier():
    skin='honey'
    outfit('arquebusier',skin,boots=True,legs='warm grey',hem=.642,body='device',width=.306)
    woven.shoulders('field')
    cuirass('cold steel','tin')
    court.wrap('field','fold',1.42,1.49,.212,slope=-.027)
    court.strap([(.186,-.157,1.442),(.144,-.214,1.346),(.052,-.263,1.236),
                 (-.103,-.237,1.154),(-.186,-.162,1.019)],.034,'suede',-1)
    with pose(shift(0,-.016) @ rot('Z',12)):
        woven.blank_face(skin)
        rings=[]
        for z,w,d,k in [(1.676,.161,.249,1),(1.688,.18,.261,1),(1.703,.18,.263,1),
               (1.722,.143,.159,.38),(1.807,.133,.14,.19),(1.892,.049,.09,0),
               (1.946,.018,.075,0)]:
            rings.append([(w*sin(a),-d*cos(a)-.025,z+k*(.091*cos(a)**6-.051))
                          for a in (i*pi/8 for i in range(16))])
        sections('High comb morion',rings,'pewter',['gunmetal','old brass','gunmetal','pewter','pewter','tin'])
        sweep('Brush',[((-.112,y,z),r) for y,z,r in
              [(-.016,1.729,.025),(.094,1.89,.061),(.245,1.946,.05),(.368,1.95,.009)]],
              'device',7,ref=(1,0,0))
    p=V((.004,-.368,1.149))
    axis=rot('Y',-44).to_3x3() @ V((0,0,1))
    for s in [-1,1]:
        e=(-.314,-.156,1.171) if s<0 else (.358,-.07,1.084)
        hand(s,e,p-s*.309*axis,'device',skin,band='field')
    long_prop(p,-44)
    court.wallet(-.189,-.134,.95,-29,1.09)

def janissary():
    skin='clay flesh'
    outfit('janissary',skin,hem=.354,body='device',boots=True,legs='cordovan',breeches=True,
           slope=.044,width=.33)
    woven.shoulders('device',True)
    court.wrap('field','fold',1.348,1.466,.224,slope=-.05)
    lathe('Sash',[(.968,.229,.182),(1.005,.236,.187),(1.098,.228,.18),
           (1.111,.204,.166)],'sienna',14,['old brass','sienna','gilt edge'])
    with pose(shift(0,-.03) @ rot('Z',5)):
        woven.blank_face(skin)
        lathe('Folded cap',[(1.673,.131,.141,0,-.022),(1.714,.146,.155,0,-.025),
              (1.737,.143,.155,0,-.022),(1.938,.114,.11,0,.013),(2.008,.129,.11,0,.041),
              (2.026,.088,.075,0,.045)],'field',12,
              ['old brass','gilt edge','field','field','fold'])
        rows=[[(w*u,y+.029*u*u,z+.014*cos(4*u)) for u in (-1,-.6,-.2,.2,.6,1)]
             for w,y,z in [(.101,.099,2.011),(.137,.18,1.966),(.137,.19,1.84),
                   (.112,.157,1.666),(.166,.252,1.383),(.168,.257,1.346)]]
        fabric('Cap tail',rows,(0,-.034,0),'field',['field']*4+['device'])
        pin('Cap badge',(0,-.13,1.744),(0,-.189,1.749),.044,'old brass')
        panel('Cap ornament',[(-.029,-.164,1.748),(0,-.116,1.927),
            (.029,-.164,1.748)],(0,.031,0),'gilt edge')
    p=hand(-1,(-.304,-.031,1.141),(-.368,-.24,1.132),'device',skin,band='field')
    long_prop(p,-12)
    hand(1,(.365,.0,1.038),(.228,-.188,1.02),'device',skin,band='field')
    court.wallet(.158,-.157,.951,17,.92)

def companyGuard():
    skin='cocoa'
    outfit('companyGuard',skin,body='device',hem=.504,boots=True,
           legs='field',left=(-.171,.034,-9),right=(.165,-.063,20))
    woven.shoulders('device')
    with pose(shift(0,-.022,0) @ rot('Z',-4)):
        woven.blank_face(skin)
        lathe('Head wrap',[(1.663,.131,.138),(1.737,.167,.173),
              (1.826,.145,.151),(1.88,.073,.087)],'field',13)
        for z,a in [(1.702,14),(1.752,-13),(1.799,9)]:
            with pose(about((0,0,z),rot('Y',a))):
                lathe('Folded linen',[(z-.041,.149,.162,0,-.017),
                      (z,.184,.188,0,-.017),(z+.047,.149,.16,0,-.017)],'field',13,['fold','field'])
        pin('Jewel',(0,-.148,1.758),(0,-.217,1.758),.039,'old brass',9)
    for s in (-1,1):
        row=[[(s*(x+f*.033),y+.007*s,z+.038*f) for f in (-1,1)] for x,y,z in
             [(-.124,-.012,1.466),(-.157,-.154,1.396),
              (-.055,-.201,1.282),(.075,-.196,1.155),(.15,-.148,1.056)]]
        fabric('Cross belt',row,(0,.025,0),'field')
    court.wrap('field','fold',1.436,1.507,.169,slope=.018)
    grip=rot('X',17) @ rot('Y',-16)
    p=hand(-1,(-.312,.049,1.076),(-.387,-.234,1.084),'device',skin,band='old brass',grip=grip)
    blade(p,grip,.678,broad=.059,curve=.221,lower=.151,yaw=55)
    hand(1,(.34,.001,1.076),(.322,-.127,.844),'device',skin,band='old brass')
    court.wallet(.172,-.116,.971,28,1.121)


paint('ember','EE4B19')
paint('flame','FF9B19')
paint('heart','FFEA8D')
views.update(naffatun=-12)
ranks['charter']=['naffatun']

def naffatun():
    skin='ochre'
    outfit('naffatun',skin,hem=.505,guard='pewter',boots=True,breeches=False,
           left=(-.165,.042,-19),right=(.153,-.049,12),slope=.054)
    cape('field',.42,.139,.352,'device')
    cuirass('oiled bronze','gilt edge',stepped=True)
    pauldrons('oiled bronze','old brass',2)
    with pose(shift(0,-.014) @ scale(1,1.21,1)):
        court.wrap('device','wool recess',1.36,1.484,.233,slope=-.031)
    # A pointed cap rising through two turns of linen.
    with pose(shift(0,-.023,0) @ rot('Z',-12)):
        woven.blank_face(skin)
        lathe('Conical helm',[(1.64,.156,.17),(1.766,.167,.184),(1.847,.124,.132),
              (1.922,.045,.05),(1.936,.044,.044),(1.985,.012,.012)],
              'pewter',12,['gunmetal','pewter','pewter','old brass','gilt edge'])
        for z,a in [(1.708,12),(1.751,-13)]:
            with pose(about((0,0,z),rot('Y',a))):
                lathe('Turban fold',[(z-.056,.149,.166,0,-.012),(z-.022,.193,.206,0,-.012),
                      (z+.025,.187,.202,0,-.012),(z+.052,.158,.163,0,-.012)],
                      'milk',13,['oat','parchment','milk'])
        pin('Brooch',(0,-.16,1.737),(0,-.222,1.737),.041,'bright brass',8,.033)

    q=hand(1,(.293,-.019,1.125),(.319,-.294,1.027),'field','cordovan',bracer='cordovan')
    roundel(q,.294,28,colour='field',trim='device',design='petals')
    # The throwing hand cups the foot of the jar. Keep the flame clear of the
    # face from the steep board camera as well as from the front.
    p=hand(-1,(-.43,.074,1.17),(-.547,-.128,1.386),'field','cordovan',
           bracer='cordovan',grip=rot('Y',-16))
    with pose(shift(*p) @ rot('Y',-7)):
        lathe('Oil jar',[(.028,.079,.079),(.062,.121,.121),(.134,.169,.169),
              (.216,.177,.177),(.25,.168,.168),(.303,.122,.122),(.329,.072,.072),
              (.358,.063,.063),(.365,.086,.086),(.398,.086,.086),(.404,.058,.058)],
              'clay',12,['espresso','cherry','clay','gold','clay','buff',
                         'walnut','old brass','bright brass','soot'],caps=('cherry','soot'))
        for side in (-1,1):
            sweep('Jar handle',[((side*x,0,z),.018) for x,z in
                  [(.067,.35),(.141,.347),(.17,.299),(.152,.247)]],'cherry',6)
        pin('Pitch wick',(0,0,.4),(0,0,.475),.038,'soot')
        # Three swept tongues form a single, windblown silhouette.
        lathe('Outer flame',[(.422,.043,.045),(.507,.114,.096),(.595,.082,.066,-.016,0),
              (.69,.047,.035,.027,.012),(.812,.003,.005,.007,.043)],
              'ember',8,['ember','ember','flame','flame'])
        lathe('Bright centre',[(.44,.026,.025,0,-.039),(.507,.068,.056,.008,-.06),
              (.566,.049,.038,.018,-.065),(.673,.004,.006,-.019,-.054)],
              'flame',7,['flame','heart','heart'])
        lathe('Fork',[(.457,.034,.032,-.04,.01),(.54,.056,.048,-.082,.012),
              (.66,.005,.006,-.123,.04)],'ember',7,['ember','flame'])



# The two actual upgrade chains are together. Independent pieces on the second row.
layout=[ranks['line']+ranks['late'][:2]+ranks['charter'],ranks['variants']+ranks['late'][2:]]
