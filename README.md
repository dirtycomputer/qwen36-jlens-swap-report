# Qwen3.6-27B Jacobian Lens Swap 批量实验与机理报告

在线公开访问网页：**https://dirtycomputer.github.io/qwen36-jlens-swap-report/**

## 项目简介

在经典两跳推理问题 `"How many legs do the animals that spin webs have? Answer in one word."` 上，通过 Neuronpedia `/api/lens/prompt` 对 **Qwen/Qwen3.6-27B**（64 层 / 248K 词表）执行了 **100 组 Jacobian Lens 概念 Swap 因果实验**：

- **59 组英文主基准**：覆盖 0 / 2 / 4 / 6 / 8 / 10 只脚动物单 token + 非动物物体对照（`tables` / `chairs` / `cars` / `trees`）
- **25 组跨语言中文 Swap**：将英文 `" spiders"` 直接替换为中文动物单 token（覆盖 0～30+ 足）
- **6 组单数源词对照**：对比 `" spiders"` vs `" spider"` 对齐影响
- **10 组无干预直问真值**：验证模型自身事实认知边界

## 数据文件

- `data/batch_swap_summary.csv`：100 组实验汇总表（可直接用 Excel / pandas 打开）
- `data/batch_swap_results.json`：100 组完整逐层遥测数据（含 `L45@webs`、`L50@im_start`、`L54`、`L56`、`L60`、`L63`）
- `data/report_data.json`：网页渲染用合并数据（另含 Baseline 64 层 Jacobian Lens / Logit Lens 轨迹及 Qwen3.6-27B 词表动物单 token 盘点）
