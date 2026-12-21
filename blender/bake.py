import bpy,math,random,os
from mathutils import Vector
base=os.path.dirname(__file__)
out=base+'/../public/'
s=bpy.data.scenes.new('Cockroach Simulator | London Crossing')
bpy.context.window.scene=s
s.render.engine='CYCLES'
s.cycles.samples=48
s.cycles.max_bounces=4
s.cycles.use_denoising=True
s.world=bpy.data.worlds.new('Urban Street 04')
s.world.use_nodes=True
w=s.world.node_tree
env=w.nodes.new('ShaderNodeTexEnvironment')
env.image=bpy.data.images.load(base+'/street.hdr')
w.links.new(env.outputs[0],w.nodes['Background'].inputs[0])
w.nodes['Background'].inputs[1].default_value=.32
s.view_settings.view_transform='Standard'
random.seed(27)
def mat(name,c):
 m=bpy.data.materials.new(name);m.use_nodes=True;m.node_tree.nodes.get('Principled BSDF').inputs[0].default_value=(*c,1);return m
stone=mat('Portland limestone',(.63,.54,.43))
leaf=mat('Plane tree',(.06,.12,.025))
def box(p,d,m):
 bpy.ops.mesh.primitive_cube_add(size=1,location=p)
 o=bpy.context.object;o.dimensions=d;o.data.materials.append(m);return o
for i in [-1,1]:
 box((i*7,3,3),(1,25,6),stone)
 box((0,3+i*4.65,.065),(13,1,.13),stone)
for x,y in [(-3,6),(3,8),(-5,2),(5,3)]:
 box((x,y,2),(.15,.15,4),leaf)
for i in range(100):
 a=random.uniform(-4,4);b=random.uniform(0,11)
 if abs(a+1)<1.4 and b<8:continue
 for j in range(7):
  o=box((a+random.gauss(0,.28),b+random.gauss(0,.3),random.uniform(2.6,3.3)),(random.uniform(.1,.53),.18,.04),leaf)
  o.rotation_euler=(random.random(),random.random(),random.random()*6)
bpy.ops.object.light_add(type='SUN',location=(-3,5,4))
sun=bpy.context.object;sun.data.energy=4.6;sun.data.color=(1,.78,.53);sun.data.angle=.055
sun.rotation_euler=Vector((.58,-.9,-.73)).to_track_quat('-Z','Y').to_euler()
bpy.ops.mesh.primitive_plane_add(size=12,location=(0,3,0))
road=bpy.context.object;road.name='Crossing | 12 m irradiance atlas'
m=mat('Wet aggregate',(.09,.085,.08));road.data.materials.append(m)
im=bpy.data.images.new('Crossing | Cycles diffuse',width=2048,height=2048,float_buffer=True)
tex=m.node_tree.nodes.new('ShaderNodeTexImage');tex.image=im;m.node_tree.nodes.active=tex
s.render.bake.use_pass_color=False
s.render.bake.use_pass_direct=True
s.render.bake.use_pass_indirect=True
s.render.bake.margin=4
def bake():
 try:
  bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'})
  import numpy as np
  p=np.empty(2048*2048*4,dtype=np.float32);im.pixels.foreach_get(p)
  print(np.percentile(p[::4],[1,50,99]))
  open(base+'/bake.stats','w').write(str(np.percentile(p[::4],[1,50,99])))
  p.tofile(base+'/light.raw')
  im.filepath_raw=base+'/irradiance.exr';im.file_format='OPEN_EXR';im.save()
 except:
  import traceback
  open(base+'/bake.error','w').write(traceback.format_exc())
bpy.app.timers.register(bake,first_interval=1)
