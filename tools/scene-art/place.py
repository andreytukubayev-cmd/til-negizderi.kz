from human import *
import random,mathutils
def M(n,c,r=.6,metal=0,em=0,bump=0):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=r; b.inputs['Metallic'].default_value=metal
    if em: b.inputs['Emission Color'].default_value=(*c,1); b.inputs['Emission Strength'].default_value=em
    return m
def wood(n,c,sc=3):
    m=M(n,c,.45); t=m.node_tree; x=t.nodes.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value=sc; mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1,14,14); co=t.nodes.new('ShaderNodeTexCoord'); r=t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color=(*[k*.55 for k in c],1); r.color_ramp.elements[1].color=(*[min(1,k*1.3) for k in c],1)
    for a,b in((co.outputs['Object'],mp.inputs[0]),(mp.outputs[0],x.inputs['Vector']),(x.outputs[0],r.inputs[0]),(r.outputs[0],t.nodes['Principled BSDF'].inputs['Base Color'])): t.links.new(a,b)
    return m
def tiles(n,a,b,s):
    m=M(n,a,.25); t=m.node_tree; x=t.nodes.new('ShaderNodeTexChecker'); x.inputs['Scale'].default_value=s; x.inputs[1].default_value=(*a,1); x.inputs[2].default_value=(*b,1); c=t.nodes.new('ShaderNodeTexCoord'); t.links.new(c.outputs['Object'],x.inputs['Vector']); t.links.new(x.outputs[0],t.nodes['Principled BSDF'].inputs['Base Color']); return m
def box(x,y,z,w,d,h,m,bev=.02,rz=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z+h/2),rotation=(0,0,rz)); o=bpy.context.object; o.scale=(w,d,h); bpy.ops.object.transform_apply(location=False,rotation=False); o.data.materials.append(m)
    if bev: k=o.modifiers.new('b','BEVEL'); k.width=min(bev,w/3,d/3,h/3); k.segments=2
    return o
def cyl(x,y,z,r,h,m,r2=None,seg=32):
    bpy.ops.mesh.primitive_cone_add(vertices=seg,radius1=r,radius2=r if r2 is None else r2,depth=h,location=(x,y,z+h/2)); o=bpy.context.object; o.data.materials.append(m); bpy.ops.object.shade_smooth_by_angle(); return o
