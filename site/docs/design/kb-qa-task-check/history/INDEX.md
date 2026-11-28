---
title: "知识问答任务与依赖检查、实际用量追踪与管理后台 · history"
updated: "2026-10-09"
status: "history"
---

# 知识问答任务与依赖检查、实际用量追踪与管理后台 · history

不默认读，不作为当前实施输入或进度来源。现行需求：[统一 PRD](../PRD-知识问答任务与依赖检查-v1.md)；现行 STEP 与唯一进度：[验证版 STEP](../steps-verified.md)、其 §7；专题入口：[INDEX](../INDEX.md)。

## 归档范围

2026-10-09，按用户要求将本阶段其他过程文档归档。阶段根目录保留现行 PRD、验证版 STEP 和导航 INDEX；未移动其他专题、正式契约或业务源码。

| 文件 | 历史效力 | 当前替代／查询入口 |
|---|---|---|
| [steps-draft.md](steps-draft.md) | 原拆解稿，保留当时定义与拆解记录 | [验证版 STEP](../steps-verified.md) |
| [steps-candidate-r1.md](steps-candidate-r1.md) | 授权修复后的完整复审输入快照；STEP_REVIEW_READY 为历史交接状态 | [验证版 STEP](../steps-verified.md) |
| [step-audit.md](step-audit.md) | 初审、授权、r1完整复审及签发证据；不是执行记录 | 核对验证版来源、Diff及签发限制时使用 |

## 路径迁移与摘要效力

旧 `kb-qa-task-check/steps-draft.md`、`steps-candidate-r1.md`、`step-audit.md` 分别迁为同目录 `history/` 下的同名文件。未留下根目录副本、软链或第二套进度。

只做导航变换：验证版的 `source_step`、`reviewed_candidate`、`audit` 改为 `history/` 路径，并重定位四处正文链接；历史原稿与候选的相对链接按新目录重定位，`source_prd` 指向上级现行 PRD；审计链接指回上级验证版及历史原稿的新实际位置。Markdown链接的显示文字、全部 STEP 标题／依赖／正文定义／断言／完成标志／状态均保留，源文件行数与行号不变。PRD字节不变。

审计中的签发前 SHA、候选 SHA、来源摘要及当时 locator 保留历史效力，没有将它们改写为归档后摘要，也没有重新签发或宣称重新复审。审计 §2 的 `source_digest` 仍按签发时原绝对路径与签发时源字节摘要计算；其中原稿的可点击目标已指向历史目录，显示的原路径继续代表当时 locator。

以下记录归档前后SHA-256。验证方式：逐文件逆向恢复白名单导航变换后，完整字节与归档前快照一致；其摘要与签发记录一致。归档后的直接文件摘要应使用“归档后”列，不能直接拿历史签发摘要判断来源变更。业务定义未改变不等于工程门已关闭或运行验收通过。

| 文件 | 归档前 SHA-256 | 归档后 SHA-256 | 导航替换数 |
|---|---|---|---|
| [steps-verified.md](../steps-verified.md) | `6dd65f17d6cd7679e59dbeb5bd29b8f3c48b1143b810d50bc610acee3ceaaae5` | `04a829b3758976ceec5bc7170e8a7625f31196e10bdb76cd4b7cdf22f450dc8b` | 7 |
| [steps-draft.md](steps-draft.md) | `44d3c7358a9f12ac3d4238ea25ff04e93920d31b7e29015b283dcbb2a233b2a3` | `fc0f4de7325648ede132c9eb3f8cc62f9ed0468e833474f14c74fbd3926a2afb` | 153 |
| [steps-candidate-r1.md](steps-candidate-r1.md) | `b38c35db8001c57e61499477ecaefed6692b104189f7865b281c3e123e4ec785` | `eb2b158aa5a02f19cd380f0ca3614157d725bc178201edefc7ce3d39a60fd5c2` | 153 |
| [step-audit.md](step-audit.md) | `c33adb1e00ce8a1b26a6ed2ef348f6fe6f461c067ae8c2e31e5fd7d9f58397aa` | `9983dc18f76000a725ea78abb694d1c290c62bbd7d7f65550e66315cd4b002e0` | 3 |

PRD归档前后SHA-256均为 `3b881f10d1322bd5e744fa32e7437d1c10db7a6ea82e735cbef2e710139a4de0`。审查时34项来源的摘要在迁移前全部匹配，源码HEAD仍为 `6a0b41be61faf54ed66e372bd4017c2eadbda841`；归档前后未修改业务源码或契约。

归档时的进度快照为0/18 `NOT_STARTED`；此处只记录归档事实，当前进度继续仅维护在验证版 §7。G01～G04仍为UNVERIFIED，G05～G06仍为PLANNED；本轮里程碑仅提供讨论草案，正式计划与执行记录未生成，业务开发及模型／SQL／页面运行验收未开始。
