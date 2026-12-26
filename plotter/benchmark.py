"""Compares each letter's proportions and spacing with well-made open fonts, and lists what falls outside their range.

    npm i --prefix DIR @fontsource/{outfit,jost,poppins,figtree,urbanist,lexend,dm-mono,ibm-plex-mono,jetbrains-mono,roboto-mono,space-mono,fira-mono}
    python3 plotter/benchmark.py DIR      (measures only: no shapes are taken from them)
"""
import glob,sys,statistics as S
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.statisticsPen import StatisticsPen
D=sys.argv[1].rstrip('/')+'/node_modules/@fontsource/';N=str(Path(__file__).parent/'fonts')+'/'
sets={'Sans':['outfit','jost','poppins','figtree','urbanist','lexend'],'Mono':['dm-mono','ibm-plex-mono','jetbrains-mono','roboto-mono','space-mono','fira-mono']}
L='abcdefghijklmnopqrstuvwxyz';U='ABCDEFGHIJKLMNOPQRSTUVWXYZ';F='0123456789';P='&@?!.,:;-()$%#+=/*“'
def m(p):
  f=TTFont(p);g=f.getGlyphSet();c=f.getBestCmap();o={}
  for ch in L+U+F+P:
    if ord(ch) not in c: continue
    n=c[ord(ch)];b=BoundsPen(g);g[n].draw(b);s=StatisticsPen(g);g[n].draw(s);x0,y0,x1,y1=b.bounds;o[ch]=(x0,y0,x1,y1,g[n].width,abs(s.area))
  return o
def ratios(o):
  n=o['n'];H=o['H'];r={}
  xh=n[3]-0;cap=H[3];adv=n[4];nw=n[2]-n[0];hw=H[2]-H[0]
  for ch,(x0,y0,x1,y1,a,ar) in o.items():
    low=ch in L;w=nw if low else hw;h=xh if low else cap
    r[ch]=dict(width=(x1-x0)/w,top=y1/h,bottom=y0/h,left=x0/xh,right=(a-x1)/xh)
  r['*font']=dict(xh_cap=xh/cap,n_w=nw/xh,H_w=hw/cap,H_n=hw/nw,O_h=(o['O'][2]-o['O'][0])/cap,space_n=(n[0]+n[4]-n[2])/xh,space_H=(H[0]+H[4]-H[2])/xh)
  return r
for fam,w in (('Sans','Regular'),('Mono','Regular'),('Sans','Bold'),('Mono','Bold')):
  wt={'Regular':'400','Bold':'700'}[w];R=[]
  for s in sets[fam]:
    q=glob.glob(D+s+f'/files/{s}-latin-{wt}-normal.woff2') or glob.glob(D+s+f'/files/{s}-latin-500-normal.woff2')
    R.append(ratios(m(q[0])))
  me=ratios(m(N+f'Gridfluid{fam}/Gridfluid{fam}-{w}.ttf'));print(f'\n== {fam} {w}, against {len(R)} fonts. value [low median high]')
  for ch,d in me.items():
    o=[]
    for k,v in d.items():
      if fam=='Mono' and k in('left','right'): continue
      a=[r[ch][k] for r in R if ch in r]
      if len(a)<4: continue
      lo,hi,md=min(a),max(a),S.median(a);tol=.03 if k in('width','top','bottom') else .02
      if ch=='*font' or v<lo-tol or v>hi+tol: o.append(f'{k} {v:.2f} [{lo:.2f} {md:.2f} {hi:.2f}]')
    if o: print(ch,'; '.join(o))
