"""Build .docx, .idml, .pdf and zips. python3 build.py [ids]"""
import os,sys,glob,uuid,zipfile,subprocess,shutil
from xml.sax.saxutils import escape as E
from fontTools.ttLib import TTFont
import uharfbuzz as hb
import layouts
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=HERE+'/templates'
W,H=11906,16838
FONTS={}
for f in sorted(glob.glob(HERE+'/fonts/*/*.ttf')):
    t=TTFont(f); n=t['name'].getDebugName; fam,sty=n(16) or n(1),n(17) or n(2)
    FONTS[fam if sty=='Regular' else f'{fam} {sty}']=dict(path=f,ps=n(6),family=fam,style=sty,upm=t['head'].unitsPerEm,
        word=n(1),b=sty=='Bold',i=sty=='Italic',hb=hb.Font(hb.Face(open(f,'rb').read())),tt=t)
def adv(text,s,size=None):
    f=FONTS[s['font']]; size=size or s['size']; text=text.upper() if s['caps'] else text
    b=hb.Buffer(); b.add_str(text); b.guess_segment_properties(); hb.shape(f['hb'],b,{})
    return sum(p.x_advance for p in b.glyph_positions)*size/f['upm']+len(text)*size*s['track']/1000
def lsb(ch,s): f=FONTS[s['font']]; return f['tt']['hmtx'][f['tt'].getBestCmap()[ord(ch)]][1]*s['size']/f['upm']
def nlines(text,s,width):
    """greedy line count, width in twips"""
    n=1; cur=''
    for w in text.split(' '):
        t=(cur+' '+w).strip()
        if cur and adv(t,s)>width/20: n+=1; cur=w
        else: cur=t
    return n
def cap(s): f=FONTS[s['font']]; return f['tt']['OS/2'].sCapHeight*s['size']/f['upm']
def lines_of(text,s,width):
    out=[]; cur=''
    for w in text.split(' '):
        t=(cur+' '+w).strip()
        if cur and adv(t,s)>width/20: out.append(cur); cur=w
        else: cur=t
    return out+[cur]
def shift(s,ratio=.8):
    """baselines to move big type so it stands on the same baselines as the text. A word processor puts the
    baseline 80% down an exact line, InDesign (ratio 1) at the foot of it."""
    return s['cap']+ratio-ratio*s['lines'] if s.get('cap') else 0
def pull(p,s):
    """hang the side bearing of big type so its stem meets the margin"""
    return round(lsb(p['text'][0],s)*20) if s['size']>=14 and s['align']=='left' else 0
def slack(d,a,z):
    """a name's frame may run into the empty gutter beside it, for apps that ignore tight letter spacing"""
    return d.w(a,z)+(d.x(z+1)-d.x(z)-d.g['colWidth']-20 if z<d.g['cols'] else getattr(d,'bleed',0))   # bleed: twips of right margin a full-width name's frame may use; the name itself stops at the margin
