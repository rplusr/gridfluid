"""Layouts as rows of blocks on the grid.
A row has one main block (normal text flow) and any number of side blocks (Word frames:
ordinary paragraphs placed beside the text, so parsers still read them in order)."""
from grids import GRIDS
from content import PEOPLE
GREY='767676'
class Doc:
    def __init__(s,i,text,display,**over):
        s.g=GRIDS[i]; s.p=PEOPLE[i]; s.rows=[]; s.foot=[]; s.drop=0; s.air=0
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
def job(j,date=True,desc=True,n=6):
    return ([P('Date',j[3])] if date else [])+[P('Heading 2',j[0]),P('Employer',f'{j[1]}, {j[2]}')]+([P('Description',' '.join(j[4][:n]))] if desc else [])
def edu(e,date=True): return ([P('Date',e[2])] if date else [])+[P('Education',e[0]),P('Employer',e[1])]
def skills(d): return [P('Description',', '.join(d.p['skills']))]
def skill_list(d): return [P('Skill',t) for t in d.p['skills']]
def lines(x): return [P('Description',', '.join(q for q in t if q)) for t in x[1]]
def split(t,y): return ([P('Date',y)] if y else [])+[P('Description',q) for q in t.rsplit(', ',1)]
def stack(groups,gap=1):
    out=[]
    for i,g in enumerate(groups):
        g=[dict(p) for p in g]
        if i<len(groups)-1: g[-1]['after']+=gap
        out+=g
    return out
def under(d,which,n=6,lst=False,dates=True,sec=3,between=2):
    """sections with the name above the text: `sec` lines before a section, one after its name"""
    p=d.p; o=[]
    if 'x' in which: o.append([H('Experience',1)]+stack([job(q,dates,n=n) for q in p['jobs']],between))
    if 'e' in which: o.append(stack([[H('Education')]]+[edu(q,dates) for q in p['education']],1))
    if 's' in which: o.append(stack([[H('Skills')],skill_list(d) if lst else skills(d)]))
    if '+' in which: o+=[stack([[H(x[0])],lines(x)]) for x in p['extras']]
    return stack(o,sec)
def beside(d,head,main,date=None,role=None,rule=0,gap=2,between=2,rule_all=False,n=6,exp=True):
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
        for i,(m,sd,g) in enumerate(s): d.row(m,sd,gap=gap if i==len(s)-1 else g,rule=rule if i==0 and (s is secs[0] or s is secs[1]) else 0)

# One family per template. In the text, bold marks headings and job titles; regular carries everything else.
# Only the name and job title may be large. Their size and place give each page its shape, and one page has no
# large type at all. Rules are half-point hairlines.
def new(i,fam,size=8.5,**over):
    B=dict(font=fam+' Bold'); over={**dict(Heading_2=B,Education=B),**over}
    return Doc(i,F(fam,size=size),over.pop('name',B),**over)
def fulcrum():            # name against title, and jobs in facing pairs on the title's axis
    N=dict(cap=2,lines=4,track=-30); B=dict(font='BDO Grotesk Bold'); d=new(0,'BDO Grotesk',name={**B,**N},Subtitle=N,Heading_1=B); p=d.p; d.air=1
    d.row((3,6,[P('Subtitle',p['title'])]),[(1,2,[P('Title',p['name'])])],gap=3)
    d.row((3,5,[P('Summary',p['summary'])]),[(1,2,contact(d))],gap=8)
    j=[job(q) for q in p['jobs']]
    d.row((5,6,j[1]),[(1,2,[H('Experience')]),(3,4,j[0])],rule=.5,gap=2); d.row((5,6,j[3]),[(3,4,j[2])],gap=1)
    pair=lambda t,a,b:d.row((5,6,b),[(1,2,[H(t)]),(3,4,a)],rule=.5,gap=1)
    d.row((3,4,edu(p['education'][0])),[(1,2,[H('Education')])],rule=.5,gap=1)
    for x in p['extras']: pair(x[0],*[split(t,y) for t,y in x[1]])
    d.row((3,5,skills(d)),[(1,2,[H('Skills')])],rule=.5); return d
def signal():             # one line across the page: facts under the first name, work under the second
    d=new(1,'Ronzino',size=9,name=dict(font='Ronzino Bold',cap=4,lines=7,track=-40)); p=d.p
    d.row((1,7,[P('Title',p['name'])]),gap=3)
    d.row((4,7,[P('Summary',p['summary'])]),[(1,3,[P('Heading 2',p['title'])]+contact(d))],gap=2)
    d.row((4,7,[H('Experience')]),gap=1)
    for j in p['jobs']: d.row((4,7,job(j,False)),[(1,3,[P('Date',j[3])])],gap=2+(j is p['jobs'][-1]))
    d.row((4,7,[H('Education')]),gap=1)
    for e in p['education']: d.row((4,7,edu(e,False)),[(1,3,[P('Date',e[2])])],gap=2)
    for t,m in [('Skills',skills(d))]+[(x[0],lines(x)) for x in p['extras']]: d.row((4,7,m),[(1,3,[H(t)])],gap=2)
    return d
