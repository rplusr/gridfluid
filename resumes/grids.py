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
 ("01","Marta",  11, 2, 2, 2,  6,12, 5, 4, "Jobs run in pairs between hairlines, beside a narrow column for section names."),
 ("02","Tobias",   12, 2, 3, 4,  7, 8, 7, 4, "The name fills the text width. Dates in the left three columns, work in the right four."),
 ("03","Callum",   11, 3, 2, 2, 12,12, 5, 7, "A ruled table: dates, then job and employer, then the detail."),
 ("04","Desmond", 11, 4, 2, 2,  4,10, 6, 2, "Four equal columns. One job in each, with education, skills, awards and talks below."),
 ("05","Rafael",  12, 3, 3, 3,  6,11, 5, 4, "Three left edges: name, job title, text. Section names sit in the margin of the text."),
 ("06","Eleanor", 11, 4, 5, 5, 10,10, 6, 3, "Everything centred. Sizes and italics do the work, as the typeface has no bold."),
 ("07","Jun",    11, 3, 2, 3,  6,10, 6, 4, "Name at the top, three columns starting halfway down, blank paper in between."),
 ("08","Beatriz",     11, 3, 3, 3, 10, 9, 7, 4, "Two halves. First name above personal details, last name above work."),
 ("09","Nadia",   12, 3, 3, 3,  4, 9, 6, 3, "Name, contact details and training on the left. Work on the right."),
]

# gutters in baselines: one by default, wider where blocks of text sit side by side
GUTTER = {'01': 2, '02': 2, '04': 2, '05': 2, '07': 2, '08': 2, '09': 3}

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
