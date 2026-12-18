#define MyAppName "AM Studio"
#define MyAppVersion "0.1.0"
#define MyAppPublisher "AM Studio"
#define MyAppExeName "AM_Studio.exe"

[Setup]
AppId={{F73F59AA-6A27-48A4-ABB1-EFD735ED8F56}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={autopf}\AM Studio
DisableDirPage=yes
DisableProgramGroupPage=yes
ArchitecturesAllowed=x64
ArchitecturesInstallIn64BitMode=x64
MinVersion=10.0
PrivilegesRequired=admin
OutputDir=..\release
OutputBaseFilename=AM_Studio_Setup_x64
SetupIconFile=studio.ico
UninstallDisplayIcon={app}\{#MyAppExeName}
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
SetupLogging=yes
CloseApplications=yes
RestartApplications=no
Uninstallable=yes

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"
Name: "chinesesimp"; MessagesFile: "compiler:Languages\ChineseSimplified.isl"

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Additional icons:"; Flags: unchecked

[Dirs]
Name: "{app}\audio"; Permissions: users-modify

[Files]
Source: "..\LICENSE"; DestDir: "{app}"; DestName: "LICENSE.txt"; Flags: ignoreversion
Source: "..\dist\AM_Studio\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\audio\Chimes.wav"; DestDir: "{app}\audio"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\tools\diagnostics\Check_PC.bat"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\tools\diagnostics\Check_PC.ps1"; DestDir: "{app}"; Flags: ignoreversion
Source: "START_HERE_Release.txt"; DestDir: "{app}"; DestName: "START_HERE.txt"; Flags: ignoreversion
Source: "..\redist\WebView2Bootstrapper.exe"; DestDir: "{tmp}"; Flags: dontcopy
Source: "..\redist\VC_redist.x64.exe"; DestDir: "{tmp}"; Flags: dontcopy

[Icons]
Name: "{autoprograms}\AM Studio"; Filename: "{app}\{#MyAppExeName}"; WorkingDir: "{app}"
Name: "{autodesktop}\AM Studio"; Filename: "{app}\{#MyAppExeName}"; WorkingDir: "{app}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "Launch AM Studio"; WorkingDir: "{app}"; Flags: nowait postinstall skipifsilent runasoriginaluser

[Code]
const
  WebView2ClientId = '{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}';
  Net48ReleaseMinimum = 528040;

function IsWebView2Installed: Boolean;
var
  Version: string;
  KeyPath: string;
begin
  Result := False;
  KeyPath := 'SOFTWARE\Microsoft\EdgeUpdate\Clients\' + WebView2ClientId;

  if IsWin64 then
    Result := RegQueryStringValue(HKLM64, KeyPath, 'pv', Version) and
      (Version <> '') and (Version <> '0.0.0.0');

  if not Result then
    Result := RegQueryStringValue(HKLM32, KeyPath, 'pv', Version) and
      (Version <> '') and (Version <> '0.0.0.0');

  if not Result then
    Result := RegQueryStringValue(HKCU, KeyPath, 'pv', Version) and
      (Version <> '') and (Version <> '0.0.0.0');
end;

function IsNet48Installed: Boolean;
var
  Release: Cardinal;
begin
  Result := False;
  if IsWin64 then
    Result := RegQueryDWordValue(
      HKLM64,
      'SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full',
      'Release',
      Release
    ) and (Release >= Net48ReleaseMinimum);
end;

function IsVCRedistInstalled: Boolean;
var
  Installed: Cardinal;
begin
  Result := False;
  if IsWin64 then
    Result := RegQueryDWordValue(
      HKLM64,
      'SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64',
      'Installed',
      Installed
    ) and (Installed = 1);
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  ResultCode: Integer;
  Attempt: Integer;
begin
  Result := '';

  if not IsWin64 then
  begin
    Result := 'AM Studio requires 64-bit Windows 10 or Windows 11.';
    Exit;
  end;

  if not IsNet48Installed then
  begin
    Result :=
      'Microsoft .NET Framework 4.8 or later is required.' + #13#10 + #13#10 +
      'Install it from the official Microsoft page, then run this setup again:' + #13#10 +
      'https://learn.microsoft.com/dotnet/framework/install/on-windows-10';
    Exit;
  end;

  if not IsVCRedistInstalled then
  begin
    WizardForm.StatusLabel.Caption := 'Installing Microsoft Visual C++ Runtime...';
    ExtractTemporaryFile('VC_redist.x64.exe');

    if not Exec(
      ExpandConstant('{tmp}\VC_redist.x64.exe'),
      '/install /quiet /norestart',
      '',
      SW_HIDE,
      ewWaitUntilTerminated,
      ResultCode
    ) then
    begin
      Result := 'Could not start the Microsoft Visual C++ Runtime installer.';
      Exit;
    end;

    if (ResultCode <> 0) and (ResultCode <> 1638) and (ResultCode <> 3010) then
    begin
      Result := 'Microsoft Visual C++ Runtime installation failed. Exit code: ' +
        IntToStr(ResultCode);
      Exit;
    end;

    if ResultCode = 3010 then
      NeedsRestart := True;
  end;

  if not IsWebView2Installed then
  begin
    WizardForm.StatusLabel.Caption := 'Installing Microsoft Edge WebView2 Runtime...';
    ExtractTemporaryFile('WebView2Bootstrapper.exe');

    if not Exec(
      ExpandConstant('{tmp}\WebView2Bootstrapper.exe'),
      '/silent /install',
      '',
      SW_HIDE,
      ewWaitUntilTerminated,
      ResultCode
    ) then
    begin
      Result :=
        'Could not start the WebView2 Runtime installer.' + #13#10 + #13#10 +
        'Install the Evergreen Runtime from Microsoft and run setup again:' + #13#10 +
        'https://developer.microsoft.com/microsoft-edge/webview2/';
      Exit;
    end;

    for Attempt := 1 to 30 do
    begin
      if IsWebView2Installed then
        Break;
      Sleep(1000);
    end;

    if not IsWebView2Installed then
    begin
      Result :=
        'WebView2 Runtime was not detected after the installer finished.' + #13#10 + #13#10 +
        'This can happen if the computer is offline or network policy blocks the download.' + #13#10 +
        'Install the Evergreen Standalone Installer (x64) from:' + #13#10 +
        'https://developer.microsoft.com/microsoft-edge/webview2/' + #13#10 + #13#10 +
        'Then run AM Studio setup again.';
      Exit;
    end;
  end;
end;
