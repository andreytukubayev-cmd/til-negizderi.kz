import cv2,numpy as np,sys,glob,os
sys.path.insert(0,'/tmp/mh'); from paint import paint
O='/home/user/repo/scene/'
for f in sorted(glob.glob('/tmp/mh/out/*.png')):
    n=os.path.basename(f)[:-4]; im=cv2.imread(f,-1); bg=n.startswith('bg_')
    if bg and im.shape[1]!=1600 or not bg and im.shape[1]!=800: print('skip',n); continue
    if bg:
        im=paint(np.dstack([im[...,:3],np.full(im.shape[:2],255,np.uint8)]),3)[...,:3]; im=cv2.resize(im,(1280,720),interpolation=cv2.INTER_AREA)
    else: im=cv2.resize(paint(im,3),(640,720),interpolation=cv2.INTER_AREA)
    cv2.imwrite(O+n+'.webp',im,[cv2.IMWRITE_WEBP_QUALITY,84])
