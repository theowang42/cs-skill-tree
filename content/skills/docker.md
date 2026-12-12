---
name: Docker
icon: si:docker
requires: [linux]
---
会写 Dockerfile 打包应用，能用镜像在任何机器上把服务跑起来。

## 学习流程
- 镜像和容器 · 3h
  跟官方入门把 Docker 装好。跑一个 nginx 容器，把 run、ps、logs、exec、stop、rm 都用一遍，说得清镜像和容器的区别。
- 写 Dockerfile · 4h
  做官方入门里「把应用容器化」那一节，再读 Dockerfile 最佳实践。给一个 Python 脚本写 Dockerfile，改一行代码重新构建不超过 10 秒。
- 端口、变量和数据卷 · 4h
  做官方入门里持久化数据和绑定挂载两节。跑一个 PostgreSQL 容器：端口映射出来，密码用环境变量传，删掉容器重建后数据还在。
- 排查容器问题 · 3h
  故意把启动命令写错、端口写错各一次，只用 docker logs、inspect、exec 找出原因。
- 把自己的项目容器化 · 6h
  把自己的一个项目打成镜像：用多阶段构建或 slim 基础镜像，别人一条 docker run 就能跑起来，就算会了。

## 去哪学
- [Docker 官方入门](https://docs.docker.com/get-started/) · 文档 · 免费
- [Dockerfile 最佳实践](https://docs.docker.com/build/building/best-practices/) · 文档 · 免费
