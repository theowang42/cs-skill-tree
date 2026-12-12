# AI Infra · 认知层级（试写）

> 先广后深：第 1 层整层读完，再挑一块往下走。示意图：[ai-infra-L1.html](ai-infra-L1.html)
> 写法：分点列出的事实陈述，不用口语和比喻。目前只有第 1 层按此写法改过。
> 每个知识点后面的“挂在”，是它从上一层哪几个知识点推出来的；第 3 层的“技能”是 v1 里能点亮的技能。

---

## 第 1 层 · 大的认识

### 1.1 范围 {#what}
- AI Infra：降低模型训练与推理的硬件成本和延迟
- 目标：卡数更少、延迟更低、单位成本更低
- 模型效果属于算法范畴，不属于 AI Infra

### 1.2 训练与推理 {#train-vs-infer}
- 训练：更新模型参数；规模为数千卡、数周
- 推理：用已训练的模型响应请求；单次请求为秒级
- 两者的瓶颈和优化手段不同

### 1.3 计算与模型大小 {#matmul}
- 模型计算以矩阵乘法为主，适合 GPU 并行执行
- 模型大小 = 参数量 × 每个参数的字节数
- 70B 参数 × 2 字节（FP16）= 140 GB，超出单卡 80 GB，需多卡

### 1.4 单卡的三个硬约束 {#limits}
- 算力：H100 约 990 TFLOPS（FP16 稠密）
- 显存：80 GB，存放权重、KV Cache、激活
- 带宽：显存带宽约 3.35 TB/s；卡间带宽更低
- 算力 ÷ 带宽 ≈ 300 FLOP/字节；多数负载受带宽限制，而非算力

### 1.5 自回归生成 {#autoregressive}
- 大模型逐个生成 token，每个新 token 接到输入末尾
- 每生成 1 个 token = 1 次完整前向计算

### 1.6 推理指标 {#infer-metrics}
- TTFT：首 token 延迟
- TPOT：之后每个 token 的延迟
- 吞吐：单卡每秒生成的 token 总数
- 成本：每百万 token 的费用
- 延迟与吞吐相互制约

### 1.7 训练指标 {#train-metrics}
- MFU：实际用于模型计算的算力占理论算力的比例，典型值 40%–50%
- 故障恢复：大规模集群中硬件故障频繁，需从检查点重启

### 1.8 技术栈 {#stack}
| 层 | 例子 |
| --- | --- |
| 模型 | Llama、Qwen |
| 推理引擎 / 训练框架 | vLLM、SGLang / Megatron、DeepSpeed |
| 深度学习框架 | PyTorch |
| 编译器和算子 | torch.compile、Triton、CUDA kernel |
| 通信库 | NCCL |
| 硬件 | GPU、NVLink、InfiniBand |

- AI Infra 的范围：推理引擎 / 训练框架到通信库这四层

---

## 第 2 层 · 局部的认识

读完这一层，你知道几个关键机制分别是为了解决什么问题才出现的。

