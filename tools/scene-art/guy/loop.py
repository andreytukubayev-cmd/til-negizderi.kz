# Круг речи из ролика на зелёном: два куска, где слышен голос, сшиты плавными переходами; плюс кадр молчания
import cv2,numpy as np,glob,os,sys
src,dst=sys.argv[1:3]
F=[cv2.imread(f) for f in sorted(glob.glob(src+'/f*.png'))]; D=np.load(src+'/D.npy')
def best(A,B): return min((D[i,j],i,j) for i in A for j in B)
d1,e1,s2=best(range(51,56),range(74,78)); d2,e2,s1=best(range(99,106),range(40,43)); REST=66
print('A',s1,e1,'B',s2,e2,'seams',round(float(d1),2),round(float(d2),2),'rest',round(float(D[REST,s2]),2))
dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); Y,X=np.mgrid[0:720,0:720].astype(np.float32)
def mid(a,b,n=2):
    g=lambda x:cv2.cvtColor(x,cv2.COLOR_BGR2GRAY); f=dis.calc(g(a),g(b),None); r=dis.calc(g(b),g(a),None); o=[]
    for k in range(1,n+1):
        t=k/(n+1); w=lambda im,fl,s:cv2.remap(im,X-s*fl[...,0],Y-s*fl[...,1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
        o.append((w(a,f,t)*(1-t)+w(b,r,1-t)*t).astype(np.uint8))
    return o
S=F[s2:e2+1]+mid(F[e2],F[s1],4)+F[s1:e1+1]+mid(F[e1],F[s2]); print('кадров',len(S),round(len(S)/24,2),'с')
def key(P):
    P=P.astype(np.float32); b,g,r=cv2.split(P); m=np.maximum(r,b); ex=g-m
    al=np.clip(1-(ex-22)/110,0,1); al=np.clip((cv2.GaussianBlur(al,(0,0),.7)-.25)/.7,0,1)
    P[...,1]=np.minimum(g,m+np.where(ex>12,0,12)); im=np.dstack([np.clip(P,0,255),al*255]).astype(np.uint8)
    return cv2.resize(im,(640,640),interpolation=cv2.INTER_AREA)
os.makedirs(dst,exist_ok=True); K=[key(x) for x in S]; R=key(F[REST]); tot=0
for n,im in [('rest',R)]+[(f'{i:02d}',k) for i,k in enumerate(K)]:
    p=f'{dst}/{n}.webp'; cv2.imwrite(p,im,[cv2.IMWRITE_WEBP_QUALITY,72]); tot+=os.path.getsize(p)
print('KB',tot//1024)
def on(im,c=(120,90,60)): a=im[...,3:]/255.; return im[...,:3]*a+np.array(c)*(1-a)
L=e2-s2; pick=list(range(L-1,L+6))+list(range(len(K)-4,len(K)))+[0,1]
t=[cv2.putText(on(K[i])[60:470,150:490].astype(np.uint8).copy(),str(i),(5,30),0,1,(0,255,255),2) for i in pick]; t.append(on(R)[60:470,150:490].astype(np.uint8))
cv2.imwrite('m.png',np.vstack([np.hstack(t[:7]),np.hstack(t[7:14])])); cv2.imwrite('b.png',np.hstack([on(R),on(K[6],(235,225,215))]))
