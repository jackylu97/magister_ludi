"""Studio angles and exports for branches of the court roster."""
from math import radians, sin
from carving import pieces

def show(args,keys,root,proof,render,export,save,sculpt):
    height=getattr(sculpt,'height',2.53)
    aim=getattr(sculpt,'aim',1.138)
    unit=getattr(sculpt,'unit',1.55)
    def row(ids,offset=0,spacing=unit,y=0):
        return [(k,(i-(len(ids)-1)/2)*spacing,y,sculpt.views[k]+offset) for i,k in enumerate(ids)]
    if 'test' in args:
        w=max(len(keys)*unit+.36,3.0)
        render(proof/'group',row(keys),11,aim,w,int(w*284),int(height*284),3)
    if 'angles' in args:
        w=max(len(keys)*unit+.36,3.0)
        for yaw,angle in [(75,14),(167,23),(0,50)]:
            render(proof/f'side{yaw}',row(keys,yaw),angle,1.08 if yaw else .89,w,int(w*230),579,3)

    def sheet(elevation=12,turn=0,width=2820):
        rows=sculpt.layout
        gap=(height-.17 if elevation<40 else height-.27)/sin(radians(elevation))
        items=[]
        for j,ids in enumerate(rows):
            items+=row(ids,turn,unit-.02,gap*((len(rows)-1)/2-j))
        span=(unit-.02)*max(len(ids) for ids in rows)+.44
        frameHeight=len(rows)*height
        # Blender fits the longer axis for an orthographic camera.
        return (items,elevation,aim-.019 if elevation<40 else aim*.769,
                max(span,frameHeight),width,round(width*frameHeight/span))

    if 'sheet' in args:
        render(proof/'sheet',*sheet(width=min(1890,300*len(sculpt.layout[0]))),3)
    if 'export' in args and keys != list(sculpt.views):
        # A single new piece can be delivered without rewriting the full studio scene.
        for k in keys:export(k)
        return
    if 'deliver' in args or 'export' in args or 'album' in args:
        assert list(sculpt.views)==keys
        assert sorted(keys)==sorted(k for group in sculpt.layout for k in group)
        assert sorted(keys)==sorted(k for group in sculpt.ranks.values() for k in group)
        for k in keys:export(k)
        save(sheet())
        for objs in pieces.values():
            for obj in objs:obj.parent=None
    if 'album' in args:
        render(root/'lineup',*sheet(width=min(2180,404*len(sculpt.layout[0]))),6)
        render(root/'above',*sheet(50,0,min(1540,310*len(sculpt.layout[0]))),4)
        render(root/'reverse',*sheet(20,167,min(1540,310*len(sculpt.layout[0]))),4)
        sculpt.alternate_inks()
        render(root/'pachacuti',*sheet(width=min(1680,340*len(sculpt.layout[0]))),5)
    if 'deliver' in args or 'portraits' in args:
        render(root/'lineup',*sheet(),8)
        for file,ids in sculpt.ranks.items():
            span=len(ids)*unit+.38
            width=512*len(ids)
            render(root/file,row(ids),11,aim,span,width,round(width*height/span),7)
        render(root/'reverse',*sheet(20,167,2184),6)
        render(root/'above',*sheet(50,0,2184),6)
    if 'deliver' in args or 'palette' in args:
        sculpt.alternate_inks()
        render(root/'pachacuti',*sheet(width=2400),7)
