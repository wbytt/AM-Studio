# -*- mode: python ; coding: utf-8 -*-
# Production ONEDIR build. Keep the debug spec separate.
from pathlib import Path
from PyInstaller.utils.hooks import collect_all

ROOT = Path(SPECPATH).resolve().parent

datas = [
    (str(ROOT / 'LICENSE'), '.'),
    (str(ROOT / 'app/ui'), 'app/ui'),
    (str(ROOT / 'audio/Chimes.wav'), 'audio'),
    (str(ROOT / 'packaging/studio.ico'), '.'),
]
binaries = []
hidden = [
    '_cffi_backend',
    'clr',
    'pystray._win32',
    'webview.platforms.edgechromium',
    'webview.platforms.winforms',
    'PIL.Image',
    'PIL.IcoImagePlugin',
    'PIL.PngImagePlugin',
    'soundcard.mediafoundation',
    'serial.tools.list_ports_windows',
]

for pkg in [
    'soundcard',
    'webview',
    'pythonnet',
    'clr_loader',
    'soxr',
    '_soundfile_data',
    'cffi',
    'pystray',
]:
    package_datas, package_binaries, package_hidden = collect_all(pkg)
    datas += package_datas
    binaries += package_binaries
    hidden += package_hidden

a = Analysis(
    [str(ROOT / 'app/main.py')],
    pathex=[str(ROOT / 'app')],
    binaries=binaries,
    datas=datas,
    hiddenimports=hidden,
    excludes=[
        'tkinter',
        'PyQt5',
        'PySide6',
        'gi',
        'webview.platforms.qt',
        'webview.platforms.gtk',
    ],
)

pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name='AM_Studio',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    console=False,
    icon=str(ROOT / 'packaging/studio.ico'),
)

coll = COLLECT(
    exe,
    a.binaries,
    a.datas,
    strip=False,
    upx=False,
    name='AM_Studio',
)