def resolve(d):
    """fit names, then give every block its place: y in baselines from the top margin"""
    t=d.styles['Title']; name=d.p['name']
    if t['fit']:
        words=[name] if t['fit'] in(2,3) else name.split()   # 1,4: longest word; 2,3: whole name; 3,4: from column 2
        t['size']=int(2*d.w(1 if t['fit']<3 else 2,d.g['cols'])/20/max(adv(w,t,100) for w in words)*100*.975)/2
    y=d.drop; b=d.g['baseline']      # drop: empty lines before the first row
    # big type: capitals span `cap` whole baselines, from the cap height of one text line to the baseline of another
    for s in d.styles.values():
        if s.get('cap'):
            s['size']=1000; k=cap(s)/1000; s['size']=s.get('pt') or round(2*(s['cap']*b/20+cap(d.styles['Description']))/k)/2   # pt: keep this size; the baseline still holds
    for r in d.rows:
        if r['rule']: y+=2+d.air    # a rule owns two lines, half a line below it; with d.air three, a whole line below
        r['y']=y
        for bl in [r['main'],*r['sides']]:
            bl_h=0 if len(bl)<4 else bl[3]
            for p in bl[2]:
                s=d.styles[p['style']]; L=lines_of(p['text'],s,slack(d,*bl[:2]) if getattr(d,'bleed',0) and s['size']>20 else d.w(bl[0],bl[1])); p['n']=len(L); p['pull2']=pull(dict(text=L[1]),s) if len(L)>1 else None; bl_h+=p['n']*s['lines']+p['after']
            r.setdefault('h',[]).append(bl_h)
        full=max(h for h,bl in zip(r['h'],[r['main'],*r['sides']]) if len(bl)<5); r['tail']=full-r['h'][0]+r['gap']; y+=full+r['gap']; r['end']=r['y']+full
    d.used=max([d.rows[-1]['end']]+[r['y']+h for r in d.rows for h in r['h']])
    for r in d.rows:                      # typographic lint: a last line should not be one stranded word
        for bl in [r['main'],*r['sides']]:
            for p in bl[2]:
                ws=p['text'].split(); L=lines_of(p['text'],d.styles[p['style']],d.w(bl[0],bl[1])); wd=d.w(bl[0],bl[1])/20
                if len(L)>1 and d.styles[p['style']]['align']=='left' and p['style'] in('Description','Summary') and adv(L[-1],d.styles[p['style']])<wd/3: print('  weak ending',d.g['id'],'...',L[-2],'/',L[-1])
                if p['n']>1 and p['style'] not in('Title','Subtitle') and nlines(' '.join(ws[:-1]),d.styles[p['style']],d.w(bl[0],bl[1]))<p['n']: print('  stranded word',d.g['id'],'...',' '.join(ws[-4:]))

NS='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
XML='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
def rpr(s):
    f=FONTS[s['font']]; n=f['word']; b,i=int(f['b']),int(f['i'])
    o=f'<w:rFonts w:ascii="{n}" w:hAnsi="{n}" w:eastAsia="{n}" w:cs="{n}"/><w:b w:val="{b}"/><w:bCs w:val="{b}"/><w:i w:val="{i}"/><w:iCs w:val="{i}"/>'
    if s['caps']: o+='<w:caps/>'
    o+=f'<w:color w:val="{s["color"]}"/>'
    if s['track']: o+=f'<w:spacing w:val="{round(s["size"]*s["track"]/50)}"/>'
    hp=round(s['size']*2); return o+f'<w:kern w:val="2"/><w:sz w:val="{hp}"/><w:szCs w:val="{hp}"/>'     # kern: on from 1 pt