def interval():           # light name over grey title: facts, work and silence across eight columns
    N=dict(cap=2,lines=4,track=-30); G=dict(color=GREY); L=dict(font='Host Grotesk Light'); d=new(2,'Host Grotesk',size=8.5,name={**N,**L},Subtitle={**N,**G,**L},Heading_1=G,Date=G); p=d.p
    d.row((1,8,[P('Title',p['name']),P('Subtitle',p['title'])]),gap=6)
    d.row((3,6,[P('Summary',p['summary'])]),[(1,2,contact(d))],gap=4)
    def sec(t,rows):
        d.row((3,6,[H(t)]),gap=1)
        for m,dt in rows: d.row((3,6,m),[(1,2,[P('Date',dt)])],gap=2)
    sec('Experience',[(job(j,False),j[3]) for j in p['jobs']]); sec('Education',[(edu(e,False),e[2]) for e in p['education']])
    for t,m in [('Skills',skills(d))]+[(x[0],lines(x)) for x in p['extras']]: d.row((3,6,m),[(1,2,[H(t)])])
    return d
def plinth():             # the name is the ground line
    d=new(3,'Bricolage Grotesque',name=dict(font='Bricolage Grotesque ExtraBold',cap=4,lines=7,track=-45),Heading_1=dict(font='Bricolage Grotesque Bold')); p=d.p; c=contact(d)
    d.foot=[P('Title',p['name'])]
    d.row((5,6,c[2:]),[(1,2,[P('Heading 2',p['title'])]),(3,4,c[:2])],gap=2)
    d.row((4,6,[P('Summary',p['summary'])]),gap=2)
    beside(d,(3,3),(4,6),gap=2); return d
def verso():              # book page: one deep margin, small italic section names
    I=dict(font='Newsreader Italic'); d=new(4,'Newsreader',size=9.5,name=dict(font='Newsreader Italic',cap=1,lines=3,track=-10),Heading_1=I); p=d.p
    d.row((1,6,[P('Title',p['name'])]),gap=1)
    d.row((2,5,[P('Subtitle',p['title'])]+contact(d)),gap=2)
    d.row((2,5,[P('Summary',p['summary'])]),gap=2)
    beside(d,(1,1),(2,5),gap=2); return d
def ledger():             # a ruled table under a serif masthead
    N=dict(cap=2,lines=4,track=-20); d=new(5,'Geist',name=dict(font='Geist Serif',**N),Subtitle=dict(font='Geist Light',**N),Heading_1=dict(font='Geist Bold')); p=d.p; d.air=1
    d.row((7,12,[P('Subtitle',p['title'])]),[(1,6,[P('Title',p['name'])])],gap=2)
    d.row((7,12,[P('Summary',p['summary'])]),[(1,6,contact(d))],gap=9)
    def sec(t): d.row((1,12,[H(t)]),rule=.5,gap=1)
    def line(i,dt,mid,text,gap=0): d.row((7,12,text),[(1,2,[P('Date',dt)]),(4,6,mid)],rule=.5*(gap<0),gap=max(gap,0))
    sec('Experience')
    for i,j in enumerate(p['jobs']): line(i,j[3],job(j,False,False),[P('Description',' '.join(j[4]))],-1*(i>0))
    sec('Education')
    for i,e in enumerate(p['education']): line(i,e[2],[P('Education',e[0])],[P('Employer',e[1])])
    for x in p['extras']:
        sec(x[0])
        for i,(t,y) in enumerate(x[1]): a,b=t.split(', ',1); line(i,y,[P('Heading 2',a)],[P('Description',b)])
    d.row((7,12,skills(d)),[(1,6,[H('Skills')])],rule=.5); return d
def monolith():           # name and title as one block across the page, two even columns under it
    N=dict(cap=3,lines=5,track=-45); d=new(6,'Geist',name=dict(font='Geist Black',**N),Subtitle=dict(font='Geist Light',**N),Heading_1=dict(font='Geist Bold')); p=d.p
    d.row((1,3,[P('Title',p['name']),P('Subtitle',p['title'])]),gap=12)
    d.row((3,4,[P('Summary',p['summary'])]),[(1,2,contact(d))],gap=3)
    d.row((3,4,under(d,'es+')),[(1,2,under(d,'x'))]); return d
