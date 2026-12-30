#define Version "0.5.17"
[Setup]
AppId={{AD8B503A-F8A0-4920-B939-93C8954C13F2}
AppName=Codev
AppVersion={#Version}
AppPublisher=Codev
AppPublisherURL=https://github.com/pmhw/codev
AppUpdatesURL=https://github.com/pmhw/codev/releases
DefaultDirName={localappdata}\Programs\Codev
DisableDirPage=yes
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
OutputDir=..
OutputBaseFilename=Codev-{#Version}-Windows-x64-Setup
SetupIconFile=Codev.ico
UninstallDisplayIcon={app}\Codev.exe
WizardStyle=modern
Compression=lzma2/fast
SolidCompression=yes
CloseApplications=yes
RestartApplications=no
ChangesAssociations=yes
VersionInfoVersion={#Version}.0
[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"
[Files]
Source: "..\Codev.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\Codev-blue.ico"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\bootstrap.cjs"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\codex.cjs"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\README.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\settings.json"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\engine\*"; DestDir: "{app}\engine"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\languages\*"; DestDir: "{app}\languages"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\assistant\*"; DestDir: "{app}\assistant"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\codex-chat\*"; DestDir: "{app}\codex-chat"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\i18n\*"; DestDir: "{app}\i18n"; Flags: ignoreversion recursesubdirs createallsubdirs
[Icons]
Name: "{userprograms}\Codev"; Filename: "{app}\Codev.exe"; WorkingDir: "{app}"
Name: "{userdesktop}\Codev"; Filename: "{app}\Codev.exe"; WorkingDir: "{app}"; Tasks: desktopicon
[UninstallRun]
Filename: "{app}\Codev.exe"; Parameters: "--unregister-files"; Flags: runhidden waituntilterminated; RunOnceId: "CodevRemoveFileTypes"
[Run]
Filename: "{app}\Codev.exe"; Parameters: "--register-files"; Flags: runhidden waituntilterminated
Filename: "{app}\Codev.exe"; Description: "{cm:LaunchProgram,Codev}"; Flags: nowait postinstall skipifsilent
[Code]
procedure CurStepChanged(CurStep: TSetupStep);
var
  Status: Integer;
begin
  if CurStep = ssPostInstall then
  begin
    if not Exec(ExpandConstant('{app}\Codev.exe'), '--setup', ExpandConstant('{app}'), SW_HIDE, ewWaitUntilTerminated, Status) or (Status <> 0) then
      RaiseException('Codev setup failed. See ' + ExpandConstant('{localappdata}\Codev\startup.log'));
  end;
end;