def spacing(s,after,b): return f'<w:spacing w:before="0" w:after="{round(after*b)}" w:line="{s["lines"]*b}" w:lineRule="exact"/>'
IDS={n:n.replace(' ','') for n in('Normal','Title','Subtitle','Summary','Contact','Heading 1','Heading 2','Employer','Date','Description','Skill','Education','Rule')}
BUILTIN={'Normal','Title','Subtitle','Heading 1','Heading 2','Date'}
def docx(d,path):
    b=d.g['baseline']; st=''; T0=d.g['top']; m0=d.styles[d.rows[0]['main'][2][0]['style']]; top=T0+round((shift(m0)+d.drop)*b)
    big=lambda q:bool(d.styles[q['style']].get('cap'))
    ruled=[r['rule'] for r in d.rows if r['rule']]; rt=max(ruled,default=0)
    for n,s in d.styles.items():
        pp=''
        if n in('Heading 1','Heading 2','Employer'): pp+='<w:keepNext/>'
        pp+='<w:widowControl w:val="0"/>'+spacing(s,0,b)+f'<w:jc w:val="{s["align"]}"/>'
        if n.startswith('Heading'): pp+=f'<w:outlineLvl w:val="{int(n[-1])-1}"/>'
        st+=f'<w:style w:type="paragraph"{" w:default=%s1%s"%(chr(34),chr(34)) if n=="Normal" else ""}{"" if n in BUILTIN else " w:customStyle=%s1%s"%(chr(34),chr(34))} w:styleId="{IDS[n]}"><w:name w:val="{n.lower() if n.startswith("Heading") else n}"/>'
        if n!='Normal': st+='<w:basedOn w:val="Normal"/>'
        st+=f'<w:qFormat/><w:pPr>{pp}</w:pPr><w:rPr>{rpr(s)}</w:rPr></w:style>'
    if rt: st+=f'<w:style w:type="paragraph" w:customStyle="1" w:styleId="Rule"><w:name w:val="Rule"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="{round(rt*8)}" w:space="0" w:color="000000"/></w:pBdr><w:spacing w:before="0" w:after="{b//2+d.air*(b-b//2)}" w:line="{2*b-b//2+d.air*(b//2)-round(rt*20)}" w:lineRule="exact"/></w:pPr></w:style>'
    st+='<w:style w:type="character" w:default="1" w:styleId="DefaultParagraphFont"><w:name w:val="Default Paragraph Font"/><w:uiPriority w:val="1"/><w:semiHidden/></w:style>'
    def para(p,left,right,after,frame=''):
        s=d.styles[p['style']]
        a1=pull(p,s); a2=a1 if p.get('pull2') is None else p['pull2']; left-=a2; first=f' w:firstLine="{a2-a1}"' if a2>a1 else f' w:hanging="{a1-a2}"' if a1>a2 else ''
        tab=f'<w:tabs><w:tab w:val="left" w:pos="{d.x(d.split)-pull(dict(text=p["text"].split(chr(9))[1]),s)}"/></w:tabs>' if '\t' in p['text'] else ''      # one tab: surname starts on its own column
        tx='</w:t><w:tab/><w:t xml:space="preserve">'.join(E(x) for x in p['text'].split('\t'))
        return f'<w:p><w:pPr><w:pStyle w:val="{IDS[p["style"]]}"/>{frame}{tab}{spacing(s,after,b)}<w:ind w:left="{left}" w:right="{right}"{first}/></w:pPr><w:r><w:t xml:space="preserve">{tx}</w:t></w:r></w:p>'
    ps=''; wd=W-d.g['left']-d.g['right']
    if d.foot:                            # last baseline is the last line of the grid
        n=[d.styles[q['style']]['lines'] for q in d.foot]; y=round(T0+(d.g['lines']-.2-sum(n)+.2*n[-1])*b)
        foot=''.join(para(q,0,0,0,f'<w:framePr w:w="{wd if d.foot[0]["style"]=="Title" else d.w(1,2)}" w:wrap="around" w:vAnchor="page" w:hAnchor="margin" w:x="1" w:y="{y}"/>') for q in d.foot)
        if d.foot[0]['style']=='Title': ps+=foot; foot=''
    flow=[q for r in d.rows for q in r['main'][2]]
    settle={id(q):-shift(d.styles[q['style']]) for q,nx in zip(flow,flow[1:]) if big(q) and not big(nx)}   # hand the shift back after the big type
    for r in d.rows:
        if r['rule']: ps+=f'<w:p><w:pPr><w:pStyle w:val="Rule"/><w:ind w:left="{d.x(r["rule_from"])}"/></w:pPr></w:p>'
        for a,z,pp,*o in r['sides']:
            fr=f'<w:framePr w:w="{d.w(a,z)}" w:wrap="around" w:vAnchor="text" w:hAnchor="margin" w:x="{d.x(a) or 1}" w:y="{(o[0] if o else 0)*b or 1}"/>'
            if big(pp[0]) and not m0.get('cap'): fr=f'<w:framePr w:w="{slack(d,a,z)}" w:wrap="around" w:vAnchor="page" w:hAnchor="margin" w:x="{d.x(a) or 1}" w:y="{T0+round(shift(d.styles[pp[0]["style"]])*b)}"/>'
            wide=slack(d,a,z)-d.w(a,z) if 'w:vAnchor="page"' in fr else 0   # small text under a big name keeps to its own column
            ps+=''.join(para(p,0,0 if big(p) else wide,p['after']-(shift(d.styles[p['style']]) if big(p) and i+1<len(pp) and not big(pp[i+1]) else 0),fr) for i,p in enumerate(pp))
            if d.foot and r is d.rows[0]: ps+=foot; foot=''
        a,z,pp=r['main']
        for i,p in enumerate(pp): ps+=para(p,d.x(a),wd-d.x(a)-(slack(d,a,z) if getattr(d,'bleed',0) and d.styles[p['style']]['size']>20 else d.w(a,z)),p['after']+(r['tail'] if i==len(pp)-1 and r is not d.rows[-1] else 0)+settle.get(id(p),0))
    g=d.g
    sect=f'<w:sectPr><w:pgSz w:w="{W}" w:h="{H}"/><w:pgMar w:top="{top}" w:right="{g["right"]}" w:bottom="{g["bottom"]}" w:left="{g["left"]}" w:header="0" w:footer="0" w:gutter="0"/><w:cols w:space="0"/></w:sectPr>'
    files={}
    files['word/document.xml']=f'{XML}<w:document {NS}><w:body>{ps}{sect}</w:body></w:document>'
    files['word/styles.xml']=f'{XML}<w:styles {NS}><w:docDefaults><w:rPrDefault><w:rPr><w:lang w:val="en-AU" w:eastAsia="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault/></w:docDefaults>{st}</w:styles>'
    files['word/settings.xml']=f'{XML}<w:settings {NS}><w:embedTrueTypeFonts/><w:defaultTabStop w:val="{b}"/><w:characterSpacingControl w:val="doNotCompress"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>'
    ft='';fr='';k=0; fams={}
    for n in sorted({x['font'] for x in d.styles.values()}): fams.setdefault(FONTS[n]['word'],[]).append(FONTS[n])
    for fam,faces in fams.items():
        ft+=f'<w:font w:name="{fam}"><w:altName w:val="Arial"/><w:charset w:val="00"/><w:family w:val="auto"/><w:pitch w:val="variable"/>'
        for x in sorted(faces,key=lambda x:(x['i'],x['b'])):
            k+=1; gid=str(uuid.uuid5(uuid.NAMESPACE_URL,x['ps'])).upper(); key=bytes.fromhex(gid.replace('-',''))[::-1]
            raw=bytearray(open(x['path'],'rb').read())
            for i in range(32): raw[i]^=key[i%16]
            files[f'word/fonts/font{k}.odttf']=bytes(raw)
            ft+=f'<w:embed{"Bold" if x["b"] else "Italic" if x["i"] else "Regular"} r:id="rId{k}" w:fontKey="{{{gid}}}"/>'
            fr+=f'<Relationship Id="rId{k}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/font" Target="fonts/font{k}.odttf"/>'
        ft+='</w:font>'
    R='<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'; T='http://schemas.openxmlformats.org/officeDocument/2006/relationships/'
    files['word/fontTable.xml']=f'{XML}<w:fonts {NS}>{ft}</w:fonts>'
    files['word/_rels/fontTable.xml.rels']=f'{XML}{R}{fr}</Relationships>'
    files['word/_rels/document.xml.rels']=XML+R+''.join(f'<Relationship Id="rId{i}" Type="{T}{n}" Target="{n}.xml"/>' for i,n in enumerate(['styles','settings','fontTable'],1))+'</Relationships>'
    files['_rels/.rels']=f'{XML}{R}<Relationship Id="rId1" Type="{T}officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>'
    files['docProps/core.xml']=f'{XML}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>{E(d.p["name"])}, {E(d.p["title"])}, resume</dc:title><dc:creator>{E(d.p["name"])}</dc:creator></cp:coreProperties>'
    M='application/vnd.openxmlformats-officedocument.wordprocessingml.'
    files['[Content_Types].xml']=XML+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="odttf" ContentType="application/vnd.openxmlformats-officedocument.obfuscatedFont"/>'+''.join(f'<Override PartName="/word/{n}.xml" ContentType="{M}{c}+xml"/>' for n,c in[('document','document.main'),('styles','styles'),('settings','settings'),('fontTable','fontTable')])+'<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>'
    with zipfile.ZipFile(path,'w',zipfile.ZIP_DEFLATED) as z:
        for n in ['[Content_Types].xml','_rels/.rels']+[n for n in files if n not in('[Content_Types].xml','_rels/.rels')]: z.writestr(n,files[n])

