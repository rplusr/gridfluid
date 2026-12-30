"""Independent checks on the built files. python3 check.py"""
import re,zipfile,glob,fitz,docx,layouts,subprocess
from build import OUT,resolve
bad=0
def ck(ok,*m):
    global bad
    if not ok: bad+=1; print('  FAIL',*m)
norm=lambda t:re.sub(r'\s+',' ',t.replace('\xa0',' ')).strip()
for f in layouts.ALL:
    d=f(); resolve(d); g=d.g; nm=f"{g['id']}-{g['name']}"; p=f'{OUT}/{nm}/{nm}'
    pdf=fitz.open(p+'.pdf'); ck(len(pdf)==1,nm,'pages')
    # grid: body baselines share one phase; every left edge sits on a column (or column + one-baseline bullet hang)
    b=g['baseline']/20; ph={};last=0
    xs=[x/20 for x in g['colX']]; edges=xs+[x+b for x in xs]
    for bl in pdf[0].get_text('dict')['blocks']:
        for l in bl.get('lines',[]):
            for s in l['spans'][:1]:
                y=s['origin'][1]; last=max(last,y)
                if abs(s['size']-d.size)<.2: ph[round((y-g['top']/20)%b,1)]=ph.get(round((y-g['top']/20)%b,1),0)+1
    lo=min(ph); ck(max(ph)-lo<=.3,nm,'baseline phases',ph)
    for st in d.styles.values():
        for v in(st['left'],st['left']+st['first']):
            ck(min(abs((v+g['left'])/20-e) for e in edges)<.06,nm,'off-column indent',v)
        for t,a in st['tabs']: ck(a=='right' or min(abs((t+g['left'])/20-e) for e in edges)<.06,nm,'off-column tab',t)
    free=int((842-g['bottom']/20-last)/b); ck(free>=1,nm,'no spare lines')
    # ATS: structure and reading order
    z=zipfile.ZipFile(p+'.docx'); x=z.read('word/document.xml').decode()
    for t in('<w:tbl>','txbxContent','<w:drawing','<w:pict','headerReference','footerReference','<w:cols w:num'): ck(t not in x,nm,'has',t)
    D=docx.Document(p+'.docx'); paras=[q.text for q in D.paragraphs]; ck(all(paras),nm,'empty paragraphs')
    P=d.p; want=[P['name'],P['title'],*P['contact'],'Summary',P['summary'],'Experience']
    seq=want+[y for j in P['jobs'] for y in(j[0],*j[4])]+['Education']+[e[0] for e in P['education']]+['Skills',', '.join(P['skills']),P['extra'][0],*P['extra'][1]]
    lay=norm(subprocess.run(['pdftotext','-raw',p+'.pdf','-'],capture_output=True,text=True).stdout)
    lay=re.sub(r'[•–] (?=[A-Z])','',lay)
    for src,txt in(('docx',norm(' '.join(paras))),('pdf',lay)):
        i=0
        for w in seq:
            k=txt.find(re.sub(r'[•–] (?=[A-Z])','',norm(w)),i); ck(k>=0,nm,src,'missing or out of order:',w[:50]); i=max(i,k)
        for j in P['jobs']: ck(norm(j[3]) in txt or norm(re.sub('– ','',j[3])) in txt,nm,src,'date',j[3])
    heads=[q.text for q in D.paragraphs if q.style.name=='Heading 1']; ck(len(heads)==5,nm,heads)
    print(nm,'phase',ph,'spare lines',free,'words',len(' '.join(paras).split()))
print('FAILURES',bad)
