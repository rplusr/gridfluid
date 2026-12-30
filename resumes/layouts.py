"""Twelve layouts. Each returns styles + a flat, single-story paragraph list.
Every vertical value is a whole number of baselines; every x is a grid column."""
from grids import GRIDS
from content import PEOPLE

class Doc:
    def __init__(s, i, fonts, size):
        s.g=GRIDS[i]; s.p=PEOPLE[i]; s.fonts=fonts; s.size=size; s.styles={}; s.paras=[]
        s.width=11906-s.g['left']-s.g['right']
        s.style('Normal')
    def x(s,c): return s.g['colX'][c-1]-s.g['left']            # left edge of column c
    def right_of(s,c): return s.width-(s.x(c)+s.g['colWidth'])  # right indent ending at column c
    def style(s,name,**k):
        d=dict(font=s.fonts[0],size=s.size,bold=False,italic=False,lines=1,before=0,left=0,first=0,right=0,
               align='left',tabs=[],rule=0,gap=0,bullet=None,next=False,track=0)
        d.update(k); s.styles[name]=d
    def add(s,style,*runs,before=None):
        runs=[r if isinstance(r,tuple) else (r,None) for r in runs]
        s.paras.append(dict(style=style,runs=runs,before=s.styles[style]['before'] if before is None else before))

def body(d, date, body_x, *, sec=3, job=1, after_h=0, head_x=0, role_style=None, emp=True, bullet='•', role_x=None,
         date_x=0, right=0, h={}, role={'bold':True}, rule_jobs=0, emp_italic=False, summary_head=True, summary={}, hang=None):
    """Shared section flow. date: 'left' (own column), 'right' (tabbed to margin) or 'under' (with employer)."""
    b=d.g['baseline']; hang=hang or b; role_x=body_x if role_x is None else role_x
    d.style('Heading 1',**{**dict(bold=True,left=head_x,before=sec,next=True),**h})
    if date=='left': rs=dict(left=role_x,first=date_x-role_x,tabs=[(role_x,'left')])
    elif date=='right': rs=dict(left=role_x,right=right,tabs=[(d.width-right,'right')])
    else: rs=dict(left=role_x,right=right)
    d.style('Heading 2',**{**rs,**role,'next':True,'before':job,'rule':rule_jobs,'gap':2 if rule_jobs else 0})
    d.style('Employer',left=role_x,right=right,italic=emp_italic,next=True)
    d.style('Body Text',left=body_x,right=right)
    d.style('Summary',**{**dict(left=body_x,right=right),**summary})
    d.style('List Bullet',left=body_x+(hang if bullet else 0),first=-hang if bullet else 0,right=right,bullet=bullet)
    p=d.p
    if summary_head:
        d.add('Heading 1','Summary'); d.add('Summary',p['summary'],before=after_h)
    def row(what,where,when,first):
        n=after_h if first else job
        w=(what,None); t=(when,'plain')
        if date=='left': d.add('Heading 2',t,('\t',None),w,before=n); d.add('Employer',where)
        elif date=='right': d.add('Heading 2',w,('\t',None),t,before=n); d.add('Employer',where)
        else: d.add('Heading 2',w,before=n); d.add('Employer',f'{where}, {when}')
    d.add('Heading 1','Experience')
    for n,(r,e,pl,dt,bs) in enumerate(p['jobs']):
        row(r,f'{e}, {pl}',dt,n==0)
        for t in bs: d.add('List Bullet',t)
    d.add('Heading 1','Education')
    for n,(a,s,dt) in enumerate(p['education']): row(a,s,dt,n==0)
    d.add('Heading 1','Skills'); d.add('Body Text',', '.join(p['skills']),before=after_h)
    d.add('Heading 1',p['extra'][0])
    for n,t in enumerate(p['extra'][1]): d.add('Body Text',t,before=after_h if n==0 else 0)

def head(d,name,title={},contact={},order='nct',cols=None):
    """n name, t title, c contact, s summary. cols: grid columns for a tabbed contact row."""
    d.style('Title',**name); d.style('Subtitle',**title)
    if cols: contact={**contact,'tabs':[(d.x(c),'left') for c in cols]}
    d.style('Contact',**contact)
    for k in order:
        if k=='n': d.add('Title',d.p['name'])
        if k=='t': d.add('Subtitle',d.p['title'])
        if k=='c':
            if cols:
                c=d.p['contact']   # two rows of two: survives long emails
                d.add('Contact',c[0],'\t',c[1]); d.add('Contact',c[2],'\t',c[3],before=0)
            else:
                for n,t in enumerate(d.p['contact']): d.add('Contact',t,before=None if n==0 else 0)

