"""Build .docx, .idml, .pdf and zips. python3 build.py [ids]"""
import os,sys,glob,uuid,zipfile,subprocess,shutil,re
from xml.sax.saxutils import escape as E
from fontTools.ttLib import TTFont
import layouts
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=HERE+'/templates'
W,H=11906,16838
FONTS={}
for f in glob.glob(HERE+'/fonts/*/*.ttf'):
    t=TTFont(f); n=t['name'].getDebugName
    FONTS.setdefault(n(1),{})[n(2)]=dict(path=f,ps=n(6),family=n(16) or n(1),style=n(17) or n(2),tt=t)
def face(st): return 'Bold' if st['bold'] else 'Italic' if st['italic'] else 'Regular'
def adv(text,font,style,size,track=0):
    t=FONTS[font][style]['tt'];c=t.getBestCmap();h=t['hmtx'];u=t['head'].unitsPerEm
    return sum(h[c[ord(x)]][0] for x in text)*size/u+len(text)*size*track/1000
def resolve(d):
    for s in d.styles.values():
        if s['size']=='fit':
            u=adv(d.p['name'],s['font'],face(s),100,s['track']); s['size']=int(2*d.width/20/u*100*.985)/2
        assert face(s) in FONTS[s['font']],(d.g['name'],s['font'],face(s))

NS='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
XML='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
def rpr(s,full=True):
    o=f'<w:rFonts w:ascii="{s["font"]}" w:hAnsi="{s["font"]}" w:eastAsia="{s["font"]}" w:cs="{s["font"]}"/>'
    o+=f'<w:b w:val="{int(s["bold"])}"/><w:bCs w:val="{int(s["bold"])}"/><w:i w:val="{int(s["italic"])}"/><w:iCs w:val="{int(s["italic"])}"/><w:color w:val="000000"/>'
    if s['track']: o+=f'<w:spacing w:val="{round(s["size"]*s["track"]/50)}"/>'
    hp=round(s['size']*2); return o+f'<w:kern w:val="0"/><w:sz w:val="{hp}"/><w:szCs w:val="{hp}"/>'
def spacing(s,before,b):
    # a rule adds its own thickness + gap in Word, so take that back out of the space above
    comp=round((s['rule']+s['gap'])*20) if s['rule'] else 0
    v=before*b-comp; assert v>=0,'rule needs space above'
    return f'<w:spacing w:before="{v}" w:after="0" w:line="{s["lines"]*b}" w:lineRule="exact"/>'
