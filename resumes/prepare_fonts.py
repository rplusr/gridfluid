"""One-off: turn the official open-licensed files into installable, Word-embeddable TTFs.
Fontsource splits BDO Grotesk and Ronzino into latin + extra; this rejoins them and converts
cubic outlines to TrueType, because Word can only embed TrueType. No reserved font names apply.
usage: python3 prepare_fonts.py <folder with unpacked npm packages>"""
import sys,os,shutil
from fontTools.ttLib import TTFont,newTable
from fontTools.merge import Merger
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
N=sys.argv[1]; HERE=os.path.dirname(os.path.abspath(__file__)); TMP=os.path.join(N,'tmp'); os.makedirs(TMP,exist_ok=True)
def names(f,fam,sty,wt):
    n=f['name']; n.names=[x for x in n.names if x.nameID not in(1,2,3,4,6,16,17,21,22,25)]
    ribbi=sty in('Regular','Bold','Italic'); f1=fam if ribbi else f'{fam} {sty}'; s1=sty if ribbi else 'Regular'
    ps=(fam+'-'+sty).replace(' ','')
    for i,v in((1,f1),(2,s1),(3,ps),(4,f'{fam} {sty}'),(6,ps))+(() if ribbi else((16,fam),(17,sty))): n.setName(v,i,3,1,0x409); n.setName(v,i,1,0,0)
    o=f['OS/2']; o.usWeightClass=wt; o.fsType=0; o.fsSelection=(o.fsSelection&~0x61)|(0x20 if s1=='Bold' else 0x01 if s1=='Italic' else 0x40)
    f['head'].macStyle=1 if s1=='Bold' else 2 if s1=='Italic' else 0
    return ps
def to_ttf(f):
    if 'glyf' in f: return
    gs=f.getGlyphSet(); order=f.getGlyphOrder(); gl={}
    for g in order:
        p=TTGlyphPen(gs); gs[g].draw(Cu2QuPen(p,.5,reverse_direction=True)); gl[g]=p.glyph()
    f['loca']=newTable('loca'); t=f['glyf']=newTable('glyf'); t.glyphOrder=order; t.glyphs=gl
    m=f['maxp']; m.tableVersion=0x00010000
    for a,v in dict(maxZones=1,maxTwilightPoints=0,maxStorage=0,maxFunctionDefs=0,maxInstructionDefs=0,maxStackElements=0,maxSizeOfInstructions=0,maxComponentElements=0,maxPoints=0,maxContours=0,maxCompositePoints=0,maxCompositeContours=0,maxComponentDepth=0).items(): setattr(m,a,v)
    for k in('CFF ','VORG'):
        if k in f: del f[k]
    f['post'].formatType=2; f['post'].extraNames=[]; f['post'].mapping={}; f.sfntVersion='\x00\x01\x00\x00'
def split(pk,fam,wt,sty,sl='normal'):
    ps=[]
    for part in('latin','extra'):
        f=TTFont(f'{N}/fs-{pk}/package/files/{pk}-{part}-{wt}-{sl}.woff2'); f.flavor=None; to_ttf(f)
        for k in('DSIG','STAT','fvar','gvar','HVAR','avar','MVAR','fpgm','prep','cvt ','gasp'):
            if k in f: del f[k]
        for g in f['glyf'].glyphs.values(): getattr(g,'expand',lambda x:None)(f['glyf']); g.removeHinting() if hasattr(g,'removeHinting') else None
        q=f'{TMP}/{part}.ttf'; f.save(q); ps.append(q)
    f=Merger().merge(ps); d=f'{HERE}/fonts/{pk}'; os.makedirs(d,exist_ok=True); f.save(f'{d}/{names(f,fam,sty,wt)}.ttf')
    shutil.copy(f'{N}/fs-{pk}/package/LICENSE',d+'/OFL.txt')
def google(pk,src,fam,wt,sty):
    d=f'{HERE}/fonts/{pk}'; os.makedirs(d,exist_ok=True)   # copied unchanged
    shutil.copy(f'{N}/{pk}/package/{src}.ttf',f"{d}/{(fam+'-'+sty).replace(' ','')}.ttf"); shutil.copy(f'{N}/{pk}/package/LICENSE_FONT',d+'/OFL.txt')
for w,s in((400,'Regular'),(700,'Bold')): split('bdo-grotesk','BDO Grotesk',w,s); split('ronzino','Ronzino',w,s)
for pk,src,fam in(('newsreader','Newsreader','Newsreader'),('geist','Geist','Geist'),('host-grotesk','HostGrotesk','Host Grotesk')):
    for w,s in((400,'Regular'),(700,'Bold')): google(pk,f'{w}{s}/{src}_{w}{s}',fam,w,s)
google('newsreader','400Regular_Italic/Newsreader_400Regular_Italic','Newsreader',400,'Italic')
# display weights and the more characterful families, for names
for pk,src,fam,styles in(('geist','Geist','Geist',((900,'Black'),(300,'Light'))),('host-grotesk','HostGrotesk','Host Grotesk',((300,'Light'),)),
        ('manrope','Manrope','Manrope',((300,'Light'),(400,'Regular'),(700,'Bold'),(800,'ExtraBold'))),('work-sans','WorkSans','Work Sans',((200,'ExtraLight'),(400,'Regular'),(700,'Bold'))),('hepta-slab','HeptaSlab','Hepta Slab',((200,'ExtraLight'),(400,'Regular'),(700,'Bold'))),
        ('bricolage-grotesque','BricolageGrotesque','Bricolage Grotesque',((800,'ExtraBold'),(400,'Regular'),(700,'Bold')))):
    for w,s in styles: google(pk,f'{w}{s}/{src}_{w}{s}',fam,w,s)
# Geist Serif: from the official "geist" npm package (unpacked in gs/), unpacked from woff2 and named for Word
f=TTFont(f'{N}/gs/package/dist/fonts/geist-serif/GeistSerif-Regular.woff2'); f.flavor=None; to_ttf(f)
d=f'{HERE}/fonts/geist-serif'; os.makedirs(d,exist_ok=True); f.save(f"{d}/{names(f,'Geist Serif','Regular',400)}.ttf"); shutil.copy(f'{N}/gs/package/LICENSE.txt',d+'/OFL.txt')
