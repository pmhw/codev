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

## 快速打开文件

- 在编辑器中按 Ctrl+P（Mac 为 ⌘P）搜索项目文件，按 Ctrl+O（Mac 为 ⌘O）浏览磁盘。
- Windows 安装版提供文件和目录右键菜单「使用 Codev 打开」。Windows 11 可在「显示更多选项」中找到它。便携版可以右键系统托盘的 Codev 图标，点击「设置默认应用」注册当前位置并打开系统设置。
- 想让双击始终使用 Codev，右键文件选择「打开方式 → 选择其他应用 → Codev → 始终」。每种扩展名单独设置，注册不会修改已有默认应用。
- macOS 在 Finder 中选中文件，按 ⌘I，在「打开方式」选择 Codev，再点「全部更改」。
- Windows 命令行支持 Codev.exe --open "文件路径" 或一次传入多个文件。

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
## 开发首页与升级

空白窗口进入 Codev 首页，编辑器右上角的小房子可以再次打开首页。选择工作区、模型和 Agent 或只读模式，按 Enter 提交，Shift+Enter 换行。继续任务会选择已有对话，保留其他标签。

应用启动时和运行期间从 pmhw/codev 的 GitHub Releases 检查正式版。鼠标悬停标题栏品牌图标查看版本，点击检查并安装新版。可在设置中关闭 codev.autoUpdate。安装前校验发布文件的 SHA-256，尚有草稿、未保存文件或本机正在执行的聊天任务时暂缓更新。请将软件放在可写目录。升级后使用编辑器的窗口恢复和工作区保存的对话标签，保留旧程序副本。

## 多智能体协作

在 Codex 侧栏顶部点击「协作」，也可用命令面板搜索 Codev Agent Team。协作面板的模型选择器同时提供本机已登录的 Codex 模型和已保存的自定义模型。角色、任务和工具独立于模型，每一步均可单独选择。Codex 通过临时会话工作，不要求 API Key。验证模型只创建临时会话。自定义服务支持 OpenAI Chat Completions 兼容接口，填写 HTTPS 基址或完整路径，本机服务也支持 HTTP 回环地址。通过「添加自定义 API」配置一次并保存；后续角色选择该接口下的模型或「此接口添加模型」。同一接口的角色共享保存在 SecretStorage 的密钥，切换地址不会自动带走密钥。自定义接口的测试连接会发送简短的真实请求。

支持 1–12 个角色。每步接收目标、岗位任务和之前各步的输出（每步最多传入末尾 6000 字符）。勾选人工审核后，可以通过或让上一角色返工，最多返工 4 次。最近任务保存在当前工作区，最多 5 条，同时受总大小限制。可选择引用上次任务的最终结果。协作历史不会写入默认 Codex 对话。

工具按角色启用，需要接口支持函数调用和可信工作区。读取选区、文件诊断与改写选区使用当前选中的源文件，文件分享需要手动选择，改写需要在差异预览后确认。后续模型可看到此前输出，请核对运行提示中的所有目标地址。启用工具时每个角色每步最多调用模型 5 次。

架构参考 [AGENTS 论文](https://arxiv.org/abs/2309.07870) 和 [AIWaves Agents](https://github.com/aiwaves-cn/agents)。team-engine.js 负责编排与共享上下文，team.js 提供工具和编辑器接口。
