"""Layouts as rows of blocks on the grid.
A row has one main block (normal text flow) and any number of side blocks (Word frames:
ordinary paragraphs placed beside the text, so parsers still read them in order)."""
from grids import GRIDS
from content import PEOPLE
GREY='767676'
class Doc:
    def __init__(s,i,text,display,**over):
        s.g=GRIDS[i]; s.p=PEOPLE[i]; s.rows=[]; s.foot=[]
        s.T=dict(size=8.5,lines=1,color='000000',track=0,align='left',caps=False,fit=0); s.T.update(text)
        s.D={**s.T,**display}; s.styles={}
        t,d=s.T,s.D
        for n,b in {'Normal':t,'Title':d,'Subtitle':t,'Summary':t,'Contact':t,'Heading 1':t,'Heading 2':t,'Employer':t,'Date':t,'Description':t,'Skill':t,'Education':t}.items():
            s.styles[n]={**b,**over.get(n.replace(' ','_'),{})}
    def x(s,c): return s.g['colX'][c-1]-s.g['left']
    def w(s,a,b): return s.x(b)+s.g['colWidth']-s.x(a)
    def row(s,main,sides=(),gap=1,rule=0,rule_from=1):
        """main / sides: (first column, last column, [paragraphs][, lines to drop][, True = height is ignored]); gap: empty lines after; rule: pt, sits above the row"""
        s.rows.append(dict(main=main,sides=list(sides),gap=gap,rule=rule,rule_from=rule_from))
P=lambda style,text,after=0:dict(style=style,text=text,after=after)
F=lambda font,**k:dict(font=font,**k)
H=lambda t,after=0:P('Heading 1',t,after)
def contact(d): return [P('Contact',t) for t in d.p['contact']]
def job(j,date=True,desc=True,n=3):
    return [P('Heading 2',j[0]),P('Employer',f'{j[1]}, {j[2]}')]+([P('Date',j[3])] if date else [])+([P('Description',' '.join(j[4][:n]))] if desc else [])
def edu(e,date=True): return [P('Education',e[0]),P('Employer',e[1])]+([P('Date',e[2])] if date else [])
def skills(d): return [P('Description',', '.join(d.p['skills']))]
def skill_list(d): return [P('Skill',t) for t in d.p['skills']]
def lines(x): return [P('Description',', '.join(q for q in t if q)) for t in x[1]]
def stack(groups,gap=1):
    out=[]
    for i,g in enumerate(groups):
        g=[dict(p) for p in g]
        if i<len(groups)-1: g[-1]['after']+=gap
        out+=g
    return out
def under(d,which,after=0,n=3,lst=False):
    """sections with the heading above its text"""
    p=d.p; o=[]
    if 'x' in which: j=[job(q,n=n) for q in p['jobs']]; o+=[[H('Experience',1)]+j[0]]+j[1:]
    if 'e' in which: e=[edu(q) for q in p['education']]; o+=[[H('Education',1)]+e[0]]+e[1:]
    if 's' in which: o+=[[H('Skills',after)]+(skill_list(d) if lst else skills(d))]
    if '+' in which: o+=[[H(x[0],after)]+lines(x) for x in p['extras']]
    return stack(o)
def beside(d,head,main,date=None,role=None,rule=0,gap=2,between=1,rule_all=False,n=3,exp=True):
    """sections with the heading beside its text; dates and roles may keep columns of their own"""
    p=d.p; secs=[]
    def sides(i,name,dt,rl): return ([(*head,[H(name)])] if i==0 and head else [])+([(*date,[P('Date',dt)])] if date and dt else [])+([(*role,rl)] if rl else [])
    e=[]
    for i,j in enumerate(p['jobs']):
        if role: e.append(((*main,[P('Description',' '.join(j[4][:n]))]),sides(i if exp else 1,'Experience',j[3],job(j,not date,False)),between))
        else: e.append(((*main,job(j,not date,n=n)),sides(i,'Experience',j[3],None),between))
    secs.append(e); e=[]
    for i,q in enumerate(p['education']): e.append(((*main,edu(q,not date)),sides(i,'Education',q[2],None),between))
    secs+=[e,[((*main,skills(d)),sides(0,'Skills','',None),0)]]
    for x in p['extras']:
        if date: secs.append([((*main,[P('Description',t)]),sides(i,x[0],y,None),0) for i,(t,y) in enumerate(x[1])])
        else: secs.append([((*main,lines(x)),sides(0,x[0],'',None),0)])
    for s in secs:
        for i,(m,sd,g) in enumerate(s): d.row(m,sd,gap=gap if i==len(s)-1 else g,rule=rule if i==0 or rule_all else 0)

