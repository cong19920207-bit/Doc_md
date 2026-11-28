---
title: "steps-candidate-r1"
status: "STEP_REVIEW_READY"
mode: "standalone"
updated: "2026-10-09"
stage_result: "PENDING_FULL_REVIEW"
repair_round: 1
source_step: "steps-draft.md"
audit: "step-audit.md"
source_prd: "../PRD-知识问答任务与依赖检查-v1.md"
---

# steps-candidate-r1

> 本文件以只读原稿 [steps-draft.md](steps-draft.md) 为输入，由 `step-doc-review` 根据用户“确定修复”的授权局部修复 SDR-20261009-01～03。交接状态 `STEP_REVIEW_READY` 只表示可完整复审；复审结果以 [step-audit.md](step-audit.md) 为准，未签发前不得直接进入正式执行计划。本轮只修改文档，没有代码修改、模型/系统测试、发布或部署。

## 1. 输入、范围与证据效力

- 权威输入：[PRD-知识问答任务与依赖检查-v1.md](/Users/umark/Desktop/lxm-tm/Doc_md/site/docs/design/kb-qa-task-check/PRD-知识问答任务与依赖检查-v1.md)，已确认 `v1` 合并稿，更新 2026-10-08；SHA-256 `3b881f10d1322bd5e744fa32e7437d1c10db7a6ea82e735cbef2e710139a4de0`。
- 本轮源码 HEAD：`6a0b41be61faf54ed66e372bd4017c2eadbda841`；存在既有文档改动，保留不覆盖。
- 执行模式：`standalone`；18 个本期 STEP，全部 `NOT_STARTED`。
- 当前范围：①任务/依赖基础修复＋常规实际LLM用量与最小后台联动，同批交付。②和新增语义纠偏排除，③既有证据检查/一次修正复用。

统一 PRD §14 完整后台基线仍有效，但收录不等于本批重新实施全部 M01～M10。本文件保留原 `STEP-Axx/Qxx` 外部责任；本期新编号为 `STEP-CHK-xx`。旧 `DONE`、`CLOSED_WITH_REMAINING_ITEMS` 及历史通过数都不转成本期完成。`ADM-T102～111` 是 `CHK-AC16～25` 别名，只维护一套断言。

来源标签使用 `PRD / USER_DECISION / CONTRACT / REPO_BASELINE / RUNTIME / PLANNED / UNVERIFIED`。本轮正文产品决定已收录PRD，标 `PRD`，不冒充新口述决定；本轮没有 `RUNTIME` 验证。`existing` 只代表该文件/符号本轮核实存在和静态读取，不代表其中行为已运行通过。行号绑定本轮源码，后续变更须重新定位。

本文件Sxx是本轮source_id；PRD §14原后台S01～S10是另一组来源编号，保留其原义并注明“原后台”。本文件工程发现门G01～G06与原后台目标G01～G07、专题CHK-G01～G06分别按上下文识别，不互相替代。

### 1.1 来源清单

| source_id | 文件（状态） | 标签 | 实际 locator | 本轮用途 |
| --- | --- | --- | --- | --- |
| S01 | [PRD-知识问答任务与依赖检查-v1.md](../PRD-知识问答任务与依赖检查-v1.md) `existing` | PRD | §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| S02 | [contract.md](../../../contracts/kb-qa/contract.md) `existing` | CONTRACT | §9～12 | 消息、预算、Memory、编排与现有实现限制 |
| S03 | [contract.md](../../../contracts/kb-auth/contract.md) `existing` | CONTRACT | §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| S04 | [PRD-知识问答多轮对话编排-Phase1-v1.10.md](../../kb-qa-multdesign/PRD-知识问答多轮对话编排-Phase1-v1.10.md) `existing` | PRD | §20.1～20.6、§21.2～21.3 | 异常、最小事实、共享预算和成套兼容原则 |
| S05 | [steps-verified.md](../../kb-qa-multdesign/steps-verified.md) `existing` | REPO_BASELINE | L24～26、L79～87、L302～414、L3042～3046、L3128～3132、L3333～3337 | 旧责任矩阵与历史验证边界；不继承本期完成状态 |
| S06 | [INDEX.md](../../kb-admin-ui/INDEX.md) `existing` | CONTRACT | §1～5 | 沿用工作区、可读详情、权限与失败展示 |
| S10 | [tasks.py](../../../../kb-api/app/tasks.py) `existing` | REPO_BASELINE | parse_task_prep:L88；settle:L232；find_carry:L349 | 结构、状态和任务承接 |
| S11 | [recall.py](../../../../kb-api/app/recall.py) `existing` | REPO_BASELINE | parse_action:L122；recall_gaps:L409；apply_recall:L437 | 受控历史恢复、已读来源与对象变化 |
| S12 | [pipeline.py](../../../../kb-api/app/pipeline.py) `existing` | REPO_BASELINE | parse_rewrite_v3:L56；检索/生成消费者:L225/L262/L347 | 改写协议及实际知识/生成输入 |
| S13 | [main.py](../../../../kb-api/app/main.py) `existing` | REPO_BASELINE | _generate_handoff:L2989；_ask_flow:L3169；L3625～4235 | 受理、配置、编排、终态和有效范围消费 |
| S14 | [prompts.py](../../../../kb-api/app/prompts.py) `existing` | REPO_BASELINE | check_prompts:L54；slot_text:L81 | 持久化 Prompt 优先与现有有限静态校验 |
| S15 | [settings.py](../../../../kb-api/app/settings.py) `existing` | REPO_BASELINE | REWRITE_V3_PROMPT:L132；TASK_PREP_PROMPT:L189 | 源码默认正文与协议适配 |
| S16 | [models_ext.py](../../../../kb-api/app/models_ext.py) `existing` | REPO_BASELINE | ModelClients._chat:L130；_stream:L164；_iter_sse:L205 | 普通/流式 HTTP 尝试及目前未采集 usage 的事实 |
| S17 | [logs.py](../../../../kb-api/app/logs.py) `existing` | REPO_BASELINE | sanitize_runtime_fields:L81；LogStore:L113；overview_counts:L489；L35～74/L194/L270/L616 | 字段白名单、JSON 读写、旧库补列、查询与 SQL 汇总 |
| S18 | [init.sql](../../../../kb-api/sql/init.sql) `existing` | REPO_BASELINE | qa_rounds:L7～49 | 新库 Runtime DDL；目前没有实际 token/配置身份载体 |
| S19 | [exec_view.py](../../../../kb-api/app/exec_view.py) `existing` | REPO_BASELINE | _route_group:L88；_budget_group:L155；build:L182 | 七组执行详情的可读组织 |
| S20 | [overview.py](../../../../kb-api/app/overview.py) `existing` | REPO_BASELINE | compose:L42；model_usage:L93 | 现有次数/分母/覆盖展示，不是供应商 token |
| S21 | [config_store.py](../../../../kb-api/app/config_store.py) `existing` | REPO_BASELINE | ConfigStore:L218；L249/L395/L417/L466 | 包绑定、精确修订、发布与回退 |
| S22 | [admin_test_runtime.py](../../../../kb-api/app/admin_test_runtime.py) `existing` | REPO_BASELINE | BoundedModels:L28；TestLogs:L65；execute:L137；L233 | 隔离模型包装、整链路、目前本地估算用量 |
| S23 | [test_runs.py](../../../../kb-api/app/test_runs.py) `existing` | REPO_BASELINE | TestBook:L30；L124/L147/L196/L242 | 持久测试、关键用例门禁和来源撤销 |
| S24 | [purge.py](../../../../kb-api/app/purge.py) `existing` | REPO_BASELINE | L132；实际删除屏障与关联清理 | 新载体须继承实际删除与晚到写入约束 |
| S25 | [admin.js](../../../../kb-admin/admin.js) `existing` | REPO_BASELINE | detailFromRow:L981；convVersionHtml:L1268；renderConvDetail:L1309；pageOverview:L388；bindStats:L566；showTestRun:L1919 | 现有执行/版本/会话/概览/测试入口 |
| S30 | [test_m5_orchestration.py](../../../../kb-api/tests/test_m5_orchestration.py) `existing` | REPO_BASELINE | L652/L701/L748/L837/L1063/L1141/L1161/L1184 | 结构、局部任务、C02/C10/C34；测试预期须依据需求 |
| S31 | [test_m6_memory.py](../../../../kb-api/tests/test_m6_memory.py) `existing` | REPO_BASELINE | L893/L931/L958/L1105/L1271 | 缺口依赖、对象变更、共享预算和旧版本回看 |
| S32 | [test_m8_rest.py](../../../../kb-api/tests/test_m8_rest.py) `existing` | REPO_BASELINE | L231/L302/L398/L434 | 隔离、来源撤销、重启和精确修订门禁 |
| S33 | [test_m8_config.py](../../../../kb-api/tests/test_m8_config.py) `existing` | REPO_BASELINE | test_a08_t88_inflight_keeps_old_package:L67；test_a08_t89_incompatible_rollback_rejected:L80 | 受理快照和兼容门禁 |
| S34 | [test_m7_purge.py](../../../../kb-api/tests/test_m7_purge.py) `existing` | REPO_BASELINE | test_a06_t09_late_write_does_not_restore:L129；删除测试定义 | 实际删除与派生数据失效 |
| S35 | [test_admin_review_regressions.py](../../../../kb-api/tests/test_admin_review_regressions.py) `existing` | REPO_BASELINE | test_config_conflict_does_not_reveal_prompt:L98；test_purge_removes_sensitive_issue_copies:L133 | 配置/权限和受管副本回归 |
| S36 | [admin-contract.test.cjs](../../../../kb-admin/tests/admin-contract.test.cjs) `existing` | REPO_BASELINE | L1；node:test 与受控 DOM/网络 handler | 前端自动化定义；不等于真实浏览器验证 |
| S37 | [pytest.ini](../../../../kb-api/pytest.ini) `existing` | REPO_BASELINE | L1～3；pythonpath/testpaths | 后端测试配置 |
| S38 | [python](../../../../kb-api/.venv/bin/python) `existing` | REPO_BASELINE | 可执行文件存在；命令来源 S05:L87/L3333 | 仅核实入口存在；未运行 |
| S40 | [2026-10-08-任务与依赖语义纠偏.md](../../../backlog/条目/2026-10-08-任务与依赖语义纠偏.md) `existing` | PRD | 后续范围记录 | 延期候选，次数与预算未批准 |
| S41 | [2026-10-08-问答实际用量与流程追踪.md](../../../backlog/条目/2026-10-08-问答实际用量与流程追踪.md) `existing` | PRD | 已确认需求记录 | 已升格本期，不作为另一个交付批次 |

所有新字段、内部接口、Schema版本/标识、迁移脚本及新增验收材料的位置均为 `planned / PLANNED`，**按已核实的项目约定确定**；本草稿不填未经来源冻结的具体名字、值、错误码、权限或预算数字。后文“新查询/新关系/新载体”不是既存API声明。

### 1.2 关键工程发现门与非阻断风险

