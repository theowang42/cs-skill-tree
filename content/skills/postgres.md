---
name: PostgreSQL
icon: si:postgresql
requires: [sql]
---
会建表、建索引、写事务，能做备份并排查慢查询。

## 学习流程
- 建表和约束 · 4h
  读 PostgreSQL 官方教程的前三章，在本地用 Docker 起一个库。把小网店那几张表建出来，加上主键、外键、非空和 CHECK 约束。
- 索引 · 5h
  读文档「索引」一章的前几节。给订单表灌 100 万行数据，比较加索引前后同一个查询的耗时。
- 事务和隔离级别 · 6h
  读文档「并发控制」一章。开两个终端，亲手复现一次不可重复读，再换一个隔离级别让它消失。
- 查询计划 · 4h
  读文档「使用 EXPLAIN」一节。看懂 Seq Scan、Index Scan、Hash Join，能指出一个查询慢在哪一步。
- 备份和恢复 · 3h
  读文档「备份和恢复」一章。用 pg_dump 备份，删掉库，再完整恢复回来。
- 优化一个慢查询 · 8h
  找一个在百万行数据上要跑一秒以上的查询，用 EXPLAIN ANALYZE 找到原因，靠改索引或改写法把它降到 50 毫秒以内，就算会了。

## 去哪学
- [PostgreSQL 教程](https://www.postgresql.org/docs/current/tutorial.html) · 文档 · 免费
