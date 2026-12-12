---
name: FastAPI 后端
icon: si:fastapi
requires: [web-api, sql, docker]
---
会用 FastAPI 写接口、连数据库，能把服务部署上线。

## 学习流程
- 路由和参数 · 4h
  跟 FastAPI 教程从「第一步」做到「查询参数」，把待办清单的增删改查接口先用内存里的列表写出来。
- 数据模型和校验 · 4h
  做教程的「请求体」到「响应模型」几节。每个接口的入参和返回都用 Pydantic 模型，打开自动生成的 /docs 页面核对一遍。
- 连接数据库 · 6h
  做教程「SQL（关系型）数据库」一节，把数据从内存换到 PostgreSQL。
- 依赖注入和鉴权 · 6h
  做教程「依赖项」和「安全性」两部分：加上注册和登录，用 JWT 鉴权，每个人只能看到自己的待办。
- 部署一个后端服务 · 10h
  读教程「部署」部分。把服务打成 Docker 镜像，部署到一台云服务器，配上 HTTPS。别人用手机能打开你的接口文档并调通，就算会了。

## 去哪学
- [FastAPI 教程（中文）](https://fastapi.tiangolo.com/zh/tutorial/) · 文档 · 免费
