"""Mounted branches. The two chariots supply the proportions for riders and horses."""
from math import pi,sin,cos
from carving import (V,M,begin,plinth,shift,rot,pose,about,paint,lathe,sweep,pin,
                     sections,panel,fabric,pieces,pigments)
import procession as team
import woven_figures as woven
import tailored_figures as court
from draped_figures import scale
from travellers_figures import chariot, chariotArcher, alternate_inks, hood, shawl
from court_kit import hand,blade,roundel,helmet,cuirass,pauldrons,cape
from foot_figures import bow,quiver

height=2.96
unit=2.15
aim=1.27
views=dict(chariot=-53,horseman=-52,cataphract=-56,knight=-52,knightsTemplar=-54,
           chariotArcher=-51,horseArcher=-50,xiongnuHorseArcher=-53,camelArcher=-56,numidianCavalry=-49,
           gendarme=-52,mandekalu=-56,leonardosKnight=-53,warElephant=-52,ballistaElephant=-57)
ranks=dict(cavalry=list(views)[:5],riders=list(views)[5:10],heavy=list(views)[10:])
layout=list(ranks.values())

for name,value in {'dun':'C59568','sand':'DDB683','tawny':'B07B4C','elephant':'89818A',
                   'ear grey':'6D6570','tusk':'F9E5B8','deep grey':'514B54',
                   'blue steel':'565B6A','coal grey':'423B41'}.items():paint(name,value)

def saddle(ink,edging,long=False):
    for s in [-1,1]:
        rows=[]
        for t,x,z in [(0,.046,1.021),(.18,.172,.964),(.47,.226,.823),
                      (.858,.203,.691),(.947,.207,.674),(1,.207,.666)]:
            rows.append([(s*(x-.033*u*u*t+.009*cos(u*8)*t),-.218+.314*u,
                     z+.061*u*u+(.04*u+.027*cos(u*5))*t-.203*t*t*long)
                     for u in [i/5 for i in range(-5,6)]])
        fabric('Saddle blanket',rows,(-s*.021,0,-.012),ink,[edging,ink,ink,edging,ink])
    lathe('Saddle',[(.927,.193,.24,0,-.22),(1.013,.191,.218,0,-.223),
          (1.045,.113,.146,0,-.21)],'shoe',12,['cordovan','calfskin'])
    for s in [-1,1]:
        sweep('Chest band',[((s*.154,-.376,.941),.038),
            ((s*.186,-.579,.896),.047),((s*.126,-.667,.856),.042),
            ((0,-.693,.837),.041)],ink,7,ref=(0,0,1))
    pin('Breast medallion',(0,-.673,.84),(0,-.806,.84),.056,'old brass',9)

def barding(ink,trim,metal='pewter',mechanical=False):
    lathe('Chest armour',[(.559,.158,.169,0,-.553),(.598,.193,.222,0,-.534),
          (.834,.212,.225,0,-.542),(.937,.165,.194,0,-.555)],
          ink,12,[trim,ink,ink])
    for i in range(4):
        t=i/3
        z=.92+.093*i
        w=.177-.053*t
        d=.207-.047*t
        y=-.528-.127*t*t
        lathe('Neck scale',[(z-.06,w,d,0,y),(z-.041,w+.007,d+.008,0,y),
            (z+.075,w-.012,d-.02,0,y-.025)],metal,10,[trim,metal])
    if mechanical:
        for s in [-1,1]:
            for y,z in [(-.531,.806),(-.029,.805)]:
                with pose(shift(.186*s,y,z) @ rot('Y',90*s)):
                    lathe('Sun wheel',[(-.044,.132,.132),(.026,.131,.131),(.039,.099,.099),
                          (.046,.081,.081)],'old brass',10,['bronze','gilt edge','cold steel'])
                    for i in range(8):
                        with pose(rot('Z',i*45)):
                            pin('Tooth',(0,.042,.02),(0,.146,.02),.021,'gilt edge',5)

