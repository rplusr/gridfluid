"""Grid systems. Single source of truth for every output format.

All lengths are integer twips (1/20 pt), Word's native unit, so .docx and
.idml land on identical coordinates. Vertical measures are whole baselines;
gutters are whole baselines; field rows are separated by one empty line.
A4 = 11906 x 16838 twips. The bottom margin takes the vertical remainder and
the right margin takes the (< 1 twip per column) horizontal remainder.
"""
import json, os
W, H = 11906, 16838

# id, name, lead pt, top, left, right (baselines), columns, rows, lines/field, text column, philosophy
SPEC = [
 ("01","Fulcrum",  11, 2, 2, 2,  6,12, 5, 4, "Balance is not symmetry. Name faces title, job faces job, and everything hangs from the line between them."),
 ("02","Signal",   12, 2, 3, 4,  7, 8, 7, 4, "Say it once across the whole page. First name over the facts, last name over the work."),
 ("03","Interval", 12, 3, 2, 2,  8, 8, 7, 3, "Eight narrow beats: two for the date, four for the work, two silent."),
 ("04","Plinth",   12, 3, 3, 3,  6, 9, 6, 3, "Weight belongs at the base. The name is the ground the page stands on."),
 ("05","Verso",    13, 4,12, 4,  6, 8, 6, 2, "A page remembers its spine. One deep margin gives the text a wall to lean on."),
 ("06","Ledger",   11, 3, 2, 2, 12,12, 5, 7, "Facts deserve ruling. When, where and what each keep a column."),
 ("07","Monolith", 11, 3, 3, 3,  4, 8, 8, 3, "Name and title, one block with no gaps. Everything else is carried underneath it."),
 ("08","Overture", 12, 4, 2, 2,  4, 9, 6, 2, "Open wide in black and grey, then lay a whole career side by side."),
 ("09","Threshold",12, 4, 4, 4,  6, 7, 8, 1, "Every section is a doorway. A single hairline marks where you step through."),
 ("10","Cadence",  13, 3, 3, 3,  6,10, 5, 4, "Name, role, heading, text: each voice enters one step later than the last."),
 ("11","Meridian", 12, 4, 9, 9, 10, 7, 8, 3, "A centre is a decision. Everything keeps to one axis."),
 ("12","Quiet",    12, 3, 2, 3,  6, 9, 6, 4, "One size, one line to hang from, three columns. The empty top is the loudest part."),
 ("13","Span",     11, 3, 3, 3, 10, 9, 7, 4, "A name in two halves, and a page that follows it: the person on one side, the work on the other."),
 ("14","Corner",   12, 3, 3, 3,  4, 9, 6, 3, "The work runs down one side. Who I am and what I know hold two corners of the other, and the space between stays open."),
]

# gutters in baselines: one by default, wider where blocks of text sit side by side
GUTTER = {'01':2,'02':2,'04':2,'05':1,'07':3,'08':2,'09':2,'10':2,'12':2,'13':2,'14':3}

def build(s):
    i,name,lead,top,l,r,cols,rows,k,tc,phil = s
    b = lead*20; g = b*GUTTER.get(i,1)
    L, R0 = l*b, r*b
    cw = (W-L-R0-(cols-1)*g)//cols
    lines = rows*(k+1)-1
    T = top*b; B = H-T-lines*b
    x = [L+n*(cw+g) for n in range(cols)]
    R = W-(x[-1]+cw)
    assert B >= 2*b, (name, B/b)
    assert 0 <= R-R0 < cols
    assert L+cols*cw+(cols-1)*g+R == W and T+lines*b+B == H
    return dict(id=i,name=name,baseline=b,top=T,bottom=B,left=L,right=R,gutter=g,cols=cols,
        colWidth=cw,colX=x,rows=rows,fieldLines=k,lines=lines,
        rowY=[T+n*(k+1)*b for n in range(rows)],textCol=tc,textX=x[tc-1],philosophy=phil)

GRIDS=[build(s) for s in SPEC]
assert len({(g['left'],g['right'],g['top']) for g in GRIDS})>=len(GRIDS)-1, "margins must differ per concept"

def svg(g):
    o=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}"><rect width="{W}" height="{H}" fill="#fff"/>']
    for y in g['rowY']:
        for x in g['colX']:
            o.append(f'<rect x="{x}" y="{y}" width="{g["colWidth"]}" height="{g["fieldLines"]*g["baseline"]}" fill="#ececec"/>')
    for n in range(g['lines']+1):
        y=g['top']+n*g['baseline']; o.append(f'<path d="M{g["left"]} {y}H{W-g["right"]}" stroke="#999" stroke-width="6"/>')
    o.append(f'<path d="M{g["textX"]} 0V{H}" stroke="#000" stroke-width="24"/></svg>')
    return ''.join(o)

if __name__=="__main__":
    d=os.path.join(os.path.dirname(os.path.abspath(__file__)),'grids')
    json.dump(GRIDS,open(d+'/grids.json','w'),indent=1)
    cells=''
    for g in GRIDS:
        s=svg(g); open(f"{d}/{g['id']}-{g['name'].lower()}.svg",'w').write(s)
        pt=lambda v:f"{v/20:g}"
        cells+=f"<figure>{s}<figcaption><b>{g['id']} {g['name']}</b><br>{g['cols']} × {g['rows']} fields, {pt(g['baseline'])} pt baseline<br>T {pt(g['top'])} R {pt(g['right'])} B {pt(g['bottom'])} L {pt(g['left'])}<p>{g['philosophy']}</p></figcaption></figure>"
    open(d+'/index.html','w').write('<!doctype html><meta charset="utf-8"><title>Grid systems</title><style>body{margin:48px;font:12px/16px Helvetica,Arial,sans-serif;background:#f6f6f6}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:48px 24px}figure{margin:0}svg{width:100%;display:block;margin-bottom:12px}p{margin:8px 0 0;color:#555}</style><main>'+cells+'</main>')
    for g in GRIDS: print(g['id'],g['name'],g['cols'],'x',g['rows'],'col',g['colWidth']/20,'margins TRBL',[g[k]/20 for k in('top','right','bottom','left')])
