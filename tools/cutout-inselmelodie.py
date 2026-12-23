# Magenta -> Alpha (Farb-Entmischung), Zuschnitt, 512er WebP nach /tmp/out, Kontrollbogen /tmp/w/sheet.png
#   python3 tools/cutout-inselmelodie.py bild.png ...   (braucht numpy, Pillow, scipy)
import sys,glob,os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
def cut(p):
    a=np.asarray(Image.open(p).convert('RGB')).astype(np.float32)
    bg=np.median(np.concatenate([a[:12].reshape(-1,3),a[:, :12].reshape(-1,3)]),0)
    d=np.abs(a-bg).max(2)
    # Hintergrund: fast exakte Hintergrundfarbe (auch eingeschlossene Flaechen ab 12 px)
    near=d<26; lab,n=nd.label(near); sz=np.bincount(lab.ravel()); ok=sz>=12; ok[0]=False
    core=ok[lab]
    # winzige eingeschlossene Luecken: klar magentafarben, egal wie klein
    core|=((np.minimum(a[...,0],a[...,2])-a[...,1])/(min(bg[0],bg[2])-bg[1])>.55)&(d<110)
    # Randzone: bis 5 px (weiche Schimmer weiter) neben dem Hintergrund
    dist,idx=nd.distance_transform_edt(~core,return_indices=True)
    # Magentaanteil: wie weit liegt G unter min(R,B), relativ zum Hintergrund
    mg=np.clip((np.minimum(a[...,0],a[...,2])-a[...,1])/(min(bg[0],bg[2])-bg[1]),0,1)
    # zusammenhaengend vom Hintergrund aus stark magentafarbige Pixel (Schimmer)
    glow=nd.binary_propagation(core,mask=core|((mg>.45)&(d<130)&(dist<14)))
    dist2=nd.distance_transform_edt(~glow)
    zone=(dist2<=3)|glow
    alpha=np.where(zone,1-mg,1.); alpha[core]=0
    alpha=np.where(alpha<.06,0,alpha)
    al=alpha[...,None]
    f=np.where(al>0,(a-(1-al)*bg)/np.maximum(al,.06),0)
    f=np.clip(f,0,255)
    out=np.dstack([f,alpha*255]).astype(np.uint8)
    # winzige Reste entfernen
    l2,n2=nd.label(alpha>.1); s2=np.bincount(l2.ravel()); bad=(s2<25); bad[0]=False; out[bad[l2],3]=0
    return Image.fromarray(out,'RGBA')
def fit(im):
    x=np.asarray(im)[...,3]>20; ys=np.where(x.any(1))[0]; xs=np.where(x.any(0))[0]
    im=im.crop((xs[0],ys[0],xs[-1]+1,ys[-1]+1)); s=max(im.size); m=round(s/.88)
    c=Image.new('RGBA',(m,m)); c.paste(im,((m-im.width)//2,(m-im.height)//2))
    # premultipliziert verkleinern gegen Farbsaeume
    p=np.asarray(c).astype(np.float32); p[...,:3]*=p[...,3:]/255
    ch=[Image.fromarray(p[...,k]).resize((512,512),Image.LANCZOS) for k in range(4)]
    q=np.dstack([np.asarray(k) for k in ch]); A=np.clip(q[...,3:],0,255); q[...,:3]=np.where(A>0,q[...,:3]*255/np.maximum(A,1),0)
    return Image.fromarray(np.dstack([np.clip(q[...,:3],0,255),A]).astype(np.uint8),'RGBA')
os.makedirs('/tmp/out',exist_ok=True); os.makedirs('/tmp/w',exist_ok=True)
fs=sys.argv[1:] or sorted(glob.glob('/tmp/raw/*.png')); L=[]
for p in fs:
    n=os.path.basename(p)[:-4]; im=fit(cut(p)); im.save(f'/tmp/out/{n}.webp',quality=86,method=6); L.append((n,im)); print(n,os.path.getsize(f'/tmp/out/{n}.webp'))
W=4; t=380
S=Image.new('RGB',(W*t,((len(L)+W-1)//W)*t),'#1f6f86')
for i,(n,im) in enumerate(L):
    j=im.resize((t-10,t-10)); S.paste(j,(i%W*t+5,i//W*t+5),j)
S.save('/tmp/w/sheet.png')
