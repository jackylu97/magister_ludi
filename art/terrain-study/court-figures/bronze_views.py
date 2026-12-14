"""Reproduce the same framing across the Bronze Age studies."""
def show(args,keys,root,proof,render,export,save,alternate=None):
    if 'inspect' in args:
        for a in (0,68,155):
            if a==155 and 'rear' not in args:continue
            row=[(key,(i-(len(keys)-1)*.5)*1.51,0,a+(-11 if i!=1 else 9)) for i,key in enumerate(keys)]
            render(proof/f'nile{a}',row,11,1.166,len(keys)*1.51,416*len(keys),790)

    full=[('warrior',-4.87,0,-12),('archer',-3.467,0,13),('spearman',-2.025,0,-13),
          ('worker',-.571,0,-14),('settler',.94,0,-8),('chariot',2.742,0,-56),
          ('chariotArcher',4.952,0,-52)]
    if 'civil' in args:
        civ=[('worker',-.79,0,-14),('settler',.775,0,-8)]
        render(proof/'civ-front',civ,12,1.063,3.05,1040,783,3)
        render(proof/'civ-high',civ,50,.89,3.05,980,650,3)
    if 'riders' in args:
        focus=[('archer',-.965,0,13),('chariotArcher',.742,0,-52)]
        render(proof/'rider',focus,14,1.16,3.78,1280,781,3)
        render(proof/'rider-side',[('archer',-.961,0,-74),('chariotArcher',.734,0,-102)],
               10,1.16,3.85,1220,707,3)
    if 'check' in args:
        render(proof/'nile-set',full,10,1.145,12.35,2120,561)
        render(proof/'nile-high',full,50,.871,12.35,1890,459)
    if 'deliver' in args or 'export' in args:
        from carving import pieces
        assert set(keys)=={row[0] for row in full}
        for k in keys:export(k)
        save((full,9,1.146,12.35,2880,755))
        for group in pieces.values():
            for obj in group:obj.parent=None
    if 'deliver' in args or 'portraits' in args:
        if 'travellers' in args:
            focus=[('worker',-2.02,0,-14),('settler',-.326,0,-8),('chariotArcher',1.463,0,-52)]
            render(root/'focus',focus,14,1.035,5.53,2060,938,10)
        render(root/'lineup',full,9,1.146,12.35,2880,755,10)
        infantry=[(k,-2.9+i*1.46,0,a) for i,(k,x,y,a) in enumerate(full[:5])]
        render(root/'infantry',infantry,8,1.156,7.6,2210,877,10)
        pair=[('chariot',-1.087,0,-56),('chariotArcher',1.087,0,-52)]
        render(root/'chariots',pair,14,1.107,4.62,1760,1160,10)
        reverse=[(k,x-(.22 if k=='warrior' else 0),y,a+165) for k,x,y,a in full]
        render(root/'reverse',reverse,22,1.045,12.51,2380,633,8)
    if alternate and ('deliver' in args or 'palette' in args):
        alternate()
        render(root/'pachacuti',full,9,1.146,12.35,2880,755,9)