IDS={'Normal':'Normal','Title':'Title','Subtitle':'Subtitle','Heading 1':'Heading1','Heading 2':'Heading2','List Bullet':'ListBullet','Body Text':'BodyText','Contact':'Contact','Employer':'Employer','Summary':'Summary'}
def docx(d,path):
    b=d.g['baseline']; st=''
    for n,s in d.styles.items():
        pp=''
        if n!='Normal':
            if s['next']: pp+='<w:keepNext/>'
            pp+='<w:keepLines/>'
        pp+='<w:widowControl w:val="0"/>'
        if s['bullet']: pp+='<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>'
        if s['rule']: pp+=f'<w:pBdr><w:top w:val="single" w:sz="{round(s["rule"]*8)}" w:space="{s["gap"]}" w:color="000000"/></w:pBdr>'
        if s['tabs']: pp+='<w:tabs>'+''.join(f'<w:tab w:val="{a}" w:pos="{x}"/>' for x,a in s['tabs'])+'</w:tabs>'
        pp+=spacing(s,s['before'],b)
        fi=s['first']; pp+=f'<w:ind w:left="{s["left"]}" w:right="{s["right"]}" '+(f'w:hanging="{-fi}"' if fi<0 else f'w:firstLine="{fi}"')+'/>'
        pp+=f'<w:jc w:val="{s["align"]}"/>'
        if n.startswith('Heading'): pp+=f'<w:outlineLvl w:val="{int(n[-1])-1}"/>'
        nm={'Heading 1':'heading 1','Heading 2':'heading 2'}.get(n,n)
        cust=' w:customStyle="1"' if n in('Contact','Employer','Summary') else ''
        st+=f'<w:style w:type="paragraph"{" w:default=%s1%s"%(chr(34),chr(34)) if n=="Normal" else ""}{cust} w:styleId="{IDS[n]}"><w:name w:val="{nm}"/>'
        if n!='Normal': st+='<w:basedOn w:val="Normal"/>'
        nx={'Heading 1':'BodyText','Heading 2':'Employer','Employer':'ListBullet','Title':'Subtitle','Subtitle':'Contact'}.get(n)
        if nx: st+=f'<w:next w:val="{nx}"/>'
        st+=f'<w:qFormat/><w:pPr>{pp}</w:pPr><w:rPr>{rpr(s)}</w:rPr></w:style>'
    st+=f'<w:style w:type="character" w:default="1" w:styleId="DefaultParagraphFont"><w:name w:val="Default Paragraph Font"/><w:uiPriority w:val="1"/><w:semiHidden/></w:style><w:style w:type="character" w:customStyle="1" w:styleId="Date"><w:name w:val="Resume Date"/><w:qFormat/><w:rPr><w:b w:val="0"/><w:bCs w:val="0"/><w:i w:val="0"/><w:iCs w:val="0"/></w:rPr></w:style>'
    ps=''
    for p in d.paras:
        s=d.styles[p['style']]; pp=f'<w:pStyle w:val="{IDS[p["style"]]}"/>'
        if p['before']!=s['before']: pp+=spacing(s,p['before'],b)
        rs=''
        for t,c in p['runs']:
            rs+='<w:r>'+('<w:rPr><w:rStyle w:val="Date"/></w:rPr>' if c else '')+('<w:tab/>' if t=='\t' else f'<w:t xml:space="preserve">{E(t)}</w:t>')+'</w:r>'
        ps+=f'<w:p><w:pPr>{pp}</w:pPr>{rs}</w:p>'
    g=d.g
    sect=f'<w:sectPr><w:pgSz w:w="{W}" w:h="{H}"/><w:pgMar w:top="{g["top"]}" w:right="{g["right"]}" w:bottom="{g["bottom"]}" w:left="{g["left"]}" w:header="0" w:footer="0" w:gutter="0"/><w:cols w:space="0"/></w:sectPr>'
    files={}
    files['word/document.xml']=f'{XML}<w:document {NS}><w:body>{ps}{sect}</w:body></w:document>'
    files['word/styles.xml']=f'{XML}<w:styles {NS}><w:docDefaults><w:rPrDefault><w:rPr><w:lang w:val="en-AU" w:eastAsia="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault/></w:docDefaults>{st}</w:styles>'
    bs=d.styles['List Bullet']; bf=bs['font']
    num=f'<w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:pStyle w:val="ListBullet"/><w:lvlText w:val="{bs["bullet"]}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="{bs["left"]}" w:hanging="{-bs["first"]}"/></w:pPr><w:rPr><w:rFonts w:ascii="{bf}" w:hAnsi="{bf}" w:cs="{bf}" w:hint="default"/></w:rPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>' if bs['bullet'] else ''
    files['word/numbering.xml']=f'{XML}<w:numbering {NS}>{num}</w:numbering>'
    files['word/settings.xml']=f'{XML}<w:settings {NS}><w:embedTrueTypeFonts/><w:defaultTabStop w:val="{b}"/><w:characterSpacingControl w:val="doNotCompress"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>'
    ft='';fr='';k=0
    for fam in d.fonts:
        ft+=f'<w:font w:name="{fam}"><w:altName w:val="Arial"/><w:charset w:val="00"/><w:family w:val="auto"/><w:pitch w:val="variable"/>'
        for sty in('Regular','Bold','Italic'):
            if sty not in FONTS[fam]: continue
            k+=1; gid=str(uuid.uuid5(uuid.NAMESPACE_URL,fam+sty)).upper(); key=bytes.fromhex(gid.replace('-',''))[::-1]
            raw=bytearray(open(FONTS[fam][sty]['path'],'rb').read())
            for i in range(32): raw[i]^=key[i%16]
            files[f'word/fonts/font{k}.odttf']=bytes(raw)
            ft+=f'<w:embed{sty} r:id="rId{k}" w:fontKey="{{{gid}}}"/>'
            fr+=f'<Relationship Id="rId{k}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/font" Target="fonts/font{k}.odttf"/>'
        ft+='</w:font>'
    R='<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'; T='http://schemas.openxmlformats.org/officeDocument/2006/relationships/'
    files['word/fontTable.xml']=f'{XML}<w:fonts {NS}>{ft}</w:fonts>'
    files['word/_rels/fontTable.xml.rels']=f'{XML}{R}{fr}</Relationships>'
    files['word/_rels/document.xml.rels']=XML+R+''.join(f'<Relationship Id="rId{i}" Type="{T}{n}" Target="{n}.xml"/>' for i,n in enumerate(['styles','numbering','settings','fontTable'],1))+'</Relationships>'
    files['_rels/.rels']=f'{XML}{R}<Relationship Id="rId1" Type="{T}officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>'
    files['docProps/core.xml']=f'{XML}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>{E(d.p["name"])}, {E(d.p["title"])}, resume</dc:title><dc:creator>{E(d.p["name"])}</dc:creator></cp:coreProperties>'
    M='application/vnd.openxmlformats-officedocument.wordprocessingml.'
    files['[Content_Types].xml']=XML+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="odttf" ContentType="application/vnd.openxmlformats-officedocument.obfuscatedFont"/>'+''.join(f'<Override PartName="/word/{n}.xml" ContentType="{M}{c}+xml"/>' for n,c in[('document','document.main'),('styles','styles'),('numbering','numbering'),('settings','settings'),('fontTable','fontTable')])+'<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>'
    with zipfile.ZipFile(path,'w',zipfile.ZIP_DEFLATED) as z:
        for n in ['[Content_Types].xml','_rels/.rels']+[n for n in files if n not in('[Content_Types].xml','_rels/.rels')]: z.writestr(n,files[n])

