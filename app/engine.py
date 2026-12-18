import ctypes, time, math, threading, logging
from collections import deque
from pathlib import Path
import numpy as np
import soundfile as sf
import soxr
import serial
from serial.tools import list_ports

RATE = 10000
BLOCK = 100
ZERO = np.zeros(BLOCK, np.float32)
TONE = np.sin(np.arange(BLOCK)*np.pi/5).astype('f')
_original = np.fromstring

def compatible(data, dtype=float, count=-1, *, sep='', **kw):
    if sep == '' and not isinstance(data,str):
        return np.frombuffer(data,dtype=dtype,count=count)
    return _original(data,dtype=dtype,count=count,sep=sep,**kw)

np.fromstring = compatible

def pack(cmd, value=0):
    if cmd not in ('F','M','D','P') or not isinstance(value,int):
        raise ValueError(cmd)
    lo,hi={'F':(550,1600),'M':(0,2),'D':(0,100),'P':(0,0)}[cmd]
    if not lo<=value<=hi: raise ValueError(value)
    return bytes([255,ord(cmd),value>>8,value&255] if cmd=='F' else [255,ord(cmd),value,0])

def pcm(x):
    return np.rint(127+127*np.clip(np.nan_to_num(x),-1,1)).astype('u1').tobytes()

def convert(x, rate):
    x=np.asarray(x,dtype='f')
    if x.ndim==2: x=x.mean(axis=1)
    return soxr.resample(x, rate, RATE) if rate!=RATE else x

def daemon(fn,*args):
    th=threading.Thread(target=fn,args=args,daemon=True)
    th.start()
    return th

