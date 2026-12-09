import numpy as np, cv2, json
from scipy.ndimage import gaussian_filter, map_coordinates
from pathlib import Path
# Numerical single scattering in a spherical Earth atmosphere; artistic exposure calibration.
# RGB wavelengths: representative Rayleigh and aerosol coefficients, metres.
R=6371000.; A=100000.; Hr=8000.; Hm=1200.
bR=np.array([5.8,13.5,33.1])*1e-6; bM=np.array([3.6,3.6,3.6])*1e-6
presets=[('Afternoon',[-.62,.50,-.61],.34,3.1),('Golden hour',[-.72,.22,-.66],.31,3.7),('Midday',[.30,.90,-.30],.22,2.8),('Overcast',[-.35,.78,-.30],.88,2.5)]
W,H=1024,512
u=(np.arange(W)+.5)/W; v=(np.arange(H)+.5)/H
phi=(u-.5)*2*np.pi; theta=(.5-v)*np.pi
x=np.cos(theta[:,None])*np.cos(phi[None,:]);z=np.cos(theta[:,None])*np.sin(phi[None,:]);y=np.broadcast_to(np.sin(theta[:,None]),x.shape)
# Positive hemisphere evaluated with small horizon clamp; below horizon is ground radiance.
yc=np.maximum(y,.003); norm=np.sqrt(x*x+yc*yc+z*z); d=np.stack((x/norm,yc/norm,z/norm),axis=-1)
origin=np.array([0,R+25,0]); rng=np.random.default_rng(148)
# Continuous spherical cloud noise using plane intersection; multi-octave coverage and self-shading.
noise=rng.random((256,256)); noise=gaussian_filter(noise,1.0,mode='wrap');noise=(noise-noise.mean())/noise.std()
def field(px,pz):
 return sum(a*map_coordinates(noise,[pz*f,px*f],order=1,mode='grid-wrap') for a,f in [(0.56,.50),(.27,1.03),(.12,2.12),(.05,4.4)])
def sstep(a,b,t):
 t=np.clip((t-a)/(b-a),0,1);return t*t*(3-2*t)
def pathlen(p,dir):
 dot=np.sum(p*dir,axis=-1);return -dot+np.sqrt(np.maximum(0,dot*dot+(R+A)**2-np.sum(p*p,axis=-1)))
report=[]
for i,(name,sv,coverage,energy) in enumerate(presets):
 sun=np.array(sv);sun/=np.linalg.norm(sun); mu=np.sum(d*sun,axis=-1);g=.76
 pr=3/(16*np.pi)*(1+mu*mu);pm=3/(8*np.pi)*((1-g*g)*(1+mu*mu))/((2+g*g)*np.maximum(1+g*g-2*g*mu,1e-4)**1.5)
 length=pathlen(origin,d); step=length/20; odR=np.zeros_like(y);odM=np.zeros_like(y);sr=np.zeros((*y.shape,3));sm=sr.copy()
 for k in range(20):
  p=origin+d*((k+.5)*step)[...,None]; h=np.linalg.norm(p,axis=-1)-R; r=np.exp(-np.maximum(0,h)/Hr)*step;m=np.exp(-np.maximum(0,h)/Hm)*step
  odR+=r;odM+=m;sl=pathlen(p,sun)/8;sR=np.zeros_like(y);sM=np.zeros_like(y)
  for j in range(8):
   ph=np.linalg.norm(p+sun*((j+.5)*sl)[...,None],axis=-1)-R;sR+=np.exp(-np.maximum(0,ph)/Hr)*sl;sM+=np.exp(-np.maximum(0,ph)/Hm)*sl
  tr=np.exp(-(odR+sR)[...,None]*bR-(odM+sM)[...,None]*bM*1.1);sr+=tr*r[...,None];sm+=tr*m[...,None]
 sky=(sr*bR*pr[...,None]+sm*bM*pm[...,None])*18.
 # cloud plane at 1.8 km: world direction fixes the same cloud positions in reflection and sky.
 px=x/np.maximum(y,.055)*12;pz=z/np.maximum(y,.055)*12;f=field(px+24,pz+37);threshold=.35-coverage*.85
 mask=sstep(threshold,threshold+.50,f)*sstep(.015,.14,y)
 if i==3:mask=np.maximum(mask,sstep(0,.20,y)*.77)
 lit=sstep(-.25,.4,field(px+24+sun[0]*1.4,pz+37+sun[2]*1.4)-f+.08)
 cloud=(np.array([.24,.30,.39])[None,None,:]*(1-lit[...,None])+np.array([2.8,2.65,2.43])[None,None,:]*lit[...,None]);cloud*=1 if i!=3 else .65
 if i==1:cloud*=np.array([1,.80,.63])
 sky=sky*(1-mask[...,None])+cloud*mask[...,None]
 # ambient ground contribution for reflections, smoothly blended at horizon.
 ground=np.array([.13,.15,.115])*(.8 if i==3 else 1.0); blend=sstep(-.10,.015,y);sky=sky*blend[...,None]+ground*(1-blend[...,None]);sky=np.maximum(sky,0.001)
 env=sky.copy(); visible=sky.copy();
 if i!=3:
  # finite, anti-aliased solar disc; kept out of IBL to avoid double-counting direct sun.
  ang=np.arccos(np.clip(mu,-1,1));disc=1-sstep(.004,.009,ang);visible+=disc[...,None]*np.array([32,27,20])*(1-mask[...,None]);
 assert np.isfinite(visible).all() and visible.max()>0
 for kind,im in [('sky',visible),('env',cv2.resize(env,(512,256),interpolation=cv2.INTER_AREA))]:
  path=f'assets/v12-{kind}-{i}.hdr';assert cv2.imwrite(path,im[...,::-1].astype(np.float32));report.append({'preset':name,'kind':kind,'size':list(im.shape[:2][::-1]),'maxRadiance':float(im.max()),'bytes':Path(path).stat().st_size})
 print(name, 'baked',flush=True)
Path('V12_SKY_RESULTS.json').write_text(json.dumps(report,indent=2))
