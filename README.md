<p align="center"><img src="src/Codev.png" width="112" alt="Codev"></p>

# Codev

面向 Windows 和 macOS 的桌面代码编辑器。使用 VSCodium 编辑项目，在右侧面板查看本机 Codex 的历史会话、创建独立对话、附加代码或图片。

[下载最新版本](https://github.com/pmhw/codev/releases/latest)

## 安装

| 系统 | 文件 | 使用方式 |
|---|---|---|
| Windows x64 | Windows-x64.zip | 完整解压到普通本地目录，运行 Codev.exe |
| Mac 搭载 Apple 芯片 | macOS-arm64.zip | 解压并将 Codev.app 拖到应用程序 |
| Mac 搭载 Intel 芯片 | macOS-x64.zip | 解压并将 Codev.app 拖到应用程序 |

以上为文件名后缀。Windows 启动器未做商业签名。Mac 启动器采用临时签名，未公证。下载后可对照 SHA256SUMS.txt 校验。首次打开会在当前用户目录初始化独立的配置、语言包和扩展，保留已有设置。编辑器内部仍有 VSCodium 标识。当前版本使用手动更新。

## 使用

打开项目，安装并登录 [Codex](https://developers.openai.com/codex/) 后即可使用侧栏。Mac 支持标准应用程序目录和 Homebrew 安装的 Codex CLI。依赖本机 App Server 协议，版本差异可能影响可用功能。AI 服务可能产生费用。

| 操作 | Windows | macOS |
|---|---|---|
| 切换聊天面板 | Ctrl + L | Command + L |
| 新建聊天 | Ctrl + Shift + L | Command + Shift + L |
| 添加选区 | Ctrl + Shift + I | Command + Shift + I |
| 在输入框粘贴图片 | Ctrl + V | Command + V |
| 启动器运行时新建窗口 | Ctrl + Shift + N | Control + Shift + N |

Windows 还支持 Ctrl + Alt + O 打开最近的 Codex 本地会话目录，Ctrl + Alt + P 手动选择。全局快捷键可能占用其他应用的组合键，可在托盘或菜单栏切换。Mac 菜单栏启动器目前使用中文。界面翻译覆盖因语言和插件而异。

## 数据和权限

本地聊天面板读取当前账户的 Codex 对话、附件和工作目录。发送后所选内容会交给配置的 Codex 服务。Agent 模式可在可信工作区执行操作，Ask 使用只读沙盒。保存重要变更后再运行任务。桌面端进行中的任务通过本地记录刷新，可能有延迟。独立的 Codev 助手可另配兼容 Chat Completions 的 API，密钥使用编辑器密钥存储。

Windows 数据目录为 %LOCALAPPDATA%\Codev，Mac 数据目录为 ~/Library/Application Support/Codev。请勿将个人配置、聊天记录或密钥提交到本仓库。

## 从源码构建

- Windows x64 使用 PowerShell 7、.NET Framework 编译器、tar 和 7-Zip，执行 ./src/package-win.ps1。
- macOS 使用 Xcode 命令行工具，执行 bash src/build-mac.sh arm64 或 bash src/build-mac.sh x64。

构建脚本从 [VSCodium](https://github.com/VSCodium/vscodium) 下载固定版本并校验 SHA-256。上游编辑器基于 [Code - OSS](https://github.com/microsoft/vscode)。languages.tar.gz 包含来自 [vscode-loc](https://github.com/microsoft/vscode-loc) 的本地化资源和补充翻译，许可见包内 LICENSE.txt。Markdown 解析和净化使用 marked 和 DOMPurify，许可随 codex-chat 目录分发。Codev 为独立项目。
