---
name: Web API
icon: globe
requires: [python]
---
会设计 REST 接口，能用 HTTP 和 JSON 让前后端对上话。

## 学习流程
- HTTP 方法和状态码 · 3h
  读 MDN 的「HTTP 概述」「HTTP 请求方法」「HTTP 响应状态码」。用 curl -v 请求三个网站，看懂每一行请求头和响应头。
- REST 设计 · 3h
  读微软的 [Web API 设计最佳实践](https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design) 前半部分：资源怎么命名，GET、POST、PUT、PATCH、DELETE 各用在哪。
- JSON 和数据校验 · 3h
  读 MDN 讲 JSON 的一篇。给「创建用户」这个接口写出请求体和响应体，列出每个字段的类型和校验规则。
- 错误和分页 · 2h
  读同一篇最佳实践里分页、过滤和错误处理的部分。定一个全站统一的错误格式。
- 设计一套完整接口 · 4h
  给一个「待办清单」应用写一份完整的接口文档：登录、增删改查、分页、出错的返回。前端同学只看文档就能开工，就算会了。

## 去哪学
- [MDN HTTP](https://developer.mozilla.org/zh-CN/docs/Web/HTTP) · 文档 · 免费
