import bpy,numpy as np,math,sys,os,glob
A='/tmp/mh/deb/x/usr/share/makehuman/data/'; G='/tmp/mh/mh/makehuman/data/'
def load_base():
    v=[];uv=[];f=[];fu=[];g='';keep=[]
    for l in open(G+'3dobjs/base.obj'):
        p=l.split()
        if not p: continue
        if p[0]=='v': v.append([float(x) for x in p[1:4]])
        elif p[0]=='vt': uv.append([float(x) for x in p[1:3]])
        elif p[0]=='g': g=p[1]
        elif p[0]=='f' and g=='body':
            q=[x.split('/') for x in p[1:]]; f.append([int(x[0])-1 for x in q]); fu.append([int(x[1])-1 for x in q])
    return np.array(v),np.array(uv),f,fu
V0,UV0,F0,FU0=load_base()
_c={}
def target(p):
    if p not in _c:
        i=[];d=[]
        for l in open(G+'targets/'+p+'.target'):
            if l[0]=='#' or not l.strip(): continue
            a=l.split(); i.append(int(a[0])); d.append([float(x) for x in a[1:4]])
        _c[p]=(np.array(i,int),np.array(d,float).reshape(-1,3))
    return _c[p]
def shape(spec,expr,arm=38):
    v=V0.copy()
    for p,w in list(spec.items())+list(expr.items()):
        i,d=target(p); v[i]+=d*w
    # руки вниз
    for s in(1,-1):
        sh=np.array([s*1.55,v[:,1].max()*0+ARM_Y(v),0.0])
        x=v[:,0]*s; w=np.clip((x-1.15)/1.5,0,1); w=w*w*(3-2*w); m=(x>1.15)&(v[:,1]>-1)
        a=-s*math.radians(arm)*w; dx=v[:,0]-sh[0]; dy=v[:,1]-sh[1]
        nx=sh[0]+dx*np.cos(a)-dy*np.sin(a); ny=sh[1]+dx*np.sin(a)+dy*np.cos(a)
        v[:,0]=np.where(m,nx,v[:,0]); v[:,1]=np.where(m,ny,v[:,1])
    return v
def ARM_Y(v): return SH
SH=5.0
def fit(mhclo,v):
    sc=np.ones(3); out=[]; on=False; dele=[];dl=False
    for l in open(mhclo,errors='ignore'):
        p=l.split()
        if not p or p[0][0]=='#': continue
        if p[0] in('x_scale','y_scale','z_scale'):
            k='xyz'.index(p[0][0]); sc[k]=abs(v[int(p[1]),k]-v[int(p[2]),k])/float(p[3])
        elif p[0]=='verts': on=True
        elif p[0]=='delete_verts': on=False;dl=True
        elif dl:
            j=0
            while j<len(p):
                if j+2<len(p) and p[j+1]=='-': dele+=range(int(p[j]),int(p[j+2])+1); j+=3
                else: dele.append(int(p[j])); j+=1
        elif on:
            if len(p)==1: out.append(v[int(p[0])])
            elif len(p)>=9:
                i=[int(x) for x in p[:3]]; w=np.array([float(x) for x in p[3:6]]); d=np.array([float(x) for x in p[6:9]])
                out.append((v[i]*w[:,None]).sum(0)+d*sc)
            elif p[0] in('material','weights','obj_file','max_pole','tag','name'): pass
            else: on=False
    return np.array(out),set(dele)
def mesh(name,co,faces,uv,fuv,mat,sub=1,hide=None):
    if hide:
        k=[n for n,f in enumerate(faces) if not all(i in hide for i in f)]; faces=[faces[n] for n in k]; fuv=[fuv[n] for n in k]
    m=bpy.data.meshes.new(name); m.from_pydata([(c[0],-c[2],c[1]) for c in co],[],[list(map(int,f)) for f in faces]); m.update()
    l=m.uv_layers.new(); l.data.foreach_set('uv',np.array([uv[i] for f in fuv for i in f],dtype=float).ravel())
    m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
    o=bpy.data.objects.new(name,m); bpy.context.collection.objects.link(o); m.materials.append(mat)
    if sub: s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=sub
    return o
