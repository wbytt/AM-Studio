from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
import numpy as np
import soundfile as sf
from PIL import Image, ImageDraw
(ROOT/'audio').mkdir(exist_ok=True)
rate=32000
out=np.zeros(rate*24)
for i,n in enumerate([0,4,7,12,11,7,4,2,5,9,12,16,14,12,9,7,4,7,11,14,16,14,11,7,5,9,12,14,11,7,4,2,
                      0,7,12,16,19,16,14,12,9,12,16,21,19,16,12,9,7,11,14,19,16,14,11,7,5,9,14,12,7,4,0,0]):
    start=int(i*.375*rate)
    t=np.arange(min(rate*2,len(out)-start))/rate
    a=2*np.pi*261.626*2**(n/12)*t
    out[start:start+len(t)]+=(1-np.exp(-320*t))*np.exp(-3.8*t)*(np.sin(a)+.35*np.sin(2*a)*np.exp(-3*t)+.14*np.sin(3.01*a)*np.exp(-8*t)+.24*np.sin(a/2))
out[-6400:]*=np.linspace(1,0,6400)
sf.write(str(ROOT/'audio'/'Chimes.wav'),out*.89/np.max(abs(out)),rate,subtype='PCM_16')
im=Image.new('RGBA',(256,256));g=ImageDraw.Draw(im)
g.rounded_rectangle((4,4,252,252),48,'#422e23')
g.rounded_rectangle((17,17,239,239),38,'#faeac9')
g.line((38,128,218,128),'#a53518',14)
g.polygon([(79,60),(178,128),(79,196)],fill='#a53518')
g.line((178,60,178,196),'#a53518',14)
im.save(ROOT/'packaging'/'studio.ico')
