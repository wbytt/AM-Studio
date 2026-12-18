import os,sys,ctypes as ct, ctypes.wintypes as wt, time, json, logging, traceback, shutil, threading, winreg
from pathlib import Path
BASE=Path(sys.executable).parent if getattr(sys,'frozen',False) else Path(__file__).resolve().parents[1]
DATA=Path(os.environ.get('LOCALAPPDATA',Path.home()))/'AM_Studio'
try:
    DATA.mkdir(exist_ok=True,parents=True)
    with (DATA/'.probe').open('w'):pass
    (DATA/'.probe').unlink()
except OSError:
    DATA=BASE/'AM_Studio_Data'
    DATA.mkdir(exist_ok=True,parents=True)
ASSETS=Path(getattr(sys,'_MEIPASS',BASE))
TEST='--self-test' in sys.argv
log=DATA/('self-test.log' if TEST else 'studio.log')
logging.basicConfig(filename=log,encoding='utf8',level=logging.INFO,format='%(asctime)s %(message)s',filemode='w')
user=ct.windll.user32
user.FindWindowW.restype=wt.HWND
user.MonitorFromPoint.restype=wt.HANDLE
user.MonitorFromPoint.argtypes=[wt.POINT,wt.DWORD]
user.GetMonitorInfoW.argtypes=[wt.HANDLE,ct.c_void_p]
user.SetWindowPos.argtypes=[wt.HWND,wt.HWND,ct.c_int,ct.c_int,ct.c_int,ct.c_int,wt.UINT]
user.GetWindowRect.argtypes=[wt.HWND,ct.POINTER(wt.RECT)]
user.SetForegroundWindow.argtypes=[wt.HWND]
class Monitor(ct.Structure):
    _fields_=[('size',wt.DWORD),('screen',wt.RECT),('work',wt.RECT),('flags',wt.DWORD)]

def monitor(x,y,work=True):
    info=Monitor();info.size=ct.sizeof(info)
    user.GetMonitorInfoW(user.MonitorFromPoint(wt.POINT(x,y),2),ct.byref(info))
    return info.work if work else info.screen

def rect():
    r=wt.RECT();user.GetWindowRect(hwnd,ct.byref(r))
    return [r.left,r.top,r.right-r.left,r.bottom-r.top]

def position(box):
    user.SetWindowPos(hwnd,-1,*map(int,box),0x10)

