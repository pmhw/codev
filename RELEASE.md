# Codev 0.5.7

## macOS 启动修复

- 修复从 Finder 启动时部分安装方式下出现的 spawn codex ENOENT。支持检测系统和用户 Applications、Homebrew、npm、nvm、fnm 等位置。
- 使用 Codex 需要在 Mac 上安装并登录 Codex 桌面版或 CLI。若仍未识别，请在用户设置中将 codev.codexPath 指向可执行文件的绝对路径。仅使用第三方 API 的用户无需为此安装 Codex。
- 推荐直接升级至 0.5.7。仅在暂时无法升级的 Mac 0.5.6 上使用 Codev-Mac-CLI-Fix-0.5.6.zip，完全退出 Codev 后解压并运行 repair-mac.command。

## 第三方 API

- 改进 DeepSeek 工具调用历史传递。针对可识别的上下文超限或推理字段错误，尝试压缩历史或关闭本次任务的思考模式后重试一次模型请求。
- 修正将所有接口错误误报为不支持工具调用的问题。

0.5.6 可自动选择匹配的增量补丁。更早版本请下载完整包。Codev-Update-Repair.exe 仅适用于 Windows 0.5.2 至 0.5.5。

## Windows 安装版

- Windows 10 / 11 x64 新用户请下载 **Codev-0.5.7-Windows-x64-Setup.exe**。运行安装向导，安装完成后从开始菜单或桌面打开 Codev。
- 安装包包含编辑器、内置扩展和语言资源。默认安装在当前用户的 Programs 目录，无需单独安装 Node.js 或 Codex 即可打开编辑器。
- 已运行旧版时，请先保存工作，退出编辑器和托盘中的 Codev，再安装。卸载可通过 Windows 设置中的“已安装的应用”完成，保留个人配置。
- 启动器增加文件完整性检查、语言回退、初始化超时和错误日志。启动异常时请查看 `%LOCALAPPDATA%\Codev\startup.log`。
- Windows ZIP 保留给便携使用和自动更新。请完整解压，不能单独复制 Codev.exe。

## macOS

按处理器选择 arm64 或 x64 ZIP，解压后将 Codev.app 拖入应用程序。

Windows 未商业签名，macOS 未公证。校验值见 SHA256SUMS.txt。
