# AI Infra · 认知层级（试写）

> 先广后深：第 1 层整层读完，再挑一块往下走。示意图：[ai-infra-L1.html](ai-infra-L1.html)
> 写法：分点列出的事实陈述，不用口语和比喻。第 1、2 层已按此写法改过。
> 每个知识点后面的“挂在”，是它从上一层哪几个知识点推出来的；第 3 层的“技能”是 v1 里能点亮的技能。

---

## 第 1 层 · 大的认识

### 1 目标 {#what}
- 降低模型训练与推理的硬件成本和延迟
- 模型效果属于算法，不在范围内

### 2 硬件约束 {#limits}
- 单张 H100：算力约 990 TFLOPS（FP16 稠密）· 显存 80 GB · 显存带宽约 3.35 TB/s
- 多数负载受带宽限制，而非算力
- 70B 模型权重 140 GB，超出单卡 → 多卡并行 → 卡间通信

### 3 两类负载 {#workload}
- 训练：更新参数；数千卡、数周；指标为 MFU 和故障恢复时间
- 推理：自回归，每生成 1 个 token 做 1 次完整前向
- 推理指标：TTFT · TPOT · 吞吐 · 单位 token 成本

### 4 技术栈 {#stack}
- 模型 → 推理引擎 / 训练框架 → PyTorch → 编译器和算子 → 通信库 → 硬件
- AI Infra 范围：推理引擎 / 训练框架 至 通信库

---

## 第 2 层 · 局部的认识