### 2.1 算力受限还是访存受限 {#bound}
挂在：[三个硬约束](#limits)、[矩阵乘法](#matmul)

一段计算每从显存读 1 字节，能做几次运算，叫**算术强度**。H100 每秒能算约 1000 万亿次（FP16），但每秒只能读约 3 TB，所以每读 1 字节至少要算 300 次，算力才不会闲着。达不到，就是访存受限：再快的算力也在等数据。

> 例子：厨师切菜很快，但菜一筐一筐送得慢。这时候厨房再加厨师也没用，得想办法少送几趟。

### 2.2 KV Cache {#kv-cache}
挂在：[一次只吐一个字](#autoregressive)、[三个硬约束](#limits)

每生成一个新 token，注意力都要用到前面所有 token 的中间结果（K 和 V）。每次重算太浪费，就把它们存在显存里，这就是 KV Cache。代价是：它随文本长度和同时服务的请求数一起涨，经常比模型权重本身还占显存。推理引擎的很多设计都是在管理它。

> 例子：做一道很长的计算题，把每一步的中间结果写在草稿纸上，下一步直接看，不用从头算。代价是草稿纸越用越多。

### 2.3 Prefill 和 Decode {#prefill-decode}
挂在：[一次只吐一个字](#autoregressive)、[算力受限还是访存受限](#bound)、[推理看哪些数](#infer-metrics)

一次推理分两段：
- **Prefill**：一次性读完整段输入、算出它的 KV Cache。很多 token 一起算，是**算力受限**，决定首字延迟。
- **Decode**：一个一个往外吐字。每吐一个字都要把全部权重和 KV Cache 读一遍，却只算一个 token，是**访存受限**，决定每字延迟。

两段的性质正好相反，所以优化方法也分开想。

### 2.4 批处理和连续批处理 {#batching}
挂在：[Prefill 和 Decode](#prefill-decode)、[推理看哪些数](#infer-metrics)

Decode 慢在读权重，那就读一次权重同时给很多请求用：把它们凑成一批一起算，吞吐几乎成倍上涨。老办法是凑满一批一起开始、等最慢的结束；**连续批处理**让请求随到随进、做完就走，不用互相等。

> 例子：公交车不等坐满才发，也不等全车人都到终点才上新乘客，而是每站都有人上下。

### 2.5 KV Cache 的显存管理 {#kv-memory}
挂在：[KV Cache](#kv-cache)、[批处理](#batching)

每个请求最后会生成多长，事先不知道。按最长预留显存，大部分都浪费掉；不预留又会不够。解决办法借鉴了操作系统的虚拟内存：把 KV Cache 切成小页，用到哪页分配哪页。另一个省法是让开头相同的请求（比如同一段系统提示词）共用同一份 KV Cache，叫**前缀缓存**。

### 2.6 量化 {#quant}
挂在：[三个硬约束](#limits)、[Prefill 和 Decode](#prefill-decode)

用更少的位数存每个数：从 16 位降到 8 位甚至 4 位。模型变小，一张卡放得下；Decode 要读的字节少了，也就更快。代价是精度可能下降，要在“省多少”和“掉多少”之间权衡。

### 2.7 算子融合 {#fusion}
挂在：[算力受限还是访存受限](#bound)

模型里很多步骤（加偏置、激活函数、归一化）计算量很小，时间全花在“从显存读进来、算完写回去”上。把几步合成一个 kernel，中间结果留在芯片内部，不回显存，就省掉了来回搬运。FlashAttention 就是把整个注意力计算融合起来，不再把巨大的注意力矩阵写进显存。

### 2.8 并行：把模型和数据拆到多张卡上 {#parallel}
挂在：[矩阵乘法](#matmul)、[训练和推理](#train-vs-infer)

一张卡放不下或者算太慢，就拆：
- **数据并行**：每张卡放一份完整模型，各算一部分数据
- **张量并行**：把一个矩阵切开，几张卡各算一块
- **流水线并行**：把模型的层分段，每张卡负责几层
- **专家并行**：MoE 模型里不同的专家放在不同的卡上

拆开的代价是卡之间要不停交换数据，所以怎么拆，取决于卡之间的带宽有多大。

### 2.9 集合通信 {#collective}
挂在：[并行](#parallel)、[三个硬约束](#limits)

多张卡之间交换数据，有几种固定模式：大家的结果加起来再发给每个人（AllReduce），每人拿到所有人的一块（AllGather）。同一台机器里的卡用 NVLink 连，很快；跨机器走网络，慢一个数量级。所以带宽需求大的张量并行一般放在机器内，跨机器用流水线或数据并行。

### 2.10 训练时显存都去哪了 {#train-memory}
挂在：[训练和推理](#train-vs-infer)、[三个硬约束](#limits)

训练不只要存参数，还要存梯度、优化器状态和每层的中间激活。用 Adam 和混合精度，每个参数大约要 16 字节：7B 的模型光这些就要 112 GB，还没算激活。省显存的办法：把优化器状态和梯度切到各张卡上（ZeRO / FSDP），以及不存激活、反向时重算一遍（激活重算）。

### 2.11 投机解码 {#spec-decode}
挂在：[Prefill 和 Decode](#prefill-decode)

Decode 一次只出一个字，算力大量闲着。那就让一个小模型先快速猜几个字，大模型一次把这几个字都验证掉：猜对的全收下，猜错的从错处重来。结果完全一样，出字更快。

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
挂在：[推理看哪些数](#infer-metrics)、[批处理](#batching)

把并发从 1 逐步加到几百，画出首字延迟、每字延迟和吞吐随并发变化的曲线，找出在延迟要求以内能撑住的最大并发，再换算成每百万 token 的成本。

技能：[推理压测](../../content/skills/bench.md)、[推理服务运维](../../content/skills/serving.md)

---

## 这一稿没写进来的

- AI 编译器（`ai-compiler`、`tvm`）、ONNX、TensorRT-LLM：都是“把模型变成更快的 kernel”的不同做法，可以挂在[算子融合](#fusion)下面作为第 3 层，这次先不展开
- MoE 推理、长上下文、多模态：属于第 2 层的新话题，等这三层的形状定下来再加