class Engine:
    def __init__(self,folder):
        self.folder=folder
        self.files=sorted(p for p in folder.glob('*') if p.suffix.lower() in ('.wav','.mp3'))
        self.path=self.files[0] if self.files else None
        self.f,self.d,self.source=1000,90,0
        self.muted=self.hidden_mute=self.paused=False
        self.selected=self.port=self.rf=self.error=self.device=''
        self.ports=[]; self.devices=[]; self.buf=[]
        self.pos=self.length=0
        self.seek=None
        self.capture=deque(maxlen=16)
        self.samples=bytes([127])*512
        self.stop=threading.Event()
        self.scan=threading.Event()
        self.queue=deque(maxlen=12)
        self.transport=None
        self.test=False

    @property
    def quiet(self):
        return self.muted or self.hidden_mute

    def start(self):
        daemon(self.wasapi)
        self.transport=daemon(self.link)
        daemon(self.render)

    def close(self):
        self.stop.set()
        if self.transport:self.transport.join(1.2)

    def choose(self,path):
        p=Path(path)
        if not p.is_file() or p.suffix.lower() not in ('.wav','.mp3'):return
        if p not in self.files:self.files.append(p)
        self.path=p;self.seek=0;self.paused=False;self.source=1

    def wasapi(self):
        ole=ctypes.windll.ole32
        hr=ole.CoInitialize(None)
        try:
            import soundcard as sc
            last=0
            while not self.stop.is_set():
                try:
                    if time.monotonic()-last>5:
                        devs=sc.all_microphones(include_loopback=True)
                        self.devices=[(m.id,m.name,m.isloopback) for m in devs]
                        last=time.monotonic()
                    src,device=self.source,self.device
                    if src<2 or self.quiet:
                        self.stop.wait(.1);continue
                    loop=src==2
                    matches=[m for m in devs if m.isloopback==loop]
                    mic=next((m for m in matches if m.id==device),None)
                    if mic is None:
                        default=sc.default_speaker() if loop else sc.default_microphone()
                        mic=next((m for m in matches if m.id==default.id),None)
                    if mic is None:raise RuntimeError('未找到录音设备')
                    conv=soxr.ResampleStream(48000,RATE,1,quality='LQ')
                    gain=1.
                    self.capture.clear()
                    with mic.recorder(samplerate=48000,blocksize=960) as rec:
                        self.error=''
                        while (src,device)==(self.source,self.device) and not self.quiet and not self.stop.is_set():
                            data=rec.record(numframes=960).mean(axis=1).astype('f')
                            if not loop:
                                rms=float(np.sqrt(np.mean(data*data)))
                                goal=min(8,.18/max(.01,rms))
                                gain+=(goal-gain)*(.25 if goal<gain else .025)
                                data=np.tanh(data*gain)
                            y=conv.resample_chunk(data)
                            if len(y):self.capture.append((src,y))
                except Exception as exc:
                    if self.source>=2:self.error='录音设备异常 '+str(exc)
                    last=0;self.stop.wait(1)
        except Exception as exc:self.error=str(exc)
        finally:
            if hr>=0:ole.CoUninitialize()

    def render(self):
        file=None; current=None; pending=np.empty(0,'f')
        prev=0.; key=None; deadline=time.perf_counter()
        while not self.stop.is_set():
            src=self.source
            state=(src,self.path,self.device,self.quiet,self.paused)
            x=ZERO.copy()
            try:
                if state!=key or self.seek is not None:
                    pending=np.empty(0,'f')
                    if src!=1:self.seek=None
                    if src==0 or (src==1 and not self.paused):self.error=''
                if src==0:x=TONE.copy()
                elif src==1 and not self.paused and not self.quiet:
                    if self.path is None:raise ValueError('请拖入 WAV 或 MP3')
                    if current!=self.path or file is None or self.seek is not None or state!=key:
                        if file:file.close()
                        file=sf.SoundFile(str(self.path))
                        if not len(file):raise ValueError('空音频')
                        if current!=self.path:self.pos=0
                        current=self.path
                        self.length=len(file)/file.samplerate
                        if self.seek is not None:self.pos=self.length*self.seek;self.seek=None
                        file.seek(min(len(file)-1,int(self.pos*file.samplerate)))
                        conv=soxr.ResampleStream(file.samplerate,RATE,1)
                    while len(pending)<BLOCK:
                        raw=file.read(4096,dtype='float32',always_2d=True)
                        end=file.tell()>=len(file)
                        pending=np.concatenate((pending,conv.resample_chunk(raw.mean(axis=1),last=end)))
                        if end:
                            file.seek(0);conv.clear()
                            if len(file)<32 and not len(pending):raise ValueError('音频太短')
                    x,pending=pending[:BLOCK].copy(),pending[BLOCK:]
                    self.pos=(self.pos+.01)%self.length
                elif src>=2 and not self.quiet:
                    while len(pending)<BLOCK and self.capture:
                        tag,y=self.capture.popleft()
                        if tag==src:pending=np.concatenate((pending,y))
                    n=min(BLOCK,len(pending));x[:n]=pending[:n];pending=pending[n:]
            except Exception as exc:
                self.error=str(exc);self.paused=True;self.seek=None
                logging.exception('decode')
            if state!=key:
                x[:50]=np.linspace(prev,x[49],50)
            key=state;prev=float(x[-1])
            self.samples=self.samples[BLOCK:]+pcm(x)
            self.queue.append((src,self.samples[-BLOCK:]))
            deadline+=.01
            now=time.perf_counter()
            if deadline<now-.04:deadline=now
            self.stop.wait(max(0,deadline-now))
        if file:file.close()

    def connect(self,name):
        p=serial.Serial(port=None,baudrate=921600,timeout=.08,write_timeout=.15)
        try:
            p.port=name;p.dtr=False;p.rts=False;p.open()
            for _ in range(9):
                if self.stop.is_set():break
                p.write(pack('P'))
                until=time.monotonic()+.19
                while time.monotonic()<until:
                    if p.readline().strip()==b'AM_STUDIO_READY':return p
        except (serial.SerialException,OSError):pass
        p.close()

    def link(self):
        p=None
        while not self.stop.is_set():
            try:
                self.scan.clear()
                ports=list(list_ports.comports())
                self.ports=[m.device for m in ports]
                candidates=[self.selected] if self.selected else [m.device for m in ports if m.vid in (0x1a86,0x10c4,0x0403,0x303a)]
                if self.test:candidates=[]
                for name in candidates:
                    if self.stop.is_set():break
                    p=self.connect(name)
                    if p:break
                if p:self.stream(p)
            except (OSError,serial.SerialException):logging.exception('serial')
            finally:
                if p:
                    try:p.write(pack('M',2));p.flush()
                    except Exception:pass
                    p.close();p=None
                self.port='';self.buf=[];self.rf=''
            self.scan.wait(.85)

    def stream(self,p):
        self.port=p.port
        p.write(pack('M',2))
        oldf=oldd=oldmode=oldsrc=None
        last=ping=time.monotonic()
        self.queue.clear()
        while not self.stop.is_set() and not self.scan.is_set():
            now=time.monotonic()
            if now-last>2.5:raise OSError('握手超时')
            if now-ping>1:
                p.write(pack('P'));ping=now
            if p.in_waiting:
                line=p.readline().decode('ascii','ignore').strip()
                if line.startswith('BUF '):
                    try:self.buf=list(map(int,line.split()[1:4]))
                    except ValueError:pass
                if line.startswith('RF '):self.rf=line
                if line=='AM_STUDIO_READY' or line.startswith('BUF '):last=now
            src=self.source
            mode=2 if self.quiet else (1 if src==0 else 0)
            if mode==2 and oldmode!=2:p.write(pack('M',2))
            if self.f!=oldf:
                oldf=self.f;p.write(pack('F',oldf))
            if self.d!=oldd:
                oldd=self.d;p.write(pack('D',oldd))
            if mode!=oldmode or src!=oldsrc:
                self.queue.clear()
                if mode!=2:p.write(pack('M',mode))
                oldmode,oldsrc=mode,src
            if self.queue:
                tag,data=self.queue.popleft()
                if mode==0 and tag==src:p.write(data)
            else:self.stop.wait(.002)