def idml(d,path):
    g=d.g; pt=lambda v:f'{v/20:g}'; b=g['baseline']/20; pw,ph=W/20,H/20
    V='DOMVersion="8.0"'; X='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'; NP='xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging"'
    pk=lambda n,c:f'{X}<idPkg:{n} {NP} {V}>{c}</idPkg:{n}>'
    F={}; al={'left':'LeftAlign','center':'CenterAlign'}; col=lambda s:'Color/Black' if s['color']=='000000' else 'Color/Grey'
    ps=''
    for n,s in d.styles.items():
        f=FONTS[s['font']]
        ps+=f'<ParagraphStyle Self="ParagraphStyle/{n}" Name="{n}" PointSize="{s["size"]:g}" FontStyle="{f["style"]}" Tracking="{s["track"]}" KerningMethod="$ID/Metrics" Capitalization="{"AllCaps" if s["caps"] else "Normal"}" SpaceBefore="0" SpaceAfter="0" Justification="{al[s["align"]]}" Hyphenation="false" Composer="HL Single" GridAlignment="AlignBaseline" FillColor="{col(s)}"><Properties><BasedOn type="string">$ID/[No paragraph style]</BasedOn><AppliedFont type="string">{f["family"]}</AppliedFont><Leading type="unit">{b*s["lines"]:g}</Leading></Properties></ParagraphStyle>'
    F['Resources/Styles.xml']=pk('Styles',f'<RootCharacterStyleGroup Self="rcs"><CharacterStyle Self="CharacterStyle/$ID/[No character style]" Imported="false" Name="$ID/[No character style]"/></RootCharacterStyleGroup><RootParagraphStyleGroup Self="rps"><ParagraphStyle Self="ParagraphStyle/$ID/[No paragraph style]" Name="$ID/[No paragraph style]" Imported="false"/>{ps}</RootParagraphStyleGroup><RootObjectStyleGroup Self="ros"><ObjectStyle Self="ObjectStyle/$ID/[None]" Name="$ID/[None]"/></RootObjectStyleGroup>')
    used=[FONTS[n] for n in sorted({x['font'] for x in d.styles.values()})]; ff=''
    for i,fam in enumerate(sorted({x['family'] for x in used})):
        ff+=f'<FontFamily Self="ff{i}" Name="{fam}">'+''.join(f'<Font Self="ff{i}f{x["ps"]}" FontFamily="{fam}" Name="{fam} {x["style"]}" PostScriptName="{x["ps"]}" Status="Installed" FontStyleName="{x["style"]}" FontType="TrueType"/>' for x in used if x['family']==fam)+'</FontFamily>'
    F['Resources/Fonts.xml']=pk('Fonts',ff)
    F['Resources/Graphic.xml']=pk('Graphic','<Color Self="Color/Black" Model="Process" Space="CMYK" ColorValue="0 0 0 100" ColorOverride="Specialblack" Name="Black" ColorEditable="false" ColorRemovable="false" Visible="true"/><Color Self="Color/Paper" Model="Process" Space="CMYK" ColorValue="0 0 0 0" ColorOverride="Specialpaper" Name="Paper" ColorEditable="true" ColorRemovable="false" Visible="true"/><Color Self="Color/Grey" Model="Process" Space="CMYK" ColorValue="0 0 0 60" Name="Grey" ColorEditable="true" ColorRemovable="true" Visible="true"/><Swatch Self="Swatch/None" Name="None" ColorEditable="false" ColorRemovable="false" Visible="true"/><StrokeStyle Self="StrokeStyle/$ID/Solid" Name="$ID/Solid"/>')
    F['Resources/Preferences.xml']=pk('Preferences',f'<DocumentPreference PageHeight="{ph:g}" PageWidth="{pw:g}" PagesPerDocument="1" FacingPages="false" DocumentBleedTopOffset="0" DocumentBleedBottomOffset="0" DocumentBleedInsideOrLeftOffset="0" DocumentBleedOutsideOrRightOffset="0" PageBinding="LeftToRight" Intent="PrintIntent"/><GridPreference BaselineStart="{pt(g["top"])}" BaselineDivision="{b:g}" BaselineShown="true" BaselineSnapto="false" BaselineViewThreshold="50" BaselineGridRelativeOption="TopOfPageOfBaselineGridRelativeOption"/><ViewPreference HorizontalMeasurementUnits="Points" VerticalMeasurementUnits="Points"/>')
    mp=f'<MarginPreference ColumnCount="{g["cols"]}" ColumnGutter="{pt(g["gutter"])}" Top="{pt(g["top"])}" Bottom="{pt(g["bottom"])}" Left="{pt(g["left"])}" Right="{pt(g["right"])}" ColumnDirection="Horizontal"/>'
    page=lambda s,n,m:f'<Page Self="{s}" Name="{n}" GeometricBounds="0 0 {ph:g} {pw:g}" ItemTransform="1 0 0 1 {-pw/2:g} {-ph/2:g}" {m}>{mp}</Page>'
    guides=''.join(f'<Guide Self="gd{i}" Orientation="Horizontal" Location="{y/20-ph/2:g}" FitToPage="true" ItemLayer="lguides" PageIndex="0" ViewThreshold="5"/>' for i,y in enumerate(v for r in g['rowY'] for v in(r+g['baseline']-round(cap(d.styles['Description'])*20),r+g['fieldLines']*g['baseline'])))
    def shape(pts,open_): return f'<Properties><PathGeometry><GeometryPathType PathOpen="{open_}"><PathPointArray>'+''.join(f'<PathPointType Anchor="{x:g} {y:g}" LeftDirection="{x:g} {y:g}" RightDirection="{x:g} {y:g}"/>' for x,y in pts)+'</PathPointArray></GeometryPathType></PathGeometry></Properties>'
    items=''; stories=[]; X0=g['left']/20-pw/2; Y0=g['top']/20-ph/2
    def frame(x,w,y,h,paras,first_y=None):
        nonlocal items
        k=len(stories)+1; hang=max([pull(q,d.styles[q['style']]) for q in paras]+[q.get('pull2') or 0 for q in paras]); x-=hang; t0=d.styles[paras[0]['style']]; tall=bool(t0.get('cap')); up=((first_y or t0['cap']+1)*b-cap(t0)) if tall else 0; y+=up; h-=up; big=[d.styles[q['style']] for q in paras]; w+=hang+(2400 if all(q['size']>=14 and q['align']=='left' for q in big) and all(q['n']==1 for q in paras) else 0); x0,x1,y0,y1=X0+x/20,X0+(x+w)/20,y,y+h
        items+=f'<TextFrame Self="tf{k}" Name="{paras[0]["style"]}" ParentStory="st{k}" PreviousTextFrame="n" NextTextFrame="n" ContentType="TextType" ItemLayer="ltext" AppliedObjectStyle="ObjectStyle/$ID/[None]" FillColor="Swatch/None" StrokeColor="Swatch/None" StrokeWeight="0" ItemTransform="1 0 0 1 0 0">{shape([(x0,y0),(x0,y1),(x1,y1),(x1,y0)],"false")}<TextFramePreference TextColumnCount="1" FirstBaselineOffset="{"CapHeight" if tall else "LeadingOffset"}" VerticalJustification="TopAlign"/></TextFrame>'
        t=''
        for i,p in enumerate(paras):
            sp=p['after']-(shift(d.styles[p['style']],1) if i+1<len(paras) and not d.styles[paras[i+1]['style']].get('cap') else 0); sa=f' SpaceAfter="{sp*b:g}"' if sp else ''
            a1=pull(p,d.styles[p['style']]); a2=a1 if p.get('pull2') is None else p['pull2']
            if hang-a2: sa+=f' LeftIndent="{(hang-a2)/20:g}"'
            if a2-a1: sa+=f' FirstLineIndent="{(a2-a1)/20:g}"'
            t+=f'<ParagraphStyleRange AppliedParagraphStyle="ParagraphStyle/{p["style"]}"{sa}><CharacterStyleRange AppliedCharacterStyle="CharacterStyle/$ID/[No character style]"><Content>{E(p["text"])}</Content>{"<Br/>" if i<len(paras)-1 else ""}</CharacterStyleRange></ParagraphStyleRange>'
        stories.append(t)
    for i,r in enumerate(d.rows):
        if r['rule']:
            yy=Y0+r['y']*b-(1 if d.air else .5)*b-r['rule']/2; xa=X0+d.x(r['rule_from'])/20; xb=(W-g['right'])/20-pw/2
            items+=f'<GraphicLine Self="gl{i}" Name="Rule" ItemLayer="ltext" StrokeWeight="{r["rule"]:g}" StrokeColor="Color/Black" StrokeType="StrokeStyle/$ID/Solid" FillColor="Swatch/None" AppliedObjectStyle="ObjectStyle/$ID/[None]" ItemTransform="1 0 0 1 0 0">{shape([(xa,yy),(xb,yy)],"true")}</GraphicLine>'
        for bl,hh in sorted(zip([r['main'],*r['sides']],r['h']),key=lambda q:q[0][0]):
            if '\t' in bl[2][0]['text']:      # name split across the page: one frame each
                q=bl[2][0]; u,v=q['text'].split('\t')
                frame(d.x(bl[0]),d.w(bl[0],d.split-1),Y0+r['y']*b,(hh+3)*b,[{**q,'text':u}]); frame(d.x(d.split),d.w(d.split,bl[1]),Y0+r['y']*b,(hh+3)*b,[{**q,'text':v}]); continue
            frame(d.x(bl[0]),slack(d,bl[0],bl[1]) if all(d.styles[q['style']]['size']>20 for q in bl[2]) else d.w(bl[0],bl[1]),Y0+(r['y']+(bl[3] if len(bl)>3 else 0))*b,(hh-(bl[3] if len(bl)>3 else 0)+(6 if any(d.styles[q['style']]['size']>10 for q in bl[2]) else 1))*b,bl[2])
    if d.foot:
        n=sum(d.styles[q['style']]['lines'] for q in d.foot); k=g['lines']      # last line of the grid
        [q.setdefault('n',1) for q in d.foot]; frame(0,W-g['left']-g['right'] if d.foot[0]['style']=='Title' else d.w(1,2),Y0+(k-n)*b,(n+2)*b,d.foot,n)
    F['MasterSpreads/MasterSpread_m1.xml']=pk('MasterSpread',f'<MasterSpread Self="m1" Name="A-Grid" NamePrefix="A" BaseName="Grid" ShowMasterItems="true" PageCount="1" ItemTransform="1 0 0 1 0 0">{page("mp1","A","AppliedMaster=%sn%s"%(chr(34),chr(34)))}</MasterSpread>')
    F['Spreads/Spread_s1.xml']=pk('Spread',f'<Spread Self="s1" PageCount="1" BindingLocation="0" ShowMasterItems="true" ItemTransform="1 0 0 1 0 0">{page("p1","1","AppliedMaster=%sm1%s"%(chr(34),chr(34)))}{guides}{items}</Spread>')
    for k,t in enumerate(stories,1): F[f'Stories/Story_st{k}.xml']=pk('Story',f'<Story Self="st{k}" AppliedTOCStyle="n" TrackChanges="false" StoryTitle="$ID/"><StoryPreference OpticalMarginAlignment="false" StoryDirection="LeftToRightDirection"/>{t}</Story>')
    F['XML/BackingStory.xml']=pk('BackingStory','<XmlStory Self="xs1" AppliedTOCStyle="n" TrackChanges="false" StoryTitle="$ID/"/>')
    F['XML/Tags.xml']=pk('Tags','<XMLTag Self="XMLTag/Root" Name="Root"><Properties><TagColor type="enumeration">LightBlue</TagColor></Properties></XMLTag>')
    F['designmap.xml']=f'{X}<?aid style="50" type="document" readerVersion="6.0" featureSet="257" product="8.0(370)" ?>\n<Document {NP} {V} Self="d" StoryList="{" ".join(f"st{k+1}" for k in range(len(stories)))} xs1" Name="{g["name"]}.indd" ZeroPoint="0 0" ActiveLayer="ltext"><idPkg:Graphic src="Resources/Graphic.xml"/><idPkg:Fonts src="Resources/Fonts.xml"/><idPkg:Styles src="Resources/Styles.xml"/><idPkg:Preferences src="Resources/Preferences.xml"/><idPkg:Tags src="XML/Tags.xml"/><Layer Self="lguides" Name="Grid" Visible="true" Locked="false" IgnoreWrap="false" ShowGuides="true" LockGuides="true" UI="true" Expendable="true" Printable="false"/><Layer Self="ltext" Name="Text" Visible="true" Locked="false" IgnoreWrap="false" ShowGuides="true" LockGuides="false" UI="true" Expendable="true" Printable="true"/><idPkg:MasterSpread src="MasterSpreads/MasterSpread_m1.xml"/><idPkg:Spread src="Spreads/Spread_s1.xml"/><idPkg:BackingStory src="XML/BackingStory.xml"/>{"".join(f'<idPkg:Story src="Stories/Story_st{k+1}.xml"/>' for k in range(len(stories)))}</Document>'
    F['META-INF/container.xml']=f'{X}<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="designmap.xml" media-type="text/xml"/></rootfiles></container>'
    from lxml import etree
    for n,c in F.items(): etree.fromstring(c.encode())
    with zipfile.ZipFile(path,'w',zipfile.ZIP_DEFLATED) as z:
        z.writestr(zipfile.ZipInfo('mimetype'),'application/vnd.adobe.indesign-idml-package',zipfile.ZIP_STORED)
        for n,c in F.items(): z.writestr(n,c)

