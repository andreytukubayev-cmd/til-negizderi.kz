import cv2,numpy as np,os
P=cv2.imread('p.jpg').astype(np.float32); H,W=P.shape[:2]; out=np.load('out.npy',mmap_mode='r')
# ключ по зелёному
b,g,r=cv2.split(P); ex=g-np.maximum(r,b); al=np.clip(1-(ex-25)/(150-25),0,1); al[:,:]=np.where(ex<25,1,al)
al=cv2.GaussianBlur(al,(0,0),.7); al=np.clip((al-.25)/.7,0,1)
body=P.copy(); body[...,1]=np.minimum(g,np.maximum(r,b)*1.0+np.where(ex>12,0,12))
def ell(cx,cy,ax,ay,s):
    m=np.zeros((H,W),np.float32); cv2.ellipse(m,(cx,cy),(ax,ay),0,0,360,1,-1); return cv2.GaussianBlur(m,(0,0),s)[...,None]
mouth=ell(447,474,78,46,9); eyes=np.maximum(ell(389,343,44,24,6),ell(505,343,44,24,6))
def put(base,src,m):
    a=out[src].astype(np.float32); ring=((m[...,0]>.03)&(m[...,0]<.6))
    d=(base[ring].mean(0)-a[ring].mean(0))       # поправка цвета по кайме
    return base*(1-m)+np.clip(a+d,0,255)*m
T={'closed':None,'blink':('e',23),'half1':('m',48),'half2':('m',40),'half3':('m',66),'open1':('m',62),'open2':('m',28),'open3':('m',57)}
os.makedirs('guy',exist_ok=True); prev=[]
for n,t in T.items():
    c=body if t is None else put(body,t[1],eyes if t[0]=='e' else mouth)
    im=np.dstack([np.clip(c,0,255),al*255]).astype(np.uint8)
    im=im[70:800,38:858]; im=cv2.resize(im,(809,720),interpolation=cv2.INTER_AREA)
    cv2.imwrite(f'guy/{n}.webp',im,[cv2.IMWRITE_WEBP_QUALITY,84]); 
    k=al[...,None]; v=c*k+np.array([120,90,60.])*(1-k); prev.append(v[130:640,200:700])
cv2.imwrite('m.png',np.vstack([np.hstack(prev[:4]),np.hstack(prev[4:])]))
k=al[...,None]; cv2.imwrite('b.png',body*k+np.array([150,110,70.])*(1-k))