def quad(a): return [[x for n,x in enumerate(f) if n<3 or x!=f[0]] for f in a]
def mat(name,tex=None,rough=.5,sss=0,alpha=False,color=None,tint=None,bump=0,spec=.5,nrm=None,hsv=None):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; b=t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=rough
    b.inputs['Specular IOR Level'].default_value=spec
    if color: b.inputs['Base Color'].default_value=(*color,1)
    if tex:
        n=t.nodes.new('ShaderNodeTexImage'); n.image=bpy.data.images.load(tex,check_existing=True); out=n.outputs['Color']
        if hsv: h=t.nodes.new('ShaderNodeHueSaturation'); h.inputs['Hue'].default_value,h.inputs['Saturation'].default_value,h.inputs['Value'].default_value=hsv; t.links.new(out,h.inputs['Color']); out=h.outputs['Color']
        if tint: x=t.nodes.new('ShaderNodeMixRGB'); x.blend_type=tint[0]; x.inputs[0].default_value=tint[1]; x.inputs[2].default_value=(*tint[2],1); t.links.new(out,x.inputs[1]); out=x.outputs[0]
        t.links.new(out,b.inputs['Base Color'])
        if alpha: t.links.new(n.outputs['Alpha'],b.inputs['Alpha'])
    if sss: b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Radius'].default_value=(.12,.045,.025); b.inputs['Subsurface Scale'].default_value=1
    if nrm:
        n=t.nodes.new('ShaderNodeTexImage'); n.image=bpy.data.images.load(nrm,check_existing=True); n.image.colorspace_settings.name='Non-Color'; k=t.nodes.new('ShaderNodeNormalMap'); t.links.new(n.outputs[0],k.inputs['Color']); t.links.new(k.outputs[0],b.inputs['Normal'])
    elif bump:
        n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=60; k=t.nodes.new('ShaderNodeBump'); k.inputs['Strength'].default_value=bump; k.inputs['Distance'].default_value=.02; c=t.nodes.new('ShaderNodeTexCoord'); t.links.new(c.outputs['Object'],n.inputs['Vector']); t.links.new(n.outputs[0],k.inputs['Height']); t.links.new(k.outputs[0],b.inputs['Normal'])
    return m
def proxy(kind,name,v,m,sub=1):
    d=f'{A}{kind}/{name}/'; co,dele=fit(d+name+'.mhclo',v); z=np.load(d+name+'.npz'); 
    o=mesh(name,co,quad(z['fvert']),z['texco'],quad2(z['fvert'],z['fuvs']),m,sub); return o,dele
def quad2(a,u): return [[uu for n,(x,uu) in enumerate(zip(f,g)) if n<3 or x!=f[0]] for f,g in zip(a,u)]
def first(p): return sorted(glob.glob(p))[0]
def build(c,expr):
    v=shape(c['shape'],expr,28 if c['shape'].get('macrodetails/asian-female-young') else 38); T=A+'skins/textures/'
    hide=set()
    for n,k in c['clothes']:
        d=f'{A}clothes/{n}/'; nm=glob.glob(d+'*normal*'); o,dl=proxy('clothes',n,v,mat(n,first(d+'*diffuse*.png'),.8,nrm=nm[0] if nm else None,**k),1); hide|=dl
        s=o.modifiers.new('p','DISPLACE'); s.strength=.02; s.mid_level=0
    mesh('skin',v,F0,UV0,FU0,mat('skin',T+c['skin'],.48,.35,bump=.12,spec=.45,tint=c.get('skintint')),2,hide)
    e=A+'eyes/high-poly/'; co,_=fit(e+'high-poly.mhclo',v); z=np.load(e+'high-poly.npz'); mesh('eye',co,quad(z['fvert']),z['texco'],quad2(z['fvert'],z['fuvs']),mat('eye',A+'eyes/materials/brown_eye.png',.06,alpha=True,spec=.7),1)
    proxy('teeth','teeth_base',v,mat('teeth',first(A+'teeth/materials/*.png') if glob.glob(A+'teeth/materials/*.png') else first(A+'teeth/teeth_base/*.png'),.25),1)
    proxy('tongue','tongue01',v,mat('tongue',first(A+'tongue/tongue01/*diffuse*.png'),.3),1)
    proxy('eyebrows',c['brow'],v,mat('brow',first(f"{A}eyebrows/{c['brow']}/*.png"),.7,alpha=True,tint=c.get('hairtint')),0)
    proxy('eyelashes',c.get('lash','eyelashes01'),v,mat('lash',first(f"{A}eyelashes/{c.get('lash','eyelashes01')}/*.png"),.7,alpha=True),0)
    o,_=proxy('hair',c['hair'],v,mat('hair',first(f"{A}hair/{c['hair']}/*diffuse*.png"),.42,alpha=True,tint=c.get('hairtint'),spec=.4),1)
    return v
def area(loc,rot_to,size,power,col):
    l=bpy.data.lights.new('l','AREA'); l.energy=power; l.size=size; l.color=col; o=bpy.data.objects.new('l',l); o.location=loc; bpy.context.collection.objects.link(o)
    import mathutils; o.rotation_euler=(mathutils.Vector(rot_to)-o.location).to_track_quat('-Z','Y').to_euler()
