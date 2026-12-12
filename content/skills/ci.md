---
name: CI/CD
icon: si:githubactions
requires: [github, testing]
---
会配 GitHub Actions 这类流水线，能让每次提交自动测试、自动部署。

## 学习流程
- 流水线的基本概念 · 2h
  读 GitHub Actions 文档的「了解 GitHub Actions」，说得清工作流、作业、步骤、运行器各是什么。
- 每次提交自动测试 · 2h
  给自己的项目加一个工作流：每次推送和每个 PR 都自动跑测试，测试不过就标红。
- 缓存和矩阵构建 · 2h
  读文档里缓存依赖和矩阵策略两篇。让依赖安装走缓存，并在两个 Python 版本上各跑一遍。
- 自动部署 · 3h
  读文档里部署的部分。合并到主分支后自动构建 Docker 镜像，推到 GitHub 的容器仓库。密码放进 secrets，不写进文件。
- 给项目配好流水线 · 3h
  给自己的后端项目配齐：PR 上自动测试，主分支保护成测试不过不能合，合并后自动发布。全程不用手动操作，就算会了。

## 去哪学
- [GitHub Actions 文档](https://docs.github.com/zh/actions) · 文档 · 免费