| 门 | 当前证据/未知 | 责任 | 处理 |
| --- | --- | --- | --- |
| G01 | 具体权威业务资料、fixture和标准标注未逐题核定；PRD §8.1/8.4已确定方法 | [STEP-CHK-01](#step-chk-01) | UNVERIFIED；先核定材料，01 provisional |
| G02 | 实际网关普通/流式usage、终帧/模型身份未实测；S16源码只证现有消费缺口 | [STEP-CHK-08](#step-chk-08) | UNVERIFIED；协议/受控响应/实际网关核查，08 provisional |
| G03 | 运行生效/定制/历史Prompt包清单和具体迁移路径未核实 | [STEP-CHK-15](#step-chk-15) | UNVERIFIED；先盘点/兼容方案，15 provisional |
| G04 | 本期模型、SQL、页面环境及生效镜像/配置未验证 | [STEP-CHK-18](#step-chk-18) | UNVERIFIED；联合取证前核查，18 provisional |
| G05 | 新任务/目标/gap/调用/config身份载体未冻结；现有原则与生产读写路径已核实 | [STEP-CHK-02](#step-chk-02)、[STEP-CHK-04](#step-chk-04)、[STEP-CHK-07](#step-chk-07)、[STEP-CHK-09](#step-chk-09)、[STEP-CHK-10](#step-chk-10) | PLANNED；各步开工先形成对应增量协议及新旧库一致设计 |
| G06 | 新usage同域查询/下钻尚不存在；已有详情/会话/概览入口已核实 | [STEP-CHK-10](#step-chk-10)、[STEP-CHK-13](#step-chk-13)、[STEP-CHK-14](#step-chk-14) | PLANNED；沿已核实接口增量定稿，不编造既存路由 |

以上属于实施前工程核查，不是重复产品确认题。已确认12项、延期1项、待产品决定0项。G01～G06仍为UNVERIFIED/PLANNED，关键门未闭合的STEP保持 `provisional`。文档复审不表示这些工程前提已满足：相关步骤只能先开展门核查；不能满足关键采集、兼容或验收前提时停止受影响步骤，门闭合前不得实施其后续动作或宣称完成。其余 `draft` 为候选阶段标记，执行进度均为 `NOT_STARTED`。

## 2. 全量输入清单与范围约束

### 2.1 本期需求/决定清单及责任

| 需求ID | 来源摘要 | 本批直接责任 | 效力 |
| --- | --- | --- | --- |
| RQ-01 | 已确认 A：基础修复；纠偏留后续记录 | [STEP-CHK-02](#step-chk-02) | 已确认；S01 §5.3 |
| RQ-02 | 已确认 B：六类各覆盖适用知识／对话状态＋H01～15，不强配全笛卡尔积 | [STEP-CHK-01](#step-chk-01)、[STEP-CHK-18](#step-chk-18) | 已确认；S01 §5.3 |
| RQ-03 | 已确认：采用下列三个子项结论 | [STEP-CHK-18](#step-chk-18) | 已确认；S01 §5.3 |
| RQ-03.1 | 已确认 A：本次引入退化需修复；确认的范围外既有问题另记 | [STEP-CHK-18](#step-chk-18) | 已确认；S01 §5.3 |
| RQ-03.2 | 已确认 A：适用冻结用例，基线／修复版各3次；波动项针对追加 | [STEP-CHK-01](#step-chk-01)、[STEP-CHK-18](#step-chk-18) | 已确认；S01 §5.3 |
| RQ-03.3 | 已确认 A：记录实际数据，不新增数值门槛，继承执行预算硬约束 | [STEP-CHK-18](#step-chk-18) | 已确认；S01 §5.3 |
| RQ-04 | 已确认（继承 Phase1 §21.2）：成套生效，旧持久化 Prompt 不覆盖新合同 | [STEP-CHK-09](#step-chk-09)、[STEP-CHK-15](#step-chk-15)、[STEP-CHK-17](#step-chk-17) | 已确认；S01 §5.3 |
| RQ-05 | 已确认：原仅①由 RQ-09 更新为①＋实际用量追踪；②排除、③复用 | [STEP-CHK-18](#step-chk-18) | 已确认；S01 §5.3 |
| RQ-06 | 已确认：绑定实际消息／版本；独立项继续，必要依赖与整体约束保留 | [STEP-CHK-03](#step-chk-03)、[STEP-CHK-04](#step-chk-04) | 已确认；S01 §5.3 |
| RQ-07 | 已延期：②及额外路由／保真检查不纳入；有具体失败证据并获得范围授权后再讨论 | 本期无实施 STEP | 延期保留，不实施 |
| RQ-08 | 已确认 B：持续保存并展示逐问句／执行／步骤实际输入、输出、总 token及汇总 | [STEP-CHK-08](#step-chk-08)、[STEP-CHK-09](#step-chk-09)、[STEP-CHK-10](#step-chk-10)、[STEP-CHK-12](#step-chk-12)、[STEP-CHK-13](#step-chk-13)、[STEP-CHK-14](#step-chk-14)、[STEP-CHK-16](#step-chk-16) | 已确认；S01 §5.3 |
| RQ-08.1 | 已确认 B：子问题可展开关联步骤／调用；共享用量明确标记、汇总一次 | [STEP-CHK-09](#step-chk-09)、[STEP-CHK-12](#step-chk-12) | 已确认；S01 §5.3 |
| RQ-09 | 已确认 A：与①基础修复同批交付，具体版本号与排期未定 | [STEP-CHK-18](#step-chk-18) | 已确认；S01 §5.3 |

父项 RQ-03 由18联合收口，三个子项分别保留；RQ-05以RQ-09的最新同批范围解释。纯范围约束不泛挂所有STEP；全体STEP仍须遵守下列排除项。

| 功能ID | 准确摘要（保留原优先级） | 本期责任/子句 | 来源 |
| --- | --- | --- | --- |
| CHK-F01 | 任务与约束忠实于用户目标；任务目标、允许范围和约束可追溯，不自行增加业务任务或阻塞前提；P0 | [STEP-CHK-02](#step-chk-02)、[STEP-CHK-07](#step-chk-07)、[STEP-CHK-11](#step-chk-11) | S01 §6.1 |
| CHK-F02 | 表达要求与历史依赖分离；普通本轮表达要求保留为回答约束；真实历史依赖明确关联任务、用途与对象；P0 | [STEP-CHK-02](#step-chk-02)、[STEP-CHK-06](#step-chk-06) | S01 §6.1 |
| CHK-F03 | 核验目标分类与绑定；当前目标取当前明确内容；历史目标绑定实际消息与版本，歧义不猜最近回答；P0 | [STEP-CHK-02](#step-chk-02)、[STEP-CHK-04](#step-chk-04)、[STEP-CHK-06](#step-chk-06) | S01 §6.1 |
| CHK-F04 | 检查任务、依赖与缺口一致性；依赖存在且无环；必要缺口未解决时不把关联任务认作就绪；原文引用存在不等于语义依赖成立；P0 | [STEP-CHK-03](#step-chk-03)、[STEP-CHK-07](#step-chk-07)、[STEP-CHK-11](#step-chk-11) | S01 §6.1 |
| CHK-F05 | 真实历史对象恢复与范围保护；优先已有相关原文；不足时复用受控 Memory；所有使用仍遵守当前会话／清空／归属边界；P0 | [STEP-CHK-04](#step-chk-04) | S01 §6.1 |
| CHK-F06 | 按任务复核缺口与必要依赖；暂缓相关任务及依赖；独立项继续；不能将未知一方写成无规则或已完成比较；P0 | [STEP-CHK-03](#step-chk-03)、[STEP-CHK-05](#step-chk-05) | S01 §6.1 |
| CHK-F07 | 统一有效任务与交接；各阶段使用同一有效范围；最终交接检查已确定对象及约束，不重扫自由文本重新猜依赖；P0 | [STEP-CHK-05](#step-chk-05)、[STEP-CHK-06](#step-chk-06)、[STEP-CHK-07](#step-chk-07)、[STEP-CHK-11](#step-chk-11)、[STEP-CHK-15](#step-chk-15)、[STEP-CHK-17](#step-chk-17) | S01 §6.1 |
| CHK-F08 | 真实缺口、系统异常与知识未知分离；已明确对象但不知道规则时进入知识查询；真实缺口定位／澄清；模型或系统异常不冒充用户条件不足；P0 | [STEP-CHK-02](#step-chk-02)、[STEP-CHK-03](#step-chk-03)、[STEP-CHK-05](#step-chk-05)、[STEP-CHK-15](#step-chk-15) | S01 §6.1 |
| CHK-F09 | 实际用量采集与步骤关联；保存供应商实际输入／输出／总 token，关联模型、执行、逻辑步骤与请求尝试；缺失标未知；P1 | [STEP-CHK-08](#step-chk-08)、[STEP-CHK-09](#step-chk-09)、[STEP-CHK-10](#step-chk-10)、[STEP-CHK-16](#step-chk-16) | S01 §6.1 |
| CHK-F10 | 按问句／子问题查看与汇总；展开任务、步骤、真实调用与共享关系；执行／会话每次真实调用汇总一次，显示已知小计与完整性；P1 | [STEP-CHK-10](#step-chk-10)、[STEP-CHK-12](#step-chk-12)、[STEP-CHK-13](#step-chk-13)、[STEP-CHK-14](#step-chk-14)、[STEP-CHK-16](#step-chk-16) | S01 §6.1 |

| 目标ID | 可观察目标 | 责任（18仅最终取证） |
| --- | --- | --- |
| CHK-G01 | 完整新问题及本轮段落去重要求，不因没有旧回答而阻止进入正确知识链路 | [STEP-CHK-02](#step-chk-02)、[STEP-CHK-06](#step-chk-06)、[STEP-CHK-18](#step-chk-18) |
| CHK-G02 | 真正依赖历史的任务必须取得正确对象；缺原文时不伪称满足要求 | [STEP-CHK-04](#step-chk-04)、[STEP-CHK-06](#step-chk-06)、[STEP-CHK-18](#step-chk-18) |
| CHK-G03 | 当前说法与旧回答核验分别定位，旧回答目标不能被无关或最近回答替代 | [STEP-CHK-02](#step-chk-02)、[STEP-CHK-04](#step-chk-04)、[STEP-CHK-06](#step-chk-06)、[STEP-CHK-18](#step-chk-18) |
| CHK-G04 | 缺口只影响相关任务及必要依赖；独立就绪项继续，对照缺一方不冒充完成 | [STEP-CHK-03](#step-chk-03)、[STEP-CHK-05](#step-chk-05)、[STEP-CHK-06](#step-chk-06)、[STEP-CHK-18](#step-chk-18) |
| CHK-G05 | 六类业务题型各覆盖适用知识／对话状态，并配合 H01～H15；分别报告误拦截与完整回答效果 | [STEP-CHK-01](#step-chk-01)、[STEP-CHK-18](#step-chk-18) |
| CHK-G06 | 常规问答可查看实际输入／输出／总 token，按原始问句、执行、子问题、步骤和真实调用追踪并汇总 | [STEP-CHK-08](#step-chk-08)、[STEP-CHK-09](#step-chk-09)、[STEP-CHK-10](#step-chk-10)、[STEP-CHK-12](#step-chk-12)、[STEP-CHK-13](#step-chk-13)、[STEP-CHK-14](#step-chk-14)、[STEP-CHK-16](#step-chk-16)、[STEP-CHK-18](#step-chk-18) |

| 决定ID | 已确认结论 | 本期承接 |
| --- | --- | --- |
| CHK-D01 | ①基础修复＋常规问答实际用量追踪，同批交付 | [STEP-CHK-18](#step-chk-18) |
| CHK-D02 | 真实依赖不得由普通表达要求或核验模式关键词直接决定 | [STEP-CHK-02](#step-chk-02)、[STEP-CHK-06](#step-chk-06) |
| CHK-D03 | 独立就绪项可以继续，必要依赖保持 | [STEP-CHK-03](#step-chk-03)、[STEP-CHK-05](#step-chk-05)、[STEP-CHK-06](#step-chk-06) |
| CHK-D04 | 本期不新增模型纠偏；后续候选已记录 | [STEP-CHK-02](#step-chk-02) |
| CHK-D05 | 六类适用组合＋H01～15；冻结条件下基线／修复版各3次；实测数据，无新增数值门槛；不扩大修复范围 | [STEP-CHK-01](#step-chk-01)、[STEP-CHK-18](#step-chk-18) |
| CHK-D06 | 必要语义及成套生效原则沿用既有确认；候选字段名、存储组织、迁移方式待实施设计 | [STEP-CHK-07](#step-chk-07)、[STEP-CHK-09](#step-chk-09)、[STEP-CHK-15](#step-chk-15) |
| CHK-D07 | 常规问答保存并展示实际输入／输出／总 token，支持子问题关联与共享去重汇总 | [STEP-CHK-08](#step-chk-08)、[STEP-CHK-09](#step-chk-09)、[STEP-CHK-10](#step-chk-10)、[STEP-CHK-12](#step-chk-12)、[STEP-CHK-13](#step-chk-13)、[STEP-CHK-14](#step-chk-14)、[STEP-CHK-16](#step-chk-16) |

| 历史问题ID | 当前状态及责任 |
| --- | --- |
| CHK-Q01 | 已由RQ-01确认；02落实无新增纠偏边界；S40后续记录，无H16必测 |
| CHK-Q02 | 已由RQ-02/03确认；01材料准备、18验收取证 |
| CHK-Q03 | 继承最小事实，无新增产品ID；07存储、11可读详情 |
| CHK-Q04 | 已由RQ-04确认；09绑定事实、15成套兼容、17原门禁 |

### 2.2 未编号约束（仅用于追踪，不新造业务需求）

| 约束ID | 来源/内容 | 责任 |
| --- | --- | --- |
| CSTR-01 | S01 §8.1/8.4：逐类适用覆盖、标准证据、fixture/环境冻结及恢复 | [STEP-CHK-01](#step-chk-01)、[STEP-CHK-18](#step-chk-18) |
| CSTR-02 | S01 §4.2：②/新增纠偏/额外Router与保真控制/通用重试/开放循环/知识索引改造/新管理页和部署排除 | 全部STEP的动作边界；不是新增功能 |
| CSTR-03 | S01 §4.1/6.5、S04 §20.3：最小事实、不记录私有长篇推理、正文独立鉴权 | [STEP-CHK-07](#step-chk-07)、[STEP-CHK-11](#step-chk-11) |
| CSTR-04 | S02 §10～11、S01 §7/11.7：继承有限执行/恢复/改写/一次答案修正预算，不增加默认数值 | [STEP-CHK-04](#step-chk-04)、[STEP-CHK-05](#step-chk-05)、[STEP-CHK-06](#step-chk-06)、[STEP-CHK-08](#step-chk-08)、[STEP-CHK-16](#step-chk-16)、[STEP-CHK-18](#step-chk-18) |
| CSTR-05 | S01 §14.18/20～23、S05：全量既有要求/责任保留，未完成有效条款不因旧DONE取消 | 原STEP外部责任；本批受影响子句见§3 |

| 排除项/技术债 | 本期处理 | 后续/原责任 |
| --- | --- | --- |
| ②证据覆盖/自动补检索、额外Router/保真控制 | RQ-07延期；本批无实施/必测 | 须具体新证据和范围授权后再讨论 |
| 语义纠偏新模型请求/H16 | RQ-01排除；已有后续记录 | S40；次数/预算/开关未批准 |
| ③既有证据检查/一次修正 | 06保护消费、18受影响回归 | 不增加逐任务知识/生成/检查系统 |
| 知识内容/索引重建/检索算法/一般生成质量 | 非本期；问题先核实，确认范围外另记 | 不通过改标准/弱断言使验收通过 |
| 新管理页/整壳改版/生产发布部署/金额计费/自动价值分数 | 不实施，复用入口做人工评估 | 没有新增负责人、版本日期或排期承诺 |
| 全Generate职责、旧完整变量/渲染/长度静态验证、关键用例编辑删除、旧诊断完整筛选等 | S03 §14有效未完成条款保留；仅新协议必需部分进入15 | 原A10/A11/A12/A18等责任；不整包补缺 |
| 用量后续记录 | 已升格本期，非延期功能 | S41指向本PRD；不另建重复需求文档 |

### 2.3 B/H 原编号与验收材料责任

| ID | 原义 | 本期责任 |
| --- | --- | --- |
| B01 | 单一问题 | [STEP-CHK-01](#step-chk-01)、[STEP-CHK-18](#step-chk-18) |
| B02 | 独立多问 | [STEP-CHK-01](#step-chk-01)、[STEP-CHK-18](#step-chk-18) |
| B03 | 对照 | [STEP-CHK-01](#step-chk-01)、[STEP-CHK-18](#step-chk-18) |
| B04 | 关联 | [STEP-CHK-01](#step-chk-01)、[STEP-CHK-18](#step-chk-18) |
| B05 | 原始链接支付多问；四个组织部分不固定任务数 | [STEP-CHK-01](#step-chk-01)、[STEP-CHK-18](#step-chk-18) |
| B06 | 上下游依赖问题 | [STEP-CHK-01](#step-chk-01)、[STEP-CHK-18](#step-chk-18) |
| H01 | 原始新问题→AC01 | [STEP-CHK-02](#step-chk-02)、[STEP-CHK-06](#step-chk-06)、[STEP-CHK-18](#step-chk-18) |
| H02 | 普通表达去重→AC02 | [STEP-CHK-02](#step-chk-02)、[STEP-CHK-06](#step-chk-06)、[STEP-CHK-18](#step-chk-18) |
| H03/H04 | 模型普通去重建议，无历史/无关历史→AC03 | [STEP-CHK-02](#step-chk-02)、[STEP-CHK-18](#step-chk-18) |
| H05 | 真正历史去重→AC04 | [STEP-CHK-04](#step-chk-04)、[STEP-CHK-06](#step-chk-06)、[STEP-CHK-18](#step-chk-18) |
| H06 | 指定较早/旧回答版本→AC05 | [STEP-CHK-04](#step-chk-04)、[STEP-CHK-18](#step-chk-18) |
| H07 | 候选/缺失/关闭/清空/不可见→AC06 | [STEP-CHK-04](#step-chk-04)、[STEP-CHK-18](#step-chk-18) |
| H08/H09 | 当前说法/旧回答核验→AC07 | [STEP-CHK-02](#step-chk-02)、[STEP-CHK-04](#step-chk-04)、[STEP-CHK-06](#step-chk-06)、[STEP-CHK-18](#step-chk-18) |
| H10 | Router false后真实缺口→AC08 | [STEP-CHK-04](#step-chk-04)、[STEP-CHK-18](#step-chk-18) |
| H11 | 准备/改写局部缺口→AC10 | [STEP-CHK-03](#step-chk-03)、[STEP-CHK-05](#step-chk-05)、[STEP-CHK-06](#step-chk-06)、[STEP-CHK-18](#step-chk-18) |
| H12 | 比较/整体组合→AC11 | [STEP-CHK-03](#step-chk-03)、[STEP-CHK-05](#step-chk-05)、[STEP-CHK-06](#step-chk-06)、[STEP-CHK-18](#step-chk-18) |
| H13 | 非法/状态矛盾→AC12 | [STEP-CHK-02](#step-chk-02)、[STEP-CHK-03](#step-chk-03)、[STEP-CHK-18](#step-chk-18) |
| H14 | 预算/异常/权限→AC13 | [STEP-CHK-04](#step-chk-04)、[STEP-CHK-05](#step-chk-05)、[STEP-CHK-18](#step-chk-18) |
| H15 | 旧Prompt/记录/刷新/回退→AC14 | [STEP-CHK-07](#step-chk-07)、[STEP-CHK-15](#step-chk-15)、[STEP-CHK-17](#step-chk-17)、[STEP-CHK-18](#step-chk-18) |
| H16 | 未来语义纠偏评估 | 延期；无本期STEP/必测 |

## 3. 完整后台基线继承与影响映射

本节覆盖的是**全量有效要求已有责任**，不将所有历史验收当本批重新实现/重跑。原STEP编号均在S05可查，本节写 `原Axx/Qxx`；其历史状态不改变本期进度。已冻结工程基线沿现行合同继续有效，新增字段/Schema/迁移待工程定稿。

| 需求ID | 现行准确摘要 | 外部原责任 | 本批动作 |
| --- | --- | --- | --- |
| ADM-R01 | 会话/消息/版本真实查阅及单会话超管删除 | 原A05/A06 | 继承约束；仅§3.4列子句受影响 |
| ADM-R02 | 单次执行与步骤/证据追踪，只读 | 原A07 | 继承约束；仅§3.4列子句受影响 |
| ADM-R03 | 固定规则只读、合法配置与独立话术池 | 原A09 | 继承约束；仅§3.4列子句受影响 |
| ADM-R04 | 职责 Prompt、精确版本、独立调试 | 原A10/A11/A12 | 继承约束；仅§3.4列子句受影响 |
| ADM-R05 | 来源、两类索引及覆盖/作业 | 原A13/A14 | 继承约束；仅§3.4列子句受影响 |
| ADM-R06 | 可靠统计、资格/分母与未知口径 | 原A15 | 继承约束；仅§3.4列子句受影响 |
| ADM-R07 | 按版本反馈与轻量问题处理 | 原A16/A17 | 继承约束；仅§3.4列子句受影响 |
| ADM-R08 | 真实依赖/保存/索引异常及证书 | 原A18 | 继承约束；仅§3.4列子句受影响 |
| ADM-R09 | 账号角色、动作权限和旧授权兼容 | 原A01/A03 | 继承约束；仅§3.4列子句受影响 |
| ADM-R10 | 审计和高风险写入留痕 | 原A02 | 继承约束；仅§3.4列子句受影响 |
| ADM-R11 | 发布、回退与精确配置包 | 原A08/A12 | 继承约束；仅§3.4列子句受影响 |
| ADM-R12 | 关联查询和错误/分页一致性 | 原A04（列表/分页/渲染）＋A09/A10（离页/失败保存） | 继承约束；仅§3.4列子句受影响 |
| ADM-R13 | 旧数据/旧写接口及源权限兼容 | 原A19 | 继承约束；仅§3.4列子句受影响 |
| ADM-R14 | 文档状态与实施前置不伪造 | 原A19 | 继承约束；仅§3.4列子句受影响 |
| ADM-R15 | 本轮评审确认的登录、权限、调试、发布、索引与读取审计补充 | 原A01(T96)/A02(T101)/A11(T97/98)/A12(T99)/A13(T100)/A19(T95) | 继承约束；仅§3.4列子句受影响 |
| ADM-R16 | S10 本期任务核验与常规实际用量的最小后台联动 | 无旧新增映射 | [STEP-CHK-07](#step-chk-07)、[STEP-CHK-08](#step-chk-08)、[STEP-CHK-09](#step-chk-09)、[STEP-CHK-10](#step-chk-10)、[STEP-CHK-11](#step-chk-11)、[STEP-CHK-12](#step-chk-12)、[STEP-CHK-13](#step-chk-13)、[STEP-CHK-14](#step-chk-14)、[STEP-CHK-15](#step-chk-15)、[STEP-CHK-16](#step-chk-16)、[STEP-CHK-17](#step-chk-17)；按AC16～25子句负责 |

### 3.1 原101条验收的逐组精确责任

| 外部原STEP | 全部验收ID | 原矩阵locator/继承动作 |
| --- | --- | --- |
| 原STEP-A01 | ADM-T74、ADM-T78、ADM-T96 | S05 L396～414；未受影响不新增实施任务 |
| 原STEP-A02 | ADM-T81、ADM-T82、ADM-T83、ADM-T84、ADM-T85、ADM-T86、ADM-T101 | S05 L396～414；未受影响不新增实施任务 |
| 原STEP-A03 | ADM-T75、ADM-T76、ADM-T77、ADM-T79、ADM-T80 | S05 L396～414；未受影响不新增实施任务 |
| 原STEP-A04 | ADM-T91、ADM-T92 | S05 L396～414；未受影响不新增实施任务 |
| 原STEP-A05 | ADM-T01、ADM-T02、ADM-T03、ADM-T04、ADM-T05、ADM-T06、ADM-T07、ADM-T10 | S05 L396～414；未受影响不新增实施任务 |
| 原STEP-A06 | ADM-T08、ADM-T09 | S05 L396～414；未受影响不新增实施任务 |
| 原STEP-A07 | ADM-T11、ADM-T12、ADM-T13、ADM-T14、ADM-T15、ADM-T16、ADM-T17、ADM-T18、ADM-T19、ADM-T20、ADM-T73 | S05 L396～414；未受影响不新增实施任务 |
| 原STEP-A08 | ADM-T24、ADM-T87、ADM-T88、ADM-T89、ADM-T90 | S05 L396～414；未受影响不新增实施任务 |
| 原STEP-A09 | ADM-T21、ADM-T22、ADM-T23、ADM-T25、ADM-T26、ADM-T27、ADM-T28 | S05 L396～414；未受影响不新增实施任务 |
| 原STEP-A10 | ADM-T29、ADM-T30、ADM-T36、ADM-T40 | S05 L396～414；未受影响不新增实施任务 |
| 原STEP-A11 | ADM-T31、ADM-T32、ADM-T33、ADM-T34、ADM-T35、ADM-T37、ADM-T38、ADM-T39、ADM-T97、ADM-T98 | S05 L396～414；未受影响不新增实施任务 |
| 原STEP-A12 | ADM-T99 | S05 L396～414；未受影响不新增实施任务 |
| 原STEP-A13 | ADM-T41、ADM-T42、ADM-T43、ADM-T47、ADM-T100 | S05 L396～414；未受影响不新增实施任务 |
| 原STEP-A14 | ADM-T44、ADM-T45、ADM-T46、ADM-T48 | S05 L396～414；未受影响不新增实施任务 |
| 原STEP-A15 | ADM-T49、ADM-T50、ADM-T51、ADM-T52、ADM-T53、ADM-T54、ADM-T55、ADM-T56、ADM-T57、ADM-T58 | S05 L396～414；未受影响不新增实施任务 |
| 原STEP-A16 | ADM-T59、ADM-T60 | S05 L396～414；未受影响不新增实施任务 |
| 原STEP-A17 | ADM-T61、ADM-T62、ADM-T63、ADM-T64 | S05 L396～414；未受影响不新增实施任务 |
| 原STEP-A18 | ADM-T65、ADM-T66、ADM-T67、ADM-T68、ADM-T69、ADM-T70、ADM-T71、ADM-T72 | S05 L396～414；未受影响不新增实施任务 |
| 原STEP-A19 | ADM-T93、ADM-T94、ADM-T95 | S05 L396～414；未受影响不新增实施任务 |

T35主责原A11但删除子句依赖原A06；T64主责原A17也依赖A06。T93主责原A19：消息/payload子句依赖原Q01，配置/Prompt子句依赖原A01+A08，反馈子句依赖原A16。T94只核对既有块接入状态，不要求A05/A08/A16全部完成；T95登录基线检查无前置。R12不只A04，还保留A09/A10的离页与失败编辑保护（S05 L296/302/341/3042～3046）。

### 3.2 全量决定与工程交接清单

| 决定ID | 现行结论 | 继承承接（按正文/分工整理） |
| --- | --- | --- |
| ADM-D01 | **已确认**：固定规则只读；其他已正式接入、定义合法范围且不突破产品边界的运行参数可配置；未冻结参数只读显示待定/未接入 | 原A09 |
| ADM-D02 | **已确认**：配置和 Prompt 共用版本化配置包，草稿不生效；新接受执行取当前包，在途不混用；刷新保持原问题语境/时间但使用刷新请求被接受时的有效配置 | 原A08＋A10/A11/A12 |
| ADM-D03 | **已确认并调整**：单职责与整链路独立调试；支持合成材料及已获权真实对话直接带入隔离 test_run，包括其他用户会话；不冒用原用户、不写回生产会话、不扩大生产 Memory 权限。整链路记忆检索只使用本次带入范围的隔离副本 | 原A11 |
| ADM-D04 | **已确认**：知识来源、Knowledge 索引、Conversation Memory 索引分开；知识源只读，受控重建/回填/重试留任务记录；重叠范围任务不重复受理；不做在线 PRD 编辑 | 原A13/A14 |
| ADM-D05 | **已确认**：新增轻量运行概览，指标声明分母/覆盖/未知；旧功能热度保持资格、去重与有界读取说明；不扩展为 BI 平台 | 原A15 |
| ADM-D06 | **已确认**：反馈按版本只读，另建轻量人工问题记录/单处理人/状态；串联反馈、执行、调试、发布和结论，不自动改答案或关闭问题 | 原A16/A17 |
| ADM-D07 | **已确认并补充**：工作台统一登录；保留管理 UI 门禁/页级 API 分层；配置/Prompt 查看与编辑分离，调试/发布独立授权；旧接口同步执行新查看权限，显式迁移不自动扩权 | 原A19/A01/A03 |
| ADM-D08 | **已确认**：新增授权诊断与异常查看，M08 只观察、定位和跳转处理；不增后台保存重试/强制解锁/执行中途恢复；保留证书 | 原A18 |
| ADM-D09 | **已确认并区分读写**：高风险写需要可靠审计，审计明确不可用时阻止新的高风险写；敏感正文读取尽力留审计，审计失败不阻断已授权读取 | 原A02 |
| ADM-D10 | **已确认**：不做批量正文导出、复杂审批、自动调优、自动回退、全量文档编辑等扩展；受管调试/问题副本受实际删除约束，本期范围到此收口 | 原相关原STEP范围约束；受管副本A06/A11/A17 |

| 确认ID | 现行结论 | 继承承接 |
| --- | --- | --- |
| ADM-C04 | A：工作台统一登录；具体能力继续独立鉴权 | 原A19/A01 |
| ADM-C05 | A：固定规则只读，其他正式接入且有合法范围的运行参数可配置 | 原A09 |
| ADM-C06 | A：配置/Prompt 统一“草稿→测试→发布”，支持兼容回退 | 原A08/A10/A11/A12 |
| ADM-C07 | A：主动刷新采用刷新请求被接受时的有效配置，原问题语境/时间快照保持 | 原A08＋Q08 |
| ADM-C08 | A：新增管理能力按角色独立授权，旧角色不自动扩权 | 原A01/A03 |
| ADM-C09 | A：单职责调试与整链路测试同时提供 | 原A11 |
| ADM-C10 | B：有权管理员可将其他用户真实对话直接带入隔离调试；整链路记忆检索只使用本次带入范围的隔离副本，不读生产记忆索引 | 原A11 |
| ADM-C11 | A：知识来源、Knowledge 索引、Conversation Memory 索引分开管理 | 原A13/A14 |
| ADM-C12 | A：增加轻量运行概览，不扩为 BI | 原A15 |
| ADM-C13 | A：增加轻量人工问题记录 | 原A16/A17 |
| ADM-C14 | A：M08 只观察、定位、跳转处理，不直接恢复生产问答 | 原A18 |
| ADM-C15 | A：审计明确不可用时阻断新的高风险写操作 | 原A02 |
| ADM-C16 | A：冻结本期非目标清单，范围到此收口 | 原相关原STEP范围约束 |
| ADM-C17 | A：配置/Prompt 的查看与编辑权限分离 | 原A01 |
| ADM-C18 | A：旧 `/config` 等入口同步执行新的查看权限，无兼容绕过 | 原A01 |
| ADM-C19 | A：受影响关键必测必须达到预期后才允许发布 | 原A12 |
| ADM-C20 | A：已接受独立测试在离页/断线后继续，在预算内完成并按同一 test_run 查询 | 原A11 |
| ADM-C21 | A：范围重叠的索引任务不重复受理，跳转已有任务 | 原A13 |
| ADM-C22 | C：已授权敏感正文读取不因审计失败阻断；审计尽力记录 | 原A02 |

ADM-C01～03只在S01 §14.22.1.1声明继承既有范围/基线，未分别定义三项内容，不能补造独立语义或精确主责。本节D/C承接是按现行正文和原STEP分工整理，**不是声称旧文已有逐D/C主责矩阵**。

| 工程ID | 增量待定范围（沿原边界） | 既有责任 | 本期增量 |
| --- | --- | --- | --- |
| ADM-E01 | 页面与查询 API、分页/排序/查询限额、错误返回、时区展示、旧接口适配、安全防护 | 原A04 | 10～14 新查询/展示接入 |
| ADM-E02 | Prompt 注册槽位、变量/渲染、Schema/代码兼容、配置包存储及并发生效 | 原A08/A10 | 02/04/15/17新协议/旧包兼容 |
| ADM-E03 | 独立测试载体、跨用户已授权真实快照、test_run 持续执行/查询、资源限额、权限撤销、删除传播 | 原A11 | 16实际用量/步骤/隔离结果 |
| ADM-E04 | 新指标事件、来源覆盖、旧热度窗口、反馈时间与队列查询、统计缓存失效 | 原A15 | 10/14实际token及覆盖 |
| ADM-E05 | 管理问题/追加处理记录、原文引用和敏感摘要的权限及删除关联 | 原A17 | 09新数据若进入受管副本沿删除关系；不扩问题平台 |
| ADM-E06 | 新权限注册及旧角色映射、配置/Prompt 查看与编辑拆分、旧读写 API 的统一鉴权迁移 | 原A01 | 沿已有权限；09～14/16不新增权限值 |
| ADM-E07 | 操作审计事件、可靠受理/结果关联、高风险写失败处置、敏感读取审计失败观测、删除后最小留痕 | 原A02 | 沿既有审计；不重设计审计平台 |

ADM-E01/E04/E06/E07 已有历史冻结证据分别在S05 L79/82/85/86，现行具体合同S03 §10～13；不因PRD总述重开产品确认。其余已接入工程事实也以现行合同为准；本批只补新Schema/用量/查询所需增量。

### 3.3 Phase1独立命名空间和模块/目标/来源清单

| 原Phase1需求（非本期同名RQ） | 准确摘要 | 原STEP责任 |
| --- | --- | --- |
| Phase1-RQ-01 | Router 六类及 conversation_task | 原Q11/Q12/Q20 |
| Phase1-RQ-02 | 独立任务可部分交付 | 原Q13 |
| Phase1-RQ-03 | 混合越界执行允许部分 | 原Q13 |
| Phase1-RQ-04 | 清空显示并切断语境 | 原Q04 |
| Phase1-RQ-05 | 取消 40 上限/自动淘汰 | 原Q03 |
| Phase1-RQ-06 | 刷新、原快照和旧版本 | 原Q08/Q20 |
| Phase1-RQ-07 | 同会话互斥不排队 | 原Q07 |
| Phase1-RQ-08 | 保存优先与有限同文补写 | 原Q01（User先存）/Q09（Assistant补写） |
| Phase1-RQ-09 | 客户端断线不单独终止 | 原Q10 |
| Phase1-RQ-10 | 本轮原文检查及最多一次修正 | 原Q19 |
| Phase1-RQ-11 | 统一知识授权、不等于管理权限 | 原Q18 |
| Phase1-RQ-12 | 可靠旧历史迁移/覆盖 | 原Q06（迁移）/Q14（索引） |
| Phase1-RQ-13 | 严格时间定位后必要补读 | 原Q15 |
| Phase1-RQ-14 | 正常回复版本赞踩、实际知识调用热度 | 原Q21 |
| Phase1-RQ-15 | 仅超管物理删除单会话 | 原A06 |
| Phase1-RQ-16 | 内部团队、能力 A | 原Q12 |
| Phase1-RQ-17 | Memory 只在当前 Conversation | 原Q15 |
| Phase1-RQ-18 | L1 10 完整回合/5000 tokens | 原Q05 |
| Phase1-RQ-19 | 用户隐藏、管理员实际删除 | 原Q01（字段）/Q03（行为） |
| Phase1-RQ-20 | 按缺口受控循环 | 原Q14/Q15/Q16 |

| 原工程项 | 保留边界 | 本期相关消费 |
| --- | --- | --- |
| Phase1-E01 | 消息/执行/答案版本、任务/gap、Runtime/工具/检查的正式 Schema 和接口；本文只写最小业务语义，正式类型/错误码不冒充已定。 | 02/04/07/09/10协议增量 |
| Phase1-E02 | 除固定值外的预算、技术重试、时长、并行、回复预留；不填写新默认数值，无合法配置不启用相关循环/测试。 | 04/05/06/08/16预算继承 |
| Phase1-E03 | 混合召回/重排/接受策略与置信度阈值；以测试和接入合同定，不能预设 0.7、Top 1 必信等。 | 保持原召回/阈值，不优化检索 |
| Phase1-E04 | 索引底层、旧数据映射/去重、覆盖/空洞、回填和失效传播；区分可观察目标与未实现机制，未接入不显示完成。 | 09派生清理继承；不重建索引 |
| Phase1-E05 | 旧链路/字段/Prompt/统计兼容、草稿展示、SSE/重连；草稿是否曾展示保持未知/待定，不取消流式，不猜新事件协议。 | 08流式、15兼容及旧未知 |
| Phase1-E06 | 幂等、快照、补写承载/次数、Runtime 单独失败、竞态、服务故障收敛；不新增后台强制恢复；消息/Runtime保存分别按真实来源。 | 07/09真实保存，原互斥/补写不改 |
| Phase1-E07 | 实际删除事务、清理失败、残留阻断及必要审计；只确认超管单会话范围；原文及派生副本按关联失效，不宣称备份删除。 | 09/16实际删除与副本传播 |
| Phase1-E08 | 时区来源、相对时间、知识适用版本/覆盖及元信息；不把聊天时间、hash或配置版本当知识生效版本。 | 01/18快照标准、10/14同时间口径 |

M01～M10、原后台目标G01～G07及原后台来源S01～S10保留PRD §14原义。下表仅列本批触点；实际关键使用场景仍见PRD §14.3.2，不把来源编号当使用场景或改成新需求。

| 模块 | 原责任/本批触点 |
| --- | --- |
| M01 会话消息版本 | 原A05/A06；13问句/版本/无保存exec入口，14会话汇总，09生命周期 |
| M02 执行详情 | 原A07；07事实、11核验展示、12调用用量 |
| M03 参数/话术 | 原A09；15/17受影响包兼容与门禁，不改固定规则 |
| M04 Prompt/调试 | 原A10/A11/A12；15/16/17新协议、隔离用量与关键必测 |
| M05 知识/Memory索引 | 原A13/A14；继承；不实施知识或索引改造 |
| M06 概览/统计 | 原A15；10/14新增实际用量及同口径下钻 |
| M07 反馈/问题 | 原A16/A17；继承源权限/受管副本，未受影响部分不扩修 |
| M08 诊断/异常 | 原A18；沿只读/有限观察，不补完整诊断平台 |
| M09 账号角色权限 | 原A01/A03；既有独立授权继承，无新增权限决策 |
| M10 操作审计 | 原A02；读取尽力审计/高风险写门禁继承，不扩审计平台 |

| 原后台目标/来源（与本文件source_id区分） | 原义及继承/本批说明 |
| --- | --- |
| G01（目标） | 查询不依赖直接查数据库、准确分页；原A04，本批10～14沿原查询/错误/权限 |
| G02（目标） | 回答可追溯至执行/输入/证据/配置，缺失明确；原A07，本批07/09/12/13增量 |
| G03（目标） | 修改可控，草稿/校验/测试/发布/回退；原A08，本批15/17兼容 |
| G04（目标） | 业务/执行/检查/完整性/消息/Runtime保存状态不混淆；原A07，本批07/11/12 |
| G05（目标） | 统计可解释，分子/分母/单位/时间/覆盖/未知；原A15，本批10/14 |
| G06（目标） | 权限和删除有效，仅超管实际删除，缓存/快照/引用不绕失效；原A01/A06，本批09～14/16继承 |
| G07（目标） | 不重做已有账号/角色/证书/健康/热度/反馈，登记旧接口迁移影响；原A19，本批保持该约束 |
| 原后台S01～S09（来源） | PRD/契约/固定代码来源；详见PRD §14.0.2/14.24；不是九个场景，也不生成新STEP责任 |
| 原后台S10（来源） | 任务核验＋实际用量已确认专题来源，现主文§1～13；与本文件S10 tasks.py来源区分 |

### 3.4 本批对历史验收的影响（仅子条款）

| 历史验收集合 | 保护的子条款 | 本期承接 |
| --- | --- | --- |
| T04～07、T11～20、T73 | 一问多执行/版本、多维结果、原初判/逐gap/旧未知/正文权限 | [STEP-CHK-07](#step-chk-07)、[STEP-CHK-09](#step-chk-09)、[STEP-CHK-11](#step-chk-11)、[STEP-CHK-12](#step-chk-12)、[STEP-CHK-13](#step-chk-13) |
| T21～25、T29/30、T36/40、T87～90、T93配置子句、T96/99 | 有限预算、精确修订、草稿不生效、在途绑定及关键必测 | [STEP-CHK-09](#step-chk-09)、[STEP-CHK-15](#step-chk-15)、[STEP-CHK-17](#step-chk-17) |
| T31～39、T97/98 | 隔离持续查询、实际/模拟、来源/权限/删除，测试不进生产 | [STEP-CHK-09](#step-chk-09)、[STEP-CHK-16](#step-chk-16)、[STEP-CHK-17](#step-chk-17) |
| T49～58及T11 | 逻辑回合/执行/重传、Knowledge资格、去重、分母/时间/覆盖/下钻 | [STEP-CHK-10](#step-chk-10)、[STEP-CHK-14](#step-chk-14) |
| T08/09、T35、T64、T74/77/80、T85/86、T91/92、T96～98、T101 | 新载体/副本删除、晚到写屏障、安全渲染、源/目标/正文分别鉴权 | [STEP-CHK-09](#step-chk-09)、[STEP-CHK-10](#step-chk-10)、[STEP-CHK-11](#step-chk-11)、[STEP-CHK-12](#step-chk-12)、[STEP-CHK-13](#step-chk-13)、[STEP-CHK-14](#step-chk-14)、[STEP-CHK-16](#step-chk-16) |
| T65～70、T94 | 异常不当业务成功、读取不触发模型/恢复，观察范围不扩大 | [STEP-CHK-07](#step-chk-07)、[STEP-CHK-11](#step-chk-11)、[STEP-CHK-18](#step-chk-18) |

本节T简称均为ADM-T；没有映射为“本期完成整条T”。只有实际受影响的子条款进入回归，未受影响功能保留外部原责任。

## 4. STEP总览与依赖

| 本期STEP | 单一目标 | 直接前置 | 草稿状态 |
| --- | --- | --- | --- |
| [STEP-CHK-01](#step-chk-01) 制作冻结验收材料 | 形成逐类可追溯、可恢复的业务/历史 fixture 与标准证据清单。 | 无 | provisional |
| [STEP-CHK-02](#step-chk-02) 形成忠实的任务准备协议 | 任务准备能区分本轮表达与真实历史用途，非法输出不被解释为无依赖。 | 无 | draft |
| [STEP-CHK-03](#step-chk-03) 复核任务缺口与依赖就绪 | 每次对象/缺口变化后，任务就绪与必要依赖一致，独立项可继续。 | [STEP-CHK-02](#step-chk-02) | draft |
| [STEP-CHK-04](#step-chk-04) 绑定真实历史消息与版本 | 历史要求只使用正确且当前可读的消息/版本，未知目标不猜最近回答。 | [STEP-CHK-02](#step-chk-02)、[STEP-CHK-03](#step-chk-03) | draft |
| [STEP-CHK-05](#step-chk-05) 处理改写阶段局部缺口 | Rewriter 暴露缺口后只暂缓相关项，按原预算最多再次改写一次。 | [STEP-CHK-03](#step-chk-03)、[STEP-CHK-04](#step-chk-04) | draft |
| [STEP-CHK-06](#step-chk-06) 统一最终有效输入 | 检索、生成、证据检查与修正均使用同一有效任务/对象/约束范围。 | [STEP-CHK-02](#step-chk-02)、[STEP-CHK-04](#step-chk-04)、[STEP-CHK-05](#step-chk-05) | draft |
| [STEP-CHK-07](#step-chk-07) 保存任务核验的最小执行事实 | 重新读取执行时可区分原始初判、最终范围及各项真实未完成原因。 | [STEP-CHK-06](#step-chk-06) | draft |
| [STEP-CHK-08](#step-chk-08) 采集每次真实请求的 usage | 普通、流式及兼容回退中的每次真实 LLM HTTP 尝试产生可核验的实际用量事实。 | 无 | provisional |
| [STEP-CHK-09](#step-chk-09) 持久化调用及其真实归属 | 每次实际请求与任务/步骤/执行/配置身份成套保存，重开仍读同一事实。 | [STEP-CHK-07](#step-chk-07)、[STEP-CHK-08](#step-chk-08) | draft |
| [STEP-CHK-10](#step-chk-10) 提供授权用量查询与去重汇总 | 逐调用和执行/问句/会话汇总使用同一数据域/过滤条件，未知覆盖可核验。 | [STEP-CHK-09](#step-chk-09) | draft |
| [STEP-CHK-11](#step-chk-11) 展示可读的任务核验结果 | 后台执行详情可读地区分初判、最终任务/依赖/目标与各项完成原因。 | [STEP-CHK-07](#step-chk-07) | draft |
| [STEP-CHK-12](#step-chk-12) 展示子问题步骤与真实调用用量 | 执行详情可按子问题展开步骤/请求，实际整次共享量及缺失清楚可见。 | [STEP-CHK-09](#step-chk-09)、[STEP-CHK-10](#step-chk-10) | draft |
| [STEP-CHK-13](#step-chk-13) 补齐问句与回答版本的执行入口 | 从原始问句或选定回答版本可查看真实执行，包括没有保存答案的尝试。 | [STEP-CHK-10](#step-chk-10)、[STEP-CHK-12](#step-chk-12) | draft |
| [STEP-CHK-14](#step-chk-14) 展示会话与概览的实际用量汇总 | 既有会话/概览显示可靠实际用量，按同域同条件下钻到真实执行。 | [STEP-CHK-10](#step-chk-10)、[STEP-CHK-13](#step-chk-13) | draft |
| [STEP-CHK-15](#step-chk-15) 保证 Prompt 与解析器成套兼容 | 受影响职责的新协议、定制包和旧记录具备可核查的兼容升级/回退方案。 | [STEP-CHK-02](#step-chk-02)、[STEP-CHK-06](#step-chk-06)、[STEP-CHK-09](#step-chk-09) | provisional |
| [STEP-CHK-16](#step-chk-16) 接入隔离测试的实际流程与用量 | 单职责/整链路隔离测试可持久查看受影响断言、实际步骤与实际/估算用量。 | [STEP-CHK-06](#step-chk-06)、[STEP-CHK-08](#step-chk-08)、[STEP-CHK-09](#step-chk-09)、[STEP-CHK-15](#step-chk-15) | draft |
| [STEP-CHK-17](#step-chk-17) 落实受影响关键必测发布门禁 | 仅精确候选修订的真实受影响关键测试达到预期，才具备发布/兼容回退资格。 | [STEP-CHK-15](#step-chk-15)、[STEP-CHK-16](#step-chk-16) | draft |
| [STEP-CHK-18](#step-chk-18) 取得本期联合验收证据 | 按冻结方法证明①修复与实际用量同批达到约定可观察验收，并分类记录剩余问题。 | [STEP-CHK-01](#step-chk-01)、[STEP-CHK-06](#step-chk-06)、[STEP-CHK-11](#step-chk-11)、[STEP-CHK-12](#step-chk-12)、[STEP-CHK-13](#step-chk-13)、[STEP-CHK-14](#step-chk-14)、[STEP-CHK-17](#step-chk-17) | provisional |

编号不是隐式依赖；02与08可并行，01可先独立准备。主链02→03→04→05→06；07/11为事实展示，08→09→10→12/13/14为用量链；15→16→17为兼容/测试/发布门禁，18联合取证。每步未满足显式依赖时停止该步，继续不依赖它的已授权工作。

## 5. 验收→STEP的独立子句映射

| 验收ID（S01 §8.2/8.5/8.6） | 原可观察预期 | 直接责任子句 | 最终联合证据 |
| --- | --- | --- | --- |
| CHK-AC01 | 不索要此前回答，按就绪任务进入知识链路；完整业务答案另按文档核验 | STEP-CHK-02：准备阶段完整新问题不要求旧回答<br>STEP-CHK-06：完整新问题进入正确知识链路 | [STEP-CHK-18](#step-chk-18) |
| CHK-AC02 | 表达约束实际送达，不创建历史阻塞 | STEP-CHK-02：本轮表达约束保留<br>STEP-CHK-06：当前表达约束送达 | [STEP-CHK-18](#step-chk-18) |
| CHK-AC03 | 不因建议强加历史；无关旧回答不能用来掩盖错误前提 | STEP-CHK-02：普通模型建议不增历史前提 | [STEP-CHK-18](#step-chk-18) |
| CHK-AC04 | 生成收到正确原文及有效约束，不仅是一个“有历史”布尔值 | STEP-CHK-04：历史去重定位正确原文<br>STEP-CHK-06：正确历史原文及约束到生成 | [STEP-CHK-18](#step-chk-18) |
| CHK-AC05 | 使用指定消息／版本，不统一换最近回答 | STEP-CHK-04：指定较早/旧版本和旧澄清版本 | [STEP-CHK-18](#step-chk-18) |
| CHK-AC06 | 目标不明则澄清，真实缺口如实说明；独立项继续；不猜第一项、不越界、不取消要求 | STEP-CHK-04：多候选/缺失/关闭/清空/不可见 | [STEP-CHK-18](#step-chk-18) |
| CHK-AC07 | 前者绑定当前明确说法；后者读取对应旧回答；不能只按“核验”模式取旧目标 | STEP-CHK-02：当前说法/旧回答目标分类<br>STEP-CHK-04：历史核验对应旧回答<br>STEP-CHK-06：当前/旧核验输入正确 | [STEP-CHK-18](#step-chk-18) |
| CHK-AC08 | 可报告具体缺口并恢复；保留初判与实际依赖，不以 `false` 跳过全部检查 | STEP-CHK-04：Router false不跳过下游真实依赖 | [STEP-CHK-18](#step-chk-18) |
| CHK-AC09 | 复核受影响任务和依赖；不沿用错误对象，也不默认重做独立已交付项 | STEP-CHK-03：更正/补条件后仅重算受影响项 | [STEP-CHK-18](#step-chk-18) |
| CHK-AC10 | 两个返回点均保留独立可执行项，缺失项不冒充完成；有效 Query 不含暂缓要求；澄清仅针对受影响项 | STEP-CHK-03：任务准备返回点保留独立项<br>STEP-CHK-05：改写返回点独立项和有效Query<br>STEP-CHK-06：暂缓任务不被原句拼接带回 | [STEP-CHK-18](#step-chk-18) |
| CHK-AC11 | 保持必要依赖及整体约束，不拆成单方答案宣称完成比较 | STEP-CHK-03：比较对象/全部组合约束<br>STEP-CHK-05：整体约束不在改写中丢失<br>STEP-CHK-06：必要组合与整体约束贯穿 | [STEP-CHK-18](#step-chk-18) |
| CHK-AC12 | 不默认为无依赖；可解释状态矛盾按规则复核，整体无法合法解释时不猜输入 | STEP-CHK-02：必需字段、JSON、引用和环的合法性<br>STEP-CHK-03：ready与必要未解决gap冲突的可复核子句 | [STEP-CHK-18](#step-chk-18) |
| CHK-AC13 | 不重置预算、不扩权限、不无限重跑，输出实际受限原因 | STEP-CHK-04：Memory预算/权限/失败<br>STEP-CHK-05：再次改写/恢复共用预算 | [STEP-CHK-18](#step-chk-18) |
| CHK-AC14 | Prompt／Schema 与解析器成套生效；不将缺字段静默解释为无依赖；旧记录不补造校验事实；回滚不破坏原权限／保存要求 | STEP-CHK-07：旧记录不补造新核验事实<br>STEP-CHK-15：旧Prompt/定制包/旧记录/刷新/回退兼容子句<br>STEP-CHK-17：回退不破坏权限/保存/预算 | [STEP-CHK-18](#step-chk-18) |
| CHK-AC15 | 可以补齐或按缺口收口；不能以普通成功生成并声称已满足要求 | STEP-CHK-04：错误历史不能视为满足<br>STEP-CHK-06：缺正确交接不能普通成功 | [STEP-CHK-18](#step-chk-18) |
| CHK-AC16 | 实际输入／输出／总 token 与该次供应商响应一致；模型、步骤、真实请求关联可核验；流式取得结束统计后正确保存；重新查看读取持久化事实，不仅依赖当次 SSE或浏览器缓存 | STEP-CHK-08：普通/流式取得供应商实际usage<br>STEP-CHK-09：持久化重开、模型/步骤/真实请求关联<br>STEP-CHK-12：详情展示actual三项、模型/步骤/请求且重开一致<br>STEP-CHK-13：原始问句/选定版本重开入口 | [STEP-CHK-18](#step-chk-18) |
| CHK-AC17 | 子问题可展开所关联步骤及请求；共享调用标记整次用量和服务任务；执行／会话汇总只计一次，不伪造独占值 | STEP-CHK-09：共享任务集合事实<br>STEP-CHK-10：执行/会话按真实调用汇总一次<br>STEP-CHK-12：子问题展开/共享整次量与汇总一次 | [STEP-CHK-18](#step-chk-18) |
| CHK-AC18 | 已取得数据保留；缺失与原因显示未知；已知小计带完整性，不能显示0或估算为完整实际总量 | STEP-CHK-08：缺失/超时/取消保留已知事实和缺失原因<br>STEP-CHK-09：旧数据/部分保存/失败取消的已知量<br>STEP-CHK-10：已知小计及完整性查询<br>STEP-CHK-12：未知/已知小计完整性显示<br>STEP-CHK-16：测试失败/取消/部分实际量保存 | [STEP-CHK-18](#step-chk-18) |
| CHK-AC19 | 刷新为独立执行；内部尝试归当前执行；每次真实请求记录一次，失败不漏计，无请求不伪造用量 | STEP-CHK-08：HTTP兼容回退/带usage失败每真实请求一次<br>STEP-CHK-09：刷新独立执行、内部尝试归当前执行<br>STEP-CHK-12：刷新/内部/回退/失败真实尝试可见 | [STEP-CHK-18](#step-chk-18) |
| CHK-AC20 | 逐调用与执行／会话汇总一致；共享引用不重计，实际重发分别累计；缓存分项不再加总，估算和其他工具单位分开 | STEP-CHK-10：共享去重、重发累计、缓存/估算/工具单位分离<br>STEP-CHK-14：展示与逐调用汇总一致、缓存/估算/单位分离 | [STEP-CHK-18](#step-chk-18) |
| CHK-AC21 | 会话、执行详情与历史正文分别沿用既有权限及生命周期，下钻重新校验目标权限；打开记录不触发模型调用或重放；统计不扩大访问、不保存私有长篇推理，测试用量不混入常规域 | STEP-CHK-09：存储生命周期/删除与晚到写入<br>STEP-CHK-10：读取/下钻权限与生产测试域<br>STEP-CHK-12：详情只读与分别鉴权<br>STEP-CHK-13：入口与目标下钻分别鉴权<br>STEP-CHK-14：统计/下钻权限及域隔离<br>STEP-CHK-16：测试隔离与来源权限/生命周期 | [STEP-CHK-18](#step-chk-18) |
| CHK-AC22 | 原始初判与最终任务结果分别可读；能查任务／必要 gap及依赖、实际绑定消息／版本和停止原因；独立完成项与未完成项不混成整轮成功，后台事实与实际检索／生成范围一致；正文仍单独鉴权 | STEP-CHK-07：服务端事实：初判/最终结果、目标身份、原因与实际范围一致<br>STEP-CHK-11：可读详情全子句；正文单独鉴权 | [STEP-CHK-18](#step-chk-18) |
| CHK-AC23 | 记录执行受理时绑定的真实配置／Prompt／Schema 身份；后续发布后再查看旧执行仍显示原绑定，不用当前版本回填；不兼容组合不得标已生效；沿已有受影响关键必测和原子发布门禁，回退保持既有权限／消息与预算边界，保留定制内容 | STEP-CHK-09：受理配置/Prompt/Schema身份、历史不回填<br>STEP-CHK-12：详情显示本次受理真实配置/Prompt/Schema身份，旧执行不随发布回填<br>STEP-CHK-15：Schema与解析器兼容，保留定制正文，不兼容不得标生效<br>STEP-CHK-17：精确修订必测/原子发布/回退门禁 | [STEP-CHK-18](#step-chk-18) |
| CHK-AC24 | 受影响断言、实际步骤、用量及缺失可查看；已知供应商 token与估算分列；合成／真实材料及精确配置差异明确，测试结果不写生产会话或计入常规统计 | STEP-CHK-16：单职责/整链路实际流程、用量、缺失、精确配置与材料 | [STEP-CHK-18](#step-chk-18) |
| CHK-AC25 | 有可靠采集与真实归属的各次调用均纳入问句／执行／会话统计并可下钻；不只累加版本列表或采用版本；共享调用只计一次，未知／记录缺失标覆盖限制，不伪造无保存版本的 Assistant；汇总与下钻保持同数据域、时间与筛选口径 | STEP-CHK-10：纳入真实无保存版本执行与同口径读取<br>STEP-CHK-13：成功/失败/取消/无保存版本执行均有真实入口<br>STEP-CHK-14：包含无保存版本执行，同域/时间/筛选下钻 | [STEP-CHK-18](#step-chk-18) |

18只负责约定环境中的最终流程/用户可见结果取证，不以“相关”冒充各层实现主责。数据采集/存储层不能单独宣布完整后台可观察条款通过。

| 后台追踪别名 | 唯一详细验收 | 直接责任 |
| --- | --- | --- |
| ADM-T102 | CHK-AC16 | [STEP-CHK-08](#step-chk-08)、[STEP-CHK-09](#step-chk-09)、[STEP-CHK-12](#step-chk-12)、[STEP-CHK-13](#step-chk-13)；18最终取证 |
| ADM-T103 | CHK-AC17 | [STEP-CHK-09](#step-chk-09)、[STEP-CHK-10](#step-chk-10)、[STEP-CHK-12](#step-chk-12)；18最终取证 |
| ADM-T104 | CHK-AC18 | [STEP-CHK-08](#step-chk-08)、[STEP-CHK-09](#step-chk-09)、[STEP-CHK-10](#step-chk-10)、[STEP-CHK-12](#step-chk-12)、[STEP-CHK-16](#step-chk-16)；18最终取证 |
| ADM-T105 | CHK-AC19 | [STEP-CHK-08](#step-chk-08)、[STEP-CHK-09](#step-chk-09)、[STEP-CHK-12](#step-chk-12)；18最终取证 |
| ADM-T106 | CHK-AC20 | [STEP-CHK-10](#step-chk-10)、[STEP-CHK-14](#step-chk-14)；18最终取证 |
| ADM-T107 | CHK-AC21 | [STEP-CHK-09](#step-chk-09)、[STEP-CHK-10](#step-chk-10)、[STEP-CHK-12](#step-chk-12)、[STEP-CHK-13](#step-chk-13)、[STEP-CHK-14](#step-chk-14)、[STEP-CHK-16](#step-chk-16)；18最终取证 |
| ADM-T108 | CHK-AC22 | [STEP-CHK-07](#step-chk-07)、[STEP-CHK-11](#step-chk-11)；18最终取证 |
| ADM-T109 | CHK-AC23 | [STEP-CHK-09](#step-chk-09)、[STEP-CHK-12](#step-chk-12)、[STEP-CHK-15](#step-chk-15)、[STEP-CHK-17](#step-chk-17)；18最终取证 |
| ADM-T110 | CHK-AC24 | [STEP-CHK-16](#step-chk-16)；18最终取证 |
| ADM-T111 | CHK-AC25 | [STEP-CHK-10](#step-chk-10)、[STEP-CHK-13](#step-chk-13)、[STEP-CHK-14](#step-chk-14)；18最终取证 |

CSTR-01对应01材料门及18恢复/冻结复核；不是新AC编号。各STEP至少有一个实际需求/约束ID和一条负责的验收/验收约束，不把普通工程命名冒充产品决定。

## 6. 自包含STEP提示词

<a id="step-chk-01"></a>
### [STEP-CHK-01] 制作冻结验收材料

**阶段状态**：`provisional`；执行进度 `NOT_STARTED`。

**目标**：形成逐类可追溯、可恢复的业务/历史 fixture 与标准证据清单。

**来源映射**：

| 类型 | ID | 准确摘要/本步直接子句 | 来源 |
| --- | --- | --- | --- |
| 需求 | RQ-02 | 六类各覆盖适用知识/对话组合，并配合 H01～H15 | PRD；S01 §5.3/6.1 |
| 需求 | RQ-03.2 | 基线/修复版分别冻结对应 Prompt/配置，其他条件一致，每次恢复相同 fixture | PRD；S01 §5.3/6.1 |
| 验收约束 | CSTR-01 | §8.1/8.4：执行前列适用组合、不适用理由、权威证据与冻结条件 | PRD；S01 §8.1/8.4 |

**前置依赖**：

| STEP | 所需产物 | 验证方式 |
| --- | --- | --- |
| 无 | 已审查PRD与本轮已核实源码/合同 | 核对S01摘要及下列来源；先关闭本步发现门 |

依赖未满足时停止当前STEP；编号顺序不代替依赖。本步只实施已审查授权范围，不自动进入下一步或发布。

**参考路径与符号**：

| 路径/对象 | 状态 | 标签 | source_id / locator | 用途 |
| --- | --- | --- | --- | --- |
| [PRD-知识问答任务与依赖检查-v1.md](../PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [PRD-知识问答多轮对话编排-Phase1-v1.10.md](../../kb-qa-multdesign/PRD-知识问答多轮对话编排-Phase1-v1.10.md) | existing | PRD | S04 / §20.1～20.6、§21.2～21.3 | 异常、最小事实、共享预算和成套兼容原则 |
| [test_m5_orchestration.py](../../../../kb-api/tests/test_m5_orchestration.py) | existing | REPO_BASELINE | S30 / L652/L701/L748/L837/L1063/L1141/L1161/L1184 | 结构、局部任务、C02/C10/C34；测试预期须依据需求 |
| [test_m6_memory.py](../../../../kb-api/tests/test_m6_memory.py) | existing | REPO_BASELINE | S31 / L893/L931/L958/L1105/L1271 | 缺口依赖、对象变更、共享预算和旧版本回看 |
| 本步新增协议/字段/材料承载（未指定名称） | planned | PLANNED | 不适用；定稿后记录实际来源 | 按已核实的项目约定确定 |
| 本步关键未核实工程前提 | unverified | UNVERIFIED | 见本步发现门 | 不得视为已有/可执行事实 |

**关键发现门**：G01：权威产品资料与知识快照/标准标注尚未逐题核定（UNVERIFIED）；本 STEP 保持 provisional，先完成来源发现和材料审阅。


**输入**：
- PRD B01～B06、H01～H15 的行为预期；仓库现有替身仅作结构参照

**输出**：
- 可审阅的样本矩阵、标准必答/禁止推断点、知识与历史消息/版本快照和恢复方法；保存位置按已核实项目约定确定

**业务定义**：
| 名称 | 规则 | 来源 |
| --- | --- | --- |
| 覆盖单位 | 每一类分别覆盖适用的四种资料状态和五种对话状态；不强配全笛卡尔积 | RQ-02、§8.1 |
| 基准 | 标准答案来自权威产品文档；流程通过与业务答案正确分开 | §8.3～8.4 |

**开发任务**：
1. 定位各题所依赖的真实产品文档、知识快照及适用版本；冻结身份和证据，禁止把现有测试退款/VIP替身当业务标准。
2. 逐 B 类列出适用组合、不适用理由及具体原句；H01～H15 建成对正反例，并包含旧回答版本、旧澄清版本“第二个”、上游解决后重新就绪。
3. 制作确定性历史/消息/版本与权限边界 fixture，设计每次恢复流程；为基线和修复版分别记录 Prompt/包/源码身份及必要差异。

**不在本STEP范围内**：
- 不修改知识内容/索引/检索策略；不执行真实模型；H16 不列必测；不杜撰业务规则。

**测试与验收**：
| 场景 | 输入/前提 | 预期结果 | 负责验收 |
| --- | --- | --- | --- |
| 正常 | B05 原始链接支付问题有权威依据 | 必答点覆盖付款人/收货人权益与首充/任务进度，不强制固定任务数 | CSTR-01 |
| 异常 | 某业务事实在可读来源中缺失或冲突 | 记录知识未知/冲突及禁止推断点，不用模型答案补标准 | CSTR-01 |
| 边界 | 不适用组合、清空/不可见和选定旧版本 | 每类列不适用理由，fixture 可恢复且目标身份明确 | CSTR-01 |

**完成标志**：

- [ ] 本步负责的正常/异常/边界断言有实际验证证据，不以替身通过推定真实模型/页面通过。
- [ ] 新字段/契约/路径/符号按已核实项目约定定稿，更新来源状态；关键发现门和直接依赖已闭合。
- [ ] 未改变其他STEP/既有权限、生命周期、预算或排除项；实际变更对应的必要契约已同步。
- [ ] 在本文件§7回传进度、环境、证据、变更文件和未完成项；全部完成标志有证据才可DONE。

**完成回传**：

> 返回 `STEP-CHK-01`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。草稿拆解阶段这些动作均未执行。

<a id="step-chk-02"></a>
### [STEP-CHK-02] 形成忠实的任务准备协议

**阶段状态**：`draft`；执行进度 `NOT_STARTED`。

**目标**：任务准备能区分本轮表达与真实历史用途，非法输出不被解释为无依赖。

**来源映射**：

| 类型 | ID | 准确摘要/本步直接子句 | 来源 |
| --- | --- | --- | --- |
| 需求 | CHK-F01 | 目标/约束可追溯，不增任务或前提 | PRD；S01 §5.3/6.1 |
| 需求 | CHK-F02 | 本轮表达与历史用途区分 | PRD；S01 §5.3/6.1 |
| 需求 | CHK-F03 | 本步仅目标类别与待绑定语义 | PRD；S01 §5.3/6.1 |
| 需求 | CHK-F08 | 本步负责非法/无依据输出异常 | PRD；S01 §5.3/6.1 |
| 需求 | RQ-01 | 不新增语义纠偏 LLM 请求 | PRD；S01 §5.3/6.1 |
| 验收 | CHK-AC01 | 准备阶段完整新问题不要求旧回答 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC02 | 本轮表达约束保留 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC03 | 普通模型建议不增历史前提 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC07 | 当前说法/旧回答目标分类 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC12 | 必需字段、JSON、引用和环的合法性 | PRD；S01 §8.2/8.5/8.6 |

**前置依赖**：

| STEP | 所需产物 | 验证方式 |
| --- | --- | --- |
| 无 | 已审查PRD与本轮已核实源码/合同 | 核对S01摘要及下列来源；先关闭本步发现门 |

依赖未满足时停止当前STEP；编号顺序不代替依赖。本步只实施已审查授权范围，不自动进入下一步或发布。

**参考路径与符号**：

| 路径/对象 | 状态 | 标签 | source_id / locator | 用途 |
| --- | --- | --- | --- | --- |
| [PRD-知识问答任务与依赖检查-v1.md](../PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../../contracts/kb-qa/contract.md) | existing | CONTRACT | S02 / §9～12 | 消息、预算、Memory、编排与现有实现限制 |
| [tasks.py](../../../../kb-api/app/tasks.py) | existing | REPO_BASELINE | S10 / parse_task_prep:L88；settle:L232；find_carry:L349 | 结构、状态和任务承接 |
| [prompts.py](../../../../kb-api/app/prompts.py) | existing | REPO_BASELINE | S14 / check_prompts:L54；slot_text:L81 | 持久化 Prompt 优先与现有有限静态校验 |
| [settings.py](../../../../kb-api/app/settings.py) | existing | REPO_BASELINE | S15 / REWRITE_V3_PROMPT:L132；TASK_PREP_PROMPT:L189 | 源码默认正文与协议适配 |
| [test_m5_orchestration.py](../../../../kb-api/tests/test_m5_orchestration.py) | existing | REPO_BASELINE | S30 / L652/L701/L748/L837/L1063/L1141/L1161/L1184 | 结构、局部任务、C02/C10/C34；测试预期须依据需求 |
| 本步新增协议/字段/材料承载（未指定名称） | planned | PLANNED | 不适用；定稿后记录实际来源 | 按已核实的项目约定确定 |

**输入**：
- 当前用户原句、合法承接任务及现有任务准备 Prompt/解析器

**输出**：
- 成套的任务准备输出协议/Prompt/解析与确定性校验；具体字段及版本按已核实项目约定确定

**业务定义**：
| 名称 | 规则 | 来源 |
| --- | --- | --- |
| 忠实性 | 普通“不重复/避免重复/别重复/不要赘述”不是旧回答依赖；真实原话/合法承接可形成依赖 | CHK-AC01～03 |
| 目标 | 当前明确说法来自当前内容；旧回答目标须后续真实定位 | CHK-AC07 |
| 异常 | 整体无法合法解释时系统异常；可靠独立项按既有局部规则处理，不能猜原输入 | CHK-AC12、§6.3/§7 |

**开发任务**：
1. 在现有 TaskPrep 调用内输出必要用途、来源与目标分类语义，复用已确认模型职责；先定稿正式 Schema/Prompt/解析器对应关系。
2. 扩展 parse_task_prep 的必需项、关联和环校验；区分可复核状态矛盾与整体非法结构，不以缺字段默认无依赖。
3. 补普通表达/真实历史的成对测试；拆开 C34 无依据新增历史要求与真正历史缺原文的测试预期。

**不在本STEP范围内**：
- 不新增纠偏/Router复核/保真模型请求，不靠词表定语义，不定位历史正文；状态一致性由03负责。

**测试与验收**：
| 场景 | 输入/前提 | 预期结果 | 负责验收 |
| --- | --- | --- | --- |
| 正常 | 完整新问、普通去重、当前首充核验 | 保留当前任务/表达，无凭空旧目标 | CHK-AC01/02/07 |
| 异常 | 缺字段、非法JSON/关联/依赖环 | 不能默认通过为无依赖，按系统异常处理 | CHK-AC12 |
| 边界 | 无历史/无关历史且模型加入普通去重 | 不得借无关旧回答掩盖错误前提；保留真实历史正例 | CHK-AC03 |

**完成标志**：

- [ ] 本步负责的正常/异常/边界断言有实际验证证据，不以替身通过推定真实模型/页面通过。
- [ ] 新字段/契约/路径/符号按已核实项目约定定稿，更新来源状态；关键发现门和直接依赖已闭合。
- [ ] 未改变其他STEP/既有权限、生命周期、预算或排除项；实际变更对应的必要契约已同步。
- [ ] 在本文件§7回传进度、环境、证据、变更文件和未完成项；全部完成标志有证据才可DONE。

**完成回传**：

> 返回 `STEP-CHK-02`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。草稿拆解阶段这些动作均未执行。

<a id="step-chk-03"></a>
### [STEP-CHK-03] 复核任务缺口与依赖就绪

**阶段状态**：`draft`；执行进度 `NOT_STARTED`。

**目标**：每次对象/缺口变化后，任务就绪与必要依赖一致，独立项可继续。

**来源映射**：

| 类型 | ID | 准确摘要/本步直接子句 | 来源 |
| --- | --- | --- | --- |
| 需求 | CHK-F04 | 任务/依赖/gap一致性 | PRD；S01 §5.3/6.1 |
| 需求 | CHK-F06 | 本步负责准备阶段局部缺口和依赖传播 | PRD；S01 §5.3/6.1 |
| 需求 | CHK-F08 | 知识未知不得倒改为用户条件缺失 | PRD；S01 §5.3/6.1 |
| 需求 | RQ-06 | 独立继续、必要依赖/整体约束保留 | PRD；S01 §5.3/6.1 |
| 验收 | CHK-AC09 | 更正/补条件后仅重算受影响项 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC10 | 任务准备返回点保留独立项 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC11 | 比较对象/全部组合约束 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC12 | ready与必要未解决gap冲突的可复核子句 | PRD；S01 §8.2/8.5/8.6 |

**前置依赖**：

| STEP | 所需产物 | 验证方式 |
| --- | --- | --- |
| STEP-CHK-02 | 成套的任务准备输出协议/Prompt/解析与确定性校验；具体字段及版本按已核实项目约定确定 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |

依赖未满足时停止当前STEP；编号顺序不代替依赖。本步只实施已审查授权范围，不自动进入下一步或发布。

**参考路径与符号**：

| 路径/对象 | 状态 | 标签 | source_id / locator | 用途 |
| --- | --- | --- | --- | --- |
| [PRD-知识问答任务与依赖检查-v1.md](../PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../../contracts/kb-qa/contract.md) | existing | CONTRACT | S02 / §9～12 | 消息、预算、Memory、编排与现有实现限制 |
| [tasks.py](../../../../kb-api/app/tasks.py) | existing | REPO_BASELINE | S10 / parse_task_prep:L88；settle:L232；find_carry:L349 | 结构、状态和任务承接 |
| [test_m5_orchestration.py](../../../../kb-api/tests/test_m5_orchestration.py) | existing | REPO_BASELINE | S30 / L652/L701/L748/L837/L1063/L1141/L1161/L1184 | 结构、局部任务、C02/C10/C34；测试预期须依据需求 |
| 本步新增协议/字段/材料承载（未指定名称） | planned | PLANNED | 不适用；定稿后记录实际来源 | 按已核实的项目约定确定 |

**输入**：
- 02 合法任务/缺口结构、用户整体约束及原任务承接事实

**输出**：
- 可反复复核的任务/缺口/依赖结果及本次有效任务集合

**业务定义**：
| 名称 | 规则 | 来源 |
| --- | --- | --- |
| 就绪 | 必要对象/条件/依赖已明确才能 ready；解决上游缺口需复核下游重新就绪 | CHK-F04、CHK-AC09/10 |
| 部分交付 | 仅不受整体后回答约束覆盖的独立项可继续；受“全部组合后再回答”约束的任务集合未齐备，不得提前部分交付，比较缺一方不得单方冒充完成 | CHK-AC10/11 |

**开发任务**：
1. 改造 settle 及必要调用点，复核任务所关联必要gap和依赖存在/无环；不要只把 ready 降级而永远不重新计算被阻塞项。
2. 关联共享gap的全部受影响任务，传播必要依赖并保留整体回答约束；目标改变时仅重开相关gap。全部组合后回答的受约束集合未齐备时不得提前输出其中单方；只允许不受该整体约束的独立项继续。
3. 用缺用户条件/历史/歧义和已明确对象但知识未知构造独立断言；用户更正不自动重做已交付独立项。

**不在本STEP范围内**：
- 不构造逐任务知识不足判定，不新增任务引擎/知识检索；Memory恢复04、Rewrite返回05负责。

**测试与验收**：
| 场景 | 输入/前提 | 预期结果 | 负责验收 |
| --- | --- | --- | --- |
| 正常 | 解决上游gap，原下游blocked | 重算下游就绪；独立已交付项不被默认重做 | CHK-AC09/10 |
| 异常 | ready同时关联必要未解决gap | 复核为实际未就绪，不能直接进入生成 | CHK-AC12 |
| 边界 | 比较缺一方/要求全部组合后答/共享gap，另有不受整体约束的独立项 | 受约束集合不得提前部分交付；仅不受约束的独立项继续，不能单方代替比较 | CHK-AC10/11 |

**完成标志**：

- [ ] 本步负责的正常/异常/边界断言有实际验证证据，不以替身通过推定真实模型/页面通过。
- [ ] 新字段/契约/路径/符号按已核实项目约定定稿，更新来源状态；关键发现门和直接依赖已闭合。
- [ ] 未改变其他STEP/既有权限、生命周期、预算或排除项；实际变更对应的必要契约已同步。
- [ ] 在本文件§7回传进度、环境、证据、变更文件和未完成项；全部完成标志有证据才可DONE。

**完成回传**：

> 返回 `STEP-CHK-03`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。草稿拆解阶段这些动作均未执行。

<a id="step-chk-04"></a>
### [STEP-CHK-04] 绑定真实历史消息与版本

**阶段状态**：`draft`；执行进度 `NOT_STARTED`。

**目标**：历史要求只使用正确且当前可读的消息/版本，未知目标不猜最近回答。

**来源映射**：

| 类型 | ID | 准确摘要/本步直接子句 | 来源 |
| --- | --- | --- | --- |
| 需求 | CHK-F03 | 本步负责历史目标绑定 | PRD；S01 §5.3/6.1 |
| 需求 | CHK-F05 | 真实回源与会话范围保护 | PRD；S01 §5.3/6.1 |
| 需求 | RQ-06 | 实际消息/版本及局部缺口 | PRD；S01 §5.3/6.1 |
| 验收 | CHK-AC04 | 历史去重定位正确原文 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC05 | 指定较早/旧版本和旧澄清版本 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC06 | 多候选/缺失/关闭/清空/不可见 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC07 | 历史核验对应旧回答 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC08 | Router false不跳过下游真实依赖 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC13 | Memory预算/权限/失败 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC15 | 错误历史不能视为满足 | PRD；S01 §8.2/8.5/8.6 |

**前置依赖**：

| STEP | 所需产物 | 验证方式 |
| --- | --- | --- |
| STEP-CHK-02 | 成套的任务准备输出协议/Prompt/解析与确定性校验；具体字段及版本按已核实项目约定确定 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |
| STEP-CHK-03 | 可反复复核的任务/缺口/依赖结果及本次有效任务集合 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |

依赖未满足时停止当前STEP；编号顺序不代替依赖。本步只实施已审查授权范围，不自动进入下一步或发布。

**参考路径与符号**：

| 路径/对象 | 状态 | 标签 | source_id / locator | 用途 |
| --- | --- | --- | --- | --- |
| [PRD-知识问答任务与依赖检查-v1.md](../PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../../contracts/kb-qa/contract.md) | existing | CONTRACT | S02 / §9～12 | 消息、预算、Memory、编排与现有实现限制 |
| [tasks.py](../../../../kb-api/app/tasks.py) | existing | REPO_BASELINE | S10 / parse_task_prep:L88；settle:L232；find_carry:L349 | 结构、状态和任务承接 |
| [recall.py](../../../../kb-api/app/recall.py) | existing | REPO_BASELINE | S11 / parse_action:L122；recall_gaps:L409；apply_recall:L437 | 受控历史恢复、已读来源与对象变化 |
| [main.py](../../../../kb-api/app/main.py) | existing | REPO_BASELINE | S13 / _generate_handoff:L2989；_ask_flow:L3169；L3625～4235 | 受理、配置、编排、终态和有效范围消费 |
| [test_m6_memory.py](../../../../kb-api/tests/test_m6_memory.py) | existing | REPO_BASELINE | S31 / L893/L931/L958/L1105/L1271 | 缺口依赖、对象变更、共享预算和旧版本回看 |
| 本步新增协议/字段/材料承载（未指定名称） | planned | PLANNED | 不适用；定稿后记录实际来源 | 按已核实的项目约定确定 |

**输入**：
- 02 真实历史用途/目标线索、03依赖结果、服务端消息/版本和同执行MemoryScope/预算

**输出**：
- 绑定实际消息/版本/执行、范围与来源可用性的目标；缺失时局部真实原因

**业务定义**：
| 名称 | 规则 | 来源 |
| --- | --- | --- |
| 事实源 | 实际服务端消息和版本；不能仅用逻辑回合id或最近当前版本代替指定目标 | CHK-AC05、S02 §9/11 |
| 范围 | 用户历史只在当前会话有效范围；管理员查看权限不能扩大用户Memory范围 | CHK-AC06/13 |
| 预算 | 准备及改写恢复共用同一执行预算；不重跑Router | S02 §10.2/11.2 |

**开发任务**：
1. 定稿目标身份/引用协议并适配 find_carry、Recall handoff 与最终目标组装；按真实选定澄清版本处理“第二个”。
2. 复用有界搜索/读原文，对返回来源校验归属、清空/隐藏/删除、实际已读消息/版本/片段；不得默认最近Assistant或Top1。
3. 保持Router初判事实；下游真依赖可恢复，目标变化重开受影响gap，调用03重新复核；失败/关闭/预算不足保留实际原因与独立项。

**不在本STEP范围内**：
- 不跨会话记忆、不扩权限/工具循环、不修改Memory索引算法、不把旧答案当现行规则证据。

**测试与验收**：
| 场景 | 输入/前提 | 预期结果 | 负责验收 |
| --- | --- | --- | --- |
| 正常 | 唯一历史去重/指定较早旧版本或旧澄清版本 | 绑定正确身份和原文，不替换最新回答 | CHK-AC04/05/07 |
| 异常 | 多候选、恢复失败/关闭、预算耗尽 | 针对目标澄清/受限，独立项可继续；不无限追溯 | CHK-AC06/13 |
| 边界 | Router false后下游真指代；清空/权限变化；无关旧回答 | 复核真依赖但不越界，错误原文不得使该要求正常通过 | CHK-AC08/15 |

**完成标志**：

- [ ] 本步负责的正常/异常/边界断言有实际验证证据，不以替身通过推定真实模型/页面通过。
- [ ] 新字段/契约/路径/符号按已核实项目约定定稿，更新来源状态；关键发现门和直接依赖已闭合。
- [ ] 未改变其他STEP/既有权限、生命周期、预算或排除项；实际变更对应的必要契约已同步。
- [ ] 在本文件§7回传进度、环境、证据、变更文件和未完成项；全部完成标志有证据才可DONE。

**完成回传**：

> 返回 `STEP-CHK-04`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。草稿拆解阶段这些动作均未执行。

<a id="step-chk-05"></a>
### [STEP-CHK-05] 处理改写阶段局部缺口

**阶段状态**：`draft`；执行进度 `NOT_STARTED`。

**目标**：Rewriter 暴露缺口后只暂缓相关项，按原预算最多再次改写一次。

**来源映射**：

| 类型 | ID | 准确摘要/本步直接子句 | 来源 |
| --- | --- | --- | --- |
| 需求 | CHK-F06 | 改写返回点局部缺口 | PRD；S01 §5.3/6.1 |
| 需求 | CHK-F07 | 本步负责有效Query | PRD；S01 §5.3/6.1 |
| 需求 | CHK-F08 | 改写异常与真实缺口分开 | PRD；S01 §5.3/6.1 |
| 验收 | CHK-AC10 | 改写返回点独立项和有效Query | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC11 | 整体约束不在改写中丢失 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC13 | 再次改写/恢复共用预算 | PRD；S01 §8.2/8.5/8.6 |

**前置依赖**：

| STEP | 所需产物 | 验证方式 |
| --- | --- | --- |
| STEP-CHK-03 | 可反复复核的任务/缺口/依赖结果及本次有效任务集合 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |
| STEP-CHK-04 | 绑定实际消息/版本/执行、范围与来源可用性的目标；缺失时局部真实原因 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |

依赖未满足时停止当前STEP；编号顺序不代替依赖。本步只实施已审查授权范围，不自动进入下一步或发布。

**参考路径与符号**：

| 路径/对象 | 状态 | 标签 | source_id / locator | 用途 |
| --- | --- | --- | --- | --- |
| [PRD-知识问答任务与依赖检查-v1.md](../PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../../contracts/kb-qa/contract.md) | existing | CONTRACT | S02 / §9～12 | 消息、预算、Memory、编排与现有实现限制 |
| [pipeline.py](../../../../kb-api/app/pipeline.py) | existing | REPO_BASELINE | S12 / parse_rewrite_v3:L56；检索/生成消费者:L225/L262/L347 | 改写协议及实际知识/生成输入 |
| [main.py](../../../../kb-api/app/main.py) | existing | REPO_BASELINE | S13 / _generate_handoff:L2989；_ask_flow:L3169；L3625～4235 | 受理、配置、编排、终态和有效范围消费 |
| [test_m6_memory.py](../../../../kb-api/tests/test_m6_memory.py) | existing | REPO_BASELINE | S31 / L893/L931/L958/L1105/L1271 | 缺口依赖、对象变更、共享预算和旧版本回看 |
| 本步新增协议/字段/材料承载（未指定名称） | planned | PLANNED | 不适用；定稿后记录实际来源 | 按已核实的项目约定确定 |

**输入**：
- 03任务/依赖集合、04实际历史对象和共享预算、Rewriter缺口/约束结果

**输出**：
- 局部处理后的合法改写结果与有效Query/约束，或实际异常/受限出口

**业务定义**：
| 名称 | 规则 | 来源 |
| --- | --- | --- |
| 返回点 | needs_context不是整轮停止指令；task关联缺口按实际受影响项处理 | CHK-AC10 |
| 回流条件 | 有效任务范围缩减或实际语境变化即可按预算再次改写，无须先恢复历史；无有效变化按真实原因收口 | S01 §6.3 |
| 次数 | 唯一改写职责；再改写最多一次；额度耗尽不能第三次改写或复用含暂缓项的旧Query，无法形成有效Query的剩余项说明真实未执行原因 | S01 §6.3、S02 §10.2/11.2 |

**开发任务**：
1. 沿用 parse_rewrite_v3 的ready/query/gap一致性，按正式任务关联协议核验missing_context。
2. 复核受影响任务/依赖，历史缺口复用04，条件/歧义如实说明；缺口解决后调用03重新计算，剩余独立项形成不含暂缓要求的Query。
3. 有效任务范围缩减也可触发再次改写，不要求先取得新历史；无有效变化则按§7收口。沿原次数/截止/共享预算，额度耗尽不得第三次改写或复用含暂缓项的旧Query；剩余项无法形成有效Query时记录受预算限制的未执行原因，系统异常不冒充用户未说清楚。

**不在本STEP范围内**：
- 不新增保真审查模型/改写循环，不增加②覆盖/补检索；各生成消费者由06统一。

**测试与验收**：
| 场景 | 输入/前提 | 预期结果 | 负责验收 |
| --- | --- | --- | --- |
| 正常 | 改写发现一个gap且另有独立项；仅范围缩减而无新增历史 | 可按预算为独立项再次改写形成有效Query；gap解决后必要依赖重新就绪 | CHK-AC10 |
| 异常 | 非法task关联/JSON或调用失败 | 系统异常出口，不猜输入也不假装条件不足 | CHK-AC10/13 |
| 边界 | 无有效变化；已用完再次改写且旧Query仍含暂缓项；全部组合后答 | 无变化收口，不第三次改写/复用无效旧Query；剩余项如实未执行；受整体约束集合不提前部分交付 | CHK-AC10/11/13 |

**完成标志**：

- [ ] 本步负责的正常/异常/边界断言有实际验证证据，不以替身通过推定真实模型/页面通过。
- [ ] 新字段/契约/路径/符号按已核实项目约定定稿，更新来源状态；关键发现门和直接依赖已闭合。
- [ ] 未改变其他STEP/既有权限、生命周期、预算或排除项；实际变更对应的必要契约已同步。
- [ ] 在本文件§7回传进度、环境、证据、变更文件和未完成项；全部完成标志有证据才可DONE。

**完成回传**：

> 返回 `STEP-CHK-05`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。草稿拆解阶段这些动作均未执行。

<a id="step-chk-06"></a>
### [STEP-CHK-06] 统一最终有效输入

**阶段状态**：`draft`；执行进度 `NOT_STARTED`。

**目标**：检索、生成、证据检查与修正均使用同一有效任务/对象/约束范围。

**来源映射**：

| 类型 | ID | 准确摘要/本步直接子句 | 来源 |
| --- | --- | --- | --- |
| 需求 | CHK-F07 | 全部下游消费统一有效范围 | PRD；S01 §5.3/6.1 |
| 需求 | CHK-F02 | 有效表达/历史去重约束送达 | PRD；S01 §5.3/6.1 |
| 需求 | CHK-F03 | 已绑定核验对象实际交接 | PRD；S01 §5.3/6.1 |
| 验收 | CHK-AC01 | 完整新问题进入正确知识链路 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC02 | 当前表达约束送达 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC04 | 正确历史原文及约束到生成 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC07 | 当前/旧核验输入正确 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC10 | 暂缓任务不被原句拼接带回 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC11 | 必要组合与整体约束贯穿 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC15 | 缺正确交接不能普通成功 | PRD；S01 §8.2/8.5/8.6 |

**前置依赖**：

| STEP | 所需产物 | 验证方式 |
| --- | --- | --- |
| STEP-CHK-02 | 成套的任务准备输出协议/Prompt/解析与确定性校验；具体字段及版本按已核实项目约定确定 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |
| STEP-CHK-04 | 绑定实际消息/版本/执行、范围与来源可用性的目标；缺失时局部真实原因 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |
| STEP-CHK-05 | 局部处理后的合法改写结果与有效Query/约束，或实际异常/受限出口 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |

依赖未满足时停止当前STEP；编号顺序不代替依赖。本步只实施已审查授权范围，不自动进入下一步或发布。

**参考路径与符号**：

| 路径/对象 | 状态 | 标签 | source_id / locator | 用途 |
| --- | --- | --- | --- | --- |
| [PRD-知识问答任务与依赖检查-v1.md](../PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../../contracts/kb-qa/contract.md) | existing | CONTRACT | S02 / §9～12 | 消息、预算、Memory、编排与现有实现限制 |
| [pipeline.py](../../../../kb-api/app/pipeline.py) | existing | REPO_BASELINE | S12 / parse_rewrite_v3:L56；检索/生成消费者:L225/L262/L347 | 改写协议及实际知识/生成输入 |
| [main.py](../../../../kb-api/app/main.py) | existing | REPO_BASELINE | S13 / _generate_handoff:L2989；_ask_flow:L3169；L3625～4235 | 受理、配置、编排、终态和有效范围消费 |
| [test_m5_orchestration.py](../../../../kb-api/tests/test_m5_orchestration.py) | existing | REPO_BASELINE | S30 / L652/L701/L748/L837/L1063/L1141/L1161/L1184 | 结构、局部任务、C02/C10/C34；测试预期须依据需求 |
| 本步新增协议/字段/材料承载（未指定名称） | planned | PLANNED | 不适用；定稿后记录实际来源 | 按已核实的项目约定确定 |

**输入**：
- 检查/恢复/改写后的有效任务、真实目标原文、必要依赖和整体约束

**输出**：
- 全部消费者一致使用的最终有效输入；用户原文单独保留作事实

**业务定义**：
| 名称 | 规则 | 来源 |
| --- | --- | --- |
| 交接 | 检查已确定对象是否实际齐备，不重新扫自由文本猜历史依赖 | CHK-F07 |
| 有效范围 | 过滤覆盖改写、检索原句+Query拼接、生成、检查和修正，不仅过滤Query | CHK-AC10、§12.6 |
| 既有答案检查 | 继续原有一次修正上限/引用/预算，无新逐任务检查系统 | RQ-05、S02 §10.3 |

**开发任务**：
1. 移除 _generate_handoff 中“不重复”正则和任意核验取最近Assistant的确定性错误规则，用02/04已确认语义和实际对象校验。
2. 盘点 retrieve/generate_messages/答案检查与repair所有输入，统一有效范围，分开用户原始问题与可执行输入，防止blocked项通过原句拼接回流。
3. 保护原Knowledge/Feature路由、单次合并生成、证据身份及一次修正；真历史缺原文按缺口/异常收口，不伪称要求满足。

**不在本STEP范围内**：
- 不逐任务检索/生成/答案核验，不新增②，不修改知识规则/算法；07负责持久记录。

**测试与验收**：
| 场景 | 输入/前提 | 预期结果 | 负责验收 |
| --- | --- | --- | --- |
| 正常 | 普通去重新问、当前核验、真正历史去重 | 对应约束/目标真实到达，原句事实保留 | CHK-AC01/02/04/07 |
| 异常 | 真实历史要求但正确原文未交接/无关回答替代 | 该要求不普通成功，按实际缺口/错误收口 | CHK-AC15 |
| 边界 | 局部blocked仍出现在原始问题，或全部组合后回答约束 | 检索/生成/检查/修正均不执行暂缓要求；受整体约束集合未齐备不提前部分交付 | CHK-AC10/11 |

**完成标志**：

- [ ] 本步负责的正常/异常/边界断言有实际验证证据，不以替身通过推定真实模型/页面通过。
- [ ] 新字段/契约/路径/符号按已核实项目约定定稿，更新来源状态；关键发现门和直接依赖已闭合。
- [ ] 未改变其他STEP/既有权限、生命周期、预算或排除项；实际变更对应的必要契约已同步。
- [ ] 在本文件§7回传进度、环境、证据、变更文件和未完成项；全部完成标志有证据才可DONE。

**完成回传**：

> 返回 `STEP-CHK-06`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。草稿拆解阶段这些动作均未执行。

<a id="step-chk-07"></a>
### [STEP-CHK-07] 保存任务核验的最小执行事实

**阶段状态**：`draft`；执行进度 `NOT_STARTED`。

**目标**：重新读取执行时可区分原始初判、最终范围及各项真实未完成原因。

**来源映射**：

| 类型 | ID | 准确摘要/本步直接子句 | 来源 |
| --- | --- | --- | --- |
| 需求 | CHK-F01 | 目标/约束来源可追溯记录 | PRD；S01 §5.3/6.1 |
| 需求 | CHK-F04 | 任务/gap/依赖变化可核验 | PRD；S01 §5.3/6.1 |
| 需求 | CHK-F07 | 记录实际最终范围 | PRD；S01 §5.3/6.1 |
| 需求 | CSTR-03 | 最小执行事实沿Phase1 §20.3/M02，不存私有长篇推理 | PRD/CONTRACT；S01 §4.1/6.5、S04 §20.3 |
| 验收 | CHK-AC22 | 服务端事实：初判/最终结果、目标身份、原因与实际范围一致 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC14 | 旧记录不补造新核验事实 | PRD；S01 §8.2/8.5/8.6 |

**前置依赖**：

| STEP | 所需产物 | 验证方式 |
| --- | --- | --- |
| STEP-CHK-06 | 全部消费者一致使用的最终有效输入；用户原文单独保留作事实 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |

依赖未满足时停止当前STEP；编号顺序不代替依赖。本步只实施已审查授权范围，不自动进入下一步或发布。

**参考路径与符号**：

| 路径/对象 | 状态 | 标签 | source_id / locator | 用途 |
| --- | --- | --- | --- | --- |
| [PRD-知识问答任务与依赖检查-v1.md](../PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../../contracts/kb-qa/contract.md) | existing | CONTRACT | S02 / §9～12 | 消息、预算、Memory、编排与现有实现限制 |
| [contract.md](../../../contracts/kb-auth/contract.md) | existing | CONTRACT | S03 / §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| [PRD-知识问答多轮对话编排-Phase1-v1.10.md](../../kb-qa-multdesign/PRD-知识问答多轮对话编排-Phase1-v1.10.md) | existing | PRD | S04 / §20.1～20.6、§21.2～21.3 | 异常、最小事实、共享预算和成套兼容原则 |
| [main.py](../../../../kb-api/app/main.py) | existing | REPO_BASELINE | S13 / _generate_handoff:L2989；_ask_flow:L3169；L3625～4235 | 受理、配置、编排、终态和有效范围消费 |
| [logs.py](../../../../kb-api/app/logs.py) | existing | REPO_BASELINE | S17 / sanitize_runtime_fields:L81；LogStore:L113；overview_counts:L489；L35～74/L194/L270/L616 | 字段白名单、JSON 读写、旧库补列、查询与 SQL 汇总 |
| [init.sql](../../../../kb-api/sql/init.sql) | existing | REPO_BASELINE | S18 / qa_rounds:L7～49 | 新库 Runtime DDL；目前没有实际 token/配置身份载体 |
| [exec_view.py](../../../../kb-api/app/exec_view.py) | existing | REPO_BASELINE | S19 / _route_group:L88；_budget_group:L155；build:L182 | 七组执行详情的可读组织 |
| 本步新增协议/字段/材料承载（未指定名称） | planned | PLANNED | 不适用；定稿后记录实际来源 | 按已核实的项目约定确定 |

**输入**：
- 06最终输入与实际执行结果、原Router/TaskPrep初判、来源/目标/预算/保存事实

**输出**：
- 可持久读取的最小初判/变化/最终任务事实，旧记录保持未知

**业务定义**：
| 名称 | 规则 | 来源 |
| --- | --- | --- |
| 最小事实 | 仅短摘要、可核验身份/范围/原因，默认不进L1，不记录私有长篇推理 | S04 §20.3 |
| 多维结果 | 独立完成/未完成、业务/执行/消息/Runtime保存分别表达 | CHK-AC22、S02 §9.1 |

**开发任务**：
1. 在实际编排分支记录最终任务/必要gap与依赖、实际消息/版本、完成/未完成及停止原因；保留原始初判，不能只覆盖task_prep。
2. 定稿承载与读写/旧库补列/新库DDL的一致方案，按已核实项目约定确定字段；旧记录只显示有事实支持的内容。
3. 验证生产LogStore路径和实际终态更新，区分消息保存/Runtime写入失败；详情读取与正文读取分别鉴权。

**不在本STEP范围内**：
- 不保存工具/模型长篇推理，不建设额外诊断平台，不增加后台恢复/保存重生成；11负责可读UI。

**测试与验收**：
| 场景 | 输入/前提 | 预期结果 | 负责验收 |
| --- | --- | --- | --- |
| 正常 | 先误初判后恢复/局部继续的执行重新打开 | 两种事实分别保留，最终记录对应实际消费者范围 | CHK-AC22 |
| 异常 | Runtime写入/更新失败，消息可能保存成功 | 不能以初次insert宣称全部保存，事实覆盖限制明确 | CHK-AC22 |
| 边界 | 旧记录、无正式版本/权限变化 | 不补造核验事实，不通过id得到无权正文 | CHK-AC14/22 |

**完成标志**：

- [ ] 本步负责的正常/异常/边界断言有实际验证证据，不以替身通过推定真实模型/页面通过。
- [ ] 新字段/契约/路径/符号按已核实项目约定定稿，更新来源状态；关键发现门和直接依赖已闭合。
- [ ] 未改变其他STEP/既有权限、生命周期、预算或排除项；实际变更对应的必要契约已同步。
- [ ] 在本文件§7回传进度、环境、证据、变更文件和未完成项；全部完成标志有证据才可DONE。

**完成回传**：

> 返回 `STEP-CHK-07`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。草稿拆解阶段这些动作均未执行。

<a id="step-chk-08"></a>
### [STEP-CHK-08] 采集每次真实请求的 usage

**阶段状态**：`provisional`；执行进度 `NOT_STARTED`。

**目标**：普通、流式及兼容回退中的每次真实 LLM HTTP 尝试产生可核验的实际用量事实。

**来源映射**：

| 类型 | ID | 准确摘要/本步直接子句 | 来源 |
| --- | --- | --- | --- |
| 需求 | CHK-F09 | 供应商实际input/output/total、模型和真实请求采集 | PRD；S01 §5.3/6.1 |
| 需求 | RQ-08 | 本步负责采集，不将阶段计数或估算视为实际token | PRD；S01 §5.3/6.1 |
| 验收 | CHK-AC16 | 普通/流式取得供应商实际usage | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC18 | 缺失/超时/取消保留已知事实和缺失原因 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC19 | HTTP兼容回退/带usage失败每真实请求一次 | PRD；S01 §8.2/8.5/8.6 |

**前置依赖**：

| STEP | 所需产物 | 验证方式 |
| --- | --- | --- |
| 无 | 已审查PRD与本轮已核实源码/合同 | 核对S01摘要及下列来源；先关闭本步发现门 |

依赖未满足时停止当前STEP；编号顺序不代替依赖。本步只实施已审查授权范围，不自动进入下一步或发布。

**参考路径与符号**：

| 路径/对象 | 状态 | 标签 | source_id / locator | 用途 |
| --- | --- | --- | --- | --- |
| [PRD-知识问答任务与依赖检查-v1.md](../PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../../contracts/kb-auth/contract.md) | existing | CONTRACT | S03 / §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| [models_ext.py](../../../../kb-api/app/models_ext.py) | existing | REPO_BASELINE | S16 / ModelClients._chat:L130；_stream:L164；_iter_sse:L205 | 普通/流式 HTTP 尝试及目前未采集 usage 的事实 |
| [admin_test_runtime.py](../../../../kb-api/app/admin_test_runtime.py) | existing | REPO_BASELINE | S22 / BoundedModels:L28；TestLogs:L65；execute:L137；L233 | 隔离模型包装、整链路、目前本地估算用量 |
| 本步新增协议/字段/材料承载（未指定名称） | planned | PLANNED | 不适用；定稿后记录实际来源 | 按已核实的项目约定确定 |
| 本步关键未核实工程前提 | unverified | UNVERIFIED | 见本步发现门 | 不得视为已有/可执行事实 |

**关键发现门**：G02：实际供应商/运行网关普通及流式usage尚无本期运行证据（UNVERIFIED）；采集协议先核实，不能仅据PRD引用官方能力宣称本环境可用。


**输入**：
- 现有ModelClients普通/流式HTTP与供应商响应；正文/流片段兼容约定

**输出**：
- 每次真实尝试的供应商实际用量/模型事实和可判别缺失原因；内部观察接口按已核实约定确定

**业务定义**：
| 名称 | 规则 | 来源 |
| --- | --- | --- |
| 实际量 | 供应商实际输入/输出/总token，不用本地估算或包装调用次数代替 | CHK-AC16/18 |
| 请求单位 | 400兼容回退两次HTTP是两次真实请求；没有发出请求不造用量 | CHK-AC19 |
| 缺失 | 流结束帧、取消/超时、失败中已取得量保留；未取得字段未知 | CHK-AC16/18 |

**开发任务**：
1. 先核实实施环境普通/流式usage形状、终帧和模型身份；针对现有客户端定稿观察方式，保持现有返回正文/流式消费兼容。
2. 在真实HTTP尝试边界采集；既有thinking兼容回退分别记录两次，失败响应usage和无usage均如实保存事实，不增加网络重试。
3. 使用受控HTTP/SSE响应验证usage-only终帧、失败/取消/超时及迟到返回处理；预算结束不重新启动业务执行。

**不在本STEP范围内**：
- 不新增模型请求/重试，不选择新供应商/模型，不记账金额/私有推理；09负责持久归属。

**测试与验收**：
| 场景 | 输入/前提 | 预期结果 | 负责验收 |
| --- | --- | --- | --- |
| 正常 | 普通响应/正文帧后usage-only终帧 | 实际三项与响应一致，终帧不因无正文被忽略 | CHK-AC16 |
| 异常 | 带usage失败、缺usage、取消/超时 | 已取得量保留，未知原因明确，不填0或估算 | CHK-AC18/19 |
| 边界 | 一次逻辑调用400回退发两次HTTP/派发前被拒 | 两次真实请求各一次；无请求零条采集事实 | CHK-AC19 |

**完成标志**：

- [ ] 本步负责的正常/异常/边界断言有实际验证证据，不以替身通过推定真实模型/页面通过。
- [ ] 新字段/契约/路径/符号按已核实项目约定定稿，更新来源状态；关键发现门和直接依赖已闭合。
- [ ] 未改变其他STEP/既有权限、生命周期、预算或排除项；实际变更对应的必要契约已同步。
- [ ] 在本文件§7回传进度、环境、证据、变更文件和未完成项；全部完成标志有证据才可DONE。

**完成回传**：

> 返回 `STEP-CHK-08`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。草稿拆解阶段这些动作均未执行。

<a id="step-chk-09"></a>
### [STEP-CHK-09] 持久化调用及其真实归属

**阶段状态**：`draft`；执行进度 `NOT_STARTED`。

**目标**：每次实际请求与任务/步骤/执行/配置身份成套保存，重开仍读同一事实。

**来源映射**：

| 类型 | ID | 准确摘要/本步直接子句 | 来源 |
| --- | --- | --- | --- |
| 需求 | RQ-08 | 实际LLM用量与真实执行/步骤关联持久化，重开读取同一事实 | PRD；S01 §5.3/6.5 |
| 需求 | CHK-F09 | 用量保存与执行/步骤关联 | PRD；S01 §5.3/6.1 |
| 需求 | RQ-08.1 | 共享任务集合关联，不能分摊独占token | PRD；S01 §5.3/6.1 |
| 需求 | RQ-04 | 本步记录真实受理绑定身份 | PRD；S01 §5.3/6.1 |
| 验收 | CHK-AC16 | 持久化重开、模型/步骤/真实请求关联 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC17 | 共享任务集合事实 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC18 | 旧数据/部分保存/失败取消的已知量 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC19 | 刷新独立执行、内部尝试归当前执行 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC21 | 存储生命周期/删除与晚到写入 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC23 | 受理配置/Prompt/Schema身份、历史不回填 | PRD；S01 §8.2/8.5/8.6 |

**前置依赖**：

| STEP | 所需产物 | 验证方式 |
| --- | --- | --- |
| STEP-CHK-07 | 可持久读取的最小初判/变化/最终任务事实，旧记录保持未知 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |
| STEP-CHK-08 | 每次真实尝试的供应商实际用量/模型事实和可判别缺失原因；内部观察接口按已核实约定确定 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |

依赖未满足时停止当前STEP；编号顺序不代替依赖。本步只实施已审查授权范围，不自动进入下一步或发布。

**参考路径与符号**：

| 路径/对象 | 状态 | 标签 | source_id / locator | 用途 |
| --- | --- | --- | --- | --- |
| [PRD-知识问答任务与依赖检查-v1.md](../PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../../contracts/kb-qa/contract.md) | existing | CONTRACT | S02 / §9～12 | 消息、预算、Memory、编排与现有实现限制 |
| [contract.md](../../../contracts/kb-auth/contract.md) | existing | CONTRACT | S03 / §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| [main.py](../../../../kb-api/app/main.py) | existing | REPO_BASELINE | S13 / _generate_handoff:L2989；_ask_flow:L3169；L3625～4235 | 受理、配置、编排、终态和有效范围消费 |
| [logs.py](../../../../kb-api/app/logs.py) | existing | REPO_BASELINE | S17 / sanitize_runtime_fields:L81；LogStore:L113；overview_counts:L489；L35～74/L194/L270/L616 | 字段白名单、JSON 读写、旧库补列、查询与 SQL 汇总 |
| [init.sql](../../../../kb-api/sql/init.sql) | existing | REPO_BASELINE | S18 / qa_rounds:L7～49 | 新库 Runtime DDL；目前没有实际 token/配置身份载体 |
| [config_store.py](../../../../kb-api/app/config_store.py) | existing | REPO_BASELINE | S21 / ConfigStore:L218；L249/L395/L417/L466 | 包绑定、精确修订、发布与回退 |
| [purge.py](../../../../kb-api/app/purge.py) | existing | REPO_BASELINE | S24 / L132；实际删除屏障与关联清理 | 新载体须继承实际删除与晚到写入约束 |
| [test_m7_purge.py](../../../../kb-api/tests/test_m7_purge.py) | existing | REPO_BASELINE | S34 / test_a06_t09_late_write_does_not_restore:L129；删除测试定义 | 实际删除与派生数据失效 |
| 本步新增协议/字段/材料承载（未指定名称） | planned | PLANNED | 不适用；定稿后记录实际来源 | 按已核实的项目约定确定 |

**输入**：
- 08真实请求usage，07最终任务与逻辑步骤、服务端受理执行/问句/会话及配置快照

**输出**：
- 具备可靠关系、实际量与完整性的持久调用记录；字段/存储形态/迁移按已核实项目约定确定

**业务定义**：
| 名称 | 规则 | 来源 |
| --- | --- | --- |
| 归属 | 主动刷新独立执行；检查/修正/兼容回退归当前执行；共享调用服务实际任务集合 | CHK-AC17/19 |
| 配置事实 | 受理时实际绑定包/Prompt/Schema身份，后来发布不回填旧执行 | CHK-AC23 |
| 生命周期 | 沿用源权限、隐藏/清空/实际删除与隔离副本传播；无保存Assistant也保留真实执行归属 | CHK-AC21/25 |

**开发任务**：
1. 定稿真实请求/逻辑步骤/任务集合/问句/执行与配置身份关系；首次任务准备等共享调用关联真实集合，不凭空分配子问题独占量。
2. 补齐LogStore白名单、生产JSON读写、新库DDL/旧卷补列；当前main传入config_package_id会被日志丢弃，须覆盖此生产路径。
3. 在终态/失败/取消/总截止收敛保存已得事实；Runtime记录不完整明示范围下限；幂等补存不重复真实请求，新载体继承purge屏障与副本清理。

**不在本STEP范围内**：
- 不伪造无保存版本的Assistant，不把当前配置补旧记录，不另定保留期限；10负责聚合查询。

**测试与验收**：
| 场景 | 输入/前提 | 预期结果 | 负责验收 |
| --- | --- | --- | --- |
| 正常 | 共享生成/检查、刷新后发布新包并重开旧执行 | 调用/任务集合一次保存，旧执行仍显示原绑定 | CHK-AC16/17/19/23 |
| 异常 | 失败/取消已有usage，部分Runtime保存/旧库旧行 | 保留已知事实与覆盖，未知不显示完整0总量 | CHK-AC18 |
| 边界 | 重复补存、无保存回答、实际删除及晚到写入 | 不重复调用事实、不造Assistant/版本、不复活已删除载体 | CHK-AC19/21 |

**完成标志**：

- [ ] 本步负责的正常/异常/边界断言有实际验证证据，不以替身通过推定真实模型/页面通过。
- [ ] 新字段/契约/路径/符号按已核实项目约定定稿，更新来源状态；关键发现门和直接依赖已闭合。
- [ ] 未改变其他STEP/既有权限、生命周期、预算或排除项；实际变更对应的必要契约已同步。
- [ ] 在本文件§7回传进度、环境、证据、变更文件和未完成项；全部完成标志有证据才可DONE。

**完成回传**：

> 返回 `STEP-CHK-09`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。草稿拆解阶段这些动作均未执行。

<a id="step-chk-10"></a>
### [STEP-CHK-10] 提供授权用量查询与去重汇总

**阶段状态**：`draft`；执行进度 `NOT_STARTED`。

**目标**：逐调用和执行/问句/会话汇总使用同一数据域/过滤条件，未知覆盖可核验。

**来源映射**：

| 类型 | ID | 准确摘要/本步直接子句 | 来源 |
| --- | --- | --- | --- |
| 需求 | RQ-08 | 实际LLM用量的同口径授权查询与去重汇总 | PRD；S01 §5.3/6.5 |
| 需求 | CHK-F09 | 服务端累计实际用量 | PRD；S01 §5.3/6.1 |
| 需求 | CHK-F10 | 执行/问句/会话汇总和可靠下钻关系 | PRD；S01 §5.3/6.1 |
| 验收 | CHK-AC17 | 执行/会话按真实调用汇总一次 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC18 | 已知小计及完整性查询 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC20 | 共享去重、重发累计、缓存/估算/工具单位分离 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC21 | 读取/下钻权限与生产测试域 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC25 | 纳入真实无保存版本执行与同口径读取 | PRD；S01 §8.2/8.5/8.6 |

**前置依赖**：

| STEP | 所需产物 | 验证方式 |
| --- | --- | --- |
| STEP-CHK-09 | 具备可靠关系、实际量与完整性的持久调用记录；字段/存储形态/迁移按已核实项目约定确定 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |

依赖未满足时停止当前STEP；编号顺序不代替依赖。本步只实施已审查授权范围，不自动进入下一步或发布。

**参考路径与符号**：

| 路径/对象 | 状态 | 标签 | source_id / locator | 用途 |
| --- | --- | --- | --- | --- |
| [PRD-知识问答任务与依赖检查-v1.md](../PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../../contracts/kb-qa/contract.md) | existing | CONTRACT | S02 / §9～12 | 消息、预算、Memory、编排与现有实现限制 |
| [contract.md](../../../contracts/kb-auth/contract.md) | existing | CONTRACT | S03 / §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| [main.py](../../../../kb-api/app/main.py) | existing | REPO_BASELINE | S13 / _generate_handoff:L2989；_ask_flow:L3169；L3625～4235 | 受理、配置、编排、终态和有效范围消费 |
| [logs.py](../../../../kb-api/app/logs.py) | existing | REPO_BASELINE | S17 / sanitize_runtime_fields:L81；LogStore:L113；overview_counts:L489；L35～74/L194/L270/L616 | 字段白名单、JSON 读写、旧库补列、查询与 SQL 汇总 |
| [overview.py](../../../../kb-api/app/overview.py) | existing | REPO_BASELINE | S20 / compose:L42；model_usage:L93 | 现有次数/分母/覆盖展示，不是供应商 token |
| [test_runs.py](../../../../kb-api/app/test_runs.py) | existing | REPO_BASELINE | S23 / TestBook:L30；L124/L147/L196/L242 | 持久测试、关键用例门禁和来源撤销 |
| [test_admin_review_regressions.py](../../../../kb-api/tests/test_admin_review_regressions.py) | existing | REPO_BASELINE | S35 / test_config_conflict_does_not_reveal_prompt:L98；test_purge_removes_sensitive_issue_copies:L133 | 配置/权限和受管副本回归 |
| 本步新增协议/字段/材料承载（未指定名称） | planned | PLANNED | 不适用；定稿后记录实际来源 | 按已核实的项目约定确定 |

**输入**：
- 09持久事实及已有会话/执行/概览权限、时间与分页合同

**输出**：
- 同口径的明细/执行/问句/会话实际usage聚合及授权下钻数据；新增字段/查询接入按已核实约定确定

**业务定义**：
| 名称 | 规则 | 来源 |
| --- | --- | --- |
| 一次汇总 | 每次真实请求在执行/会话总量只计一次；真正重发上下文分别累计 | CHK-AC17/20 |
| 单位 | 缓存命中属于输入明细不再加总；估算及embedding/rerank等单位单列 | CHK-AC20 |
| 覆盖 | 旧行/缺失/失败/无保存版本按真实归属纳入或说明覆盖限制 | CHK-AC18/25 |

**开发任务**：
1. 复用现有rounds、会话详情、admin/overview及LogStore查询，核实适合的增量接入，不将新URL/列集合写成既存；必要扩展定稿在对应合同。
2. 基于真实请求身份汇总/防共享引用重计，按实际时间/数据域/过滤返回同口径下钻；不只累加当前采用版本或已保存Assistant。
3. 覆盖读失败不当空、分页/截止/未知小计、源权限与目标再次鉴权；管理员隐藏/清空可读事实和用户Memory有效范围按各自合同处理。

**不在本STEP范围内**：
- 不建设BI、价值评分/金额计费；不以新token指标替代原逻辑回合/Knowledge资格/热度次数。

**测试与验收**：
| 场景 | 输入/前提 | 预期结果 | 负责验收 |
| --- | --- | --- | --- |
| 正常 | 多问句/共享调用/刷新/真实重复上下文 | 调用明细等于相应已知小计，重发分别计，共享不重计 | CHK-AC20 |
| 异常 | 读取失败、旧行、缺usage及无保存版本执行 | 异常不当空，已知/未知覆盖分明，不仅统计版本列表 | CHK-AC18/25 |
| 边界 | 缓存分项/估算/其他工具单位、测试域或无目标权限 | 单位分离、同域同过滤，下钻再次鉴权，不扩访问 | CHK-AC20/21 |

**对象级对账验收**（CHK-AC17/20/25；S01 §14.11.6）：

在同一冻结fixture/输入快照、授权范围、数据域、时间、筛选与截止下，以冻结的真实调用关系为预期，先比较执行/真实请求的稳定ID集合及必要多重集（重复次数），再逐项比较执行/步骤/任务集合归属、actual usage、已知/缺失状态和小计。无稳定ID时比较相关可见字段元组多重集；数量或token总量相等不能代替对象一致。共享调用的多次引用只聚合一次，实际重发的不同请求分别保留；成功、失败、取消及无保存答案版本的执行均按真实关系覆盖。这里冻结的是验收输入，不要求新增生产事务快照机制，也不指定新字段/API名。

| 反例输入 | 必需断言 | 负责验收 |
| --- | --- | --- |
| 请求数量和token总量不变，但替换其中一个真实请求身份 | 稳定ID集合/多重集比较失败，不能判对账通过 | CHK-AC20/25 |
| 一个共享调用被多个任务引用；另有同上下文的真实重发请求 | 共享身份只累计一次，真实重发身份分别保留；重复共享或丢失重发均失败 | CHK-AC17/20 |
| 失败、取消或无保存答案版本的执行已有已知usage | 对象、归属、已知值及缺失状态逐项匹配；漏执行/漏请求不得被相同总量掩盖 | CHK-AC25 |

**完成标志**：

- [ ] 本步负责的正常/异常/边界断言有实际验证证据，不以替身通过推定真实模型/页面通过。
- [ ] 新字段/契约/路径/符号按已核实项目约定定稿，更新来源状态；关键发现门和直接依赖已闭合。
- [ ] 未改变其他STEP/既有权限、生命周期、预算或排除项；实际变更对应的必要契约已同步。
- [ ] 在本文件§7回传进度、环境、证据、变更文件和未完成项；全部完成标志有证据才可DONE。

**完成回传**：

> 返回 `STEP-CHK-10`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。草稿拆解阶段这些动作均未执行。

<a id="step-chk-11"></a>
### [STEP-CHK-11] 展示可读的任务核验结果

**阶段状态**：`draft`；执行进度 `NOT_STARTED`。

**目标**：后台执行详情可读地区分初判、最终任务/依赖/目标与各项完成原因。

**来源映射**：

| 类型 | ID | 准确摘要/本步直接子句 | 来源 |
| --- | --- | --- | --- |
| 需求 | CHK-F01 | 目标/约束事实可读 | PRD；S01 §5.3/6.1 |
| 需求 | CHK-F04 | gap/依赖事实可读 | PRD；S01 §5.3/6.1 |
| 需求 | CHK-F07 | 后台事实与实际范围一致 | PRD；S01 §5.3/6.1 |
| 需求 | CSTR-03 | 最小事实可读，正文独立鉴权，不保存私有长篇推理 | PRD；S01 §4.1/12.6、S04 §20.3 |
| 验收 | CHK-AC22 | 可读详情全子句；正文单独鉴权 | PRD；S01 §8.2/8.5/8.6 |

**前置依赖**：

| STEP | 所需产物 | 验证方式 |
| --- | --- | --- |
| STEP-CHK-07 | 可持久读取的最小初判/变化/最终任务事实，旧记录保持未知 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |

依赖未满足时停止当前STEP；编号顺序不代替依赖。本步只实施已审查授权范围，不自动进入下一步或发布。

**参考路径与符号**：

| 路径/对象 | 状态 | 标签 | source_id / locator | 用途 |
| --- | --- | --- | --- | --- |
| [PRD-知识问答任务与依赖检查-v1.md](../PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../../contracts/kb-auth/contract.md) | existing | CONTRACT | S03 / §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| [INDEX.md](../../kb-admin-ui/INDEX.md) | existing | CONTRACT | S06 / §1～5 | 沿用工作区、可读详情、权限与失败展示 |
| [exec_view.py](../../../../kb-api/app/exec_view.py) | existing | REPO_BASELINE | S19 / _route_group:L88；_budget_group:L155；build:L182 | 七组执行详情的可读组织 |
| [admin.js](../../../../kb-admin/admin.js) | existing | REPO_BASELINE | S25 / detailFromRow:L981；convVersionHtml:L1268；renderConvDetail:L1309；pageOverview:L388；bindStats:L566；showTestRun:L1919 | 现有执行/版本/会话/概览/测试入口 |
| [admin-contract.test.cjs](../../../../kb-admin/tests/admin-contract.test.cjs) | existing | REPO_BASELINE | S36 / L1；node:test 与受控 DOM/网络 handler | 前端自动化定义；不等于真实浏览器验证 |
| 本步新增协议/字段/材料承载（未指定名称） | planned | PLANNED | 不适用；定稿后记录实际来源 | 按已核实的项目约定确定 |

**输入**：
- 07持久最小事实及现有七组exec_view与detailFromRow入口

**输出**：
- 现有执行详情的可读任务核验展示

**业务定义**：
| 名称 | 规则 | 来源 |
| --- | --- | --- |
| 可读结果 | 初判与最终范围分别展示；独立完成与未完成原因不混成整轮成功 | CHK-AC22 |
| 正文 | 历史id不是正文权限；展开仍走现行单独鉴权 | S03 §10.1 |

**开发任务**：
1. 扩展exec_view相关组及detailFromRow，按实际任务/必要gap/依赖/目标消息版本/原因组织，不只追加原始JSON。
2. 区分初判、恢复/更正后的结果与系统矛盾，显示未知旧数据；原文展开/跳转分别校验目标权限。
3. 沿现有工作区和可读详情规则验证长ID/窄屏/异步工作区切换；打开记录只读取，不重放执行。

**不在本STEP范围内**：
- 不新建管理页/改整壳、不保存私有推理；12负责真实调用用量展示。

**测试与验收**：
| 场景 | 输入/前提 | 预期结果 | 负责验收 |
| --- | --- | --- | --- |
| 正常 | 普通去重/真实旧目标/局部缺口执行 | 可读核验实际范围，已完成/未完成分别表达 | CHK-AC22 |
| 异常 | 系统矛盾、无最终事实或读取失败 | 按真实异常/未知展示，不声称整轮成功 | CHK-AC22 |
| 边界 | 旧记录、长目标身份、无正文权限/权限撤销 | 旧未知且安全换行，不通过id读取无权正文 | CHK-AC22 |

**完成标志**：

- [ ] 本步负责的正常/异常/边界断言有实际验证证据，不以替身通过推定真实模型/页面通过。
- [ ] 新字段/契约/路径/符号按已核实项目约定定稿，更新来源状态；关键发现门和直接依赖已闭合。
- [ ] 未改变其他STEP/既有权限、生命周期、预算或排除项；实际变更对应的必要契约已同步。
- [ ] 在本文件§7回传进度、环境、证据、变更文件和未完成项；全部完成标志有证据才可DONE。

**完成回传**：

> 返回 `STEP-CHK-11`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。草稿拆解阶段这些动作均未执行。

<a id="step-chk-12"></a>
### [STEP-CHK-12] 展示子问题步骤与真实调用用量

**阶段状态**：`draft`；执行进度 `NOT_STARTED`。

**目标**：执行详情可按子问题展开步骤/请求，实际整次共享量及缺失清楚可见。

**来源映射**：

| 类型 | ID | 准确摘要/本步直接子句 | 来源 |
| --- | --- | --- | --- |
| 需求 | RQ-08 | 执行详情展示实际LLM用量，重开保留真实请求与缺失事实 | PRD；S01 §5.3/6.5 |
| 需求 | CHK-F10 | 子问题/步骤/真实调用展开 | PRD；S01 §5.3/6.1 |
| 需求 | RQ-08.1 | 共享调用实际量与任务集合可读 | PRD；S01 §5.3/6.1 |
| 验收 | CHK-AC16 | 详情展示actual三项、模型/步骤/请求且重开一致 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC17 | 子问题展开/共享整次量与汇总一次 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC18 | 未知/已知小计完整性显示 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC19 | 刷新/内部/回退/失败真实尝试可见 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC21 | 详情只读与分别鉴权 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC23 | 详情显示本次受理真实配置/Prompt/Schema身份，旧执行不随发布回填 | PRD；S01 §8.2/8.5/8.6 |

**前置依赖**：

| STEP | 所需产物 | 验证方式 |
| --- | --- | --- |
| STEP-CHK-09 | 具备可靠关系、实际量与完整性的持久调用记录；字段/存储形态/迁移按已核实项目约定确定 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |
| STEP-CHK-10 | 同口径的明细/执行/问句/会话实际usage聚合及授权下钻数据；新增字段/查询接入按已核实约定确定 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |

依赖未满足时停止当前STEP；编号顺序不代替依赖。本步只实施已审查授权范围，不自动进入下一步或发布。

**参考路径与符号**：

| 路径/对象 | 状态 | 标签 | source_id / locator | 用途 |
| --- | --- | --- | --- | --- |
| [PRD-知识问答任务与依赖检查-v1.md](../PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../../contracts/kb-auth/contract.md) | existing | CONTRACT | S03 / §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| [INDEX.md](../../kb-admin-ui/INDEX.md) | existing | CONTRACT | S06 / §1～5 | 沿用工作区、可读详情、权限与失败展示 |
| [exec_view.py](../../../../kb-api/app/exec_view.py) | existing | REPO_BASELINE | S19 / _route_group:L88；_budget_group:L155；build:L182 | 七组执行详情的可读组织 |
| [admin.js](../../../../kb-admin/admin.js) | existing | REPO_BASELINE | S25 / detailFromRow:L981；convVersionHtml:L1268；renderConvDetail:L1309；pageOverview:L388；bindStats:L566；showTestRun:L1919 | 现有执行/版本/会话/概览/测试入口 |
| [admin-contract.test.cjs](../../../../kb-admin/tests/admin-contract.test.cjs) | existing | REPO_BASELINE | S36 / L1；node:test 与受控 DOM/网络 handler | 前端自动化定义；不等于真实浏览器验证 |
| 本步新增协议/字段/材料承载（未指定名称） | planned | PLANNED | 不适用；定稿后记录实际来源 | 按已核实的项目约定确定 |

**输入**：
- 09调用关联事实、10授权明细/聚合、现有执行详情和步骤组

**输出**：
- 现有详情内子问题→步骤→实际请求的可读展开及用量完整性

**业务定义**：
| 名称 | 规则 | 来源 |
| --- | --- | --- |
| 共享量 | 显示整次实际用量和实际服务任务；子问题引用不是独占token | CHK-AC17 |
| 实际值 | 输入/输出/总token与未知原因明确；阶段次数、耗时、估算不同列语义 | CHK-AC16/18 |

**开发任务**：
1. 在现有执行详情展示步骤/真实请求/响应模型与子问题关联，共享调用给同一真实身份/整次量和任务集合。
2. 显示已知小计/缺失覆盖，兼容回退与带usage失败尝试可读；重开读取持久事实，不能依赖SSE临时缓存。展示09保存的本次受理配置/Prompt/Schema真实身份，后续发布不回填旧执行，未经正文权限不展开Prompt正文。
3. 保护权限门禁、只读无模型副作用、安全渲染和异步响应隔离；汇总直接消费10，不从DOM自行重算。

**不在本STEP范围内**：
- 不分摊独占token、不按子问题增加模型调用；13/14负责问句/会话/概览入口。

**测试与验收**：
| 场景 | 输入/前提 | 预期结果 | 负责验收 |
| --- | --- | --- | --- |
| 正常 | 独立/关联多问，共享生成/检查 | 各子问题可展开实际关联，共享整次量且总量一次 | CHK-AC16/17 |
| 异常 | 缺usage/失败/取消/不完整记录 | 已得保留，未知与小计完整性明确，不显示完整0 | CHK-AC18/19 |
| 边界 | 刷新新exec、内部repair、400回退、后来发布再重开旧执行 | 真实尝试可区分，重开一致且保持该执行原配置身份，无请求无虚构行 | CHK-AC16/19/21/23 |

**完成标志**：

- [ ] 本步负责的正常/异常/边界断言有实际验证证据，不以替身通过推定真实模型/页面通过。
- [ ] 新字段/契约/路径/符号按已核实项目约定定稿，更新来源状态；关键发现门和直接依赖已闭合。
- [ ] 未改变其他STEP/既有权限、生命周期、预算或排除项；实际变更对应的必要契约已同步。
- [ ] 在本文件§7回传进度、环境、证据、变更文件和未完成项；全部完成标志有证据才可DONE。

**完成回传**：

> 返回 `STEP-CHK-12`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。草稿拆解阶段这些动作均未执行。

<a id="step-chk-13"></a>
### [STEP-CHK-13] 补齐问句与回答版本的执行入口

**阶段状态**：`draft`；执行进度 `NOT_STARTED`。

**目标**：从原始问句或选定回答版本可查看真实执行，包括没有保存答案的尝试。

**来源映射**：

| 类型 | ID | 准确摘要/本步直接子句 | 来源 |
| --- | --- | --- | --- |
| 需求 | CHK-F10 | 原始问句/执行/选定版本入口 | PRD；S01 §5.3/6.1 |
| 需求 | RQ-08 | 逐问句实际用量用于人工评估 | PRD；S01 §5.3/6.1 |
| 验收 | CHK-AC16 | 原始问句/选定版本重开入口 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC21 | 入口与目标下钻分别鉴权 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC25 | 成功/失败/取消/无保存版本执行均有真实入口 | PRD；S01 §8.2/8.5/8.6 |

**前置依赖**：

| STEP | 所需产物 | 验证方式 |
| --- | --- | --- |
| STEP-CHK-10 | 同口径的明细/执行/问句/会话实际usage聚合及授权下钻数据；新增字段/查询接入按已核实约定确定 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |
| STEP-CHK-12 | 现有详情内子问题→步骤→实际请求的可读展开及用量完整性 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |

依赖未满足时停止当前STEP；编号顺序不代替依赖。本步只实施已审查授权范围，不自动进入下一步或发布。

**参考路径与符号**：

| 路径/对象 | 状态 | 标签 | source_id / locator | 用途 |
| --- | --- | --- | --- | --- |
| [PRD-知识问答任务与依赖检查-v1.md](../PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../../contracts/kb-qa/contract.md) | existing | CONTRACT | S02 / §9～12 | 消息、预算、Memory、编排与现有实现限制 |
| [contract.md](../../../contracts/kb-auth/contract.md) | existing | CONTRACT | S03 / §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| [INDEX.md](../../kb-admin-ui/INDEX.md) | existing | CONTRACT | S06 / §1～5 | 沿用工作区、可读详情、权限与失败展示 |
| [main.py](../../../../kb-api/app/main.py) | existing | REPO_BASELINE | S13 / _generate_handoff:L2989；_ask_flow:L3169；L3625～4235 | 受理、配置、编排、终态和有效范围消费 |
| [admin.js](../../../../kb-admin/admin.js) | existing | REPO_BASELINE | S25 / detailFromRow:L981；convVersionHtml:L1268；renderConvDetail:L1309；pageOverview:L388；bindStats:L566；showTestRun:L1919 | 现有执行/版本/会话/概览/测试入口 |
| [admin-contract.test.cjs](../../../../kb-admin/tests/admin-contract.test.cjs) | existing | REPO_BASELINE | S36 / L1；node:test 与受控 DOM/网络 handler | 前端自动化定义；不等于真实浏览器验证 |
| 本步新增协议/字段/材料承载（未指定名称） | planned | PLANNED | 不适用；定稿后记录实际来源 | 按已核实的项目约定确定 |

**输入**：
- 10问句/版本/执行真实关系，12执行详情，现有会话消息/版本列表

**输出**：
- 原始问句及选定版本到真实执行/用量的获权查看流程

**业务定义**：
| 名称 | 规则 | 来源 |
| --- | --- | --- |
| 问句与版本 | 问句可有多个执行；选定版本只指对应执行，不跳最近/采用版 | CHK-AC16/25 |
| 无保存版 | 发生实际调用但无保存Assistant仍归真实问句/执行，不创造版本 | CHK-AC25 |

**开发任务**：
1. 在现有renderConvDetail/convVersionHtml及真实问句关系中补入口，复用已核实执行详情路由；列出无保存回答的真实执行与限制。
2. 显示问句已知小计及完整性，版本入口固定真实对应exec；不能从Assistant版本列表推断所有尝试。
3. 保留只读旧版本与采用版本语义、刷新原快照，跳转按目标权重新校验；重开/返回不发模型请求。

**不在本STEP范围内**：
- 不生成Assistant补版本，不切换采用版本/代用户反馈；14负责会话/概览汇总入口。

**测试与验收**：
| 场景 | 输入/前提 | 预期结果 | 负责验收 |
| --- | --- | --- | --- |
| 正常 | 同问多版，选择较早回答 | 进入该版本实际执行，问句合计包含真实其他尝试 | CHK-AC16/25 |
| 异常 | 失败/取消/未保存答案执行已有usage | 真实入口可查用量/原因，没有虚构回答版本 | CHK-AC25 |
| 边界 | 无执行详情权、来源清空/隐藏/删除、重开 | 按目标权限/生命周期读取，不恢复无权内容或触发模型 | CHK-AC21 |

**新增用量入口交互验收**（CHK-AC21/25；S01 §14.3.3/14.5.1、受影响ADM-T91；S06 §3/4）：

只验收本步新增用量入口，逐项记录“入口 → 用户动作 → 客户端加载状态 → 同口径只读请求 → 服务结果 → 分别提示 → 返回原列表”的可见结果；服务端断言不能代替客户端结果。

| 输入/动作 | 客户端与请求断言 | 返回/再次读取断言 |
| --- | --- | --- |
| 从获权入口选择目标，受控延迟返回只读查询结果 | 加载中可见，不提前报结束/空结果；请求绑定原目标和原条件，成功显示对应真实执行/用量 | 返回保留原数据域、时间、筛选、游标/窗口及目标问句或选定版本；沿已有工作区规则恢复位置 |
| 分别设置读取失败、目标无权、目标删除、无数据、旧关联不可靠、部分覆盖 | 分别提示；失败不当“暂无记录”，部分结果/覆盖不足明确，不跳相似记录顶替；按既有权限和生命周期解释目标状态，不通过id扩大正文权限 | 失败后仍可返回原列表并保留上述条件/选择；重新读取仍是原口径、只读且重新鉴权，不换目标、不新增自动重试或业务恢复 |
| 重开、返回或再次读取；返回前后改变目标权限 | 全程不发额外LLM请求、不重放业务；无权按既有UI规则处理，目标请求再次鉴权 | 原选择不悄悄切到最近/采用版，权限变化不泄露目标内容；记录只读请求及无模型/业务重放的证据 |

**完成标志**：

- [ ] 本步负责的正常/异常/边界断言有实际验证证据，不以替身通过推定真实模型/页面通过。
- [ ] 新字段/契约/路径/符号按已核实项目约定定稿，更新来源状态；关键发现门和直接依赖已闭合。
- [ ] 未改变其他STEP/既有权限、生命周期、预算或排除项；实际变更对应的必要契约已同步。
- [ ] 在本文件§7回传进度、环境、证据、变更文件和未完成项；全部完成标志有证据才可DONE。

**完成回传**：

> 返回 `STEP-CHK-13`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。草稿拆解阶段这些动作均未执行。

<a id="step-chk-14"></a>
### [STEP-CHK-14] 展示会话与概览的实际用量汇总

**阶段状态**：`draft`；执行进度 `NOT_STARTED`。

**目标**：既有会话/概览显示可靠实际用量，按同域同条件下钻到真实执行。

**来源映射**：

| 类型 | ID | 准确摘要/本步直接子句 | 来源 |
| --- | --- | --- | --- |
| 需求 | CHK-F10 | 会话及M06汇总查看 | PRD；S01 §5.3/6.1 |
| 需求 | RQ-08 | 人工价值评估的实际用量功能 | PRD；S01 §5.3/6.1 |
| 验收 | CHK-AC20 | 展示与逐调用汇总一致、缓存/估算/单位分离 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC21 | 统计/下钻权限及域隔离 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC25 | 包含无保存版本执行，同域/时间/筛选下钻 | PRD；S01 §8.2/8.5/8.6 |

**前置依赖**：

| STEP | 所需产物 | 验证方式 |
| --- | --- | --- |
| STEP-CHK-10 | 同口径的明细/执行/问句/会话实际usage聚合及授权下钻数据；新增字段/查询接入按已核实约定确定 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |
| STEP-CHK-13 | 原始问句及选定版本到真实执行/用量的获权查看流程 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |

依赖未满足时停止当前STEP；编号顺序不代替依赖。本步只实施已审查授权范围，不自动进入下一步或发布。

**参考路径与符号**：

| 路径/对象 | 状态 | 标签 | source_id / locator | 用途 |
| --- | --- | --- | --- | --- |
| [PRD-知识问答任务与依赖检查-v1.md](../PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../../contracts/kb-auth/contract.md) | existing | CONTRACT | S03 / §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| [INDEX.md](../../kb-admin-ui/INDEX.md) | existing | CONTRACT | S06 / §1～5 | 沿用工作区、可读详情、权限与失败展示 |
| [overview.py](../../../../kb-api/app/overview.py) | existing | REPO_BASELINE | S20 / compose:L42；model_usage:L93 | 现有次数/分母/覆盖展示，不是供应商 token |
| [admin.js](../../../../kb-admin/admin.js) | existing | REPO_BASELINE | S25 / detailFromRow:L981；convVersionHtml:L1268；renderConvDetail:L1309；pageOverview:L388；bindStats:L566；showTestRun:L1919 | 现有执行/版本/会话/概览/测试入口 |
| [admin-contract.test.cjs](../../../../kb-admin/tests/admin-contract.test.cjs) | existing | REPO_BASELINE | S36 / L1；node:test 与受控 DOM/网络 handler | 前端自动化定义；不等于真实浏览器验证 |
| 本步新增协议/字段/材料承载（未指定名称） | planned | PLANNED | 不适用；定稿后记录实际来源 | 按已核实的项目约定确定 |

**输入**：
- 10同口径聚合/下钻，13问句执行入口，现有概览域/时间和会话工作区

**输出**：
- 会话与运行概览实际input/output/total、已知小计/覆盖/截止及一致下钻

**业务定义**：
| 名称 | 规则 | 来源 |
| --- | --- | --- |
| 统计条件 | 同数据域/时间/筛选/截止，下钻不得换口径 | CHK-AC25 |
| 授权 | 概览聚合、执行详情、对话审计分别沿既有权限；聚合不赋源正文权限 | CHK-AC21、S03 §13.3 |

**开发任务**：
1. 扩展pageOverview/renderOverview/bindStats及会话入口，实际token与原次数/耗时/估算单位分开，未知覆盖和截止清楚可见。
2. 补实际用量下钻，传递原域/时间/筛选并复核目标权；现有反馈下钻不能被当成已存在的用量下钻。
3. 对同问多执行/版本/无保存版和共享调用展示与10一致的数，不从前端版本列表或缓存拼总量。

**不在本STEP范围内**：
- 不新分析系统/自动评分/金额价格，不改热度统计资格、不扩大日期/扫描预算。

**测试与验收**：
| 场景 | 输入/前提 | 预期结果 | 负责验收 |
| --- | --- | --- | --- |
| 正常 | 会话多问多exec含共享/重发 | 会话/概览与对应真实明细一致，重发计多次 | CHK-AC20/25 |
| 异常 | 旧记录/部分采集/聚合读取失败 | 已知小计和未知/读取失败明确，不当完整0/空数据 | CHK-AC20/25 |
| 边界 | 生产/测试切换、相同时间筛选、无目标权 | 数据域不混、同条件下钻；仅授权可见入口 | CHK-AC21/25 |

**对象级对账验收**（CHK-AC20/25；S01 §14.11.6）：

在同一冻结fixture/输入快照、授权范围、数据域、时间、筛选与截止下，以冻结的真实调用关系为预期，先比较执行/真实请求的稳定ID集合及必要多重集（重复次数），再逐项比较执行/步骤/任务集合归属、actual usage、已知/缺失状态和小计。无稳定ID时比较相关可见字段元组多重集；数量或token总量相等不能代替对象一致。共享调用的多次引用只聚合一次，实际重发的不同请求分别保留；成功、失败、取消及无保存答案版本的执行均按真实关系覆盖。这里冻结的是验收输入，不要求新增生产事务快照机制，也不指定新字段/API名。

| 反例输入 | 必需断言 | 负责验收 |
| --- | --- | --- |
| 请求数量和token总量不变，但替换其中一个真实请求身份 | 稳定ID集合/多重集比较失败，不能判对账通过 | CHK-AC20/25 |
| 一个共享调用被多个任务引用；另有同上下文的真实重发请求 | 共享身份只累计一次，真实重发身份分别保留；重复共享或丢失重发均失败 | CHK-AC20 |
| 失败、取消或无保存答案版本的执行已有已知usage | 对象、归属、已知值及缺失状态逐项匹配；漏执行/漏请求不得被相同总量掩盖 | CHK-AC25 |

**新增用量入口交互验收**（CHK-AC21/25；S01 §14.3.3/14.5.1、受影响ADM-T91；S06 §3/4）：

只验收本步新增用量入口，逐项记录“入口 → 用户动作 → 客户端加载状态 → 同口径只读请求 → 服务结果 → 分别提示 → 返回原列表”的可见结果；服务端断言不能代替客户端结果。

| 输入/动作 | 客户端与请求断言 | 返回/再次读取断言 |
| --- | --- | --- |
| 从获权入口选择目标，受控延迟返回只读查询结果 | 加载中可见，不提前报结束/空结果；请求绑定原目标和原条件，成功显示对应真实执行/用量 | 返回保留原数据域、时间、筛选、游标/窗口及目标问句或选定版本；沿已有工作区规则恢复位置 |
| 分别设置读取失败、目标无权、目标删除、无数据、旧关联不可靠、部分覆盖 | 分别提示；失败不当“暂无记录”，部分结果/覆盖不足明确，不跳相似记录顶替；按既有权限和生命周期解释目标状态，不通过id扩大正文权限 | 失败后仍可返回原列表并保留上述条件/选择；重新读取仍是原口径、只读且重新鉴权，不换目标、不新增自动重试或业务恢复 |
| 重开、返回或再次读取；返回前后改变目标权限 | 全程不发额外LLM请求、不重放业务；无权按既有UI规则处理，目标请求再次鉴权 | 原选择不悄悄切到最近/采用版，权限变化不泄露目标内容；记录只读请求及无模型/业务重放的证据 |

**完成标志**：

- [ ] 本步负责的正常/异常/边界断言有实际验证证据，不以替身通过推定真实模型/页面通过。
- [ ] 新字段/契约/路径/符号按已核实项目约定定稿，更新来源状态；关键发现门和直接依赖已闭合。
- [ ] 未改变其他STEP/既有权限、生命周期、预算或排除项；实际变更对应的必要契约已同步。
- [ ] 在本文件§7回传进度、环境、证据、变更文件和未完成项；全部完成标志有证据才可DONE。

**完成回传**：

> 返回 `STEP-CHK-14`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。草稿拆解阶段这些动作均未执行。

<a id="step-chk-15"></a>
### [STEP-CHK-15] 保证 Prompt 与解析器成套兼容

**阶段状态**：`provisional`；执行进度 `NOT_STARTED`。

**目标**：受影响职责的新协议、定制包和旧记录具备可核查的兼容升级/回退方案。

**来源映射**：

| 类型 | ID | 准确摘要/本步直接子句 | 来源 |
| --- | --- | --- | --- |
| 需求 | RQ-04 | 旧持久化Prompt不能覆盖新合同 | PRD；S01 §5.3/6.1 |
| 需求 | CHK-F07 | 新协议与消费者成套 | PRD；S01 §5.3/6.1 |
| 需求 | CHK-F08 | 不兼容组合不能假装可用 | PRD；S01 §5.3/6.1 |
| 验收 | CHK-AC14 | 旧Prompt/定制包/旧记录/刷新/回退兼容子句 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC23 | Schema与解析器兼容，保留定制正文，不兼容不得标生效 | PRD；S01 §8.2/8.5/8.6 |

**前置依赖**：

| STEP | 所需产物 | 验证方式 |
| --- | --- | --- |
| STEP-CHK-02 | 成套的任务准备输出协议/Prompt/解析与确定性校验；具体字段及版本按已核实项目约定确定 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |
| STEP-CHK-06 | 全部消费者一致使用的最终有效输入；用户原文单独保留作事实 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |
| STEP-CHK-09 | 具备可靠关系、实际量与完整性的持久调用记录；字段/存储形态/迁移按已核实项目约定确定 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |

依赖未满足时停止当前STEP；编号顺序不代替依赖。本步只实施已审查授权范围，不自动进入下一步或发布。

**参考路径与符号**：

| 路径/对象 | 状态 | 标签 | source_id / locator | 用途 |
| --- | --- | --- | --- | --- |
| [PRD-知识问答任务与依赖检查-v1.md](../PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../../contracts/kb-qa/contract.md) | existing | CONTRACT | S02 / §9～12 | 消息、预算、Memory、编排与现有实现限制 |
| [contract.md](../../../contracts/kb-auth/contract.md) | existing | CONTRACT | S03 / §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| [PRD-知识问答多轮对话编排-Phase1-v1.10.md](../../kb-qa-multdesign/PRD-知识问答多轮对话编排-Phase1-v1.10.md) | existing | PRD | S04 / §20.1～20.6、§21.2～21.3 | 异常、最小事实、共享预算和成套兼容原则 |
| [prompts.py](../../../../kb-api/app/prompts.py) | existing | REPO_BASELINE | S14 / check_prompts:L54；slot_text:L81 | 持久化 Prompt 优先与现有有限静态校验 |
| [settings.py](../../../../kb-api/app/settings.py) | existing | REPO_BASELINE | S15 / REWRITE_V3_PROMPT:L132；TASK_PREP_PROMPT:L189 | 源码默认正文与协议适配 |
| [config_store.py](../../../../kb-api/app/config_store.py) | existing | REPO_BASELINE | S21 / ConfigStore:L218；L249/L395/L417/L466 | 包绑定、精确修订、发布与回退 |
| [test_m8_config.py](../../../../kb-api/tests/test_m8_config.py) | existing | REPO_BASELINE | S33 / test_a08_t88_inflight_keeps_old_package:L67；test_a08_t89_incompatible_rollback_rejected:L80 | 受理快照和兼容门禁 |
| 本步新增协议/字段/材料承载（未指定名称） | planned | PLANNED | 不适用；定稿后记录实际来源 | 按已核实的项目约定确定 |
| 本步关键未核实工程前提 | unverified | UNVERIFIED | 见本步发现门 | 不得视为已有/可执行事实 |

**关键发现门**：G03：运行中的生效/定制/历史包清单和具体迁移路径未核实（UNVERIFIED）；先盘点再定工程策略，本 STEP 保持 provisional。


**输入**：
- 02正式输出/解析协议、06消费合同、09实际绑定身份、现有注册/包发布机制

**输出**：
- 受影响注册职责的成套兼容合同、旧包清单，以及可供16实际测试的候选整包/已实现兼容路径与证据；迁移/切换/回退策略按核实结果确定，候选不激活运行包

**业务定义**：
| 名称 | 规则 | 来源 |
| --- | --- | --- |
| 成套 | Prompt/Schema/解析器同时相容；保存或关键词通过不是完整Schema验证 | RQ-04、S03 §11.2 |
| 定制与旧事实 | 保留定制正文/历史身份；不把缺字段静默当无依赖，不补历史核验事实 | CHK-AC14/23 |

**开发任务**：
1. 核查实际生效/草稿/历史定制包、职责注册、Schema与解析器版本，记录兼容差异；运行清单未取得前不能宣称默认Prompt已生效。
2. 落实受影响新输出的静态/解析兼容验证，保持受理快照及旧执行身份；仅扩展本期需要的检查，不顺带补齐完整旧静态检查需求。
3. 形成并实现按核实结果确定的兼容路径，实际产出可供16测试的候选整包及其对应代码/协议证据，保留定制内容并验证旧记录读取；迁移/切换/回退步骤可核查。不擅自决定全自动迁移或全部旧包拒绝，不激活运行包。

**不在本STEP范围内**：
- 不接入完整Generate槽位、不增全部旧静态验证、不部署/执行发布或回退；16测试、17门禁负责。

**测试与验收**：
| 场景 | 输入/前提 | 预期结果 | 负责验收 |
| --- | --- | --- | --- |
| 正常 | 定制旧包升级到新任务协议并候选回退 | 正文保留，Prompt/Schema/解析器及消费者配套 | CHK-AC14/23 |
| 异常 | 旧持久Prompt输出缺新必需项或不兼容组合 | 不能静默无依赖/标已生效，原因可核验 | CHK-AC14/23 |
| 边界 | 后来发布/刷新/旧记录/回退 | 旧执行身份不回填；刷新受理配置与原快照分开，权限/预算/保存边界保持 | CHK-AC14/23 |

**完成标志**：

- [ ] 本步负责的正常/异常/边界断言有实际验证证据，不以替身通过推定真实模型/页面通过。
- [ ] 新字段/契约/路径/符号按已核实项目约定定稿，更新来源状态；关键发现门和直接依赖已闭合。
- [ ] 未改变其他STEP/既有权限、生命周期、预算或排除项；实际变更对应的必要契约已同步。
- [ ] 在本文件§7回传进度、环境、证据、变更文件和未完成项；全部完成标志有证据才可DONE。

**完成回传**：

> 返回 `STEP-CHK-15`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。草稿拆解阶段这些动作均未执行。

<a id="step-chk-16"></a>
### [STEP-CHK-16] 接入隔离测试的实际流程与用量

**阶段状态**：`draft`；执行进度 `NOT_STARTED`。

**目标**：单职责/整链路隔离测试可持久查看受影响断言、实际步骤与实际/估算用量。

**来源映射**：

| 类型 | ID | 准确摘要/本步直接子句 | 来源 |
| --- | --- | --- | --- |
| 需求 | CHK-F09 | 测试域真实usage接入 | PRD；S01 §5.3/6.1 |
| 需求 | CHK-F10 | 测试流程查看 | PRD；S01 §5.3/6.1 |
| 需求 | RQ-08 | 实际量与估算分列，生产测试隔离 | PRD；S01 §5.3/6.1 |
| 验收 | CHK-AC24 | 单职责/整链路实际流程、用量、缺失、精确配置与材料 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC18 | 测试失败/取消/部分实际量保存 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC21 | 测试隔离与来源权限/生命周期 | PRD；S01 §8.2/8.5/8.6 |

**前置依赖**：

| STEP | 所需产物 | 验证方式 |
| --- | --- | --- |
| STEP-CHK-06 | 全部消费者一致使用的最终有效输入；用户原文单独保留作事实 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |
| STEP-CHK-08 | 每次真实尝试的供应商实际用量/模型事实和可判别缺失原因；内部观察接口按已核实约定确定 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |
| STEP-CHK-09 | 具备可靠关系、实际量与完整性的持久调用记录；字段/存储形态/迁移按已核实项目约定确定 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |
| STEP-CHK-15 | 受影响注册职责的成套兼容合同、旧包清单，以及可供16实际测试的候选整包/已实现兼容路径与证据；迁移/切换/回退策略按核实结果确定，候选不激活运行包 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |

依赖未满足时停止当前STEP；编号顺序不代替依赖。本步只实施已审查授权范围，不自动进入下一步或发布。

**参考路径与符号**：

| 路径/对象 | 状态 | 标签 | source_id / locator | 用途 |
| --- | --- | --- | --- | --- |
| [PRD-知识问答任务与依赖检查-v1.md](../PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../../contracts/kb-auth/contract.md) | existing | CONTRACT | S03 / §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| [INDEX.md](../../kb-admin-ui/INDEX.md) | existing | CONTRACT | S06 / §1～5 | 沿用工作区、可读详情、权限与失败展示 |
| [admin_test_runtime.py](../../../../kb-api/app/admin_test_runtime.py) | existing | REPO_BASELINE | S22 / BoundedModels:L28；TestLogs:L65；execute:L137；L233 | 隔离模型包装、整链路、目前本地估算用量 |
| [test_runs.py](../../../../kb-api/app/test_runs.py) | existing | REPO_BASELINE | S23 / TestBook:L30；L124/L147/L196/L242 | 持久测试、关键用例门禁和来源撤销 |
| [admin.js](../../../../kb-admin/admin.js) | existing | REPO_BASELINE | S25 / detailFromRow:L981；convVersionHtml:L1268；renderConvDetail:L1309；pageOverview:L388；bindStats:L566；showTestRun:L1919 | 现有执行/版本/会话/概览/测试入口 |
| [test_m8_rest.py](../../../../kb-api/tests/test_m8_rest.py) | existing | REPO_BASELINE | S32 / L231/L302/L398/L434 | 隔离、来源撤销、重启和精确修订门禁 |
| 本步新增协议/字段/材料承载（未指定名称） | planned | PLANNED | 不适用；定稿后记录实际来源 | 按已核实的项目约定确定 |

**输入**：
- 本期链路/请求采集/持久关系、15兼容候选包、现有TestBook与隔离执行器

**输出**：
- 隔离test_run的真实步骤/实际usage及断言持久结果和可读比较

**业务定义**：
| 名称 | 规则 | 来源 |
| --- | --- | --- |
| 隔离 | 复用生产链路但消息/Runtime/Memory在受控副本，测试用量不入常规概览/热度 | CHK-AC21/24 |
| 材料 | 合成/获权真实和simulate工具明确；精确修订/来源/时间基准可比较 | CHK-AC24、S03 §11.3 |

**开发任务**：
1. 将08采集接入BoundedModels/execute并关联test_run步骤；估算继续用于已有有限预算，实际量单列，embedding/rerank不冒充LLMtoken。
2. 处理超时/取消/断线后的已取得实际事实持久化、重开和来源撤销；沿现有异步受理/查询，不写生产存储或扩大Memory范围。
3. 扩展showTestRun和比较展示受影响断言/步骤/usage/未知、材料与精确配置差异；simulate_tool不能满足真实关键测试。

**不在本STEP范围内**：
- 不新增调试平台/生产恢复、不改现有预算数字，不把测试域当生产统计；17负责发布门禁。

**测试与验收**：
| 场景 | 输入/前提 | 预期结果 | 负责验收 |
| --- | --- | --- | --- |
| 正常 | 单职责/整链路实际模型返回usage并重开 | 结果/步骤持久，实际与估算、材料与精确配置明确 | CHK-AC24 |
| 异常 | 取消/超时前已取得usage、来源撤销 | 已知用量保留/覆盖可见，失效正文不继续展示 | CHK-AC18/21/24 |
| 边界 | 合成/真实跨用户获权材料、测试域统计 | 不冒用原用户/扩大Memory，不写生产/混统计，模拟不冒充真实 | CHK-AC21/24 |

**完成标志**：

- [ ] 本步负责的正常/异常/边界断言有实际验证证据，不以替身通过推定真实模型/页面通过。
- [ ] 新字段/契约/路径/符号按已核实项目约定定稿，更新来源状态；关键发现门和直接依赖已闭合。
- [ ] 未改变其他STEP/既有权限、生命周期、预算或排除项；实际变更对应的必要契约已同步。
- [ ] 在本文件§7回传进度、环境、证据、变更文件和未完成项；全部完成标志有证据才可DONE。

**完成回传**：

> 返回 `STEP-CHK-16`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。草稿拆解阶段这些动作均未执行。

<a id="step-chk-17"></a>
### [STEP-CHK-17] 落实受影响关键必测发布门禁

**阶段状态**：`draft`；执行进度 `NOT_STARTED`。

**目标**：仅精确候选修订的真实受影响关键测试达到预期，才具备发布/兼容回退资格。

**来源映射**：

| 类型 | ID | 准确摘要/本步直接子句 | 来源 |
| --- | --- | --- | --- |
| 需求 | RQ-04 | 成套生效与兼容回退原则 | PRD；S01 §5.3/6.1 |
| 需求 | CHK-F07 | 有效包与解析消费者一致 | PRD；S01 §5.3/6.1 |
| 验收 | CHK-AC23 | 精确修订必测/原子发布/回退门禁 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC14 | 回退不破坏权限/保存/预算 | PRD；S01 §8.2/8.5/8.6 |

**前置依赖**：

| STEP | 所需产物 | 验证方式 |
| --- | --- | --- |
| STEP-CHK-15 | 受影响注册职责的成套兼容合同、旧包清单，以及可供16实际测试的候选整包/已实现兼容路径与证据；迁移/切换/回退策略按核实结果确定，候选不激活运行包 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |
| STEP-CHK-16 | 隔离test_run的真实步骤/实际usage及断言持久结果和可读比较 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |

依赖未满足时停止当前STEP；编号顺序不代替依赖。本步只实施已审查授权范围，不自动进入下一步或发布。

**参考路径与符号**：

| 路径/对象 | 状态 | 标签 | source_id / locator | 用途 |
| --- | --- | --- | --- | --- |
| [PRD-知识问答任务与依赖检查-v1.md](../PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../../contracts/kb-auth/contract.md) | existing | CONTRACT | S03 / §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| [config_store.py](../../../../kb-api/app/config_store.py) | existing | REPO_BASELINE | S21 / ConfigStore:L218；L249/L395/L417/L466 | 包绑定、精确修订、发布与回退 |
| [test_runs.py](../../../../kb-api/app/test_runs.py) | existing | REPO_BASELINE | S23 / TestBook:L30；L124/L147/L196/L242 | 持久测试、关键用例门禁和来源撤销 |
| [test_m8_rest.py](../../../../kb-api/tests/test_m8_rest.py) | existing | REPO_BASELINE | S32 / L231/L302/L398/L434 | 隔离、来源撤销、重启和精确修订门禁 |
| [test_m8_config.py](../../../../kb-api/tests/test_m8_config.py) | existing | REPO_BASELINE | S33 / test_a08_t88_inflight_keeps_old_package:L67；test_a08_t89_incompatible_rollback_rejected:L80 | 受理快照和兼容门禁 |
| 本步新增协议/字段/材料承载（未指定名称） | planned | PLANNED | 不适用；定稿后记录实际来源 | 按已核实的项目约定确定 |

**输入**：
- 15兼容候选、16持久真实测试证据、现有gate/mark_stale和精确修订发布机制

**输出**：
- 本期受影响用例/职责覆盖接入既有gate及原子发布/回退合同

**业务定义**：
| 名称 | 规则 | 来源 |
| --- | --- | --- |
| 必测 | 同用例版本/精确配置修订/快照、来源有效、实际达到预期；无关键用例/模拟/预算未完成不能通过 | S03 §11.3、CHK-AC23 |
| 受理 | 新执行绑定受理时包，在途不混后来发布；回退同样过既有门禁 | S03 §11.1、CHK-AC14/23 |

**开发任务**：
1. 登记本期受影响关键用例与新协议职责覆盖，复用现有保守整修订失效；核验来源/断言/预算，不能只信客户端passed。
2. 验证兼容候选精确rev和原子保存/发布失败回退；修订冲突不得抓最新自动发布，旧执行/在途绑定不受覆盖。
3. 使用隔离环境核验回退仍成套且保留定制内容/权限/消息/预算；实际生产发布/切换须另有相应授权。

**不在本STEP范围内**：
- 本轮不发布/回滚运行配置，不改全部既有关键测试功能，不新自动回退/部署。

**测试与验收**：
| 场景 | 输入/前提 | 预期结果 | 负责验收 |
| --- | --- | --- | --- |
| 正常 | 精确候选修订真实必测达到预期 | 只有同版本/修订/快照合格证据可满足原门禁 | CHK-AC23 |
| 异常 | 模拟/来源失效/预算未完成/修订冲突/落盘失败 | 拒绝标为已生效/发布通过，不重做已完成写动作 | CHK-AC23 |
| 边界 | 受理后候选发布变化与兼容回退 | 在途/旧执行保持原绑定，回退保留既有边界 | CHK-AC14/23 |

**完成标志**：

- [ ] 本步负责的正常/异常/边界断言有实际验证证据，不以替身通过推定真实模型/页面通过。
- [ ] 新字段/契约/路径/符号按已核实项目约定定稿，更新来源状态；关键发现门和直接依赖已闭合。
- [ ] 未改变其他STEP/既有权限、生命周期、预算或排除项；实际变更对应的必要契约已同步。
- [ ] 在本文件§7回传进度、环境、证据、变更文件和未完成项；全部完成标志有证据才可DONE。

**完成回传**：

> 返回 `STEP-CHK-17`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。草稿拆解阶段这些动作均未执行。

<a id="step-chk-18"></a>
### [STEP-CHK-18] 取得本期联合验收证据

**阶段状态**：`provisional`；执行进度 `NOT_STARTED`。

**目标**：按冻结方法证明①修复与实际用量同批达到约定可观察验收，并分类记录剩余问题。

**来源映射**：

| 类型 | ID | 准确摘要/本步直接子句 | 来源 |
| --- | --- | --- | --- |
| 需求 | RQ-02 | 每类适用组合与H01～15 | PRD；S01 §5.3/6.1 |
| 需求 | RQ-03 | 三子项联合判定 | PRD；S01 §5.3/6.1 |
| 需求 | RQ-03.1 | 新退化修复；范围外既有问题核实后另记 | PRD；S01 §5.3/6.1 |
| 需求 | RQ-03.2 | 适用真实模型基线/修复各3次，每次恢复fixture | PRD；S01 §5.3/6.1 |
| 需求 | RQ-03.3 | 实际耗时/次数/token，无新增数值门槛 | PRD；S01 §5.3/6.1 |
| 需求 | RQ-05 | ②排除③复用 | PRD；S01 §5.3/6.1 |
| 需求 | RQ-09 | ①与实际用量同批交付 | PRD；S01 §5.3/6.1 |
| 验收约束 | CSTR-01 | 使用冻结标准、知识/历史fixture及完整业务答案规则联合取证，不以路由通过替代业务正确 | PRD；S01 §8.1/8.4 |
| 验收 | CHK-AC01 | 只承担本条最终流程/后台可观察结果的联合取证；直接实现由前述主责承担 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC02 | 只承担本条最终流程/后台可观察结果的联合取证；直接实现由前述主责承担 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC03 | 只承担本条最终流程/后台可观察结果的联合取证；直接实现由前述主责承担 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC04 | 只承担本条最终流程/后台可观察结果的联合取证；直接实现由前述主责承担 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC05 | 只承担本条最终流程/后台可观察结果的联合取证；直接实现由前述主责承担 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC06 | 只承担本条最终流程/后台可观察结果的联合取证；直接实现由前述主责承担 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC07 | 只承担本条最终流程/后台可观察结果的联合取证；直接实现由前述主责承担 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC08 | 只承担本条最终流程/后台可观察结果的联合取证；直接实现由前述主责承担 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC09 | 只承担本条最终流程/后台可观察结果的联合取证；直接实现由前述主责承担 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC10 | 只承担本条最终流程/后台可观察结果的联合取证；直接实现由前述主责承担 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC11 | 只承担本条最终流程/后台可观察结果的联合取证；直接实现由前述主责承担 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC12 | 只承担本条最终流程/后台可观察结果的联合取证；直接实现由前述主责承担 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC13 | 只承担本条最终流程/后台可观察结果的联合取证；直接实现由前述主责承担 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC14 | 只承担本条最终流程/后台可观察结果的联合取证；直接实现由前述主责承担 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC15 | 只承担本条最终流程/后台可观察结果的联合取证；直接实现由前述主责承担 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC16 | 只承担本条最终流程/后台可观察结果的联合取证；直接实现由前述主责承担 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC17 | 只承担本条最终流程/后台可观察结果的联合取证；直接实现由前述主责承担 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC18 | 只承担本条最终流程/后台可观察结果的联合取证；直接实现由前述主责承担 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC19 | 只承担本条最终流程/后台可观察结果的联合取证；直接实现由前述主责承担 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC20 | 只承担本条最终流程/后台可观察结果的联合取证；直接实现由前述主责承担 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC21 | 只承担本条最终流程/后台可观察结果的联合取证；直接实现由前述主责承担 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC22 | 只承担本条最终流程/后台可观察结果的联合取证；直接实现由前述主责承担 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC23 | 只承担本条最终流程/后台可观察结果的联合取证；直接实现由前述主责承担 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC24 | 只承担本条最终流程/后台可观察结果的联合取证；直接实现由前述主责承担 | PRD；S01 §8.2/8.5/8.6 |
| 验收 | CHK-AC25 | 只承担本条最终流程/后台可观察结果的联合取证；直接实现由前述主责承担 | PRD；S01 §8.2/8.5/8.6 |

**前置依赖**：

| STEP | 所需产物 | 验证方式 |
| --- | --- | --- |
| STEP-CHK-01 | 可审阅的样本矩阵、标准必答/禁止推断点、知识与历史消息/版本快照和恢复方法；保存位置按已核实项目约定确定 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |
| STEP-CHK-06 | 全部消费者一致使用的最终有效输入；用户原文单独保留作事实 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |
| STEP-CHK-11 | 现有执行详情的可读任务核验展示 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |
| STEP-CHK-12 | 现有详情内子问题→步骤→实际请求的可读展开及用量完整性 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |
| STEP-CHK-13 | 原始问句及选定版本到真实执行/用量的获权查看流程 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |
| STEP-CHK-14 | 会话与运行概览实际input/output/total、已知小计/覆盖/截止及一致下钻 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |
| STEP-CHK-17 | 本期受影响用例/职责覆盖接入既有gate及原子发布/回退合同 | 核对该步验收证据、产物/契约身份、进度；不足则停止本步 |

依赖未满足时停止当前STEP；编号顺序不代替依赖。本步只实施已审查授权范围，不自动进入下一步或发布。

**参考路径与符号**：

| 路径/对象 | 状态 | 标签 | source_id / locator | 用途 |
| --- | --- | --- | --- | --- |
| [PRD-知识问答任务与依赖检查-v1.md](../PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../../contracts/kb-qa/contract.md) | existing | CONTRACT | S02 / §9～12 | 消息、预算、Memory、编排与现有实现限制 |
| [contract.md](../../../contracts/kb-auth/contract.md) | existing | CONTRACT | S03 / §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| [steps-verified.md](../../kb-qa-multdesign/steps-verified.md) | existing | REPO_BASELINE | S05 / L24～26、L79～87、L302～414、L3042～3046、L3128～3132、L3333～3337 | 旧责任矩阵与历史验证边界；不继承本期完成状态 |
| [INDEX.md](../../kb-admin-ui/INDEX.md) | existing | CONTRACT | S06 / §1～5 | 沿用工作区、可读详情、权限与失败展示 |
| [test_m5_orchestration.py](../../../../kb-api/tests/test_m5_orchestration.py) | existing | REPO_BASELINE | S30 / L652/L701/L748/L837/L1063/L1141/L1161/L1184 | 结构、局部任务、C02/C10/C34；测试预期须依据需求 |
| [test_m6_memory.py](../../../../kb-api/tests/test_m6_memory.py) | existing | REPO_BASELINE | S31 / L893/L931/L958/L1105/L1271 | 缺口依赖、对象变更、共享预算和旧版本回看 |
| [test_m8_rest.py](../../../../kb-api/tests/test_m8_rest.py) | existing | REPO_BASELINE | S32 / L231/L302/L398/L434 | 隔离、来源撤销、重启和精确修订门禁 |
| [test_m8_config.py](../../../../kb-api/tests/test_m8_config.py) | existing | REPO_BASELINE | S33 / test_a08_t88_inflight_keeps_old_package:L67；test_a08_t89_incompatible_rollback_rejected:L80 | 受理快照和兼容门禁 |
| [test_m7_purge.py](../../../../kb-api/tests/test_m7_purge.py) | existing | REPO_BASELINE | S34 / test_a06_t09_late_write_does_not_restore:L129；删除测试定义 | 实际删除与派生数据失效 |
| [test_admin_review_regressions.py](../../../../kb-api/tests/test_admin_review_regressions.py) | existing | REPO_BASELINE | S35 / test_config_conflict_does_not_reveal_prompt:L98；test_purge_removes_sensitive_issue_copies:L133 | 配置/权限和受管副本回归 |
| [admin-contract.test.cjs](../../../../kb-admin/tests/admin-contract.test.cjs) | existing | REPO_BASELINE | S36 / L1；node:test 与受控 DOM/网络 handler | 前端自动化定义；不等于真实浏览器验证 |
| [pytest.ini](../../../../kb-api/pytest.ini) | existing | REPO_BASELINE | S37 / L1～3；pythonpath/testpaths | 后端测试配置 |
| [python](../../../../kb-api/.venv/bin/python) | existing | REPO_BASELINE | S38 / 可执行文件存在；命令来源 S05:L87/L3333 | 仅核实入口存在；未运行 |
| 本步新增协议/字段/材料承载（未指定名称） | planned | PLANNED | 不适用；定稿后记录实际来源 | 按已核实的项目约定确定 |
| 本步关键未核实工程前提 | unverified | UNVERIFIED | 见本步发现门 | 不得视为已有/可执行事实 |

**关键发现门**：G04：本期真实模型/页面/数据库环境和有效运行包尚未核查（UNVERIFIED），历史Docker不可连接只作历史说明。本STEP provisional；先确认约定环境，不能宣称已可执行或已通过。


**输入**：
- 01冻结材料与恢复方法、全部直接责任STEP验证产物、可用本地运行环境及实际配置/模型身份

**输出**：
- 可逐用例/执行/步骤追溯的本期验收报告，分别列本次结果/复用历史证据/未验证/剩余问题

**业务定义**：
| 名称 | 规则 | 来源 |
| --- | --- | --- |
| 重复 | 适用真实模型用例基线与修复各3次；对应Prompt/包分别冻结，其他条件相同，波动仅针对追加 | RQ-03.2 |
| 判定 | 前置误拦截与完整业务答案分开；系统异常不能算完整问答成功 | §8.4 |
| 边界 | 本期引入退化修复；未明问题先核实，确认范围外的既有问题另记，不自动扩修 | RQ-03.1 |

**开发任务**：
1. 先确认运行源码/镜像、有效包/Prompt/Schema、实际模型/网关、知识/历史fixture及工具版本；使用现有隔离配置，不在无授权生产环境测试。
2. 运行与变更影响相符的后端/前端确定性验证，覆盖生产SQL持久化路径及真实HTTP/SSE用量响应；历史替身通过数不算本次结果。
3. 适用冻结真实模型用例分别恢复fixture并在基线/修复各跑3次，记录阶段/有效目标/实际耗时/请求/token及缺失；流程通过与业务标准分别判。
4. 在约定本地环境逐入口验证任务详情、子问题/调用、问句/版本/无保存exec、会话/概览及隔离调试，检查重开/权限/同域下钻；记录实际用户可见结果。
5. 对失败先定性是否本次引入、范围内或已证范围外；回到直接责任STEP修复新增退化，不降低有效断言。同步实际变更所需契约和进度，未部署/未验证部分明示。

**不在本STEP范围内**：
- 不执行H16/②/新Router或保真控制，不用新百分比/成本/延迟门槛；不借验收补全部旧后台缺口，不发布生产。

**测试与验收**：
| 场景 | 输入/前提 | 预期结果 | 负责验收 |
| --- | --- | --- | --- |
| 正常 | 六类适用覆盖+H01～15及普通/流式/共享usage | 逐例证据对应AC01～25，流程/答案/后台分别判定，基线/修复各3次可追溯 | CHK-AC01～25；CSTR-01 |
| 异常 | 模型/Memory异常、取消/失败/保存缺失/新退化 | 异常正确收口且usage/覆盖不伪造；新增退化修复，未知问题先核实 | CHK-AC06/12/13/18/19/25 |
| 边界 | 清空/删除/权限变化、旧包回退、测试/生产域/无保存版本 | 原边界保持，联合入口结果与真实调用同口径，范围外既有问题另记 | CHK-AC14/20～25 |

**新增用量链的联合取证**（CHK-AC17/20/21/25及受影响ADM-T91）：

- 对10/14的同一冻结fixture/输入快照，在相同授权范围、数据域、时间、筛选和截止下保存预期/实际执行与真实请求稳定ID集合、必要多重集及逐项归属/actual usage/已知缺失状态、小计；无稳定ID时保留相关可见字段元组多重集。直接验证共享重复引用只聚合一次、真实重发分别保留，成功/失败/取消/无保存答案版本执行不漏计。加入“数量和token总量相同但请求身份被替换”的反例，必须被身份断言拒绝；不能只引用合计数或截图相等。
- 在约定浏览器环境逐一走13/14新增入口，记录用户选择、加载、同口径只读请求、服务结果、分别提示和返回；分别设置读取失败、目标无权/删除、无数据、旧关联不可靠、部分覆盖，核对失败不当空及加载不提前结束。
- 返回后逐项核对原数据域、时间、筛选、游标/窗口及目标问句或选定版本；再次读取仍只读、原口径、重新鉴权，不换相似对象，不发额外LLM请求或业务重放，也不新增自动重试/业务恢复。受控DOM/服务端通过只证明对应断言，不替代真实浏览器取证；不扩修全部旧ADM-T91。

**完成标志**：

- [ ] 本步负责的正常/异常/边界断言有实际验证证据，不以替身通过推定真实模型/页面通过。
- [ ] 新字段/契约/路径/符号按已核实项目约定定稿，更新来源状态；关键发现门和直接依赖已闭合。
- [ ] 未改变其他STEP/既有权限、生命周期、预算或排除项；实际变更对应的必要契约已同步。
- [ ] 在本文件§7回传进度、环境、证据、变更文件和未完成项；全部完成标志有证据才可DONE。

**完成回传**：

> 返回 `STEP-CHK-18`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。草稿拆解阶段这些动作均未执行。

## 7. 本期STEP进度

> 路径：进度保留在当前候选 `steps-candidate-r1.md`；签发验证版时由验证版承接，不把原稿或候选作为并行进度源。
> PRD来源：S01统一稿；STEP来源：本文件；当前交接状态：`STEP_REVIEW_READY`，完整复审结论见step-audit。

| 完成数 | 总数 | 当前状态 |
| --- | --- | --- |
| 0 | 18 | NOT_STARTED |

| STEP | 功能 | 需求ID | 验收ID | 直接前置 | 状态 | 证据 |
| --- | --- | --- | --- | --- | --- | --- |
| STEP-CHK-01 | 制作冻结验收材料 | RQ-02、RQ-03.2 | CSTR-01 | 无 | NOT_STARTED | —（本轮仅修复文档） |
| STEP-CHK-02 | 形成忠实的任务准备协议 | CHK-F01、CHK-F02、CHK-F03、CHK-F08、RQ-01 | CHK-AC01、CHK-AC02、CHK-AC03、CHK-AC07、CHK-AC12 | 无 | NOT_STARTED | —（本轮仅修复文档） |
| STEP-CHK-03 | 复核任务缺口与依赖就绪 | CHK-F04、CHK-F06、CHK-F08、RQ-06 | CHK-AC09、CHK-AC10、CHK-AC11、CHK-AC12 | STEP-CHK-02 | NOT_STARTED | —（本轮仅修复文档） |
| STEP-CHK-04 | 绑定真实历史消息与版本 | CHK-F03、CHK-F05、RQ-06 | CHK-AC04、CHK-AC05、CHK-AC06、CHK-AC07、CHK-AC08、CHK-AC13、CHK-AC15 | STEP-CHK-02,STEP-CHK-03 | NOT_STARTED | —（本轮仅修复文档） |
| STEP-CHK-05 | 处理改写阶段局部缺口 | CHK-F06、CHK-F07、CHK-F08 | CHK-AC10、CHK-AC11、CHK-AC13 | STEP-CHK-03,STEP-CHK-04 | NOT_STARTED | —（本轮仅修复文档） |
| STEP-CHK-06 | 统一最终有效输入 | CHK-F07、CHK-F02、CHK-F03 | CHK-AC01、CHK-AC02、CHK-AC04、CHK-AC07、CHK-AC10、CHK-AC11、CHK-AC15 | STEP-CHK-02,STEP-CHK-04,STEP-CHK-05 | NOT_STARTED | —（本轮仅修复文档） |
| STEP-CHK-07 | 保存任务核验的最小执行事实 | CHK-F01、CHK-F04、CHK-F07、CSTR-03 | CHK-AC22、CHK-AC14 | STEP-CHK-06 | NOT_STARTED | —（本轮仅修复文档） |
| STEP-CHK-08 | 采集每次真实请求的 usage | CHK-F09、RQ-08 | CHK-AC16、CHK-AC18、CHK-AC19 | 无 | NOT_STARTED | —（本轮仅修复文档） |
| STEP-CHK-09 | 持久化调用及其真实归属 | CHK-F09、RQ-08、RQ-08.1、RQ-04 | CHK-AC16、CHK-AC17、CHK-AC18、CHK-AC19、CHK-AC21、CHK-AC23 | STEP-CHK-07,STEP-CHK-08 | NOT_STARTED | —（本轮仅修复文档） |
| STEP-CHK-10 | 提供授权用量查询与去重汇总 | CHK-F09、CHK-F10、RQ-08 | CHK-AC17、CHK-AC18、CHK-AC20、CHK-AC21、CHK-AC25 | STEP-CHK-09 | NOT_STARTED | —（本轮仅修复文档） |
| STEP-CHK-11 | 展示可读的任务核验结果 | CHK-F01、CHK-F04、CHK-F07、CSTR-03 | CHK-AC22 | STEP-CHK-07 | NOT_STARTED | —（本轮仅修复文档） |
| STEP-CHK-12 | 展示子问题步骤与真实调用用量 | CHK-F10、RQ-08、RQ-08.1 | CHK-AC16、CHK-AC17、CHK-AC18、CHK-AC19、CHK-AC21、CHK-AC23 | STEP-CHK-09,STEP-CHK-10 | NOT_STARTED | —（本轮仅修复文档） |
| STEP-CHK-13 | 补齐问句与回答版本的执行入口 | CHK-F10、RQ-08 | CHK-AC16、CHK-AC21、CHK-AC25 | STEP-CHK-10,STEP-CHK-12 | NOT_STARTED | —（本轮仅修复文档） |
| STEP-CHK-14 | 展示会话与概览的实际用量汇总 | CHK-F10、RQ-08 | CHK-AC20、CHK-AC21、CHK-AC25 | STEP-CHK-10,STEP-CHK-13 | NOT_STARTED | —（本轮仅修复文档） |
| STEP-CHK-15 | 保证 Prompt 与解析器成套兼容 | RQ-04、CHK-F07、CHK-F08 | CHK-AC14、CHK-AC23 | STEP-CHK-02,STEP-CHK-06,STEP-CHK-09 | NOT_STARTED | —（本轮仅修复文档） |
| STEP-CHK-16 | 接入隔离测试的实际流程与用量 | CHK-F09、CHK-F10、RQ-08 | CHK-AC24、CHK-AC18、CHK-AC21 | STEP-CHK-06,STEP-CHK-08,STEP-CHK-09,STEP-CHK-15 | NOT_STARTED | —（本轮仅修复文档） |
| STEP-CHK-17 | 落实受影响关键必测发布门禁 | RQ-04、CHK-F07 | CHK-AC23、CHK-AC14 | STEP-CHK-15,STEP-CHK-16 | NOT_STARTED | —（本轮仅修复文档） |
| STEP-CHK-18 | 取得本期联合验收证据 | RQ-02、RQ-03、RQ-03.1、RQ-03.2、RQ-03.3、RQ-05、RQ-09 | CSTR-01、CHK-AC01、CHK-AC02、CHK-AC03、CHK-AC04、CHK-AC05、CHK-AC06、CHK-AC07、CHK-AC08、CHK-AC09、CHK-AC10、CHK-AC11、CHK-AC12、CHK-AC13、CHK-AC14、CHK-AC15、CHK-AC16、CHK-AC17、CHK-AC18、CHK-AC19、CHK-AC20、CHK-AC21、CHK-AC22、CHK-AC23、CHK-AC24、CHK-AC25 | STEP-CHK-01,STEP-CHK-06,STEP-CHK-11,STEP-CHK-12,STEP-CHK-13,STEP-CHK-14,STEP-CHK-17 | NOT_STARTED | —（本轮仅修复文档） |

### 阻断与来源变化

| 日期 | STEP | 类型 | 证据/变化 | 处理 |
| --- | --- | --- | --- | --- |
| 2026-10-09 | 01/08/15/18 | 待工程发现 | G01～G04尚无必要运行/材料证据 | provisional；没有新的产品确认题 |
| 2026-10-09 | 全部 | 来源快照 | S01 SHA及本轮HEAD见§1；代码/模型/页面未运行 | NOT_STARTED；不得复制历史DONE |

状态只使用 `NOT_STARTED / IN_PROGRESS / DONE / BLOCKED`；draft/provisional是文档阶段，不是执行状态。仅在正式复审形成steps-verified后，另按执行授权进入计划。

## 8. 验证依据、历史自检与当前交接状态

### 8.1 后续验证入口（本轮未执行）

- 后端已核实入口：工作目录 `site/kb-api`，`.venv/bin/python -m pytest`；依据S05 L87/L3333、S37、S38。各步按变更影响选择上列已存在测试文件/目标，命令的具体选择为PLANNED，不预跑整库。
- 前端已有命令：仓库根运行 `node --test site/feature-interaction/tests/*.test.cjs site/login/tests/*.test.cjs site/kb-admin/tests/*.test.cjs`；依据S05 L3334。可按本期影响选择 `site/kb-admin/tests/admin-contract.test.cjs`；只核实测试定义，未运行，不编造npm脚本。
- 真实模型、HTTP/SSE、SQL新旧库、浏览器入口验收须记录实际环境/版本/条件。受控响应验证采集逻辑，真实网关证明本环境usage；Node受控DOM不能证明真实页面布局。
- 旧432 pytest/28 Node等是历史特定条件结果；旧模拟/小冒烟也不满足本期各3次和实际usage验收。只有前提仍成立且覆盖未受影响条款时才可明确复用历史证据，不能重标本次通过。

### 8.2 原草稿自检历史（不代替本轮复审）

以下保留原草稿自检记录。其当时的“均通过”结论随后被step-doc-review发现的三项文档问题修正，不能作为当前通过证据；候选已按SDR-20261009-01～03补齐映射与直接验收，是否解决以step-audit的完整复审为准。历史拆解过程中的改写回流、整体后回答约束、候选包交接与来源分类记录也不代表功能验收。

- [x] 本期12项已确认RQ及10功能/6目标/7决定均有直接责任；RQ-07延期保留，不实施。
- [x] CHK-AC01～25各有直接完整条款或可独立子句责任，18只负责最终取证；ADM-T102～111只为别名。
- [x] 全量ADM-R01～15与ADM-T01～101保留原责任；ADM-R16由本批增量承接；D/C/E及Phase1命名空间完整保留，C01～03不补造内容。
- [x] 18步目标、输入/输出、依赖、排除项、来源/业务定义与正常/异常/边界验收齐备；依赖无环。
- [x] existing路径及符号绑定source_id/locator；新协议/存储/接口标planned；关键未核实前提保留provisional。
- [x] 未新增业务字段/状态/错误码/权限/预算值、纠偏或范围；未把源码静态读取/历史通过当作本期运行结果。
- [x] 原草稿当时进度0/18 NOT_STARTED，未调用step-doc-review/里程碑/执行技能；当前已获三项文档修复授权并调用step-doc-review，执行进度仍0/18。

### 8.3 当前交接状态

**`STEP_REVIEW_READY`**。修复轮r1只有step-doc-review主审写入，授权范围为SDR-20261009-01～03；原稿、PRD与业务源码保持只读。候选须从原始PRD及相同来源完整复审九维，结果与修复证据集中在[step-audit.md](step-audit.md)。原草稿阶段结果仅为历史，不代替当前完整复审。

G01～G06尚未闭合，相关步骤仍须先完成对应工程核查再实施后续动作；本轮没有模型/SQL/浏览器等业务验收。只有完整复审通过并签发steps-verified后，才可按另行执行授权进入计划。本次不自动进入下一阶段。
