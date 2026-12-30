"""Twelve layouts as rows of blocks on the grid.
A row has one main block (normal text flow) and any number of side blocks (Word frames:
ordinary paragraphs placed beside the text, so parsers still read them in order)."""
from grids import GRIDS
from content import PEOPLE
GREY='767676'
class Doc:
    def __init__(s,i,text,display,**over):
        s.g=GRIDS[i]; s.p=PEOPLE[i]; s.rows=[]; s.foot=None
        s.T=dict(size=10,lines=1,color='000000',track=0,align='left',caps=False,fit=0); s.T.update(text)
        s.D={**s.T,**display}; s.styles={}
        t,d=s.T,s.D
        for n,b in {'Normal':t,'Title':d,'Subtitle':t,'Summary':t,'Contact':t,'Heading 1':t,'Heading 2':t,'Employer':t,'Date':t,'Description':t,'Skill':t,'Education':t}.items():
            s.styles[n]={**b,**over.get(n.replace(' ','_'),{})}
    def x(s,c): return s.g['colX'][c-1]-s.g['left']
    def w(s,a,b): return s.x(b)+s.g['colWidth']-s.x(a)
    def row(s,main,sides=(),gap=1,rule=0,rule_from=1):
        """main / sides: (first column, last column, [paragraphs]); gap: empty lines after; rule: pt, sits above the row"""
        s.rows.append(dict(main=main,sides=list(sides),gap=gap,rule=rule,rule_from=rule_from))
P=lambda style,text,after=0:dict(style=style,text=text,after=after)
def contact(d,after=0): return [P('Contact',t) for t in d.p['contact']]
def job(j,n=2,date=True,desc=True):
    r=[P('Heading 2',j[0]),P('Employer',f'{j[1]}, {j[2]}')]
    if date: r.append(P('Date',j[3]))
    return r+([P('Description',' '.join(j[4][:n]))] if desc else [])
def edu(e,date=True): return [P('Education',e[0]),P('Employer',e[1])]+([P('Date',e[2])] if date else [])
def stack(groups,gap=1):
    out=[]
    for i,g in enumerate(groups):
        g=[dict(p) for p in g]
        if i<len(groups)-1: g[-1]['after']=gap
        out+=g
    return out
H=lambda t,after=0:P('Heading 1',t,after)
def skills(d): return [P('Description',', '.join(d.p['skills']))]
def skill_list(d): return [P('Skill',t) for t in d.p['skills']]
def extra(d): return [P('Description',t) for t in d.p['extra'][1]]
def F(font,**k): return dict(font=font,**k)

# Large type is reserved for the name, or the name and job title. Everything else is one text size.
def sections(d,a,z,h=(1,2),n=2,gap=2,rule=0,jobs=None,education=None,between=1):
    """The common run of sections: headings beside the text, on the same baseline."""
    p=d.p; L=lambda t:[(h[0],h[1],[H(t)])]
    d.row((a,z,stack(jobs or [job(j,n) for j in p['jobs']],between)),L('Experience'),gap=gap,rule=rule)
    d.row((a,z,education or stack([edu(e) for e in p['education']])),L('Education'),gap=gap,rule=rule)
    d.row((a,z,skills(d)),L('Skills'),gap=gap,rule=rule); d.row((a,z,extra(d)),L(p['extra'][0]),rule=rule)
def fulcrum():
    M='BDO Grotesk Medium'; D=dict(size=36,lines=3,track=-20); d=Doc(0,F(M),D,Subtitle=D); p=d.p
    d.row((3,6,[P('Subtitle',p['title'])]),[(1,2,[P('Title',p['name'])])],gap=2)
    d.row((3,6,[P('Summary',p['summary'])]),gap=1); d.row((3,6,contact(d)),gap=1)
    sections(d,3,6,gap=0,rule=.75); return d
def signal():
    B=dict(font='Ronzino Bold'); d=Doc(1,F('Ronzino',size=9),dict(font='Ronzino Bold',size=0,fit=1,lines=13,track=-45),Heading_1=B,Subtitle=B); p=d.p
    d.row((1,6,[P('Title',p['name'])]),gap=2)
    d.row((4,6,stack([[P('Summary',p['summary'])],[H('Experience')]+job(p['jobs'][0]),*[job(j) for j in p['jobs'][1:]],[H('Education')]+edu(p['education'][0]),[H('Skills')]+skills(d),[H(p['extra'][0])]+extra(d)])),
          [(1,3,[P('Subtitle',p['title'])]+contact(d))]); return d
def interval():
    D=dict(size=48,lines=4,track=-30); d=Doc(2,F('Ronzino',size=10),D,Subtitle={**D,'color':GREY},Date=dict(color=GREY)); p=d.p
    d.row((1,6,[P('Title',p['name']),P('Subtitle',p['title'])]),gap=5)
    d.row((3,6,[P('Summary',p['summary'])]),[(1,2,contact(d))],gap=3)
    sections(d,3,6); return d
def plinth():
    M='BDO Grotesk Medium'; d=Doc(3,F(M),dict(font='BDO Grotesk Bold',size=0,fit=2,lines=8,track=-45)); p=d.p
    d.foot=P('Title',p['name'])
    d.row((5,6,contact(d)[2:]),[(1,2,[P('Subtitle',p['name']),P('Subtitle',p['title'])]),(3,4,contact(d)[:2])],gap=5)
    d.row((3,6,[P('Summary',p['summary'])]),gap=3)
    sections(d,3,6,n=3); return d
def verso():
    I=dict(font='Newsreader Italic'); d=Doc(4,F('Newsreader',size=12),dict(size=0,fit=3,lines=4,track=-20),Heading_1=I,Subtitle=I,Date=I); p=d.p
    d.row((2,4,[P('Title',p['name'])]),gap=1)
    d.row((2,4,[P('Subtitle',p['title'])]+contact(d)),gap=2)
    d.row((2,4,[P('Summary',p['summary'])]),gap=2)
    sections(d,2,4,h=(1,1),n=3); return d
