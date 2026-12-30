#import <Cocoa/Cocoa.h>
#import <Carbon/Carbon.h>
static EventHotKeyRef hotKey;
static NSStatusItem *item;
static BOOL restore;
static BOOL openedDocuments;
static BOOL launchFiles(NSArray<NSString *> *files){
 NSString *root=[NSHomeDirectory() stringByAppendingPathComponent:@"Library/Application Support/Codev"];
 NSString *bundle=[[NSBundle mainBundle].resourcePath stringByAppendingPathComponent:@"VSCodium.app"];
 NSString *path=[NSBundle bundleWithPath:bundle].executablePath;
 if(!path){NSAlert *a=[NSAlert new];a.messageText=@"未找到 VSCodium 引擎";[a runModal];return NO;}
 NSString *assets=[NSBundle mainBundle].resourcePath;
 if(![[NSFileManager defaultManager] fileExistsAtPath:[root stringByAppendingPathComponent:@".codev-0.5.17"]]){
  NSTask *initTask=[NSTask new];
  initTask.executableURL=[NSURL fileURLWithPath:path];
  NSMutableDictionary *env=[NSProcessInfo.processInfo.environment mutableCopy];
  env[@"ELECTRON_RUN_AS_NODE"]=@"1";initTask.environment=env;
  initTask.arguments=@[[assets stringByAppendingPathComponent:@"bootstrap.cjs"],root];
  NSError *failure=nil;
  if(![initTask launchAndReturnError:&failure]){[[NSAlert alertWithError:failure] runModal];return NO;}
  [initTask waitUntilExit];
  if(initTask.terminationStatus!=0){NSAlert *alert=[NSAlert new];alert.messageText=@"Codev setup failed";[alert runModal];return NO;}
 }
 NSTask *task=[NSTask new];
 task.executableURL=[NSURL fileURLWithPath:path];
 task.arguments=@[@"--user-data-dir",[root stringByAppendingPathComponent:@"data"],@"--extensions-dir",[root stringByAppendingPathComponent:@"extensions"],@"--new-window"];
 if(files.count){
  NSMutableArray *arguments=[[task.arguments subarrayWithRange:NSMakeRange(0,task.arguments.count-1)] mutableCopy];
  [arguments addObject:@"--reuse-window"];
  [arguments addObjectsFromArray:files];
  task.arguments=arguments;
 }else if(restore){task.arguments=[task.arguments subarrayWithRange:NSMakeRange(0,task.arguments.count-1)];restore=NO;}
 NSError *error=nil;
 if(![task launchAndReturnError:&error]){[[NSAlert alertWithError:error] runModal];return NO;}
 return YES;
}
static void launch(void){launchFiles(@[]);}
static OSStatus pressed(EventHandlerCallRef ref,EventRef event,void *data){
 launch();return noErr;
}
@interface Launcher:NSObject<NSApplicationDelegate>
@end
@implementation Launcher
-(void)application:(NSApplication *)app openFiles:(NSArray<NSString *> *)files{
 openedDocuments=YES;
 BOOL ok=files.count && launchFiles(files);
 [app replyToOpenOrPrint:ok?NSApplicationDelegateReplySuccess:NSApplicationDelegateReplyFailure];
}
-(void)applicationDidFinishLaunching:(NSNotification *)note{
 if(!openedDocuments)launch();
}
-(BOOL)applicationShouldHandleReopen:(NSApplication *)app hasVisibleWindows:(BOOL)visible{restore=YES;launch();return NO;}
-(void)openWindow:(id)sender{launch();}
-(void)change:(NSMenuItem *)sender{
 if(hotKey){UnregisterEventHotKey(hotKey);hotKey=NULL;}
 NSInteger mode=sender.tag;
 EventHotKeyID code={'CdEv',1};
 if(mode && RegisterEventHotKey(kVK_ANSI_N,controlKey|(mode==1?shiftKey:optionKey),code,GetApplicationEventTarget(),0,&hotKey)!=noErr){
  mode=0;
  NSAlert *alert=[NSAlert new];alert.messageText=@"快捷键已占用，请在 Codev 菜单切换组合。";[alert runModal];
 }
 for(NSMenuItem *m in item.menu.itemArray)if(m.action==@selector(change:))m.state=(mode==m.tag?NSControlStateValueOn:NSControlStateValueOff);
 [NSUserDefaults.standardUserDefaults setInteger:mode forKey:@"shortcut"];
}
@end
int main(void){
 @autoreleasepool{
 [NSApplication sharedApplication];
 [NSApp setActivationPolicy:NSApplicationActivationPolicyAccessory];
 Launcher * __attribute__((objc_precise_lifetime)) controller=[Launcher new];
 NSApp.delegate=controller;
 item=[[NSStatusBar systemStatusBar] statusItemWithLength:NSVariableStatusItemLength];
 item.button.title=@"Codev";
 NSMenu *menu=[NSMenu new];
 [menu addItemWithTitle:@"新建 Codev 窗口" action:@selector(openWindow:) keyEquivalent:@""].target=controller;
 NSArray *labels=@[@"关闭快捷键",@"Control + Shift + N",@"Control + Option + N"];
 for(NSInteger i=0;i<3;i++){
 NSMenuItem *m=[menu addItemWithTitle:labels[i] action:@selector(change:) keyEquivalent:@""];
 m.target=controller;m.tag=i;
 }
 [menu addItemWithTitle:@"退出启动器" action:@selector(terminate:) keyEquivalent:@""];
 item.menu=menu;
 EventTypeSpec type={kEventClassKeyboard,kEventHotKeyPressed};
 InstallApplicationEventHandler(pressed,1,&type,NULL,NULL);
 [NSUserDefaults.standardUserDefaults registerDefaults:@{@"shortcut":@1}];
 [controller change:[menu itemAtIndex:1+[NSUserDefaults.standardUserDefaults integerForKey:@"shortcut"]]];
 restore=![NSProcessInfo.processInfo.arguments containsObject:@"--new-window"];[NSApp run];
 }
 return 0;
}