def ball(x,y,z,r,m,s=(1,1,1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,location=(x,y,z)); o=bpy.context.object; o.scale=s; o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
def text(x,y,z,s,t,m,rx=90):
    bpy.ops.object.text_add(location=(x,y,z),rotation=(math.radians(rx),0,0)); o=bpy.context.object; o.data.body=t; o.data.size=s; o.data.extrude=.004; o.data.align_x='CENTER'; o.data.materials.append(m)
    f='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
    if os.path.exists(f): o.data.font=bpy.data.fonts.load(f,check_existing=True)
def table(x,y,m,leg,w=1.4,d=.8,rz=0): box(x,y,.72,w,d,.04,m,rz=rz); [cyl(x+a*w*.42,y+b*d*.38,0,.02,.72,leg) for a in(1,-1) for b in(1,-1)]
def chair(x,y,m,leg,f=1):
    box(x,y,.44,.42,.42,.04,m); box(x,y+f*.2,.62,.42,.03,.3,m); [cyl(x+a*.18,y+b*.18,0,.014,.44,leg,seg=10) for a in(1,-1) for b in(1,-1)]; [cyl(x+a*.18,y+f*.2,.44,.012,.3,leg,seg=10) for a in(1,-1)]
def plant(x,y,h=1.2):
    random.seed(int(x*10)); cyl(x,y,0,.2,.35,M('pot',(.5,.25,.15)),.24); g=M('leaf',(.07,.22,.07),.5)
    for i in range(26): a=random.random()*6.3;r=random.random()*.3;o=ball(x+r*math.cos(a),y+r*math.sin(a),.5+random.random()*h*.7,.16,g,(.35,1,.12)); o.rotation_euler=(random.random()*2-1,random.random()*2-1,a)
def windows(x0,y,n,w,h,z,gap,frame,strength=5,city=True):
    sky=M('sky',(.42,.66,.95),em=1.15); rr=random.Random(7); bl=[M(f'bd{k}',c,em=.75) for k,c in enumerate([(.45,.55,.66),(.55,.6,.66),(.38,.48,.6),(.6,.58,.55)])]; gr=M('gr',(.28,.42,.25),em=.6)
    for i in range(n):
        x=x0+i*(w+gap); box(x,y,z,w,.02,h,sky,0); box(x,y-.012,z,w,.01,h*.16,gr,0)
        if city:
            for k in range(5): box(x-w/2+.2+k*(w-.4)/4,y-.016,z+h*.12,w*.19,.008,h*rr.uniform(.12,.45),bl[rr.randrange(4)],0)
        for a in(-.5,0,.5): box(x+a*w,y-.03,z,.06,.06,h,frame)
        for b in(0,.62,1): box(x,y-.03,z+b*h-.03,w+.06,.06,.06,frame)
def shell(floor,wall,W=12,D=6,H=3.2,ceil=(.85,.85,.83)):
    box(0,D/2-2,-.1,W,D+6,.1,floor,0); box(0,D,0,W,.1,H,wall,0); box(-W/2,D/2-2,0,.1,D+6,H,wall,0); box(W/2,D/2-2,0,.1,D+6,H,wall,0); box(0,D/2-2,H,W,D+6,.1,M('ceil',ceil,.9),0)
def lampshade(x,y,z,c):
    cyl(x,y,z,.24,.2,M('sh',c,.4,.3),.07); ball(x,y,z+.02,.09,M('bulb',(1,.72,.4),em=14)); cyl(x,y,z+.2,.008,1.5,M('wire',(.02,.02,.02)),seg=8); area((x,y,z-.05),(x,y,0),.3,45,(1,.78,.5))
def panel(x,y,z,w=1.2): box(x,y,z-.03,w,.3,.03,M('pan',(1,.97,.9),em=6),0); area((x,y,z-.06),(x,y,0),w,70,(1,.96,.9))
steel=lambda:M('steel',(.6,.62,.64),.28,1); dark=lambda:M('dark',(.03,.03,.035),.4,.6)
def canteen():
    w=wood('w',(.42,.23,.1)); t=wood('t',(.6,.37,.18)); st=steel(); dk=dark(); white=M('wh',(.85,.84,.8),.3)
    shell(tiles('f',(.5,.42,.34),(.62,.55,.46),3.3),M('wall',(.72,.6,.42),.9))
    for i in range(20): box(-5+i*.52,5.93,0,.5,.03,1.1,w,.01)
    # раздача
    box(.6,4.6,0,6,.75,.9,w); box(.6,4.55,.9,6.2,.9,.05,st); box(.6,4.05,.82,6,.28,.03,st)
    glass=M('gl',(.9,.97,1),.02); glass.node_tree.nodes['Principled BSDF'].inputs['Transmission Weight'].default_value=1; box(.6,4.25,1.3,6,.015,.35,glass,0); box(.6,4.5,1.66,6,.55,.03,st)
    for a in(-2.4,.6,3.5): cyl(a,4.28,.95,.015,.72,st)
    food=[(.75,.32,.08),(.55,.08,.04),(.85,.66,.25),(.2,.4,.1),(.8,.5,.2),(.5,.25,.12),(.9,.8,.55)]
    random.seed(3)
    for i in range(7):
        x=-1.9+i*.82; box(x,4.55,.95,.66,.5,.1,st); c=M(f'fd{i}',food[i],.6)
        for k in range(30): ball(x+random.uniform(-.27,.27),4.55+random.uniform(-.19,.19),1.04+random.uniform(0,.05),random.uniform(.035,.06),c)
    for x,r in((-2.9,.2),(-3.4,.2)): cyl(x,4.65,0,.33,.9,w) if x<-3 else None; cyl(x+.5,4.6,.95,r,.34,st); cyl(x+.5,4.6,1.29,r+.01,.03,st); ball(x+.5,4.6,1.35,.03,dk)
    # меню на стене
    wc=M('chalk',(.95,.93,.85),em=.6)
    for x,tt in((-.9,'АСХАНА'),(1.5,'МӘЗІР')):
        box(x,5.9,1.95,2,.05,.95,M('board',(.04,.07,.06),.8)); box(x,5.91,1.9,2.12,.04,1.05,w); text(x,5.86,2.62,.2,tt,wc)
        for k in range(4): box(x-.35,5.865,2.44-k*.13,.95,.01,.025,wc,0); box(x+.7,5.865,2.44-k*.13,.2,.01,.025,wc,0)
    box(4.1,5.75,1.5,1.5,.35,.04,w); box(4.1,5.75,2,1.5,.35,.04,w)
    for k in range(9): cyl(3.5+k*.15,5.72,1.54,.05,.14,M(f'j{k}',random.choice(food),.3)); cyl(3.5+k*.15,5.72,2.04,.055,.05,white,.07)
    for x,y in((-3.6,2.6),(-1.2,2.3),(1.6,2.5),(4,2.1)):
        table(x,y,t,dk); [chair(x+a,y+f*.62,w,dk,f) for a in(-.33,.33) for f in(1,-1)]
        cyl(x-.3,y,.76,.13,.015,white,.15); cyl(x-.3,y,.77,.09,.05,white,.11); cyl(x+.2,y+.1,.76,.035,.1,M('cup',(.8,.35,.2),.3),.04); cyl(x+.45,y-.1,.76,.03,.16,M('bt',(.5,.2,.08),.2))
    windows(-4.95,5.94,1,1.5,1.5,1.15,.3,white,4); plant(-5.3,4.6); plant(5.4,3.3)
    for x in(-3.4,-1.1,1.2,3.5): lampshade(x,3.4,2.72,(.55,.2,.08))
    area((-5.5,2,2.6),(0,3,.8),2,260,(.8,.9,1))
def classroom():
    w=wood('w',(.5,.3,.14)); dk=dark(); wh=M('wh',(.85,.85,.83),.5); shell(wood('f',(.42,.25,.13),1.2),M('wall',(.66,.72,.62),.9))
    box(.4,5.92,1,4.6,.05,1.4,M('gb',(.03,.16,.1),.85)); box(.4,5.94,.94,4.76,.04,1.52,w); box(.4,5.85,.96,4.6,.1,.04,w); ch=M('chalk',(.9,.95,.9),em=.5)
    text(.4,5.88,1.95,.3,'Қазақ тілі',ch); text(-.5,5.88,1.5,.2,'Сәлеметсіз бе!',ch); text(1.6,5.88,1.3,.16,'Бұл не?',ch)
    box(3.6,4.7,0,1.5,.7,.75,w); [box(3.3+k*.02,4.7,.75+k*.035,.3,.22,.035,M(f'b{k}',c)) for k,c in enumerate([(.5,.1,.08),(.1,.25,.45),(.7,.5,.15),(.15,.35,.2)])]
    for r in(1.7,3.1):
        for x in(-3.9,-1.9,.1,2.1,4.1): table(x,r,w,dk,1.3,.55); [chair(x+a,r-.5,w,dk,-1) for a in(-.3,.3)]; box(x-.2,r,.765,.24,.3,.015,wh); box(x+.3,r,.765,.2,.28,.03,M(f'bk{x}{r}',random.choice([(.5,.1,.08),(.1,.25,.45),(.15,.35,.2)])))
    windows(-4.6,5.94,1,1.9,1.7,1.05,.3,wh,5); box(4.5,5.8,0,1.3,.4,2.2,w)
    random.seed(1)
    for z in(.9,1.4,1.85):
        for k in range(13): box(3.98+k*.085,5.56,z-.1,.06,.2,random.uniform(.25,.36),M(f'bb{z}{k}',random.choice([(.5,.1,.08),(.1,.25,.45),(.7,.5,.15),(.15,.35,.2),(.6,.6,.55)])),.005)
    plant(-5.4,5); [panel(x,y,3.19) for x in(-3,0,3) for y in(2,4)]; area((-5.8,2,2.4),(0,3,.8),2.4,420,(1,.93,.8))
def campus():
    w=wood('w',(.45,.28,.14)); wh=M('wh',(.86,.87,.87),.5); blue=M('bl',(.08,.27,.42),.5); shell(tiles('f',(.55,.56,.56),(.68,.69,.68),1.6),M('wall',(.74,.77,.78),.9))
    windows(-4.6,5.94,3,1.9,2.1,.85,.35,wh,6)
    for x in(3.1,4.6): box(x,5.9,0,1.05,.08,2.2,w); cyl(x+.38,5.82,1.05,.03,.05,steel())
    text(3.85,5.9,2.45,.26,'КОЛЛЕДЖ',blue); box(0,5.95,0,12,.05,.3,blue)
    for x in(-3.4,-.6): box(x,4.9,.42,2,.45,.06,w); [box(x+a,4.9,0,.08,.4,.42,dark()) for a in(-.8,.8)]; box(x,5.15,.65,2,.05,.3,w)
    for x in(-5,-2,.9): plant(x,5.2,1.5)
    for x in(-2.9,2.2): cyl(x,3.9,0,.22,3.2,wh)
    box(5.85,3,1.1,.06,2.2,1.2,w); [box(5.8,2.3+k*.5,1.25+(k%2)*.45,.02,.35,.4,M(f'n{k}',c)) for k,c in enumerate([(.9,.85,.5),(.6,.8,.9),(.9,.6,.5),(.8,.9,.7)])]
    [panel(x,y,3.19) for x in(-3,0,3) for y in(1.5,4)]; area((0,5.6,2.4),(0,0,.5),4,420,(1,.95,.85))
def office():
    w=wood('w',(.36,.19,.09)); dk=dark(); wh=M('wh',(.86,.86,.84),.4); shell(wood('f',(.3,.18,.1),1.5),M('wall',(.6,.66,.72),.9))
    windows(-3.9,5.94,2,1.8,1.7,1,.35,wh,4.5)
    for z in(.0,.55,1.1,1.65,2.2): box(2.9,5.7,z,3.4,.4,.04,w)
    [box(x,5.7,0,.05,.42,2.5,w) for x in(1.2,2.9,4.6)]; random.seed(4)
    for z in(.04,.59,1.14,1.69):
        for k in range(36):
            if random.random()<.88: box(1.3+k*.09,5.62,z,.07,.25,random.uniform(.32,.42),M(f'f{z}{k}',random.choice([(.12,.25,.42),(.55,.12,.1),(.8,.78,.7),(.15,.35,.25),(.7,.5,.2)])),.005)
    box(1.2,3.6,0,3.4,.9,.75,w); box(1.2,3.55,.75,3.6,1.05,.05,w); box(.5,3.75,.8,.62,.04,.4,dk); box(.5,3.78,.8,.1,.15,.1,dk); box(1.9,3.5,.8,.3,.4,.12,wh); cyl(2.5,3.6,.8,.045,.11,dk); [cyl(2.5+a,3.6,.86,.005,.14,M('pen',(.1,.2,.6)),seg=8) for a in(-.02,0,.02)]
    cyl(-.3,3.7,.8,.09,.02,M('br',(.6,.42,.12),.25,1)); cyl(-.3,3.7,.82,.012,.34,M('br2',(.6,.42,.12),.25,1)); cyl(-.3,3.7,1.12,.17,.14,M('lampg',(1,.8,.45),em=3),.09); area((-.3,3.5,1.1),(-.3,3.5,0),.3,30,(1,.75,.4))
    text(-2.8,5.92,2.82,.2,'ХАЛЫҚҚА ҚЫЗМЕТ КӨРСЕТУ',M('tx',(.05,.15,.3)))
    plant(-5.2,4.9,1.5); plant(5.3,4.6,1.4); [chair(x,2.5,M('ch',(.1,.2,.3)),dk,-1) for x in(-3.3,-2.7,-2.1)]; [panel(x,3,3.19) for x in(-3,0,3)]; area((-5.5,3,2.4),(0,3,.8),2,300,(.85,.93,1))
def station():
    dk=dark(); st=steel(); shell(tiles('f',(.5,.52,.54),(.56,.58,.6),1.2),M('wall',(.7,.74,.78),.9),14,7,3.8)
    windows(-5.4,6.94,5,2,2.5,.7,.3,M('fr',(.3,.33,.36),.4,.7),5,False); pl=M('plane',(.92,.93,.95),.3); body=cyl(-2.3,6.8,0,.2,2.6,pl); body.rotation_euler=(0,math.pi/2,0); body.location=(-2.3,6.84,1.5); ball(-1,6.84,1.5,.2,pl,(1.7,.3,1)); body.scale=(1,.3,1); box(-3.45,6.84,1.55,.34,.03,.6,M('tail',(.05,.45,.65)),0); box(-2.5,6.77,1.38,1,.03,.06,M('wing',(.55,.58,.64)),0); e=cyl(-2.1,6.8,0,.09,.34,M('eng',(.1,.4,.6))); e.rotation_euler=(0,math.pi/2,0); e.location=(-2.1,6.79,1.28); e.scale=(1,.3,1); [box(-3.2+k*.14,6.77,1.54,.06,.01,.06,dk,0) for k in range(14)]
    box(2.6,5.9,2.25,3.6,.12,1.15,M('bd',(.015,.02,.03),.3)); [cyl(x,5.9,3.4,.02,.4,dk) for x in(1.3,3.9)]; am=M('am',(1,.7,.15),em=2.5); text(2.6,5.82,3.12,.2,'ҰШУ КЕСТЕСІ',am)
    for k,t in enumerate(['АСТАНА     10:20','АЛМАТЫ     11:45','АҚТАУ       15:00','ШЫМКЕНТ  18:30']): text(2.6,5.82,2.88-k*.17,.14,t,am)
    for x in(-3.6,-1.2): 
        for k in range(3): box(x+k*.56,4.6,.42,.5,.5,.07,M('se',(.08,.3,.4),.5)); box(x+k*.56,4.86,.55,.5,.07,.45,M('se2',(.08,.3,.4),.5))
        box(x+.56,4.6,.3,1.7,.06,.06,st); [box(x+a,4.6,0,.05,.4,.32,st) for a in(-.1,1.2)]
    for x,c in((1,(.6,.15,.1)),(1.5,(.1,.2,.35))): box(x,4.2,.06,.42,.26,.62,M(f's{x}',c,.35)); cyl(x-.12,4.2,.68,.01,.3,st,seg=8); cyl(x+.12,4.2,.68,.01,.3,st,seg=8); box(x,4.2,.97,.28,.03,.03,dk)
    plant(5.9,5,1.6); [panel(x,y,3.79,1.8) for x in(-4,0,4) for y in(2,4.5)]; area((0,6.5,2.4),(0,0,.8),5,450,(.9,.95,1))
if __name__=='__main__':
    n,w,h,s=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]); setup(w,h,s); sc=bpy.context.scene; sc.render.film_transparent=False; sc.cycles.max_bounces=6
    bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value=.5
    globals()[n](); camera((0,3.5,1.35),4,6.1,30,.15); c=sc.camera.data; c.dof.use_dof=True; c.dof.focus_distance=4.5; c.dof.aperture_fstop=5
    sc.view_settings.exposure={'canteen':-.15,'classroom':-.45,'campus':-1.5,'office':-.55,'station':-1.25}[n]
    sc.render.filepath=f'/tmp/mh/out/bg_{n}.png'; bpy.ops.render.render(write_still=True)
