"""Fill the site from the finished templates: python3 site/build.py (after build.py).
Each page becomes two pictures, the sheet and its big name, so the name can float on rollover."""
import glob,os,shutil,io
import numpy as np, pymupdf
from PIL import Image
from fontTools.ttLib import TTFont
H=os.path.dirname(os.path.abspath(__file__)); R=os.path.dirname(H)
for d in('pages','files'):
    for f in glob.glob(f'{H}/{d}/*'): os.remove(f)
for f in sorted(glob.glob(f'{R}/templates/*/*.pdf')):
    n=os.path.basename(f)[3:-4].lower(); p=pymupdf.open(f)[0]; pm=p.get_pixmap(dpi=200,colorspace='gray')
    g=np.frombuffer(pm.samples,np.uint8).reshape(pm.h,pm.stride)[:,:pm.w].copy(); a=np.zeros_like(g); k=200/72
    for b in p.get_text('dict')['blocks']:
        for l in b.get('lines',[]):
            for s in l['spans']:
                if s['size']<14: continue
                x,y=s['bbox'][0]-3,s['origin'][1]; x0,x1,y0,y1=[max(0,round(v*k)) for v in(x,s['bbox'][2]+6,y-s['size']*.85,y+s['size']*.27)]
                a[y0:y1,x0:x1]=np.maximum(a[y0:y1,x0:x1],255-g[y0:y1,x0:x1]); g[y0:y1,x0:x1]=255
    Image.fromarray(g).convert('RGB').save(f'{H}/pages/{n}.webp',lossless=True)
    im=Image.new('RGBA',(pm.w,pm.h)); im.putalpha(Image.fromarray(a)); im.save(f'{H}/pages/{n}-name.webp',lossless=True)
for f in glob.glob(f'{R}/downloads/*.zip'):
    b=os.path.basename(f); shutil.copy(f,f'{H}/files/'+('all-resumes.zip' if b.startswith('All') else b[3:].lower()))
for w in('Regular','Bold'):
    t=TTFont(f'{R}/fonts/bdo-grotesk/BDOGrotesk-{w}.ttf'); t.flavor='woff2'; t.save(f'{H}/BDOGrotesk-{w}.woff2')
shutil.copy(f'{R}/fonts/bdo-grotesk/OFL.txt',f'{H}/BDOGrotesk-OFL.txt')
