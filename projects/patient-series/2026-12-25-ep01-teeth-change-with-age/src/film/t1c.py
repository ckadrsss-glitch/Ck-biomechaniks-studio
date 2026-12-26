from jaw import *
def cam(J,pitch,yaw,ppm,T,H,sx=0,sy=0):   # ppm for a 1080-wide output; sx,sy = screen offset of the target, px
    p,y=np.radians(pitch),np.radians(yaw); d=np.array([np.sin(y)*np.cos(p),-np.cos(y)*np.cos(p),np.sin(p)]); T=np.array(T)*S; J.aim(T+d*.7,T,50); c=J.cam.data; c.lens=36*.7/(H/ppm*S); c.shift_x=-sx/H; c.shift_y=sy/H; bpy.context.view_layer.update()
