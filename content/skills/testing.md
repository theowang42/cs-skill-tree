---
name: 自动化测试
icon: list-checks
requires: [python]
---
会用 pytest 写单元测试和集成测试，能放心改代码而不怕改坏。

## 学习流程
- pytest 基础和断言 · 3h
  读 pytest 文档的 Get Started。给自己的一个函数写 5 个测试，其中至少一个测出错的情况（pytest.raises）。
- fixture 和参数化 · 4h
  读文档里 fixtures 和 parametrize 两篇。把重复的准备代码改成 fixture，把一组相似的测试改成参数化。
- 模拟外部依赖 · 4h
  读文档 monkeypatch 一篇和标准库 unittest.mock 的入门。给一个会发网络请求的函数写测试，测试时不真的联网。
- 看测试覆盖率 · 2h
  装 pytest-cov，看覆盖率报告，找出没测到的分支补上。
- 给自己的项目补齐测试 · 7h
  给自己的 Python 命令行工具补齐测试：覆盖率到 80% 以上，故意改坏任何一个函数都有测试变红，就算会了。

## 去哪学
- [pytest 文档](https://docs.pytest.org/) · 文档 · 免费
