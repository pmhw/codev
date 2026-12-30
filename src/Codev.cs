using System;
using System.Diagnostics;
using System.Drawing;
using System.Windows.Forms;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Globalization;
using System.Text;
using System.Collections.Generic;

[assembly: System.Reflection.AssemblyVersion("0.5.17.0")]
[assembly: System.Reflection.AssemblyProduct("Codev")]
class Codev : Form {
 [DllImport("user32.dll", SetLastError=true)] static extern bool RegisterHotKey(IntPtr h,int id,uint mods,uint key);
 [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr h,int id);
 [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out int pid);
 [DllImport("kernel32.dll")] static extern ushort GetUserDefaultUILanguage();
 static string root=AppDomain.CurrentDomain.BaseDirectory;
 static string profile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Codev");
 static string engine=Path.Combine(root,"engine","VSCodium.exe");
 static string pref=Path.Combine(profile,"shortcut.txt");
 static string Q(string s){return "\""+s+"\"";}
 static string Locale(string name){
  name=name.ToLowerInvariant();
  if(name.StartsWith("zh"))return name.Contains("tw")||name.Contains("hk")||name.Contains("mo")||name.Contains("hant")?"zh-tw":"zh-cn";
  string l=name.Split('-')[0];
  if(l=="pt")return "pt-br";
  return "|ja|ko|de|fr|es|it|ru|en|".Contains("|"+l+"|")?l:"en";
 }
 static string Lang(){try{return Locale(CultureInfo.GetCultureInfo(GetUserDefaultUILanguage()).Name);}catch(CultureNotFoundException){return Locale(CultureInfo.CurrentUICulture.Name);}}
 static string[] labels;
 static void LoadLabels(){
  string file=Path.Combine(root,"i18n",Lang()+".txt");
  if(!File.Exists(file))file=Path.Combine(root,"i18n","en.txt");
  labels=File.ReadAllLines(file,Encoding.UTF8);
  if(labels.Length<11)throw new InvalidDataException(file);
 }
 static void Log(string text){
  try{File.AppendAllText(Path.Combine(profile,"startup.log"),DateTime.Now.ToString("s")+"  "+text+Environment.NewLine,Encoding.UTF8);}catch{}
 }
 static bool setupOnly;
 static void Failure(Exception error){
  Log(error.ToString());
  if(!setupOnly)MessageBox.Show((Lang().StartsWith("zh")?"Codev 启动失败。请使用完整的 Windows 安装包重新安装。":"Codev could not start. Reinstall using the complete Windows installer.")+
   Environment.NewLine+error.Message+Environment.NewLine+Path.Combine(profile,"startup.log"),"Codev",MessageBoxButtons.OK,MessageBoxIcon.Error);
 }
 static Process StartEditor(string args){
  var info=new ProcessStartInfo(engine,args){UseShellExecute=false,WorkingDirectory=root};
  info.EnvironmentVariables.Remove("ELECTRON_RUN_AS_NODE");
  var process=Process.Start(info);
  Log("Editor started, PID="+process.Id);
  var watch=new Thread(delegate(){
   try{
    if(process.WaitForExit(15000)){
     int code=process.ExitCode;
     Log("Early editor exit: "+code);
     if(code!=0)Failure(new Exception("Editor exit 0x"+code.ToString("X8")));
    }
   }catch(Exception ex){Log(ex.Message);}
  });
  watch.IsBackground=true;watch.Start();
  return process;
 }
 static bool CodexFocused(){
  try{
   int pid;GetWindowThreadProcessId(GetForegroundWindow(),out pid);
   using(var proc=Process.GetProcessById(pid)){
    string name=proc.ProcessName.ToLowerInvariant();
    return name=="codex"||name=="chatgpt";
   }
  }catch{return false;}
 }
 static List<string[]> ReadThreads(){
  var rows=new List<string[]>();
  try{
   var info=new ProcessStartInfo(engine,"--no-warnings "+Q(Path.Combine(root,"codex.cjs"))){UseShellExecute=false,RedirectStandardOutput=true,CreateNoWindow=true,StandardOutputEncoding=Encoding.UTF8,WorkingDirectory=root};
   info.EnvironmentVariables["ELECTRON_RUN_AS_NODE"]="1";
   using(var p=Process.Start(info)){
    var result=p.StandardOutput.ReadToEndAsync();
    if(!p.WaitForExit(4500)){p.Kill();return rows;}
    foreach(string s in result.Result.Split('\n')){
     var a=s.TrimEnd('\r').Split('\t');
     if(a.Length>=3&&a[1].Length>2&&a[1][1]==':'&&a[1].IndexOf('"')<0)rows.Add(a);
    }
   }
  }catch{}
  return rows;
 }
 static string Choose(List<string[]> rows){
  using(var f=new Form{Text=labels[1],Width=820,Height=390,StartPosition=FormStartPosition.CenterScreen,TopMost=true,Font=SystemFonts.MessageBoxFont}){
   var list=new ListView{Dock=DockStyle.Fill,View=View.Details,FullRowSelect=true,MultiSelect=false,HideSelection=false};
   list.Columns.Add(labels[6],265);list.Columns.Add(labels[7],520);
   var open=new Button{Text=labels[8],Dock=DockStyle.Bottom,Height=40};
   var browse=new Button{Text=labels[9],Dock=DockStyle.Bottom,Height=34};
   foreach(var row in rows)list.Items.Add(new ListViewItem(new[]{(row[0]=="1"?"●  ":"")+row[2],row[1]}));
   string path=null;
   EventHandler accept=delegate{if(list.SelectedItems.Count>0){path=list.SelectedItems[0].SubItems[1].Text;if(Directory.Exists(path))f.Close();else MessageBox.Show(labels[10],"Codev");}};
   list.DoubleClick+=accept;open.Click+=accept;
   browse.Click+=delegate{using(var d=new FolderBrowserDialog()){if(d.ShowDialog()==DialogResult.OK){path=d.SelectedPath;f.Close();}}};
   f.Controls.Add(list);f.Controls.Add(open);f.Controls.Add(browse);f.AcceptButton=open;
   if(list.Items.Count>0){list.Items[0].Selected=true;foreach(ListViewItem i in list.Items)if(i.Text.StartsWith("●")){i.Selected=true;i.EnsureVisible();}}
   f.ShowDialog();return path;
  }
 }
 [DllImport("user32.dll")] static extern IntPtr GetSystemMenu(IntPtr h,bool reset);
 [DllImport("user32.dll")] static extern uint GetMenuState(IntPtr menu,uint id,uint flags);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern bool InsertMenu(IntPtr menu,uint before,uint flags,UIntPtr id,string caption);
 static int RegisterWindowMenu(string arg){
  long handle;
  if(!long.TryParse(arg,out handle))return 1;
  IntPtr h=new IntPtr(handle);
  int pid;GetWindowThreadProcessId(h,out pid);
  using(var p=Process.GetProcessById(pid)){
   if(!String.Equals(p.MainModule.FileName,engine,StringComparison.OrdinalIgnoreCase))return 1;
  }
  IntPtr menu=GetSystemMenu(h,false);
  const uint history=0x1D70;
  if(menu==IntPtr.Zero)return 1;
  if(GetMenuState(menu,history,0)!=uint.MaxValue)return 0;
  string caption=Lang()=="zh-cn"?"还原历史窗口(&H)…":Lang()=="zh-tw"?"還原歷史視窗(&H)…":"Restore &History Window…";
  return InsertMenu(menu,0xF060,0,new UIntPtr(history),caption)?0:1;
 }
 delegate bool EnumCallback(IntPtr h,IntPtr data);
 [DllImport("user32.dll")] static extern bool EnumWindows(EnumCallback callback,IntPtr data);
 [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
 [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
 [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr h,int n);
 [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h,StringBuilder sb,int n);
 static IntPtr FindEditor(string path){
  string name=path==null?null:new DirectoryInfo(path).Name;
  List<IntPtr> hits=new List<IntPtr>();
  EnumWindows(delegate(IntPtr h,IntPtr data){
   if(!IsWindowVisible(h))return true;
   var title=new StringBuilder(1024);
   GetWindowText(h,title,title.Capacity);
   string text=title.ToString();
   if(name==null&&!System.Text.RegularExpressions.Regex.IsMatch(text,@"^Codev(?:\s*/|$)"))return true;
   if(name!=null&&!text.EndsWith(" - "+name,StringComparison.OrdinalIgnoreCase)&&!text.EndsWith("/ "+name,StringComparison.OrdinalIgnoreCase))return true;
   try{
    int pid;GetWindowThreadProcessId(h,out pid);
    using(var p=Process.GetProcessById(pid)){
     if(String.Equals(p.MainModule.FileName,engine,StringComparison.OrdinalIgnoreCase))hits.Add(h);
    }
   }catch{}
   return true;
  },IntPtr.Zero);
  if(name==null&&hits.Count>0)return hits[0];
  return hits.Count==1?hits[0]:IntPtr.Zero;
 }
 [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a,uint b,bool attach);
 [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
 static void RaiseEditor(IntPtr h,IntPtr fg){
  if(SetForegroundWindow(h)||fg==IntPtr.Zero)return;
  int pid;
  uint other=GetWindowThreadProcessId(fg,out pid),self=GetCurrentThreadId();
  if(other!=self&&AttachThreadInput(self,other,true)){
   try{SetForegroundWindow(h);}finally{AttachThreadInput(self,other,false);}
  }
 }
 static Process started; static string launching; static DateTime launchedAt;
 static void WaitForWindow(string path,string request,string token){
  var watch=Stopwatch.StartNew();
  var timer=new System.Windows.Forms.Timer{Interval=120};
  IntPtr previous=GetForegroundWindow();
  bool opening=FindEditor(path)==IntPtr.Zero;
  timer.Tick+=delegate{
   try{
    if(watch.ElapsedMilliseconds>60000||!File.ReadAllText(request).Contains(token)){timer.Dispose();return;}
    if(!opening&&(!File.Exists(request+".ack")||File.ReadAllText(request+".ack")!=token))return;
    IntPtr h=FindEditor(path);
    if(h==IntPtr.Zero&&opening&&started!=null&&!started.HasExited){
     started.Refresh();h=started.MainWindowHandle;
    }
    if(h==IntPtr.Zero)return;
    IntPtr fg=GetForegroundWindow();
    if(fg!=previous&&fg!=h&&fg!=IntPtr.Zero&&!CodexFocused()){timer.Dispose();return;}
    if(IsIconic(h)){ShowWindowAsync(h,9);return;}
    if(fg!=h)RaiseEditor(h,fg);
    if(GetForegroundWindow()==h&&FindEditor(path)==h){timer.Dispose();launching=null;}
   }catch(IOException){}
  };
  timer.Start();
 }
 static string EditorArgs(){
  return "--locale="+Lang()+" --user-data-dir "+Q(Path.Combine(profile,"data"))+" --extensions-dir "+Q(Path.Combine(profile,"extensions"));
 }
 static string DocumentArgs(string[] args,int offset){
  var files=new List<string>();
  bool folder=false;
  for(int i=offset;i<args.Length;i++){
   if(String.IsNullOrWhiteSpace(args[i])||args[i].Contains("\""))continue;
   string file=Path.GetFullPath(args[i]);
   if(Directory.Exists(file))folder=true;
   else if(!File.Exists(file))continue;
   files.Add(Q(file.EndsWith("\\")?file+".":file));
  }
  if(files.Count==0)return null;
  return EditorArgs()+(folder?" ":" --reuse-window ")+String.Join(" ",files);
 }
 const string progId="Codev.Document";
 const string capabilities=@"Software\Codev\Capabilities";
 const string classes=@"Software\Classes\";
 static readonly string[] formats="txt md markdown log json jsonc jsonl yaml yml toml ini conf cfg env xml csv tsv html htm css scss less svg js jsx mjs cjs ts tsx vue svelte py pyw go rs java kt swift dart rb php lua sql sh ps1 bat cmd c h cpp hpp cs fs razor gradle properties gitignore editorconfig code-workspace".Split(' ');
 [DllImport("shell32.dll")] static extern void SHChangeNotify(int id,uint flags,IntPtr a,IntPtr b);
 static void SetAppValue(string key,string name,string value){
  using(var k=Microsoft.Win32.Registry.CurrentUser.CreateSubKey(key))k.SetValue(name,value);
 }
 static void RegisterFiles(bool remove){
  var user=Microsoft.Win32.Registry.CurrentUser;
  string exe=Application.ExecutablePath,cmd=Q(exe)+" --open "+Q("%1");
  string app=classes+@"Applications\Codev.exe",doc=classes+progId,reg=@"Software\RegisteredApplications";
  string[] menus={classes+@"*\shell\Codev",classes+@"Directory\shell\Codev"};
  if(remove){
   // A newer installation or a portable copy may now own the registration.
   using(var k=user.OpenSubKey(doc+@"\shell\open\command"))
    if(k==null||!String.Equals(k.GetValue("") as string,cmd,StringComparison.OrdinalIgnoreCase))return;
   foreach(string ext in formats)using(var k=user.OpenSubKey(classes+"."+ext+@"\OpenWithProgids",true))
    if(k!=null)k.DeleteValue(progId,false);
   using(var k=user.OpenSubKey(reg,true))if(k!=null&&capabilities.Equals(k.GetValue("Codev")))k.DeleteValue("Codev",false);
   foreach(string key in new[]{doc,app,capabilities,menus[0],menus[1]})user.DeleteSubKeyTree(key,false);
  }else{
   foreach(string key in new[]{app,doc}){
    SetAppValue(key,"","Codev");
    SetAppValue(key,"FriendlyAppName","Codev");
    SetAppValue(key+@"\DefaultIcon","",Q(exe)+",0");
    SetAppValue(key+@"\shell\open\command","",cmd);
   }
   SetAppValue(capabilities,"ApplicationName","Codev");
   SetAppValue(capabilities,"ApplicationIcon",Q(exe)+",0");
   SetAppValue(capabilities,"ApplicationDescription",Lang().StartsWith("zh")?"代码和文本编辑器":"Code and text editor");
   foreach(string ext in formats){
    SetAppValue(app+@"\SupportedTypes","."+ext,"");
    SetAppValue(capabilities+@"\FileAssociations","."+ext,progId);
    SetAppValue(classes+"."+ext+@"\OpenWithProgids",progId,"");
   }
   foreach(string key in menus){
    SetAppValue(key,"",Lang().StartsWith("zh")?"使用 Codev 打开":"Open with Codev");
    SetAppValue(key,"Icon",Q(exe)+",0");
    SetAppValue(key+@"\command","",cmd);
   }
   SetAppValue(reg,"Codev",capabilities);
  }
  SHChangeNotify(0x08000000,0,IntPtr.Zero,IntPtr.Zero);
 }
 static void DefaultApps(){
  try{
   RegisterFiles(false);
   Process.Start(new ProcessStartInfo("ms-settings:defaultapps?registeredAppUser=Codev"){UseShellExecute=true});
  }catch(Exception e){Log(e.Message);}
 }
 static void ResumeEditor(){
  // EnumWindows enumerates top-level windows in z-order.
  IntPtr h=FindEditor(null);
  if(h!=IntPtr.Zero){
   if(IsIconic(h))ShowWindowAsync(h,9);
   RaiseEditor(h,GetForegroundWindow());
   return;
  }
  // With no explicit folder or --new-window the engine restores its own session.
  StartEditor(EditorArgs());
 }
 static void Open(int mode){
  try{
   LoadLabels();
   string path=null,thread=null;
   if(mode>0){
    var rows=ReadThreads();
    if(mode==1)foreach(var r in rows)if(r[0]=="1"&&Directory.Exists(r[1])){path=r[1];thread=r.Length>3?r[3]:null;}
    if(mode==2)path=Choose(rows);
    else if(path==null){
     Log("No unique local Codex binding; opening a blank window.");
    }
    if(mode==2&&(path==null||!Directory.Exists(path)))return;
   }
   string args=EditorArgs()+(path==null?" --new-window":"");
   Guid tid;
   if(path!=null&&Guid.TryParse(thread,out tid)){
    string request=Path.Combine(profile,"focus-request.txt");
    string token=Guid.NewGuid().ToString();
    File.WriteAllLines(request,new[]{path,tid.ToString(),token},new UTF8Encoding(false));
    WaitForWindow(path,request,token);
    if(launching==path&&(DateTime.UtcNow-launchedAt).TotalSeconds<6)return;
    launching=path;launchedAt=DateTime.UtcNow;
   }
   if(path!=null)args+=" "+Q(path.EndsWith("\\")?path+".":path);
   started=StartEditor(args);
  }catch(Exception e){Failure(e);}
 }
 NotifyIcon tray;
 MenuItem shift,alt,off;
 void Bind(string mode){
  UnregisterHotKey(Handle,1);
  if(mode!="off"&&!RegisterHotKey(Handle,1,(uint)(mode=="alt"?0x4003:0x4006),78)){
   if(mode=="shift")Bind("alt");else Bind("off");
   MessageBox.Show(labels[5],"Codev");return;
  }
  shift.Checked=mode=="shift";alt.Checked=mode=="alt";off.Checked=mode=="off";
  File.WriteAllText(pref,mode);
 }
 Codev(){
  shift=new MenuItem("Ctrl + Shift + N",delegate{Bind("shift");});
  alt=new MenuItem("Ctrl + Alt + N",delegate{Bind("alt");});
  off=new MenuItem(labels[3],delegate{Bind("off");});
  var menu=new ContextMenu(new MenuItem[]{new MenuItem(labels[0]+"    Ctrl + Alt + O",delegate{Open(1);}),new MenuItem(labels[1]+"    Ctrl + Alt + P",delegate{Open(2);}),new MenuItem(labels[2],delegate{Open(0);}),new MenuItem("-"),shift,alt,off,new MenuItem("-"),new MenuItem(Lang().StartsWith("zh")?"设置默认应用…":"Set default apps…",delegate{DefaultApps();}),new MenuItem(labels[4],delegate{Application.ExitThread();})});
  tray=new NotifyIcon{Text="Codev",Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath),ContextMenu=menu,Visible=true};
  tray.DoubleClick+=delegate{try{ResumeEditor();}catch(Exception e){Failure(e);}};
  Bind(File.Exists(pref)?File.ReadAllText(pref):"shift");
  bool a=RegisterHotKey(Handle,2,0x4003,79), b=RegisterHotKey(Handle,3,0x4003,80);
  if(!a||!b)tray.ShowBalloonTip(5000,"Codev",labels[5]+(a?"":" Ctrl+Alt+O")+(b?"":" Ctrl+Alt+P"),ToolTipIcon.Warning);
 }
 protected override void WndProc(ref Message m){if(m.Msg==0x312){int id=m.WParam.ToInt32();Open(id==1?(CodexFocused()?1:0):id-1);}else base.WndProc(ref m);}
 protected override void Dispose(bool disposing){if(disposing&&tray!=null){for(int i=1;i<4;i++)UnregisterHotKey(Handle,i);tray.Dispose();tray=null;}base.Dispose(disposing);}
 [STAThread] static int Main(string[] args){
  if(args.Length==2&&args[0]=="--window-menu"){try{return RegisterWindowMenu(args[1]);}catch{return 1;}}
  if(args.Length==1&&(args[0]=="--register-files"||args[0]=="--unregister-files")){
   try{RegisterFiles(args[0]=="--unregister-files");return 0;}catch(Exception e){Log(e.Message);return 1;}
  }
  setupOnly=args.Length>0&&args[0]=="--setup";
  try{return Run(args);}catch(Exception ex){Failure(ex);return 1;}
 }
 static int Run(string[] args){
  Application.EnableVisualStyles();
  Directory.CreateDirectory(profile);
  Log("Codev 0.5.17, "+Environment.OSVersion+", root="+root);
  foreach(string item in new[]{"engine/VSCodium.exe","engine/resources/app/product.json","bootstrap.cjs","settings.json","assistant/package.json","languages/package.json","codex-chat/package.json"}){
   if(!File.Exists(Path.Combine(root,item)))throw new FileNotFoundException("Missing: "+item);
  }
  LoadLabels();
  if(setupOnly||!File.Exists(Path.Combine(profile,".codev-0.5.17"))||!File.Exists(Path.Combine(profile,"extensions","extensions.json"))){
   var init=new ProcessStartInfo(engine,Q(Path.Combine(root,"bootstrap.cjs"))+" "+Q(profile)){UseShellExecute=false,CreateNoWindow=true,WorkingDirectory=root,RedirectStandardError=true};
   init.EnvironmentVariables["ELECTRON_RUN_AS_NODE"]="1";
   using(var proc=Process.Start(init)){
    var errors=proc.StandardError.ReadToEndAsync();
    if(!proc.WaitForExit(120000)){proc.Kill();throw new TimeoutException("Codev setup timed out.");}
    if(proc.ExitCode!=0||!File.Exists(Path.Combine(profile,".codev-0.5.17"))){
     if(errors.Wait(2000))Log(errors.Result);
     throw new Exception("Codev setup failed: "+proc.ExitCode);
    }
    Log("Profile initialized.");
   }
  }
  if(setupOnly){
   // In-place updates run --setup without replaying the installer registry step.
   if(File.Exists(Path.Combine(root,"unins000.exe"))){
    try{RegisterFiles(false);}catch(Exception ex){Log(ex.Message);}
   }
   return 0;
  }
  string arg=args.Length>0?args[0]:"";
  if(arg=="--test"){
   var rows=ReadThreads();string report=Lang()+" "+rows.Count;
   foreach(var row in rows)if(row[0]=="1")report+=" "+row[1];
   using(var f=new Form()){for(int i=1;i<4;i++){report+=" "+RegisterHotKey(f.Handle,i,(uint)(i==1?0x4006:0x4003),(uint)(77+i));UnregisterHotKey(f.Handle,i);}}
   File.WriteAllText(Path.Combine(profile,"check.txt"),report);return 0;
  }
  bool first;
  using(var mutex=new Mutex(true,"Local\\CodevLauncher_v2",out first)){
   if(arg==""||arg=="--restore")ResumeEditor();
   else if(arg=="--open"||!arg.StartsWith("--")){
    string documents=DocumentArgs(args,arg=="--open"?1:0);
    if(documents==null){Log("No valid document path");return 2;}
    started=StartEditor(documents);
   }
   else if(arg!="--tray")Open(arg=="--codex"?1:arg=="--pick"?2:0);
   if(first){using(var app=new Codev()){Application.Run();}}
  }
  return 0;
 }
}
