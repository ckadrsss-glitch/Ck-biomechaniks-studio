"""Parking metaphor: 14 cars on a U-shaped arch, barriers move in, cars keep their size and never overlap (checked by SAT)."""
import numpy as np
CX,CY,R,LS=540.,890.,290.,310.; W,L=88.,190.; GAP=6      # inner kerb: half circle + straights; car box incl. mirrors
TOT=np.pi*R+2*LS; N=14; LOSS=205.
def curve(s):
    """s from the left end; returns point on the kerb, outward normal"""
    if s<LS: return np.array([CX-R,CY-LS+s]),np.array([-1.,0])
    if s>TOT-LS: return np.array([CX+R,CY-(s-(TOT-LS))]),np.array([1.,0])
    a=(s-LS)/R; n=np.array([-np.cos(a),np.sin(a)]); return np.array([CX,CY])+R*n,n
def box(c,th,w=W,l=L):
    u=np.array([np.cos(th),np.sin(th)]); v=np.array([-u[1],u[0]]); return np.array([c+u*l/2+v*w/2,c+u*l/2-v*w/2,c-u*l/2-v*w/2,c-u*l/2+v*w/2])
def sat(A,B):
    """minimum translation vector pushing A away from B (0 if apart)"""
    best=1e9;m=None
    for P in(A,B):
        for i in(0,1):
            e=P[i+1]-P[i]; n=np.array([-e[1],e[0]])/np.hypot(*e); a=A@n;b=B@n; o=min(a.max(),b.max())-max(a.min(),b.min())
            if o<=0: return None
            if o<best: best=o;m=n if a.mean()>b.mean() else -n
    return best*m
def lay(s,r): p,n=curve(s); return p+n*(L/2+8+r),np.arctan2(n[1],n[0])
BR=np.array([0,0,0,0,0,-3,10,-4,14,0,0,0,0,0.])         # who steps out first - same order of front cars as the crowded incisors
BT=np.radians([0,0,0,0,0,3,-5,6,-6,0,0,0,0,0])
def solve(M=26):
    K=[]; C=np.zeros((N,2)); T=np.zeros(N)
    for i in range(N): C[i],T[i]=lay((i+.5)*TOT/N,0)
    for m in range(M):
        u=m/(M-1); lo=LOSS*u; av=TOT-2*lo; tg=[lay(lo+(i+.5)*av/N,BR[i]*u*3) for i in range(N)]
        for it in range(260):
            k=.05 if it<150 else .0
            for i in range(N):
                st=k*(3 if i<4 or i>9 else 1); C[i]+=st*(tg[i][0]-C[i]); d=tg[i][1]+BT[i]*u-T[i]; T[i]+=st*np.arctan2(np.sin(d),np.cos(d))
            mv=0; B=[box(C[i],T[i],W+GAP,L+GAP) for i in range(N)]
            for i in range(N):
                for j in range(i+1,min(N,i+4)):
                    v=sat(B[i],B[j])
                    if v is None: continue
                    mv=max(mv,np.hypot(*v)); wi,wj=(.5,.5) if 4<=i and j<=9 else ((.25,.75) if i<4 else (.75,.25)); C[i]+=v*wi;C[j]-=v*wj
                    # contact torque
                    for q,sg,w_ in((i,1,wi),(j,-1,wj)):
                        P=B[j if q==i else i]; f=P[np.argmin(((P-C[q])**2).sum(1))]-C[q]; T[q]+=np.clip(w_*sg*(f[0]*v[1]-f[1]*v[0])/9000,-.01,.01)
                    B[i]=box(C[i],T[i],W+GAP,L+GAP);B[j]=box(C[j],T[j],W+GAP,L+GAP)
                pk,n=curve(lo+(i+.5)*av/N); d=((box(C[i],T[i])-pk)@n).min()
                if d<4: C[i]+=n*(4-d); mv=max(mv,4-d); B[i]=box(C[i],T[i],W+GAP,L+GAP)
            if it>160 and mv<.05: break
        K.append((C.copy(),T.copy()))
    return np.array([k[0] for k in K]),np.array([k[1] for k in K])
def path(P0,T0,P1,T1,a,b,c,M=41):
    """direct path between the two layouts: step outwards first, slide along the kerb later"""
    n=np.array([np.cos(T0),np.sin(T0)]).T; t=np.array([-n[:,1],n[:,0]]).T; D=P1-P0; dn=(D*n).sum(1)[:,None]*n; dt=(D*t).sum(1)[:,None]*t
    us=np.linspace(0,1,M); return np.array([P0+dn*u**a+dt*u**b for u in us]),np.array([T0+(T1-T0)*u**c for u in us])
def worst(P,T):
    w=0
    for p,t in zip(P,T):
        B=[box(p[i],t[i]) for i in range(N)]
        for x in range(N):
            for y in range(x+1,min(N,x+4)):
                v=sat(B[x],B[y]); w=max(w,0 if v is None else np.hypot(*v))
    return w
if __name__=='__main__':
    P,T=solve(); T=np.unwrap(T,axis=0); r=[]
    for a in(.4,.6,.8,1):
        for b in(1,1.4,1.8):
            for c in(.7,1,1.5): p,t=path(P[0],T[0],P[-1],T[-1],a,b,c); r.append((round(worst(p,t),2),a,b,c))
    r.sort(); print(r[:5]); _,a,b,c=r[0]; p,t=path(P[0],T[0],P[-1],T[-1],a,b,c,151); print('worst of 151',worst(p,t)); np.savez('park.npz',P=p,T=t)
