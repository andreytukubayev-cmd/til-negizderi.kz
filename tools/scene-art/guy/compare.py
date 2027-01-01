import cv2,numpy as np,glob
F=[cv2.imread(f) for f in sorted(glob.glob('f*.png'))]
g=[cv2.GaussianBlur(cv2.cvtColor(f,cv2.COLOR_BGR2GRAY),(0,0),1.5).astype(np.float32) for f in F]
# найти рот: область наибольшей изменчивости в речи
v=np.std(np.array(g[43:53]),0); print('motion bbox',[ (int(x.min()),int(x.max())) for x in np.where(v>18)])
H=[cv2.resize(x,(180,180),interpolation=cv2.INTER_AREA) for x in g]
D=np.array([[np.abs(a-b).mean() for b in H] for a in H]); 
print('step',[round(float(D[i,i+1]),1) for i in range(123)])
c=sorted((round(float(D[i,j]),2),i,j) for i in range(40,110) for j in range(i+10,110)); print(c[:30])
np.save('D.npy',D)