# One family per template. In the text, bold marks headings and job titles; regular carries everything else.
# Only the name and job title may be large. Their size and place give each page its shape, and one page has no
# large type at all. Rules are half-point hairlines.
def new(i,fam,size=8.5,**over):
    B=dict(font=fam+' Bold'); over={**dict(Heading_1=B,Heading_2=B,Education=B),**over}
    return Doc(i,F(fam,size=size),over.pop('name',B),**over)
def fulcrum():            # two facing blocks, bold against regular
    N=dict(size=40,lines=4,track=-25); d=new(0,'BDO Grotesk',name=dict(font='BDO Grotesk Bold',**N),Subtitle=N); p=d.p
    d.row((4,6,[P('Subtitle',p['title'])]),[(1,3,[P('Title',p['name'])])],gap=5)
    d.row((4,6,[P('Summary',p['summary'])]),[(1,3,contact(d))],gap=2)
    beside(d,(1,1),(4,6),date=(2,3),rule=.5,gap=1); return d
def signal():             # one line across the page, text low on the right
    d=new(1,'Ronzino',name=dict(font='Ronzino Bold',size=72,lines=7,track=-40)); p=d.p
    d.row((1,4,[P('Title',p['name'])]),gap=2)
    d.row((3,4,stack([[P('Summary',p['summary'])],under(d,'xes+')])),[(1,2,[P('Heading 2',p['title'])]+contact(d))]); return d
def interval():           # light name over grey title, everything hung left
    N=dict(size=44,lines=4,track=-30); G=dict(color=GREY); d=new(2,'Host Grotesk',size=9,name=N,Subtitle={**N,**G},Date=G); p=d.p
    d.row((1,8,[P('Title',p['name']),P('Subtitle',p['title'])]),gap=4)
    d.row((1,4,[P('Summary',p['summary'])]),[(7,8,contact(d))],gap=2)
    d.row((1,4,under(d,'xes+'))); return d
def plinth():             # the name is the ground line
    d=new(3,'BDO Grotesk',name=dict(font='BDO Grotesk Bold',size=84,lines=8,track=-45)); p=d.p; c=contact(d)
    d.foot=[P('Title',p['name'])]
    d.row((5,6,c[2:]),[(1,2,[P('Heading 2',p['name']),P('Subtitle',p['title'])]),(3,4,c[:2])],gap=3)
    d.row((3,5,[P('Summary',p['summary'])]),gap=1)
    beside(d,(1,2),(3,5),gap=1); return d
def verso():              # book page: large roman, small italic, deep margin
    I=dict(font='Newsreader Italic'); d=new(4,'Newsreader',size=9.5,name=dict(size=42,lines=4,track=-20),Date=I,Subtitle=I); p=d.p
    d.row((2,5,[P('Title',p['name'])]),gap=1)
    d.row((3,5,[P('Subtitle',p['title'])]+contact(d)),gap=2)
    d.row((3,5,[P('Summary',p['summary'])]),gap=2)
    beside(d,(2,2),(3,5),gap=1); return d
def ledger():             # a ruled table
    N=dict(size=30,lines=3,track=-30); d=new(5,'Geist',name=dict(font='Geist Bold',**N),Subtitle=N); p=d.p
    d.row((7,12,[P('Subtitle',p['title'])]),[(1,6,[P('Title',p['name'])])],gap=2)
    d.row((7,12,[P('Summary',p['summary'])]),[(1,6,contact(d))],gap=2)
    def sec(t): d.row((1,12,[H(t)]),rule=.5,gap=1)
    def line(i,dt,mid,text): d.row((7,12,text),[(1,2,[P('Date',dt)]),(3,6,mid)],rule=.5*(i>0),gap=0)
    sec('Experience')
    for i,j in enumerate(p['jobs']): line(i,j[3],job(j,False,False),[P('Description',' '.join(j[4]))])
    sec('Education')
    for i,e in enumerate(p['education']): line(i,e[2],[P('Education',e[0])],[P('Employer',e[1])])
    for x in p['extras']:
        sec(x[0])
        for i,(t,y) in enumerate(x[1]): a,b=t.split(', ',1); line(i,y,[P('Heading 2',a)],[P('Description',b)])
    d.row((7,12,skills(d)),[(1,6,[H('Skills')])],rule=.5); return d
def monolith():           # a stacked name against one column
    N=dict(size=44,lines=4,track=-30); d=new(6,'Geist',name=dict(font='Geist Bold',**N)); p=d.p
    d.row((3,4,stack([[P('Summary',p['summary'])],contact(d),under(d,'xes+',after=1)],2)),[(1,2,[P('Title',p['name']),P('Subtitle',p['title'])])]); return d
