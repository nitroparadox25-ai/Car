from PIL import Image,ImageDraw
import json,os,math
from pathlib import Path
root=Path(__file__).parent; (root/'assets/liveries').mkdir(exist_ok=True)
cars=['supercharged-street-machine','widebody-drift-coupe','soft-top-4x4','wedge-supercar','crew-cab-pickup','super-saloon']
palettes=[['#11151b','#b61926','#ff6321','#e8b75a','#eeeeea'],['#48207c','#0e1624','#e1f331','#ee51a8','#f5f3fa'],['#bd4917','#223629','#c8b28a','#f7e0b0','#171d20'],['#c2c8cf','#172544','#ffbd25','#de383a','#f2f6ff'],['#591926','#15242c','#e0852b','#d7d1bb','#eae8e3'],['#135d48','#162a36','#29c4b6','#e4b52b','#f3f5f1']]
names=['Midnight pursuit','Neon circuit','Inferno','Heritage rally','Velocity strike']; rows={}
for carIndex,(car,p) in enumerate(zip(cars,palettes)):
 rows[car]=[]
 for k,name in enumerate(names):
  W,H=1024,512; base,accent,accent2,pale,white=[p[1],p[0],p[2],p[3],p[4]] if k==0 else ([p[0],p[1],p[2],p[3],p[4]] if k in (1,4) else ([['#15191f','#e43a19','#ffbf35','#ffedaa','#f7f2eb'],['#1c112e','#dd29a8','#ff8ad0','#ffd9ff','#f7f2eb'],['#171d19','#d94814','#f4ac46','#ffebbc','#f7f2eb'],['#151d2d','#2763d9','#83ddff','#dbefff','#f7f2eb'],['#251318','#df2828','#ff9643','#ffdfbd','#f7f2eb'],['#102b23','#13a889','#97f9bd','#e8ffd4','#f7f2eb']][carIndex] if k==2 else [p[3],p[0],p[2],p[1],p[4]]))
  im=Image.new('RGB',(W,H),base);d=ImageDraw.Draw(im)
  # continuous wrap: side bands centered at 1/4,3/4; roof at 1/2.
  for cy in (128,384):
   if k==0:
    d.polygon([(0,cy+58),(210,cy+58),(650,cy-50),(1024,cy-50),(1024,cy-18),(680,cy-18),(245,cy+90),(0,cy+90)],fill=accent)
    d.line([(0,cy+44),(200,cy+44),(640,cy-64),(1024,cy-64)],fill=white,width=8)
    d.line([(0,cy+95),(245,cy+95),(690,cy-11),(1024,cy-11)],fill=accent2,width=5)
   elif k==1:
    for i in range(6):
     x=100+i*115; d.polygon([(x,cy+85),(x+155,cy-75),(x+205,cy-75),(x+50,cy+85)],fill=accent if i%2 else accent2)
    d.line([(0,cy+92),(1024,cy+92)],fill=white,width=5)
   elif k==2:
    # layered asymmetric flame tongues emerging from the front (+Z)
    for n in range(5):
     y=cy-62+n*28; pts=[(1024,y-20),(820,y-25),(725,y-10),(620,y-27),(550,y-8),((300+carIndex*24)+n*27,y+6),(590,y+22),(690,y+8),(800,y+28),(1024,y+25)]
     d.polygon(pts,fill=accent);d.polygon([(1024,y-9),(805,y-8),(715,y+3),((550+carIndex*19)+n*30,y+7),(790,y+17),(1024,y+13)],fill=accent2)
   elif k==3:
    d.rectangle((0,cy-22,1024,cy+22),fill=accent);d.rectangle((0,cy-5,1024,cy+5),fill=accent2)
    d.ellipse((435,cy-52,565,cy+52),fill=white,outline=accent,width=6);d.rectangle((488,cy-33,502,cy+33),fill=accent);d.rectangle((515,cy-33,529,cy+33),fill=accent)
   else:
    d.polygon([(0,cy+90),(400,cy+72),(610,cy-90),(1024,cy-90),(1024,cy-48),(645,cy-48),(425,cy+100),(0,cy+100)],fill=accent)
    d.line([(0,cy+70),(380,cy+55),(595,cy-108),(1024,cy-108)],fill=accent2,width=12)
  # central roof / hood stripe
  if k in (0,3,4):
   d.rectangle((0,244,W,251),fill=accent2);d.rectangle((0,261,W,268),fill=accent2)
  elif k==1:d.rectangle((0,250,W,262),fill=accent2)
  elif k==2:d.polygon([(1024,225),(660,242),(450,256),(660,270),(1024,287)],fill=accent)
  file=f'{car}-{k+1}.webp';im.save(root/'assets/liveries'/file,quality=96,method=4)
  rows[car].append({'name':name,'file':'assets/liveries/'+file,'colors':[base,accent,accent2]})
(root/'liveries.json').write_text(json.dumps(rows,indent=2))
