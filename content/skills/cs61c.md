---
name: 计算机组成
icon: circuit-board
requires: [cs61b]
---
会写 C 和 RISC-V 汇编，能说清缓存和流水线怎么影响程序速度。

## 学习流程
- C 和内存模型 · 35h
  跟 CS61C 的 C 语言几讲和对应的 lab，做 Project 1（snek：用 C 写贪吃蛇，指针和内存管理都要自己来）。
- RISC-V 汇编 · 35h
  跟 RISC-V 几讲，在课程的 Venus 模拟器里做对应的 lab。做 Project 2（CS61Classify：用汇编写出一个识别手写数字的神经网络）。
- 数字电路和 CPU · 20h
  看组合逻辑、时序逻辑和数据通路几讲，做 Logisim 的 lab：自己搭出加法器和寄存器堆。
- 缓存和流水线 · 20h
  看流水线和缓存几讲，做缓存的 lab。说得清同一个矩阵乘法，换一下循环顺序为什么快几倍。
- SIMD 和多线程 · 20h
  看并行的几讲，做 SIMD 和 OpenMP 的 lab，把一个循环加速 4 倍以上。
- 写一个 RISC-V 处理器 · 40h
  做 Project 3（CS61CPU）：在 Logisim 里搭出一个两级流水线的 RISC-V 处理器，能跑通课程给的全部测试程序，就算会了。

## 去哪学
- [UC Berkeley CS61C](https://cs61c.org/) · 课程 · 免费
