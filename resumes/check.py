"""Independent checks on the built files. python3 check.py"""
import build
import re,zipfile,pymupdf,docx,layouts,subprocess
from build import OUT,resolve,FONTS
bad=0
def ck(ok,*m):
    global bad
    if not ok: bad+=1; print('  FAIL',*m)
norm=lambda t:re.sub(r'\s+',' ',t).strip()
for f in layouts.ALL:
    d=f(); resolve(d); g=d.g; P0=d.p; nm=f"{g['id']}-{g['name']}"; p=f'{OUT}/{nm}/{nm}'; b=g['baseline']/20
    pdf=pymupdf.open(p+'.pdf'); ck(len(pdf)==1,nm,'pages',len(pdf))
    ck(len({s['size'] for s in d.styles.values()})<=(4 if g['name']=='Meridian' else 3),nm,'too many sizes'); ck(len({FONTS[s['font']]['family'] for s in d.styles.values()})<=2,nm,'too many families')
    # measure: characters a full line of running text can hold
    from build import adv
    ms=[]
    for r in d.rows:
        for bl in [r['main'],*r['sides']]:
            for q in bl[2]:
                if q['style'] in('Description','Summary') and q['n']>1 and q['text']!=', '.join(d.p['skills']): s=d.styles[q['style']]; ms.append(round(d.w(bl[0],bl[1])/20/(adv(q['text'],s)/len(q['text']))))
    ck(all((30 if g['name']=='Overture' else 36)<=m<=(84 if g['name']=='Signal' else 77) for m in ms),nm,'measure',sorted(set(ms)))   # four jobs side by side need short lines
    # large type only on the name and job title; one text size otherwise
    ck({n for n,s in d.styles.items() if s['size']>10}<={'Title','Subtitle'}|({'Heading 2','Education'} if g['name']=='Meridian' else set()),nm,'oversized style')
    ck(len({s['size'] for n,s in d.styles.items() if n not in('Title','Subtitle') and not(g['name']=='Meridian' and n in('Heading 2','Education'))})==1,nm,'more than one text size')
    ck(max(s['size'] for s in d.styles.values())<=84,nm,'type above 84 pt'); ck(max(r['rule'] for r in d.rows)<=.5,nm,'thick rule')
    ck((g['name']=='Meridian' or d.styles['Heading 2']['font'].endswith('Bold')) and not d.styles['Description']['font'].endswith('Bold'),nm,'weights')
    ck(len({s['align'] for s in d.styles.values()})==1,nm,'mixes alignments')
    ck(d.used<=g['lines'],nm,'runs past the grid')
    for r in d.rows:
        for bl in [r['main'],*r['sides']]:
            for q in bl[2]:
                st=d.styles[q['style']]
                if st['size']>20:
                    for L in build.lines_of(q['text'],st,d.w(bl[0],bl[1])): ck(build.adv(L.upper() if st['caps'] else L,st)<build.slack(d,bl[0],bl[1])/20-3,nm,'big type too tight in its frame',L)
    # measured in the PDF: text baselines share one phase, left edges sit on columns, predicted line count is right
    ph={}; last=0; ts=d.styles['Normal']['size']; xs=[x/20 for x in g['colX']]; off=[]; size=d.styles['Normal']['align']
    for bl in pdf[0].get_text('dict')['blocks']:
        for l in bl.get('lines',[]):
            sp=[s for s in l['spans'] if s['text'].strip()]
            if not sp: continue
            x,y=sp[0]['origin']
            if abs(sp[0]['size']-ts)<.2: k=round((y-g['top']/20)%b,1); ph[k]=ph.get(k,0)+1; last=max(last,y)
            if size=='left' and sp[0]['size']<14 and min(abs(x-c) for c in xs)>.6: off.append((round(x,1),sp[0]['text'][:20]))
    ck(max(ph)-min(ph)<=.3,nm,'baseline phases',ph); ck(not off,nm,'off column',off)
    ck(abs((last-g['top']/20)/b-d.used)<1.1,nm,'height differs from plan',(last-g['top']/20)/b,d.used)
    for t in P0['contact']: ck(any(norm(''.join(s['text'] for s in l['spans']))==t or t in ''.join(s['text'] for s in l['spans']) for bl in pdf[0].get_text('dict')['blocks'] for l in bl.get('lines',[])),nm,'contact line breaks',t)
    # ATS: structure, then every fact in order
    x=zipfile.ZipFile(p+'.docx').read('word/document.xml').decode()
    for t in('<w:tbl>','txbxContent','<w:drawing','<w:pict','headerReference','footerReference','w:num='): ck(t not in x,nm,'has',t)
    ck(x.count('<w:tab/>')<=(g['name']=='Span'),nm,'tabs')
    D=docx.Document(p+'.docx'); paras=[q.text.replace('\t',' ') for q in D.paragraphs if q.text]; P=d.p
    heads=[q.text for q in D.paragraphs if q.style.name=='Heading 1']; ck({'Experience','Education','Skills'}<=set(heads) and len(heads)==3+len(P['extras']),nm,heads)
    ck(P['name'] in paras[0],nm,'name is not first')
    facts=[P['name'],P['title'],*P['contact'],P['summary']]+[y for j in P['jobs'] for y in(j[0],j[1],j[3])]+[y for e in P['education'] for y in e]+P['skills']+[y for q in P['extras'] for t in q[1] for y in(t[0].split(', ')[0],t[1]) if y]
    pt=norm(subprocess.run(['pdftotext',p+'.pdf','-'],capture_output=True,text=True).stdout); wt=norm(' '.join(paras))
    for src,txt in(('docx',wt),('pdf',pt)):
        for w in facts: ck(norm(w).lower() in txt.lower(),nm,src,'missing:',w)
    pos=[[t.lower().find(j[0].lower()+' '+j[1].lower()) for j in P['jobs']] for t in(wt,pt)]
    ck(all(i>=0 for i in pos[0]) and pos[0]==sorted(pos[0]),nm,'word job order',pos[0])
    e=wt.find('Experience'); ck(0<=e<pos[0][0],nm,'job before its heading')
    pdfok=all(i>=0 for i in pos[1]) and pos[1]==sorted(pos[1]) and 0<=pt.lower().find('experience')<pos[1][0]
    # every job must stay whole when software reads the PDF: role, employer, then its own description before the next job
    low=pt.lower(); cuts=pos[1]+[(low.find('education',pos[1][-1])+1 or len(low)+1)-1]; prev=0
    for i,j in enumerate(P['jobs']):
        q=low.find(j[4][0][:22].lower()); ck(cuts[i]<q<cuts[i+1],nm,'pdf splits job',j[0]); dt=low.find(j[3].lower()); ck(prev<dt<cuts[i+1],nm,'pdf misplaces date',j[3]); prev=q
    ck(pdfok,nm,'pdf order')
    # large type stands on the grid: baseline on a text baseline, capitals level with a text cap height, stem on a column
    bb,tp,cp=g['baseline']/20,g['top']/20,build.cap(d.styles['Description']); off=lambda v:abs((v/bb+.5)%1-.5)*bb
    for ln in [l for bl in pdf[0].get_text('dict')['blocks'] for l in bl.get('lines',[]) if l['spans'][0]['size']>20]:
        q=ln['spans'][0]; st=min(d.styles.values(),key=lambda x:abs(x['size']-q['size'])+(FONTS[x['font']]['ps']!=q['font'].split('+')[-1])); by=q['origin'][1]; tx=''.join(z['text'] for z in ln['spans']).strip()
        ck(off(by-tp-.8*bb)<.3,nm,'name off baseline',tx); ck(st.get('pt') or off(by-build.cap(st)-tp-.8*bb+cp)<.3,nm,'name cap height off grid',tx)
        ck(tp-1<by<tp+g['lines']*bb,nm,'name outside grid',tx)
        x=q['origin'][0]+build.lsb(tx[0].upper() if st['caps'] else tx[0],st); ck(st['align']=='center' or min(abs(x-v/20) for v in g['colX'])<1,nm,'name off column',tx,round(x,2))
    print(nm,'measure',min(ms),'-',max(ms),'lines',d.used,'/',g['lines'],'| pdf reading order','ok' if pdfok else 'MIXED')
print('FAILURES',bad)
