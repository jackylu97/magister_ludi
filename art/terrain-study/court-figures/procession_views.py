"""Exhibit the three new models and keep all seven pieces editable in one scene."""
from carving import pieces

def show(args,keys,root,proof,render,export,save,game_angle):
    trio=[('warrior',-2.088,0,-12),('chariot',-.298,0,-56),('chariotArcher',1.931,0,-52)]
    trio_ids=[row[0] for row in trio]
    pair=[('chariot',-1.087,0,-56),('chariotArcher',1.087,0,-52)]
    full=[('warrior',-4.87,0,-12),('archer',-3.467,0,13),('spearman',-2.025,0,-13),
          ('worker',-.571,0,-14),('settler',.94,0,-8),('chariot',2.742,0,-56),
          ('chariotArcher',4.952,0,-52)]
    if 'draft' in args:
        for a in (-12,55,145):
            render(proof/f'club{a}',[('warrior',0,0,a)],12,.955,2.26,570,580)
    if 'pair' in args:
        for name,angle,elevation in [('carts',-56,12),('sides',-86,7),('rear',125,25),
                                     ('fronts',-8,15),('above',-51,50)]:
            if name in args:
                view=[(k,x,y,angle) for k,x,y,_ in pair]
                render(proof/name,view,elevation,1.122 if elevation<40 else .757,4.61,1310,830)
    if 'check' in args:
        render(proof/'trio',trio,12,1.107,6.28,1450,693)
        render(proof/'seven',full,9,1.134,12.35,1860,490)
        game_angle(True,trio_ids)
    if 'deliver' in args or 'portraits' in args:
        render(root/'trio',trio,12,1.107,6.28,2140,1024,10)
        render(root/'chariots',pair,14,1.107,4.62,1840,1210,10)
        render(root/'lineup',full,9,1.134,12.35,2880,760,10)
        render(root/'reverse',[(k,x,y,a+165) for k,x,y,a in trio],22,1.039,6.42,1800,839,8)
    if 'deliver' in args or 'export' in args:
        assert set(keys)=={row[0] for row in full}
        for k in keys:export(k)
        save((full,9,1.134,12.35,2880,760))
        for group in pieces.values():
            for obj in group:obj.parent=None
    if 'deliver' in args or 'compare' in args:
        import tailored_figures
        revised=pieces['warrior']
        tailored_figures.warrior()
        pieces['earlier']=pieces['warrior']
        pieces['warrior']=revised
        render(root/'warrior-change',[('earlier',-.713,0,-12),('warrior',.78,0,-12)],
               12,.926,3.15,1350,980,9)
    if 'deliver' in args or 'tiles' in args:
        game_angle(False,trio_ids)
