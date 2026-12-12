---
name: 分布式系统
icon: server
requires: [networking, concurrency]
---
会实现 Raft 和分片键值存储，能让很多台机器像一台一样可靠。

## 学习流程
- 时钟和一致性 · 25h
  花一天过一遍 [A Tour of Go](https://go.dev/tour/)（课程的实验用 Go）。跟 6.5840 的前几讲，读 MapReduce 论文，做 Lab 1（MapReduce）。读 DDIA 第 8、9 章的前半。
- 复制 · 25h
  读 DDIA 第 5 章和 GFS 论文，跟主备复制的一讲。做键值服务器的 lab：网络会丢包、会重发时，每个操作仍然只生效一次。
- Raft 共识 · 60h
  读 Raft 论文扩展版，看懂图 2 的每一行。做 Raft 的 lab：选主、日志复制、持久化、快照。每个部分的测试连跑 100 遍都过。
- 分片 · 20h
  读 DDIA 第 6 章，跟 Spanner 的一讲。说得清数据怎么分片、搬迁时请求怎么办。
- 分布式事务 · 20h
  读 DDIA 第 7 章和第 9 章讲两阶段提交的部分，跟分布式事务的一讲。
- 实现 Raft 键值库 · 50h
  在自己的 Raft 上做出能容错的键值服务（KV Raft 那个 lab），再做分片的那个 lab。随便杀掉少数节点，读写结果仍然正确，就算会了。

## 去哪学
- [MIT 6.5840（6.824）](https://pdos.csail.mit.edu/6.824/) · 课程 · 免费
- [DDIA](https://dataintensive.net/) · 书 · 付费
