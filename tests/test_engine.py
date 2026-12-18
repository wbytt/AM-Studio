import sys,unittest,time,threading
from unittest.mock import patch
from pathlib import Path
from types import SimpleNamespace
import numpy as np
import soundfile as sf
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'app'))
from engine import Engine,pack,pcm,convert,RATE

class FakeSerial:
    def __init__(self,*args,**kwargs):
        self.frames=[];self.port='COM99';self.closed=False
    def open(self):pass
    def close(self):self.closed=True
    def flush(self):pass
    def write(self,x):self.frames.append(x)
    def readline(self):return b'AM_STUDIO_READY\n'
    @property
    def in_waiting(self):return 0

class Checks(unittest.TestCase):
    def test_commands(self):
        self.assertEqual(pack('F',1000),b'\xffF\x03\xe8')
        self.assertEqual(pack('F',1023),b'\xffF\x03\xff')
        self.assertEqual(pack('D',90),b'\xffDZ\0')
        self.assertEqual(pack('M',2),b'\xffM\2\0')
        self.assertEqual(pack('P'),b'\xffP\0\0')
        for cmd,v in [('M',3),('D',101),('D',-1),('F',549),('F',1601),('P',1)]:
            with self.assertRaises(ValueError):pack(cmd,v)

    def test_limits(self):
        self.assertEqual(list(pcm(np.array([-2,-1,0,1,3,np.nan]))),[0,0,127,254,254,127])
        self.assertNotIn(255,pcm(np.linspace(-4,4,100000)))
        self.assertEqual(np.fromstring(b'abc',dtype='u1').tolist(),[97,98,99])
        self.assertEqual(np.fromstring('1,2',sep=',').tolist(),[1,2])

    def test_sampling(self):
        for rate in (32000,44100,48000,10000):
            x=np.sin(np.arange(rate)*2*np.pi*1000/rate)
            y=convert(np.column_stack((x,x)),rate)
            self.assertEqual(len(y),RATE)
            self.assertEqual(np.abs(np.fft.rfft(y)).argmax(),1000)
        x=np.sin(np.arange(48000)*np.pi/3)
        self.assertLess(np.std(convert(x,48000)[100:-100]),.001)

    def test_demo(self):
        e=Engine(ROOT/'audio')
        e.choose(ROOT/'audio'/'Chimes.wav')
        e.seek=.998
        th=threading.Thread(target=e.render,daemon=True);th.start()
        try:
            time.sleep(.25)
            self.assertFalse(e.error)
            self.assertLess(e.pos,1)
            self.assertGreater(max(e.samples),127)
            self.assertNotIn(255,e.samples)
        finally:e.stop.set();th.join(1)

    def test_reconnect(self):
        e=Engine(ROOT/'audio')
        ports=[]
        def create(**kwargs):
            p=FakeSerial();ports.append(p);return p
        with patch('engine.serial.Serial',create),patch('engine.list_ports.comports',return_value=[SimpleNamespace(device='COM99',vid=0x1a86)]):
            e.transport=threading.Thread(target=e.link,daemon=True);e.transport.start()
            try:
                time.sleep(.08)
                self.assertEqual(e.port,'COM99')
                self.assertIn(pack('P'),ports[0].frames)
                self.assertIn(pack('M',1),ports[0].frames)
                e.source=1;time.sleep(.05)
                e.queue.append((1,b'X'*100));time.sleep(.05)
                self.assertIn(b'X'*100,ports[0].frames)
                e.muted=True;time.sleep(.05)
                self.assertEqual(ports[0].frames[-1],pack('M',2))
                e.scan.set();time.sleep(.1)
                self.assertTrue(ports[0].closed)
                self.assertGreaterEqual(len(ports),2)
                self.assertNotIn(pack('M',1),ports[1].frames)
            finally:e.close()

    def test_offline(self):
        for target in ['app/ui','design/prototypes']:
            for path in (ROOT/target).iterdir():
                if path.suffix in ('.html','.css','.js'):
                    self.assertNotRegex(path.read_text(encoding='utf-8-sig'),r'(?i)https?://')

