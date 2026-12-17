using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
using System.Text.RegularExpressions;

class RepairUpdate {
 static bool Active(int id){
  if(id<=0)return false;
  try{using(var p=Process.GetProcessById(id))return !p.HasExited;}
  catch(ArgumentException){return false;}
 }
 public static string Repair(string profile,Func<bool> editorRunning){
  string ext=Path.Combine(profile,"extensions"),file=Path.Combine(ext,"extensions.json");
  if(!File.Exists(file))throw new Exception("未找到当前用户的 Codev 配置。");
  if(editorRunning())
   throw new Exception("请先保存工作并退出所有 Codev 和 VSCodium 窗口，再重试。");
  string index=File.ReadAllText(file);
  var match=Regex.Match(index,@"""relativeLocation""\s*:\s*""(codev\.codex-chat-0\.5\.[2345])""");
  if(!match.Success)throw new Exception("仅支持 Codev 0.5.2 至 0.5.5。请使用完整安装包。");
  string dir=Path.Combine(ext,match.Groups[1].Value);
  string gate=Path.Combine(profile,"update.lock");
  string backup=Path.Combine(profile,"repair-"+Guid.NewGuid().ToString("N"));
  if(File.Exists(gate)){
   var pid=Regex.Match(File.ReadAllText(gate),@"(?:^|""pid""\s*:\s*)(\d+)");
   int id;
   if((pid.Success&&int.TryParse(pid.Groups[1].Value,out id)&&Active(id))||
      DateTime.UtcNow-File.GetLastWriteTimeUtc(gate)<TimeSpan.FromMinutes(3))
    throw new Exception("更新程序可能仍在运行。请等待安装结束，或退出 Codev 三分钟后重试。");
  }
  Directory.CreateDirectory(backup);
  var files=new[]{"delta.js","install.ps1","update.js"};
  foreach(string item in files){
   string target=Path.Combine(dir,item);
   if(item!="delta.js"&&!File.Exists(target))throw new Exception("缺少更新组件，请使用完整安装包。");
   string temp=Path.Combine(backup,item+".new");
   using(var source=Assembly.GetExecutingAssembly().GetManifestResourceStream(item))
   using(var output=File.Create(temp))source.CopyTo(output);
  }
  if(editorRunning())throw new Exception("请退出 Codev 后重试。");
  foreach(string item in files){
   string temp=Path.Combine(backup,item+".new"),target=Path.Combine(dir,item);
   if(File.Exists(target))File.Replace(temp,target,Path.Combine(backup,item));
   else File.Move(temp,target);
  }
  if(File.Exists(gate))File.Move(gate,Path.Combine(backup,"update.lock"));
  return "更新组件已修复。请重新打开 Codev，点击左上角图标检查更新。\n备份位置 "+backup;
 }
 [STAThread] static int Main(){
  try{
   MessageBox.Show(Repair(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Codev"),()=>Process.GetProcessesByName("VSCodium").Length>0),"Codev");
   return 0;
  }catch(Exception e){MessageBox.Show(e.Message,"Codev",MessageBoxButtons.OK,MessageBoxIcon.Warning);return 1;}
 }
}
