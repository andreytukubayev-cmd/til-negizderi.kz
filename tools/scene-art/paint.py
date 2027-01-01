import cv2,numpy as np
def kuwahara(rgb,r=4,n=8,q=7):
    """Обобщённый фильтр Кувахары: превращает рендер в живописные мазки."""
    a=rgb.astype(np.float32)/255; k=2*r+1; y,x=np.mgrid[-r:r+1,-r:r+1]; ang=np.arctan2(y,x); rad=np.hypot(x,y); num=0;den=0
    for i in range(n):
        d=np.angle(np.exp(1j*(ang-2*np.pi*i/n))); w=np.exp(-(d/(np.pi/n*1.1))**2)*(rad<=r+.3)*np.exp(-(rad/r)**2*.8); w[r,r]=1/n+.3; w=(w/w.sum()).astype(np.float32)
        m=cv2.filter2D(a,-1,w); s=np.sqrt(np.maximum(cv2.filter2D(a*a,-1,w)-m*m,0)).sum(2,keepdims=True); g=1/(1e-3+(s*9)**q); num=num+m*g; den=den+g
    return np.clip(num/den*255,0,255).astype(np.uint8)
def paint(im,r):
    """im: RGBA"""
    a=im[...,3:].astype(np.float32)/255; flat=(im[...,:3]*a+np.array([96,88,80])*(1-a)).astype(np.uint8)
    o=kuwahara(flat,r).astype(np.float32); sh=cv2.GaussianBlur(o,(0,0),1.6); o=np.clip(o+(o-sh)*.55,0,255)
    return np.dstack([o.astype(np.uint8),im[...,3]])
