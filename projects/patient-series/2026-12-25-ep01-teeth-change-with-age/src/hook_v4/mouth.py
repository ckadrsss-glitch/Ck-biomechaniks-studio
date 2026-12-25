import sys; from jaw import *; import jaw
K=float(sys.argv[3]); w,h,spp=int(1760*K),int(680*K),int(sys.argv[1]); pitch=float(sys.argv[2])
J=Jaw(w,h,spp); J.sc.world.node_tree.nodes['Background'].inputs[1].default_value=.10
for o in J.B: o.hide_render=True
c=(0,-.02,0); area((-.17,-.13,.07),c,1.05,.03,.03,(1,.94,.87)); area((-.02,-.25,.05),c,.30,.06,.06,(1,.95,.90)); area((.14,-.10,.03),c,.10,.02,.09,(.80,.89,1))
# image centre in the zoom window: midline at x=860, incisal edge at y=300 of 1760x680, 28 px/mm
e=Vector((0,-.0268,-.0022)); d=Vector((0,-math.cos(math.radians(pitch)),math.sin(math.radians(pitch)))) if 0 else Vector((0,-np.cos(np.radians(pitch)),np.sin(np.radians(pitch))))
J.aim(e+d*.7,e,100); cam=J.cam.data; cam.sensor_height=36; cam.lens=36*.7/(680/28*.001); cam.shift_x=(880-860)/680; cam.shift_y=-(340-300)/680
for n,t in (('then',0),('now',1)): J.crowd(t); J.render(f'mt_{n}.png')
