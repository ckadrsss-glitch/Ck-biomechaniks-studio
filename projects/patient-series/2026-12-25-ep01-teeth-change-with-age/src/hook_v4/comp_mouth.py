import numpy as np; from PIL import Image,ImageDraw,ImageFilter
Z=4; X0,Y0,W,H=375,1270,440,170
up=[(95,228),(240,206),(400,186),(480,183),(600,196),(690,222),(780,227),(880,221),(1000,220),(1100,200),(1250,190),(1400,206),(1560,230),(1640,246)]
lo=[(1590,262),(1500,320),(1440,360),(1380,402),(1260,466),(1130,503),(1000,530),(860,537),(720,522),(620,505),(520,488),(430,452),(370,405),(310,352),(262,300),(236,256)]
m=Image.new('L',(W*Z,H*Z),0); ImageDraw.Draw(m).polygon(up+lo,fill=255); m=np.asarray(m.filter(ImageFilter.GaussianBlur(3)))/255.
def blur(a,r): return np.asarray(Image.fromarray((a*255).astype('u1')).filter(ImageFilter.GaussianBlur(r)))/255.
occ=np.clip(blur(m,16)*2-1,0,1)**.6                       # contact shade under the lips
yy,xx=np.mgrid[0:H*Z,0:W*Z]; fall=np.exp(-(np.clip(np.abs(xx-820)-235,0,None)/190.)**2)
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4); srgb=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,0,None)**(1/2.4)-.055)
def comp(face,teeth,out,tint):
    f=Image.open(face).convert('RGB'); big=f.crop((X0,Y0,X0+W,Y0+H)).resize((W*Z,H*Z),Image.LANCZOS); B=lin(np.asarray(big)/255.)
    t=np.asarray(Image.open(teeth).convert('RGBA').resize((W*Z,H*Z),Image.LANCZOS))/255.; a=t[...,3:]; T=lin(t[...,:3])*np.array(tint)
    cav=np.array([.022,.0045,.0045])*(.5+.6*np.clip((yy-180)/200,0,1))[...,None]
    I=T*a+cav*(1-a); I*= (fall*(.40+.60*occ))[...,None]
    R=I*m[...,None]+B*(1-m[...,None]); R=(np.clip(srgb(R),0,1)*255).astype('u1'); Image.fromarray(R).save(out+'_z.png'); return R
if __name__=='__main__':
    a=comp('then.png','mt_then.png','cm_then',(.80,.76,.70)); b=comp('now2.png','mt_now.png','cm_now',(.76,.69,.58)); Image.fromarray(np.vstack([a,b])).save('cm.png')
