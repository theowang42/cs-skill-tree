---
name: 计算机网络
icon: router
requires: [csapp]
---
会讲清 TCP、路由和拥塞控制，能用 Socket 写网络程序。

## 学习流程
- 分层模型和 HTTP · 15h
  跟 CS168 开头的分层和应用层几讲。做 Project 1（traceroute）：自己用原始套接字实现一个 traceroute。
- TCP 可靠传输 · 25h
  跟传输层几讲：可靠传输、TCP 的连接建立和关闭。用 Wireshark 抓一次完整的 TCP 连接，认出每一个包。
- 拥塞控制 · 20h
  跟拥塞控制几讲。做 Project 3（Transport）：自己实现 TCP 的可靠传输和拥塞控制。
- IP 和路由 · 25h
  跟 IP、路由和 BGP 几讲。做 Project 2（Routing）：实现一个距离向量路由协议。
- Socket 编程 · 15h
  读 Beej 网络编程指南的前 6 章。用 C 或 Python 的 socket 写一个回声服务器和客户端，同时服务多个连接。
- 手写一个 HTTP 服务器 · 20h
  只用 socket，不用任何框架，写一个 HTTP 服务器：能返回静态文件，能处理 404，能同时服务几十个连接，浏览器能打开，就算会了。

## 去哪学
- [UC Berkeley CS168](https://cs168.io/) · 课程 · 免费
- [Beej 网络编程指南](https://beej.us/guide/bgnet/) · 书 · 免费
