---
name: 系统设计
icon: drafting-compass
requires: [distributed, redis]
---
会拆服务、加缓存、分库分表，能设计一个扛得住流量的后端并讲清取舍。

## 学习流程
- 需求和容量估算 · 5h
  读 System Design Primer 的开头到「如何解答系统设计面试题」，再读附录里的估算表。估一估一个日活 100 万的应用，每秒多少请求、一年存多少数据。
- 负载均衡 · 6h
  读 Primer 里 DNS、CDN、负载均衡、反向代理几节。用 nginx 给自己的服务做一次负载均衡，后面挂两个实例。
- 缓存 · 6h
  读 Primer 的「缓存」一节，说得清先更新数据库还是先删缓存、各有什么问题。
- 数据库扩展 · 9h
  读 Primer 的「数据库」一节：主从复制、分库分表、SQL 还是 NoSQL。
- 消息队列 · 6h
  读 Primer 的「异步」一节：消息队列、任务队列、背压。
- 设计一个短链服务 · 18h
  设计一个短链服务：写一页设计文档（容量估算、接口、表结构、架构图、哪里会先撑不住），再用你的 FastAPI、PostgreSQL、Redis 真的做出来并压测。数字和你估的对得上，就算会了。

## 去哪学
- [System Design Primer](https://github.com/donnemartin/system-design-primer) · 文章 · 免费