def idml(d,path):
    g=d.g; pt=lambda v:f'{v/20:g}'; b=g['baseline']/20; pw,ph=W/20,H/20
    V='DOMVersion="8.0"'; X='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'; NP='xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging"'
    pk=lambda n,c:f'{X}<idPkg:{n} {NP} {V}>{c}</idPkg:{n}>'
    fnt=lambda s:FONTS[s['font']][face(s)]
    al={'left':'LeftAlign','center':'CenterAlign'}; F={}
    ps=''
    def tabs(s):
        if not s['tabs']: return ''
        return '<TabList type="list">'+''.join(f'<ListItem type="record"><Alignment type="enumeration">{"RightAlign" if a=="right" else "LeftAlign"}</Alignment><AlignmentCharacter type="string">.</AlignmentCharacter><Leader type="string"></Leader><Position type="unit">{x/20:g}</Position></ListItem>' for x,a in s['tabs'])+'</TabList>'
    for n,s in d.styles.items():
        a=f'Self="ParagraphStyle/{n}" Name="{n}" PointSize="{s["size"]:g}" FontStyle="{fnt(s)["style"]}" Tracking="{s["track"]}" LeftIndent="{s["left"]/20:g}" FirstLineIndent="{s["first"]/20:g}" RightIndent="{s["right"]/20:g}" SpaceBefore="{s["before"]*b:g}" SpaceAfter="0" Justification="{al[s["align"]]}" Hyphenation="false" GridAlignment="AlignBaseline" KeepLinesTogether="true" KeepAllLinesTogether="true" KeepWithNext="{int(s["next"])}" FillColor="Color/Black"'
        if s['rule']: a+=f' RuleAbove="true" RuleAboveLineWeight="{s["rule"]:g}" RuleAboveOffset="{b*s["lines"]:g}" RuleAboveLeftIndent="{min(s["left"],s["left"]+s["first"])/20:g}" RuleAboveWidth="ColumnWidth"'
        ex=''
        if s['bullet']: a+=' BulletsAndNumberingListType="BulletList" BulletsTextAfter="^t"'; ex=f'<BulletChar BulletCharacterType="UnicodeOnly" BulletCharacterValue="{ord(s["bullet"])}"/>'
        ps+=f'<ParagraphStyle {a}><Properties><BasedOn type="string">$ID/[No paragraph style]</BasedOn><AppliedFont type="string">{fnt(s)["family"]}</AppliedFont><Leading type="unit">{b*s["lines"]:g}</Leading>{ex}{tabs(s)}</Properties></ParagraphStyle>'
    reg=FONTS[d.fonts[0]]['Regular']
    F['Resources/Styles.xml']=pk('Styles',f'<RootCharacterStyleGroup Self="rcs"><CharacterStyle Self="CharacterStyle/$ID/[No character style]" Imported="false" Name="$ID/[No character style]"/><CharacterStyle Self="CharacterStyle/Date" Name="Date" FontStyle="{reg["style"]}"><Properties><AppliedFont type="string">{reg["family"]}</AppliedFont></Properties></CharacterStyle></RootCharacterStyleGroup><RootParagraphStyleGroup Self="rps"><ParagraphStyle Self="ParagraphStyle/$ID/[No paragraph style]" Name="$ID/[No paragraph style]" Imported="false"/>{ps}</RootParagraphStyleGroup><RootObjectStyleGroup Self="ros"><ObjectStyle Self="ObjectStyle/$ID/[None]" Name="$ID/[None]"/></RootObjectStyleGroup>')
    ff=''
    for i,fam in enumerate(sorted({FONTS[f]['Regular']['family'] for f in d.fonts})):
        ff+=f'<FontFamily Self="ff{i}" Name="{fam}">'+''.join(f'<Font Self="ff{i}f{x["ps"]}" FontFamily="{fam}" Name="{fam} {x["style"]}" PostScriptName="{x["ps"]}" Status="Installed" FontStyleName="{x["style"]}" FontType="TrueType"/>' for fm in d.fonts for x in FONTS[fm].values() if x['family']==fam)+'</FontFamily>'
    F['Resources/Fonts.xml']=pk('Fonts',ff)
    F['Resources/Graphic.xml']=pk('Graphic','<Color Self="Color/Black" Model="Process" Space="CMYK" ColorValue="0 0 0 100" ColorOverride="Specialblack" Name="Black" ColorEditable="false" ColorRemovable="false" Visible="true"/><Color Self="Color/Paper" Model="Process" Space="CMYK" ColorValue="0 0 0 0" ColorOverride="Specialpaper" Name="Paper" ColorEditable="true" ColorRemovable="false" Visible="true"/><Swatch Self="Swatch/None" Name="None" ColorEditable="false" ColorRemovable="false" Visible="true"/><StrokeStyle Self="StrokeStyle/$ID/Solid" Name="$ID/Solid"/>')
    F['Resources/Preferences.xml']=pk('Preferences',f'<DocumentPreference PageHeight="{ph:g}" PageWidth="{pw:g}" PagesPerDocument="1" FacingPages="false" DocumentBleedTopOffset="0" DocumentBleedBottomOffset="0" DocumentBleedInsideOrLeftOffset="0" DocumentBleedOutsideOrRightOffset="0" PageBinding="LeftToRight" Intent="PrintIntent"/><GridPreference BaselineStart="{pt(g["top"])}" BaselineDivision="{b:g}" BaselineShown="true" BaselineSnapto="false" BaselineViewThreshold="50" BaselineGridRelativeOption="TopOfPageOfBaselineGridRelativeOption"/><ViewPreference HorizontalMeasurementUnits="Points" VerticalMeasurementUnits="Points"/>')
    mp=f'<MarginPreference ColumnCount="{g["cols"]}" ColumnGutter="{pt(g["gutter"])}" Top="{pt(g["top"])}" Bottom="{pt(g["bottom"])}" Left="{pt(g["left"])}" Right="{pt(g["right"])}" ColumnDirection="Horizontal"/>'
    page=lambda s,n,m:f'<Page Self="{s}" Name="{n}" GeometricBounds="0 0 {ph:g} {pw:g}" ItemTransform="1 0 0 1 {-pw/2:g} {-ph/2:g}" {m}>{mp}</Page>'
    guides=''.join(f'<Guide Self="gd{i}" Orientation="Horizontal" Location="{y/20-ph/2:g}" FitToPage="true" ItemLayer="lguides" PageIndex="0" ViewThreshold="5"/>' for i,y in enumerate(v for r in g['rowY'] for v in(r,r+g['fieldLines']*g['baseline'])))
    x0,y0,x1,y1=g['left']/20-pw/2,g['top']/20-ph/2,(W-g['right'])/20-pw/2,(H-g['bottom'])/20-ph/2
    pts=''.join(f'<PathPointType Anchor="{x:g} {y:g}" LeftDirection="{x:g} {y:g}" RightDirection="{x:g} {y:g}"/>' for x,y in[(x0,y0),(x0,y1),(x1,y1),(x1,y0)])
    frame=f'<TextFrame Self="tf1" Name="Resume" ParentStory="st1" PreviousTextFrame="n" NextTextFrame="n" ContentType="TextType" ItemLayer="ltext" AppliedObjectStyle="ObjectStyle/$ID/[None]" FillColor="Swatch/None" StrokeColor="Swatch/None" StrokeWeight="0" ItemTransform="1 0 0 1 0 0"><Properties><PathGeometry><GeometryPathType PathOpen="false"><PathPointArray>{pts}</PathPointArray></GeometryPathType></PathGeometry></Properties><TextFramePreference TextColumnCount="1" FirstBaselineOffset="LeadingOffset" VerticalJustification="TopAlign"/></TextFrame>'
    F['MasterSpreads/MasterSpread_m1.xml']=pk('MasterSpread',f'<MasterSpread Self="m1" Name="A-Grid" NamePrefix="A" BaseName="Grid" ShowMasterItems="true" PageCount="1" ItemTransform="1 0 0 1 0 0">{page("mp1","A","AppliedMaster=%sn%s"%(chr(34),chr(34)))}</MasterSpread>')
    F['Spreads/Spread_s1.xml']=pk('Spread',f'<Spread Self="s1" PageCount="1" BindingLocation="0" ShowMasterItems="true" ItemTransform="1 0 0 1 0 0">{page("p1","1","AppliedMaster=%sm1%s"%(chr(34),chr(34)))}{guides}{frame}</Spread>')
    sb=''
    for i,p in enumerate(d.paras):
        s=d.styles[p['style']]; ov=f' SpaceBefore="{p["before"]*b:g}"' if p['before']!=s['before'] else ''
        rs=''
        runs=[]
        for t,c in p['runs']:      # keep a tab with the text before it, never alone in a tag
            if t=='\t' and runs: runs[-1]=(runs[-1][0]+t,runs[-1][1])
            else: runs.append((t,c))
        for t,c in runs: rs+=f'<CharacterStyleRange AppliedCharacterStyle="CharacterStyle/{"Date" if c else "$ID/[No character style]"}"><Content>{E(t)}</Content></CharacterStyleRange>'
        if i<len(d.paras)-1: rs=rs[:-len('</CharacterStyleRange>')]+'<Br/></CharacterStyleRange>'
        sb+=f'<ParagraphStyleRange AppliedParagraphStyle="ParagraphStyle/{p["style"]}"{ov}>{rs}</ParagraphStyleRange>'
    F['Stories/Story_st1.xml']=pk('Story',f'<Story Self="st1" AppliedTOCStyle="n" TrackChanges="false" StoryTitle="Resume"><StoryPreference OpticalMarginAlignment="false" StoryDirection="LeftToRightDirection"/>{sb}</Story>')
    F['XML/BackingStory.xml']=pk('BackingStory','<XmlStory Self="xs1" AppliedTOCStyle="n" TrackChanges="false" StoryTitle="$ID/"/>')
    F['XML/Tags.xml']=pk('Tags','<XMLTag Self="XMLTag/Root" Name="Root"><Properties><TagColor type="enumeration">LightBlue</TagColor></Properties></XMLTag>')
    F['designmap.xml']=f'{X}<?aid style="50" type="document" readerVersion="6.0" featureSet="257" product="8.0(370)" ?>\n<Document {NP} {V} Self="d" StoryList="st1 xs1" Name="{g["name"]}.indd" ZeroPoint="0 0" ActiveLayer="ltext"><idPkg:Graphic src="Resources/Graphic.xml"/><idPkg:Fonts src="Resources/Fonts.xml"/><idPkg:Styles src="Resources/Styles.xml"/><idPkg:Preferences src="Resources/Preferences.xml"/><idPkg:Tags src="XML/Tags.xml"/><Layer Self="lguides" Name="Grid" Visible="true" Locked="false" IgnoreWrap="false" ShowGuides="true" LockGuides="true" UI="true" Expendable="true" Printable="false"/><Layer Self="ltext" Name="Text" Visible="true" Locked="false" IgnoreWrap="false" ShowGuides="true" LockGuides="false" UI="true" Expendable="true" Printable="true"/><idPkg:MasterSpread src="MasterSpreads/MasterSpread_m1.xml"/><idPkg:Spread src="Spreads/Spread_s1.xml"/><idPkg:BackingStory src="XML/BackingStory.xml"/><idPkg:Story src="Stories/Story_st1.xml"/></Document>'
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
        used={(s['font'],face(s)) for s in d.styles.values()}|{(f,'Regular') for f in d.fonts}
        for f in d.fonts:
            for x in FONTS[f].values(): shutil.copy(x['path'],o+'/Document fonts/')
            shutil.copy(os.path.dirname(FONTS[f]['Regular']['path'])+'/OFL.txt',f"{o}/Document fonts/OFL-{f.replace(' ','')}.txt")
    for d,o,nm in made:
        subprocess.run(['soffice','--headless','--convert-to','pdf:writer_pdf_Export:{"UseTaggedPDF":{"type":"boolean","value":"true"}}','--outdir',o,f'{o}/{nm}.docx'],check=True,capture_output=True)
    for d,o,nm in made:
        fams=', '.join(d.fonts); g=d.g; p=lambda k:f'{g[k]/20:g}'
        open(o+'/READ ME.txt','w').write(f"""{nm.replace('-',' ')}
{g['philosophy']}

WORD       Open {nm}.docx and type over the text. The fonts are embedded.
           If another app substitutes them, install the files in "Document fonts".
INDESIGN   Open {nm}.idml, then File > Save As to get an .indd.
           InDesign loads "Document fonts" by itself if it stays beside the file.
APPLYING   Send the .docx, or export a PDF from it. Never send a scan or a picture.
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
    if len(made)==12: pack(f'{dl}/All-12-resume-templates.zip',made)
    return made
if __name__=='__main__': main(sys.argv[1:])