def ledger():
    M=dict(font='Geist Medium'); D=dict(font='Geist Medium',size=36,lines=3,track=-30)
    d=Doc(5,F('Geist',size=9),D,Subtitle=D,Heading_1=M,Heading_2=M,Education=M); p=d.p
    d.row((1,12,[P('Title',p['name']),P('Subtitle',p['title'])]),gap=2)
    d.row((8,12,[P('Summary',p['summary'])]),[(1,7,contact(d))],gap=2)
    for i,j in enumerate(p['jobs']):
        if i==0: d.row((1,12,[H('Experience')]),rule=.5,gap=0)
        d.row((8,12,[P('Description',' '.join(j[4][:2]))]),[(1,3,[P('Date',j[3])]),(4,7,job(j,date=False,desc=False))],rule=.5,gap=0)
    d.row((1,12,[H('Education')]),rule=.5,gap=0)
    for e in p['education']: d.row((4,12,edu(e,False)),[(1,3,[P('Date',e[2])])],rule=.5,gap=0)
    d.row((4,10,skills(d)),[(1,3,[H('Skills')])],rule=.5,gap=0)
    d.row((4,12,extra(d)),[(1,3,[H(p['extra'][0])])],rule=.5); return d
def monolith():
    d=Doc(6,F('BDO Grotesk Medium',size=11,track=0),dict(size=0,fit=4,lines=4,track=-40)); p=d.p
    d.row((2,4,[P('Title',p['name'])]),gap=1)
    d.row((2,4,[P('Subtitle',p['title'])]+contact(d)),gap=1)
    d.row((2,4,[P('Summary',p['summary'])]),gap=1)
    sections(d,2,4,h=(1,1),gap=1,education=[P('Education',f'{e[0]}, {e[1]}, {e[2]}') for e in p['education']]); return d
def overture():
    M='BDO Grotesk Medium'; D=dict(size=60,lines=5,track=-35); d=Doc(7,F(M),D,Subtitle={**D,'color':GREY},Date=dict(color=GREY)); p=d.p
    d.row((1,3,[P('Title',p['name']),P('Subtitle',p['title'])]),gap=3)
    d.row((2,3,[P('Summary',p['summary'])]),[(1,1,contact(d))],gap=2)
    d.row((1,3,[H('Experience')]),rule=.75,gap=1)
    for i,j in enumerate(p['jobs']): d.row((2,3,[P('Description',' '.join(j[4]))]),[(1,1,job(j,desc=False))],gap=1 if i<len(p['jobs'])-1 else 1)
    d.row((3,3,[H(p['extra'][0],1)]+extra(d)),[(1,1,[H('Education',1)]+edu(p['education'][0])),(2,2,[H('Skills',1)]+skills(d))],rule=.75); return d
def threshold():
    B=dict(font='Ronzino Bold'); d=Doc(8,F('Ronzino',size=10),dict(font='Ronzino Bold',size=0,fit=2,lines=6,track=-45),Heading_1=B,Subtitle=B,Heading_2=B,Education=B); p=d.p
    d.row((1,6,[P('Title',p['name'])]),gap=1)
    d.row((4,6,[P('Summary',p['summary'])]),[(1,3,[P('Subtitle',p['title'])]+contact(d))],gap=1)
    sections(d,4,6,h=(1,3),gap=0,rule=6); return d
def cadence():
    G='Sorts Mill Goudy'; D=dict(size=36,lines=3,track=-10); I={**D,'font':G+' Italic'}; d=Doc(9,F(G,size=12),D,Subtitle=I,Heading_1=dict(font=G+' Italic'),Date=dict(font=G+' Italic')); p=d.p
    d.row((1,6,[P('Title',p['name'])]),gap=0); d.row((2,6,[P('Subtitle',p['title'])]),gap=2)
    d.row((3,6,contact(d)),gap=1); d.row((3,6,[P('Summary',p['summary'])]),gap=3)
    sections(d,3,6,n=3); return d
def meridian():
    N='Newsreader'; K=dict(font='Marcellus',caps=True,track=60); d=Doc(10,F(N,size=11,align='center'),{**K,'size':0,'fit':2,'lines':4,'track':20},Heading_1={**K,'size':11},Date=dict(font=N+' Italic')); p=d.p
    d.row((1,6,[P('Title',p['name'])]),gap=1)
    d.row((2,5,[P('Subtitle',p['title'])]+contact(d)),gap=2)
    d.row((2,5,[P('Summary',p['summary'])]),gap=2)
    d.row((2,5,[H('Experience',1)]+stack([job(j) for j in p['jobs']])),gap=2)
    d.row((2,5,[H('Education',1)]+[P('Education',f'{e[0]}, {e[2]}') for e in p['education']]),gap=2)
    d.row((2,5,[H('Skills',1)]+skills(d)),gap=2)
    d.row((2,5,[H(p['extra'][0],1)]+extra(d))); return d
def quiet():
    d=Doc(11,F('Ronzino',size=10),{},Employer=dict(color=GREY),Date=dict(color=GREY),Subtitle=dict(color=GREY),Heading_1=dict(color=GREY)); p=d.p
    d.row((3,5,contact(d)),[(1,2,[P('Title',p['name']),P('Subtitle',p['title'])])],gap=14)
    d.row((3,5,[P('Summary',p['summary'])]),gap=2)
    sections(d,3,5,gap=1); return d
ALL=[fulcrum,signal,interval,plinth,verso,ledger,monolith,overture,threshold,cadence,meridian,quiet]