def fulcrum():
    d=Doc(0,['Host Grotesk'],9.5); x=d.x(5)
    head(d,dict(size=36,lines=3,left=x,bold=True,track=-20),dict(left=x),dict(left=x,before=1),'ntc')
    body(d,'left',x,sec=2,summary=dict(size=15,lines=2,track=-5)); return d
def signal():
    d=Doc(1,['Work Sans'],9.5); r=d.right_of(5)
    head(d,dict(size=92,lines=8,bold=True,track=-40),dict(bold=True,before=2),{},'ntc',[4])
    body(d,'right',0,sec=2,right=0); return d
def interval():
    d=Doc(2,['Elms Sans'],9.5); x=d.x(3)
    head(d,dict(size=22,lines=2,left=x),dict(left=x),dict(left=x,before=1),'ntc')
    body(d,'under',x,sec=2,h=dict(bold=False),summary=dict(size=15,lines=2)); return d
def plinth():
    d=Doc(3,['Hepta Slab'],9)
    head(d,dict(size=36,lines=3,bold=True,track=-15),{},dict(before=1),'ntc',[6])
    body(d,'right',0,sec=2); return d
def verso():
    d=Doc(4,['Newsreader'],11)
    head(d,dict(size=42,lines=3,track=-15),dict(italic=True),dict(before=1),'ntc')
    body(d,'right',0,sec=2,job=1,h=dict(bold=False,italic=True),role=dict(bold=False),bullet='–'); return d
def ledger():
    d=Doc(5,['Geist'],9); x=d.x(4)
    d.style('Title',size=38,lines=4,bold=True,track=-30); d.style('Subtitle')
    d.style('Contact',left=x,first=-x,tabs=[(x,'left')])
    d.add('Title',d.p['name']); d.add('Subtitle',d.p['title'])
    for i,(k,v) in enumerate(zip(['Location','Phone','Email','Website'],d.p['contact'])): d.add('Contact',k,'\t',v,before=1 if i==0 else 0)
    body(d,'left',x,sec=3,job=1,after_h=1,rule_jobs=.5,h=dict(rule=1.5,gap=2),role=dict(bold=True)); return d
def monolith():
    d=Doc(6,['Faculty Glyphic'],10)
    head(d,{},{},{},'ntc')
    body(d,'under',d.x(2),sec=3,role=dict(bold=False),h=dict(bold=False),bullet=None); return d
def overture():
    d=Doc(7,['Bricolage Grotesque'],9.5); x=d.x(5)
    head(d,dict(size='fit',lines=7,bold=True,track=-30),dict(left=x,before=1,bold=True),dict(left=x),'ntc')
    body(d,'left',x,sec=2,date_x=d.x(3)); return d
def threshold():
    d=Doc(8,['Parkinsans'],9.5); x=d.x(3)
    head(d,dict(size=42,lines=3,track=-20),{},dict(before=1),'ntc',[4])
    body(d,'under',x,sec=2,h=dict(bold=False,rule=6,gap=3,size=18,lines=2),role=dict(bold=False),bullet='–'); return d
def cadence():
    d=Doc(9,['Sorts Mill Goudy'],11.5); x=d.x(5)
    head(d,dict(size=48,lines=4,track=-10),dict(left=d.x(3),italic=True),dict(left=x),'ntc')
    body(d,'under',x,sec=2,role_x=d.x(3),h=dict(bold=False),role=dict(bold=False,italic=True),bullet=None); return d
def meridian():
    d=Doc(10,['Elms Sans','Marcellus'],9.5); M='Marcellus'
    head(d,dict(font=M,size=44,lines=4,align='center'),dict(align='center'),dict(align='center',before=1),'ntc')
    body(d,'right',0,sec=3,h=dict(font=M,bold=False,size=13)); return d
def quiet():
    d=Doc(11,['Host Grotesk Light'],9.5)
    head(d,dict(size=20,lines=2),{},dict(before=1),'ntc')
    body(d,'right',0,sec=2,h=dict(bold=False),role=dict(bold=False),bullet=None); return d
ALL=[fulcrum,signal,interval,plinth,verso,ledger,monolith,overture,threshold,cadence,meridian,quiet]