### 单卡效率
来自：[硬件约束](#limits)

#### 算术强度 {#bound}
- 算术强度 = 计算量（FLOP）÷ 访存量（字节）
- 低于硬件的算力 ÷ 带宽（H100 约 300 FLOP/字节）→ 访存受限；高于 → 算力受限
- 大矩阵乘法通常算力受限；逐元素操作和 Decode 通常访存受限

#### 算子融合 {#fusion}
- 多个算子合并为一个 kernel，中间结果保留在片上，不写回显存
- 主要用于访存受限的逐元素操作：加偏置、激活、归一化
- FlashAttention：注意力的融合实现，不在显存中生成 N×N 注意力矩阵

#### 量化 {#quant}
- 降低每个数的位数：FP16 → INT8 / FP8 → INT4
- 权重体积降为 1/2 或 1/4，Decode 读取量同比减少
- 有精度损失，需在评测集上验证

### 推理
来自：[两类负载](#workload)

#### Prefill 与 Decode {#prefill-decode}
- Prefill：一次处理整段输入；算力受限；决定 TTFT
- Decode：每步生成 1 个 token，读取全部权重和 KV Cache；访存受限；决定 TPOT

#### KV Cache {#kv-cache}
- 缓存每个已处理 token 在每层的 K、V 向量，避免重复计算
- 大小随序列长度和并发请求数线性增长
- 长上下文、高并发时占用可超过权重

#### 批处理 {#batching}
- 多个请求合并计算：一次权重读取服务多个请求，提升 Decode 吞吐
- 连续批处理：请求按步加入和退出批次，不等待整批完成

#### KV Cache 管理 {#kv-memory}
- 输出长度事先未知，按最大长度预留会浪费显存
- 分页（PagedAttention）：按固定大小的块按需分配
- 前缀缓存：前缀相同的请求共享 KV Cache

#### 投机解码 {#spec-decode}
- 小模型生成若干候选 token，大模型一次前向并行验证
- 输出分布与大模型单独生成一致
- 加速比取决于候选 token 的接受率

### 多卡与训练
来自：[硬件约束](#limits)、[两类负载](#workload)

#### 并行方式 {#parallel}
- 数据并行：每卡一份完整模型，切分数据
- 张量并行：切分单层矩阵；通信量大，通常限于单机内
- 流水线并行：按层切分；存在流水线空泡
- 专家并行：MoE 模型的专家分布在不同卡上

#### 集合通信 {#collective}
- 常用操作：AllReduce、AllGather、ReduceScatter、All-to-All
- 单机内 NVLink：H100 约 900 GB/s
- 跨机 InfiniBand：每卡约 50 GB/s（400 Gb/s），低一个数量级以上

#### 训练显存 {#train-memory}
- 混合精度 + Adam：每参数约 16 字节（权重、梯度、优化器状态），不含激活
- 7B 模型约 112 GB
- ZeRO / FSDP：将优化器状态、梯度、参数切分到各卡
- 激活重算：不保存激活，反向时重新计算

---

## 第 3 层 · 可操作的细节

读完这一层，你知道每件事具体怎么动手；往下就进入 v1 的技能和学习流程。

### 3.1 估算一个模型要多少显存 {#estimate-memory}
挂在：[KV Cache](#kv-cache)、[训练时显存](#train-memory)

- 权重 = 参数量 × 每个数的字节数
- 每个 token 的 KV Cache = 2 × 层数 × KV 头数 × 每个头的维度 × 每个数的字节数

例：Llama 3 8B 有 32 层、8 个 KV 头、每个头 128 维，用 FP16 时每个 token 是 2 × 32 × 8 × 128 × 2 = 128 KB。一个 8K 长度的请求就要 1 GB，同时服务 30 个人就是 30 GB，比 16 GB 的权重还多。

技能：[vLLM 推理](../../content/skills/vllm.md)

### 3.2 用屋顶线模型判断 kernel 卡在哪 {#roofline}
挂在：[算力受限还是访存受限](#bound)

算出 kernel 的算术强度，和硬件的“算力 ÷ 带宽”比一比，就知道它的上限在哪；再用 Nsight Compute 看实际跑到了多少，差在哪里。

技能：[GPU 架构](../../content/skills/gpu-arch.md)、[GPU 性能调优](../../content/skills/gpu-perf.md)

### 3.3 CUDA 编程模型 {#cuda}
挂在：[算力受限还是访存受限](#bound)、[算子融合](#fusion)

线程按 grid、block、warp 组织；数据从显存读到 shared memory 里重复使用；相邻线程读相邻地址（合并访存）。写快 kernel 的基本功都在这里。

技能：[CUDA](../../content/skills/cuda.md)

### 3.4 用 Triton 写一个融合算子 {#triton}
挂在：[算子融合](#fusion)

先用 Triton 把 softmax 或 LayerNorm 写成一个 kernel，和 PyTorch 原版比速度；再读 FlashAttention 怎么分块计算、怎么在线算 softmax，不把整个注意力矩阵写回显存。

技能：[Triton 算子](../../content/skills/triton.md)、[注意力算子](../../content/skills/flash-attn.md)

### 3.5 部署 vLLM 并调参 {#vllm}
挂在：[批处理](#batching)、[KV Cache 的显存管理](#kv-memory)

起一个兼容 OpenAI 接口的服务，然后调几个最影响结果的参数：给 KV Cache 留多少显存（`gpu_memory_utilization`）、最多同时跑几个请求（`max_num_seqs`）、最长上下文（`max_model_len`）、用几张卡做张量并行（`tensor_parallel_size`）。再看 SGLang 怎么用前缀树（RadixAttention）复用 KV Cache。

技能：[vLLM 推理](../../content/skills/vllm.md)、[SGLang](../../content/skills/sglang.md)

### 3.6 选一种量化方案 {#quant-choose}
挂在：[量化](#quant)

- 只量化权重到 4 位（AWQ、GPTQ）：省显存最多，适合显存紧、并发不高的场景
- 权重和激活都用 8 位（W8A8、FP8）：新显卡上能直接加速计算，适合高并发

量化后一定要在自己的评测集上对比精度。

技能：[模型量化](../../content/skills/quantization.md)、[端侧推理](../../content/skills/edge-infer.md)

### 3.7 用张量并行切一层 Transformer {#tp}
挂在：[并行](#parallel)、[集合通信](#collective)

Megatron 的切法：MLP 的第一个矩阵按列切、第二个按行切，中间不用通信，最后做一次 AllReduce；注意力按头切，同样只需一次 AllReduce。所以每层前向一共通信两次。

技能：[分布式推理](../../content/skills/dist-infer.md)、[大模型训练框架](../../content/skills/train-framework.md)

### 3.8 用 FSDP 训练一个放不下单卡的模型 {#fsdp}
挂在：[训练时显存](#train-memory)、[并行](#parallel)

开启混合精度和 FSDP 切分，打开激活重算，看显存和速度分别变成多少；再用 nccl-tests 测出卡之间的实际带宽，判断通信是不是瓶颈。

技能：[分布式训练](../../content/skills/dist-train.md)、[集合通信](../../content/skills/nccl.md)

### 3.9 打开投机解码 {#spec-decode-do}
挂在：[投机解码](#spec-decode)

在推理引擎里配一个小的草稿模型，观察**接受率**（草稿模型猜对的比例）。接受率太低，验证的开销反而会让它更慢。

技能：[投机解码](../../content/skills/spec-decode.md)

### 3.10 压测一套推理方案 {#bench}
挂在：[推理看哪些数](#workload)、[批处理](#batching)

把并发从 1 逐步加到几百，画出首字延迟、每字延迟和吞吐随并发变化的曲线，找出在延迟要求以内能撑住的最大并发，再换算成每百万 token 的成本。

技能：[推理压测](../../content/skills/bench.md)、[推理服务运维](../../content/skills/serving.md)

---

## 这一稿没写进来的

- AI 编译器（`ai-compiler`、`tvm`）、ONNX、TensorRT-LLM：都是“把模型变成更快的 kernel”的不同做法，可以挂在[算子融合](#fusion)下面作为第 3 层，这次先不展开
- MoE 推理、长上下文、多模态：属于第 2 层的新话题，等这三层的形状定下来再加