def camel():
    lathe('Camel hump',[(.841,.134,.153,0,-.051),(1.038,.169,.196,0,.015),
          (1.251,.127,.149,0,.026),(1.304,.072,.107,0,.042)],'dun',10)
    sweep('Camel neck',[((0,y,z),d,w) for y,z,w,d in [
          (-.482,.806,.155,.191),(-.664,.814,.137,.159),(-.768,.921,.108,.127),
          (-.796,1.109,.087,.101),(-.814,1.376,.074,.084),(-.86,1.477,.091,.082)]],
          'dun',10,ref=(1,0,0))
    lathe('Camel face',[(1.377,.072,.162,0,-.991),(1.425,.112,.189,0,-.993),
          (1.515,.124,.182,0,-.958),(1.588,.097,.126,0,-.899),
          (1.61,.07,.071,0,-.896)],'sand',10,['tawny','sand','dun','dun'])
    for s in (-1,1):
        pin('Ear',(s*.051,-.869,1.534),(s*.134,-.816,1.628),.048,'dun',6,.013)
        pin('Eye',(s*.088,-.98,1.519),(s*.12,-.993,1.516),.018,'charcoal',8)
        pin('Nose',(s*.052,-1.143,1.465),(s*.071,-1.16,1.464),.014,'shoe',7)
        pin('Halter',(s*.111,-.886,1.513),(s*.103,-1.063,1.442),.014,'shoe')
    with pose(shift(0,-1.057,1.451) @ rot('X',90)):
        lathe('Band',[(-.018,.127,.095),(.021,.125,.093)],'device',10)
    sweep('Tail',[((0,.083,.861),.035),((0,.163,.586),.026),
          ((0,.193,.374),.053),((0,.198,.274),.028)],'tawny',8)
    return [V((s*.107,-1.061,1.446)) for s in [-1,1]]

def horse(key,white,cloth,trim,heavy):
    if key=='camelArcher':
        team.barrel(False)
        for obj in list(pieces[key]):
            if obj.name.split('.')[0]=='Neck':
                import bpy
                pieces[key].remove(obj)
                bpy.data.objects.remove(obj,do_unlink=True)
            elif obj.name.split('.')[0] in ('Barrel','Foreleg','Haunch'):
                for i,mat in enumerate(obj.data.materials):
                    if mat.name in ('sorrel','chestnut','seal'):
                        obj.data.materials[i]=pigments['dun' if mat.name=='sorrel' else 'tawny']
        bits=camel()
    else:
        team.barrel(white)
        team.horse_hair(white)
        bits=team.horse_head(white)
    saddle(cloth,trim,heavy)
    if heavy:barding(cloth,trim,'bronze' if key=='leonardosKnight' else 'cold steel',key=='leonardosKnight')
    return bits

def riding_legs(ink,heavy=False):
    for s in [-1,1]:
        sweep('Thigh',[((s*.041,-.206,1.026),.088),((s*.14,-.244,1.011),.079),
              ((s*.211,-.348,.897),.073),((s*.219,-.369,.825),.064)],ink,8,ref=(0,1,0))
        sweep('Riding boot',[((s*.216,-.362,.866),.065),((s*.234,-.328,.757),.06),
              ((s*.239,-.291,.599),.049),((s*.241,-.308,.551),.041)],'gunmetal' if heavy else 'shoe',8,ref=(1,0,0))
        lathe('Foot',[(.539,.052,.104,s*.244,-.349),(.574,.053,.112,s*.244,-.347),
              (.622,.04,.063,s*.239,-.312)],'gunmetal' if heavy else 'shoe',8)
        pin('Stirrup',(s*.19,-.362,.534),(s*.298,-.362,.534),.015,'brass',7)

def heater(p,cross,metal):
    with pose(M.Translation(p) @ rot('Z',61) @ shift(0,-.129,0)):
        pin('Handle',(0,.117,-.133),(0,.117,.133),.034,'shoe')
        for z in [-.108,.108]:pin('Rest',(0,.127,z),(0,-.03,z),.028,'old brass')
        for j,r in enumerate([1,.899]):
            y=-.039*j
            panel('Heater',[(r*x,y,r*z) for x,z in [
                  (-.264,.341),(.264,.341),(.25,-.084),(.182,-.223),
                  (0,-.374),(-.182,-.223),(-.25,-.084)]],
                  (0,.047,0),('field' if cross else 'device') if j else metal)
        with pose(shift(0,-.045,.033)):
            if cross:
                for a in [0,90]:
                    with pose(rot('Y',a)):
                        panel('Cross',[(x,-.007,z) for x,z in [(-.048,-.212),(.048,-.212),
                              (.048,.211),(-.048,.211)]],(0,.026,0),'device')
            else:
                for s in [-1,1]:
                    panel('Chevron',[(0,-.006,.143),(.207*s,-.006,-.013),(.207*s,-.006,-.109),
                           (0,-.006,.044)],(0,.021,0),'field')


