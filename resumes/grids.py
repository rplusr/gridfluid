"""Twelve grid systems. Single source of truth for every output format.

All lengths are integer twips (1/20 pt), Word's native unit, so .docx and
.idml land on identical coordinates. Vertical measures are whole baselines;
gutters are one baseline; field rows are separated by one empty line.
A4 = 11906 x 16838 twips. The bottom margin takes the vertical remainder and
the right margin takes the (< 1 twip per column) horizontal remainder.
"""
import json, os
W, H = 11906, 16838

# id, name, lead pt, top, left, right (baselines), columns, rows, lines/field, text column, philosophy
SPEC = [
 ("01","Fulcrum",  13, 3, 3, 3,  6, 7, 7, 3, "Balance is not symmetry. A narrow side holds the names of things; a wide side holds the things."),
 ("02","Signal",   12, 3, 4, 3,  6, 8, 7, 4, "Say it once, loudly, then speak plainly."),
 ("03","Interval", 13, 3, 3, 4,  6, 7, 7, 3, "Two sizes and nothing between them. The jump does the work of every other ornament."),
 ("04","Plinth",   13, 4, 3, 3,  6, 7, 6, 3, "Weight belongs at the base. The name is the ground the page stands on."),
 ("05","Verso",    15, 4, 4, 4,  4, 7, 6, 2, "A page remembers its spine. One deep margin gives the text a wall to lean on."),
 ("06","Ledger",   12, 4, 4, 4, 12, 9, 6, 8, "Facts deserve ruling. When, where and what each keep a column."),
 ("07","Monolith", 18, 2, 3, 2,  4, 6, 6, 2, "One weight, one edge. The name and the text stand on the same line."),
 ("08","Overture", 13, 4, 3, 3,  3, 7, 7, 1, "Open wide, then settle. The name takes the room; the detail keeps to three equal columns."),
 ("09","Threshold",14, 3, 4, 3,  6, 7, 6, 4, "Every section is a doorway. One bar marks it; nothing else needs to."),
 ("10","Cadence",  14, 4, 4, 4,  6, 7, 6, 3, "Name, role, text: each voice enters one step later than the last."),
 ("11","Meridian", 14, 5, 5, 5,  6, 7, 6, 2, "A centre is a decision. Everything keeps to one axis."),
 ("12","Quiet",    14, 4, 5, 6,  5, 7, 6, 3, "One size, held low on the page. The empty half is the loudest part."),
]

def build(s):
    i,name,lead,top,l,r,cols,rows,k,tc,phil = s
    b = lead*20; g = b
    L, R0 = l*b, r*b
    cw = (W-L-R0-(cols-1)*g)//cols
    lines = rows*(k+1)-1
    T = top*b; B = H-T-lines*b
    x = [L+n*(cw+g) for n in range(cols)]
    R = W-(x[-1]+cw)
    assert B >= 3*b, (name, B/b)
    assert 0 <= R-R0 < cols
    assert L+cols*cw+(cols-1)*g+R == W and T+lines*b+B == H
    return dict(id=i,name=name,baseline=b,top=T,bottom=B,left=L,right=R,gutter=g,cols=cols,
        colWidth=cw,colX=x,rows=rows,fieldLines=k,lines=lines,
        rowY=[T+n*(k+1)*b for n in range(rows)],textCol=tc,textX=x[tc-1],philosophy=phil)

GRIDS=[build(s) for s in SPEC]
assert len({(g['left'],g['right'],g['top']) for g in GRIDS})==12, "margins must differ per concept"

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
    open(d+'/index.html','w').write('<!doctype html><meta charset="utf-8"><title>Twelve grid systems</title><style>body{margin:48px;font:12px/16px Helvetica,Arial,sans-serif;background:#f6f6f6}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:48px 24px}figure{margin:0}svg{width:100%;display:block;margin-bottom:12px}p{margin:8px 0 0;color:#555}</style><main>'+cells+'</main>')
    for g in GRIDS: print(g['id'],g['name'],g['cols'],'x',g['rows'],'col',g['colWidth']/20,'margins TRBL',[g[k]/20 for k in('top','right','bottom','left')])
