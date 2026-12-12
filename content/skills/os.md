---
name: 操作系统
icon: monitor-cog
requires: [csapp, linux]
---
会讲清进程、内存和文件系统，能在 xv6 上实现系统调用和页表。

## 学习流程
- 进程和调度 · 30h
  读 OSTEP 第 4 到 9 章（进程和调度）。做 6.1810 的 Lab util：在 xv6 上写出 sleep、pingpong、find 等几个小程序。
- 系统调用 · 25h
  读 xv6 手册第 2 章和第 4 章，用 gdb 单步跟一次系统调用，从用户态一路跟进内核。做 Lab traps。
- 虚拟内存和页表 · 40h
  读 OSTEP 第 13 到 23 章（虚拟内存）和 xv6 手册第 3 章。做 Lab pgtbl 和 Lab cow（写时复制的 fork）。
- 文件系统 · 30h
  读 OSTEP 第 36 到 42 章（持久化）和 xv6 手册第 8 章。做 Lab fs：给 xv6 加上大文件和符号链接。
- 在 xv6 里加系统调用 · 25h
  做 Lab syscall，再做 Lab mmap：亲手给 xv6 加上 mmap 和 munmap 两个系统调用。两个 lab 的测试都通过，就算会了。

## 去哪学
- [MIT 6.1810（6.S081）](https://pdos.csail.mit.edu/6.1810/) · 课程 · 免费
- [OSTEP](https://pages.cs.wisc.edu/~remzi/OSTEP/) · 书 · 免费