def rider(key):
    pale=key in ('knight','mandekalu','horseArcher','leonardosKnight','numidianCavalry')
    heavy=key in ('knight','cataphract','knightsTemplar','gendarme','leonardosKnight')
    bowman=key in ('horseArcher','xiongnuHorseArcher','camelArcher')
    cloth,trim=('field','device') if key in ('knightsTemplar','horseArcher','gendarme','mandekalu') else ('device','field')
    skin='cocoa' if key in ('numidianCavalry','mandekalu') else 'ochre'
    begin(key)
    with pose(scale(1.184,1.541,1)):plinth()
    with pose(shift(0,.363,0)):
        bits=horse(key,pale,cloth,trim,heavy)
        riding_legs('cordovan' if not heavy else 'gunmetal',heavy)
        frame=shift(0,-.195,1.032) @ rot('Z',24 if not bowman else 32) @ scale(.78,.78,.78) @ shift(0,0,-.834)
        with pose(frame):
            woven.neck(skin)
            woven.smock(.785,.239,cloth,trim)
            if heavy:
                brass=key=='leonardosKnight'
                armour='old brass' if brass else 'pewter'
                cuirass(armour,'gilt edge',stepped=key=='cataphract')
                pauldrons(armour,'gilt edge' if brass else 'tin')
                cape(cloth,.863,.1,.297,trim)
                court.wrap(trim,'fold',1.406,1.489,.21)
                helmet(skin,-11,armour,'bright brass' if brass else 'tin',
                       style='legion' if key=='cataphract' else 'slit' if key!='knight' else 'visor',
                       crest=trim if key in ('gendarme','leonardosKnight') else None)
                if key=='gendarme':
                    for i in range(2):
                        sweep('Ostrich feather',[((-.041*i,y,z),w) for y,z,w in [
                            (.05,1.911,.051),(.16,2.096,.098),(.294,2.149,.09),
                            (.487,2.095,.078),(.629,1.961,.021)]],cloth if i else trim,7,ref=(1,0,0))
            else:
                woven.shoulders(trim)
                shawl(cloth,pinch=-.8,hooded=key=='horseArcher')
                if key=='horseArcher':hood(skin,-8)
                elif key=='camelArcher':
                    woven.hood(skin,True,-12)
                elif key=='numidianCavalry':
                    woven.blank_face(skin)
                    lathe('Curls',[(1.706,.153,.162,0,-.018),(1.794,.149,.168,0,-.029),
                          (1.835,.086,.11)],'charcoal',10)
                elif key=='mandekalu':
                    woven.blank_face(skin)
                    for a,z in [(15,1.721),(-14,1.769),(7,1.842)]:
                        with pose(shift(0,-.027,z) @ rot('Y',a)):
                            lathe('Head cloth',[(-.059,.149,.142),(0,.181,.188),(.061,.152,.167)],'device',11)
                elif key=='xiongnuHorseArcher':
                    woven.cap(skin,True,-9)
                    lathe('Fur brim',[(1.65,.156,.162,0,-.046),(1.74,.164,.169,0,-.046)],'shoe',12)
                    sweep('Top tassel',[((0,0,1.846),.041),((0,.061,1.936),.053),
                        ((0,.199,1.824),.034),((0,.217,1.695),.019)],'device',6,ref=(1,0,0))
                else:woven.cap(skin,False,-9)
            handmat='shoe' if heavy else skin
            s=-1 if bowman else 1
            q=hand(s,(s*.34,-.073,1.076),(s*.194,-.426,1.155),
                   'cold steel' if heavy else 'calfskin',handmat,band=trim)
            if bowman:
                with pose(shift(-.048,.021,.04)):quiver(key)
                p=hand(1,(.347,-.052,1.114),(.611,-.194,1.182),'calfskin',skin,band='device')
                bow(p,key!='horseArcher',1)
            else:
                p=hand(-1,(-.344,-.05,1.146),(-.494,-.221,1.274),
                       'gunmetal' if heavy else 'calfskin',handmat,band=trim)
                if key in ('knight','knightsTemplar','gendarme','leonardosKnight'):
                    heater(q,key=='knightsTemplar','gilt edge')
                elif key!='horseman':roundel(q,.263,57,colour=trim,trim=cloth,design='rays')
                if key in ('horseman','mandekalu','leonardosKnight'):
                    blade(p,-22,.718,broad=.077,curve=.262 if key=='mandekalu' else 0)
                else:
                    for i in range(2 if key=='numidianCavalry' else 1):
                        with pose(M.Translation(p) @ rot('X',18 if key=='cataphract' else 1) @ rot('Y',-6-i*13)):
                            lathe('Staff',[(-.914,.032,.032),(.907,.031,.031),(.94,.043,.043)],
                              'calfskin',8,['calfskin','old brass'])
                            lathe('Lance',[(.921,.032,.032),(.985,.059,.059),
                                  (1.178,.007,.007)],'tin',5,['gunmetal','tin'])
                            if key in ('knight','gendarme'):
                                fabric('Streamer',[[(0,y,z),(0,y,z-.152)] for y,z in
                                    [(0,.898),(.136,.884),(.299,.921),(.52,.897)]],
                                    (.02,0,0),cloth,[cloth,trim,cloth])
        for s,bit in zip([-1,1],bits):
            sweep('Rein',[(bit,.012),((s*.18,-.645,1.074),.012),
                ((s*.202,-.47,1.127),.011),(frame @ q,.014)],'shoe',5,ref=(0,0,1))

