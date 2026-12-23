import bpy as b, sys, math, random, os
from mathutils import Vector, Euler, Matrix
from math import sin,cos,pi,radians as rad
from functools import lru_cache
args=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
mode=args[0] if args else "draft"
W=int(args[1]) if len(args)>1 else 1100
samples=int(args[2]) if len(args)>2 else 5
b.ops.wm.read_factory_settings(use_empty=True)
sc=b.context.scene
sc.render.engine='CYCLES'
sc.cycles.samples=samples;sc.cycles.max_bounces=5;sc.cycles.diffuse_bounces=3
sc.cycles.use_denoising=False
sc.cycles.use_adaptive_sampling=True;sc.cycles.adaptive_threshold=.034
sc.render.film_transparent=True
sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA'
sc.render.resolution_x=W;sc.render.resolution_y=round(W*0.695);sc.render.resolution_percentage=100
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
sc.view_settings.exposure=-.32
world=b.data.worlds.new("Studio");sc.world=world; world.use_nodes=True
world.node_tree.nodes.get('Background').inputs[0].default_value=(.87,.934,1,1)
world.node_tree.nodes.get('Background').inputs[1].default_value=.71
rnd=random.Random(23)
out=os.getcwd()+'/'
col=sc.collection
def obj(name,data):
 o=b.data.objects.new(name,data);col.objects.link(o);return o
def camera(target,az,el,di,scale):
 cam=obj("Loft",b.data.cameras.new('Lens'));sc.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=scale
 cam.location=Vector(target)+di*Vector([sin(rad(az))*cos(rad(el)),-cos(rad(az))*cos(rad(el)),sin(rad(el))]);cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler();return cam
def lamp(p,power,size,c,target=(0,0,0),tp="AREA"):
 l=obj("Light",b.data.lights.new('Light',tp));l.location=p;l.rotation_euler=(Vector(target)-l.location).to_track_quat('-Z','Y').to_euler();l.data.energy=power;l.data.color=c
 if tp=='AREA':l.data.shape='DISK';l.data.size=size
 if tp=='SUN':l.data.angle=rad(size)
 return l
def lin(v):
 v=int(v,16)/255.
 return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
@lru_cache(None)
def m(c):
 name=c; luminosity=0
 if ':' in c:c,ff=c.split(':');luminosity=float(ff)
 mat=b.data.materials.new(name);mat.use_nodes=True
 rgb=tuple(lin(c[i:i+2]) for i in [0,2,4])+(1,)
 sh=mat.node_tree.nodes.get('Principled BSDF')
 sh.inputs['Base Color'].default_value=rgb;sh.inputs['Roughness'].default_value=.66;sh.inputs['Specular IOR Level'].default_value=.25
 if luminosity:
  sh.inputs['Emission Color'].default_value=rgb;sh.inputs['Emission Strength'].default_value=luminosity
 return mat
def mesh(verts,faces,c,p=(0,0,0),smooth=False):
 d=b.data.meshes.new('Model');d.from_pydata(verts,[],faces);d.update()
 if c:d.materials.append(m(c))
 if smooth:d.polygons.foreach_set('use_smooth',[True]*len(faces))
 o=obj(c,d);o.location=p;return o
stack=[Matrix.Identity(4)]
def push(p,a=0,s=1):stack.append(stack[-1]@ Matrix.Translation(p) @ Matrix.Rotation(rad(a),4,'Z') @ Matrix.Scale(s,4))
def pop():stack.pop()
def put(o,p,rot=(0,0,0)):
 o.matrix_world=stack[-1]@Matrix.Translation(p)@Euler(tuple(rad(k) for k in rot)).to_matrix().to_4x4()
 return o
def bevel(o,n,segs=3):
 if n>0:
  v=o.modifiers.new('Rounded','BEVEL');v.width=n;v.segments=segs;v.harden_normals=True
  w=o.modifiers.new('Surface','WEIGHTED_NORMAL');w.keep_sharp=True
 return o
