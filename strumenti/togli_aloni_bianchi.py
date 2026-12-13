# Ritaglia di nuovo le tavole su fondo bianco (M14, E4) togliendo il bianco per colore, non per alfa.
import sys, json, numpy as np
from pathlib import Path
from PIL import Image
from scipy import ndimage
SRC=Path('/mnt/project-files/illustrazioni/creature'); REPO=Path('/home/claude/atelier-delle-mappe')
cat=json.load(open('/mnt/project-files/codice/importa-tavole/creature_cat.json'))
elenco=json.loads((REPO/'img/creature/elenco.json').read_text())
per_cod={v['codice']:k for k,v in elenco.items()}
OUT=Path(sys.argv[1]); OUT.mkdir(exist_ok=True)

def pulisci(im):
    a=np.asarray(im.convert('RGBA')).astype(np.float32); rgb=a[...,:3]
    mn=rgb.min(-1); sat=rgb.max(-1)-mn
    cand=(mn>226)&(sat<24)
    lab,n=ndimage.label(cand)
    H,W=mn.shape; bordo=set(np.unique(np.r_[lab[0],lab[-1],lab[:,0],lab[:,-1]]))-{0}
    bg=np.isin(lab,list(bordo))
    # buchi chiusi (es. tra i serpenti): zone piatte quasi bianche
    # (soglia 228: i chiari dentro i draghi bianchi/argento stanno sotto 225)
    c2=(mn>200)&(sat<30); l2,n2=ndimage.label(c2); idx=np.arange(1,n2+1)
    area=ndimage.sum(c2,l2,idx); media=ndimage.mean(mn,l2,idx)
    tocca=set(np.unique(np.r_[l2[0],l2[-1],l2[:,0],l2[:,-1]]))
    for k,ar,me in zip(idx,area,media):
        if k not in tocca and ar>=12 and me>=228: bg|=l2==k
    bg=ndimage.binary_opening(bg,iterations=1)|(bg&(mn>248))
    # alfa morbido solo nella fascia attorno al fondo
    d=ndimage.distance_transform_edt(~bg)
    soft=np.clip((250-mn)/(250-170),0,1)
    al=np.where(bg,0,np.where(d<=3,np.maximum(soft,np.clip((d-1)/2.5,0,1)*soft**.5),1))
    al=np.where(d>3,1,al)
    al=ndimage.gaussian_filter(al,.6)*(~bg)
    # tolgo il bianco mescolato nei bordi (decontaminazione)
    aa=np.maximum(al,1e-3)[...,None]
    c=np.clip((rgb-(1-aa)*252)/aa,0,255); rgb=np.where(al[...,None]<.999,c,rgb)
    return np.dstack([rgb,al*255])

def figure(a,c,r):
    H,W=a.shape[:2]; cw,ch=W/c,H/r
    lab,n=ndimage.label(a[...,3]>40)
    ys,xs=np.mgrid[0:H,0:W]; cella=(np.minimum(r-1,(ys/ch).astype(int))*c+np.minimum(c-1,(xs/cw).astype(int)))
    dest=np.full((H,W),-1,np.int32)
    cnt=np.zeros((n+1,c*r),np.int64); np.add.at(cnt,(lab.ravel(),cella.ravel()),1); tot=cnt.sum(1)
    for k in range(1,n+1):
        if tot[k]<40: continue
        m=lab==k; best=cnt[k].argmax()
        dest[m]=best if cnt[k,best]>=.8*tot[k] else cella[m]
    pezzi=[]
    for i in range(c*r):
        m=dest==i
        if not m.any(): pezzi.append(None); continue
        grow=ndimage.binary_dilation(m,iterations=6)&(cella==i)
        b=a.copy(); b[...,3]*=grow
        yy,xx=np.where(b[...,3]>8); box=(xx.min(),yy.min(),xx.max()+1,yy.max()+1)
        p=Image.fromarray(b.clip(0,255).astype(np.uint8),'RGBA').crop(box)
        q=max(p.size); t=Image.new('RGBA',(q,q)); t.paste(p,((q-p.width)//2,(q-p.height)//2))
        pezzi.append(t.resize((512,512),Image.LANCZOS) if q>512 else t)
    return pezzi

for cod in ['M14','E4']:
    c,r=cat[cod]['griglia']; a=pulisci(Image.open(SRC/f'{cod}.png'))
    for i,p in enumerate(figure(a,c,r)):
        k=per_cod.get(f'{cod}#{i+1}')
        if p is None or not k: print('salto',cod,i+1,k); continue
        p.save(OUT/f'{k}.webp','WEBP',quality=86); print(k,p.size)
