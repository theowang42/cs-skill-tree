---
name: Linux
icon: si:linux
requires: []
---
会在命令行里管文件、进程、权限和服务，能独自登上一台服务器排查问题。

## 学习流程
- 文件和目录操作 · 6h
  看 Missing Semester 的前两讲（Shell 和 Shell 工具），把课后习题做完。平时用命令行代替文件管理器一周。
- 权限和用户 · 4h
  读《Linux 命令行大全》的 [权限一章](https://linuxcommand.org/tlcl.php)。自己建一个普通用户，用 chmod、chown、sudo 让它只能读某个目录。
- 进程和服务管理 · 6h
  读同一本书的进程一章，再看 Missing Semester「命令行环境」里的任务控制。用 systemctl 启动、停止、查看一个服务。
- 日志和排查 · 6h
  看 Missing Semester 的「数据整理」和「调试及性能分析」两讲。用 journalctl、grep、awk 从系统日志里统计出今天有多少次登录失败。
- SSH 远程登录 · 4h
  看 Missing Semester「命令行环境」里的 SSH 一节。生成密钥，配好 ~/.ssh/config，做到一条短命令登上另一台机器。
- 独立运维一台服务器 · 14h
  租一台最便宜的云服务器，或者在本地开一台虚拟机：更新系统、建用户、只许密钥登录、开防火墙，用 systemd 把一个网站跑成开机自启。然后故意把它弄挂，只靠日志查出原因。

## 去哪学
- [Missing Semester](https://missing.csail.mit.edu/) · 课程 · 免费