def box(p,d,c,n=.02,r=(0,0,0)):
 x,y,z=[v*.5 for v in d];verts=[(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
 return put(bevel(mesh(verts,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],c),min(n,x*.97,y*.97,z*.97),5 if n>.08 else 3),p,r)
def cyl(p,ra,h,c,n=.012,r=(0,0,0),rt=None,N=32):
 if rt==None:rt=ra
 v=[(rr*cos(i*2*pi/N),rr*sin(i*2*pi/N),z) for rr,z in [(ra,-h/2),(rt,h/2)] for i in range(N)]
 f=[tuple(reversed(range(N))),tuple(range(N,N*2))]+[(i,(i+1)%N,(i+1)%N+N,i+N) for i in range(N)]
 o=mesh(v,f,c)
 for i in range(2,N+2):o.data.polygons[i].use_smooth=True
 return put(bevel(o,min(n,h*.48,ra*.4)),p,r)
def ball(p,a,c,r=(0,0,0),N=20):
 if type(a) in [float,int]:a=(a,a,a)
 xx,yy,zz=a;M=N//2
 v=[(xx*cos(i*2*pi/N)*sin(j*pi/M),yy*sin(i*2*pi/N)*sin(j*pi/M),zz*cos(j*pi/M)) for j in range(M+1) for i in range(N)]
 f=[(j*N+i,(j+1)*N+i,(j+1)*N+(i+1)%N,j*N+(i+1)%N) for i in range(N) for j in range(M)]
 return put(mesh(v,f,c,smooth=True),p,r)
def rod(a,b_,size,c,end=None):
 p,q=Vector(a),Vector(b_);vec=q-p
 o=cyl((p+q)/2,size,vec.length,c,min(size*.25,.014),rt=end,N=16)
 o.matrix_world=stack[-1]@Matrix.Translation((p+q)/2)@vec.to_track_quat('Z','Y').to_matrix().to_4x4()
 return o
def tube(pts,sz,c,loop=False):
 cu=b.data.curves.new('sweep','CURVE');cu.dimensions='3D';cu.resolution_u=8;cu.bevel_resolution=3;cu.bevel_depth=sz;cu.use_fill_caps=True
 sp=cu.splines.new('BEZIER');sp.bezier_points.add(len(pts)-1)
 for pt,co in zip(sp.bezier_points,pts):pt.co=co;pt.handle_right_type='AUTO';pt.handle_left_type='AUTO'
 sp.use_cyclic_u=loop
 return put(obj(c,cu),(0,0,0)) if not cu.materials.append(m(c)) else None
def arc(p,ra,thick,c,rot=0,scale=1):
 x,y,z=p
 tube([(x+cos(t*pi/6)*ra,y+sin(t*pi/6)*sin(rad(rot))*ra,z+sin(t*pi/6)*cos(rad(rot))*ra*scale) for t in range(12)],thick,c,True)
white='FFF9EB';ivory='F5EFDF';dark='233847';gold='EBA54C';wood='D28A50';oak='F3BA7B';trim='AE673F';mint='64BFA1';pine='166956';black='16202B';sun='FFC146';peach='F9825E';navy='22395B';sage='9AD9BB';aqua='2EAF9A'
books=['158376','F7C447','F98A70','7CC1DB','D9EEE0','47858D','FFB97F','F6EAC7','5179B6']
def vase(x,y,z,s=1,c=white):
 push((x,y,z),0,s);cyl((0,0,.19),.205,.38,c,.046,rt=.27);cyl((0,0,.388),.273,.07,c,.024);cyl((0,0,.426),.234,.018,'68412B');pop()
def plant(x,y,z,s=1,c=white,kind=0):
 push((x,y,z),rnd.randrange(360),s);vase(0,0,0,1,c)
 greens=['36814C','78BF49','379161','60AE49','9CCC50','16805F','88C845','2FACE0']
 for i in range(11 if kind else 10):
  a=i*137;push((0,0,.42),a);d=rnd.uniform(.13,.45);h=rnd.uniform(.55,.95)*(1.65 if kind else .75)*(1.2-d);v=rnd.uniform(.1,.159) if kind else .118
  if kind:rod((0,0,0),(d*.91,0,h*.96),.016,'418B43')
  ball((d*.79,0,h*.76),(v*.47,v,h*(.42 if kind else .74)),greens[(i+rnd.randrange(3))%7],(0,25+int(d*80)-(22 if kind else 0),0))
  pop()
 pop()
def bookset(x,y,z,n=4,h=.41,step=.104):
 for j in range(n):
  H=h*rnd.uniform(.72,1.13);c=books[rnd.randrange(len(books))];xx=x+j*step
  box((xx,y,z+H/2),(step-.007,.29,H),c,.012)
  if j%2:box((xx,y-.15,z+H*.73),(step*.8,.01,.025),ivory,.002)
def coffee(x,y,z,c=peach):
 cyl((x,y,z+.11),.09,.22,c,.023,rt=.108);cyl((x,y,z+.222),.083,.009,'582D17');arc((x+.103,y,z+.11),.065,.018,c)
def disc(x,y,z,r,c):cyl((x,y,z),r,.022,c,.006,(90,0,0))
def bookstack(x,y,z,n=3):
 for j in range(n):
  push((x,y,z+j*.071),rnd.randrange(-9,10));box((0,0,.034),(.44,.35,.068),books[(j+1)%len(books)],.013);box((.004,-.01,.036),(.449,.33,.041),white,.006);pop()
def clock(x,y,z):
 disc(x,y,z,.382,'377567');disc(x,y-.03,z,.342,'FFF6D9');disc(x,y-.055,z,.042,peach)
 for i in range(12):
  a=i*pi/6;ball((x+.28*sin(a),y-.055,z+.28*cos(a)),.018,dark,N=10)
 rod((x,y-.056,z),(x-.152,y-.056,z+.073),.021,dark);rod((x,y-.055,z),(x+.075,y-.055,z+.21),.017,dark)
def artwork(x,y,z,w,h,k=0):
 box((x,y,z),(w,.088,h),white if k==0 else trim,.03)
 box((x,y-.055,z),(w-.09,.035,h-.09),['FFCB72','8DD6DD','80B9AF'][k],.014)
 disc(x-.1*w,y-.09,z+.16*h,.185*w,['FB7646',white,sun][k]);ball((x+.08*w,y-.096,z-.23*h),(.33*w,.024,.158*h),['197B66','5869B1','D2ECA1'][k],(0,-15,0));ball((x-.17*w,y-.12,z-.28*h),(.237*w,.026,.12*h),['FFF0C5','486481','0D7963'][k],(0,10,0))
def hanging(x,y,z):
 vase(x,y,z,.88,white)
 for i in range(8):
  a=i*2.399;dx=.29*cos(a);dy=.29*sin(a);h=rnd.uniform(.29,.79)
  tube([(x,y,z+.36),(x+dx,y+dy,z+.37),(x+dx*1.27,y+dy*1.35,z+.16),(x+dx*1.55,y+dy*1.55,z+.2-h)],.013,'397B4B')
  for j in range(5):ball((x+dx*(1.31+.07*j)+(-1)**j*.06,y+dy*(1.28+.08*j),z+.28-h*j/4),(.09,.05,.116),['76AF46','41965E','2F733A','8ABC56'][(i+j)%4],(0,30*(-1)**j,i*20),N=14)
def wall():
 box((-6,5,4.041),(.326,.323,.129),'DCF1DE',.015)
 box((-6.1,3.7,1.99),(.085,2.85,3.956),'AFE0C7',.009)
 box((-6.064,0,.615),(.12,9.962,1.23),'A4DBBE',.01)
 box((-6,2.6,1.33),(.216,.39,2.47),'B4E1CB',.01)
 box((0,0,-.33),(12.38,10.36,.46),'497F76',.18)
 box((0,0,-.208),(12.46,10.44,.315),'FFF0CE',.112)
 box((0,0,-.088),(12.24,10.18,.125),'B57548',.05)
 pl=['EAB576','F8CA90','F4BF86','EABB8B','DAAD7E','F3C994','EFC491','F5CF9F']
 for j in range(19):
  y=-5.04+(j+.5)*10.12/19;x=-6.08
  while x<6.078:
   w=min(6.08-x,rnd.uniform(2.45,4.52) if x>-6 else rnd.uniform(.45,3.43))
   if 0<6.08-x-w<.47:w=6.08-x
   box((x+w/2,y,-.024),(w-.011,10.12/19-.012,.066),rnd.choice(pl),.008)
   x+=w
 # right wall
 box((0,5.02,1.99),(12.32,.235,4.03),'79BBA1',.05)
 box((0,5.035,4.024),(12.37,.291,.128),'DAF0DC',.042)
 box((0,4.86,.15),(12.16,.146,.28),'FFF1CF',.035)
 box((6.103,5.02,1.99),(.13,.29,4.08),'D9F0E0',.035)
 # left wall with joinery
 push((-6,0,0),90)
 box((.0,0,.51),(10.21,.235,1.14),'A9D8CA',.05)
 box((0,.02,3.875),(10.25,.235,.27),'B8E6D2',.04)
 box((0,.02,4.024),(10.32,.29,.128),'DCF1DE',.042)
 for a,w in [(-4.6,1.03),(3.81,2.64)]:box((a,0,2.28),(w,.235,3.35),'B8E6D2',.04)
 box((-5.08,0,2),(.14,.29,4.05),'D6EFE2',.035)
 box((0,-.145,.15),(10.12,.14,.28),'FFF0D2',.035)
 # window and city
 box((-.806,.114,2.36),(6.79,.036,2.87),'53C3F5:.68',.01)
 for x,z,s in [(-3.26,3.25,.47),(-.38,2.88,.58),(1.55,3.32,.46)]:
  for j,(dx,dz,r) in enumerate([(0,0,1),(-.62,-.06,.62),(.57,-.08,.64)]):ball((x+dx*s,.075,z+dz*s),(.8*r*s,.028,.41*r*s),'E3F9FF:1.65')
 for i in range(23):
  x=-4.05+i*.3;h=rnd.uniform(.36,1.36);w=rnd.uniform(.22,.43)
  box((x,.03,1+h/2),(w,.023,h),rnd.choice(['9BD5E8:.72','8EC7DB:.75','9BD9E6:.71','97C1DD:.6']),.008)
  for k in range(1,int(h/.19)):
   box((x,-.006,1+k*.18),(.064,.015,.086),'CFF1FC:.92',.005)
 for i in range(18):
  ball((-4+i*.38,-.044,1.1),(.36,.05,rnd.uniform(.2,.47)),rnd.choice(['8BCB86:.3','A9DB88:.5','8ED49F:.4']),N=16)
 for x in [-4.09,-2.41,-.76,.89,2.57]: box((x,-.107,2.35),(.12,.22,2.85),white,.022)
 for z,h in [(1.06,.13),(3.21,.078),(3.74,.13)]:box((-.76,-.115,z),(6.79,.215,h),white,.02)
 box((-.79,-.28,1.062),(7.14,.56,.154),oak,.05)
 for xx in [-3.61,1.83]:plant(xx,-.343,1.14,.55,peach)
 bookset(-1.0,-.32,1.14,5)
 # window side arm lamp 
 artwork(3.66,-.195,2.65,1.29,1.68,0)
 pop()
def cabinet(x,y,l=2,h=.92):
 push((x,y,0));box((0,0,.08),(l-.16,.56,.16),trim,.035);box((0,0,.11+h/2),(l,.72,h),oak,.045)
 box((0,0,.14+h),(l+.058,.8,.08),wood,.035)
 for i in [-1,1]:
  box((i*l*.245,-.374,.11+h/2),(.482*l,.066,h-.069),'F2C48A',.022)
  ball((i*.124,-.43,.11+h*.65),.047,trim)
 pop()
def furnishings():
 # oak bookcase
 push((-3.99,4.42,0))
 box((0,.32,1.4),(2.66,.09,2.74),'985735')
 for x in [-1.31,-.02,1.31]:box((x,0,1.45),(.12,.71,2.83),wood,.028)
 for z in [.12,.82,1.49,2.17,2.84]:box((0,0,z),(2.77,.76,.1),oak,.024)
 for i in [-1,1]:
  for j in range(4):
   x=i*.65;z=.17+j*.68
   if j==0 or (i==-1 and j==2):
    box((x,-.02,z+.24),(1.13,.69,.48),['7CADA3','FBD899'][int(i>0)],.056)
    box((x,-.38,z+.28),(.38,.028,.13),ivory,.018);box((x,-.41,z+.28),(.23,.026,.058),dark,.013)
   elif j==2:
    bookstack(x-.23,-.09,z,4);plant(x+.23,-.05,z,.51,white)
   elif j==3 and i>0:
    bookset(x-.5,-.164,z,5,.55,.125);box((x+.256,-.156,z+.24),(.148,.33,.47),aqua,.02,(0,-15,0));box((x+.415,-.17,z+.211),(.13,.325,.42),peach,.02)
   else:bookset(x-.505,-.15,z,8,.54,.134)
 hanging(-1.024,-.24,2.9);artwork(-.04,.13,3.322,.87,.83,1);plant(.85,0,2.9,.8,ivory);pop()
 # slat wall and name
 for j in range(23):
  box((-2.42+.183*j,4.839,2.01),(.139,.084,3.97),'C78F61' if j%2==0 else 'D29861',.016)
 box((-.4,4.743,2.85),(3.45,.12,1.31),'135749',.06)
 font=b.data.curves.new('Loft','FONT');font.body='L O F T';font.align_x='CENTER';font.align_y='CENTER';font.size=.89;font.extrude=.028;font.bevel_depth=.013
 font.font=b.data.fonts.load(os.path.abspath(os.path.join(os.path.dirname(__file__),'../public/fonts/Poppins.ttf')));font.materials.append(m('FFE8A9:2.55'));put(obj("Sign",font),(-.4,4.645,2.824),(90,0,0))
 cabinet(-.48,4.3,3.8,.94);plant(-1.79,4.31,1.123,.8,white);bookstack(-1.2,4.2,1.12,3)
 # espresso maker
 box((.402,4.25,1.456),(.79,.57,.681),'3A4F59',.075)
 box((.402,4.008,1.61),(.69,.23,.33),ivory,.054);box((.402,3.98,1.154),(.69,.33,.079),'172E39')
 disc(.28,3.879,1.62,.065,dark);disc(.49,3.879,1.62,.065,peach)
 coffee(1.04,4.176,1.12,peach)
 # board
 push((3.7,4.74,2.59))
 box((0,0,0),(3.03,.145,1.72),'3D7868',.07);box((0,-.09,0),(2.9,.085,1.59),'FFFAE8',.047)
 for i in range(3):
  x=-1.1+i*.43
  for j in range(2):
   box((x,-.148,.38-j*.436),(.32,.02,.321),[sun,peach,'6CBEA9','FFA55E','C0C0FA',sun][j*3+i],.007,(0,rnd.randrange(-9,9),0))
 for j in range(4):
  h=[.32,.69,.55,.91][j];x=.27+.28*j;box((x,-.147,-.39+h/2),(.16,.026,h),[pine,mint,gold,peach][j],.01)
 box((.67,-.16,-.467),(1.14,.033,.036),pine,.013)
 box((0,-.198,-.81),(2.98,.32,.07),'FAFAF3');rod((.63,-.23,-.74),(1,-.23,-.74),.036,peach);pop()
 clock(5.62,4.78,3.23)
 # couch on left below the window
 push((-4.97,1.12,0),90)
 for x in [-1.49,1.49]:
  for y in [-.47,.47]:cyl((x,y,.132),.072,.25,wood)
 box((0,0,.36),(3.64,1.35,.43),'248A78',.155)
 box((0,.55,.86),(3.65,.387,1.115),'30957C',.168)
 for i in [-1,1]:
  box((i*.773,-.125,.61),(1.524,.986,.268),'5BC39E',.123)
  box((i*1.662,-.028,.716),(.327,1.363,.762),'45A789',.144)
  box((i*.76,.336,1.043),(1.49,.382,.831),'58BA98',.165,(-9,0,0))
  box((i*1.12,-.064,1.02),(.61,.257,.58),sun if i==1 else 'FFE4AF',.116,(-10,i*15,0))
 pop()
 # coffee table and carpet
 cyl((-3.24,1.19,.024),1.451,.042,'D7A366',.015,N=64);cyl((-3.24,1.19,.049),1.36,.02,'FFE2AC',.007,N=64)
 for i in range(3):
  a=i*2*pi/3;rod((-3.235+.48*cos(a),1.2+.48*sin(a),.05),(-3.235+.32*cos(a),1.2+.32*sin(a),.57),.063,wood)
 cyl((-3.234,1.2,.587),.717,.119,white,.047,N=56)
 plant(-3.25,1.4,.65,.461,peach);coffee(-3.29,.957,.65,teal)
 # curtains and plants at left
 plant(-5.183,-4.04,0,1.571,'FFE9C7',1)
 plant(-5.17,3.5,0,1.31,'DB7954',1)
 # reading area right
 push((5.2,2.291,0),-90)
 cabinet(0,0,2.7,.722)
 plant(.699,-.018,.897,.68,white,1)
 bookstack(.049,-.119,.89,4)
 # radio
 box((-.72,-.012,1.145),(.751,.503,.48),peach,.073);disc(-.88,-.28,1.146,.162,'733A2C');disc(-.562,-.28,1.155,.072,white);rod((-.812,.1,1.365),(-1.12,.14,1.9),.018,dark)
 pop()
 plant(5.189,3.974,0,1.19,'EA9660',1)
 # floor lamp
 cyl((5.4,-.38,.07),.335,.132,'304F50',.046)
 cyl((5.4,-.38,1.25),.047,2.415,'C78446')
 cyl((5.4,-.38,2.481),.446,.524,'FFCC67:.6',.031,rt=.263)
 ball((5.4,-.38,2.229),.194,'FFF6AF:2.3')
teal='17907F'
def workstation(i,x,y,a,s=1,part='all'):
 push((x,y,0),a,s)
 if part!='desk':
  # task chair
  for j in range(5):
   q=j*pi*2/5;rod((0,0,.195),(.449*cos(q),.449*sin(q),.111),.044,dark)
   ball((.452*cos(q),.452*sin(q),.079),.082,black)
  cyl((0,0,.404),.079,.514,dark)
  box((0,0,.628),(.944,.879,.212),'243F53',.098)
  box((0,.387,1.022),(.927,.222,1.06),'274B57',.107,(-7,0,0))
  for t in [-1,1]:
   box((t*.47,0,.781),(.103,.433,.306),'305361',.052)
 if part!='chair':
  push((0,-1.02,0))
  # trestles
  for t in [-1,1]:
   for u in [-1,1]:rod((t*1.078,u*.467,.035),(t*.996,u*.405,.932),.065,wood,end=.081)
   box((t*1.044,0,.263),(.085,.848,.091),wood)
  box((-.714,.022,.557),(.605,.965,.711),'F1E4CB',.06)
  for z in [.395,.73]:
   box((-.71,-.47,z),(.567,.078,.311),'FDF2D9',.027);box((-.71,-.52,z+.075),(.212,.036,.042),trim,.014)
  box((0,0,.945),(2.698,1.259,.165),'B86A36',.057);box((0,0,.996),(2.714,1.269,.134),'F2B675',.049)
  box((0,.08,1.079),(1.526,.85,.024),['5DADA1','4D7AA9','DC837A','547A7B','A097D5'][i],.011)
  box((.0,.328,1.106),(.837,.293,.052),ivory,.021)
  for j in range(3):
   for k in range(10):box((-.355+.078*k,.238+.087*j,1.141),(.063,.069,.019),white if j<2 or k>1 else gold,.004)
  ball((.575,.31,1.147),(.087,.128,.045),white)
  push(([-.202,.201,.245,-.29,-.188][i],-.241,.994),[-10,9,-10,9,-11][i],.913)
  box((0,0,.127),(.632,.343,.07),'D0DED7',.032);box((0,0,.287),(.174,.123,.31),'B2C9C8',.026,(-8,0,0))
  box((0,-.003,.614),(1.345,.108,.861),['FDF7DF','263F4B','FAE8DD','25545A','EAE6F7'][i],.05,(-8,0,0))
  box((0,-.065,.613),(.357,.025,.25),['FFF1D7','344C52','FFE0D4','346168','E1D7ED'][i],.011,(-8,0,0))
  disc(0,-.102,.645,.069,[teal,'8EDFC8',peach,'9EE3CB','917AC1'][i])
  box((0,.056,.668),(1.282,.019,.714),'34546E',.009,(-8,0,0))
  pop()
  if i in [1,3]:
   bookstack(.969,-.13,1.07,2);coffee(.98,-.14,1.216,white if i==1 else sun)
  else:plant(.993,-.207,1.067,.528,white if i==0 else ['','','D2F2E3','','FFC187'][i])
  if i==2 or i==3:
   cyl((-1.01,-.024,1.214),.124,.29,aqua,.03)
   for k in range(5):rod((-1.01,-.02,1.28),(-1.01+rnd.uniform(-.16,.12),-.02+rnd.uniform(-.1,.145),rnd.uniform(1.572,1.708)),.024,books[k])
  else:coffee(-1.041,.068,1.072,[sun,teal,ivory,gold,peach][i])
  pop()
 pop()
# desk positions
seats=[(-1.228,3.006,0),(-4.16,-1.757,90),(.175,-3.32,90),(2.388,3.208,0),(3.58,-.831,0)]
def room():
 push((-3.601,-4.08,0),0)
 box((0,0,.278),(1.24,.954,.541),"B67B57",.06)
 box((0,0,.59),(1.28,.995,.131),"DB995A",.037)
 box((0,-.482,.34),(.457,.032,.186),ivory,.014)
 box((0,-.51,.34),(.295,.039,.072),"775138",.014)
 bookstack(-.262,.03,.66,4);plant(.279,-.057,.66,.71,teal);pop()
 plant(-2.493,-4.324,.01,.871,white,1)
 wall();furnishings()
 for i,p in enumerate(seats):workstation(i,*p)
def base():
 camera((0,0,1.758),45,26.25,45,16.55)
 lamp((1,-6,12),1210,7,(1,.85,.68));lamp((8,2,8),742,6,(1,.961,.852));lamp((-5,-1,6),850,5,(.88,.954,1))
 lamp((-4,-6,8),1.75,7,(1,.848,.643),tp='SUN')
def render(name):
 sc.render.filepath=out+name+'.png';b.ops.render.render(write_still=True)
if mode=='draft':
 base();room();render("draft")
hair=['77321F','192233','D94761','70361C','40244A','21252C']
shade=['A14C2B','283047','FF7E92','9A5129','61395C','313647']
coats=['189D83','255BCD','F34C72','FF882C','8050CC','104C55']
acc=['89EABE','5EC4F5','FFC39F','FFD44B','D7A5FF','85D7C2']
skin=['FFC591','FFBB7C','FFCA94','F7AF78','FFC095','F8B882']
def human(i,pose='work',blink=False):
 H=hair[i];L=shade[i];C=coats[i];S=skin[i];A=acc[i]
 walking=pose in ['walk','step','stay']
 b=.53 if walking else .78
 # feet, legs
 if walking:
  for t in [-1,1]:
   dy=(.138*t if pose=='walk' else -.138*t if pose=='step' else 0);dz=.082 if dy>0 else 0
   rod((t*.135,dy,.174+dz),(t*.145,0,.59),.123,navy)
   ball((t*.135,dy-.067,.1+dz),(.155,.222,.096),ivory)
   ball((t*.135,dy-.094,.143+dz),(.156,.176,.087),A)
 else:
  for t in [-1,1]:
   ball((t*.157,-.268,.822),(.145,.29,.135),navy)
   rod((t*.158,-.48,.568),(t*.156,-.411,.809),.116,navy)
   ball((t*.158,-.515,.513),(.143,.204,.107),white)
 push((0,0,b))
 ball((0,0,.27),(.368,.302,.412),C,N=36)
 cyl((0,0,.101),.345,.126,C,.043,rt=.332)
 ball((0,.055,.5),(.394,.357,.179),A)
 for t in [-1,1]:
  if walking:
   x,y,z=t*.409,t*(.182 if pose=='step' else -.182 if pose=='walk' else 0),.012
  else:x,y,z=t*.294,-.622,.47+(.05*t if blink else 0)
  rod((t*.273,0,.379),(x,y,z),.121,C,.114);ball((t*.281,0,.377),.124,C)
  ball((x,y,z),.129,S);ball(((x+t*.273)/2,y*.67,z*.64+.135),.128,C)
  if not walking:ball((x,y+.104,z-.022),.128,A)
  rod((t*.078,-.296,.395),(t*.064,-.301,.218),.013,white)
  ball((t*.064,-.301,.216),.021,white)
 angle=0 if pose=='photo' or walking else ((1 if i in [0,3,4] else -1)*(15 if not blink else 23))
 push((0,-.042,1.022+(.036 if blink else 0)),angle)
 face=ball((0,-.029,0),(.559,.524,.561),S,N=52)
 for t in [-1,1]:
  ball((t*.525,-.066,-.027),(.108,.084,.133),S)
  ball((t*.557,-.117,-.027),(.058,.038,.062),'F38D64')
 # hairstyle
 ball((0,.067,.121),(.624,.565,.59),H,N=48)
 if i in [0,2,4]:
  if i==0:
   ball((-.05,.274,.654),(.32,.294,.299),H,N=32);ball((.018,.178,.6),(.289,.279,.128),C)
   tube([(-.281,.35,.763),(-.156,.087,.828),(.115,.088,.839),(.204,.237,.811)],.028,L)
   for t in [-1,1]:
    ball((t*.496,-.236,.169),(.105,.116,.317),H,(-12,t*-12,0),N=28)
    ball((t*.537,-.203,-.115),.048,sun)
  elif i==2:
   box((0,.062,-.04),(1.26,1.007,.922),H,.377)
   for t in [-1,1]:
    ball((t*.496,-.258,-.009),(.136,.148,.461),H,(-12,t*-5,0),N=32)
    ball((t*.57,-.171,-.241),(.123,.222,.205),L,N=28)
   ball((-.105,.015,.55),(.651,.617,.226),'EA3E3B',(0,-10,0),N=40)
   ball((-.136,.043,.762),(.092,.085,.068),'B7222F')
  else:
   for t in [-1,1]:
    ball((t*.52,-.183,.109),(.105,.179,.381),H,(5,t*-12,0))
   ball((.183,.472,.314),(.288,.334,.329),A)
   ball((.243,.555,-.011),(.31,.336,.561),H,(26,8,0))
  if i==2:
   for j in range(6):ball((-.432+.17*j,-.413,.352),(.138,.128,.194),H,(21,-12,0),N=26)
  else:
   ball((-.218,-.346,.395),(.35,.211,.189),H,(19,-36,0),N=34)
   ball((.218,-.353,.354),(.369,.203,.183),H,(17,33,0),N=34)
   ball((.305,-.442,.338),(.238,.081,.04),L,(0,39,0),N=28)
   if i==4:
    for j in range(2):rod((-.493,-.403,.246-j*.091),(-.33,-.507,.33-j*.091),.026,'FFCE4F')
 else:
  for j in range(6):
   x=-.457+j*.181
   ball((x,-.369+.124*abs(x),.344+.076*sin(j)),(.186,.206,.257),H,(4,29-8*j if i!=3 else -22,5),N=28)
  for x,z in [(-.162,.574),(.146,.573),(.358,.49),(-.382,.466)]:
   ball((x,-.134,z),(.263,.293,.19),H,(0,25,12),N=26)
  for t in [-1,1]:ball((t*.517,-.201,.129),(.098,.124,.237),H,(-21,0,-10))
  if i==1:
   tube([(-.609,0,.066),(-.544,.01,.448),(-.323,0,.676),(0,0,.743),(.323,0,.676),(.546,0,.435),(.609,0,.066)],.056,'262D40')
   for t in [-1,1]:
    cyl((t*.6,-.067,.019),.235,.167,'181F30',.053,(0,90,0));cyl((t*.703,-.064,.021),.174,.074,'437DD7',.03,(0,90,0));cyl((t*.743,-.064,.021),.114,.023,'80D5FF:.35',.012,(0,90,0))
 for t in [-1,1]:
  # face 
  xx=t*.221
  if blink:tube([(xx-.067,-.523,.012),(xx,-.531,.036),(xx+.067,-.532,.014)],.021,black)
  else:
   ball((xx,-.516,.008),(.051,.037,.08),'23131D',N=28)
   ball((xx+.01,-.547,.043),.015,white,N=12)
  ball((t*.302,-.468,-.091),(.086,.019,.045),'F37A61',(0,0,t*32))
  tube([(xx-.056,-.49,.15),(xx,-.498,.163),(xx+.057,-.49,.153)],.016,H)
  if i in [3,5]:
   arc((t*.223,-.546,.012),.164,.02,'462C24')
   rod((t*.385,-.546,.01),(t*.538,-.141,.011),.018,'492C20')
 if i in [3,5]:tube([(-.065,-.55,.033),(0,-.567,.051),(.065,-.55,.033)],.019,'382A24')
 tube([(-.068,-.531,-.122),(0,-.536,-.153),(.068,-.531,-.122)],.014,'673134')
 pop();pop()
def cat():
 push((3.88,-3.637,.028),26,1.065)
 c='EA813C';cream='FFF1D9'
 cyl((0,0,.057),.78,.09,'DC9146',.041,N=64);cyl((0,0,.124),.753,.122,'FFD074',.056,N=64);cyl((0,0,.191),.623,.031,'FFE294',.015,N=56)
 ball((.117,.029,.371),(.493,.411,.24),c,N=36)
 ball((-.105,-.031,.384),(.336,.325,.198),cream)
 tube([(.51,.041,.4),(.514,-.177,.357),(.298,-.409,.353),(.11,-.433,.355)],.101,c)
 ball((.081,-.435,.355),.104,cream)
 for j in range(3):ball((.1+.115*j,.104,.59-.018*j),(.043,.162,.025),'C26125',(0,9,-3))
 for t in [-1,1]:
  cyl((-.253+t*.207,-.117,.719),.145,.238,c,.017,(6,12*t,0),rt=.026,N=6)
 ball((-.253,-.115,.53),(.33,.279,.26),c,N=32)
 for t in [-1,1]:
  ball((-.23+t*.146,-.34,.385),(.135,.127,.075),cream)
  x=-.253+t*.135
  tube([(x-.052,-.366,.586),(x,-.387,.565),(x+.055,-.366,.586)],.012,black)
 ball((-.253,-.38,.503),(.167,.065,.075),cream);ball((-.253,-.443,.535),(.038,.023,.026),'8C442D')
 pop()
if mode=='look':
 base();room();cat()
 for i,p in enumerate(seats):
  push((*p[0:2],0),p[2]);human(i);pop()
 render('look')
def hid():
 for o in list(sc.objects):
  if o.type not in ['CAMERA','LIGHT']:
   o.is_holdout=True
def one(i,blink):
 p=seats[i]; push((*p[:2],0),p[2]);human(i,'work',blink);pop()
def camsprites():
 import json
 positions=[]
 for i,(x,y,a) in enumerate(seats):
  cx=.5+(x+y)/math.sqrt(2)/16.55
  cy=.5-((y-x)*math.sin(rad(26.25))/math.sqrt(2)+(1.485-1.758)*cos(rad(26.25)))/(16.55*.695)
  positions.append([round(cx*100,4),round(cy*100,4)])
 print('coords',positions);json.dump(positions,open('map.json','w'))
 sc.render.resolution_y=W;sc.camera.data.ortho_scale=2.64
def clearhuman(old):
 for o in set(sc.objects)-old:b.data.objects.remove(o,do_unlink=True)
if mode=='sprites':
 base();room();cat();hid();camsprites()
 for i,(x,y,a) in enumerate(seats):
  if len(args)>3 and i!=int(args[3]):continue
  old=set(sc.objects)
  sc.camera.location+=Vector((x,y,1.485-1.758))
  for mode2,closed in enumerate([False,True]):
   one(i,closed);render('char%d-%d'%(i,mode2));clearhuman(old)
  sc.camera.location-=Vector((x,y,1.485-1.758))
if mode=='set':
 base();room();cat()
 old=set(sc.objects)
 for i in range(5):one(i,False)
 for o in set(sc.objects)-old:o.visible_camera=False
 render('studio')
if mode=='faces':
 camera((0,0,1.771),0,7,22,1.778)
 sc.render.resolution_y=W
 lamp((-2.35,-4,5.6),420,4,(1,.91,.82));lamp((4,-2,3.6),283,3,(1,.921,.93));lamp((-2,3,5),570,3,(.97,.89,1))
 old=set(sc.objects)
 for i in range(6):
  push((0,0,0),8);human(i,'photo');pop()
  render('p%d'%i);clearhuman(old)
if mode=='logo':
 camera((0,0,1),-36,28,12,3.5)
 lamp((-3,-5,6),630,5,(1,.98,.89));lamp((3,2,6),400,4,(1,1,1))
 sc.render.resolution_y=W;sc.view_settings.view_transform='Standard';sc.view_settings.look='None'
 box((0,.23,1.12),(2.14,1.29,2.13),'13876F',.132)
 box((0,.23,2.201),(2.239,1.41,.242),'69D8AE',.079)
 box((.363,-.568,.602),(1.438,.927,1.18),'179D71',.084)
 box((.349,-.56,1.196),(1.571,1.039,.18),'88F1B4',.063)
 for z in [.48,1.094,1.71]:
  for y in [-.081,.513]:
   box((-1.071,y,z),(.087,.298,.337),'FAF4DC:.53',.042)
  for x in [-.699,-.007,.692]:
   box((x,-.42,z),(.322,.081,.337),'FEF6DF:.42',.035)
 box((.399,-1.019,.359),(.582,.072,.704),'075641',.035)
 box((.378,.318,2.472),(.831,.581,.338),'F4FBEC',.082)
 render('logo')
def boardroom():
 box((0,0,-.173),(12.72,4.86,.344),'487C67',.085)
 box((0,0,-.103),(12.77,4.88,.177),'FFF4D7',.085)
 for i in range(25):box(((i-12)*.498,0,-.02),(.49,4.72,.074),rnd.choice(['DBA568','E8B782','EFC087','E9AF7C']),.009)
 box((0,2.211,1.83),(12.61,.27,3.81),'9FD5BB',.07)
 box((0,2.179,3.742),(12.74,.335,.134),'F5FCE6',.044)
 for t in (-1,1):
  box((t*6.196,.616,1.868),(.235,3.446,3.783),'BBDFC8',.059)
  box((t*6.187,.629,3.754),(.293,3.445,.128),'E1EDCC',.039)
  box((t*6.177,-1.112,1.903),(.255,.152,3.822),'FFF8E1',.028)
  push((t*4.07,1.995,.89))
  box((0,0,1.15),(3.37,.136,2.26),'5EC6F9:.8')
  for x,z,s in [(-1.031,1.89,.42),(.614,1.45,.5)]:
   for dx,dz,r in [(0,0,1),(-.62,-.06,.62),(.57,-.08,.64)]:ball((t*(x+dx*s),-.093,z+dz*s),(.8*r*s,.025,.41*r*s),'F3FDFF:1.36')
  for i in range(11):
   h=rnd.uniform(.36,1.1);w=rnd.uniform(.222,.4);x=-1.472+i*.298
   box((x,-.166,h/2),(w,.042,h),rnd.choice(['80C9DF:.64','86B8CF:.8','89CBE6:.6']))
  for j in range(9):ball(((j-4)*.35,-.184,.101),(.35,.09,rnd.uniform(.22,.53)),rnd.choice(['A7D277:.4','93C573:.4','8CCA8C:.5']))
  for x in [-1.627,0,1.627]:box((x,-.228,1.17),(.093,.22,2.24),white)
  for z in [.056,2.267]:box((0,-.207,z),(3.404,.236,.14),white)
  box((0,-.336,.043),(3.534,.495,.132),oak)
  pop()
 for i in range(22):box(((i-10.5)*.202,2.03,1.9),(.168,.109,3.645),'C68751',.019)
 box((0,1.933,2.016),(3.986,.157,2.852),'126E5D',.074)
 font=b.data.curves.new('Loft','FONT');font.body='L O F T';font.align_x='CENTER';font.align_y='CENTER';font.size=.846;font.extrude=.022;font.bevel_depth=.009
 font.font=b.data.fonts.load(os.path.abspath(os.path.join(os.path.dirname(__file__),'../public/fonts/Poppins.ttf')));font.materials.append(m('FFF2AD:1.65'));put(obj("Sign",font),(0,1.779,2.951),(90,0,0))
 plant(-5.266,.338,0,1.82,'FFE9CC',1);plant(5.307,.373,0,1.839,'FFF4E4',1)
 for t in (-1,1):
  x=t*3.918
  rod((x,.92,3.955),(x,.92,3.366),.024,navy)
  cyl((x,.92,3.258),.419,.327,'F6BF42',.02,rt=.098)
  ball((x,.92,3.102),(.242,.246,.061),'FFF1B2:1.827')
 for k in range(5):
  push(((k-2)*1.902,0,0))
  workstation(1,0,0,0,1,'chair')
  pop()
def table():
 for t in [-1,1]:
  for u in [-1,1]:rod((t*4.75,-1.169+u*.574,.024),(t*4.526,-1.169+u*.532,.941),.109,wood,end=.147)
 box((0,-1.152,.817),(10.146,1.382,.26),'AC642E',.105)
 box((0,-1.167,.965),(10.46,1.529,.169),'F9C78C',.077)
 for k in range(5):
  push(((k-2)*1.902,-.927,1.055),0)
  if k in (0,3):
   box((-.06,-.121,.037),(1.088,.586,.051),'B8CED4')
   box((-.06,-.44,.321),(1.089,.056,.647),'90ADB4',.03,(-10,0,0))
   disc(-.06,-.483,.305,.09,white)
   coffee(.625,-.056,.019,peach if k==0 else '168363')
  else:
   push((0,0,0),10-k*5)
   box((0,-.113,.031),(.825,.527,.061),books[k],.024);box((0,-.113,.069),(.754,.469,.02),ivory)
   rod((-.218,-.271,.1),(.121,-.113,.108),.026,navy)
   pop()
   if k==2:plant(.742,-.197,0,.569,white)
   else:coffee(.651,-.12,.017,'FFEDD6')
  pop()
if mode in ['hall','table','guests','march']:
 camera((0,0,1.805),0,13,48,13.108)
 sc.render.resolution_y=round(W*.397)
 lamp((-2,-6,9),1035,7,(1,.85,.68));lamp((7,-1,6),603,6,(1,.961,.852));lamp((-6,0,6),966,6,(.88,.954,1));lamp((-4,-6,8),1.008,14,(1,.88,.766),tp='SUN')
 if mode=='hall':
  boardroom()
  old=set(sc.objects);table()
  for o in set(sc.objects)-old:o.visible_camera=False
  render('hall')
 if mode=='table':table();render('table')
 if mode in ['guests','march']:
  sc.render.resolution_y=W;sc.camera.data.ortho_scale=2.853;sc.camera.location+=Vector((0,0,-.415))
  old=set(sc.objects)
  for i in range(5):
   if mode=='guests':
    push((0,0,0),-10 if i in [0,3,4] else 10);human(i,'photo');pop();render('guest%d'%i);clearhuman(old)
   else:
    for n,pose in enumerate(['walk','step']):
     push((0,0,0),68);human(i,pose);pop();render('go%d-%d'%(i,n));clearhuman(old)
if mode=='supervisor':
 base();sc.render.resolution_y=W;sc.camera.data.ortho_scale=2.64
 sc.camera.location+=Vector((0,0,1.18-1.758))
 old=set(sc.objects)
 for name,pose in [('idle','stay'),('walk','walk'),('step','step')]:
  push((0,0,0),0);human(5,pose);pop()
  render('owner-'+name);clearhuman(old)