def horseman():rider('horseman')
def knight():rider('knight')
def cataphract():rider('cataphract')
def horseArcher():rider('horseArcher')
def xiongnuHorseArcher():rider('xiongnuHorseArcher')
def knightsTemplar():rider('knightsTemplar')
def gendarme():rider('gendarme')
def mandekalu():rider('mandekalu')
def leonardosKnight():rider('leonardosKnight')
def numidianCavalry():rider('numidianCavalry')
def camelArcher():rider('camelArcher')


def elephant(key,platform):
    begin(key)
    with pose(scale(1.435,1.847,1)):plinth()
    ink,trim=('device','field') if platform else ('field','device')
    lathe('Elephant body',[(.564,.151,.273,0,.041),(.651,.251,.46,0,.062),
         (.883,.329,.523,0,.048),(1.174,.301,.458,0,.098),
         (1.316,.189,.283,0,.069)],'elephant',14)
    for s in [-1,1]:
        for v in [-1,1]:
            y=.043+.296*v
            dy=s*v*.084
            x=s*.174
            lathe('Pillar',[(.148,.121,.139,x,y+dy),(.218,.113,.127,x,y+dy),
                  (.317,.089,.093,x,y+.87*dy),(.523,.099,.108,x,y+.43*dy),
                  (.735,.127,.157,x,y),(.856,.123,.164,x,y),(1.019,.094,.174,x,y)],
                  'elephant',10,['ear grey','elephant','elephant','elephant','elephant','elephant'])
            for a in [-.052,.019,.077]:
                lathe('Toe',[(.15,.022,.022,x+a,y+dy-.116),(.188,.019,.02,x+a,y+dy-.106)],'mouse',6)
        rows=[]
        for t,x,z in [(0,0,1.324),(.43,.291,1.279),(.718,.386,.96),(.88,.358,.773),
                      (.941,.362,.746),(1,.366,.721)]:
            rows.append([(s*(x-.021*u*u*t+.008*cos(7*u)*t),.091+.397*u,
                          z+.092*u*u*t-.118*t*max(0,1-abs(u)*1.76)) for u in [i/5 for i in range(-5,6)]])
        fabric('Processional carpet',rows,(-s*.027,0,-.028),ink,[ink,ink,ink,trim,'old brass'])
        pin('Gold boss',(s*.317,.091,.861),(s*.416,.091,.861),.076,'gilt edge')
    sweep('Whisk',[((0,.513,.97),.031),((0,.615,.678),.025),((-.051,.651,.449),.021),
           ((-.073,.621,.394),.054),((-.087,.584,.291),.02)],'ear grey',7)
    with pose(about((0,-.384,1.076),rot('Z',9))):
        lathe('Elephant brow',[(.732,.122,.139,0,-.503),(.921,.232,.236,0,-.504),
              (1.18,.262,.25,0,-.478),(1.365,.213,.196,0,-.458),
              (1.427,.072,.102,0,-.452)],'elephant',12)
        for s in [-1,1]:
            panel('Ear',[(s*x,y,z) for x,y,z in [(.139,-.551,1.262),
                  (.282,-.499,1.338),(.429,-.453,1.214),(.443,-.429,1.012),
                  (.323,-.383,.779),(.237,-.47,.866),(.137,-.599,1.054)]],
                  (-s*.01,.071,.015),'ear grey','elephant')
            pin('Eye',(s*.137,-.609,1.087),(s*.197,-.668,1.076),.026,'charcoal',8)
            sweep('Ivory tusk',[((s*x,y,z),r) for x,y,z,r in [
                  (.109,-.59,.937,.056),(.158,-.722,.802,.049),(.206,-.876,.78,.036),
                  (.233,-.968,.815,.025),(.255,-1.022,.9,.004)]],'tusk',8,ref=(1,0,0))
        sweep('Trunk',[((x,y,z),r) for x,y,z,r in [(0,-.606,1.133,.138),
              (0,-.704,.994,.12),(-.014,-.724,.759,.088),(.001,-.716,.522,.068),
              (.064,-.782,.401,.059),(.124,-.899,.413,.052),(.156,-.929,.499,.055)]],
              'elephant',10,ref=(1,0,0))
        fabric('Forehead cloth',[[(-w,y+.054,z),(0,y,z+.02),(w,y+.054,z)] for w,y,z in [
             (.117,-.353,1.451),(.181,-.584,1.447),(.188,-.76,1.269),
             (.131,-.826,1.121),(.106,-.839,1.079),(.049,-.853,.967)]],
             (0,.04,-.039),trim,[trim,trim,trim,'old brass',trim])
    lathe('Howdah',[(1.222,.25,.343,0,.083),(1.321,.32,.361,0,.083),
          (1.344,.321,.365,0,.083),(1.535,.337,.39,0,.083),
          (1.577,.358,.406,0,.083)],'walnut',8,['cedar','old brass',ink,'old brass'],.5)
    if platform:
        with pose(shift(0,-.071,1.684) @ rot('Z',-12)):
            pin('Turntable',(0,.136,-.182),(0,.136,.012),.112,'old brass')
            pin('Beam',(0,-.526,0),(0,.453,0),.055,'maple')
            for s in [-1,1]:
                sweep('Curved arm',[((s*x,y,0),r) for x,y,r in [
                    (0,-.257,.047),(.21,-.294,.037),(.381,-.212,.034),(.474,-.092,.022)]],
                    'shoe',7,ref=(0,0,1))
                pin('Line',(s*.471,-.092,0),(0,.302,0),.009,'wheat')
    with pose(shift(0,.274 if platform else .062,1.479) @ rot('Z',18) @ scale(.638,.638,.638)
              @ shift(0,0,-.844)):
        woven.neck('ochre')
        woven.smock(.744,.212,trim,ink)
        woven.shoulders(trim)
        shawl(ink,pinch=-.67)
        helmet('ochre',-11,'oiled bronze','gilt edge')
        for s in [-1,1]:
            p=hand(s,(s*.295,-.097,1.111),(s*.268,-.298,1.238),'ochre',band='device')
            if s<0 and not platform:
                lathe('Standard',[(.871,.036,.036,p.x,p.y),(2.446,.031,.031,p.x,p.y)],'bark',8)
                panel('Standard cloth',[(p.x,-.296,2.317),(p.x,.219,2.317),
                     (p.x,.208,1.938),(p.x,-.296,1.974)],(.024,0,0),trim)
                lathe('Finial',[(2.362,.041,.041,p.x,p.y),(2.45,.074,.074,p.x,p.y),
                      (2.563,.006,.006,p.x,p.y)],'gilt edge',6)

def warElephant():elephant('warElephant',False)
def ballistaElephant():elephant('ballistaElephant',True)
