"""Independent checks on the built files. python3 check.py"""
import re,zipfile,pymupdf,docx,layouts,subprocess
from build import OUT,resolve,FONTS
bad=0
def ck(ok,*m):
    global bad
    if not ok: bad+=1; print('  FAIL',*m)
norm=lambda t:re.sub(r'\s+',' ',t).strip()
for f in layouts.ALL:
    d=f(); resolve(d); g=d.g; nm=f"{g['id']}-{g['name']}"; p=f'{OUT}/{nm}/{nm}'; b=g['baseline']/20
    pdf=pymupdf.open(p+'.pdf'); ck(len(pdf)==1,nm,'pages',len(pdf))
    ck(len({s['size'] for s in d.styles.values()})<=3,nm,'too many sizes'); ck(len({FONTS[s['font']]['family'] for s in d.styles.values()})<=2,nm,'too many families')
    # measure: characters a full line of running text can hold
    from build import adv
    ms=[]
    for r in d.rows:
        for bl in [r['main'],*r['sides']]:
            for q in bl[2]:
                if q['style'] in('Description','Summary') and q['n']>1 and q['text']!=', '.join(d.p['skills']): s=d.styles[q['style']]; ms.append(round(d.w(bl[0],bl[1])/20/(adv(q['text'],s)/len(q['text']))))
    ck(all(36<=m<=77 for m in ms),nm,'measure',sorted(set(ms)))
    # large type only on the name and job title; one text size otherwise
    ck({n for n,s in d.styles.items() if s['size']>14}<={'Title','Subtitle'},nm,'oversized style')
    ck(len({s['size'] for n,s in d.styles.items() if n not in('Title','Subtitle')})==1,nm,'more than one text size')
    ck(d.used<=g['lines'],nm,'runs past the grid')
    # measured in the PDF: text baselines share one phase, left edges sit on columns, predicted line count is right
    ph={}; last=0; ts=d.styles['Normal']['size']; xs=[x/20 for x in g['colX']]; off=[]; size=d.styles['Normal']['align']
    for bl in pdf[0].get_text('dict')['blocks']:
        for l in bl.get('lines',[]):
            sp=[s for s in l['spans'] if s['text'].strip()]
            if not sp: continue
            x,y=sp[0]['origin']
            if abs(sp[0]['size']-ts)<.2: k=round((y-g['top']/20)%b,1); ph[k]=ph.get(k,0)+1; last=max(last,y)
            if size=='left' and sp[0]['size']<30 and min(abs(x-c) for c in xs)>.6: off.append((round(x,1),sp[0]['text'][:20]))
    ck(max(ph)-min(ph)<=.3,nm,'baseline phases',ph); ck(not off,nm,'off column',off)
    ck(abs((last-g['top']/20)/b-d.used)<1.1,nm,'height differs from plan',(last-g['top']/20)/b,d.used)
    # ATS: structure, then every fact in order
    x=zipfile.ZipFile(p+'.docx').read('word/document.xml').decode()
    for t in('<w:tbl>','txbxContent','<w:drawing','<w:pict','headerReference','footerReference','<w:tab/>','w:num='): ck(t not in x,nm,'has',t)
    D=docx.Document(p+'.docx'); paras=[q.text for q in D.paragraphs if q.text]; P=d.p
    heads=[q.text for q in D.paragraphs if q.style.name=='Heading 1']; ck({'Experience','Education','Skills'}<=set(heads) and len(heads)==4,nm,heads)
    ck(P['name'] in paras[0],nm,'name is not first')
    facts=[P['name'],P['title'],*P['contact'],P['summary']]+[y for j in P['jobs'] for y in(j[0],j[1],j[3])]+[y for e in P['education'] for y in(e[0],e[1] if nm[:2]!='11' else e[0],e[2])]+P['skills']+P['extra'][1]
    pt=norm(subprocess.run(['pdftotext',p+'.pdf','-'],capture_output=True,text=True).stdout); wt=norm(' '.join(paras))
    for src,txt in(('docx',wt),('pdf',pt)):
        for w in facts: ck(norm(w).lower() in txt.lower(),nm,src,'missing:',w)
    pos=[[t.lower().find(j[0].lower()+' '+j[1].lower()) for j in P['jobs']] for t in(wt,pt)]
    ck(all(i>=0 for i in pos[0]) and pos[0]==sorted(pos[0]),nm,'word job order',pos[0])
    e=wt.find('Experience'); ck(0<=e<pos[0][0],nm,'job before its heading')
    pdfok=all(i>=0 for i in pos[1]) and pos[1]==sorted(pos[1]) and 0<=pt.lower().find('experience')<pos[1][0]
    print(nm,'measure',min(ms),'-',max(ms),'lines',d.used,'/',g['lines'],'| pdf reading order','ok' if pdfok else 'MIXED')
print('FAILURES',bad)