def overture():           # wide black and grey opening, then four jobs side by side
    N=dict(cap=3,lines=5,track=-35); G=dict(color=GREY); d=new(7,'Manrope',name=dict(font='Manrope ExtraBold',**N),Subtitle={**N,**G,'font':'Manrope Light'},Date=G,Heading_1=dict(font='Manrope Bold')); p=d.p
    d.row((1,4,[P('Title',p['name']),P('Subtitle',p['title'])]),gap=4)
    d.row((3,4,[P('Summary',p['summary'])]),[(1,2,contact(d))],gap=14)
    j=[job(q) for q in p['jobs']]; x=p['extras']; two=lambda q:[H(q[0],1)]+stack([split(t,y) for t,y in q[1]],int(bool(q[1][0][1])))
    d.row((1,4,[H('Experience')]),gap=1)
    d.row((4,4,j[3]),[(i+1,i+1,j[i]) for i in range(3)],gap=4)
    d.row((4,4,stack([two(q) for q in x[1:]],2)),[(1,1,[H('Education',1)]+edu(p['education'][0])),(2,2,[H('Skills',1)]+skill_list(d)),(3,3,two(x[0]))]); return d
def threshold():          # hairline doorways, dates on the right
    d=new(8,'Work Sans',size=8.5,name=dict(font='Work Sans ExtraLight',cap=2,lines=5,track=20,caps=True),Heading_1=dict(font='Work Sans Bold')); p=d.p; d.air=1
    d.row((1,6,[P('Title',p['name'])]),gap=1)
    d.row((1,3,[P('Summary',p['summary'])]),[(4,6,[P('Heading 2',p['title'])]+contact(d))],gap=0)
    def sec(t,rows):
        d.row((1,6,[H(t)]),rule=.5,gap=1)
        for i,(m,dt) in enumerate(rows): d.row((1,3,m),[(4,6,[P('Date',dt)])] if dt else [],gap=2*(i<len(rows)-1)*(len(m)>1))
    sec('Experience',[(job(j,False),j[3]) for j in p['jobs']]); sec('Education',[(edu(e,False),e[2]) for e in p['education']])
    sec('Skills',[(skills(d),'')])
    for x in p['extras']: sec(x[0],[([P('Description',t)],y) for t,y in x[1]])
    return d
def cadence():            # steps, roman into italic
    N=dict(cap=2,lines=4,track=-15); I=dict(font='Newsreader Italic'); d=new(9,'Newsreader',size=9,name=N,Subtitle={**N,**I},Heading_1=I); p=d.p
    d.row((1,6,[P('Title',p['name'])]),gap=0); d.row((2,6,[P('Subtitle',p['title'])]),gap=2)
    d.row((4,6,stack([contact(d),[P('Summary',p['summary'])]])),gap=2)
    beside(d,(3,3),(4,6),gap=2); return d
def meridian():           # one centred axis, spaced capitals
    B=dict(font='Newsreader Bold'); d=Doc(10,F('Newsreader',size=9,align='center'),dict(cap=1,lines=3,track=45,caps=True),
        Heading_1=dict(track=60,caps=True),Heading_2=B,Education=B,Date=dict(font='Newsreader Italic'),Subtitle=dict(font='Newsreader Italic')); p=d.p
    d.row((1,10,[P('Title',p['name'])]),gap=0)
    d.row((3,8,stack([[P('Subtitle',p['title'])]+contact(d),[P('Summary',p['summary'])]])),gap=2)
    for i,k in enumerate('xes+'): d.row((3,8,under(d,k)),gap=3)
    return d
def quiet():              # one size, three columns hung from one low line, nothing above it
    d=new(11,'Ronzino',size=8.5); p=d.p; d.drop=22
    a=stack([[P('Title',p['name']),P('Subtitle',p['title'])],contact(d),[P('Summary',p['summary'])],under(d,'e')],2)
    d.row((5,6,under(d,'s+',lst=True)),[(1,2,a),(3,4,under(d,'x'))]); return d
def span():               # a name in two halves: the person under one, the work under the other
    d=new(12,'Hepta Slab',name=dict(font='Hepta Slab ExtraLight',cap=2,lines=4,track=-30),Heading_1=dict(font='Hepta Slab Bold')); p=d.p
    d.split=6; d.row((1,10,[P('Title',p['name'].replace(' ','\t'))]),gap=15)
    a=stack([[P('Heading 2',p['title'])]+contact(d),[P('Summary',p['summary'])],under(d,'es+')],3)
    d.row((6,10,under(d,'x')),[(1,4,a)]); return d
def corner():             # work down one side; name in the top corner of the other, training at its foot
    G=dict(color=GREY); B=dict(font='BDO Grotesk Bold'); d=new(13,'BDO Grotesk',size=9,name=dict(**B,cap=3,lines=5,track=-30),Heading_1=B,Date=G); p=d.p
    top=[P('Title',p['name'],2),P('Heading 2',p['title'])]+contact(d)+[P('Summary',p['summary'])]; top[-2]['after']=1
    d.row((1,2,under(d,'x')),[(3,4,top,0,True),(3,3,under(d,'e+'),36,True),(4,4,under(d,'s',lst=True),36,True)]); return d
ALL=[fulcrum,signal,interval,plinth,verso,ledger,monolith,overture,threshold,cadence,meridian,quiet,span,corner]
