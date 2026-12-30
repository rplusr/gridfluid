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
 ("01","Fulcrum", 13, 5, 4, 4, 12, 8, 6, 5, "Balance is not symmetry. A narrow field of dates is held against a wide field of work, and the page turns on the line between them."),
 ("02","Signal",  12, 4, 4, 4,  6, 6, 9, 1, "Say it once, loudly, then speak plainly. One oversized name carries the page; everything after it is the same quiet size."),
 ("03","Interval",12, 6, 6, 6,  8, 8, 6, 3, "The space between notes makes the rhythm. Gaps grow by whole counts, never by feel, so sections are heard before they are read."),
 ("04","Plinth",  13, 14,5, 5, 10, 5, 8, 1, "Weight belongs at the base. The top of the page stays empty so a career stands on something."),
 ("05","Verso",   14, 5, 14,4,  6, 6, 7, 1, "A page remembers the spine. One deep inner margin gives the text a wall to lean on and the reader room for notes."),
 ("06","Ledger",  12, 5, 5, 5, 12, 10,5, 4, "Facts deserve ruling. Hairlines sit on the baseline grid and turn a working life into an account that adds up."),
 ("07","Monolith",13, 4, 8, 8,  4, 6, 8, 1, "One column, one size, one weight. Hierarchy comes only from position and the empty line."),
 ("08","Overture",12, 5, 4, 4,  8, 6, 9, 5, "Open wide, then narrow. The name spans the full measure and the detail enters late, from the middle of the page."),
 ("09","Threshold",14,6, 5, 5,  6, 6, 7, 3, "Every section is a doorway. A heavy bar marks the crossing, and nothing else on the page is allowed to be heavy."),
 ("10","Cadence", 13, 5, 6, 4,  9, 8, 6, 5, "Three voices, three positions. Heading, role and detail each keep their own edge and step inward in equal measure."),
 ("11","Meridian",12, 7, 9, 9,  6, 7, 7, 1, "A centre is a decision, not a default. The masthead holds the axis; the text below returns to the left, where reading starts."),
 ("12","Quiet",   14, 8, 9, 7,  5, 5, 8, 1, "Leave out until it breaks, then put one thing back. Wide margins and light type let the record speak at low volume."),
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
