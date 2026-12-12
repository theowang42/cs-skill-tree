---
name: 计算机系统
icon: computer
requires: [cs61c]
---
会读汇编、懂内存层次和虚拟内存，能看出程序为什么慢、为什么崩。

## 学习流程
- 整数和浮点的表示 · 25h
  读 CSAPP 第 2 章，做 [Data Lab](https://csapp.cs.cmu.edu/3e/labs.html)：只用位运算实现一组整数和浮点函数。
- 汇编和栈帧 · 45h
  读第 3 章，做 Bomb Lab 和 Attack Lab：靠读汇编和 gdb 拆掉六个“炸弹”，再亲手做一次缓冲区溢出。
- 缓存和局部性 · 25h
  读第 5、6 章，做 Cache Lab：写一个缓存模拟器，再把矩阵转置优化到缺失次数达标。
- 链接和加载 · 15h
  读第 7 章。用 readelf 和 objdump 看自己程序的符号表，说得清 undefined reference 是哪一步报的。
- 虚拟内存 · 40h
  读第 8、9 章，做 Shell Lab：写一个带任务控制的小 shell。
- 实现一个内存分配器 · 50h
  做 Malloc Lab：自己实现 malloc、free 和 realloc，通过全部测试用例，就算会了。

## 去哪学
- [CMU 15-213（CSAPP）](https://www.cs.cmu.edu/~213/) · 课程 · 免费
- [CSAPP 书](https://csapp.cs.cmu.edu/) · 书 · 付费