def overture():           # wide black and grey opening, text in the middle, dates at the edge
    N=dict(size=56,lines=5,track=-35); G=dict(color=GREY); d=new(7,'BDO Grotesk',name=dict(font='BDO Grotesk Bold',**N),Subtitle={**N,**G},Date=G); p=d.p
    d.row((1,4,[P('Title',p['name']),P('Subtitle',p['title'])]),gap=6)
    d.row((2,3,[P('Summary',p['summary'])]),[(1,1,contact(d))],gap=2)
    beside(d,(1,1),(2,3),date=(4,4),gap=1); return d
def threshold():          # hairline doorways, dates on the right
    d=new(8,'Ronzino',size=9,name=dict(font='Ronzino Bold',size=48,lines=5,track=-35)); p=d.p
    d.row((1,6,[P('Title',p['name'])]),gap=1)
    d.row((1,3,[P('Summary',p['summary'])]),[(5,6,[P('Heading 2',p['title'])]+contact(d))],gap=0)
    def sec(t,rows):
        d.row((1,6,[H(t)]),rule=.5,gap=1)
        for i,(m,dt) in enumerate(rows): d.row((1,3,m),[(5,6,[P('Date',dt)])] if dt else [],gap=(i<len(rows)-1)*(len(m)>1))
    sec('Experience',[(job(j,False),j[3]) for j in p['jobs']]); sec('Education',[(edu(e,False),e[2]) for e in p['education']])
    sec('Skills',[(skills(d),'')])
    for x in p['extras']: sec(x[0],[([P('Description',t)],y) for t,y in x[1]])
    return d
def cadence():            # steps, roman into italic
    N=dict(size=36,lines=3,track=-15); I=dict(font='Newsreader Italic'); d=new(9,'Newsreader',size=9.5,name=N,Subtitle={**N,**I},Date=I); p=d.p
    d.row((1,6,[P('Title',p['name'])]),gap=0); d.row((2,6,[P('Subtitle',p['title'])]),gap=2)
    d.row((4,6,stack([contact(d),[P('Summary',p['summary'])]])),gap=2)
    beside(d,(3,3),(4,6),gap=1); return d
def meridian():           # one centred axis, spaced capitals
    B=dict(font='Newsreader Bold'); d=Doc(10,F('Newsreader',size=9.5,align='center'),dict(size=28,lines=3,track=60,caps=True),
        Heading_1=B,Heading_2=B,Education=B,Date=dict(font='Newsreader Italic'),Subtitle=dict(font='Newsreader Italic')); p=d.p
    d.row((1,6,[P('Title',p['name'])]),gap=0)
    d.row((2,5,stack([[P('Subtitle',p['title'])]+contact(d),[P('Summary',p['summary'])]])),gap=2)
    for i,k in enumerate('xes+'): d.row((2,5,under(d,k,after=k in 'x')),gap=1)
    return d
def quiet():              # no large type at all
    d=new(11,'Ronzino',size=9); p=d.p
    d.row((4,6,contact(d)),[(1,3,[P('Title',p['name']),P('Subtitle',p['title'])])],gap=13)
    d.row((4,6,[P('Summary',p['summary'])]),gap=2)
    beside(d,(1,3),(4,6),gap=1); return d
def span():               # first and last name at opposite edges, experience as the spine
    C=dict(align='center'); d=new(12,'Host Grotesk',size=8.5,name=dict(font='Host Grotesk',size=36,lines=4,track=10,caps=True),Heading_1=dict(font='Host Grotesk Bold',**C),Contact=C,Subtitle=dict(font='Host Grotesk Bold',**C)); p=d.p
    d.row((1,10,[P('Title',p['name'].replace(' ','\t'))]),gap=1)
    d.row((4,7,[P('Subtitle',p['title'])]+contact(d)),gap=2)
    d.row((4,7,[P('Summary',p['summary'])]),gap=3)
    d.row((4,7,under(d,'x',after=1)),[(1,3,under(d,'e+',after=1),10),(8,10,under(d,'s',after=1,lst=True),10)]); return d
def corner():             # name in one corner, contact details in the other
    G=dict(color=GREY); d=new(13,'BDO Grotesk',name=dict(font='BDO Grotesk Bold',size=64,lines=6,track=-25,caps=True),Heading_1=dict(font='BDO Grotesk Bold',caps=True),Contact=dict(size=16,lines=2,track=-15),Date=G); p=d.p; c=p['contact']
    d.foot=[P('Contact',c[1]),P('Contact',c[2])]
    left=[P('Title',p['name'],1),P('Heading 2',p['title']),P('Subtitle',c[0]),P('Subtitle',c[3],2),P('Summary',p['summary'])]
    d.row((4,4,under(d,'s',after=1,lst=True)),[(1,2,left,0,True),(3,3,under(d,'e+',after=1))],gap=3)
    d.row((3,4,under(d,'x',after=1))); return d
ALL=[fulcrum,signal,interval,plinth,verso,ledger,monolith,overture,threshold,cadence,meridian,quiet,span,corner]
