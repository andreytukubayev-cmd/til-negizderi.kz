import cv2,numpy as np,glob,sys
P=cv2.imread('p.jpg'); H,W=P.shape[:2]; gray=lambda a:cv2.cvtColor(a,cv2.COLOR_BGR2GRAY).astype(np.float32)/255
s0=216/299; w0=np.array([[s0,0,l0] for l0 in [0]],dtype=np.float32); M0=np.array([[s0,0,34.38],[0,s0,-34.5]],dtype=np.float32)
m=np.zeros((H,W),np.uint8); cv2.ellipse(m,(446,345),(165,125),0,0,360,255,-1); cv2.rectangle(m,(340,325),(560,362),0,-1)  # без глаз: они моргают
G=gray(P); out=[]; w=np.eye(2,3,dtype=np.float32); cs=[]
for f in sorted(glob.glob('f*.png')):
    a=cv2.warpAffine(cv2.imread(f),M0,(W,H),flags=cv2.INTER_CUBIC|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE)
    cc,w=cv2.findTransformECC(G,gray(a),w.copy(),cv2.MOTION_AFFINE,(3,100,1e-5),m,5); cs.append(cc)
    out.append(cv2.warpAffine(a,w,(W,H),flags=cv2.INTER_CUBIC|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE))
print('cc',round(min(cs),3),round(max(cs),3)); np.save('out.npy',np.array(out))
op=[float((gray(a)[440:520,390:500]<.3).mean())*100 for a in out]; print([round(x) for x in op])
idx=[0,23,48,55,62,66,79,57,58,82,28,40,91]
c=lambda a:a[280:590,270:630]; o=[c(P)]+[c(out[i]) for i in idx]
for k,t in enumerate(['P']+idx): o[k]=cv2.putText(o[k].copy(),str(t),(5,30),0,1,(0,0,255),2)
cv2.imwrite('m.png',np.vstack([np.hstack(o[:7]),np.hstack(o[7:14])]))
