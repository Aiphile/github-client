# GitHub 客户端 · GitHub Client v3.0.0（Windows 桌面版）

一个**独立**的 GitHub Windows 客户端：**GitHub 浏览、页面中文化、下载管理、内置加速器**（打开即自动开启加速，可一键还原网络），支持**中文 / English** 界面切换。

> 分仓发布：本仓库只含 **Windows 桌面客户端**。Android 客户端见 [Aiphile/github-client-android](https://github.com/Aiphile/github-client-android)，通用 Harness MCP 插件见 [Aiphile/github-client-plugin](https://github.com/Aiphile/github-client-plugin)。
>
> 完整卸载：客户端「偏好设置」里提供红色 **完全卸载** 按钮；安装版同时登记 Windows「应用和功能」并附带独立 `卸载程序.exe`，详见下方「完全卸载」。

- 版本：3.0.0（Windows x64）
- 协议：MIT
- 作者：Aiphile

---

## 功能

| 模块 | 说明 |
| --- | --- |
| GitHub 浏览 | 独立窗口内嵌 GitHub（持久登录会话 `persist:github`）；域内链接同页打开，域外链接交给系统浏览器；新窗口一律拦截到系统浏览器 |
| 导航工具栏 | 后退 / 前进 / 刷新 / 首页 / 地址栏（直接输入仓库地址）/ 页内查找 Ctrl+F / 缩放 Ctrl+±/0 / 快捷键 Ctrl+L/R/D/T |
| 页面中文化 | 原创 MIT 词库（367 条）+ 正则 + Shadow DOM + MutationObserver 跟随 React 局部刷新；关闭时精确还原英文；不动代码块/编辑框/脚本 |
| 下载管理 | 拦截 GitHub 下载并保存到系统「下载」文件夹，自动去重名；显示进度、大小、实时速度；支持 **暂停 / 继续 / 取消 / 重试 / 打开 / 定位 / 移除 / 清除已完成 / 打开文件夹**；右上角徽标显示进行中数量；完成后系统通知 |
| 内置加速器 | 本地代理核心（127.0.0.1:17890），接管系统代理与 Git 代理，自动优选 GitHub / 学术站线路；侧栏可看本地代理 / 系统代理 / Git 代理 / 优选线路、连通性检测和流量统计；「还原网络」恢复直连 |
| 中文 / English | 一键切换全部界面文案，并默认按语言切换网页中文化 |
| 偏好设置 | 开机自启（静默到托盘并自动开启加速）、清除网页缓存、查看日志、复制插件接口地址、**完全卸载** |
| 托盘 | 关闭窗口最小化到托盘继续加速 / 下载；托盘菜单：显示主窗口 / 加速状态 / 还原网络 / 退出（退出时先还原网络再结束进程） |
| 安全 | 上下文隔离 + 白名单 IPC；webview 权限仅放行剪贴板写入与全屏；本地控制 API 只监听 127.0.0.1 且校验 Origin；下载 URL 仅允许 GitHub 相关域名；不上传任何数据、不经过第三方服务器 |

## 下载与运行

Release 提供两个 Windows x64 发行包：

- **安装版** `GitHub-Client-v3.0.0-Setup.exe`：无需管理员权限，安装到当前用户 `%LOCALAPPDATA%\Programs\GitHubClient`，自动创建桌面 / 开始菜单快捷方式，并登记 Windows「设置 → 应用 → 已安装的应用」卸载项和开始菜单「卸载 GitHub 客户端」。
- **便携版** `GitHub-Client-v3.0.0-win-x64.zip`：解压后双击 `GitHub Client.exe`；运行时数据保存在 exe 同目录 `runtime\`。

首次打开会自动开启加速；如果系统或安全软件询问是否修改代理设置，请允许（只在本机 `127.0.0.1:17890` 运行本地代理）。

**开发 / 源码方式**（需要 Node.js + Electron 依赖）：

```powershell
npm install
npm start
# 仅验证界面、不启用加速（直连）：
npm start -- --no-accel
```

其他调试旗标：`--hidden`（静默到托盘）、`--auto-exit=毫秒`、`--debug-translate`。

> 注意：不要同时运行旧版「网络加速器」（独立版或旧 Electron 版），它们共用 17890 / 17892 等端口；运行本客户端前先关掉旧加速器。

## 完全卸载

**桌面端提供两条完整的卸载路径，都会还原网络并清理残留：**

1. **应用内卸载（推荐）**：打开客户端 →「偏好设置」→ 点击红色「完全卸载」→ 确认。程序会启动同目录的 `卸载程序.exe /quiet`，依次：
   - 通过本地控制 API `/api/quit` 让客户端正常退出（退出流程会停止加速核心、还原系统代理与 Git 代理）；等待超时则结束本目录的客户端进程；
   - 清理桌面 / 开始菜单快捷方式、当前用户开机自启项、Windows「应用和功能」卸载登记；
   - 清理旧缓存 / 临时日志，然后删除**整个程序文件夹**（包括 `runtime\` 内的登录会话、缓存、下载状态和日志）；
   - 不影响你的浏览器、Git 仓库与已下载的普通文件。
2. **系统卸载**：Windows「设置 → 应用 → 已安装的应用」→「GitHub 客户端」→ 卸载，或开始菜单「卸载 GitHub 客户端」，走的是同一个 `卸载程序.exe`。
3. **便携版手动方式**：先在托盘右键「退出」（会自动还原系统代理和 Git 代理），再删除整个程序文件夹即可。

安装版 `/silent` 安装与 `/quiet` 卸载、便携版整目录删除均已在 Windows 11 上完成自动化验证（包括快捷方式、注册表卸载项、进程与目录清除）。

## 从源码构建

需要 Node.js 18+（推荐 20+）与 npm；Electron 版本锁定在 `package.json` 的 `devDependencies`。

```powershell
npm install
npm run pack
```

`npm run pack` 使用 `@electron/packager` 生成 `dist\GitHub Client-win32-x64\`；随后可把 `assets\使用说明.txt`、`assets\便携版说明.txt` 和编译好的 `卸载程序.exe` 复制进去，压缩为便携版 zip。

安装器与卸载器是 `_build\` 下的 C# 源码，使用 Windows 自带 .NET Framework `csc.exe` 编译，无需安装 Visual Studio：

```powershell
# 1) 编译独立卸载程序 → _build\installer\dist\卸载程序.exe
pwsh -File _build\build-uninstaller.ps1

# 2) 制作不含顶层文件夹的安装器载荷 zip 后，编译安装程序
pwsh -File _build\build-installer.ps1 -PayloadZip <载荷zip> -OutFile dist\GitHub-Client-v3.0.0-Setup.exe
```

> `build-installer.ps1` 期望载荷 zip 的根目录直接是 `GitHub Client.exe`、`卸载程序.exe`、`使用说明.txt` 等文件（不要把顶层文件夹一起打进去），安装程序会将其解压到目标目录。

## 测试

- `tests/test-translator.js`：翻译引擎 15 项单测（`node tests\test-translator.js`）。
- 发布前已在 Windows 11 上完成：打包版启动、`/api/health` 与 `/api/info`、`--no-accel` 直连启动、`Setup.exe /extract` 载荷校验、`Setup.exe /silent` 静默安装（注册表卸载项 / 桌面与开始菜单快捷方式）、启动后 `卸载程序.exe /quiet` 全量卸载（进程退出、目录删除、注册表与快捷方式清理）。

## 目录结构

```
GitHub-Client/
├─ src/
│  ├─ main.js            主进程：窗口 / 托盘 / 下载 / 加速封装 / 控制 API / IPC
│  ├─ preload.js         contextBridge 白名单 API
│  ├─ shared/translator.js   原创中文化引擎
│  ├─ core/              加速核心（config/proxy/resolver/sysproxy/server）
│  └─ ui/                界面（index.html / style.css / app.js）
├─ _build/               安装器与卸载器源码 / 构建脚本（C# + PowerShell）
├─ assets/               应用图标与使用说明
├─ tests/                翻译引擎单测
├─ package.json
└─ LICENSE
```

## 已知限制

- 网页中文化是本地词典 + 规则翻译（367 条 + 常见句式），覆盖 GitHub 主要界面文案；仓库 README、Issue 正文等用户内容**不会被翻译**（不应翻译也不篡改原文），少量生僻界面词可能保留英文。
- 桌面端使用 Electron（约 150 MB 打包体积），优先功能完整与跨平台一致。
- 内置加速器只做 GitHub / 学术站的 DNS 优选与本地代理，**不是 VPN、不提供任何跨境信道**；请遵守所在地法律法规。
- 部分 GitHub 页面为 SPA，翻译依靠 MutationObserver 自动补译；极少数 Web Component 内部文案可能延迟一秒出现中文。

## 合规使用

- 仅对本机线路做优选与本地代理，不提供代理服务器、不提供跨境信道；请遵守所在地法律法规及目标站点使用条款。
- 不安装根证书、不解密 TLS；数据只在本机 `runtime\` 保存，不上传。
