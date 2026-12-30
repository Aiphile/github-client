// GitHub 客户端 安装程序（Windows，per-user 安装，无需管理员权限）
// 编译：见 _build/build-installer.ps1；安装包载荷为嵌入资源 payload.zip。
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("GitHub 客户端 安装程序")]
[assembly: AssemblyDescription("GitHub Client installer (Electron desktop edition)")]
[assembly: AssemblyProduct("GitHub 客户端")]
[assembly: AssemblyCompany("Aiphile")]
[assembly: AssemblyCopyright("MIT License")]
[assembly: AssemblyVersion("3.0.0")]
[assembly: AssemblyFileVersion("3.0.0")]

namespace GitHubClientSetup
{
    internal static class Program
    {
        [STAThread]
        private static int Main(string[] args)
        {
            // 构建/测试用：安装程序.exe /extract <目录>，只解包，不建快捷方式、不启动
            if (args != null && args.Length >= 2 &&
                string.Equals(args[0], "/extract", StringComparison.OrdinalIgnoreCase))
            {
                try
                {
                    InstallerForm.ExtractPayload(args[1], null, null);
                    return 0;
                }
                catch
                {
                    return 1;
                }
            }

            // 自动化安装（测试/脚本用）：安装程序.exe /silent，按默认选项安装，不弹窗、不自动启动
            if (args != null && args.Length >= 1 && string.Equals(args[0], "/silent", StringComparison.OrdinalIgnoreCase))
            {
                try
                {
                    InstallerForm.PerformInstall(InstallerForm.GetDefaultTargetDir(), true, false, null, null);
                    return 0;
                }
                catch
                {
                    return 1;
                }
            }

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new InstallerForm());
            return 0;
        }
    }

    internal sealed class InstallerForm : Form
    {
        private readonly Label lblStatus;
        private readonly ProgressBar progress;
        private readonly Button btnInstall;
        private readonly Button btnCancel;
        private readonly CheckBox chkDesktop;
        private readonly CheckBox chkLaunch;
        private readonly string targetDir;

        public static string GetDefaultTargetDir()
        {
            string localAppData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            return Path.Combine(Path.Combine(localAppData, "Programs"), "GitHubClient");
        }

        public InstallerForm()
        {
            targetDir = GetDefaultTargetDir();

            Text = "GitHub 客户端 安装程序";
            Font = SystemFonts.MessageBoxFont;
            FormBorderStyle = FormBorderStyle.FixedDialog;
            StartPosition = FormStartPosition.CenterScreen;
            MaximizeBox = false;
            MinimizeBox = false;
            ClientSize = new Size(520, 292);
            BackColor = Color.White;

            Label title = new Label();
            title.Text = "GitHub 客户端 v3.0.0";
            title.Font = new Font(Font.FontFamily, 16F, FontStyle.Bold);
            title.ForeColor = Color.FromArgb(29, 78, 216);
            title.AutoSize = true;
            title.Location = new Point(28, 22);
            Controls.Add(title);

            Label subtitle = new Label();
            subtitle.Text = "GitHub 浏览 · 页面中文化 · 下载管理 · 内置加速  |  Windows 桌面客户端";
            subtitle.ForeColor = Color.FromArgb(75, 85, 99);
            subtitle.AutoSize = true;
            subtitle.Location = new Point(30, 60);
            Controls.Add(subtitle);

            Label info = new Label();
            info.Text = "将安装到当前用户目录，无需管理员权限：\r\n" + targetDir;
            info.ForeColor = Color.FromArgb(55, 65, 81);
            info.AutoSize = false;
            info.Size = new Size(460, 42);
            info.Location = new Point(30, 90);
            Controls.Add(info);

            chkDesktop = new CheckBox();
            chkDesktop.Text = "创建桌面快捷方式";
            chkDesktop.Checked = true;
            chkDesktop.AutoSize = true;
            chkDesktop.Location = new Point(32, 140);
            Controls.Add(chkDesktop);

            chkLaunch = new CheckBox();
            chkLaunch.Text = "安装完成后立即启动";
            chkLaunch.Checked = true;
            chkLaunch.AutoSize = true;
            chkLaunch.Location = new Point(32, 164);
            Controls.Add(chkLaunch);

            lblStatus = new Label();
            lblStatus.Text = "准备就绪，点击「开始安装」。";
            lblStatus.ForeColor = Color.FromArgb(75, 85, 99);
            lblStatus.AutoSize = false;
            lblStatus.Size = new Size(460, 22);
            lblStatus.Location = new Point(30, 196);
            Controls.Add(lblStatus);

            progress = new ProgressBar();
            progress.Location = new Point(30, 222);
            progress.Size = new Size(460, 12);
            progress.Style = ProgressBarStyle.Continuous;
            Controls.Add(progress);

            btnInstall = new Button();
            btnInstall.Text = "开始安装";
            btnInstall.Size = new Size(112, 34);
            btnInstall.Location = new Point(272, 246);
            btnInstall.Click += OnInstallClick;
            Controls.Add(btnInstall);

            btnCancel = new Button();
            btnCancel.Text = "取消";
            btnCancel.Size = new Size(92, 34);
            btnCancel.Location = new Point(398, 246);
            btnCancel.Click += delegate { Close(); };
            Controls.Add(btnCancel);

            AcceptButton = btnInstall;
            CancelButton = btnCancel;
        }

        private void OnInstallClick(object sender, EventArgs e)
        {
            btnInstall.Enabled = false;
            btnCancel.Enabled = false;
            chkDesktop.Enabled = false;
            chkLaunch.Enabled = false;
            lblStatus.Text = "正在安装...";
            lblStatus.Refresh();

            try
            {
                PerformInstall(targetDir, chkDesktop.Checked, chkLaunch.Checked, lblStatus, progress);

                progress.Value = progress.Maximum;
                lblStatus.Text = "安装完成";
                MessageBox.Show(this,
                    "安装完成！\r\n\r\n安装位置：" + targetDir +
                    "\r\n桌面与开始菜单已创建快捷方式；开始菜单里还有「卸载 GitHub 客户端」。\r\n" +
                    "以后也可以到 Windows「设置 → 应用 → 已安装的应用」里卸载。",
                    "GitHub 客户端", MessageBoxButtons.OK, MessageBoxIcon.Information);
                Close();
            }
            catch (Exception ex)
            {
                lblStatus.Text = "安装失败";
                MessageBox.Show(this, "安装失败：" + ex.Message, "GitHub 客户端",
                    MessageBoxButtons.OK, MessageBoxIcon.Error);
                btnInstall.Enabled = true;
                btnCancel.Enabled = true;
                chkDesktop.Enabled = true;
                chkLaunch.Enabled = true;
            }
        }

        internal static void ExtractPayload(string destDir, Label status, ProgressBar bar)
        {
            string root = Path.GetFullPath(destDir);
            if (!root.EndsWith(Path.DirectorySeparatorChar.ToString()))
                root += Path.DirectorySeparatorChar;
            Directory.CreateDirectory(root);

            Assembly asm = Assembly.GetExecutingAssembly();
            using (Stream res = asm.GetManifestResourceStream("payload.zip"))
            {
                if (res == null) throw new ApplicationException("安装包载荷缺失。");
                using (ZipArchive zip = new ZipArchive(res, ZipArchiveMode.Read))
                {
                    if (bar != null) bar.Maximum = Math.Max(1, zip.Entries.Count);
                    int done = 0;
                    foreach (ZipArchiveEntry entry in zip.Entries)
                    {
                        done++;
                        string rel = entry.FullName.Replace('/', Path.DirectorySeparatorChar);
                        if (rel.EndsWith(Path.DirectorySeparatorChar.ToString())) continue;
                        string dest = Path.GetFullPath(Path.Combine(root, rel));
                        if (!dest.StartsWith(root, StringComparison.OrdinalIgnoreCase))
                            throw new ApplicationException("安装包条目非法。");
                        string parent = Path.GetDirectoryName(dest);
                        if (!string.IsNullOrEmpty(parent)) Directory.CreateDirectory(parent);
                        using (Stream src = entry.Open())
                        using (FileStream fs = new FileStream(dest, FileMode.Create, FileAccess.Write, FileShare.None))
                        {
                            src.CopyTo(fs);
                        }
                        if (status != null && bar != null && (done % 4 == 0 || done == zip.Entries.Count))
                        {
                            bar.Value = Math.Min(done, bar.Maximum);
                            status.Text = "正在安装：" + entry.FullName;
                            status.Refresh();
                            bar.Refresh();
                        }
                    }
                }
            }
        }

        internal static void PerformInstall(string targetDir, bool desktopShortcut, bool launchAfter, Label status, ProgressBar bar)
        {
            // 如果目标目录里旧版本正在运行，先让它还原代理并退出，避免覆盖文件失败
            try { StopRunningIn(targetDir); } catch { }
            Directory.CreateDirectory(targetDir);
            ExtractPayload(targetDir, status, bar);

            string launcher = Path.Combine(targetDir, "GitHub Client.exe");
            if (!File.Exists(launcher))
                throw new ApplicationException("安装包内容不完整，请重新下载。");

            if (desktopShortcut)
            {
                string desktop = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
                CreateShortcut(Path.Combine(desktop, "GitHub 客户端.lnk"), launcher, targetDir,
                    "GitHub 客户端 - 内置加速、页面中文化、下载管理");
            }
            string programs = Environment.GetFolderPath(Environment.SpecialFolder.Programs);
            CreateShortcut(Path.Combine(programs, "GitHub 客户端.lnk"), launcher, targetDir,
                "GitHub 客户端 - 内置加速、页面中文化、下载管理");

            string uninstaller = Path.Combine(targetDir, "卸载程序.exe");
            if (File.Exists(uninstaller))
            {
                CreateShortcut(Path.Combine(programs, "卸载 GitHub 客户端.lnk"), uninstaller, targetDir,
                    "卸载 GitHub 客户端（还原网络配置并删除程序）");
            }

            RegisterUninstall(targetDir, launcher, uninstaller);

            if (launchAfter) LaunchLauncher(targetDir);
        }

        private static void RegisterUninstall(string targetDir, string launcher, string uninstaller)
        {
            const string keyPath = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\GitHubClient";
            using (RegistryKey k = Registry.CurrentUser.CreateSubKey(keyPath))
            {
                if (k == null) throw new ApplicationException("无法写入卸载登记项。");
                k.SetValue("DisplayName", "GitHub 客户端", RegistryValueKind.String);
                k.SetValue("DisplayVersion", "3.0.0", RegistryValueKind.String);
                k.SetValue("Publisher", "Aiphile", RegistryValueKind.String);
                k.SetValue("DisplayIcon", launcher + ",0", RegistryValueKind.String);
                k.SetValue("InstallLocation", targetDir, RegistryValueKind.String);
                k.SetValue("InstallDate", DateTime.Now.ToString("yyyyMMdd"), RegistryValueKind.String);
                if (File.Exists(uninstaller))
                {
                    k.SetValue("UninstallString", "\"" + uninstaller + "\"", RegistryValueKind.String);
                    k.SetValue("QuietUninstallString", "\"" + uninstaller + "\" /quiet", RegistryValueKind.String);
                }
                k.SetValue("NoModify", 1, RegistryValueKind.DWord);
                k.SetValue("NoRepair", 1, RegistryValueKind.DWord);
                try
                {
                    long bytes = 0;
                    foreach (string f in Directory.GetFiles(targetDir, "*", SearchOption.AllDirectories))
                    {
                        try { bytes += new FileInfo(f).Length; } catch { }
                    }
                    k.SetValue("EstimatedSize", (int)Math.Min(int.MaxValue, bytes / 1024), RegistryValueKind.DWord);
                }
                catch { }
            }
        }

        private static void StopRunningIn(string targetDir)
        {
            string exe = Path.GetFullPath(Path.Combine(targetDir, "GitHub Client.exe"));
            List<Process> mine = new List<Process>();
            foreach (Process p in Process.GetProcesses())
            {
                try
                {
                    string path = p.MainModule.FileName;
                    if (string.Equals(Path.GetFullPath(path), exe, StringComparison.OrdinalIgnoreCase)) mine.Add(p);
                }
                catch { }
            }
            if (mine.Count == 0) return;
            try
            {
                System.Net.HttpWebRequest req = (System.Net.HttpWebRequest)System.Net.WebRequest.Create("http://127.0.0.1:17892/api/quit");
                req.Method = "POST"; req.ContentType = "application/json"; req.Timeout = 2500;
                req.Proxy = null;
                byte[] body = Encoding.UTF8.GetBytes("{}");
                req.ContentLength = body.Length;
                using (Stream s = req.GetRequestStream()) s.Write(body, 0, body.Length);
                using (System.Net.HttpWebResponse resp = (System.Net.HttpWebResponse)req.GetResponse()) { }
            }
            catch { }
            int waited = 0;
            while (waited < 20000)
            {
                bool any = false;
                foreach (Process p in mine) { try { if (!p.HasExited) { any = true; break; } } catch { } }
                if (!any) return;
                Thread.Sleep(250); waited += 250;
            }
            foreach (Process p in mine) { try { if (!p.HasExited) p.Kill(); } catch { } }
        }

        private static void CreateShortcut(string linkPath, string targetExe, string workDir, string description)
        {
            // v1.5.0 起是 Electron 桌面应用：快捷方式直接指向 GitHub Client.exe（不再经 wscript/启动器.vbs）
            string icon = targetExe + ",0";

            Type shellType = Type.GetTypeFromProgID("WScript.Shell");
            if (shellType == null) throw new ApplicationException("无法创建快捷方式（WScript.Shell 不可用）。");
            object shell = Activator.CreateInstance(shellType);
            object shortcut = shellType.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod,
                null, shell, new object[] { linkPath });
            Type scType = shortcut.GetType();
            scType.InvokeMember("TargetPath", BindingFlags.SetProperty, null, shortcut, new object[] { targetExe });
            scType.InvokeMember("Arguments", BindingFlags.SetProperty, null, shortcut, new object[] { "" });
            scType.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, shortcut, new object[] { workDir });
            scType.InvokeMember("IconLocation", BindingFlags.SetProperty, null, shortcut, new object[] { icon });
            scType.InvokeMember("Description", BindingFlags.SetProperty, null, shortcut, new object[] { description });
            scType.InvokeMember("Save", BindingFlags.InvokeMethod, null, shortcut, null);
        }

        private static void LaunchLauncher(string dir)
        {
            System.Diagnostics.ProcessStartInfo psi = new System.Diagnostics.ProcessStartInfo();
            psi.FileName = Path.Combine(dir, "GitHub Client.exe");
            psi.WorkingDirectory = dir;
            psi.UseShellExecute = true;
            System.Diagnostics.Process.Start(psi);
        }
    }
}