def setup(w,h,samples):
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=samples; s.cycles.use_denoising=True; s.cycles.transparent_max_bounces=24
    s.render.film_transparent=True; s.render.resolution_x=w; s.render.resolution_y=h; s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'; s.render.image_settings.color_mode='RGBA'
    w_=bpy.data.worlds.new('w'); s.world=w_; w_.use_nodes=True; w_.node_tree.nodes['Background'].inputs[0].default_value=(.55,.6,.68,1); w_.node_tree.nodes['Background'].inputs[1].default_value=.45
def camera(head,yaw,dist,lens,dz=0,look=(0,0,0)):
    import mathutils
    c=bpy.data.cameras.new('c'); c.lens=lens; o=bpy.data.objects.new('c',c); a=math.radians(yaw); t=mathutils.Vector(head)+mathutils.Vector(look)
    o.location=(t.x+dist*math.sin(a),t.y-dist*math.cos(a),t.z+dz); o.rotation_euler=(t-o.location).to_track_quat('-Z','Y').to_euler(); bpy.context.collection.objects.link(o); bpy.context.scene.camera=o
def macro(g,asian=.6,old=0.0,musc='average',wt='average'):
    d={}
    for age,w in(('young',1-old),('old',old)):
        if w: d[f'macrodetails/universal-{g}-{age}-{musc}muscle-{wt}weight']=w; d[f'macrodetails/asian-{g}-{age}']=asian*w; d[f'macrodetails/caucasian-{g}-{age}']=(1-asian)*w
    return d
X='expression/units/asian/'
SM={X+'mouth-corner-puller':.45,X+'eyebrows-left-up':.18,X+'eyebrows-right-up':.18,X+'eye-left-opened-up':.35,X+'eye-right-opened-up':.35}
EXPR={'closed':SM,'half':{**SM,X+'mouth-open':.11},'open':{**SM,X+'mouth-open':.24,X+'mouth-corner-puller':.35},'blink':{**SM,X+'eye-left-opened-up':0,X+'eye-right-opened-up':0,X+'eye-left-closure':.95,X+'eye-right-closure':.95}}
DK=('MULTIPLY',.7,(.2,.16,.14)); BR=('MULTIPLY',.5,(.42,.3,.24))
CAST={
 'stud_m':dict(shape={**macro('male',.6),'head/head-oval':.4},skin='young_lightskinned_male_diffuse3.png',hair='short01',hairtint=BR,brow='eyebrow009',clothes=[('male_casualsuit05',{})]),
 'stud_f':dict(shape={**macro('female',.6)},skin='young_lightskinned_female_diffuse3.png',hair='long01',hairtint=BR,brow='eyebrow011',clothes=[('male_casualsuit01',dict(hsv=(.93,1.1,1.5)))]),
 'prof_m':dict(shape={**macro('male',.45,.4)},skin='middleage_lightskinned_male_diffuse.png',hair='short04',hairtint=DK,brow='eyebrow009',clothes=[('male_elegantsuit01',{})]),
 'prof_f':dict(shape={**macro('female',.55,.28)},skin='middleage_lightskinned_female_diffuse.png',hair='braid01',hairtint=BR,brow='eyebrow011',clothes=[('female_elegantsuit01',dict(tint=('MIX',.93,(.16,.045,.07))))]),
 'spec_m':dict(shape={**macro('male',.7,.3)},skin='middleage_lightskinned_male_diffuse2.png',hair='short02',hairtint=DK,brow='eyebrow009',clothes=[('male_casualsuit01',{})]),
 'spec_f':dict(shape={**macro('female',.65,.12)},skin='young_lightskinned_female_diffuse2.png',hair='ponytail01',hairtint=DK,brow='eyebrow011',clothes=[('male_elegantsuit01',dict(tint=('ADD',.5,(.01,.03,.08))))]),
}
if __name__=='__main__':
    a=sys.argv[1:]; n,ex,yaw,w,h,s=a[0],a[1],float(a[2]),int(a[3]),int(a[4]),int(a[5])
    setup(w,h,s); v=build(CAST[n],{**EXPR[ex],**({X+'eyebrows-left-inner-up':.8,X+'eyebrows-right-inner-up':.8} if n[-1]=='f' else {})}); i=v[:13000]; top=i[:,1].max(); print('top',top,'bounds',i.min(0),i.max(0)); H=(0,0,top-1.25)
    area((6,-9,top+5),H,5,900,(1,.9,.78)); area((-9,-4,top+1),H,6,250,(.7,.82,1)); area((-4,8,top+4),H,4,700,(1,.95,.9)); 
    camera(H,yaw,16,85 if len(a)<7 else float(a[6]),.3,(0,0,-1.2)); bpy.context.scene.render.filepath=f'/tmp/mh/out/{n}_{ex}.png'; bpy.ops.render.render(write_still=True)