def main(ids):
    docs=[f() for f in layouts.ALL]; made=[]
    for d in docs:
        if ids and d.g['id'] not in ids: continue
        resolve(d); nm=f"{d.g['id']}-{d.g['name']}"; o=f'{OUT}/{nm}'; shutil.rmtree(o,ignore_errors=True); os.makedirs(o+'/Document fonts')
        docx(d,f'{o}/{nm}.docx'); idml(d,f'{o}/{nm}.idml'); made.append((d,o,nm))
        d.fonts=sorted({x['font'] for x in d.styles.values()})
        for f in d.fonts:
            shutil.copy(FONTS[f]['path'],o+'/Document fonts/')
            shutil.copy(os.path.dirname(FONTS[f]['path'])+'/OFL.txt',f"{o}/Document fonts/OFL-{FONTS[f]['family'].replace(' ','')}.txt")
    for d,o,nm in made:
        subprocess.run(['soffice','--headless','--convert-to','pdf:writer_pdf_Export:{"UseTaggedPDF":{"type":"boolean","value":"true"}}','--outdir',o,f'{o}/{nm}.docx'],check=True,capture_output=True)
    for d,o,nm in made:
        fams=', '.join(d.fonts); g=d.g; p=lambda k:f'{g[k]/20:g}'
        open(o+'/READ ME.txt','w').write(f"""{nm.replace('-',' ')}
{g['philosophy']}

WORD       Open {nm}.docx and type over the text. The fonts are embedded.
           Headings sit in frames beside the text: click one and type as normal.
           If another app substitutes them, install the files in "Document fonts".
INDESIGN   Open {nm}.idml, then File > Save As to get an .indd.
           InDesign loads "Document fonts" by itself if it stays beside the file.
APPLYING   Send the .docx. Some application systems read the jobs in a PDF out of order.
           Keep the section names (Experience, Education, Skills): software looks for them.
EDITING    Use the named styles. To add a job, copy a whole job and type over it.
           For a longer name, lower the size of the Title style.

GRID       A4, {g['cols']} columns x {g['rows']} rows, gutter {p('gutter')} pt, baseline {p('baseline')} pt
           Margins: top {p('top')}, right {p('right')}, bottom {p('bottom')}, left {p('left')} pt
FONTS      {fams}. SIL Open Font License, included. Free for commercial use.
""")
    dl=HERE+'/downloads'; os.makedirs(dl,exist_ok=True)
    def pack(zp,items):
        with zipfile.ZipFile(zp,'w',zipfile.ZIP_DEFLATED) as z:
            for d,o,nm in items:
                for f in sorted(glob.glob(o+'/**',recursive=True)):
                    if os.path.isfile(f): z.write(f,os.path.relpath(f,OUT))
            if len(items)>1: z.write(HERE+'/Save all as INDD.jsx','Save all as INDD.jsx')
    for m in made: pack(f'{dl}/{m[2]}.zip',[m])
    if len(made)==len(docs): pack(f'{dl}/All-{len(made)}-resume-templates.zip',made)
    return made
if __name__=='__main__': main(sys.argv[1:])