def layout():
    x,y,w,h=cfg['box']
    r=monitor(x+w//2,y+h//2,cfg['pip'])
    W,H=r.right-r.left,r.bottom-r.top
    if cfg['pip']:
        w=min(W,max(560,w));h=min(H,max(315,h))
        position([max(r.left,min(x,r.right-w)),max(r.top,min(y,r.bottom-h)),w,h])
    else:position([r.left,r.top,W,H])

def save():
    if TEST:return
    temp=DATA/'config.tmp'
    temp.write_text(json.dumps(cfg,ensure_ascii=False,indent=2),encoding='utf8')
    temp.replace(DATA/'config.json')

def hide_show():
    global hidden
    if hidden:
        hidden=False;e.hidden_mute=False;win.show();layout();user.SetForegroundWindow(hwnd)
    else:
        hidden=True;e.hidden_mute=cfg['auto'];win.hide()

def keys():
    global hotkey
    msg=wt.MSG()
    hotkey=bool(user.RegisterHotKey(None,1,0x4000,0x78))
    try:
        while not e.stop.wait(.025):
            if user.PeekMessageW(ct.byref(msg),None,0x312,0x312,1):hide_show()
    finally:
        if hotkey:user.UnregisterHotKey(None,1)

def quit_app():
    e.muted=True
    win.destroy()

class Bridge:
    def state(self,details=False):
        result=dict(port=e.port,source=e.source,mute=e.quiet,err=e.error,rf=e.rf,
                    pip=cfg['pip'],lock=cfg['lock'],hotkey=hotkey,auto=cfg['auto'],
                    pos=e.pos,length=e.length,paused=e.paused,track=e.path.name if e.path else '',
                    wave=list(e.samples))
        if details:result.update(ports=e.ports,devices=e.devices,files=[p.name for p in e.files],
                                 buf=e.buf,selected=e.selected,device=e.device)
        return result

    def action(self,k,v=None):
        if k=='tune':
            f,d=map(int,v)
            if 550<=f<=1600 and 0<=d<=100:e.f,e.d=f,d
        elif k=='source' and v in range(4):
            if v!=e.source:e.device='';e.error='';e.paused=False;e.source=v
        elif k=='mute':e.muted=bool(v)
        elif k=='play':e.paused=not e.paused
        elif k=='seek':e.seek=max(0,min(float(v),1))
        elif k=='file':e.choose(e.files[int(v)])
        elif k=='device':e.device=v
        elif k=='scan':e.scan.set()
        elif k=='port' and (not v or v in e.ports):e.selected=v;e.scan.set()
        elif k=='quit':daemon(quit_app)
        elif k=='hide':daemon(hide_show)
        elif k=='auto':cfg['auto']=bool(v);save()
        elif k=='pip':
            if cfg['pip']:cfg['box']=rect()
            cfg['pip']=not cfg['pip'];layout();save()
        elif k=='lock':
            cfg['lock']=not cfg['lock'];cfg['box']=rect();save()
        elif k=='drag' and cfg['pip'] and not cfg['lock']:
            point=wt.POINT();user.GetCursorPos(ct.byref(point))
            x,y,w,h=rect()
            while user.GetAsyncKeyState(1)&0x8000 and not e.stop.is_set():
                pt=wt.POINT();user.GetCursorPos(ct.byref(pt))
                dx,dy=pt.x-point.x,pt.y-point.y
                if v=='move':position([x+dx,y+dy,w,h])
                else:
                    width=max(560,w+dx if abs(dx)>abs(dy) else (h+dy)*16//9)
                    position([x,y,width,width*9//16])
                time.sleep(.012)
            cfg['box']=rect();layout()
        return True

def dropped(event):
    for item in event.get('dataTransfer',{}).get('files',[]):
        p=item.get('pywebviewFullPath')
        if p and Path(p).suffix.lower() in ('.wav','.mp3'):
            e.choose(p);break

def ready():
    global hwnd,tray
    hwnd=win.native.Handle.ToInt64()
    win.dom.document.events.drop += dropped
    e.start()
    daemon(keys)
    menu=pystray.Menu(pystray.MenuItem('显示 / 隐藏  F9',hide_show,default=True),
                      pystray.MenuItem('一键静音',lambda:setattr(e,'muted',True)),
                      pystray.MenuItem('重新扫描 ESP32',lambda:e.scan.set()),
                      pystray.MenuItem('退出',quit_app))
    tray=pystray.Icon('AM_Studio',Image.open(ASSETS/'studio.ico'),'AM Studio',menu)
    daemon(tray.run)
    layout()
    logging.info('WebView2 ready')
    if TEST:
        try:
            time.sleep(1.4)
            logging.info('UI %s',win.evaluate_js('document.querySelector(".status").textContent'))
            logging.info('Device count %d hotkey %s tray %s',len(e.devices),hotkey,tray.visible)
            logging.info('USB serial candidates %s',[p.device for p in __import__('serial.tools.list_ports',fromlist=['comports']).comports() if p.vid])
            e.path=ASSETS/'audio'/'Chimes.wav'
            win.evaluate_js('document.querySelectorAll("nav button")[1].click()')
            time.sleep(.8)
            logging.info('Sample duration %.2f position %.2f peak %d error %s',e.length,e.pos,max(e.samples),e.error)
            bridge=win.evaluate_js('window.studioReady===true')
            logging.info('Bridge %s',bridge)
            first=rect()
            Bridge().action('pip')
            logging.info('PIP %s fullscreen %s',first,rect())
            Bridge().action('pip')
            if bridge and e.pos>0 and max(e.samples)>127 and not e.error:
                logging.info('APP PASS')
            else:logging.error('APP FAIL')
        except Exception:logging.exception('APP FAIL')
        finally:win.destroy()

def runtime():
    for hive,root in [(winreg.HKEY_CURRENT_USER,'SOFTWARE'),(winreg.HKEY_LOCAL_MACHINE,'SOFTWARE/WOW6432Node'),(winreg.HKEY_LOCAL_MACHINE,'SOFTWARE')]:
        try:
            key=(root+'/Microsoft/EdgeUpdate/Clients/{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}').replace('/',chr(92))
            with winreg.OpenKey(hive,key) as h:
                if winreg.QueryValueEx(h,'pv')[0] not in ('','0.0.0.0'):return True
        except OSError:pass
    return False

def run():
    global cfg,e,win,tray,hidden,hotkey,webview,pystray,daemon,Image
    if not runtime():raise RuntimeError('缺少 Microsoft Edge WebView2 Runtime。请安装 Evergreen x64 后重试。')
    import webview,pystray
    from PIL import Image
    from engine import Engine,daemon
    hidden=TEST;hotkey=False;tray=None
    r=monitor(0,0)
    w=min(1120,int(r.right*.63));h=w*9//16
    cfg=dict(box=[r.right-w-32,r.bottom-h-32,w,h],pip=True,lock=False,auto=True)
    if not TEST:
        try:
            loaded=json.loads((DATA/'config.json').read_text(encoding='utf8'))
            if len(loaded['box'])==4 and all(type(i)==int for i in loaded['box']):cfg.update(loaded)
        except (ValueError,KeyError,TypeError,OSError):pass
    e=Engine(BASE/'audio');e.test=TEST
    demo=ASSETS/'audio'/'Chimes.wav'
    if demo not in e.files and not any(p.name=='Chimes.wav' for p in e.files):e.files.append(demo)
    if not e.path:e.path=demo
    win=webview.create_window('AM Studio',str(ASSETS/'app/ui/index.html'),js_api=Bridge(),
        width=820,height=462,min_size=(400,225),on_top=True,frameless=True,easy_drag=False,
        resizable=False,hidden=TEST,background_color='#efe6cf')
    win.events.loaded+=ready
    ct.windll.winmm.timeBeginPeriod(1)
    try:webview.start(gui='edgechromium',private_mode=False,storage_path=str(DATA/('check-view' if TEST else 'webview')))
    finally:
        e.close()
        if tray:tray.stop()
        ct.windll.winmm.timeEndPeriod(1)
        logging.info('closed')

if __name__=='__main__':
    try:
        ct.windll.kernel32.CreateMutexW.restype=wt.HANDLE
        mutex=ct.windll.kernel32.CreateMutexW(None,False,'AMStudioSixTest' if TEST else 'AMStudioSix')
        if ct.windll.kernel32.GetLastError()==183:
            if not TEST:user.MessageBoxW(None,'已运行，请按 F9 或使用托盘菜单。','AM Studio',64)
        else:run()
    except Exception as exc:
        logging.exception('startup')
        if not TEST:user.MessageBoxW(None,str(exc)+'\n'+str(log),'AM Studio',16)
        sys.exit(1)


