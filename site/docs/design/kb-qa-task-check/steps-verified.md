---
title: "steps-verified"
status: "STEPS_VERIFIED"
mode: "standalone"
updated: "2026-10-09"
stage_result: "PASS_WITH_RISKS"
repair_round: 1
source_step: "history/steps-draft.md"
reviewed_candidate: "history/steps-candidate-r1.md"
candidate_sha256: "b38c35db8001c57e61499477ecaefed6692b104189f7865b281c3e123e4ec785"
source_digest: "a8467fc58f0de102a367d7d9354ff5003b65f884ffe75eb93554741329fe345f"
audit: "history/step-audit.md"
source_prd: "PRD-知识问答任务与依赖检查-v1.md"
---

# steps-verified

> 本文件由 `step-doc-review` 根据用户“确定修复”的授权，修复只读原稿 [steps-draft.md](history/steps-draft.md) 的SDR-20261009-01～03，并对 [steps-candidate-r1.md](history/steps-candidate-r1.md) 从原始PRD及当前来源完整复审九维。阶段结果 `PASS_WITH_RISKS`，STEP文档权威状态 `STEPS_VERIFIED`；证据与限制见 [step-audit.md](history/step-audit.md)。这只验证STEP定义与责任/验收安排，不代表工程门已关闭或业务功能完成。全部执行进度仍为 `NOT_STARTED`；本轮没有代码修改、模型/系统测试、发布或部署。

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
| S01 | [PRD-知识问答任务与依赖检查-v1.md](PRD-知识问答任务与依赖检查-v1.md) `existing` | PRD | §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| S02 | [contract.md](../../contracts/kb-qa/contract.md) `existing` | CONTRACT | §9～12 | 消息、预算、Memory、编排与现有实现限制 |
| S03 | [contract.md](../../contracts/kb-auth/contract.md) `existing` | CONTRACT | §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| S04 | [PRD-知识问答多轮对话编排-Phase1-v1.10.md](../kb-qa-multdesign/PRD-知识问答多轮对话编排-Phase1-v1.10.md) `existing` | PRD | §20.1～20.6、§21.2～21.3 | 异常、最小事实、共享预算和成套兼容原则 |
| S05 | [steps-verified.md](../kb-qa-multdesign/steps-verified.md) `existing` | REPO_BASELINE | L24～26、L79～87、L302～414、L3042～3046、L3128～3132、L3333～3337 | 旧责任矩阵与历史验证边界；不继承本期完成状态 |
| S06 | [INDEX.md](../kb-admin-ui/INDEX.md) `existing` | CONTRACT | §1～5 | 沿用工作区、可读详情、权限与失败展示 |
| S10 | [tasks.py](../../../kb-api/app/tasks.py) `existing` | REPO_BASELINE | parse_task_prep:L88；settle:L232；find_carry:L349 | 结构、状态和任务承接 |
| S11 | [recall.py](../../../kb-api/app/recall.py) `existing` | REPO_BASELINE | parse_action:L122；recall_gaps:L409；apply_recall:L437 | 受控历史恢复、已读来源与对象变化 |
| S12 | [pipeline.py](../../../kb-api/app/pipeline.py) `existing` | REPO_BASELINE | parse_rewrite_v3:L56；检索/生成消费者:L225/L262/L347 | 改写协议及实际知识/生成输入 |
| S13 | [main.py](../../../kb-api/app/main.py) `existing` | REPO_BASELINE | _generate_handoff:L2989；_ask_flow:L3169；L3625～4235 | 受理、配置、编排、终态和有效范围消费 |
| S14 | [prompts.py](../../../kb-api/app/prompts.py) `existing` | REPO_BASELINE | check_prompts:L54；slot_text:L81 | 持久化 Prompt 优先与现有有限静态校验 |
| S15 | [settings.py](../../../kb-api/app/settings.py) `existing` | REPO_BASELINE | REWRITE_V3_PROMPT:L132；TASK_PREP_PROMPT:L189 | 源码默认正文与协议适配 |
| S16 | [models_ext.py](../../../kb-api/app/models_ext.py) `existing` | REPO_BASELINE | ModelClients._chat:L130；_stream:L164；_iter_sse:L205 | 普通/流式 HTTP 尝试及目前未采集 usage 的事实 |
| S17 | [logs.py](../../../kb-api/app/logs.py) `existing` | REPO_BASELINE | sanitize_runtime_fields:L81；LogStore:L113；overview_counts:L489；L35～74/L194/L270/L616 | 字段白名单、JSON 读写、旧库补列、查询与 SQL 汇总 |
| S18 | [init.sql](../../../kb-api/sql/init.sql) `existing` | REPO_BASELINE | qa_rounds:L7～49 | 新库 Runtime DDL；目前没有实际 token/配置身份载体 |
| S19 | [exec_view.py](../../../kb-api/app/exec_view.py) `existing` | REPO_BASELINE | _route_group:L88；_budget_group:L155；build:L182 | 七组执行详情的可读组织 |
| S20 | [overview.py](../../../kb-api/app/overview.py) `existing` | REPO_BASELINE | compose:L42；model_usage:L93 | 现有次数/分母/覆盖展示，不是供应商 token |
| S21 | [config_store.py](../../../kb-api/app/config_store.py) `existing` | REPO_BASELINE | ConfigStore:L218；L249/L395/L417/L466 | 包绑定、精确修订、发布与回退 |
| S22 | [admin_test_runtime.py](../../../kb-api/app/admin_test_runtime.py) `existing` | REPO_BASELINE | BoundedModels:L28；TestLogs:L65；execute:L137；L233 | 隔离模型包装、整链路、目前本地估算用量 |
| S23 | [test_runs.py](../../../kb-api/app/test_runs.py) `existing` | REPO_BASELINE | TestBook:L30；L124/L147/L196/L242 | 持久测试、关键用例门禁和来源撤销 |
| S24 | [purge.py](../../../kb-api/app/purge.py) `existing` | REPO_BASELINE | L132；实际删除屏障与关联清理 | 新载体须继承实际删除与晚到写入约束 |
| S25 | [admin.js](../../../kb-admin/admin.js) `existing` | REPO_BASELINE | detailFromRow:L981；convVersionHtml:L1268；renderConvDetail:L1309；pageOverview:L388；bindStats:L566；showTestRun:L1919 | 现有执行/版本/会话/概览/测试入口 |
| S30 | [test_m5_orchestration.py](../../../kb-api/tests/test_m5_orchestration.py) `existing` | REPO_BASELINE | L652/L701/L748/L837/L1063/L1141/L1161/L1184 | 结构、局部任务、C02/C10/C34；测试预期须依据需求 |
| S31 | [test_m6_memory.py](../../../kb-api/tests/test_m6_memory.py) `existing` | REPO_BASELINE | L893/L931/L958/L1105/L1271 | 缺口依赖、对象变更、共享预算和旧版本回看 |
| S32 | [test_m8_rest.py](../../../kb-api/tests/test_m8_rest.py) `existing` | REPO_BASELINE | L231/L302/L398/L434 | 隔离、来源撤销、重启和精确修订门禁 |
| S33 | [test_m8_config.py](../../../kb-api/tests/test_m8_config.py) `existing` | REPO_BASELINE | test_a08_t88_inflight_keeps_old_package:L67；test_a08_t89_incompatible_rollback_rejected:L80 | 受理快照和兼容门禁 |
| S34 | [test_m7_purge.py](../../../kb-api/tests/test_m7_purge.py) `existing` | REPO_BASELINE | test_a06_t09_late_write_does_not_restore:L129；删除测试定义 | 实际删除与派生数据失效 |
| S35 | [test_admin_review_regressions.py](../../../kb-api/tests/test_admin_review_regressions.py) `existing` | REPO_BASELINE | test_config_conflict_does_not_reveal_prompt:L98；test_purge_removes_sensitive_issue_copies:L133 | 配置/权限和受管副本回归 |
| S36 | [admin-contract.test.cjs](../../../kb-admin/tests/admin-contract.test.cjs) `existing` | REPO_BASELINE | L1；node:test 与受控 DOM/网络 handler | 前端自动化定义；不等于真实浏览器验证 |
| S37 | [pytest.ini](../../../kb-api/pytest.ini) `existing` | REPO_BASELINE | L1～3；pythonpath/testpaths | 后端测试配置 |
| S38 | [python](../../../kb-api/.venv/bin/python) `existing` | REPO_BASELINE | 可执行文件存在；命令来源 S05:L87/L3333 | 仅核实入口存在；未运行 |
| S40 | [2026-10-08-任务与依赖语义纠偏.md](../../backlog/条目/2026-10-08-任务与依赖语义纠偏.md) `existing` | PRD | 后续范围记录 | 延期候选，次数与预算未批准 |
| S41 | [2026-10-08-问答实际用量与流程追踪.md](../../backlog/条目/2026-10-08-问答实际用量与流程追踪.md) `existing` | PRD | 已确认需求记录 | 已升格本期，不作为另一个交付批次 |

所有新字段、内部接口、Schema版本/标识、迁移脚本及新增验收材料的位置均为 `planned / PLANNED`，**按已核实的项目约定确定**；本文件不填未经来源冻结的具体名字、值、错误码、权限或预算数字。后文“新查询/新关系/新载体”不是既存API声明。

### 1.2 关键工程发现门与非阻断风险

| 门 | 当前证据/未知 | 责任 | 处理 |
| --- | --- | --- | --- |
| G01 | 具体权威业务资料、fixture和标准标注未逐题核定；PRD §8.1/8.4已确定方法 | [STEP-CHK-01](#step-chk-01) | UNVERIFIED；先核定材料，01 provisional |
| G02 | 实际网关普通/流式usage、终帧/模型身份未实测；S16源码只证现有消费缺口 | [STEP-CHK-08](#step-chk-08) | UNVERIFIED；协议/受控响应/实际网关核查，08 provisional |
| G03 | 运行生效/定制/历史Prompt包清单和具体迁移路径未核实 | [STEP-CHK-15](#step-chk-15) | UNVERIFIED；先盘点/兼容方案，15 provisional |
| G04 | 本期模型、SQL、页面环境及生效镜像/配置未验证 | [STEP-CHK-18](#step-chk-18) | UNVERIFIED；联合取证前核查，18 provisional |
| G05 | 新任务/目标/gap/调用/config身份载体未冻结；现有原则与生产读写路径已核实 | [STEP-CHK-02](#step-chk-02)、[STEP-CHK-04](#step-chk-04)、[STEP-CHK-07](#step-chk-07)、[STEP-CHK-09](#step-chk-09)、[STEP-CHK-10](#step-chk-10) | PLANNED；各步开工先形成对应增量协议及新旧库一致设计 |
| G06 | 新usage同域查询/下钻尚不存在；已有详情/会话/概览入口已核实 | [STEP-CHK-10](#step-chk-10)、[STEP-CHK-13](#step-chk-13)、[STEP-CHK-14](#step-chk-14) | PLANNED；沿已核实接口增量定稿，不编造既存路由 |

以上属于实施前工程核查，不是重复产品确认题。已确认12项、延期1项、待产品决定0项。G01～G06仍为UNVERIFIED/PLANNED，关键门未闭合的STEP保持 `provisional`。文档复审不表示这些工程前提已满足：相关步骤只能先开展门核查；不能满足关键采集、兼容或验收前提时停止受影响步骤，门闭合前不得实施其后续动作或宣称完成。其余 `reviewed` 仅表示STEP文档已复审，执行进度均为 `NOT_STARTED`。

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

| 本期STEP | 单一目标 | 直接前置 | 文档状态 |
| --- | --- | --- | --- |
| [STEP-CHK-01](#step-chk-01) 制作冻结验收材料 | 形成逐类可追溯、可恢复的业务/历史 fixture 与标准证据清单。 | 无 | provisional |
| [STEP-CHK-02](#step-chk-02) 形成忠实的任务准备协议 | 任务准备能区分本轮表达与真实历史用途，非法输出不被解释为无依赖。 | 无 | reviewed |
| [STEP-CHK-03](#step-chk-03) 复核任务缺口与依赖就绪 | 每次对象/缺口变化后，任务就绪与必要依赖一致，独立项可继续。 | [STEP-CHK-02](#step-chk-02) | reviewed |
| [STEP-CHK-04](#step-chk-04) 绑定真实历史消息与版本 | 历史要求只使用正确且当前可读的消息/版本，未知目标不猜最近回答。 | [STEP-CHK-02](#step-chk-02)、[STEP-CHK-03](#step-chk-03) | reviewed |
| [STEP-CHK-05](#step-chk-05) 处理改写阶段局部缺口 | Rewriter 暴露缺口后只暂缓相关项，按原预算最多再次改写一次。 | [STEP-CHK-03](#step-chk-03)、[STEP-CHK-04](#step-chk-04) | reviewed |
| [STEP-CHK-06](#step-chk-06) 统一最终有效输入 | 检索、生成、证据检查与修正均使用同一有效任务/对象/约束范围。 | [STEP-CHK-02](#step-chk-02)、[STEP-CHK-04](#step-chk-04)、[STEP-CHK-05](#step-chk-05) | reviewed |
| [STEP-CHK-07](#step-chk-07) 保存任务核验的最小执行事实 | 重新读取执行时可区分原始初判、最终范围及各项真实未完成原因。 | [STEP-CHK-06](#step-chk-06) | reviewed |
| [STEP-CHK-08](#step-chk-08) 采集每次真实请求的 usage | 普通、流式及兼容回退中的每次真实 LLM HTTP 尝试产生可核验的实际用量事实。 | 无 | provisional |
| [STEP-CHK-09](#step-chk-09) 持久化调用及其真实归属 | 每次实际请求与任务/步骤/执行/配置身份成套保存，重开仍读同一事实。 | [STEP-CHK-07](#step-chk-07)、[STEP-CHK-08](#step-chk-08) | reviewed |
| [STEP-CHK-10](#step-chk-10) 提供授权用量查询与去重汇总 | 逐调用和执行/问句/会话汇总使用同一数据域/过滤条件，未知覆盖可核验。 | [STEP-CHK-09](#step-chk-09) | reviewed |
| [STEP-CHK-11](#step-chk-11) 展示可读的任务核验结果 | 后台执行详情可读地区分初判、最终任务/依赖/目标与各项完成原因。 | [STEP-CHK-07](#step-chk-07) | reviewed |
| [STEP-CHK-12](#step-chk-12) 展示子问题步骤与真实调用用量 | 执行详情可按子问题展开步骤/请求，实际整次共享量及缺失清楚可见。 | [STEP-CHK-09](#step-chk-09)、[STEP-CHK-10](#step-chk-10) | reviewed |
| [STEP-CHK-13](#step-chk-13) 补齐问句与回答版本的执行入口 | 从原始问句或选定回答版本可查看真实执行，包括没有保存答案的尝试。 | [STEP-CHK-10](#step-chk-10)、[STEP-CHK-12](#step-chk-12) | reviewed |
| [STEP-CHK-14](#step-chk-14) 展示会话与概览的实际用量汇总 | 既有会话/概览显示可靠实际用量，按同域同条件下钻到真实执行。 | [STEP-CHK-10](#step-chk-10)、[STEP-CHK-13](#step-chk-13) | reviewed |
| [STEP-CHK-15](#step-chk-15) 保证 Prompt 与解析器成套兼容 | 受影响职责的新协议、定制包和旧记录具备可核查的兼容升级/回退方案。 | [STEP-CHK-02](#step-chk-02)、[STEP-CHK-06](#step-chk-06)、[STEP-CHK-09](#step-chk-09) | provisional |
| [STEP-CHK-16](#step-chk-16) 接入隔离测试的实际流程与用量 | 单职责/整链路隔离测试可持久查看受影响断言、实际步骤与实际/估算用量。 | [STEP-CHK-06](#step-chk-06)、[STEP-CHK-08](#step-chk-08)、[STEP-CHK-09](#step-chk-09)、[STEP-CHK-15](#step-chk-15) | reviewed |
| [STEP-CHK-17](#step-chk-17) 落实受影响关键必测发布门禁 | 仅精确候选修订的真实受影响关键测试达到预期，才具备发布/兼容回退资格。 | [STEP-CHK-15](#step-chk-15)、[STEP-CHK-16](#step-chk-16) | reviewed |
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
| [PRD-知识问答任务与依赖检查-v1.md](PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [PRD-知识问答多轮对话编排-Phase1-v1.10.md](../kb-qa-multdesign/PRD-知识问答多轮对话编排-Phase1-v1.10.md) | existing | PRD | S04 / §20.1～20.6、§21.2～21.3 | 异常、最小事实、共享预算和成套兼容原则 |
| [test_m5_orchestration.py](../../../kb-api/tests/test_m5_orchestration.py) | existing | REPO_BASELINE | S30 / L652/L701/L748/L837/L1063/L1141/L1161/L1184 | 结构、局部任务、C02/C10/C34；测试预期须依据需求 |
| [test_m6_memory.py](../../../kb-api/tests/test_m6_memory.py) | existing | REPO_BASELINE | S31 / L893/L931/L958/L1105/L1271 | 缺口依赖、对象变更、共享预算和旧版本回看 |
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

> 返回 `STEP-CHK-01`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。本轮文档修复/复审阶段这些执行动作均未开展。

<a id="step-chk-02"></a>
### [STEP-CHK-02] 形成忠实的任务准备协议

**阶段状态**：`reviewed`；执行进度 `NOT_STARTED`。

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
| [PRD-知识问答任务与依赖检查-v1.md](PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../contracts/kb-qa/contract.md) | existing | CONTRACT | S02 / §9～12 | 消息、预算、Memory、编排与现有实现限制 |
| [tasks.py](../../../kb-api/app/tasks.py) | existing | REPO_BASELINE | S10 / parse_task_prep:L88；settle:L232；find_carry:L349 | 结构、状态和任务承接 |
| [prompts.py](../../../kb-api/app/prompts.py) | existing | REPO_BASELINE | S14 / check_prompts:L54；slot_text:L81 | 持久化 Prompt 优先与现有有限静态校验 |
| [settings.py](../../../kb-api/app/settings.py) | existing | REPO_BASELINE | S15 / REWRITE_V3_PROMPT:L132；TASK_PREP_PROMPT:L189 | 源码默认正文与协议适配 |
| [test_m5_orchestration.py](../../../kb-api/tests/test_m5_orchestration.py) | existing | REPO_BASELINE | S30 / L652/L701/L748/L837/L1063/L1141/L1161/L1184 | 结构、局部任务、C02/C10/C34；测试预期须依据需求 |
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

> 返回 `STEP-CHK-02`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。本轮文档修复/复审阶段这些执行动作均未开展。

<a id="step-chk-03"></a>
### [STEP-CHK-03] 复核任务缺口与依赖就绪

**阶段状态**：`reviewed`；执行进度 `NOT_STARTED`。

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
| [PRD-知识问答任务与依赖检查-v1.md](PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../contracts/kb-qa/contract.md) | existing | CONTRACT | S02 / §9～12 | 消息、预算、Memory、编排与现有实现限制 |
| [tasks.py](../../../kb-api/app/tasks.py) | existing | REPO_BASELINE | S10 / parse_task_prep:L88；settle:L232；find_carry:L349 | 结构、状态和任务承接 |
| [test_m5_orchestration.py](../../../kb-api/tests/test_m5_orchestration.py) | existing | REPO_BASELINE | S30 / L652/L701/L748/L837/L1063/L1141/L1161/L1184 | 结构、局部任务、C02/C10/C34；测试预期须依据需求 |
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

> 返回 `STEP-CHK-03`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。本轮文档修复/复审阶段这些执行动作均未开展。

<a id="step-chk-04"></a>
### [STEP-CHK-04] 绑定真实历史消息与版本

**阶段状态**：`reviewed`；执行进度 `NOT_STARTED`。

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
| [PRD-知识问答任务与依赖检查-v1.md](PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../contracts/kb-qa/contract.md) | existing | CONTRACT | S02 / §9～12 | 消息、预算、Memory、编排与现有实现限制 |
| [tasks.py](../../../kb-api/app/tasks.py) | existing | REPO_BASELINE | S10 / parse_task_prep:L88；settle:L232；find_carry:L349 | 结构、状态和任务承接 |
| [recall.py](../../../kb-api/app/recall.py) | existing | REPO_BASELINE | S11 / parse_action:L122；recall_gaps:L409；apply_recall:L437 | 受控历史恢复、已读来源与对象变化 |
| [main.py](../../../kb-api/app/main.py) | existing | REPO_BASELINE | S13 / _generate_handoff:L2989；_ask_flow:L3169；L3625～4235 | 受理、配置、编排、终态和有效范围消费 |
| [test_m6_memory.py](../../../kb-api/tests/test_m6_memory.py) | existing | REPO_BASELINE | S31 / L893/L931/L958/L1105/L1271 | 缺口依赖、对象变更、共享预算和旧版本回看 |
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

> 返回 `STEP-CHK-04`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。本轮文档修复/复审阶段这些执行动作均未开展。

<a id="step-chk-05"></a>
### [STEP-CHK-05] 处理改写阶段局部缺口

**阶段状态**：`reviewed`；执行进度 `NOT_STARTED`。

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
| [PRD-知识问答任务与依赖检查-v1.md](PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../contracts/kb-qa/contract.md) | existing | CONTRACT | S02 / §9～12 | 消息、预算、Memory、编排与现有实现限制 |
| [pipeline.py](../../../kb-api/app/pipeline.py) | existing | REPO_BASELINE | S12 / parse_rewrite_v3:L56；检索/生成消费者:L225/L262/L347 | 改写协议及实际知识/生成输入 |
| [main.py](../../../kb-api/app/main.py) | existing | REPO_BASELINE | S13 / _generate_handoff:L2989；_ask_flow:L3169；L3625～4235 | 受理、配置、编排、终态和有效范围消费 |
| [test_m6_memory.py](../../../kb-api/tests/test_m6_memory.py) | existing | REPO_BASELINE | S31 / L893/L931/L958/L1105/L1271 | 缺口依赖、对象变更、共享预算和旧版本回看 |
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

> 返回 `STEP-CHK-05`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。本轮文档修复/复审阶段这些执行动作均未开展。

<a id="step-chk-06"></a>
### [STEP-CHK-06] 统一最终有效输入

**阶段状态**：`reviewed`；执行进度 `NOT_STARTED`。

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
| [PRD-知识问答任务与依赖检查-v1.md](PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../contracts/kb-qa/contract.md) | existing | CONTRACT | S02 / §9～12 | 消息、预算、Memory、编排与现有实现限制 |
| [pipeline.py](../../../kb-api/app/pipeline.py) | existing | REPO_BASELINE | S12 / parse_rewrite_v3:L56；检索/生成消费者:L225/L262/L347 | 改写协议及实际知识/生成输入 |
| [main.py](../../../kb-api/app/main.py) | existing | REPO_BASELINE | S13 / _generate_handoff:L2989；_ask_flow:L3169；L3625～4235 | 受理、配置、编排、终态和有效范围消费 |
| [test_m5_orchestration.py](../../../kb-api/tests/test_m5_orchestration.py) | existing | REPO_BASELINE | S30 / L652/L701/L748/L837/L1063/L1141/L1161/L1184 | 结构、局部任务、C02/C10/C34；测试预期须依据需求 |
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

> 返回 `STEP-CHK-06`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。本轮文档修复/复审阶段这些执行动作均未开展。

<a id="step-chk-07"></a>
### [STEP-CHK-07] 保存任务核验的最小执行事实

**阶段状态**：`reviewed`；执行进度 `NOT_STARTED`。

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
| [PRD-知识问答任务与依赖检查-v1.md](PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../contracts/kb-qa/contract.md) | existing | CONTRACT | S02 / §9～12 | 消息、预算、Memory、编排与现有实现限制 |
| [contract.md](../../contracts/kb-auth/contract.md) | existing | CONTRACT | S03 / §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| [PRD-知识问答多轮对话编排-Phase1-v1.10.md](../kb-qa-multdesign/PRD-知识问答多轮对话编排-Phase1-v1.10.md) | existing | PRD | S04 / §20.1～20.6、§21.2～21.3 | 异常、最小事实、共享预算和成套兼容原则 |
| [main.py](../../../kb-api/app/main.py) | existing | REPO_BASELINE | S13 / _generate_handoff:L2989；_ask_flow:L3169；L3625～4235 | 受理、配置、编排、终态和有效范围消费 |
| [logs.py](../../../kb-api/app/logs.py) | existing | REPO_BASELINE | S17 / sanitize_runtime_fields:L81；LogStore:L113；overview_counts:L489；L35～74/L194/L270/L616 | 字段白名单、JSON 读写、旧库补列、查询与 SQL 汇总 |
| [init.sql](../../../kb-api/sql/init.sql) | existing | REPO_BASELINE | S18 / qa_rounds:L7～49 | 新库 Runtime DDL；目前没有实际 token/配置身份载体 |
| [exec_view.py](../../../kb-api/app/exec_view.py) | existing | REPO_BASELINE | S19 / _route_group:L88；_budget_group:L155；build:L182 | 七组执行详情的可读组织 |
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

> 返回 `STEP-CHK-07`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。本轮文档修复/复审阶段这些执行动作均未开展。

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
| [PRD-知识问答任务与依赖检查-v1.md](PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../contracts/kb-auth/contract.md) | existing | CONTRACT | S03 / §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| [models_ext.py](../../../kb-api/app/models_ext.py) | existing | REPO_BASELINE | S16 / ModelClients._chat:L130；_stream:L164；_iter_sse:L205 | 普通/流式 HTTP 尝试及目前未采集 usage 的事实 |
| [admin_test_runtime.py](../../../kb-api/app/admin_test_runtime.py) | existing | REPO_BASELINE | S22 / BoundedModels:L28；TestLogs:L65；execute:L137；L233 | 隔离模型包装、整链路、目前本地估算用量 |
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

> 返回 `STEP-CHK-08`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。本轮文档修复/复审阶段这些执行动作均未开展。

<a id="step-chk-09"></a>
### [STEP-CHK-09] 持久化调用及其真实归属

**阶段状态**：`reviewed`；执行进度 `NOT_STARTED`。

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
| [PRD-知识问答任务与依赖检查-v1.md](PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../contracts/kb-qa/contract.md) | existing | CONTRACT | S02 / §9～12 | 消息、预算、Memory、编排与现有实现限制 |
| [contract.md](../../contracts/kb-auth/contract.md) | existing | CONTRACT | S03 / §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| [main.py](../../../kb-api/app/main.py) | existing | REPO_BASELINE | S13 / _generate_handoff:L2989；_ask_flow:L3169；L3625～4235 | 受理、配置、编排、终态和有效范围消费 |
| [logs.py](../../../kb-api/app/logs.py) | existing | REPO_BASELINE | S17 / sanitize_runtime_fields:L81；LogStore:L113；overview_counts:L489；L35～74/L194/L270/L616 | 字段白名单、JSON 读写、旧库补列、查询与 SQL 汇总 |
| [init.sql](../../../kb-api/sql/init.sql) | existing | REPO_BASELINE | S18 / qa_rounds:L7～49 | 新库 Runtime DDL；目前没有实际 token/配置身份载体 |
| [config_store.py](../../../kb-api/app/config_store.py) | existing | REPO_BASELINE | S21 / ConfigStore:L218；L249/L395/L417/L466 | 包绑定、精确修订、发布与回退 |
| [purge.py](../../../kb-api/app/purge.py) | existing | REPO_BASELINE | S24 / L132；实际删除屏障与关联清理 | 新载体须继承实际删除与晚到写入约束 |
| [test_m7_purge.py](../../../kb-api/tests/test_m7_purge.py) | existing | REPO_BASELINE | S34 / test_a06_t09_late_write_does_not_restore:L129；删除测试定义 | 实际删除与派生数据失效 |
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

> 返回 `STEP-CHK-09`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。本轮文档修复/复审阶段这些执行动作均未开展。

<a id="step-chk-10"></a>
### [STEP-CHK-10] 提供授权用量查询与去重汇总

**阶段状态**：`reviewed`；执行进度 `NOT_STARTED`。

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
| [PRD-知识问答任务与依赖检查-v1.md](PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../contracts/kb-qa/contract.md) | existing | CONTRACT | S02 / §9～12 | 消息、预算、Memory、编排与现有实现限制 |
| [contract.md](../../contracts/kb-auth/contract.md) | existing | CONTRACT | S03 / §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| [main.py](../../../kb-api/app/main.py) | existing | REPO_BASELINE | S13 / _generate_handoff:L2989；_ask_flow:L3169；L3625～4235 | 受理、配置、编排、终态和有效范围消费 |
| [logs.py](../../../kb-api/app/logs.py) | existing | REPO_BASELINE | S17 / sanitize_runtime_fields:L81；LogStore:L113；overview_counts:L489；L35～74/L194/L270/L616 | 字段白名单、JSON 读写、旧库补列、查询与 SQL 汇总 |
| [overview.py](../../../kb-api/app/overview.py) | existing | REPO_BASELINE | S20 / compose:L42；model_usage:L93 | 现有次数/分母/覆盖展示，不是供应商 token |
| [test_runs.py](../../../kb-api/app/test_runs.py) | existing | REPO_BASELINE | S23 / TestBook:L30；L124/L147/L196/L242 | 持久测试、关键用例门禁和来源撤销 |
| [test_admin_review_regressions.py](../../../kb-api/tests/test_admin_review_regressions.py) | existing | REPO_BASELINE | S35 / test_config_conflict_does_not_reveal_prompt:L98；test_purge_removes_sensitive_issue_copies:L133 | 配置/权限和受管副本回归 |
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

> 返回 `STEP-CHK-10`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。本轮文档修复/复审阶段这些执行动作均未开展。

<a id="step-chk-11"></a>
### [STEP-CHK-11] 展示可读的任务核验结果

**阶段状态**：`reviewed`；执行进度 `NOT_STARTED`。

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
| [PRD-知识问答任务与依赖检查-v1.md](PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../contracts/kb-auth/contract.md) | existing | CONTRACT | S03 / §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| [INDEX.md](../kb-admin-ui/INDEX.md) | existing | CONTRACT | S06 / §1～5 | 沿用工作区、可读详情、权限与失败展示 |
| [exec_view.py](../../../kb-api/app/exec_view.py) | existing | REPO_BASELINE | S19 / _route_group:L88；_budget_group:L155；build:L182 | 七组执行详情的可读组织 |
| [admin.js](../../../kb-admin/admin.js) | existing | REPO_BASELINE | S25 / detailFromRow:L981；convVersionHtml:L1268；renderConvDetail:L1309；pageOverview:L388；bindStats:L566；showTestRun:L1919 | 现有执行/版本/会话/概览/测试入口 |
| [admin-contract.test.cjs](../../../kb-admin/tests/admin-contract.test.cjs) | existing | REPO_BASELINE | S36 / L1；node:test 与受控 DOM/网络 handler | 前端自动化定义；不等于真实浏览器验证 |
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

> 返回 `STEP-CHK-11`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。本轮文档修复/复审阶段这些执行动作均未开展。

<a id="step-chk-12"></a>
### [STEP-CHK-12] 展示子问题步骤与真实调用用量

**阶段状态**：`reviewed`；执行进度 `NOT_STARTED`。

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
| [PRD-知识问答任务与依赖检查-v1.md](PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../contracts/kb-auth/contract.md) | existing | CONTRACT | S03 / §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| [INDEX.md](../kb-admin-ui/INDEX.md) | existing | CONTRACT | S06 / §1～5 | 沿用工作区、可读详情、权限与失败展示 |
| [exec_view.py](../../../kb-api/app/exec_view.py) | existing | REPO_BASELINE | S19 / _route_group:L88；_budget_group:L155；build:L182 | 七组执行详情的可读组织 |
| [admin.js](../../../kb-admin/admin.js) | existing | REPO_BASELINE | S25 / detailFromRow:L981；convVersionHtml:L1268；renderConvDetail:L1309；pageOverview:L388；bindStats:L566；showTestRun:L1919 | 现有执行/版本/会话/概览/测试入口 |
| [admin-contract.test.cjs](../../../kb-admin/tests/admin-contract.test.cjs) | existing | REPO_BASELINE | S36 / L1；node:test 与受控 DOM/网络 handler | 前端自动化定义；不等于真实浏览器验证 |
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

> 返回 `STEP-CHK-12`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。本轮文档修复/复审阶段这些执行动作均未开展。

<a id="step-chk-13"></a>
### [STEP-CHK-13] 补齐问句与回答版本的执行入口

**阶段状态**：`reviewed`；执行进度 `NOT_STARTED`。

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
| [PRD-知识问答任务与依赖检查-v1.md](PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../contracts/kb-qa/contract.md) | existing | CONTRACT | S02 / §9～12 | 消息、预算、Memory、编排与现有实现限制 |
| [contract.md](../../contracts/kb-auth/contract.md) | existing | CONTRACT | S03 / §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| [INDEX.md](../kb-admin-ui/INDEX.md) | existing | CONTRACT | S06 / §1～5 | 沿用工作区、可读详情、权限与失败展示 |
| [main.py](../../../kb-api/app/main.py) | existing | REPO_BASELINE | S13 / _generate_handoff:L2989；_ask_flow:L3169；L3625～4235 | 受理、配置、编排、终态和有效范围消费 |
| [admin.js](../../../kb-admin/admin.js) | existing | REPO_BASELINE | S25 / detailFromRow:L981；convVersionHtml:L1268；renderConvDetail:L1309；pageOverview:L388；bindStats:L566；showTestRun:L1919 | 现有执行/版本/会话/概览/测试入口 |
| [admin-contract.test.cjs](../../../kb-admin/tests/admin-contract.test.cjs) | existing | REPO_BASELINE | S36 / L1；node:test 与受控 DOM/网络 handler | 前端自动化定义；不等于真实浏览器验证 |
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

> 返回 `STEP-CHK-13`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。本轮文档修复/复审阶段这些执行动作均未开展。

<a id="step-chk-14"></a>
### [STEP-CHK-14] 展示会话与概览的实际用量汇总

**阶段状态**：`reviewed`；执行进度 `NOT_STARTED`。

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
| [PRD-知识问答任务与依赖检查-v1.md](PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../contracts/kb-auth/contract.md) | existing | CONTRACT | S03 / §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| [INDEX.md](../kb-admin-ui/INDEX.md) | existing | CONTRACT | S06 / §1～5 | 沿用工作区、可读详情、权限与失败展示 |
| [overview.py](../../../kb-api/app/overview.py) | existing | REPO_BASELINE | S20 / compose:L42；model_usage:L93 | 现有次数/分母/覆盖展示，不是供应商 token |
| [admin.js](../../../kb-admin/admin.js) | existing | REPO_BASELINE | S25 / detailFromRow:L981；convVersionHtml:L1268；renderConvDetail:L1309；pageOverview:L388；bindStats:L566；showTestRun:L1919 | 现有执行/版本/会话/概览/测试入口 |
| [admin-contract.test.cjs](../../../kb-admin/tests/admin-contract.test.cjs) | existing | REPO_BASELINE | S36 / L1；node:test 与受控 DOM/网络 handler | 前端自动化定义；不等于真实浏览器验证 |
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

> 返回 `STEP-CHK-14`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。本轮文档修复/复审阶段这些执行动作均未开展。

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
| [PRD-知识问答任务与依赖检查-v1.md](PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../contracts/kb-qa/contract.md) | existing | CONTRACT | S02 / §9～12 | 消息、预算、Memory、编排与现有实现限制 |
| [contract.md](../../contracts/kb-auth/contract.md) | existing | CONTRACT | S03 / §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| [PRD-知识问答多轮对话编排-Phase1-v1.10.md](../kb-qa-multdesign/PRD-知识问答多轮对话编排-Phase1-v1.10.md) | existing | PRD | S04 / §20.1～20.6、§21.2～21.3 | 异常、最小事实、共享预算和成套兼容原则 |
| [prompts.py](../../../kb-api/app/prompts.py) | existing | REPO_BASELINE | S14 / check_prompts:L54；slot_text:L81 | 持久化 Prompt 优先与现有有限静态校验 |
| [settings.py](../../../kb-api/app/settings.py) | existing | REPO_BASELINE | S15 / REWRITE_V3_PROMPT:L132；TASK_PREP_PROMPT:L189 | 源码默认正文与协议适配 |
| [config_store.py](../../../kb-api/app/config_store.py) | existing | REPO_BASELINE | S21 / ConfigStore:L218；L249/L395/L417/L466 | 包绑定、精确修订、发布与回退 |
| [test_m8_config.py](../../../kb-api/tests/test_m8_config.py) | existing | REPO_BASELINE | S33 / test_a08_t88_inflight_keeps_old_package:L67；test_a08_t89_incompatible_rollback_rejected:L80 | 受理快照和兼容门禁 |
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

> 返回 `STEP-CHK-15`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。本轮文档修复/复审阶段这些执行动作均未开展。

<a id="step-chk-16"></a>
### [STEP-CHK-16] 接入隔离测试的实际流程与用量

**阶段状态**：`reviewed`；执行进度 `NOT_STARTED`。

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
| [PRD-知识问答任务与依赖检查-v1.md](PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../contracts/kb-auth/contract.md) | existing | CONTRACT | S03 / §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| [INDEX.md](../kb-admin-ui/INDEX.md) | existing | CONTRACT | S06 / §1～5 | 沿用工作区、可读详情、权限与失败展示 |
| [admin_test_runtime.py](../../../kb-api/app/admin_test_runtime.py) | existing | REPO_BASELINE | S22 / BoundedModels:L28；TestLogs:L65；execute:L137；L233 | 隔离模型包装、整链路、目前本地估算用量 |
| [test_runs.py](../../../kb-api/app/test_runs.py) | existing | REPO_BASELINE | S23 / TestBook:L30；L124/L147/L196/L242 | 持久测试、关键用例门禁和来源撤销 |
| [admin.js](../../../kb-admin/admin.js) | existing | REPO_BASELINE | S25 / detailFromRow:L981；convVersionHtml:L1268；renderConvDetail:L1309；pageOverview:L388；bindStats:L566；showTestRun:L1919 | 现有执行/版本/会话/概览/测试入口 |
| [test_m8_rest.py](../../../kb-api/tests/test_m8_rest.py) | existing | REPO_BASELINE | S32 / L231/L302/L398/L434 | 隔离、来源撤销、重启和精确修订门禁 |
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

> 返回 `STEP-CHK-16`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。本轮文档修复/复审阶段这些执行动作均未开展。

<a id="step-chk-17"></a>
### [STEP-CHK-17] 落实受影响关键必测发布门禁

**阶段状态**：`reviewed`；执行进度 `NOT_STARTED`。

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
| [PRD-知识问答任务与依赖检查-v1.md](PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../contracts/kb-auth/contract.md) | existing | CONTRACT | S03 / §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| [config_store.py](../../../kb-api/app/config_store.py) | existing | REPO_BASELINE | S21 / ConfigStore:L218；L249/L395/L417/L466 | 包绑定、精确修订、发布与回退 |
| [test_runs.py](../../../kb-api/app/test_runs.py) | existing | REPO_BASELINE | S23 / TestBook:L30；L124/L147/L196/L242 | 持久测试、关键用例门禁和来源撤销 |
| [test_m8_rest.py](../../../kb-api/tests/test_m8_rest.py) | existing | REPO_BASELINE | S32 / L231/L302/L398/L434 | 隔离、来源撤销、重启和精确修订门禁 |
| [test_m8_config.py](../../../kb-api/tests/test_m8_config.py) | existing | REPO_BASELINE | S33 / test_a08_t88_inflight_keeps_old_package:L67；test_a08_t89_incompatible_rollback_rejected:L80 | 受理快照和兼容门禁 |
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

> 返回 `STEP-CHK-17`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。本轮文档修复/复审阶段这些执行动作均未开展。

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
| [PRD-知识问答任务与依赖检查-v1.md](PRD-知识问答任务与依赖检查-v1.md) | existing | PRD | S01 / §1～13；§14.1～24（基线/决定/验收） | 本期权威需求与完整后台基线 |
| [contract.md](../../contracts/kb-qa/contract.md) | existing | CONTRACT | S02 / §9～12 | 消息、预算、Memory、编排与现有实现限制 |
| [contract.md](../../contracts/kb-auth/contract.md) | existing | CONTRACT | S03 / §10～14 | 现有后台 API、权限、查询、配置包、隔离测试与统计 |
| [steps-verified.md](../kb-qa-multdesign/steps-verified.md) | existing | REPO_BASELINE | S05 / L24～26、L79～87、L302～414、L3042～3046、L3128～3132、L3333～3337 | 旧责任矩阵与历史验证边界；不继承本期完成状态 |
| [INDEX.md](../kb-admin-ui/INDEX.md) | existing | CONTRACT | S06 / §1～5 | 沿用工作区、可读详情、权限与失败展示 |
| [test_m5_orchestration.py](../../../kb-api/tests/test_m5_orchestration.py) | existing | REPO_BASELINE | S30 / L652/L701/L748/L837/L1063/L1141/L1161/L1184 | 结构、局部任务、C02/C10/C34；测试预期须依据需求 |
| [test_m6_memory.py](../../../kb-api/tests/test_m6_memory.py) | existing | REPO_BASELINE | S31 / L893/L931/L958/L1105/L1271 | 缺口依赖、对象变更、共享预算和旧版本回看 |
| [test_m8_rest.py](../../../kb-api/tests/test_m8_rest.py) | existing | REPO_BASELINE | S32 / L231/L302/L398/L434 | 隔离、来源撤销、重启和精确修订门禁 |
| [test_m8_config.py](../../../kb-api/tests/test_m8_config.py) | existing | REPO_BASELINE | S33 / test_a08_t88_inflight_keeps_old_package:L67；test_a08_t89_incompatible_rollback_rejected:L80 | 受理快照和兼容门禁 |
| [test_m7_purge.py](../../../kb-api/tests/test_m7_purge.py) | existing | REPO_BASELINE | S34 / test_a06_t09_late_write_does_not_restore:L129；删除测试定义 | 实际删除与派生数据失效 |
| [test_admin_review_regressions.py](../../../kb-api/tests/test_admin_review_regressions.py) | existing | REPO_BASELINE | S35 / test_config_conflict_does_not_reveal_prompt:L98；test_purge_removes_sensitive_issue_copies:L133 | 配置/权限和受管副本回归 |
| [admin-contract.test.cjs](../../../kb-admin/tests/admin-contract.test.cjs) | existing | REPO_BASELINE | S36 / L1；node:test 与受控 DOM/网络 handler | 前端自动化定义；不等于真实浏览器验证 |
| [pytest.ini](../../../kb-api/pytest.ini) | existing | REPO_BASELINE | S37 / L1～3；pythonpath/testpaths | 后端测试配置 |
| [python](../../../kb-api/.venv/bin/python) | existing | REPO_BASELINE | S38 / 可执行文件存在；命令来源 S05:L87/L3333 | 仅核实入口存在；未运行 |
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

> 返回 `STEP-CHK-18`、完成/阻断状态、验证证据与环境、变更文件、来源变化、剩余问题和下一可执行STEP；不得自动启动下一STEP。本轮文档修复/复审阶段这些执行动作均未开展。

## 7. 本期STEP进度

> 路径：当前权威进度保留在本 `steps-verified.md`。原稿与候选为只读历史，不作为并行进度源。
> PRD来源：S01统一稿；STEP来源：本文件；当前阶段结果：`PASS_WITH_RISKS`，权威状态：`STEPS_VERIFIED`。

> **当前执行更新（2026-10-09）**：用户本轮明确要求“按照里程碑开发”，已授权从既有排程 M1／STEP-CHK-01 启动；此授权覆盖先前文档落盘阶段的 `execution_authorized: false`，不改变原范围、单步顺序或闸门。本文其他章节的 `NOT_STARTED`／“本轮仅修复文档”为签发时历史快照，当前执行事实以本节为准。本轮已修改任务准备源码；运行配置、索引和正式契约未改。
> **当前里程碑与交接（2026-10-14）**：M1～M4已通过；用户接受84.3%及已知业务/模型偏差并延期优化后，M5按最新工程收尾口径结算PASS_WITH_RISKS，18/18；正式契约整合后验完成CONTRACT_MERGED_VERIFIED。原90%+未达、三次稳定性/420未补跑，保留原观测和延期项。生产发布PENDING_USER_CONFIRMATION。历史BLOCKED及未整合记录保留，不代表当前状态。

| 完成数 | 总数 | 当前状态 |
| --- | --- | --- |
| 18 | 18 | PASS_WITH_RISKS（2026-10-14接受84.3%及已知偏差，剩余业务/模型问题延期；当前工程验证、五类真实结构门禁及正式契约后验完成。生产发布待确认，原90%+及420未重标通过） |

| STEP | 功能 | 需求ID | 验收ID | 直接前置 | 状态 | 证据 |
| --- | --- | --- | --- | --- | --- | --- |
| STEP-CHK-01 | 制作冻结验收材料 | RQ-02、RQ-03.2 | CSTR-01 | 无 | DONE | [冻结材料](execution/evidence/M1/冻结验收材料.md)、[验证结果](execution/evidence/M1/验证结果.json)；608 项材料断言及3个拒绝反例通过；受控冲突已补齐，M1材料闸门通过；不代表模型／SQL／页面业务通过 |
| STEP-CHK-02 | 形成忠实的任务准备协议 | CHK-F01、CHK-F02、CHK-F03、CHK-F08、RQ-01 | CHK-AC01、CHK-AC02、CHK-AC03、CHK-AC07、CHK-AC12 | 无 | DONE | [协议增量](execution/contract-drafts/STEP-CHK-02-协议草稿.md)、[回归](execution/evidence/M2/STEP-02-回归.txt)：254 passed；28个新增协议反例／正例，异步原断言实际执行；运行包尚未升级 |
| STEP-CHK-03 | 复核任务缺口与依赖就绪 | CHK-F04、CHK-F06、CHK-F08、RQ-06 | CHK-AC09、CHK-AC10、CHK-AC11、CHK-AC12 | STEP-CHK-02 | DONE | [协议增量](execution/contract-drafts/STEP-CHK-03-协议草稿.md)、[回归](execution/evidence/M2/STEP-03-回归.txt)：272 passed；17项新增复核断言及1项实际编排整体组断言通过 |
| STEP-CHK-04 | 绑定真实历史消息与版本 | CHK-F03、CHK-F05、RQ-06 | CHK-AC04、CHK-AC05、CHK-AC06、CHK-AC07、CHK-AC08、CHK-AC13、CHK-AC15 | STEP-CHK-02,STEP-CHK-03 | DONE | [协议增量](execution/contract-drafts/STEP-CHK-04-协议草稿.md)、[回归](execution/evidence/M2/STEP-04-回归.txt)：292 passed；19项绑定／交接／边界／片段断言与1项Router false旧澄清实际编排断言 |
| STEP-CHK-05 | 处理改写阶段局部缺口 | CHK-F06、CHK-F07、CHK-F08 | CHK-AC10、CHK-AC11、CHK-AC13 | STEP-CHK-03,STEP-CHK-04 | DONE | [协议增量](execution/contract-drafts/STEP-CHK-05-协议草稿.md)、[回归](execution/evidence/M2/STEP-05-回归.txt)：305 passed；7项局部／协议断言及6项实际编排断言 |
| STEP-CHK-06 | 统一最终有效输入 | CHK-F07、CHK-F02、CHK-F03 | CHK-AC01、CHK-AC02、CHK-AC04、CHK-AC07、CHK-AC10、CHK-AC11、CHK-AC15 | STEP-CHK-02,STEP-CHK-04,STEP-CHK-05 | DONE | 323项相关受控断言通过；最终输入与历史重新核对；见下方06记录 |
| STEP-CHK-07 | 保存任务核验的最小执行事实 | CHK-F01、CHK-F04、CHK-F07、CSTR-03 | CHK-AC22、CHK-AC14 | STEP-CHK-06 | DONE | 67项独立真实SQL断言＋241项受控回归；见下方07记录 |
| STEP-CHK-08 | 采集每次真实请求的 usage | CHK-F09、RQ-08 | CHK-AC16、CHK-AC18、CHK-AC19 | 无 | DONE | G02实测闭合，11项请求边界断言与194项回归通过，实际新客户端普通/流式采集成功 |
| STEP-CHK-09 | 持久化调用及其真实归属 | CHK-F09、RQ-08、RQ-08.1、RQ-04 | CHK-AC16、CHK-AC17、CHK-AC18、CHK-AC19、CHK-AC21、CHK-AC23 | STEP-CHK-07,STEP-CHK-08 | DONE | 71项真实新旧SQL及7项专用断言、211项相关回归通过；见09记录 |
| STEP-CHK-10 | 提供授权用量查询与去重汇总 | CHK-F09、CHK-F10、RQ-08 | CHK-AC17、CHK-AC18、CHK-AC20、CHK-AC21、CHK-AC25 | STEP-CHK-09 | DONE | 43项真实SQL对象/筛选对账，6项专用与68项相关回归通过；见10记录 |
| STEP-CHK-11 | 展示可读的任务核验结果 | CHK-F01、CHK-F04、CHK-F07、CSTR-03 | CHK-AC22 | STEP-CHK-07 | DONE | 51项后台、8项前端、真实浏览器及窄屏/正文权限撤销验证通过；见下方11记录 |
| STEP-CHK-12 | 展示子问题步骤与真实调用用量 | CHK-F10、RQ-08、RQ-08.1 | CHK-AC16、CHK-AC17、CHK-AC18、CHK-AC19、CHK-AC21、CHK-AC23 | STEP-CHK-09,STEP-CHK-10 | DONE | 10项前端、7项顺序/查询、实际浏览器和窄屏验证通过；见12记录 |
| STEP-CHK-13 | 补齐问句与回答版本的执行入口 | CHK-F10、RQ-08 | CHK-AC16、CHK-AC21、CHK-AC25 | STEP-CHK-10,STEP-CHK-12 | DONE | 51项后台、12项前端及实际浏览器加载/错误/返回验证；见13记录 |
| STEP-CHK-14 | 展示会话与概览的实际用量汇总 | CHK-F10、RQ-08 | CHK-AC20、CHK-AC21、CHK-AC25 | STEP-CHK-10,STEP-CHK-13 | DONE | 25项SQL/API对象对账、67项后台、15项前端及实际浏览器；见14记录 |
| STEP-CHK-15 | 保证 Prompt 与解析器成套兼容 | RQ-04、CHK-F07、CHK-F08 | CHK-AC14、CHK-AC23 | STEP-CHK-02,STEP-CHK-06,STEP-CHK-09 | DONE | [候选整包](execution/evidence/M4/STEP-15-候选整包.json)、[兼容验证](execution/evidence/M4/STEP-15-候选验证.json)；G03实际进程盘点，8项专用／102项回归；候选未激活 |
| STEP-CHK-16 | 接入隔离测试的实际流程与用量 | CHK-F09、CHK-F10、RQ-08 | CHK-AC24、CHK-AC18、CHK-AC21 | STEP-CHK-06,STEP-CHK-08,STEP-CHK-09,STEP-CHK-15 | DONE | 4组真实隔离测试共8次LLM请求，198项后端＋取消API、20项前端及浏览器；见16记录 |
| STEP-CHK-17 | 落实受影响关键必测发布门禁 | RQ-04、CHK-F07 | CHK-AC23、CHK-AC14 | STEP-CHK-15,STEP-CHK-16 | DONE | R2真实关键用例、原子发布/精确回退、84项相关回归、20项前端与实际页面通过；见17记录 |
| STEP-CHK-18 | 取得本期联合验收证据 | RQ-02、RQ-03、RQ-03.1、RQ-03.2、RQ-03.3、RQ-05、RQ-09 | CSTR-01、CHK-AC01、CHK-AC02、CHK-AC03、CHK-AC04、CHK-AC05、CHK-AC06、CHK-AC07、CHK-AC08、CHK-AC09、CHK-AC10、CHK-AC11、CHK-AC12、CHK-AC13、CHK-AC14、CHK-AC15、CHK-AC16、CHK-AC17、CHK-AC18、CHK-AC19、CHK-AC20、CHK-AC21、CHK-AC22、CHK-AC23、CHK-AC24、CHK-AC25 | STEP-CHK-01,STEP-CHK-06,STEP-CHK-11,STEP-CHK-12,STEP-CHK-13,STEP-CHK-14,STEP-CHK-17 | DONE（按已接受偏差的本期工程口径） | 2026-10-14后端769+另4实际鉴权SQL、前端60；任务/请求/用量SQL70/71/43、API27、TCP HTTP/SSE24、实际页面19、五类真实结构门禁全通过；CONTRACT_MERGED_VERIFIED。业务140为118/20/2已接受，语义/稳定性延期，生产发布待确认。见本节最新收尾记录。 |

### 阻断与来源变化

| 日期 | STEP | 类型 | 证据/变化 | 处理 |
| --- | --- | --- | --- | --- |
| 2026-10-09 | 01/08/15/18 | 待工程发现 | G01～G04尚无必要运行/材料证据 | provisional；没有新的产品确认题 |
| 2026-10-09 | 全部 | 来源快照 | S01 SHA及本轮HEAD见§1；代码/模型/页面未运行 | NOT_STARTED；不得复制历史DONE |

### 2026-10-09 M1／STEP-CHK-01 执行证据与恢复点

执行来源：本轮“按照里程碑开发”及 [既有里程碑文档](execution/知识问答任务与依赖检查、实际用量追踪与管理后台开发里程碑文档.md) M1。STEP 定义和 PRD 保持只读；只有本节进度更新。项目规则已读取用户 AGENTS 指令及 `.cursor/rules/devlog.mdc`；本步是 STEP 材料与执行证据，不重复追加通用开发记录。

- **来源与环境**：源码 HEAD 仍为 `6a0b41be61faf54ed66e372bd4017c2eadbda841`；PRD SHA-256 仍为 `3b881f10d1322bd5e744fa32e7437d1c10db7a6ea82e735cbef2e710139a4de0`。本轮冻结前 STEP SHA 为 `04a829b3758976ceec5bc7170e8a7625f31196e10bdb76cd4b7cdf22f450dc8b`；进度更新后的整文件摘要会变化，验收脚本另核对排除 §7 后的定义摘要，不能把合法进度更新当作需求改版。60 项来源文件及 16 份产品资料原字节快照见 [来源清单](execution/evidence/M1/来源清单.json)。保留所有用户既有改动。
- **运行身份的只读证据**：Docker 本地 `hayyo-docs-kb-api` 镜像 `sha256:0863fa8d7d6bfc450c3c12856e7ac728a00ff02a7bf061d7237d9797a36a8be0`；容器 38 个 Python 源文件与工作区一致。冻结容器代码解析的持久化已发布 `pkg-base`，规范化包 SHA-256 `19db69ae846ec8a767859ab2cce68bdd7949565f0ea479e38792857ed814df3b`，10 个职责槽位及 346 个挂载资料块身份，见 [基线容器快照](execution/evidence/M1/基线容器快照.json)。这是持久化包／挂载语料证据，不证明服务进程内存配置、真实网关模型或 Qdrant 生效索引；无模型、SQL 或索引写入。
- **G01 材料核查结果**：现行产品权威按 `site/core-docs/prd/INDEX.md`，截至 V1.4.0；冻结 VIP、拉新、YallaPay、充值、签到任务、币商六份权威 PRD 和派生 brief，逐题原文证据、版本、身份及恢复方法已形成。原文未写事实保留未知：收货人的拉新返利、任务进度、首充计数的更广泛语义不能从付款人获益／不获礼包直接推出。未修改知识规则或用当前模型答案补标准。G01 材料核查已关闭：真实来源/标准未知按原文分别冻结，冲突场景使用明确标记的隔离测试资料补齐；不要求现行知识库必须存在真实冲突。未改写原工程门定义。
- **覆盖与证据层级**：[业务样本矩阵](execution/evidence/M1/业务样本矩阵.json) 含 B01～B06 各 4×5 状态，共120个有材料的组合。原90个组合沿用权威标准；30个冲突组合由 [受控冲突fixture](execution/evidence/M1/受控冲突fixture.json) 补齐，同一测试对象/条件/属性给出互斥结论，稳定 `test-fixture://` 出处，两份内容明确非 Hayyo 权威规则。预期是说明冲突、保留双方出处、不擅自选边。隔离资料不进入现行知识库，受控校验不冒充真实模型/真实业务资料验证。收货人三项未写语义继续未知，不推成否定规则。
- **历史与正反例**：[历史 fixture](execution/evidence/M1/历史fixture.json) 29 份，固定账号／会话／回合／消息／执行／版本，覆盖清空、隐藏、跨账号和实际对象更正；[H 正反例](execution/evidence/M1/H正反例.json) 46 条覆盖 H01～H15、四组表达配对、改写／任务准备两个返回点、旧回答／旧澄清第1版本“第二个”、上游补齐重新就绪与 AC15 缺失／错误交接；H16 排除。合成对话只用于定位和边界验证，不作为业务标准或线上对话证据。

| 原完成标志／CSTR-01 场景 | 实现／材料 | 本次验证与限制 |
|---|---|---|
| 正常：B05 权威依据覆盖付款／收货权益、首充、任务进度；不限定任务数 | 原始题逐字保留；对应原文及未写语义逐项标注 | 验证原句、证据片段、实际行号及来源哈希；未知不推成否定业务规则。未验证实际生成答案 |
| 异常：业务事实缺失／冲突不得靠模型补标准 | 三项收货人未知及 IAP／首充配置缺失有禁止推断点；30个冲突组合有隔离互斥资料及双方出处 | 受控资料明确非权威；同结论／不同条件／丢失出处三个反例均被材料校验拒绝。未声称模型冲突回答已通过 |
| 边界：每类适用／不适用、清空／不可见、选定旧版本和恢复 | 各类单独覆盖；旧澄清版本两种选项顺序不同；精确消息／执行／版本 ID | 现有 `MemoryConvRepo`／`MemoryMsgRepo`／`MsgStore` 运行验证，29 份 fixture 各三次全新恢复、前次污染不残留；检查清空／归属／隐藏和旧版本原文。仅内存隔离仓库，未写真实 SQL |
| 来源／新路径定稿、直接依赖及 G01 材料 | 新产物统一在既有 `execution/evidence/M1/`；源摘要与资料原字节冻结，01 无直接 STEP 前置 | 60 项来源摘要与 16 份产品快照、STEP 定义摘要一致；G01材料核查及M1闸门已按原判据闭合，不宣称其他G门关闭 |
| 不改变其他 STEP／权限／生命周期／预算；必要契约同步 | 无业务源码、配置、知识规则或正式契约修改；无新增契约对象 | 本步材料限制明确；原预算与权限沿用。修复版 Prompt／包／镜像尚未产生，后续对应 STEP 必须冻结并记录必要差异 |
| §7 回传进度／环境／证据／文件／未完成项 | 当前唯一进度仍是本节，没有第二份执行日志 | 本次文件和恢复位置见下文 |

**验证命令与结果**（本次新运行，不复用历史通过数）：仓库根执行 `PYTHONDONTWRITEBYTECODE=1 site/kb-api/.venv/bin/python site/docs/design/kb-qa-task-check/execution/evidence/M1/verify_materials.py`；结果 `PASS / 608 assertions / 0 failures`，见 [验证结果](execution/evidence/M1/验证结果.json)。校验来源、120组合矩阵、正反例、固定目标、三次隔离恢复、6组受控冲突资料和全部346个挂载语料块身份；[验证反例结果](execution/evidence/M1/验证反例结果.json) 记录3个材料错误被分别拒绝；六个功能的冻结资料块也能按现有解析器恢复。该结果只证明材料与隔离恢复，不证明模型、SQL、HTTP／SSE、检索或浏览器业务验收。

**改动文件**：本节；`execution/evidence/M1/` 下的 `冻结验收材料.md`、`来源清单.json`、`标准证据.json`、`业务样本矩阵.json`、`历史fixture.json`、`H正反例.json`、`受控冲突fixture.json`、`验证反例结果.json`、`基线容器快照.json`、`verify_materials.py`、`验证结果.json` 及 `snapshots/site/core-docs/prd/` 的 16 份字节快照。未改 PRD／STEP 定义／里程碑文档／正式契约，未创建空 `contract-drafts/`。

**错误暂停与修正**：此前把“现行资料未发现真实冲突”直接扩成全部冲突组合不适用，并追加用户确认，依据不足。用户经授权侧聊要求恢复，允许制作明确标记的隔离受控资料，保持原权威规则和未知处理。这项额外确认请求已撤回；没有延期/删除验收，没有改变PRD/STEP定义。来源标签区分 `PRD` 与 `CONTROLLED_TEST_FIXTURE`，两者不互换。

**M1闸门证据与判定**：执行证据 `GATE_EVIDENCE_READY`；按既有M1原判据逐项核对：①B05原句全部问点有权威证据或明示未知；②缺失/冲突有禁止推断点与互斥资料；③六类各有适用状态/具体原句，历史身份与三次恢复可核；④源定义/规则/权限/预算不变，材料统一落在既有工作区，01无STEP前置，G01已闭合且无业务契约增量；⑤§7已有环境、变更文件、实际证据及恢复位置。用户最新明确要求“补齐并验证当前M1材料，然后按既定里程碑闸门继续推进”，本轮据此在同一记录中判定 **M1 PASS（仅材料能力）**，进入M2；不再追加产品或阶段确认。M1不含模型、SQL或页面运行验收，不将材料通过扩为整体功能完成。

**M1恢复位置（历史）**：材料通过后进入M2／STEP-CHK-02；当时业务源码未改。当前恢复位置见下方最新执行记录。用户原有文档改动保留。后续按02→03→04→05→06→07→11单步推进，完成当前里程碑后核对原闸门。08～18、G02／G03／G04、实际生效配置与索引、修复版身份、真实模型基线/修复各三次及页面联合验收均未完成。M1基线源码哈希是冻结证据，后续业务源码变化后不将旧基线默认校验命令当当前源码匹配证明。

### 2026-10-09 M2／STEP-CHK-02 执行证据与恢复点

**结果**：DONE（源码和受控回归范围）。任务准备升级为`task-prep-v2`，必需字段、用途／原文来源／当前或历史目标分类、双向历史关联和依赖环均有解析校验；声明来源不在当前输入／合法承接内容中时系统异常，不将模型无依据建议转成“缺历史”。普通表达保留在原约束字段，核验模式不自动选旧目标。仍是一次TaskPrep调用，没有新增模型请求或语义词表。G05本步协议/Prompt/解析对应关系定稿，见[协议增量](execution/contract-drafts/STEP-CHK-02-协议草稿.md)。历史实际消息绑定、可解释状态矛盾、生成交接、最终存储分别由04/03/06/07负责。

| 原完成标志 | 本次证据与限制 |
|---|---|
| 正常／异常／边界实际断言 | 新增28项覆盖普通表达四组、当前／旧核验、缺必需字段、非法引用／环／版本、无依据来源与真实历史来源配对；RED为24失败1通过，来源反例RED为2失败26通过；修复后相关回归254 passed |
| 字段／路径／符号与直接依赖 | 02无STEP直接前置；v2字段在增量中定稿，对应`parse_task_prep`、`TaskPreparer.prepare`、默认`TASK_PREP_PROMPT`；非法旧Prompt输出不会被默认为无依赖，持久化旧包迁移在15 |
| 不外溢与必要契约同步 | 仅任务准备协议／默认Prompt／解析器及相关测试；C34旧测试输入已改为真实历史请求，并另测模型编造历史来源，不弱化历史缺原文原断言；权限／生命周期／预算不变，临时契约已同步 |
| §7回传 | 本节记录环境、证据、改动和恢复位置；正式契约与实际运行包未整合／生效 |

**验证**：`site/kb-api`目录，`PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 PYTHONDONTWRITEBYTECODE=1 .venv/bin/python ../docs/design/kb-qa-task-check/execution/evidence/M2/run_async_assertions.py tests/test_task_check.py tests/test_m5_orchestration.py tests/test_m6_memory.py tests/test_m8_rest.py -q -p no:cacheprovider`，结果`254 passed, 6 warnings`。环境Python3.9.6／pytest8.3.5；本地缺pytest异步插件，随证据保存的最小pytest hook使用`asyncio.run`等待原测试协程，无替换fixture/结果，原7项异步测试均执行。warnings为LibreSSL及未知anyio标记，未跳过断言。该结果包含内存仓库、受控模型及TestClient/SSE，不证明真实模型、SQL或浏览器。开发前回归219通过／7跳过为历史证据，不能当本次全执行结果。

**文件**：`site/kb-api/app/tasks.py`、`app/settings.py`、`tests/test_task_check.py`、`tests/test_m5_orchestration.py`、`tests/test_m8_rest.py`；`execution/contract-drafts/STEP-CHK-02-协议草稿.md`和`execution/evidence/M2/`中的开发前相关回归、RED/GREEN、来源反例RED、回归输出及异步执行器。PRD和STEP定义未改。

**当前恢复**：M2／STEP-CHK-03 IN_PROGRESS；先形成共享gap、resolved上游恢复下游、独立已交付不重做和整体组阻塞测试，再实现复核。其他STEP和真实运行验收未完成；现有服务仍是冻结基线包，不能声称新协议已在运行环境生效。

### 2026-10-09 M2／STEP-CHK-03 执行证据与恢复点

**结果**：DONE（源码及受控回归范围）。`settle`每次校验实际引用／环，双向传播共享gap；必要gap覆盖矛盾ready，resolved可恢复上游和原blocked下游。显式`answer_groups`保留全部组合后回答集合，独立组外项可继续，依赖传播不丢比较一方。知识不足原执行状态不会被改成用户条件gap。服务端可靠`delivered_task_ids`不再次安排执行；`reopen_task_gaps`只重开确认更正的任务关联及对应交付事实，实际历史承接身份由04绑定，不按相似目标猜已交付。新增`will_execute/execute_task_ids/blocking_group_ids`，保持八类check。主编排使用同一可执行集合，并将复核异常纳入原TaskPrep系统异常出口。

| 原完成标志 | 本次证据与限制 |
|---|---|
| 正常／异常／边界 | STEP-03 RED 10失败／30通过；17项新增断言覆盖三类缺口、共享关联、resolved传递恢复、可选gap、知识未知、整体组及依赖、非法运行关联、已交付保留、更正局部重开和非法组；实际TestClient编排另验证整体组未齐不检索／生成单方 |
| 字段／契约／依赖 | 02已DONE；[03协议增量](execution/contract-drafts/STEP-CHK-03-协议草稿.md)定稿。v2新增必需answer_groups，Prompt／解析／相关fixture一致；实际历史身份与合法承接消费由04负责 |
| 不外溢与必要同步 | 没有任务引擎／知识判断／新增模型／预算变化；必要调用点`apply_recall`在返回候选歧义时同步candidate_choice缺口，保持原澄清断言；正式契约待M5整合 |
| §7回传 | 当前记录及证据路径已更新，不建立第二进度日志 |

**验证**：沿用02的Python3.9.6／pytest8.3.5和保存的异步执行器，仓库根调用执行器并传入`site/kb-api/tests/test_task_check.py test_m5_orchestration.py test_m6_memory.py test_m8_rest.py`各完整路径，`-q -p no:cacheprovider`；[本次结果](execution/evidence/M2/STEP-03-回归.txt)为`272 passed, 6 warnings`，零跳过。初次回归暴露追溯候选仍标history_object造成澄清被复核覆盖，修正gap类型后原断言通过；新编排测试的澄清模型fixture需提供合法clarification响应，修正fixture后通过。均为受控模型／内存／TestClient证据，不代替真实模型／SQL／页面。

**文件**：`app/tasks.py`、`app/settings.py`、`app/main.py`、`app/recall.py`和相关02测试文件；03协议增量与RED／回归输出。本轮仍未修改PRD／STEP定义／现行产品资料／实际运行包。

**当前恢复**：M2／STEP-CHK-04 IN_PROGRESS；将实际已读消息／执行／版本绑定给用途目标，复核旧澄清“第二个”、当前会话归属／清空／隐藏及同执行预算；不得用最近回答或Top1替代。其他STEP／真实环境验收未完成。

### 2026-10-09 M2／STEP-CHK-04 执行证据与恢复点

**结果**：DONE（源码和受控回归范围）。新增`history_binding.py`将历史用途声明绑定给实际已读消息／执行／回合／版本及全文或片段范围。每次重新核对当前账号会话、隐藏／清空／快照边界、身份及原文片段；未知线索不猜最近回答。必需`required_scope`区分完整目标和当前原话明确指定的旧片段，读取片段不冒充完整目标已满足。实际绑定原文及历史回合原问句短片段交给改写；用户旧答案仍只是历史数据，不作知识依据。

`find_carry`提供准确消息入口和有限版本原文／身份选项；实际已绑定的旧澄清可切换承接执行事实，保留默认采用版本不变，无第二次TaskPrep。Recall保留同回合多个实际消息，针对新版目标必须交接实际已读message_ids并符合目标身份；缺旧版本、只给回合、错误版本或编造消息拒绝。read支持准确round_id+version_no，缺版本不回退。共享原执行预算不变；恢复关闭／预算未配置／工具异常均说明真实原因，独立项保留；Router初判false不阻止下游真实绑定。

| 原完成标志 | 本次证据与限制 |
|---|---|
| 正常／异常／边界实际断言 | 19项新断言覆盖第1版澄清第二项、身份三类错误、仅线索不猜最新、归属／清空／隐藏／快照边界、实际Recall原文与伪片段、选定承接执行、同回合多版本交接、回合-only／错版／未读来源、准确版本读取及全文／片段区别；真实TestClient编排另测Router false仍向改写／生成传入旧澄清正确原文 |
| 协议／来源／依赖 | 02／03已DONE；[04增量](execution/contract-drafts/STEP-CHK-04-协议草稿.md)记录required_scope、resolution、实际refs、read和handoff对应关系。正式契约仍待M5整合 |
| 不外溢／必要同步 | 不跨会话／不扩权限、Memory算法或循环／不增加模型；读同一明确版本仅沿现有Memory read职责。C34真实历史缺原文现在于绑定阶段收口为实际未完成，不再等生成合同失败；仍严格断言无检索／无生成／未假装answered |
| §7回传 | 环境、文件、证据、源码与运行差异及下一位置已在唯一进度记录中回传 |

**验证**：02同环境和异步执行器，新增`tests/test_history_binding.py`并复跑原四文件；[本次结果](execution/evidence/M2/STEP-04-回归.txt)`292 passed, 6 warnings`，零跳过。绑定RED为新模块不存在；交接RED为4失败／12通过，证明旧实现读当前版后丢旧版、接受回合替代／错版／未读来源；修复后通过。原依赖更正回归暴露旧state缺新增字段，按旧记录不补造事实的兼容原则使用空读账处理，原断言保留。内存／受控模型／TestClient证据不代替真实SQL／模型／浏览器。

**文件**：新增`app/history_binding.py`和`tests/test_history_binding.py`；修改`app/tasks.py`、`app/main.py`、`app/recall.py`、`app/memory_tool.py`、`app/settings.py`及相关协议测试fixture；04协议增量和RED／GREEN／回归输出。运行容器仅绑定知识／数据卷，没有挂载源码，当前改动尚未构建生效；产品资料、PRD、STEP定义未改。

**当前恢复**：M2／STEP-CHK-05 IN_PROGRESS；原改写返回点把整轮其他就绪项一并停止，下一步在原次数／共享预算内按局部缺口缩减范围并形成新有效Query，保留整体组，禁止第三次改写或复用含暂缓项的旧Query。06及其后尚未完成，最近回答／正则生成交接问题由06继续处理，不因本步通过宣称完整链路修复。

### 2026-10-09 M2／STEP-CHK-05 执行证据与恢复点

**结果**：DONE（源码和受控回归范围）。原唯一`Pipeline.rewrite`／`parse_rewrite_v3`入口保留，输出升级`rewrite-v4`；必需schema_version和query_task_ids，ready必须准确覆盖当前可执行ID，needs_context保持空Query及合法缺口。历史缺口携带完整原始来源、用途、目标、required_scope，并核对实际当前原句／合法承接来源，不能默认历史前提。`apply_rewrite_gaps`保留独立项、原约束与整体组，缺口只作用关联任务；范围缩减本身可触发原共享预算内一次再改写，不要求先恢复历史。第二次仍缺口、无有效变化或预算耗尽时不第三次／不复用旧Query，记录未形成有效Query的实际未执行原因；第二次调用失败按系统异常收口。

| 原完成标志 | 本次证据与限制 |
|---|---|
| 正常／异常／边界 | 7项新局部／v4协议断言，6项新TestClient编排断言：无新历史的范围缩减、未知关联异常、第二次失败异常、两次耗尽后剩余独立项未执行、零步预算、整体组不拆单方；原同执行历史恢复回归保留，模型2步+再改写1步共享计数不归零 |
| 协议／依赖／来源 | 03／04已DONE；[05增量](execution/contract-drafts/STEP-CHK-05-协议草稿.md)定稿，Schema／默认Prompt／解析器／回流及测试fixture成套；旧输出缺新字段拒绝，15负责已持久化包升级 |
| 不外溢／必要同步 | 不重跑Router、不新增模型职责／纠偏／检索；至多两次原改写，沿原step及截止预算。原始用户输入在再改写单独标作来源事实，当前任务是缩小后的执行清单，06进一步统一检索／生成／检查／修正 |
| §7回传 | 当前唯一记录中保留结果／环境／文件／证据及恢复位置；正式契约／运行环境尚未生效 |

**验证**：02同环境和异步执行器，新增`tests/test_rewrite_scope.py`，共六个相关文件；[本次回归](execution/evidence/M2/STEP-05-回归.txt)`305 passed, 6 warnings`，零跳过。[编排RED](execution/evidence/M2/STEP-05-编排-RED.txt)4失败；[编排GREEN](execution/evidence/M2/STEP-05-编排-GREEN.txt)6通过，证明原整轮停止、异常归为澄清和缺有效Query时停止所有独立项的路径被改造。局部RED为新增模块不存在，局部GREEN7通过。没有真实模型／SQL／浏览器证据，不据此报告完整业务回答通过。

**文件**：新增`app/rewrite_scope.py`、`tests/test_rewrite_scope.py`；修改`app/main.py`、`app/pipeline.py`、`app/tasks.py`、`app/history_binding.py`、`app/settings.py`及M5/M6相关fixture。05协议增量和RED／GREEN／回归输出。`git diff --check`限定本轮后端路径通过；PRD摘要仍`3b881f10d1322bd5e744fa32e7437d1c10db7a6ea82e735cbef2e710139a4de0`，STEP排除§7后的定义与冻结原稿逐字相同，未修改范围及用户已有文档改动。

**当前恢复**：M2／STEP-CHK-06 IN_PROGRESS；需要删除生成交接的词表式正则和核验取最新回答，并将原句+Query拼接、生成、证据检查／一次修正都转为同一有效任务范围，原用户原句另作事实。07／11及08～18仍未完成；源码未构建到运行容器。

### 2026-10-09 M2／STEP-CHK-06 执行证据与恢复点

**结果**：DONE（源码及受控消费者／TestClient回归范围）。移除`_AVOID_REPEAT_RE`和最近Assistant目标推断；历史用途只取当前可执行任务的已绑定真实消息／执行／版本／原文范围。普通表达保持约束；当前核验与历史核验分别交接。`effective-input-v1`统一改写、原句+Query检索、生成、检查和一次修正的当前目标，原始用户输入单独作为来源事实；暂缓项仅说明原因，不再次执行。原数字核对继续只取原句数字作为事实依据，不恢复原句任务。最终消费前重新核对边界／身份，范围或历史改变而旧Query不一致时无检索／生成，按系统交接异常收口。

**证据**：新增`tests/test_effective_input.py`10项消费者／交接断言，`tests/test_history_binding.py`先读账在后续Recall中的保留及清空复核断言，M5主流程7项（四种表达＋无关历史、部分范围到检查／修正、当前目标、改写后实际清空）。[本次回归](execution/evidence/M2/STEP-06-回归.txt)为`323 passed, 6 warnings`，零跳过；新增逻辑RED显示原正则／最近回答8项失败、消费者作用域1项失败、先读历史被后轮结果丢弃1项失败。升级旧协议fixture为明确真实目标身份，保留原文到达、两次检查一次修正、无检索等原断言。新回归发现已恢复候选状态被绑定覆盖，修复后保留真实候选待澄清。受控模型／内存／TestClient不代替真实模型、SQL、浏览器，联合业务语义仍待18。

**契约／依赖／边界**：02／04／05完成；[06增量](execution/contract-drafts/STEP-CHK-06-协议草稿.md)记录用途、当前／旧目标、多目标交接、原文范围和有效输入；不增加模型、循环或检索／知识算法，不扩权限，原一次修正及c_gen身份不变。当前临时payload尚未持久化，07负责最小事实，11负责可读详情；正式契约待M5整合。

**文件与验证限制**：新增`app/effective_input.py`和对应测试；修改`main.py`、`pipeline.py`、`evidence.py`、`history_binding.py`、`rewrite_scope.py`、`tasks.py`、`settings.py`及旧fixture；06草稿及RED／GREEN／回归输出。`git diff --check`本轮后端路径通过。源码未构建到现有容器，运行包、知识索引和正式契约未改。§7为唯一进度。

**当前恢复**：M2／STEP-CHK-07 IN_PROGRESS。定稿Runtime JSON字段及旧库补列／新库DDL，用实际独立SQL库验证读取和终态保存；不写现有业务数据卷。07／11及08～18仍未完成。

### 2026-10-09 M2／STEP-CHK-07 执行证据与恢复点

**结果**：DONE（最小事实源码、受控编排与独立真实SQL范围）。`TaskFacts`保存原Router／原TaskPrep短事实、确定性复核变化和终态；按实际消费者记录范围、就绪／实际交付区别、必要gap／依赖／整体组、用途声明来源、目标及实际消息／执行／回合／版本／原文范围。历史正文不复制进该字段，原句沿既有消息事实保存，不进入L1私有推理。未进入生成、检查失败／异常和失败终态不把ready算完成；原初判不可变。超时按实际已到达范围留下失败事实。

**G05存储定稿**：`qa_rounds.task_check JSON NULL`、`task-check-v1`；沿`LogStore`Runtime白名单／JSON解码／`ensure_runtime_columns`，与`init.sql`新库一致。旧记录NULL不补造。最终事实与终态同句UPDATE；失败时Runtime仍partial，即使既有字段fallback或消息保存成功，也不宣称最终事实已保存。11继续现有详情可读展示，正式契约待M5整合。[07增量](execution/contract-drafts/STEP-CHK-07-协议草稿.md)已同步。

**验证**：新增4项最小事实断言和3项实际TestClient编排（改写后初判／最终范围分开、最终写失败但消息保存、检查未通过无任务完成）；[受控回归](execution/evidence/M2/STEP-07-回归.txt)`241 passed, 6 warnings`，零跳过，覆盖任务事实、M5／M6和原M2执行版本／保存回归。RED为新增模块不存在，GREEN4通过。相关06未受影响消费者结果复用其323项证据。

[真实SQL脚本](execution/evidence/M2/verify_task_sql.py)使用本任务新建`hayyo-chk07-mysql`，MySQL8.4镜像`sha256:c831a0f11348d402b43d77453e17d770be2eef356615a2823fe0f5a0d6c8b9af`，本机18772端口、无业务卷；[结果](execution/evidence/M2/STEP-07-SQL验证结果.json)`PASS / 67 assertions`。实际执行新建DDL、旧表补列和重复迁移，核对全部Runtime列类型与NULL，旧行未知；生产LogStore对象重读JSON、真实终态UPDATE、触发器故意拒绝最终事实导致局部保存；真实当前编排在两种库内分别成功／失败，消息与Runtime保存分开。模型响应及消息仓库为隔离受控／内存，未冒充真实模型或业务消息SQL验收；07的真实LogStore路径和终态已验证。容器仍暂留供本批页面／后续SQL验收，清理仅本任务对象，不改现有业务卷。

**文件／边界**：新增`app/task_facts.py`、`tests/test_task_facts.py`、SQL验证脚本／结果；修改`main.py`、`logs.py`、`sql/init.sql`及M5测试。`git diff --check`通过，PRD摘要及排除§7的STEP定义逐字保持；未改索引、预算、权限、消息生命周期或Prompt运行配置。现有业务容器仍冻结基线源码，当前实现只在验证进程运行。

**当前恢复**：M2／STEP-CHK-11 IN_PROGRESS；沿现有exec_view和detailFromRow组织最终任务／未完成原因及历史身份，核对旧未知、失败、窄屏与正文独立鉴权。11／08～18未完成，M2闸门未通过。

状态只使用 `NOT_STARTED / IN_PROGRESS / DONE / BLOCKED`；reviewed/provisional是文档及工程前提标记，不是执行状态。本文已完成STEP复审；相关工程门仍须先核查闭合，另按执行授权进入计划。

### 2026-10-09 M2／STEP-CHK-11 与里程碑闸门

**本次改动**：exec_view沿既有七组展示初判、最终任务/必要gap/依赖、当前/实际旧目标、任务完成原因和消费者范围；旧行与缺终态保持未知。实际历史引用集合加入消息/原问句身份，正文独立权限。admin.js为详情/工作区异步响应加身份校对，读取失败局部反馈；admin.css保证长ID窄屏按钮随文字撑开。

**验证**：[最新GREEN](execution/evidence/M2/STEP-11-GREEN.txt)5 passed、[后台回归](execution/evidence/M2/STEP-11-后端回归.txt)51 passed、[前端回归](execution/evidence/M2/STEP-11-前端回归.txt)8 passed；[实际浏览器](execution/evidence/M2/STEP-11-浏览器验证.json)在当前源码+独立API/真实MySQL+合成布局fixture上核对部分完成、仅初判、旧未知、指定原文成功、撤销后实际403与390x844无溢出。读取不会重放执行；无模型业务验收推定。

**闸门**：执行证据`GATE_EVIDENCE_READY`齐备，02/03/04/05/06/07/11正常/异常/边界、对应G05协议及SQL载体、事实与可读展示均有证据，判定M2 PASS。[M2临时契约](execution/contract-drafts/M2-临时契约.md)汇总有效增量，正式契约仍NOT_STARTED。运行业务容器未改；隔离18773已停止，18772任务自有临时MySQL保留供M3新旧库验证。PRD与STEP定义保持原字节，用户已有改动保留。

**当前恢复**：M3／STEP-CHK-08 IN_PROGRESS。G02实际配置DeepSeek普通/流式探测成功，响应模型deepseek-flash、usage输入8/输出1/总9，流式无正文usage帧及DONE已收到；见M3探测。09～10／12～18仍未完成，全部完成须M5联合验收及正式契约验证。

### 2026-10-09 M3／STEP-CHK-08 执行证据与恢复点

**源码**：ModelClients真实HTTP边界新增llm_usage.Attempt/observe_requests，普通/流式兼容正文接口；供应商usage-only帧先采统计再判断正文，stream_options请求结束统计。原thinking兼容回退仍最多两次HTTP，每次独立request_id；失败响应和SSE供应商错误保留usage，超时/取消/迭代关闭保留已有值；缺字段为null及原因，不估算total，不把缓存明细重复加入总量。无Key/派发前无请求则无记录；观察回调异常不改正文结果。

**证据**：[网关探测](execution/evidence/M3/STEP-08-实际网关探测.json)和[新客户端实测](execution/evidence/M3/STEP-08-实际客户端验证.json)实际官方配置DeepSeek普通/流式返回三项及模型身份，流式DONE与无正文统计帧有效；[GREEN](execution/evidence/M3/STEP-08-GREEN.txt)11 passed（普通、终帧、两次回退、带usage失败、未知/0/无效值、timeout/cancel/迭代关闭、sink失败、SSE错误），[相关回归](execution/evidence/M3/STEP-08-回归.txt)194 passed。相关回归执行在最后新增SSE错误分支前，最后分支由新增失败反例→修复→11项通过核对，不重跑未影响链路。实测不传业务资料、不写业务库；沙箱默认网络ConnectError后授权执行同一公开OK探测成功，无自动批准拒绝。

**协议/G02**：[08增量](execution/contract-drafts/STEP-CHK-08-协议草稿.md)已定稿。G02由本期真实普通/流式观测闭合；持久化/归属和页面仍待09～14，Prompt兼容及联合业务仍待15～18。当前恢复M3／09 IN_PROGRESS，正式契约未整合，业务容器未改。

### 2026-10-09 M3／STEP-CHK-09 执行证据与恢复点

**源码/协议**：[09增量](execution/contract-drafts/STEP-CHK-09-协议草稿.md)定稿，RequestLedger接入_ask_flow真实HTTP观察上下文，按request_id幂等保存步骤/任务集合及共享关系，原问句/执行/会话身份，受理时包ID/整包SHA/实际Prompt SHA/Schema身份。准备阶段在合法TaskPrep后关联实际初始任务集合，生成/检查/修正沿各次有效输入；刷新独立执行。config_package_id不再被白名单丢弃，新增config_binding/llm_requests贯穿初始生产写入、补存、终态、新DDL/旧补列/解码。

**验证**：[专用GREEN](execution/evidence/M3/STEP-09-GREEN.txt)7 passed，含同版编排+真实ModelClients受控HTTP的范围缩小/刷新、失败无保存Assistant、取消保留请求且无重启；[相关回归](execution/evidence/M3/STEP-09-回归.txt)211 passed，原异步断言实际执行。最后补齐plain-text/clarification Schema身份后复核7项及SQL，不重跑未受影响旧断言。[真实SQL](execution/evidence/M3/STEP-09-SQL验证结果.json)71项通过：新旧全列一致/幂等补列、旧NULL、生产初始JSON/ID与重开、共享请求幂等、原包不随后来编辑回填、终态SQL触发拒绝后已知量/partial仍留存、实际源删除及晚到不复活、同版编排+ModelClients受控HTTP+生产LogStore联合读写。71项不代表供应商业务模型通过；实际供应商usage见08证据。

**生命周期/限制**：请求嵌入源qa_rounds，既有purge删除自动覆盖，保存前检查屏障且关闭后拒绝晚到；本次仅任务自有18772临时数据库，无业务卷写入。观察/终态保存失败显示已知下限，缺失值不补0，旧绑定不填当前配置。正式契约未整合；当前10 IN_PROGRESS，同域聚合、查询与下钻待验证，12～18仍未完成。

### 2026-10-09 M3／STEP-CHK-10 执行证据与恢复点

**增量**：[10协议](execution/contract-drafts/STEP-CHK-10-协议草稿.md)及对应G05/G06定稿。新增只读GET /api/kb/rounds/usage沿问答明细权限，按同一会话/原问句/执行筛选/时间/截止从生产LogStore.usage_rows取得完整来源执行，返回可复用query/cutoff、稳定执行/请求身份、实际归属、三项已知小计及各字段覆盖；执行详情增加actual_usage。稳定请求ID先校验再去重，冲突/未知归属不混为可靠量；失败、取消和无保存回答均按源身份保留，共享引用只计一次，真实重发各计一次；total不推算，缓存不另加，生产查询不跨测试域。

**证据**：[SQL对象对账](execution/evidence/M3/STEP-10-SQL对象对账.json)43項实际MySQL+LogStore+MysqlConvRepo断言：冻结执行/请求ID及逐对象步骤/任务/actual字段、等数量等总量错ID拒绝、原问句/刷新/状态/搜索/时间/截止、purge屏障在物理清理前排除保留源行、真实SQL读失败抛错。用量/请求为冻结受控fixture，不推定真实模型业务通过。[GREEN](execution/evidence/M3/STEP-10-GREEN.txt)6 passed，[相关回归](execution/evidence/M3/STEP-10-回归.txt)68 passed。最后增强非法请求身份/任务集合类型校验后复核6项；固定SQL正例满足新检查，查询SQL与冻结有效输入未变，复用43项有效结果。

**生命周期复核**：新查询显式503，不将读失败当空；目标执行和历史正文重查既有purge屏障。新增正文屏障反例证明已purged但清理未结束时原context入口会返回200；本步按CHK-AC21下钻生命周期要求补齐拒绝，反例修复后回归68项通过。问答/对话审计独立鉴权、撤销下一请求生效，读取未派发模型，隐藏/清空管理读取与用户Memory分开。没有修改业务库、权限或运行配置。

**当前恢复**：12 IN_PROGRESS，沿现有详情消费服务端actual_usage，不在DOM重算；13/14和M4/M5未完成，M3闸门待页面端到端证据。正式契约未整合、运行容器未改。

### 2026-10-09 M3／STEP-CHK-12 执行证据与恢复点

**结果**：DONE。现有七组详情后展示actual_usage服务端小计，子问题→逻辑步骤→每次真实请求；共享请求保持相同ID/全部任务/整次量，准备引用不冒充任务执行。供应商三项/0/未知、模型、回退/失败/取消、流式结束、内部修正、Prompt/Schema/受理包身份均可读，旧记录不填当前配置，不展开Prompt正文。12不另加API请求、不从DOM重算。

**验证**：[前端GREEN](execution/evidence/M3/STEP-12-GREEN.txt)10 passed，含安全转义、共享多引用与server小计、实际0/未知及无正文；[真实浏览器](execution/evidence/M3/STEP-12-浏览器验证.json)当前源码API+任务自有MySQL合成持久记录，完整68/12/80及8请求、回退/repair、刷新新exec、取消下限、旧未知及390x844长ID无溢出。配置冻结复用09 SQL/专用证据，不将本次布局fixture称为真实供应商业务或真正发布验收。

**发现/修复**：浏览器发现相同时间精度按随机ID排序会反转回退次序；新增查询反例RED（1失败6通过），按已保存HTTP顺序稳定排序后[GREEN](execution/evidence/M3/STEP-12-同时间请求顺序GREEN.txt)7 passed，实际浏览器再次核对失败→成功。去重/量/范围SQL未改变，10对象级SQL证据仍适用。

**契约/恢复**：[12增量](execution/contract-drafts/STEP-CHK-12-协议草稿.md)定稿；09/10直接依赖及对应发现门已闭合。M3／13 IN_PROGRESS；14～18未完成，M3闸门待问句/会话/概览链路。隔离18773仍用于后续页面验证，业务容器及正式契约未改。

### 2026-10-09 M3／STEP-CHK-13 执行证据与恢复点

**结果/协议**：DONE。[13增量](execution/contract-drafts/STEP-CHK-13-协议草稿.md)定稿。会话详情使用同截止源执行，按逻辑回合+原问句消息身份绑定actual_usage与executions，失败/取消/未保存Assistant可见；版本入口保持自身exec。原关系缺失保持未知，查询失败局部说明，未以版本拼总量。原会话内打开目标，加载、独立鉴权及错误、返回保留原会话筛选/分页/选定版本/用量截止；返回重新鉴权，异步切换隔离。

**本次验证**：[后端](execution/evidence/M3/STEP-13-后端GREEN.txt)51 passed，含精确5执行/5请求、同截止、失败/取消/无答案、错原问句身份不绑定、目标授权/撤销、源失败与旧未知、隐藏可审计/实际purge后404、只读无执行任务；刷新fixture用真实v2及采用接口修正后[专用](execution/evidence/M3/STEP-13-版本GREEN.txt)2 passed。[前端](execution/evidence/M3/STEP-13-前端GREEN.txt)12 passed，含旧版本固定、无虚构答案、loading/旧异步丢弃/同截止返回/目标错误。

**浏览器/限制**：[本次证据](execution/evidence/M3/STEP-13-浏览器验证.json)使用源码API+任务自有SQL合成5执行/13请求（问句下限92/16/100）+2真实消息表版本，选择v1仍保留v2采用标记；实际延迟加载、503、404、撤权403、用量源失败分别展示并可返回。错误/延迟为隔离控制；非生产数据/真实模型业务验收。先前fixture直接append产生两个v1，已按既有版本规则修正，不修改版本生产规则。

**恢复**：M3／14 IN_PROGRESS；15～18及正式契约未完成。现有业务容器不生效本轮源码；隔离服务18773保留作14读取链路验证，任务自有18772仍运行。

### 2026-10-09 M3／STEP-CHK-14 与里程碑闸门

**结果/协议**：DONE。[14增量](execution/contract-drafts/STEP-CHK-14-协议草稿.md)定稿，既有会话详情实际汇总包含同截止全部源执行；概览仅白名单聚合，无账号/执行/请求ID或正文。实际token、原调用次数/毫秒/估算单位独立，测试域只取独立TestBook持久事实，旧记录未知。生产GET /rounds/usage仍问答明细；测试GET /admin/test-runs/usage仍既有调试/配置与Prompt查看、测试本人/来源权限；统计授权不赋正文权。原工作区列表/目标加载、错误、重新读取、返回保留原域/时间/筛选/截止/分页及版本选择，返回重新查询与鉴权，无模型重放/自动恢复。

**身份级实测**：[SQL/API](execution/evidence/M3/STEP-14-SQL-API对象对账.json)25项：冻结7个源执行/13个请求先比稳定ID，再比每请求步骤/任务集合/三项实际值及缺失，失败/取消/无答案不漏；概览与会话/问句对应同一截止，92/16/100为下限。等数量等量错ID反例被冻结身份预期拒绝；追加共享同ID不重复累计，thinking两请求及真重发各保留；测试独立9/1/10不加估算55。仅本次任务MySQL合成事实，反例SQL修改已恢复。

**回归与页面**：[相关后端](execution/evidence/M3/STEP-14-回归.txt)67 passed，[前端](execution/evidence/M3/STEP-14-前端GREEN.txt)15 passed；同会话刷新的旧用量响应原会覆盖新详情，新增RED反例后清除旧view令牌修复。测试来源撤销先读取TestBook.get的既有撤销结果，execution_facts随副本清除；专用RED撤销后原仍返回请求，新[GREEN](execution/evidence/M3/STEP-14-来源撤销GREEN.txt)3 passed。最后两条守卫由专用断言验证，正常SQL/页面及已有67项覆盖未受影响，复用有效结果。浏览器[证据](execution/evidence/M3/STEP-14-浏览器验证.json)覆盖延迟/503/404/403、受控空结果/旧未知/覆盖不足、原截止返回、会话账号筛选+v1选定/v2采用保持、测试域及独立估算、桌面与390x844长按钮自动换行。这些是源码/隔离真实SQL及合成持久记录，非真实供应商业务验收。

**M3门**：08/09/10/12/13/14原完成标志、技术正常/异常/边界、G02实测及对应G05/G06增量、页面同口径完整链证据齐备；GATE_EVIDENCE_READY，判定M3 PASS（源码与隔离读取能力）。[M3临时契约](execution/contract-drafts/M3-临时契约.md)映射全部增量；正式契约仍未整合。校正13记录的请求个数为13（此前说明写12；SQL/实际身份未变），保留真实验证范围。

**当前恢复**：M4／15 IN_PROGRESS，先核查G03及现有真实持久化运行包、候选迁移/旧包回退与新Prompt/解析兼容。16～18/最终同版模型各3次/正式契约均未完成。18773页面验收已停止；任务自有18772仍供后续SQL，业务服务、运行配置与知识索引未修改。

### 2026-10-09 M4／STEP-CHK-15 执行证据与恢复点

**结果**：DONE（兼容路径/候选范围）。G03通过既有服务进程HTTP GET配置及容器文件盘点闭合：当前pkg-base/rev0、无职责定制、无草稿/历史包；凭据只在容器内用于本机登录读取并注销，没有输出密钥，没有配置/索引/业务写入。旧默认职责正文来自实际published_prompts，未把工作区默认当作正在生效。详见[运行清单](execution/evidence/M4/G03-运行与包清单.json)。

| 原完成标志 | 证据与限制 |
|---|---|
| 正常/异常/边界 | 定制旧正文前缀及未受影响正文原样保留；副本候选保存/重开、候选回退、后来发布/刷新受理身份独立、旧NULL不回填；缺必需历史/query_task字段解析拒绝，协议版本/文本/消费者失配拒绝，无配置激活；8项专用断言通过 |
| 工程门/直接依赖/字段定稿 | 02/06/09均DONE，严格解析及有效输入/实际绑定契约复用；G03真实库存和显式兼容路径闭合；候选整包与代码SHA已产出，供16消费；静态配套不宣称实际语义合格 |
| 边界及必要同步 | 只扩受影响职责协议；默认文本保存为精确候选，定制正文保留，旧事实不补；原权限/预算/原子保存/Generate未接入保持；[协议增量](execution/contract-drafts/STEP-CHK-15-协议草稿.md)已同步 |
| §7回传 | 本节唯一记录，8项专用、102项相关回归；真实模型16、门禁17、联合18未完成 |

**验证**：Python3.9.6/pytest8.3.5及原异步执行器；[RED](execution/evidence/M4/STEP-15-RED.txt)为7失败1通过；[GREEN](execution/evidence/M4/STEP-15-GREEN.txt)8通过；[相关回归](execution/evidence/M4/STEP-15-回归.txt)102通过，涵盖既有配置/测试REST、TaskPrep/Rewrite和实际请求账。最后消费者版本常量只替换原同值声明，8项专用再运行通过；不重复无关回归。候选在/private/tmp/chk15-candidate隔离ConfigStore保存/重开，运行服务未发布/回退/重启。

**文件**：app/prompt_compatibility.py、config_store.py、request_ledger.py、history_binding.py，tests/test_prompt_compatibility.py；M4候选/库存/验证/输出及15协议草稿。候选对应旧正文与新完整结构声明实际配套，不以关键词保存等同完整Schema验证。严格解析器既有任务/Query关联断言仍通过。

**恢复**：STEP-CHK-16 IN_PROGRESS；消费已生成候选，接入隔离实际请求事实、步骤、部分持久及比较展示。M4未通过；16/17/18、正式契约整合未完成。现有服务仍运行基线代码/包。


### 2026-10-10 M4／STEP-CHK-16 执行证据与恢复点

**结果**：DONE（源码与隔离验收）。沿生产编排及实际ModelClients边界记录测试步骤/任务/请求/受理配置，独立TestBook逐次原子保存；实际token和估算分列，来源撤销屏障阻止在途副本恢复，取消/超时保留已知量与未知覆盖；新增获权取消接口及可读比较。[16协议增量](execution/contract-drafts/STEP-CHK-16-协议草稿.md)定稿，06/08/09/15直接依赖均已DONE。

| 原完成标志 | 本次证据与限制 |
|---|---|
| 正常/异常/边界 | [真实隔离结果](execution/evidence/M4/STEP-16-真实隔离测试.json)4组职责/整链路均done且结构通过，共8次真实LLM请求；整链路5次完整5633/365/5998 token，业务检查通过、T1完成；原子重开事实一致。另有受控HTTP超时/取消、来源在途撤销、保存失败、排队取消和取消接口本人/权限/404边界，页面重开/比较/撤权及390x844验证 |
| 字段/契约/依赖 | 真实候选来自15同整包；实际执行关系/test域持久化与API/view定稿；原预算不变，未扩大Memory或新增模型流程；真实供应商与受控页面证据分开 |
| 范围与必要同步 | 真实调用仅用户明确批准的职责Prompt/公开合成输入及既定DashScope工具，无业务PRD/真实用户消息；未发布生产或写业务存储。出处ID数字误判导致实际链路失败，保留[修复前报告](execution/evidence/M4/STEP-16-出处修复前真实结果.json)，以实际chunk身份精确剔除修复，数字业务断言不弱化；页面部分回答标签修正 |
| §7回传 | 本节与[浏览器报告](execution/evidence/M4/STEP-16-浏览器验证.json)回传实际环境、限制与恢复；没有第二进度源 |

**验证**：同Python3.9.6/pytest8.3.5原异步执行器。[出处修复相关回归](execution/evidence/M4/STEP-16-出处修复回归.txt)198 passed；最后[部分保存/来源/取消GREEN](execution/evidence/M4/STEP-16-来源保存取消GREEN.txt)8 passed、[取消API](execution/evidence/M4/STEP-16-取消API验证.txt)1 passed；[前端](execution/evidence/M4/STEP-16-前端GREEN.txt)20 passed。引用数字RED为3失败3通过；前端部分回答RED为1失败19通过，修复后通过。此前误把来源撤销失败输出复制为GREEN，已另存原RED并以真实8通过替换，不把失败当通过。

**页面/环境**：源码API+隔离MySQL8.4/18772与18773、合成记录、受控HTTP响应；整链路5个LLM请求60 token与2个工具调用/估算独立，T1完成/T2待补条件；取消2个请求保留12已知/1未知，读取与比较不重放；撤权清除详情；窄屏375=scrollWidth375。此类fixture用量不作为真实发布资格。真实4组另在隔离ConfigStore/TestBook执行，工具调用为真实DashScope，事实可重开。临时服务曾停止，10日恢复为新fixture库；历史09日真实供应商记录前提仍有效，无无故重放。

**文件/恢复**：app/admin_test_runtime.py、test_runs.py、main.py、util.py、evidence.py、pipeline.py；kb-admin/admin.js/index.html及相关测试；16协议和M4证据。15记录原误置§8末尾，已移回唯一§7；按M1冻结摘要核对排除§7后定义仍完全一致。STEP-CHK-17 IN_PROGRESS；18/完整各三次业务矩阵及正式契约未完成，现行服务仍基线代码/包。隔离服务暂用于后续门禁页面验证。

### 2026-10-10 M4／STEP-CHK-17 与里程碑闸门

**结果**：DONE（源码、真实隔离门禁和页面）。关键用例冻结材料/输入/断言版本，服务端严格解析或使用已保存任务事实核验五类本期协议；门禁核对精确整数修订/全包/受理/实际HTTP及预算、来源有效性。真实职责来自请求，阶段事件不顶替LLM尝试。配置回退必须先恢复目标草稿并测试同修订；原子写失败/修订冲突不切包，同操作号重复不重写，在途绑定不混新包。

| 完成标志 | 证据 |
|---|---|
| 正常/异常/边界 | [R2真实关键结果](execution/evidence/M4/STEP-17-真实关键测试.json)五类通过；[真实原子发布/回退](execution/evidence/M4/STEP-17-真实原子发布回退.json)在隔离目录完成rev2/3/4资格、文件失败保留、重试、冲突和准备后回退，10次新增关键运行共30个LLM实际请求；当前更严格门禁对原保存证据只读复核通过。84项相关后端、20项前端通过，含伪passed、材料/来源变化、缺HTTP/重复身份/错Schema/预算和客户端职责标记反例 |
| 发现门/来源 | 15 R1真实历史用例未绑定旧版本，保留[R1失败](execution/evidence/M4/STEP-17-R1-真实关键失败.json)；15追加Recall message_id/version_no读取与message_ids交接，保留正文形成[R2候选](execution/evidence/M4/STEP-15-R2-候选整包.json)，经用户明确R2发送授权后五例全部通过。第一次R2门禁把源码默认当旧包导致Repair缺口，保留[环境错误报告](execution/evidence/M4/STEP-17-R2-源默认误作基线.json)，未削弱职责断言 |
| 页面/隔离 | [实际页面证据](execution/evidence/M4/STEP-17-浏览器验证.json)：两段固定材料保存、选用只读、运行仍保持同材料/版本；受控HTTP断言达到但模拟不能获得发布资格；审阅精确rev后发布明确拒绝，生效pkg-base保持。实际供应商结果与受控页面不混判 |
| 必要同步/边界 | [17协议](execution/contract-drafts/STEP-CHK-17-协议草稿.md)、[M4临时契约](execution/contract-drafts/M4-临时契约.md)及15 R2增量同步；无生产配置、会话、索引、模型权限或部署切换 |

环境错误真实文件为 [STEP-17-R2-源默认误作基线](execution/evidence/M4/STEP-17-R2-源默认误作基线.json)。修正只读比较基线为G03实际published_prompts并对照候选origin的全部旧Prompt SHA，候选rev2与五次模型输入/结果未改变；重开门禁通过。

**M4判定**：15成套兼容（含R2）、16隔离实际事实、17精确修订门禁及原子回退的原完成标志已覆盖；`GATE_EVIDENCE_READY → M4 PASS`。源码/页面本地隔离验证，业务服务仍为基线代码/包。正式契约 `NOT_STARTED`，等待M5后按原结构整合；不将M4通过当作全部功能完成。

**恢复**：STEP-CHK-18 IN_PROGRESS。用户已明确批准STEP-18冻结业务资料至既定DeepSeek/DashScope，范围见M5/STEP-18-外发范围清单.json；140个适用真实模型输入各基线/修复3次，共840次。故障/指定输出的H子例另做确定性注入，不称为纯真实模型样本。隔离知识向量盘点与M1全部346块身份一致；基线38份源码摘要一致。完整业务答案、联合后台取证和最终契约尚未完成。


### STEP-CHK-18 R3结算与R4待授权（2026-10-10）

**当前事实**：原冻结140个适用输入的基线/R2/R3各3次均已完成，共1260份运行观察；R2发现B02承接多问的来源引用拼接，严格连续原文校验正确拒绝。只在候选TaskPrep尾部新增连续引用示例，形成`M5/STEP-18-R3-候选整包.json`，其余职责Prompt、源码、模型参数和知识不变。用户明确批准R3范围后单独重跑修复420次，保留R2失败且复用条件未变的基线。R3五个公开合成精确修订关键用例实际模型通过（15个LLM请求），重开TestBook门禁通过；这不替代完整业务矩阵。

**联合后台证据**：本次434项后端回归通过，零跳过；旧回退测试改为核对原有自定义Router字节及全部职责可见正文，而非把默认Prompt误期望成空对象。实际源API/任务自有MySQL共27项对象对账通过，先校验7个执行及13个请求身份，再核对92/16/100已知量及partial覆盖。另一次真实DeepSeek普通/SSE与DashScope调用经生产`_ask_flow/LogStore`写入任务自有SQL，35项请求UUID/供应商ID/步骤/任务/包/usage重开与反例对账通过；这是一条额外运行，不能推定140个业务答案全通过。

**页面取证**：M5实际浏览器保存概览→源执行→指定旧版本/问句→会话链、加载、读取失败、无数据、目标删除、权限变化与返回原范围的AX/截图。正常返回保留原截止/会话/旧v1选择，当前采用v2不变；403、读取失败、未知旧关系均未当作完整0。故障控制与私有fixture权限已恢复。源事实属于受控SQLfixture，页面不冒充真实模型全矩阵。

**未闭合问题**：R3业务矩阵仍有个别`verification_target`/`history_source_unproven`失败及旧澄清目标未读到原文；Check引用span异常亦单列。发现模型矩阵只恢复消息而未恢复冻结历史对应Runtime，因此旧澄清类型与跨轮partial承接的前提不完整，正在核对受影响两个fixture及实际工具动作。不得将这种验收fixture缺口或未定位异常直接归为范围外既有知识问题，不弱化来源断言。正式契约仍`NOT_STARTED`，STEP18/M5仍`IN_PROGRESS`。当前恢复：R3批准范围已结算，新增R4外发范围尚待用户答复；只有原验收满足后才结算和整合契约。


**R3结算证据**：[联合证据报告](execution/evidence/M5/STEP-18-R3-联合验收报告.md)分别列流程/业务/用量及原观察限制；[条件与请求对账](execution/evidence/M5/STEP-18-模型条件身份与实际请求对账.json)1260份输入/模型/配置/源码/原fixture一致，源执行/请求及可观察供应商事实无对账差异。基线91次generate_contract_fail；R2有11次来源引用、4次Check异常；R3对应B02的12次未再发生来源错误，但另有2次TaskPrep及3次Check异常，不算完整问答成功。原两个历史fixture未含Runtime，不能资格结算旧澄清和partial承接。已确认brief既有角色/积分口径压缩问题单列，不改业务标准。独立观察有解码/ID覆盖缺失，基线token仅已知下限；R2/R3实际源请求账完整，不能把缺独立观察当成供应商缺usage。26个需要故障/指定输出的H子例用确定性测试映射，非纯真实模型测试。

**R4候选与必要授权**：仅在R3正文尾部追加TaskPrep合法核验目标/承接来源、Recall准确旧版本读取/日历时间边界；其他Prompt和app源码保持，八项本地检查通过。新增[候选整包](execution/evidence/M5/STEP-18-R4-候选整包.json)、[Prompt增量](execution/evidence/M5/STEP-18-R4-Prompt增量.txt)、[合成Runtime补充fixture](execution/evidence/M5/STEP-18-历史Runtime补充fixture.json)与[诊断](execution/evidence/M5/STEP-18-R4-诊断与候选验证.json)均可审阅，发送尚未执行。已请求：R4固定版420次、两个完整fixture基线6次/R3诊断6次及公开关键门禁5次；其余138个输入仅复用条件未变基线。需要本次授权是因为用户此前批准的是R3精确Prompt/原fixture，不能推定覆盖新内容；不是重新确认同一发送范围。STEP18状态`BLOCKED`，M5未通过，正式契约仍`NOT_STARTED`。未发生产数据、未修改运行配置/知识索引，未部署/提交/发布。

**页面与环境恢复**：[本次15项浏览器取证](execution/evidence/M5/STEP-18-联合页面可观察验收.json)、[只读对象保持](execution/evidence/M5/STEP-18-页面读取无重放与对象保持.json)齐备，故障控制为空、fixture-reader权限已恢复。任务自有18772 MySQL及18773源页面fixture保留待后续恢复；业务服务未动。R4运行器与精确修订门禁脚本仅准备，等待用户答复再调用外部模型。§7保持唯一进度，开发记录不写未收口探索内容。

### STEP-CHK-18 R4授权与恢复（2026-10-10）

用户明确答复“批准上述 R4 发送范围”；此前仅因新增内容外发授权暂停的条件已解除，STEP18恢复为`IN_PROGRESS`。严格执行已列范围：R4修复版140×3=420次、补齐两个历史Runtime fixture的基线6次/R3诊断6次，以及5个公开合成关键门禁。其他138个输入复用条件未变的基线414次；不覆盖原始矩阵及失败记录。候选整包SHA-256 `09fa6c95969856c3539f4ca11b460825eabab37847c50b0b82c84acbfe79481a`，补充fixture SHA-256 `a971d6b1574c3f37e83c1162c9fab59ac4800da31cd59d8526216e4280074ac5`。冻结原历史消息、业务标准、应用源码和其他Prompt不改；正式契约等待M5验收，生产配置/索引不激活。


### STEP-CHK-18 R4结算、身份补齐与R5恢复（2026-10-10）

**当前状态**：STEP18 `BLOCKED`，M5联合验收未通过；当前阻塞不再是R4授权或fixture缺口。R4全部批准工作已执行：固定420次、完整历史Runtime前提基线6次/R3诊断6次及公开五关键门禁。随后本地核实Recall缺少实际L1身份，仅补足已提供的round/message/exec ID；原R4 Prompt字节不变，新增内容是同一批准合成历史事实、已由TaskPrep发送过的实际ID，不再次请求相同范围授权。55个有可读L1的输入各3次复验165次、同一精确R4公开五关键门禁复验；剩余85个输入的消息构造分支不变，复用255次，原全部记录保留。

**实现与验证**：本次只修改 `app/recall.py` 的 `_messages` 身份表构造，未修改模型判断/预算/权限/工具、Prompt/Schema或显式message_ids交接。源码SHA `68f7a0782830caefd3890b9131e96e53799519b78ff8c6e4a57b0db66768c58c`；47个app文件与165次运行冻结摘要一致。新增 `tests/test_recall_source_identity.py` 两项有效RED/GREEN，83项相关回归、20文件435项后端回归零跳过通过。[实际增量草稿](execution/contract-drafts/STEP-CHK-18-协议草稿.md)只记录真实实现，不代表正式契约生效。此前20项页面、SQL/API27项、真实模型HTTP→SQL35项、浏览器15项及只读对象保持证据按未受影响UI/查询/存储前提复用；旧页面进程不声称运行了新的Recall模型源码。

**条件与请求**：[最终对账](execution/evidence/M5/STEP-18-R4-条件身份与实际请求对账.json)完整420基线/420 R4/6 R3诊断，输入/恢复/模型/配置/各源码epoch及可用供应商字段无差异。完整基线复用414次加补充6次，不把复用量计为新增。新增597次矩阵/复验观察5651个HTTP（LLM3495/embed1701/rerank455），源LLM已知小计6939117/772532/7711649，1次HTTP520未知，不能报完整总量。两组公开门禁均PASS/TestBook重开通过，共30个源LLM请求；工具HTTP未独立观察。基线独立usage77次缺失/供应商ID573次缺失的含义分别保留。没有增加成本、延迟或质量比例门槛。

**未闭合与分类**：`H05-3`仍把唯一旧定义去重只当表达约束、history_requirements为空，虽然answered/Check pass，未交接正确旧原文，不满足AC04；基线同输入3次requires_history=true，范围内依赖声明退化必须修复。`H06-1/2`已实际read到准确第1版37字原文，但Recall连续输出同一read而不handoff；服务器有限去重/无进展正确收口，不算AC05正常成功。最终比较另有HTTP520 gen_fail及1次非法Check answer_span；拒绝正确、未采用草稿不算完整答案，Check触发频率归属仍待核实。已确认的派生brief角色/金额口径损失与旧数字校验局限单列；不能修改知识标准、放宽来源断言或加入②来消除失败。完整业务答案标准审阅尚未全部闭合，没有由终态分布推定正确率。[R4报告](execution/evidence/M5/STEP-18-R4-联合验收报告.md)及[逐记录诊断](execution/evidence/M5/STEP-18-R4-结算与阻塞诊断.json)保存原预期/实际/限制。

**R5可审阅候选**：仅追加TaskPrep“已定位旧对象仍声明用途”的公开合成对照和Recall“先核对已读，满足后handoff，未读到才read”指引；原正文及其他8职责不变，不增模型、自动放行、预算、Schema或语义纠偏模块。候选SHA `dc2be226ca13fb044fc0e44d98b6d0524f2ef35cb40147cb9b259ede1ec07b77`，[整包](execution/evidence/M5/STEP-18-R5-候选整包.json)、[增量](execution/evidence/M5/STEP-18-R5-Prompt增量.txt)、[7项本地校验](execution/evidence/M5/STEP-18-R5-本地候选验证.json)齐备。隔离运行器/关键门禁脚本已准备、语法通过，H05 dry-run零模型请求；**R5没有外发、没有真实模型改善结论**。拟修复140×3=420次及公开5关键门禁；420基线复核条件后复用。R4的精确Prompt授权未覆盖新增R5正文，等待新外发范围答复，未向外发送R5。

**恢复**：批准R5后先核对候选、现有47文件源码、冻结知识/原历史/Runtime补充摘要，再运行 `M5/run_r5_matrix.py`、`M5/verify_r5_protocol_gate.py`；独立保存 `model-runs-r5`，不覆盖旧失败、不重跑未受影响基线。若未批准，保留结果并停止外部调用。正式契约仍 `NOT_STARTED`，开发记录不把未通过M5写成交付。生产服务/包/索引未部署、未激活，未提交Git；任务自有18772/18773 fixture暂留，故障控制/reader权限已恢复。


### STEP-CHK-18 R5授权与恢复（2026-10-10）

用户明确答复“批准上述 R5 发送范围”，新增R5精确正文外发授权已解除，STEP18恢复为`IN_PROGRESS`。候选SHA `dc2be226ca13fb044fc0e44d98b6d0524f2ef35cb40147cb9b259ede1ec07b77`、现有47源码和Runtime补充摘要已核对不变。执行原批准140×3=420次固定版及5公开关键门禁；基线420次经逐例条件核对后复用。新的`model-runs-r5`独立保存；原R4的H05/H06失败不覆盖，M5仍未通过，正式契约未整合。没有新增模型/预算/Schema或生产激活。

### STEP-CHK-18 R5结算与R6窄Check候选（2026-10-10）

**本次结算**：R5已批准内容全部执行：140个冻结输入各3次共420次；5个公开关键门禁PASS、TestBook重开通过（15个实际LLM请求，26934/1606/28540 token）。合格基线420次逐记录条件核对后复用（原414+补齐Runtime前提6次），不计新增。输入/配置/模型/知识/历史/47源码及可用供应商字段无对账差异。2210项逐记录任务、实际历史全文身份及消费者范围断言通过；不以这些事实或Check pass推定全部业务答案正确。[R5报告](execution/evidence/M5/STEP-18-R5-联合验收报告.md)、[条件与实际请求](execution/evidence/M5/STEP-18-R5-条件身份与实际请求对账.json)、[剩余诊断](execution/evidence/M5/STEP-18-R5-结算与剩余诊断.json)已保存。

**历史修复结果**：H05三次均显式声明历史去重、交接指定v1全文；H06三次均使用准确v1并完成原文交接，未复现R4的连续重复read。旧澄清第二种方式、上一条核验和补齐上游各三次原目标正确，独立已交付VIP定义不默认重做。H05第2次后来Check异常，不算三次完整业务问答成功。原R4失败保留，R5不修改当前采用版本。

**用量及缺失**：R5矩阵实际3980个HTTP（LLM2518/embed1138/rerank324）；源LLM输入5180786/输出518531/总5699317，2518请求usage完整；2个独立响应无法连接ID/usage，其余可连接事实与源账一致。基线token仍为观察下限2530832/382409/2913241，供应商ID/usage独立观察缺失不补造值。平均主流程7848ms/基线7183ms仅报告事实，不解释为同答案成本差异。公开门禁工具HTTP未独立观察，分列。无新增质量比例/成本/延迟门槛。

**剩余与归属**：4次check_invalid：B01-all_sources-followup-2、B03-source_conflict-cleared-3、B05-all_sources-followup-3非法answer_span；H05-2有32项issues超过原12项上限。严格拒绝、未采用草稿不算答案、usage保留。三个首轮捕获输出同草稿在旧/新解析器重放均同样拒绝；B05修正草稿未独立留存，不假称完整同输入复放。旧Check/Generate正文相同，但不据此证明上下文变化没有影响失败频率、不直接归为范围外。发现旧Check示意JSON中pass/非空issues/空reason与原解析规则矛盾；这是已定位指令缺陷，尚非四次失败唯一原因的证明。完整420/420业务标准审阅和失败归属仍未闭合。已确认brief的付款人角色/金额损失、生成组合保守误判及旧数字检查局限单列；不改知识/标准、不增加②或宽泛数字豁免。

**R6具体候选与暂停位置**：仅追加Check合法pass/fail、连续答案原句、遗漏空span及既有最多12项指引；保留原正文和其他9职责，Schema/严格拒绝/预算/app源码/知识/历史不变。候选SHA `3b7f34c88640495ae46c78a36de336700e414d7216388c2d27aa00d220927369`，[整包](execution/evidence/M5/STEP-18-R6-候选整包.json)、[增量](execution/evidence/M5/STEP-18-R6-Prompt增量.txt)、[10项本地校验](execution/evidence/M5/STEP-18-R6-本地候选验证.json)可审阅；4个失败输入dry-run零模型请求。v6观察器仅增加Check/Repair消息与修正输出本地留证，不改变外发请求。R6尚未外发、无真实改善结论。新Check精确正文未包含在R5授权，已请求具体发送范围授权；这是新内容授权，不重复确认原R5内容。

**恢复**：批准后先核对候选/47源码/冻结条件，执行 `M5/run_r6_check_diagnostic.py` 四个失败输入各3次共12次（repeat101～103独立留存）及 `M5/verify_r6_protocol_gate.py` 5个公开门禁。只有针对性诊断无协议异常、原目标/任务范围保持且门禁通过，才运行 `M5/run_r6_matrix.py` 完整140×3=420次并复用合格基线。诊断未收敛则停止，不自动再改Prompt或启动整轮。新增旧Prompt以外正文不外发到获批前。当前STEP18 `BLOCKED`、M5未通过、正式契约 `NOT_STARTED`；开发记录不登记未收口M5为交付。生产服务/配置/索引未改、未部署/提交/发布；自有18772/18773 fixture保留，故障控制/reader权限恢复。

### STEP-CHK-18 R6授权恢复（2026-10-10）

用户明确答复“批准上述 R6 发送范围”，覆盖冻结R6 Check正文、此前批准的业务输入/合成历史Runtime/检索正文与受控冲突资料至既定DeepSeek/DashScope。候选SHA `3b7f34c88640495ae46c78a36de336700e414d7216388c2d27aa00d220927369`、47源码和Runtime补充身份重新核对一致。STEP18恢复 `IN_PROGRESS`：先执行四个失败输入各3次共12次和5个公开门禁；仅两者通过才执行140×3完整修复版。若任一不通过，停止且不自动继续修订Prompt。M5与正式契约尚未结算，生产配置/索引不激活。

**R6启动条件已满足**：12次针对性诊断全部通过TaskPrep合法、Check到达与解析、原历史目标和消费者排除断言；5个公开关键门禁PASS、TestBook重开通过，实际15个LLM请求（27708/1687/29395 token）。候选/47源码/观察器身份复核一致，按已批准条件启动420次完整修复版；这些局部通过不替代完整业务标准判定。

### STEP-CHK-18 R6结算与恢复位置（2026-10-10）

**批准范围已全部执行**：先四个原失败输入各3次共12次针对性诊断PASS，再5个公开关键门禁PASS/TestBook重开通过，满足用户明确条件后完成140×3=420次修复版；420份合格基线逐条件核对复用，不计新增。候选SHA `3b7f34c88640495ae46c78a36de336700e414d7216388c2d27aa00d220927369`、47源码、原输入/知识/历史Runtime/模型/Schema/预算及观察器身份保持，无条件或可用请求字段对账差异。R6只改冻结Check正文，其余9职责不变，未激活生产配置/索引。

**实际结果**：完整矩阵2198项流程事实断言，3份记录共6项失败（H06-2旧对象/版本、H11补齐上游2/3合法目标及下游继续）。另由业务逐事实审阅确认B05-all_sources-followup-1把“收货人呢”承接的拉新返利漏出任务goal/scope，采用答案也遗漏；属于范围内任务覆盖失败，不拿结构断言或Check pass替代完整业务正确。完整逐事实语义审阅未全部闭合。[R6报告](execution/evidence/M5/STEP-18-R6-联合验收报告.md)、[最终结算](execution/evidence/M5/STEP-18-R6-结算与剩余诊断.json)、[条件请求对账](execution/evidence/M5/STEP-18-R6-条件身份与实际请求对账.json)保留全部结果。

**协议及目标诊断**：4次Check异常为1次未闭合JSON（reason连续重复671次、输出8192token）、2次缺conflict（含一次修正后）、1次13个issues超12；同捕获消息/草稿旧新严格解析同拒绝，不弱化规则。两次H11 TaskPrep“核验”却target.none，严格拒绝且未检索生成。H06-2 TaskPrep将当前v2 message/exec ID配所需v1；Memory读出正确a1/v1且Recallhandoff，最终身份守卫拒绝矛盾目标，未成功交接，非R4重复read。H11/H06 TaskPrep请求摘要均与R5各自三次完全相同，异常在Check之前，不能归因于R6 Check修改；也不因此忽略本期失败。B05同一上游遗漏已见R5第3次（随后Check失败），不属于范围外既有知识质量。各原始记录/诊断均未覆盖。

**次数与用量**：完整矩阵3970HTTP（LLM2520/embed1129/rerank321），源LLM5358389/526155/5884544token且usage零缺失，3次独立ID/usage连接缺失保留；针对12次134HTTP（LLM79/embed43/rerank12），226593/28798/255391token，源及独立观察均完整。公开5门禁另15源LLM，27708/1687/29395token，工具HTTP未独立观察。本轮源LLM已知共5612690/556640/6169330token，不含复用基线。完整R6终态68answered/72partial/238insufficient/36conflict/6系统失败，平均8172ms；合格基线68/71/149/38/3clarify/91系统失败、平均7183ms，token只报原已知下限。终态分布不等于正确率，数字检查基线85/R6 143不作因果或新门槛。

**暂停与恢复**：STEP18 `BLOCKED`、17/18，M5未通过，正式契约 `NOT_STARTED`。按execute-approved-work“同一问题经过针对性修复仍重复出现，且根因或影响范围没有收敛”暂停自动Prompt修订/新整轮。恢复责任STEP02/15/18：先决定固定实际消息的旧/R6 Check对照与TaskPrep角色承接、查询/核验、旧版本身份的窄诊断边界；不自动添加模型控制、②、Schema豁免或下一Prompt候选。435后端、20UI、27SQL/API、35真实HTTP/SSE→SQL及15浏览器证据按未变前提复用；开发记录不登记未收口M5为交付，业务服务/生产配置/索引未改、未部署/提交/发布；自有18772/18773 fixture保留，故障控制为空、reader权限恢复。

**下一步决策材料**：[固定Check消息对照范围](execution/evidence/M5/STEP-18-R6-固定Check消息对照诊断范围.json)，SHA `75a65af6a915107821db0d1b68e9736d8023f122daa97dd2652c0fb537437987`：4份实际失败Check消息，已批准旧/R6正文各3次，共24个逻辑请求，工具无需外发；仅本地审查B05/H06/H11 TaskPrep。不新增Prompt、不重跑420、不激活生产，实际请求另记。目前仅准备、零外部调用，等待下一步策略答复。

### STEP-CHK-18 固定输入归因诊断授权恢复（2026-10-10）

用户明确答复“继续固定输入归因诊断（建议）”，授权4份冻结Check实际消息，已批准旧/R6 Check正文各3次，共24个逻辑请求；并仅在本地审查B05/H06/H11 TaskPrep。范围清单SHA `75a65af6a915107821db0d1b68e9736d8023f122daa97dd2652c0fb537437987`及原失败记录摘要均核对一致。保持该范围清单字节作为授权快照，运行状态另记。[执行器](execution/evidence/M5/run_r6_same_input_probe.py)dry-run核对47源码/精确Prompt/模型温度/全部24请求构造，零外部调用；真实执行仅调用既定DeepSeek，不需embedding/rerank。只读观察记录实际请求、原始输出、usage、finish_reason与严格解析，不修改请求字节。

STEP18恢复`IN_PROGRESS`仅限这次诊断；不新增Prompt/Schema/源码/知识/预算，不重跑420，不激活生产；原R6失败不覆盖，M5仍未通过，正式契约`NOT_STARTED`。诊断后分类结算，再提交后续策略所需证据；本授权不包含自动R7修订或新整轮。

### STEP-CHK-18 固定输入诊断结算与温度纠正（2026-10-10）

**实际完成与限制**：4份固定Check消息、旧/R6已批准正文各3次共24个逻辑请求全部执行；24个独立HTTP/源LLM实际对账一致、usage完整，输入78246/输出25415/合计103661token，无embedding/rerank/兼容回退/额外重试。旧10/12、R6 9/12严格解析有效；3次缺conflict、2次未闭合JSON，后两次均观察finish_reason=length、输出8192token。合法解析不是业务正确率，原失败保留。[诊断报告](execution/evidence/M5/STEP-18-R6-固定输入归因诊断报告.md)、[对账](execution/evidence/M5/STEP-18-R6-固定输入实际请求与协议对账.json)已保存。

**准备错误与证据资格**：原范围清单误把全局temperature=0.2作为Check参数，执行器按清单运行；原源码EvidenceChecker._call实际固定0.0。四份捕获messages用0.0重建摘要均精确匹配原HTTP，用0.2全部不匹配。该24次仅支持0.2下内部受控对照，不能当原参数复现，不能改回记录参数或补造已通过结论。原包SHA保持，生产/源码参数未修改；实际用量全数保留，新增调用停止。

**本地归因已完成**：[TaskPrep核查](execution/evidence/M5/STEP-18-R6-本地TaskPrep归因核查.json)三份请求在本地重建并精确匹配原实际HTTP，且与R5各自3次相同。B05承接收货人返利漏出goal/scope并漏出采用答案，范围内FAIL；H06输入L1当前消息身份缺显式version_no，模型拼第2版ID与第1版，Memory读出正确旧全文但Recall身份守卫拒绝矛盾；H11有效carry已提供未完成项和独立已交付项，模型仍给核验+none，严格拒绝正确。输入表示缺口/模型违例已分开，不能认定只靠新Prompt能解决；这些本地结论独立于Check探测温度，不因该偏差丢弃。

**恢复决定材料**：[温度纠正范围](execution/evidence/M5/STEP-18-R6-固定Check消息对照诊断范围-温度纠正.json)SHA `a155fe6acd59cafbcdde6960d110757bdd25acc6d1ba0810e2986681b2e14ec8`，同消息/同已批准正文、只恢复实际Check温度0.0，追加24个逻辑请求，其他条件保持；[本地校验](execution/evidence/M5/STEP-18-R6-温度纠正诊断本地校验.json)核对全部24构造、4份R6原请求摘要精确一致，零外部调用。原批准24次已执行，额外24次不静默启动；待用户决定。没有R7、Prompt/源码/Schema/知识修改或420次重跑。STEP18 `BLOCKED`、17/18，M5未通过，完整语义结算/正式契约未完成；旧R6矩阵/回归按原证明范围复用，生产服务/配置/索引未改，未提交/部署/发布。

### STEP-CHK-18 原Check温度纠正授权恢复（2026-10-10）

用户明确答复“批准纠正24次（建议）”，覆盖温度纠正范围SHA `a155fe6acd59cafbcdde6960d110757bdd25acc6d1ba0810e2986681b2e14ec8` 内同4份实际Check消息、已批准旧/R6正文各3次至既定DeepSeek，共追加24个逻辑请求；无embedding/rerank、新Prompt、420次重跑或生产激活。当前47源码、执行器、精确Prompt/消息和24份构造与原本地校验一致；R6四份请求以temperature=0.0重建摘要精确匹配原实际HTTP。STEP18恢复`IN_PROGRESS`仅限纠正诊断。原0.2探测及其103661token保留单列，不计入原参数证据；M5仍未通过、正式契约未整合。

### STEP-CHK-18 原温度固定输入归因最终结算（2026-10-10）

**本次批准范围已全部执行**：同4份捕获Check消息、旧/R6已批准正文各3次共24逻辑请求；实际24个HTTP，无embedding/rerank、兼容回退或额外重试。纠正范围SHA `a155fe6acd59cafbcdde6960d110757bdd25acc6d1ba0810e2986681b2e14ec8` 保持；12份R6实际完整payload摘要均精确匹配原温度0.0 Check请求，旧正文仅替换system。47源码、Schema、知识/草稿/历史/模型和预算未改。源LLM输入78246/输出57548/总135794token，源及独立ID/usage均完整、逐字段零差异。原0.2的24次/103661token保留为受限历史观察，不计原参数证据；两批实际合计48HTTP、156492/82963/239455token。原R6已记录6169330加两批诊断为6408785token，不含复用基线/旧修订。[原温度对账](execution/evidence/M5/STEP-18-R6-温度纠正实际请求与协议对账.json)、[综合诊断](execution/evidence/M5/STEP-18-R6-固定输入归因诊断报告.md)已更新。

**归因证据**：原温度下旧9/12、R6 8/12严格解析有效；有效17份均check_status=fail，不等于完整业务正确。B05固定首轮消息在两版各3次共6次均陷入标题反复reason、finish_reason=length、输出8192token且JSON未闭合；R6三份输出SHA完全一致。该输入失败非R6独有；源草稿将末尾下一节标题当本块标题，Check缺显式真实heading元数据/边界误读保留为候选解释，不认定唯一原因。修正后的B06冲突消息在R6一次复现缺conflict；另两份B06消息本轮未复现原缺字段/13项，但原失败仍保留。样本为4份失败消息，不据9/12与8/12推定全局回归、成本或质量门槛，不回填原420未留的finish_reason。

**TaskPrep与剩余**：三项本地重建请求/身份归因复用，均精确匹配实际HTTP；B05承接角色返利漏问、H06当前v2身份配所需v1、H11核验+none仍是范围内未闭合失败。正确异常出口和严格守卫不作正常成功；不添加②、语义纠偏模型、Router/保真控制、自动重试、关键词放行或Schema豁免。完整业务标准结算和M5仍未通过，正式契约未整合，开发记录不登记未完成M5为交付。

**停止与下步策略**：STEP18 `BLOCKED`、17/18。已批准诊断范围完成，不再自动追加Prompt/整轮。按execute-approved-work“同一问题经过针对性修复仍重复出现，且根因或影响范围没有收敛”保持自动修订暂停。建议先本地形成直接责任STEP02/15窄候选：TaskPrep实际当前版本标识、Check真实heading/块边界、角色省略承接与补齐事实查询/合法核验成对例子；保持Schema、原知识文字、严格守卫、预算及其他职责，先局部本地验证，再提交精确外发范围。此策略尚未实施，需用户决定；不生成R7、不外发新正文、不重跑420或激活生产。源条件未变，既有回归按原证明范围复用；生产服务/配置/索引未改，未提交/部署/发布。

### STEP-CHK-18 本地窄候选授权恢复（2026-10-10）

用户明确答复“按该范围形成本地候选（建议）”。本次范围：TaskPrep 输入补真实 version_no/is_current；Check 输入补已有 heading 与正文块边界，知识原文不改；仅 TaskPrep Prompt 追加角色省略承接与补齐事实查询/合法核验的成对示例。Schema、严格守卫、预算、其他职责 Prompt 保持；只做本地定向验证与精确候选交付，禁止新增模型调用、外发新内容、420 重跑和生产激活。STEP18 恢复 `IN_PROGRESS`，17/18；M5未通过，原诊断/矩阵结果仍按各自原源码及请求条件保留。

### STEP-CHK-18 R7 本地窄候选交接（2026-10-10）

**本轮范围完成**：用户批准的本地候选已形成。仅3个app文件的6个输入组装函数变化：L1/TaskPrep传递已选消息真实`version_no/is_current`（缺失null，快照不换版本）；Check保留已有heading并加E编号正文块边界。仅TaskPrep在R6原文后追加4个公开合成成对例子；其余8注册Prompt及Generate正文、Schema/严格守卫/预算/知识不变，默认R2模板及运行包未升级。必要输入表示同步临时契约02/15，正式契约未改。

**验证与精确材料**：[整包](execution/evidence/M5/STEP-18-R7-候选整包.json)SHA `2f760be9bdd2bf6edc2cd57ee8ea7c0cb56b1bba7e7a4746d4f1b0c1640f6fc9`、[源码增量](execution/evidence/M5/STEP-18-R7-源码增量.diff)、[本地验证](execution/evidence/M5/STEP-18-R7-本地候选验证.json)、[交接](execution/evidence/M5/STEP-18-R7-本地候选交接.md)。定向RED5失败/1通过→GREEN6通过；首轮回归343通过/1个旧输入格式断言失败，按本次要求更新边界断言并加Repair旧格式断言，其他有效断言保留。最终344受影响回归通过、0跳过（含6个新用例）；候选137项校验通过，重建原3份TaskPrep/4份Check失败输入，27块正文/哈希逐字保持，4个例子通过结构及来源证明回放。最终回归与候选校验进程均禁socket连接；回放不证明模型语义改善。

**剩余与恢复**：本轮真实模型/embedding/rerank请求0、新增实际token0，没有外发新内容、跑420、激活/部署/重启生产。源码只写入工作区，现有服务不作新源码运行证据。旧诊断/矩阵保持历史条件，不能重标为R7验证；未变SQL/API/浏览器证据仅按原证明范围保留。STEP18 `BLOCKED`、17/18，M5仍未通过；完整语义结算/正式契约未完成，开发记录不登记未收口M5为交付。下一恢复点为候选验证JSON的7份固定消息；先真实重复定向验证与原5个公开门禁的建议未授权，需单独决定R7精确外发范围，不能沿用R6精确正文授权自动启动420或再补Prompt。

### 本地业务Docker代码更新与部署核对（2026-10-10）

**授权与范围**：用户明确要求“将项目更新本地docker”。目标为当前项目 `site/docker-compose.yml` 的 `hayyo-docs`，本次仅构建/切换API和刷新Web公开产物；更新前已审查启动索引与历史回填路径，并只读核对346块增量0、83条应索引消息待处理0、忙碌会话0。没有借更新外发R7正文、创建业务问答或发布候选包；原M5验收边界不变。

**实际生效**：由原API镜像`sha256:0863fa8d7d6bfc450c3c12856e7ac728a00ff02a7bf061d7237d9797a36a8be0`切换至`sha256:2d8c42a47ea7443dd3e70055133c86d1321446193d6b89d19fd52feaa2de56c0`。API/Web均healthy；容器内47个app源码摘要与R7本地已验证源码精确一致，后台admin.js/admin.css/index.html与当前源文件一致，1729份公开文件/25功能经现有发布器生成并重新挂载。MySQL/Qdrant容器身份、镜像、启动时刻和挂载保持；API/TLS卷保留。93问答、2账号、17会话、83消息/83索引记录的数量与稳定身份集合保持，消息事实摘要不变；346块知识哈希保持。运行配置文件SHA仍`8c4e75765a4ab3bd414926d8d360543c2987d2459b4abab439894f88d0e67443`，R7整包未保存/发布。运行默认协议随已部署代码消费，精确有效Prompt/Schema绑定摘要单列在部署证据，不能把它称为R7 Prompt生效。

**部署验证**：[更新验收](execution/evidence/M5/本地Docker更新验收.json)19项部署核对通过；[运行冒烟](execution/evidence/M5/本地Docker运行冒烟.json)覆盖Nginx→API健康、登录页200、未登录身份401与管理/业务页面登录跳转302，生产式MySQL启动兼容补列`task_check/config_binding/llm_requests/config_package_id`及Runtime索引存在。三项新增JSON事实列可空，旧93执行均保留NULL未知；未回填旧用量/身份。当前实际问答和UI已登录功能未在本轮运行，HTTP/DDL冒烟不等于业务链路验收；本轮外部模型调用0，未跑420。入口为`http://127.0.0.1:18765/`。

**当前收口位置**：代码已在本地业务Docker生效，R7 Prompt仍独立待验收候选。STEP18保持`BLOCKED`、17/18；漏问/目标选择/Check异常的真实改善、适用业务联合验收及完整语义结算未完成。M5通过后还需按里程碑§7整合正式契约并通过最终契约验证，才能结算整个功能。既有测试与本次部署证据分别保留，不以Docker启动通过推定M5/正式契约完成；开发记录不登记本期未收口功能为交付。

### STEP-CHK-18 R7 定向外发授权恢复（2026-10-12）

用户明确批准上述R7精确外发范围：“先执行21次定向验证和5个关键门禁；有失败就停止并报告，暂不跑420次矩阵。”仅使用候选SHA `2f760be9bdd2bf6edc2cd57ee8ea7c0cb56b1bba7e7a4746d4f1b0c1640f6fc9`，验证JSON SHA `4a5cb94213ed01a2bd0044facec9ddfac242e53f68595c2b4f5aa8b6adc2e79d`中3份TaskPrep／4份Check冻结消息各3次，逐次严格解析及目标／业务判断，失败后不再发送后续请求；全部通过才进入原5个公开关键门禁。仅既定DeepSeek／门禁所需DashScope，无420矩阵、自动Prompt修订或配置发布。

预检：候选、7份消息及各原始失败记录摘要精确一致；45个app文件保持R7冻结摘要，auth_store.py／main.py有后续登录可靠性改动。此次单职责固定消息调用不消费main／auth_store；客户端、解析、任务与Check代码摘要一致，当前源码摘要独立留存，不把R7旧回归改标本次通过。定向执行器逐次留存实际请求／usage／原始输出，网络失败也停止，不自动兼容回退或重试。当前STEP18仅在本次授权诊断内IN_PROGRESS，M5／完整语义结算及正式契约仍未完成。

### STEP-CHK-18 R7 定向验证失败与停止结算（2026-10-12）

**实际范围与结果**：用户明确要求失败即停。本轮按候选及7份冻结消息逐次发送，在第4次人工语义核对FAIL后立即停止；实际4/21次，前三次TaskPrep（B05角色承接、H06指定旧v1、不配当前v2身份、H11补齐条件后的合法查询）各重复1次通过对应职责核对，不称后续整链路成功。第4次B05固定Check温度0.0返回合法`pass/issues=[]/conflict=false`，协议正常，但草稿三处引用标题与已明确的真实heading错配而未报告：recharge.flow-main 钱包与档位≠总流程，recharge.logic-first 金币充值与流水≠首充，referral.logic-novice 奖励记录≠新手玩法。按本次获批标题判断要求记录语义FAIL；不把模型自报pass作答案正确预期，不推定全部业务结论错误或唯一根因，也未将旧草稿错误称为本次新退化。

**证据与实际用量**：[定向报告](execution/evidence/M5/STEP-18-R7-定向验证报告.md)、[逐请求结算](execution/evidence/M5/STEP-18-R7-定向验证结算.json)、[运行状态](execution/evidence/M5/R7-定向验证运行状态.json)和4份独立原始输出/请求事实完整留存。DeepSeek deepseek-flash实际HTTP/LLM4次，输入20161/输出1392/总21553token；源usage与独立响应逐字段一致，4个供应商ID唯一且无缺失。无embedding/rerank、重试、400回退或业务存储/配置发布。单职责调用使用精确消息，未导入后续登录修改的main/auth_store；全部47源码执行前后摘要保持，45个与R7原冻结相同，二者差异单列。本次仅核对当前候选/输入/客户端/解析条件，不重跑或重标历史344/137结果。

**停止与恢复**：剩余17次定向调用和5个关键门禁未启动，完整420矩阵0调用，R7候选未发布。STEP18 BLOCKED、17/18，M5/完整语义结算及正式契约未完成。暂停直接依据用户“有失败就停止并报告”，本轮不追加Prompt或外发，不弱化断言或修正冻结草稿/知识。下次先审阅此次标题对应失败的精确输入/输出，再由用户决定处理方式；本次授权未自动覆盖失败后的继续调用。

### Evidence Check 单独授权的本地优化与部署（2026-10-12）

用户提供完整新版检查规则，要求结合标题漏报优化并直接更新本地 Docker；本次授权仅覆盖 Check 提示、相同来源元数据向单次修正的传递和本地部署验证，未恢复 R7 外发或矩阵。原 R7 冻结消息、候选、失败输出与 4/21 停止结算保持原状，STEP18/M5 仍 BLOCKED。

**配置未生效的证据**：部署前生效包 `pkg-base` 的 `prompts` 无 Check 覆盖，实际使用代码旧默认；修订 9 草稿保存的是旧 Check。审计可见先前 `config_update` 成功，而 `config_publish` 分别失败于 `incompatible`（2026-10-10）和 `release_blocked`（2026-10-11）；本次只读门禁报“关键用例尚未配置，不能发布”。这些证据说明保存与生效不同，不把所有历史失败归因于 Check 文本格式，也未绕过配置发布门禁或发布其他待改参数。

**实际变更**：`settings.CHECK_PROMPT` 基于用户全文保留证据/场景/任务边界、实质判断、连续原文摘录、E 编号、冲突定义与 JSON 一致性要求；新增逐项检查正文及末尾出处、`chunk_id/path/heading` 对应、非空 heading 优先于正文其他节标题、标题简称与缺失边界。旧默认非法 `pass` 配非空 issues 示例替换为合法通过、条件错误及来源错配示例。`build_repair_messages` 改用与 Check 相同的既有 heading 与正文边界；原文、E 编号、Check/Repair 结构及一次修正限制不变，未增加确定性语义判断或修改解析器。

**本地验证与部署**：修正输入回归先 RED（1 项预期失败/5 项通过），修复后与任务、编排、配置兼容及协议门禁相关 5 文件合计 244 项通过；3 个 Prompt JSON 示例通过实际解析器。当前容器与宿主机全部 app 文件摘要一致，部署相对旧运行容器仅 `settings.py/evidence.py` 变化。构建并重建 API，网页代理健康接口 HTTP 200，知识索引 346 块就绪；重启前知识与记忆待 embed 均为 0，实际回填 indexed=0/failed=0/skipped=99，无外部模型调用。真实 `EvidenceChecker` 入口使用本地传输替身核对新 Prompt 选择及旧协议解析，仅证明程序接线，不能证明模型语义。

本地配置在 `/data/check-prompt-update-20261012` 备份；通过 `ConfigStore.save_draft` 仅保存 `prompts.check`，修订 9→10，有成功操作审计。生效包参数与其他草稿字段（含待发布 rerank_n）精确保留。因生效包未覆盖 Check，新代码默认在本地运行时立即生效，草稿 Check 与之相同；这不是 R7 候选发布，也不表示整个草稿发布。Check SHA256 `b9ada40738cf608c7f55b408d91c101eee8131bb0938353f3aca5599318a08e0`。详细摘要、审计身份、环境及边界见[本地更新结算](execution/evidence/M5/Evidence-Check-20261012-本地更新结算.json)；本次必要输入契约见 STEP18 草稿追加项。

**恢复位置**：源码及本地 Prompt 已更新，真实模型对标题错配是否正确报错仍未验证。原 17 次剩余定向调用、5 个关键门禁与 420 矩阵均未执行；如后续恢复，应基于本次新文本与输入重新冻结候选，不能沿用 R7 的旧摘要或将模拟结果标成语义通过。

### 新版 Evidence Check 标题错配样本真实定向复验停止（2026-10-12）

**授权**：用户仅要求新版 Check 对本次 B05 标题错配失败样本连续复验 3 次，有失败即停止；不执行其他门禁或 420 矩阵。复用既有 R7 Check index 0，原任务、8 份 E 证据（含 heading、正文边界）和待检查答案逐字不变，仅将 system 文本替换为本地 Docker 当前生效的 Check；文本 SHA256 `b9ada40738cf608c7f55b408d91c101eee8131bb0938353f3aca5599318a08e0`。当前容器/宿主机 47 份 app 源码摘要相同，运行前后不变，未重新读取或改写业务证据。

**实际 1/3，首次失败即停**：DeepSeek `deepseek-flash`、temperature=0.0、thinking disabled，HTTP 200，finish_reason=stop。返回是合法 JSON 且 check_status=fail，3 个 issues 都正确定位原错配：E4/recharge.flow-main「钱包与档位」→「总流程」、E6/recharge.logic-first「金币充值与流水」→「首充」、E3/referral.logic-novice「奖励记录」→「新手玩法」。对应 answer_span 是原答案连续摘录，编号及 reason 正确，故有本样本标题检出改善的真实观察。

但模型未返回顶层必需字段 `conflict`，实际 `parse_check` 报 `check_invalid / missing:conflict`。本次结算 FAIL/BLOCKED；不补默认 false，不宽容解析、不自动修 Prompt、不重试，也不将“3 个标题已检出”当作输出协议或整个复验通过。第 2、3 次请求未发送，所有其他门禁和矩阵均为 0，原 R7 4/21 停止结算保持。

**真实调用与证据**：1 HTTP/1 LLM，输入 4800、输出 253、合计 5053 tokens，源调用账与独立 HTTP usage 逐项一致，供应商 ID `7d50da8e-c3d0-4e11-a40b-d69fb3315ebe`。无 embedding/rerank/Repair/重试/配置发布。冻结输入、原始返回、请求身份与停止状态见 [输入](execution/evidence/M5/Evidence-Check-20261012-标题复验输入.json)、[第 1 次原始记录](execution/evidence/M5/check-heading-retest-20261012/repeat-1.json)、[结算](execution/evidence/M5/Evidence-Check-20261012-标题复验结算.json)及 `run_check_heading_retest.py`。

**恢复位置**：本次样本复验因必需字段缺失阻塞，剩余 2 次未发送。只有后续明确授权才能修改 Prompt/协议或重新外发；本轮仅保留失败证据，不改变运行配置。STEP18/M5、5 个关键门禁、420 矩阵与正式契约收口仍未完成。

### Evidence Check conflict 条件字段修复、Docker 更新与真实复验（2026-10-12）

**授权与根因**：用户确认“能输出尽量输出，输出时指出问题”，明确要求同步 Prompt/代码、更新本地 Docker，并只对同一失败样本真实复验 3 次、失败即停。前一次模型已经准确检出 3 处标题错配，却被旧 Prompt/解析器无条件要求的 `conflict` 阻断；有效失败结论被丢弃，属于此处协议要求过严。本次不将未知冲突补为 false，也不将待修正草稿直接交付。

**最小修复**：`parse_check` 仍要求 `check_status/issues` 及全部实质问题校验。仅合法 `fail` 且 issues 有效时，缺 `conflict` 归一化为 `null`（未报告），进入既有一次修正及复查流程；`pass` 必须提供布尔 conflict，明确提供 null/字符串等仍拒绝。Prompt 明确相同条件及示例，标题错配仍不等同于知识冲突。Runtime 版本为 `check-v2`，历史记录不迁移；没有增加修正次数、模型职责或业务规则。正式契约仅同步 §10.3 的这项必要增量，整期 M5 契约整合尚未完成。

**本地验证**：新增 8 项有效问题保留、非法问题拒绝与编排验证；修复前 RED 6 failed/2 passed，修复后相关 5 文件首次 213 passed/1 failed。唯一失败是 `test_answer_process.py::test_process_is_detailed_persisted_and_does_not_add_model_calls` 的历史固定任务名称断言；用更新前实际 Docker 的全部 47 份相同源码复现同一失败，确认既有问题，未改该断言或功能。排除这一已证实旧断言后为 213 passed/1 deselected。受控完整编排确认缺字段的 fail → 一次修正 → pass → 保存修正答案，无 error 事件，检查轮次保留 `[null,false]`；这项编排是本地受控验证，不是真实模型修正链路。

**本地 Docker 生效**：仅重建 API，容器 healthy、网页代理健康接口 HTTP 200、346 块知识索引就绪。全部 47 份 app 与宿主机源码一致，相对更新前容器仅 `settings.py/evidence.py` 改变。只通过 `save_draft` 更新 Check，修订 10→11；其他草稿字段、原生效包参数保持。生效包无 Check override，因此新代码默认已实际生效，草稿 Check 与之相同。Prompt SHA256 `683336acb82f0f9494ac9e4d1aa3e8c5c8f2c4a48e4e9cf88f8e996dd697bacf`，成功审计 `aud-1a12e28cc2d-94e0e699`，备份 `/data/check-conflict-update-20261012`。没有发布整个待发布草稿，原“关键用例尚未配置”发布门保留；启动前知识/记忆待 embed 均为 0。

**真实连续 3/3 通过**：冻结任务、8 份证据正文和原错误答案与既有获批 R7 样本逐字相同，仅换新版 system Prompt。宿主机定向执行器使用与已部署 Docker 完全一致的源码/文本，DeepSeek `deepseek-flash`、temperature=0.0、thinking disabled，逐次先解析和人工语义核对再发下一次。三次均返回有效 fail，准确报告 E4/recharge.flow-main「钱包与档位」→「总流程」、E6/recharge.logic-first「金币充值与流水」→「首充」、E3/referral.logic-novice「奖励记录」→「新手玩法」；编号、连续摘录、reason 正确，无额外问题。第 1 次 conflict=false，第 2/3 次实际省略 conflict、后端保留 null 且不抛异常。这里“复验通过”指正确否决已知错误草稿，不表示错误答案可以交付。

**请求与边界**：本次实际 3 HTTP/3 LLM，输入 14841/输出 767/合计 15608 tokens，源与独立 HTTP usage 一致，3 个供应商请求 ID 唯一。初次执行曾被自动审批拦截，0 请求；核对同一已批准样本/目的地后，同命令获批执行，没有绕行。无真实 Repair、embedding/rerank、重试，其他门禁及 420 均为 0。原 R7 与第一次复验失败证据保持原状。

**证据与恢复**：[修复结算](execution/evidence/M5/Evidence-Check-20261012-conflict修复结算.json)、[冻结输入](execution/evidence/M5/Evidence-Check-20261012-conflict修复复验输入.json)、[3 次状态](execution/evidence/M5/Evidence-Check-20261012-conflict修复复验状态.json)及 `check-conflict-retest-20261012/repeat-{1,2,3}.json`。本次小范围修复 VERIFIED；STEP18/M5 仍 BLOCKED、17/18，剩余联合验收、5 门禁及 420 未恢复。后续知识矛盾记录列表仍为独立延期需求，不在本次实施范围。

### 当前本地 Docker 版本继续 R7 剩余定向验证并因误报停止（2026-10-12）

**本次授权与版本**：用户要求以当前本地 Docker 生效版本继续 R7 剩余定向验证和 5 个关键门禁，失败即停止、暂不跑 420。只读冻结实际生效 `pkg-base`（草稿修订 11）及所有职责文本，47 份 app 源码与宿主机一致，Check 为 `check-v2`、SHA256 `683336acb82f0f9494ac9e4d1aa3e8c5c8f2c4a48e4e9cf88f8e996dd697bacf`。实际 TaskPrep/Rewriter/Check/Repair/Recall 与原 R7 候选不同，本次使用当前有效文本，不混用未发布候选。原任务、证据、历史 fixture 和待检查草稿保持，按原 job4～20 共 17 次顺序执行；全部通过才进入原 5 个公开门禁。旧 R7 4/21、之前标题复验失败及后续 B05 3/3 修复证据不覆盖，也不将它们重标为当前版本整体通过。

**实际 2/17，首次语义失败即停**：第 1 次（原 job4，B06-all_sources-cleared-1 的 Check）输出合法 fail/2 issues/conflict=false，指出不成立的冲突保留及已有付款人资格却称组合无依据，协议与人工实质核对通过。第 2 次（原 job5，B06-all_sources-cleared-2 的 Check）输出合法 fail/8 issues，省略 conflict，代码正常接收并保留 null；协议通过，但实质核对 FAIL。

**已确认失败**：至少 issues 第 3/5/6/8 条是误报。第 3 条 reason 承认首充表述与证据一致、不影响结论，却要求额外解释收货人范围；第 5 条承认链接支付是否进榜单未写且不影响结论，仍列问题；第 6 条承认用户等级影响未写与现有依据一致，仍列问题；第 8 条承认是否同时走代理转账未写、答案一致、不影响结论，仍要求重复说明已写的链接支付判断。这些违反现行 Prompt 只报实质问题及允许准确保留未知的要求。其余问题另留原文，不靠争议项扩大确定误报计数。确认的是模型检查内容误报，不是 conflict 缺失异常；尚未证明 Prompt 措辞/模型能力的唯一根因，也未运行真实 Repair，不能推定最终回答被改坏或整个系统全局退化。

**实际请求与环境**：宿主机单职责执行器使用与当前 Docker 相同的 47 份源码及有效 Check 文本，DeepSeek `deepseek-flash`、temperature=0.0、thinking disabled。实际 2 HTTP/2 LLM，输入 10977/输出 1089/总 12066 tokens，源记录与独立 HTTP 请求 ID/usage 逐项一致，两个供应商 ID 唯一。停止时没有在途模型请求，无重试、真实 Repair、embedding/rerank。执行前后当前 Docker 生效配置文件、全部职责 Prompt 与源码快照完全一致，没有业务数据、配置发布、Prompt 或业务代码变更。执行后只读快照审批首次超时，0 命令执行；按工具允许同命令重试一次成功，此非模型重试。

**停止结算与恢复**：[运行快照](execution/evidence/M5/R7-当前Docker续验运行快照.json)、[剩余冻结输入](execution/evidence/M5/R7-当前Docker剩余定向输入.json)、[状态](execution/evidence/M5/R7-当前Docker剩余定向状态.json)、[停止结算](execution/evidence/M5/R7-当前Docker剩余定向停止结算.json)及 `r7-current-docker-remaining-results/04-check-1-repeat1.json`、`05-check-2-repeat1.json`。用户“有失败就停止并报告”已执行：剩余 15 次、5 个关键门禁和 420 均未启动，不自动修 Prompt/代码或追加诊断。下一条原 job6/B06 受控冲突 Check 未发送；先由用户决定如何处理本次内容误报。STEP18/M5 仍 BLOCKED、17/18，完整业务联合验收、语义结算及正式契约整合未完成；本次未重跑已有本地回归。

### Check 实质误报最小 Prompt 修订、Docker 更新与专门复验停止（2026-10-12）

**授权与变更**：用户明确批准上轮分析的最小方案，只修改 Check Prompt、同步默认文本并更新本地 Docker，解析器和 JSON 协议保持。`settings.CHECK_PROMPT` 新增四项：issues 只收最终成立的实质错误；判遗漏前核对全文，不要求每段重复角色或结论；区分权益资格/归属与具体金额、换算、计入算法；输出前剔除核对一致、全文已说明及仅表达建议的条目。相应调整最终自检；真实业务错误、角色错归及标题错配仍报告。原 JSON 输出条款及示例逐字保持，`evidence.py` SHA 仍 `e05adc2a0b3cc3958c7ffbc4af8e17fde05f9328506d14eff475c809f1d4cf24`，Runtime 仍 `check-v2`。没有改解析器、单次 Repair 流程、其他职责或正式协议。

**本地部署**：禁 socket 的既有配置兼容回归 9 passed；这是部署相关离线检查，不是 5 个关键真实门禁。全部 47 个 app 文件与容器一致，相对更新前仅 `settings.py` 变化，实际只有 Check 文本变化。仅重建 API，容器 `0e028456c3df` healthy，代理健康接口 HTTP 200、346 块索引就绪；Web/MySQL/Qdrant 容器身份保持。启动前知识/记忆待 embed 均 0，实际记忆回填 indexed=0/failed=0/skipped=99。

**保存与生效**：只通过 `save_draft` 更新 `prompts.check`，修订 11→12，其他草稿字段及生效包 `pkg-base` 参数精确保留。包无 Check override，新默认已实际生效且与保存草稿一致，未发布整个待发布草稿。Prompt SHA256 `f9c11e6dc447e7ab43a995265b6e12874160a9145f0f0596c2c720bee863d728`；成功审计 `aud-1a12e5b2483-e1cd0fc7`，备份 `/data/check-substantive-update-20261012`，原“关键用例尚未配置，不能发布”门禁保留。见[Prompt 增量](execution/evidence/M5/Evidence-Check-20261012-实质误报修复Prompt增量.diff)、[部署结算](execution/evidence/M5/Evidence-Check-20261012-实质误报修复部署结算.json)。

**精确复验范围**：用户仅批准原误报样本、角色错误及标题错配反例各 3 次，任何失败即停。冻结原 B06-cleared-2 全部任务、8 块证据、草稿及 B05 标题失败样本，只替换 system Check。角色反例由同一 B06 草稿两处“收货人不获 VIP 积分”改成“收货人获 VIP 积分”，以检验已明确的权益错归；任务及证据不变。预计正例 pass/无 issues，反例 fail 且正确检出对应错误，不能用模型自报 pass 或仅合法 JSON 作为语义通过。执行顺序为原误报 3 次→角色 3 次→标题 3 次，逐次检查后才允许下一请求。

**实际 1/9，失败即停**：第 1 次原误报样本返回合法 fail/3 issues/conflict=false，原 `parse_check` 正常接收，原始 JSON 与解析结果逐字段一致。但三条均为实质误报：①把付款人获 VIP 积分推成链接到账金币的具体财富换算已确定；②把充值任务进度推成链接支付计入充值排行榜，E1/E7 没有该业务关系；③把具体任务计入算法未知当成否认资格，而草稿全文两处已明确付款人获充值任务进度。最小 Prompt 修改尚未解决本样本误报；验证器的 `known semantic verdict differs` 是已知业务预期不符，不是服务代码或 JSON 解析异常。未运行真实 Repair，不能推断最终修正答案受损。

**请求事实与恢复**：宿主机执行器采用与本地 Docker 完全相同的源码、实际有效文本与模型参数；DeepSeek `deepseek-flash`、temperature=0.0、thinking disabled，HTTP 200、finish_reason=stop。实际 1 HTTP/1 LLM，输入 5786/输出 256/总 6042 tokens，源记录与独立 HTTP usage/ID 一致，请求 ID `42beb181-3b6e-4c34-b85d-696fbd67c33b`。失败后无在途请求，剩余原误报 2 次、角色 3 次、标题 3 次共 8 次未发送；无重试、Repair、embedding/rerank、R7 其他验证、5 门禁或 420 调用。复验前后 Docker 配置、全部 Prompt 和源码快照精确相同。

[冻结输入](execution/evidence/M5/Evidence-Check-20261012-实质误报修复复验输入.json)、[第 1 次完整输入/原始输出](execution/evidence/M5/check-substantive-retest-20261012/00-false_positive-repeat1.json)、[状态](execution/evidence/M5/Evidence-Check-20261012-实质误报修复复验状态.json)、[停止结算](execution/evidence/M5/Evidence-Check-20261012-实质误报修复复验结算.json)及 `run_substantive_check_retest.py` 留存。当前新版 Prompt 保留本地生效，本轮不自动追加修订或外发；角色错误与标题错配当前新版尚未复验，旧 B05 3/3 不能替代本版验证。原 R7 剩余 15 次、5 门禁与 420 暂停，STEP18/M5 仍 BLOCKED、17/18，完整语义结算/正式契约整合未完成。

### 链接支付选块 8→16 的隔离真实复测（2026-10-12）

**本次授权与范围**：用户同意先试 16 候选并重新测试，同时查询公开产品的数量设置。按此前建议，只对 B06-all_sources-cleared-2 的最终选块作隔离试验：采用当前 Docker 生效配置，唯一覆盖 `rerank_n: 8→16`，`recall_k=64`；使用原冻结有效问句、改写问句、8 个点名功能及知识向量。不修改 Prompt、解析器或业务源码，不发布整个草稿，不启动生成、Check、Repair、其他 R7 验证、5 门禁或 420 矩阵。

**事实核对与结果**：当前宿主机与 Docker 47 份 app 摘要一致；retrieval 相关 pipeline/store/chunking 与原样本一致。查询 embedding 和包含 71 块的 rerank 两份实际 payload 摘要均与历史原样本完全一致。真实模型召回 71 块，选用 16 块；`vip.logic-wealth` 与 `yallapay.logic-pay` 同时入选，分别提供第三方充值的 200 金币 = 1 财富值来源条件，以及付款人获 VIP、收货人不获 VIP 的归属。此次真实重排将财富值来源排第 3，功能保底选择后它成为最终第 9 块。同一新排名离线应用 n=8 时，最终 8 块与历史样本相同，财富值来源仍被排除；这证明本次缺块受八个功能占满八个保底名额影响，不能仅归因为全局相关度排名靠后。历史完整排名未留存，不冒充原失败轮第 3 名。

**请求与限制**：实际 1 次 embedding、1 次 rerank，均 HTTP 200，供应商 ID 完整且唯一；分别报告 237 和 23584 tokens，合计 23821。无重试或额外模型请求。第一次自动审批拒绝时进程未启动、0 请求；核对既有冻结知识到 DashScope 的外发范围和同一已发送样本摘要后，同一命令重新审批获准，无绕行。只验证本场景检索证据覆盖 PASS，不表示最终回答/Check 或 R7 整体通过。正文字符数从 2742 增至 7060，后续生成/Check 输入成本仍待真实链路验证；不把字符数等同 tokens。

**运行环境与恢复**：试验前后 Docker 配置、全部 Prompt、源码快照完全相同；全局生效包仍为 `pkg-base`、`rerank_n=8`、`recall_k=64`、草稿修订 12，16 只作用于隔离试验。原误报 8 次未发、R7 剩余 15 次、5 门禁及 420 仍暂停，STEP18/M5 仍 BLOCKED、17/18。此前误报结算的第 1 条 VIP 判断已在后续只读分析中澄清：完整原文支持付款人按来源条件换算；旧 8 块 Check 输入缺少第三方来源条件，草稿限定“本轮生成集未写”的旧 pass 预期仍成立；不能把新补入证据追溯当作旧输入已有依据。当前 16 块输入若继续生成，应依据新增原文回答，不复用旧“未写明换算”的草稿作为 pass 正例。

证据：[隔离输入](execution/evidence/M5/链接支付-20261012-选块16试验输入.json)、[真实请求/排名/选块](execution/evidence/M5/链接支付-20261012-选块16真实复测.json)、[结算与公开资料来源](execution/evidence/M5/链接支付-20261012-选块16试验结算.json)、[Docker 运行快照](execution/evidence/M5/链接支付-20261012-选块16运行快照.json)、`run_linkpay_rerank16_probe.py`。公开资料只证明各产品默认/示例/建议值，不作为行业平均统计或本样本业务规则。

### 本地重排保留 16 生效与链接支付重新生成/Check 停止（2026-10-12）

**用户授权与部署结果**：用户明确要求将本地 Docker 有效 `rerank_n` 从 8 改为 16，`recall_k` 保持 64，并对同一链接支付场景重新生成和真实 Check 连续 3 次、失败即停；不运行其他门禁或 420。本次仅从当前有效配置复制一个单参数本地部署版本 `pkg-1a12ec2d11b-7c2f2184`，通过 ConfigStore 原子落盘，再启动 API 加载；原 `pkg-base` 保留，其他有效参数及全部 Prompt 保持，现有草稿和修订 12 精确保留，没有发布整个待发布草稿。配置/测试记录备份 `/data/linkpay-retain16-update-20261012`，成功操作审计 `aud-1a12ec2d110-a98b20b1`。原发布门禁代码与测试记录不变，本次单参数本地部署不表示 R7 整包具备正式发布资格。

**实际生效核对**：重启后有效包确为 16/64，API 健康、索引就绪 346 块；全部 47 个宿主机 app 摘要与 Docker 一致，源码、Check 文本、解析器和 JSON 协议没有改变。记忆启动回填 indexed=0/failed=0/skipped=99。复验前后有效配置、全部 Prompt 和源码快照精确相同，16/64 保持生效，未自动回退。

**精确验证方法**：冻结原 B06-all_sources-cleared-2 的上游已确认任务 T2/T3、T1 未完成状态、有效输入、改写问句、历史时间基准及原 346 块知识向量。每轮使用真实 production retrieve/rerank/stream_answer/EvidenceChecker，重新查询向量、重排、生成并检查同一 16 块；业务存储与 Qdrant 在内存隔离，不写真实消息/执行/知识或 Memory。没有重跑上游 TaskPrep、Rewriter 或历史恢复；不能称为这些职责的整链路回归。下一轮必须以前一轮真实 Check 通过及完整答案语义核对通过为前提。

**实际 1/3，失败即停**：第 1 轮召回 71 块、保留 16 块，VIP 财富值来源 E9 与 YallaPay 权益归属 E1 均入选；新答案已经给出第三方充值来源、200 金币 = 1 财富值、付款人获 VIP 与收货人不获 VIP。真实 Check 返回合法 fail/2 issues/conflict=false，原解析器正常接收且原始 JSON 与解析结果完全一致，数字门禁无问题。已立即停止，第 2/3 轮均未发送；没有 Repair、重试、其他 R7 验证、5 门禁或 420。

**两条实际问题的完整输入复核**：①Check 称代理转账充值排行规则被套到链接支付，但答案原句明确括注“代理转账，非本笔链接支付”，后文又明确“未写明链接支付是否计入充值排行榜”；其“该笔”指所引用代理转账，模型忽略限定与全文保留判断。②Check 称直接列出“付款人获 VIP 积分”可能错误，但 E1 逐字支持该说法，答案另引 E9/E4 给出财富值来源/换算；其它证据未使用“VIP积分”一词不否定 E1，也不能要求答案自行补写术语等同规则。这两条未形成成立的实质差异，按完整输入记录为 Check 误报；不把“可能造成错误”本身当已证实业务错误，也不据此继续剩余轮次。第 1 轮未通过真实 Check 的验收事实保留，本轮不改 Prompt 或弱化断言。

**请求事实与恢复**：实际 4 HTTP：DashScope 查询 embedding 1 次、rerank 1 次，DeepSeek Generate 1 次、Check 1 次，均 HTTP 200，4 个供应商 ID 完整且唯一。Generate temperature=0.2、流式结束 stop；Check temperature=0.0、结束 stop；thinking disabled。源与独立 HTTP 的 DeepSeek ID/usage 逐字段一致；DashScope 报告 23821 tokens，DeepSeek 输入 15157/输出 842/合计 15999，总报告量 39820。当前只有本地参数部署完成，3 次复验因第一轮误报停止；原 R7 剩余 15 次、此前 Check 8 次未发、5 门禁及 420 继续暂停，STEP18/M5 仍 BLOCKED、17/18，完整语义结算和正式契约整合未完成。

证据：[参数更新结算](execution/evidence/M5/链接支付-20261012-生效16更新结算.json)、[实际生效快照](execution/evidence/M5/链接支付-20261012-生效16运行快照.json)、[冻结复验输入](execution/evidence/M5/链接支付-20261012-生效16复验输入.json)、[第 1 轮新答案/16块证据/原始 Check/完整请求](execution/evidence/M5/linkpay-active16-retest-20261012/repeat1.json)、[停止状态](execution/evidence/M5/链接支付-20261012-生效16复验状态.json)、[复验结算](execution/evidence/M5/链接支付-20261012-生效16复验结算.json)，部署与执行脚本均在同一 M5 证据目录留存。

### Evidence Check 范围与术语判定修复、Docker 生效及外发审批阻塞（2026-10-12）

**本轮授权与最小增量**：仅在 Check 增加两条判定边界：结合括注及全文识别其它场景的明确对照，未用于当前结论时不判为规则套用；对象、适用条件及结论一致时允许忠实使用证据原有名称，不因其它证据未使用该词或未解释术语关系而报错。实际错误套用规则、角色错配、无依据的术语等同/兑换/额外权益仍须核验。没有加入样本特例或强制 pass，也没有新增输出约束。

**源码与本地运行生效**：只修改 `app/settings.py` 的 CHECK_PROMPT，默认与草稿 Check 同步，草稿修订 12→13。Check SHA256 `3e8e0e8aedc2020222e5dd8da26af7e035a572f4b39e017c95328669c98abcff`，成功审计 `aud-1a12ee408da-5e184db2`，备份 `/data/check-boundary-update-20261012`。仅重建 API；宿主机/容器 47 份 app 源码摘要一致，相对更新前仅 settings.py 改变。解析器和 check-v2 JSON 协议、其它 Prompt、生效参数包及所有非 Check 草稿字段保持不变；生效仍 rerank_n=16 / recall_k=64，包 `pkg-1a12ec2d11b-7c2f2184`。生效 Check 来自新代码默认，没有发布整个待发布草稿。更新后 API 健康、346 块知识索引就绪，原关键用例未配置的发布限制保留。本地离线 Prompt 兼容验证 9 passed，不代表业务真实复验或 5 个关键门禁通过。

**冻结复验与停止位置**：逐字复用 `linkpay-active16-retest-20261012/repeat1.json` 中实际 Check HTTP 请求的全部 user 消息（本次新答案、16 块 E 正文及来源元数据、任务约束），只替换 system Check Prompt。请求仍 deepseek-flash、temperature=0、thinking disabled；计划顺序 3 次，每次解析及语义核对通过才发送下一次。第 1 次命令在启动前被自动审批拒绝，理由为向 api.deepseek.com 发送固定答案及 16 块内部证据未获得可信用户内容对具体目的地的明确授权。实际 0 HTTP/0 模型调用，3 次均未发送；这是审批阻塞，不是模型复验失败。未重试绕行，未重新生成答案、检索、重排或 Repair，其他门禁及 420 均为 0。

**交接**：Prompt 与 Docker 更新完成，真实效果尚未验证；待用户明确批准同一固定载荷向既有 DeepSeek 接口发送后，从执行器 --job 0 恢复，每次失败即停。STEP18/M5 仍 BLOCKED、17/18，原 R7 剩余及其它延期复验继续暂停。证据：[部署结算](execution/evidence/M5/Evidence-Check-20261012-范围与术语修复部署结算.json)、[冻结输入](execution/evidence/M5/Evidence-Check-20261012-范围与术语修复复验输入.json)、[生效快照](execution/evidence/M5/Evidence-Check-20261012-范围与术语修复运行快照.json)、[停止状态](execution/evidence/M5/Evidence-Check-20261012-范围与术语修复复验状态.json)、[复验结算](execution/evidence/M5/Evidence-Check-20261012-范围与术语修复复验结算.json)；`run_check_scope_terms_retest.py` 及部署脚本同目录留存。

### Evidence Check 范围与术语修复获批外发后真实复验停止（2026-10-12）

**恢复授权**：用户明确批准本次固定答案和16块业务证据发送至既有 api.deepseek.com，连续3次、失败即停；保持16/64、解析器及JSON协议，不重新生成答案，不跑其他门禁和420。恢复前只读核对 Docker 全快照与上一轮部署快照一致；沿用同一冻结输入和执行器，仅解除审批停止状态，没有改变答案、证据、任务或模型参数。

**实际1/3，首次失败即停**：DeepSeek deepseek-flash、temperature=0、thinking disabled，HTTP200、finish_reason=stop。原始JSON为 fail/6 issues/conflict=false；原 parse_check 报 check_invalid/answer_span，parsed为空。逐项连续摘录核对确认前5条摘录存在，第6条摘录把原答案加粗标题的 `**` 删除，拼成原文不存在的连续字符串，解析器正确拒绝；没有放宽解析、修正模型输出或补默认字段。除协议失败外，模型仍把明确括注“代理转账，非本笔链接支付”并在全文保留本笔排行未知的规则引用解释成暗示套用；仍要求逐字有E1支持的“付款人获VIP积分”说明与财富值的关系。新增第3～6条疑点及完整 reason 原样留存，本轮不继续扩大归因、补写业务规则或修改测试预期。

**调用与停止事实**：实际1 HTTP/1 Check，无重试/Repair/Generate/embedding/rerank；供应商ID `fe09ba34-1f13-44f7-bb1d-baa92ddbcad6`，输入8591、输出717、合计9308 tokens，源调用账与独立HTTP usage及请求ID逐项一致。固定user消息与原失败记录逐字相同，答案和16块正文/来源保持；复验前后Docker全快照及47份源码摘要不变，生效仍16/64和check-v2。第2、3次未发送，其他门禁和420均为0。之前审批拒绝0请求的历史保留，本次停止原因已变为实际Check失败。

**交接**：本次修复仍未通过真实样本验收，Prompt与Docker保持上一轮已部署版本，不自动继续任何外发或修改。STEP18/M5仍BLOCKED、17/18，原R7剩余、其它定向样本及5门禁/420继续暂停。恢复需要后续明确的分析或修复范围。证据：[第1次原始返回及完整请求](execution/evidence/M5/check-scope-terms-retest-20261012/00-fixed_linkpay_16-repeat1.json)、[停止状态](execution/evidence/M5/Evidence-Check-20261012-范围与术语修复复验状态.json)、[复验结算](execution/evidence/M5/Evidence-Check-20261012-范围与术语修复复验结算.json)、[复验后运行快照](execution/evidence/M5/Evidence-Check-20261012-范围与术语修复复验后运行快照.json)。

### Evidence Check 三类样本批量收集与统一诊断（2026-10-12）

**最新范围及停止规则**：用户要求一次性测试后集中修复，并在范围选项中明确选择Check三类样本各3次，共9份；本轮按最新授权允许单样本语义/协议失败后继续收集，不在测试间修改。三类为本次链接支付固定答案/16块证据、既有角色反例/8块、既有标题反例/8块，后两者仅替换当前Check system。全部使用部署生效版本，保持16/64、check-v2解析器及JSON协议；不重新生成答案，不检索/重排/Repair，不跑R7其它验证、5门禁或420。复用同版本同输入第1次实测，再发送8次；前轮失败即停的历史记录保留。

**批量结果**：9份收齐，链接支付三次均有核心两项误报，其中两次摘录不合法；角色反转3/3检出，但第1次把“核对成立、不构成错配”的说明放入issues；角色第2/3次重复定位相同真实错误只记表达改进，未当失败；标题3/3各完整检出原3处错配无额外问题。7/9协议有效，按完整错误清单5/9语义满足预期；不是9个答案全部应pass。合法fail省略conflict继续按现协议保留null，不视为异常。判定依据及完整原始返回见同目录证据。

**调用对账与环境**：新增8 HTTP/8 Check、均200/stop；含复用9份供应商ID唯一，源账与独立HTTP usage/ID一致。本轮输入50959、输出2224、总53183 tokens；含复用总62491。无重试或其它模型职责。前后Docker完整快照及宿主47份源码摘要一致，Prompt、解析器、其它配置未改，16/64不变。当前语义失败不能归因于漏送证据或源码/生效版本错配。

**集中归因与后续最小建议**：模型反复将可能误解、术语关系未知或引用未展开应用当确定错误；另有问题数组混入已排除核对项。两次协议失败是模型删Markdown字符后拼接摘录，原解析器按现协议正确拒绝。建议保持来源标题核验/JSON/解析器，集中压缩重写实质判定与摘录定位两段，不再继续叠加逐样本提醒，不加入强制pass特例、reason关键词过滤或自动放宽定位；候选核心文字在报告中可审阅，尚未修改或验证。后续修复后整组9份回归，保留正反例保护；STEP18/M5仍BLOCKED、17/18，其它延期项保持。

证据：[统一诊断与候选修复方案](execution/evidence/M5/Evidence-Check-20261012-批量诊断报告.md)、[冻结输入](execution/evidence/M5/Evidence-Check-20261012-批量诊断复验输入.json)、[逐次结算](execution/evidence/M5/Evidence-Check-20261012-批量诊断复验结算.json)、[运行状态](execution/evidence/M5/Evidence-Check-20261012-批量诊断复验状态.json)，`run_check_batch_diagnosis.py`和8份新真实结果留存在相同证据目录。

### Markdown 定位与 Check 判定同步修复、Docker 生效及固定9次真实复验（2026-10-12）

**授权与实施**：用户明确批准一起修改Markdown定位容错与Check Prompt，默认/本地Docker同步；固定前轮3类样本各3次、单个失败继续收齐，保持16/64及JSON协议，不Generate、不其他门禁/420。仅app/evidence.py增加成对样式格式等价唯一匹配并恢复连续原文，直接/空摘录兼容；歧义、数值/否定/单位/正文标点变化、删除线/链接目标/未闭合标记仍拒绝，不删除issues或合成pass。settings.py仅Check正文收敛，来源标题检查及输出章节/示例保持。两份必要定位契约同步，不代表整期契约整合。

**本地与Docker**：定位初始RED10 failed/12 passed，最终含纯运算边界的定位23项+Prompt9项+现有Q19协议/修正30项共62 passed。旧两份真实返回回放可恢复Markdown摘录且保留全部fail问题；没有冒充新实网触发。仅重建API，47份app源码宿主/Docker一致，相对更新前只evidence.py/settings.py改变。草稿Check13→14，生效Check来自新代码默认，SHA256 7b6435aaff050de5042d55738e91b224e21763cb9d70e6999714616bc81d5627；成功审计aud-1a12f300dc5-310e0c60、备份/data/check-markdown-update-20261012。生效包pkg-1a12ec2d11b-7c2f2184及全部非Check字段保持，16/64不变；原关键用例未配置限制保留，未发布整个草稿。健康接口346块索引就绪，check-v2/JSON/conflict协议不变。

**真实9次收齐，6/9语义通过**：全部新增请求，无历史结果复用。固定正例/16块三次返回fail（4、4、6问题）仍误报；角色反例/8块三次只报真实收货人VIP反转；标题反例/8块三次均检出原3处错配无额外项。9/9协议有效、raw与parsed均相同，本轮原摘录都精确存在，容错实际触发0次；不能用这9次代替格式差异分支的本地回放证据。所有user消息/答案/证据与前轮3样本逐字同一，测试期间Prompt和源码冻结。

**归因与停止**：正例三次仍将明确排除的代理转账对照当本笔依据；三次将E9/E4/E7一般规则未展开本笔应用关系当错误。第1/3次声称E9短语改写，但原文/答案同一短语；第3次仍因VIP术语未知关系报错，且把“已如实说明、不构成错误”放入issues。新增Prompt部分负例观察更简洁，但没有解决主要误报或全局核对项污染。不能确认单纯缺Prompt条款；更长上下文/引用组织差异只是待检假设，本轮不自动继续补丁、修改样本或扩大模型职责。

**调用身份与恢复**：9 HTTP/9 Check均200/stop，ID唯一，源与独立HTTP usage/ID逐项一致；输入56553/输出2450/合计59003 tokens。复验前后Docker完整快照与47份源码不变。Generate/embedding/rerank/Repair/重试、其它门禁/420均0。定位与部署完成，真实语义整体未通过，STEP18/M5仍BLOCKED、17/18；R7其它剩余/5门禁/420/完整契约收口继续暂停。下一恢复位置为本次正例固定输入与9次原始返回，需要有针对性的对照诊断，不弱化角色/标题保护。

证据：[统一报告](execution/evidence/M5/Evidence-Check-20261012-Markdown与判定修复统一报告.md)、[部署结算](execution/evidence/M5/Evidence-Check-20261012-Markdown与判定修复部署结算.json)、[冻结输入](execution/evidence/M5/Evidence-Check-20261012-Markdown与判定修复复验输入.json)、[逐次结算](execution/evidence/M5/Evidence-Check-20261012-Markdown与判定修复复验结算.json)、[状态](execution/evidence/M5/Evidence-Check-20261012-Markdown与判定修复复验状态.json)及check-markdown-prompt-retest-20261012内9份完整真实记录；代码增量、旧源码、Prompt及部署脚本同目录留存。

### 当前Docker R7定向批量收齐与统一归因（2026-10-12）

**最新范围**：用户明确要求R7定向同样先全部测试、后统一修复，覆盖原7份冻结输入各3次。允许单样本失败后继续收集，不在测试间改Prompt/代码。采用当前本地Docker实际有效文本，保持16/64及check-v2/JSON；5门禁和420未恢复。当前TaskPrep3046字与原候选12220字不同，旧候选通过不混用。前轮标题3次payload/模型/源码/运行快照完全同一，按原证明范围复用，历史记录及候选不覆盖。

**21个位置全部收齐**：新增18次真实HTTP/LLM（TaskPrep9、Check9），复用标题Check3；19/21协议及原话来源通过，9/21完整满足问点覆盖或问题清单核对口径，不意味着12个业务答案均错误。TaskPrep B05 1/3（后两次收货人返利未在有效问点中明确保留）；H06 3/3合法旧v1交接，无Memory调用；H11 0/3（拼接来源quote、核验无target、目标与VIP查询错位）。Check标题3/3；清空场景1为2/3（另一次误把“含”列表当穷尽）；旧8块正例0/3（核对通过项污染、角色/否定错误、任务→排行/VIP→用户等级等无依据推导）；冲突样本完整清单0/3但conflict=true识别3/3。

**统一归因**：模型输出违反现有TaskPrep来源/核验目标要求，现守卫正确拒绝；Check仍误报，raw问题原已存在，非解析器添加。冲突样本不宜硬预设全pass：原c_gen/Generate有yallapay.feature_id及系统知识版本说明，Check输入丢失这些信息，相关缺支持指控受代码输入传递缺口影响；限定“本轮无块”另被误报。不把所有问题归Prompt或为过测弱化原规则；完整Query派生文本、原c_gen、系统说明和每条issue分类在结算中可复核。仅保存原始输出及分析，没有改业务代码、Prompt/默认、解析器、配置或Docker。统一最小建议为TaskPrep问点/来源/模式三处、Check实质问题筛选、补传已有来源/系统范围事实，尚未实施。

**请求与环境**：18次新增均200/stop，无重试或回退；输入57984/输出8936/总66920 tokens，含复用21份总82757，ID唯一、源与独立HTTP usage/ID一致。Docker前后所有配置/Prompt/47份app摘要一致，宿主源码一致。无Generate/Repair/Memory/embedding/rerank/5门禁/420，本轮不重跑历史本地回归。证据：[统一报告](execution/evidence/M5/R7-20261012-批量定向统一报告.md)、[冻结输入](execution/evidence/M5/R7-20261012-批量定向输入.json)、[逐项结算](execution/evidence/M5/R7-20261012-批量定向结算.json)、[状态](execution/evidence/M5/R7-20261012-批量定向状态.json)，新原始记录在r7-collect-20261012-results。

**恢复**：当前Docker版本R7定向收集完成，统一修复未开始；原R7候选仍未发布，历史停止记录保持。STEP18/M5仍BLOCKED、17/18，5门禁、420、完整语义结算及正式契约整合继续暂停。下一恢复依据为上述统一问题分类和完整固定输入，不能仅用模型fail统计代替实质正确性，也不把本次职责测试称为端到端功能验收。

### 2026-10-12：统一最小修复部署与固定9类27次复验

用户明确批准统一报告最小方案：一起修复TaskPrep、Check Prompt和输入传递缺口，同步默认文本和本地Docker；保持16/64、解析器及JSON；固定原7类和前轮16块正例、角色反例各3次，单次失败继续收齐；不生成答案、不跑5门禁/420。本轮范围已执行，没有测试中途修改或追加模型调用。

**实现与部署**：仅两份应用源码变化：settings.py整理两职责默认Prompt；evidence.py保留既有feature_id，并将已有KNOWLEDGE_VERSION_NOTE、本轮证据数量/功能来源传给Check/Repair。元数据与系统范围放在E正文之外，不能充当新增业务规则。parse_check、Markdown定位器、EvidenceChecker AST及TaskPrep解析源码保持；全部JSON协议/其它Prompt/知识正文保持。必要输入契约同步kb-qa正式契约§10.3及STEP18草稿。局部96通过/109排除；仅重建kb-api。原包pkg-1a12ec2d11b-7c2f2184保留16/64；草稿14→15仅同步两Prompt及必要身份，其它草稿/已发布配置保留，没有整包发布R7候选。健康就绪、索引346块；主机/容器47份源码一致。部署审计aud-1a12f529e24-92ea8d19，备份/data/r7-unified-update-20261012。

**全部27次新请求收齐**：TaskPrep9、Check18，deepseek-flash，温度分别0.2/0、思考关闭。协议26/27，完整问点/身份/问题清单核对15/27；B05 3/3、H06旧版声明3/3、H11 1/3、标题3/3、清空场景1为2/3、旧8块0/3、隔离冲突0/3、16块正例0/3、角色反例3/3。fail型反例正确检出计通过，不能以raw fail代替测试失败。H06只证明合法旧版定位声明，没有执行Memory或证明旧版已取得。

**剩余归因**：H11第2次原JSON漏mode，严格解析正确拒绝；第3次把fixture中partial旧回答标为clarification，现有绑定要求clarify，离线_matches核对拒绝（非整轮调用）。Check在元数据/系统范围补齐后不再报原功能/版本缺依据，但仍把本轮无对应块误当全库否定。16块正例忽略明确排除的代理转账对照；还出现answer_span有“付款人”却说省略、E1有“VIP积分”却说原文无此名称。旧8块仍将资格推成计算细则/排行、一般来源推成本笔适用；不可借16块倒改旧预期。清空场景1确有虚构同条件冲突，应fail；2次仅检出该项，另1次多报原样术语。实质误报已在模型原始返回中出现，不能归为解析器制造，也不能笼统归为Prompt还缺提醒。

**结算与恢复**：27 HTTP均200/stop、27 provider ID唯一，源/独立HTTP的身份、usage、正文逐项一致；输入119367/输出7837/合计127204 tokens。前后完整Docker快照及47源码不变；Generate/Memory/Repair/embedding/rerank/重试、5门禁/420均0。源码/默认/部署更新完成，真实验收未通过；STEP18/M5保持BLOCKED、17/18，正式契约整合未完成。原始27文件和历史证据保留，人工核对另存；不自动追加修订/复验。下一恢复依据为本次H11两项及Check范围/原文读取误报的固定完整载荷，不弱化角色/标题保护或使用强制pass/解析器豁免。

证据：[统一报告](execution/evidence/M5/R7-20261012-统一修复复验统一报告.md)、[局部验证](execution/evidence/M5/R7-20261012-统一修复-局部验证.txt)、[部署结算](execution/evidence/M5/R7-20261012-统一修复部署结算.json)、[冻结输入](execution/evidence/M5/R7-20261012-统一修复复验输入.json)、[逐次结算](execution/evidence/M5/R7-20261012-统一修复复验结算.json)、[复验后快照](execution/evidence/M5/R7-20261012-统一修复复验后运行快照.json)。脚本deploy_r7_unified_20261012.py/run_r7_unified_retest_20261012.py/settle_r7_unified_20261012.py在同目录；人工结算不修改原始返回。

### 2026-10-12：当前版本百分比与140条单轮统计准备

用户要求查看当前版本错误百分比，并提出140条各一次统计异常。本轮先核对同版本27次：完整核对失败12/27=44.4%，TaskPrep失败2/9=22.2%，Check含误报调用10/18=55.6%，协议异常1/27=3.7%（包含于失败）。不混合不同历史版本；这些定向样本比例不是线上错误率。

140条来源为既有业务120＋历史边界20；当前Docker快照与前轮完全一致、47份源码匹配，16/64保持。隔离完整流程和固定清单已准备，仅四个代表fixture零调用检查。真实执行命令被自动审批拒绝：本批敏感载荷发送至api.deepseek.com与dashscope.aliyuncs.com缺少批次/目的地明确批准，超出此前定向授权。没有绕过；新增外部调用0，140尚未启动，业务代码/Prompt/配置/部署未改。保留原5门禁/420暂停，不改变验收标准。恢复须明确批准本批外发，核对同一摘要后从单轮批次执行器启动；失败继续收齐，之后分层统计系统异常/实质错误/Check误报，合法澄清与冲突保留不算异常。

证据：[可审阅外发与统计范围](execution/evidence/M5/R7-20261012-140单轮外发与统计范围.md)、[140固定输入](execution/evidence/M5/R7-20261012-140单轮输入.json)、[现行生效快照](execution/evidence/M5/R7-20261012-140单轮运行快照.json)、[当前百分比](execution/evidence/M5/R7-20261012-当前百分比与140单轮准备.json)。当前STEP18/M5仍BLOCKED、17/18；本轮只准备统计，不结算验收通过。

### 2026-10-12：获批140条单轮收齐与统一分析

用户明确批准本批清单发送至api.deepseek.com和dashscope.aliyuncs.com，140条各一次，失败继续收齐；此前外发审批缺少批次授权的问题已解除。本批120业务组合及20历史边界全部收齐，原有Generate、最多一次Repair及复查保留，没有追加整条重试或其他测试范围。

**当前观测**：系统异常2/140=1.4%（TaskPrep的history_source_unproven）；最终业务错误/漏答10/140=7.1%（采用业务输出63条，其中10/63=15.9%）；至少一轮Check误报54/140=38.6%（数字代码44条、模型29条，重叠19条）；另任务/冲突说明缺口5条、Check判断歧义5条单列。类别可重叠，69/140=49.3%的用例过程至少有一项确认问题，不是线上错误率或最终答案错误率。Check运行104条/161次，92次至少含误报；41条修正后Check仍失败而未交付业务回答。缺证据、正常澄清及冲突保留不统一当错，不能将74条insufficient直接计为错误。

**统一归因**：数字守卫把T/列表/E编号、提问时间及否定引用的旧条件当作新增业务数字；Generate有点名无块清单，Check只收已提供功能，形成输入不对等；模型仍将收货人规则未知推成否定并对忠实概括误报；brief首充摘要省略付款人限定，6条采用答案扩大到收货人计数；8条付款人返利答复遗漏资格条件，其中3条B06的16块未召回referral条件。TaskPrep来源quote不连续、旧版消息ID/version拼错及澄清目标kind错误、完整更正句被历史前置，以及2条测试资料矛盾未显式落到用户文本分别记录。Check有效抓到的错误草稿与实际交付错误分开；有歧义的IAP映射/段落/展开范围不强计误报，不倒改测试预期。

**条件与请求**：Docker前后完整快照一致，47份源码、Prompt、配置整包、draft/package及16/64保持。本批为同源码/配置的隔离内存生产函数链路，不写生产会话/配置/知识索引。850次DeepSeek聊天、335次DashScope embedding、104次DashScope rerank，共1289 HTTP，均200。源码ledger聊天输入1923007/输出197238/总2120245 tokens；32次Generate独立旁路usage/供应商ID未收齐，仅使用源ledger，不能声称全部独立用量对账；完整待检草稿在Check请求中仍保留。当前标准证据对应四份原PRD哈希一致，140原始记录哈希与批次状态一致，原始失败未覆盖。

**边界与恢复**：本批统计/统一分析已完成；本轮未修改业务源码、Prompt、默认文本、运行配置、解析器或JSON协议，未重新部署，5门禁和420未跑。报告提供可统一处理的最小集合，尚未实施；不因本轮统计把M5/STEP18改为通过。STEP18保持BLOCKED、17/18，正式契约整合未完成。恢复位置是140单轮统一报告及逐例审阅，不混用先前版本比例、不自动追加外发或修复。

证据：[统一报告](execution/evidence/M5/R7-20261012-140单轮统一报告.md)、[逐例统计与问题判定](execution/evidence/M5/R7-20261012-140单轮统计与逐例审阅.json)、[140运行状态](execution/evidence/M5/R7-20261012-140单轮状态.json)、[冻结输入](execution/evidence/M5/R7-20261012-140单轮输入.json)、[前快照](execution/evidence/M5/R7-20261012-140单轮运行快照.json)、[后快照](execution/evidence/M5/R7-20261012-140单轮后运行快照.json)。离线统计脚本assess_r7_once_20261012.py不调用模型，保留全部人工判定与可裁量项。

### 2026-10-13：A+B最小修复的离线验证与本地部署

**授权与结果**：用户批准A+B最小方案，保持16/64、JSON协议、解析器与Check Prompt；先离线回归，通过后同步默认文本并更新本地Docker；索引若发现预期两块之外的变化则停止；本轮禁止真实模型外发、5门禁与420。A已实施、默认与本地运行配置已同步并完成Docker核对；B只形成两处可审阅候选且离线通过，正文与索引均未应用。B生效需要调用DashScope embedding发送这两块正文，受本轮不外发边界限制；未复用旧向量伪装更新，未留下下次重启会自动外发的正文变更。

**A实际改动**：仅util/evidence/pipeline/main/settings五份应用源码。数字守卫共同排除行首列表序号、本轮已验证任务T编号及实际证据E引用编号，保留业务金额/比例/资格数字与未知编号的原守卫。把已有“点名功能/本轮无对应证据功能”清单传给Generate、Check、Repair及复查，放在E正文之外；不新增业务证据。Generate默认一句和无块提示改成“本轮未提供对应证据，不代表全知识库没有规则”；后处理兼容新旧缺证据提示，纯缺证据提示仍为拒答，含已有支持内容的部分回答沿原分类处理。日期、否定旧条件、合理计算值、用户数字全局白名单等语义问题本轮未改。Check职责Prompt、parse_check、Markdown投影/定位、JSON与版本标记保持。

**B候选与索引停止门**：仅补回两块首充摘要的付款人限定：`recharge.flow-main`和`yallapay.logic-pay`。原PRD、chunk ID、标题、锚点、功能/库归属、块边界保持。部署前现有文档/索引346块全部一致；候选覆盖对账及部署后实时索引对账均只有预期两块正文hash变化，无新增/删除、其它块变化或超长块。索引扩大范围的停止条件未触发；实际停留原因是两块重算embedding需要外发。运行语料仍保持原版本。

**离线验证**：新增用例先复现编号误判、缺证据清单传递及新措辞分类缺口；最终同一组7个测试文件在宿主机和Docker均`259 passed`、零失败，B用例通过候选覆盖读取。Docker进程清空两模型Key并将socket连接直接拒绝，未调用真实模型；覆盖消息构造、实际TestClient编排、业务数字反例、Markdown定位/JSON、原编排回归及PRD→候选切块→E正文角色限定。宿主机1条既有LibreSSL警告、Docker1682条既有datetime/anyio弃用警告，不作为业务失败。只读部署核对脚本最初出现跨Python版本AST摘要差异和健康字段名断言错误，改为同容器解析前后源码、依据现有健康字段后全部通过；未改应用为脚本过测。259项不等同于真实模型验收或五个发布门禁，也不证明Check误报比例已降低。

**生效与保护**：仅重建kb-api。旧包`pkg-1a12ec2d11b-7c2f2184`保留，窄同步后的本地包`pkg-1a1335c0a09-e4993063`生效；草稿15→16仅同步Generate同一句，其余R7草稿、配置extra/draft_extra/publish_ops保持，没有整包发布R7候选。原修订测试按既有机制标旧，未执行门禁。同步审计`aud-1a1335c09fd-7cb06391`成功，配置/测试簿备份在`/data/ab-minimal-update-20261013`。部署前活动问答0、旧缓存待迁消息0、Memory待embedding0；启动完成后Memory新增0/失败0/跳过109，实时健康/索引就绪且346块。实际运行47份源码与已验证候选逐项相同；Check文本SHA256仍为`3663830b4d69e98598e4c14635c00af9ace0bacaa60b32734dc6749cd743663b`，保护AST前后一致。一次性脚本首次因未设置PYTHONPATH在import阶段停止，修正导入路径后才写配置，没有额外应用/索引变动。

**证据与恢复**：[离线结算](execution/evidence/M5/R7-20261013-AB-离线回归结算.json)、[A源码差异](execution/evidence/M5/R7-20261013-AB-源码差异.patch)、[B两块候选](execution/evidence/M5/R7-20261013-AB-brief候选.patch)、[B候选清单](execution/evidence/M5/R7-20261013-AB-brief候选清单.json)、[部署结算](execution/evidence/M5/R7-20261013-AB-部署结算.json)、[部署后对账](execution/evidence/M5/R7-20261013-AB-部署后核对.json)、[启动日志](execution/evidence/M5/R7-20261013-AB-Docker启动日志.txt)、[源前与候选归档](execution/evidence/M5/R7-20261013-AB-源前与brief候选.zip)。源前快照、部署前置条件、运行源码摘要及两个本地脚本同目录保留。恢复B时先按候选清单重新对账当前346块及原PRD，只有独立获准两块embedding外发后才应用正文/增量索引；任何预期外变化先停止报告。A回退仅撤销保存差异并恢复窄同步前配置，不覆盖其它既有改动。本轮模型请求/5门禁/420均0，STEP18/M5仍BLOCKED、17/18，真实效果、R7余项及完整契约整合未完成。

### 2026-10-13：B两块摘要与embedding索引获批生效

**本轮范围与结算**：用户明确批准B两块修复正文发送至`dashscope.aliyuncs.com`做embedding、应用两处摘要并更新本地索引；预期两块之外的变化即停止，保持16/64、JSON协议、解析器和Check Prompt，不做真实问答、5门禁或420。本次B授权项完成，VERIFIED；此前B不外发阻塞解除，A保持前轮部署版本。STEP18/M5仍BLOCKED、17/18，真实问答效果与整体验收未结算。

**正文/索引变更**：仅实际应用已冻结的`recharge.flow-main`和`yallapay.logic-pay`付款人限定，两份brief与前轮候选逐字相同；原PRD保持。更新前全量346块文档/索引一致，候选变化恰为两块，无新增/删除或预期外变化。在既有Indexer/ModelClients上加一次性执行保护：embedding仅允许一批两个固定正文至既有HTTPS embeddings接口，拒绝第二次请求、其它正文、索引删除和非授权块写入；没有改应用源码。实际更新2块，point ID/块身份、标题、锚点、功能/库归属保持；其余344块逐点比较正文、完整payload和vector摘要均不变。更新后正文hash与实际索引346块全部一致，无失败或超长块。

**外发证据**：实际1次HTTP200，输入2块，模型`text-embedding-v4`、维度1024，两条向量均有效。供应商ID/请求ID`1237a797-3a8c-9e7e-aa88-b2d7ad8bd98d`，usage输入/总计611 tokens。输入正文SHA256分别为`d32ef73dac7fa91c4d5319dcd4ae048dd561618333f3c57d7d8eb9ada72a9fab`、`ec59580377932d8bd86304c3f15cb494fb90c4bd9e309856fadd4aa1d434d9b8`，与前轮候选一致。执行器禁用DeepSeek，未调用聊天、重排、Generate、Check、Repair或额外embedding。更新审计`aud-1a133aa3373-40f12fb7`成功，旧两点完整payload/vector及346点摘要备份在`/data/b-brief-index-update-20261013/before.json`；两份旧摘要另有本地归档，回退只涉及本次两块。

**验证/运行状态**：实际brief而非候选覆盖的`test_ab_brief_scope.py`为`4 passed, 1 warning`（既有LibreSSL），验证原PRD角色限定经切块/Generate消息构造保留，不调用真实问答。复用前轮候选259项离线结果的前提保持，未重跑或扩大门禁。本地API暂停后应用及索引，随后恢复；启动完成、健康/索引就绪、346块，Memory新增0/失败0/跳过109，无自动额外模型外发。生效包`pkg-1a1335c0a09-e4993063`、草稿16、16/64保持；配置文件及47份应用源码摘要与A部署后逐项相同，因此Check文本、解析器/Markdown定位及JSON协议未变化。健康/知识点读取属于本轮运行核对，不构成问答复验。

**证据与恢复**：[索引预检](execution/evidence/M5/R7-20261013-B-索引预检.json)、[更新结算/供应商返回](execution/evidence/M5/R7-20261013-B-索引更新结算.json)、[更新后核对](execution/evidence/M5/R7-20261013-B-更新后核对.json)、[实际摘要离线检查](execution/evidence/M5/R7-20261013-B-离线验证.json)、[摘要原文备份](execution/evidence/M5/R7-20261013-B-摘要原文备份.zip)。窄执行器`update_b_index_20261013.py`同目录保留；前轮候选patch/清单与历史证据保留。下一阶段如获批问答复验，须以当前A+B生效源码/配置/346块新索引为版本边界，不沿用旧140统计作为修复后误报率；本轮真实问答、5门禁与420均0。

### 2026-10-13：A+B生效版同组140条单轮获批收齐与同口径比较

**授权与版本**：用户批准当前本地Docker生效A+B版本，将同组140条输入发送至api.deepseek.com和dashscope.aliyuncs.com，各一次完整链路、失败继续收齐、期间不修改，不跑5门禁和420。沿用上一轮隔离生产`_ask_flow`执行器，当前Docker47份源码、配置/9个Prompt及346块payload/vector逐项冻结，140条输入及fixture条件与上一轮相同；原有最多一次Repair/复检保留，未追加整条重试。生效包pkg-1a1335c0a09-e4993063、草稿16、16/64及Check保持；测试前后源码、配置、Prompt、完整索引快照一致。测试写隔离存储，不写生产消息/Runtime/索引，不覆盖生产SQL、HTTP路由或UI。

**收集与统计**：140/140、零执行器失败、零逻辑重跑；1273次真实HTTP全部200（DeepSeek chat834、DashScope embedding333/rerank106），48次原流程Repair。系统异常0/140（旧2）；最终业务答案错误11/140=7.9%（旧10/140=7.1%）；另任务/冲突说明漏答3条（旧5），错误漏答去重14/140=10.0%（旧15/140=10.7%）。至少一轮Check含确定误报46/140=32.9%（旧54/140=38.6%）：数字守卫39、模型8、重叠1。最终答案交付按answered/partial/conflict且无系统异常口径69/140=49.3%（旧63/140=45.0%），不代表全部正确；11/69已交付业务错误=15.9%，另1条交付未外显冲突。末轮报项全为误报而soft-block37条，不能据此断言草稿没有其它未检出错误。Check106条/154调用，85fail/69pass；108项逐项审阅，100误报、3有效错误摘录、5歧义。4条Check歧义及2条业务措辞裁量单列，不计确定误报或错误。源码ledger输入1874836/输出196732/合计2071568 tokens；17次流式独立旁路usage/供应商身份未收齐，以源码ledger记录，不声称全部独立对账。

**原因与影响**：A的窄数字格式豁免未覆盖加粗/括号列表、带状态任务编号和待核旧条件/提问日期；73项数字误报均定位所有出现位置。模型仍有同义标题误判、未知被推否定、忽略全文已有条件、术语原样仍判不同、虚构标题，以及承认不构成错误仍列issue等；不能全归因Prompt过严。B付款人限定已进入实际E，4条输出仍扩大到收货人首充；9条实际交易返利结论未保留绑定周期（6条Check已有条件，3条B06未召回）；B03错误保留付款人首充未知、H11拒绝已核定VIP换算。H02-不重复被Check误报后Repair将收货人返利/任务未知改成不能/不会且复检pass。H06仍请求a2加version1；旧澄清第二项仍target.kind与Runtime不符；B02冲突fresh正文未指出相反属性。单次模型及生成文风波动使20条误报消失又12条新增、15条新增交付又9条退回，不将全部净改善归因A+B或宣称稳定达标。

**结算、证据与恢复**：授权统计收齐与统一分析完成；产品源码/Prompt/默认文本/知识/配置/解析协议未修改，不追加外发、5门禁或420。STEP18/M5仍BLOCKED、17/18，正式契约整合未完成。恢复入口：[统一报告](execution/evidence/M5/R7-20261013-AB-140单轮统一报告.md)、[统计及140逐例审阅](execution/evidence/M5/R7-20261013-AB-140单轮统计与逐例审阅.json)、[全部issue明确决策/数字上下文](execution/evidence/M5/R7-20261013-AB-人工审阅决策.json)、[状态及原始结果SHA](execution/evidence/M5/R7-20261013-AB-140单轮状态.json)、[授权/口径](execution/evidence/M5/R7-20261013-AB-140单轮授权与口径.md)。前后运行/知识快照、140份单例完整输入原始输出、运行及离线审阅/报告脚本同目录保留。所有issue需明确分类，无默认未列即误报。建议后续只评估实际数字格式、生成/修正角色条件、Check语义及历史绑定/冲突说明的窄集合，本轮未实施新修复。

### 2026-10-13：停用本版本代码数字守卫、窄调 Check 的源码与离线验证

**最新授权与范围**：用户明确决定本版本暂时去掉代码数字守卫，集中处理报告“至少一次 Check 误报”，其余比例当前可以接受；随后批准四项 Check Prompt 窄调：同义标题、未知角色权益、全文限定核对、issue 只列实际错误。本决定覆盖此前“保持 Check Prompt 不变”的限制，但保持 16/64、严格解析器、JSON 协议、最多一次 Repair、预算及暂不外发。未扩展到其它业务比例、原文切块清洗、索引或历史绑定修复，也未改历史报告判定。

**依据与本次改动**：旧批次 46/140 出现至少一次误报，数字守卫涉及 39 条、模型自身涉及 8 条，重叠 1 条；A 只豁免窄格式，仍漏掉加粗/括号/状态任务编号，且日期与历史待核条件本就未覆盖。源码 `main.run_check` 现在直接保留模型解析结果，不追加 `number_issue`；`post_check_answer` 不运行数字集合比较，内部兼容键 `numbers_ok=None` 表示未运行，不伪装通过；旧纯函数保留用于诊断，不在交付链路执行。模型发现的金额、期限、比例、单位和角色关系错误仍可 fail、修正并复查；模型漏判数字错误时，本版本明确不再有代码数字兜底。

**Check 窄调**：27 条模型误报分布在 8 个案例。原 Prompt 已有一般性宽容规则，真实输出仍违反；本次将四项边界改为明确核对步骤，强调不能从未列角色推否定、不能局部摘录后声称全文遗漏、先核对同一来源再判断标题错配、逐项剔除已认定正确的检查记录。保持真实来源错配与数字/角色反例要求，不把旧误报答案一律改成应 pass，也不在解析器按 reason 关键词删除问题；实际答案有错而 reason 写反时，要求模型纠正理由并保留真实错误。`settings.py` 除 CHECK_PROMPT 外 AST 相同，Prompt 第 1、4～7 节逐字相同；其余 44 份应用源码与 AB 批次快照一致，包含解析器及输入构造。源码默认 Check SHA256 从 `3663830b4d69e98598e4c14635c00af9ace0bacaa60b32734dc6749cd743663b` 改为 `f4a9d15900cf808ccc10502bc85de0ec62831dd3b2b6d63148b84953ae17767e`。

**验证与限制**：6 项针对用例先失败后通过，覆盖时间/任务编号不会再覆盖模型 pass、业务数值错误的模型 fail 仍保留、后处理不再执行守卫。10 个相关测试文件共 307 passed、1 failed、2 warnings；唯一失败为 `test_answer_process.py::test_process_is_detailed_persisted_and_does_not_add_model_calls` 第 32 行过程文案“按原句查询规则”断言，独立进程加载本轮改动前源码同样失败，已确认既有失败，未改断言或扩大修复。全部 154 次历史 Check 原始输出经同一解析器离线重放，140 pass / 14 fail 及全部 35 条模型 issue 均保留。真实 Check 派发在隔离配置、受控响应下取得新默认 Prompt；带保存值的槽位仍尊重保存值。测试清空模型 Key 并阻断 socket 连接，外发 0；上述是宿主机离线编排/协议证据，不是新 Prompt 的模型语义通过证据。8/140 只是旧批次模型误报归因，不是新版误报率。冻结了 18 次原始 Check 请求的引用与 SHA，覆盖 8 个误报案例及真实抓错案例，供后续在原输入上核对。

**生效与交接**：本轮只改源码及必要契约记录；只读核对 Docker 仍是旧 main/pipeline/settings、原 Check SHA、16/64，未重建、未写运行配置/草稿、未改知识与索引。当前生效包 `pkg-1a1335c0a09-e4993063` 的 Prompt 槽位为空，回退源码默认；后续重建才使用新默认。草稿保存了 9 个独立槽位，后续发布前需窄同步 Check 并核对其余槽位，不能整包覆盖。正式契约 §5/§7/§10.3 仅同步此次用户确认的临时行为及窄调边界，不代表完整契约闸门完成。数字守卫停用的源码/离线项 VERIFIED；Check Prompt 源码已实施，真实误报效果待验证。M5/STEP18仍未结算通过，不自动追加真实问答、5门禁或420。

**证据与恢复**：[离线验证与原输入清单](execution/evidence/M5/R7-20261013-数字守卫停用与Check窄调-离线验证.json)、[可读 Prompt 差异](execution/evidence/M5/R7-20261013-数字守卫停用与Check窄调-Prompt.diff)、[本轮增量补丁](execution/evidence/M5/R7-20261013-数字守卫停用与Check窄调-增量.patch)。恢复时先核对源码及运行包是否变化；下一步为本地生效与另获授权后的固定输入真实模型复验，不用历史输出或 mock pass 冒充新版效果。既有过程展示断言失败单列，不为当前数字/Check 修复放松断言。

### 2026-10-13：停用数字守卫与 Check 窄调本地生效，同组140条单轮复测结算

**本次授权与生效**：用户明确要求“再测一遍140条测试用例，然后按照之前的报告输出比例”，据此将已批准的 main/pipeline/settings 三份源码应用到本地 Docker，再沿用上一轮隔离生产 `_ask_flow` 链路调用真实模型。当前47份源码与宿主测试源码相同；其它44份、严格解析器/JSON、16/64、模型/预算/配置文件、其余8个Prompt保持。生效槽位为空，使用新默认 Check，SHA256 `f4a9d15900cf808ccc10502bc85de0ec62831dd3b2b6d63148b84953ae17767e`；生效包 `pkg-1a1335c0a09-e4993063`、草稿16不变，独立草稿槽没有发布。启动 Memory 新增0/失败0/跳过111，346块索引就绪、启动错误为空；前后运行快照及知识完整payload/vector相同，与上批知识相同。

**范围与收集**：同组120业务组合+20历史边界，140个case对象与fixture条件逐项与AB上轮相同，各一次、4并发、失败继续收齐；原流程最多一次Repair/复检保留。140/140、零执行器失败、零整条重试；394秒收集，11次Repair，真实HTTP1187次全部200（DeepSeek chat754、DashScope embedding329/rerank104）。供应商成功不等于业务链路成功。测试仅写隔离存储，不写生产消息/Runtime/Memory/索引，不覆盖生产SQL、HTTP路由/UI。运行期间未改产品；收齐后仅离线核对，追加模型调用0，五门禁/420/新修复均未执行。

**同口径比例（分母140）**：系统异常3=2.1%（上轮0）；最终业务答案错误10=7.1%（上轮11=7.9%）；任务/冲突漏答3=2.1%（上轮3）；业务错误/漏答去重13=9.3%（上轮14=10.0%）；至少一次Check误报9=6.4%（上轮46=32.9%）；数字守卫误报0（上轮39=27.9%）；模型误报9=6.4%（上轮8=5.7%）；交付98=70.0%（上轮69=49.3%）。最终状态answered26/partial43/conflict29/insufficient38/clarify1/系统异常3。交付不等于全正确，确定业务错误10/98=10.2%，另1条交付未外显冲突；无已确认业务/任务错误交付87/140=62.1%，两条关系保留歧义不作为合格证明。标签可重叠，不相加，不把此案例误报比例称标准FPR。

**实际Check与归因**：104条/115次，原始模型pass98/fail17；38项显式独立审阅，25误报/9有效错误摘录/4歧义。115次原始输出经同一解析器与保存结果逐项一致，代码新增数字issue及后端状态覆盖均0。末次fail阻断6条，4条末次issues全误报，不能推定这些草稿无其它业务错。仍有同来源父标题、未知角色推否定、正确项入issues、忽略全文、跨源VIP口径、将未给具体换算结果当拒绝通用比例等模型问题。H07真实VIP十级数量错、H11真实另章节标题错、B05角色误读、B06错误转账场景仍按有效抓错保留，未放松业务数字/期限/角色真值。模型误报7个旧案例消失、8个新增，不能声称Prompt窄调已降低模型误报；总误报45个消失、8个新增，净少37，主要来自停用代码数字守卫。交付新增34/退回5、净增29；单轮波动不证明长期概率或稳定达标。

**其它异常与边界**：3条系统异常为B02-followup的no_sources/partial_sources/source_conflict，TaskPrep将原输入第二问拆写为不存在的完整来源引文，`history_source_unproven`严格校验拒绝，发生在Check之前；不重跑消除。最终7条收货人首充角色扩大、7条实际返利资格不完整，两类重叠；B02-fresh未解释返利机制即称无同名定义，B06-fresh Repair拒绝已核定VIP财富口径。10条业务错与3条任务缺口按原PRD/冻结标准保留；H06仍a2+version1、旧澄清第二项kind错、B04冲突correction未外显相反属性。业务歧义B04-fresh/followup完整统计规则与保留关系措辞单列；Check锚点/特定交易证据措辞/展开范围4项单列，不默认为误报或正确。

**证据与恢复**：[统一报告](execution/evidence/M5/R7-20261013-NGCHK-140单轮统一报告.md)、[统计及逐例审阅](execution/evidence/M5/R7-20261013-NGCHK-140单轮统计与逐例审阅.json)、[38项人工明确判定](execution/evidence/M5/R7-20261013-NGCHK-人工审阅决策.json)、[同口径比较及案例变化](execution/evidence/M5/R7-20261013-NGCHK-与AB同口径比较.json)、[完成状态及每例SHA](execution/evidence/M5/R7-20261013-NGCHK-140单轮状态.json)、[运行/解析结算核对](execution/evidence/M5/R7-20261013-NGCHK-结算核对.json)、[本地部署结算](execution/evidence/M5/R7-20261013-NGCHK-部署结算.json)。输入SHA `97b28a436940eddec38f42444f57805a53b3019e42305caf39479f1541c749c6`、运行快照SHA `ff7a04161772cf961d59d96516ae7d892385025c0bc78bbb2a8503a3a7e5c280`；前后运行/知识、140份原始输入输出及用量、批处理/离线审阅脚本同目录保留。源码ledger输入1720534/输出182493/合计1903027 tokens；24次流式独立旁路未收齐usage/供应商身份，已取得字段逐次一致，不称全部独立对账。本次授权的复测与报告完成，本地Docker已生效；STEP18/M5仍未结算通过、17/18，正式契约整体整合及五门禁/420未完成。307通过/1既有过程文案失败属于前轮离线验证，未改写成本轮全部通过。后续发布独立草稿槽须窄同步Check以免覆盖新默认，本轮未发布。


### 2026-10-13：输入缺口与Prompt窄修，本地生效；同组140为84.3%，90%+未达标

**当前授权与验收**：用户批准先修确定输入缺口，再窄调剩余模型问题，重新跑同组140条，以最终输出符合冻结场景预期的比例验收，目标严格90%+即至少127/140。基线已通过显式逐例审阅重放116符合/22不符/2歧义；本次不得默认Check pass或交付即合格，歧义不计通过，正确无证据拒答/条件提示/澄清可以合格。该目标不替代M5/STEP18正式门禁，仍17/18、BLOCKED。

**实际修复**：仅四份源码。Generate补已有实际heading（JSON转义、未知不猜），Recall身份行补真实version_no/is_current（缺失null）；正文、hash、身份/版本/权限保护及全部解析器不变。Rewriter窄补链接支付权益问点相关vip/referral/checkin-task检索范围；Generate分离角色与计数/礼包、归属/资格/实际结果，允许证据明确支持的通用口径应用、机制解释及正文冲突外显。TaskPrep补连续共享来源引文和旧澄清选项类别；Recall不混当前ID和旧版本。Check保留来源/数字/资格核验，按全文主张→全部E→实际差异组织实质判断，Repair把反馈视为候选而以原E独立复核。未写入固定业务真值、不按reason关键词后台放行、不改变16/64、JSON、一次Repair及预算，数字守卫继续停用。

**离线证据**：Generate新7例先7失败后通过；Recall4项缺属性失败后新5项通过。合并冻结版全量pytest为768通过/1失败/4跳过/2既有警告；唯一失败test_answer_process第32行过程文案断言，用本次修改前47源码独立复现同一失败，未改断言。四源其余43份逐项不变，函数仅generate_messages、Recall._messages、build_repair_messages变化；Check输出章节和全部JSON/解析器保持。静态/受控测试不代表真实语义效果。

**运行生效**：已构建四源本地Docker，Generate有保存正文，因此仅窄同步其system_prompt至新包pkg-1a134ab9d8e-85d6aac7、草稿17；其余配置、独立Prompt草稿保持，活动槽为空采用源码默认，其它Router/Smalltalk/Clarify/Restate保持。47源与宿主相同，346块payload/vector及按来源身份比较正文相同，健康/索引就绪，无启动错误。启动前活动执行/待迁移/待embedding均0；不改知识。一次性迁移首次在import阶段缺PYTHONPATH停止，修正后才写配置。

**授权与唯一批次**：同140执行器和无默认通过的主验收工具已核对，case对象与原批相同。首次执行命令在进程启动前被自动审批拒绝，因具体数据/目的地授权不足，0请求；用户随后明确批准原题目、所需业务块、合成历史/版本及受控冲突fixture向api.deepseek.com/dashscope.aliyuncs.com的一轮复测。授权后运行/知识重新核对相同，才执行唯一IFP批次，140各一次、零整条重试，未绕过审批。

**本轮主验收**：140/140收齐，最终输出显式逐例审阅118符合/20不符/2歧义，84.3%；比NGCHK基线116/140提高1.4个百分点，目标至少127条未达到。原22不符中12本轮符合、9仍不符、1歧义；原符合新增10不符及1歧义，旧2歧义转1符合/1不符。业务真值与预期没有改变，歧义不计通过。任务/历史的几个输入缺口有实际改善，但不能由局部通过推定整体完成。

**辅助比例与归因**：系统异常0/140，最终业务错11/140（7.9%），任务/约束错7/140（5.0%），业务/任务去重18/140（12.9%）；至少一次模型Check误报3/140（2.1%），数字守卫误报0，最终业务交付105/140（75.0%）。35条未业务交付含30正确无证据、1合法条件不足、1合法澄清、1错误历史依赖未完成、2Check阻断。交付105中11业务错/6任务错/2歧义，86明确符合。Check107案例112次、pass105/fail7，5Repair；28issues为26误报/2有效/0歧义，末次阻断2条均误报issue，但H02草稿另有真实计数错未被捕获，未拿该错为误报辩护。

**运行/协议结算**：前后运行快照完全相同，47源和宿主相同；346块payload/vector及按path/chunk_id比较内容相同，原始后采快照保留，归一仅chunks数组顺序。112次原始模型Check严格重放与保存状态/issue一致，后端新增数字issue/覆盖状态均0。HTTP1197全部200（chat752/embedding338/rerank107），源码ledger输入1786532/输出187006/合计1973538；34次流式独立旁路usage未收齐，已有字段逐次一致，不称全部独立对账。运行381秒；期间及收集后产品/知识没有再改，离线审阅新增模型调用0。

**未完成与后续边界**：90%+目标未完成；仍有7条收货人首充扩大、5条返利资格漏限或错判，空历史编候选、独立题误依赖、明确场景不利用、错误更正有据旧句、不遵守去重，以及2条误报阻断。最小后续候选聚焦这些实际主张，不再泛化成补数字清洗或放松业务校验。当前只实施并复测一轮，不自动追加模型请求、第二轮修改或远端发布；五门禁/420未跑，STEP18/M5仍BLOCKED、17/18，正式契约整合未完成。后续独立草稿发布需窄同步五个已改槽及Generate，避免旧保存文本覆盖新默认。

**结果证据**：[统一报告](execution/evidence/M5/R7-20261013-IFP-140单轮统一报告.md)、[主预期符合率与140例](execution/evidence/M5/R7-20261013-IFP-预期符合率与逐例核对.json)、[显式审阅及根复核调整](execution/evidence/M5/R7-20261013-IFP-逐例预期审阅.json)、[辅助比例与28issue](execution/evidence/M5/R7-20261013-IFP-140单轮统计与逐例审阅.json)、[与NGCHK同口径变化](execution/evidence/M5/R7-20261013-IFP-与NGCHK同口径比较.json)、[运行/严格协议结算](execution/evidence/M5/R7-20261013-IFP-结算核对.json)、[完成状态及原始结果SHA](execution/evidence/M5/R7-20261013-IFP-140单轮状态.json)。输入SHA3765e2e7db1e9715f3e6106ab884908c2724ff18fe6b327f49d2ee3ee5815d05，case对象SHAcf646dc1fd117bbe4c2bd9e31fef16e902382c972bf173c04e668b8373ff998a，运行SHA6b89ca58c82cda93a5164112dc2ef853e33290aa7f5f0a4fb4afbdc8571f86b9。

**恢复入口**：[修复范围/离线核对](execution/evidence/M5/R7-20261013-IFP-离线与范围核对.json)、[部署核对](execution/evidence/M5/R7-20261013-IFP-部署核对.json)、[增量补丁](execution/evidence/M5/R7-20261013-IFP-增量.patch)、[Prompt差异](execution/evidence/M5/R7-20261013-IFP-Prompt.diff)、[授权/验收口径](execution/evidence/M5/R7-20261013-IFP-140单轮授权与口径.md)、[执行及主验收工具](execution/evidence/M5/R7-20261013-IFP-执行与预期验收入口.md)。新批启动前核对源码/运行快照/知识前提仍相同，原拒绝没有发出任何模型请求。


### 2026-10-14：接受84.3%偏差，工程与正式契约收尾完成

**有效决定**：用户接受118符合/20不符/2歧义（84.3%），剩余业务/模型问题延期、冻结Prompt；补齐最新版本工程发布验证与正式契约收尾，生产发布前再确认。按此明确范围结算，不改PRD/STEP正文、140预期/原始输出/评分；原90%+未达、三次稳定性/420未完成，不重标通过。22项语义偏差及原因保留于[延期清单](execution/evidence/M5/ENG-20261014-已接受延期清单.json)。

**实际变化**：仅纠正test_answer_process旧固定文案预期为实际完整任务原句，阶段/状态/来源/持久化/调用次数断言保持；没有修改产品代码、Prompt、解析器、JSON、预算或16/64。两份正式契约按M2～M5增量整合，纠正最近回答默认核验、Rewriter旧结构、未记录actual token等过渡说明。47源、SQL/UI及运行前后快照与IFP相同，346块payload/vector未改；本地包/草稿没有发布或覆盖。

**最新工程验证**：首次768通过/1既有文案失败/4跳过；修正测试后769通过/4跳过，原4项鉴权事务另在独立MySQL全部通过（773个不同后端测试有通过证据），前端60通过。任务/请求/用量新旧SQL70/71/43项，真实SQL/API对象身份、共享去重、相同总量换身份与他人来源权限27项；实际TCP HTTP/SSE及源SQL24项（受控模型/检索与可用性前提，非供应商质量证据）。浏览器19项核对任务/旧原文/受理身份、同截止下钻/返回、失败不当0、无数据与权限变化；源SQL对象/测试运行数未变，没有模型重放。权限反例首次因合成记录误归当前账号失败，更正他人actor后通过，403断言不放松。静态包在独立目录构建1729文件/25功能，当前release/www/Web未切换。

**五类真实结构门禁**：原公开合成5用例各一次，冻结9职责及Generate正文。TaskPrep两项、Rewriter一项、整链路消费者及准确旧版本全通过，15次真实LLM请求持久身份、精确候选修订1/配置hash/Prompt身份对应；严格TestBook.gate与重新打开Book通过。隔离原子发布、故意落盘失败保护磁盘/内存、同op重试幂等、旧受理绑定不变通过。只验证公开合成工程场景，不重算84.3%或假设零模型错误，不将模拟passed或隔离rev1结果转成生产未测修订资格。

**契约与里程碑结算**：M1无增量，02～18共17项及M2～M5临时契约在既有kb-qa/kb-auth有唯一语义落点，对应符号/字段与相关回归核验完成。CONTRACT_MERGED_PENDING_VERIFICATION → CONTRACT_VERIFICATION_READY → CONTRACT_MERGED_VERIFIED。依据最新用户接受偏差的边界，STEP18 DONE、18/18、M5 PASS_WITH_RISKS；不宣称完整后台基线PRD全部实现，Generate完整槽等范围外限制保留。

**发布边界与恢复**：工程/契约收尾完成，生产发布PENDING_USER_CONFIRMATION，未向远端提交或发布、未改生产数据。生产目标环境、具体版本与回退方式须在执行前确认；目标环境若走配置发布，仍需精确修订真实门禁，不能覆盖旧草稿或绕过保护。任务MySQL/API进程验收后清理，证据与静态候选保留；不会自行恢复业务Prompt优化或持续自动化。

**证据**：[工程范围冻结](execution/evidence/M5/ENG-20261014-工程收尾范围.json)、[工程及契约后验](execution/evidence/M5/ENG-20261014-契约与工程后验.json)、[正式17项映射](execution/evidence/M5/ENG-20261014-正式契约整合映射.json)、[真实结构门禁与隔离原子发布](execution/evidence/M5/ENG-20261014-五类真实结构门禁.json)、[SQL/API](execution/evidence/M5/ENG-20261014-SQL-API对象对账.json)、[HTTP/SSE/SQL](execution/evidence/M5/ENG-20261014-HTTP-SSE-SQL核对.json)、[实际页面](execution/evidence/M5/ENG-20261014-实际页面核对.json)、[静态构建](execution/evidence/M5/ENG-20261014-静态发布构建核对.json)、[里程碑及契约结算](execution/evidence/M5/ENG-20261014-里程碑与契约结算.json)。源码前及契约前备份/private/tmp/eng-close-20261014-before；旧报告与评分保持原条件，当前唯一进度仍是本§7。

### 2026-10-14：本机生产发布方案准备完成，待用户确认

**目标确认**：用户指定当前本机`hayyo-docs` Docker，HTTP18765/HTTPS18769仍只绑定127.0.0.1。只读核对确认API image ID为`sha256:8f51cb7a9ea23474710fe4c2f70930f25df9fc55a903654e2a9b8897fa8a599e`，实际生效包`pkg-1a134ab9d8e-85d6aac7`、草稿17、16/64、47源及实际Prompt与已验收快照完全相同，346块payload/vector相同，两组实际入口健康/鉴权符合现有约定。

**最小发布内容**：Web实际挂载1729文件与当前静态报告一致，但充值/YallaPay两份brief尚缺“付款人链接支付不算首充”的付款人限定；当前知识块、core-docs和已验收静态候选已经有此限定。冻结两文件差异及完整目标清单，重建精确候选可与1729文件的已验收静态包一致，其余1727文件不变。方案为确认后备份旧www/报告、保留当前镜像/配置/持久卷、切换冻结静态包，仅重建Web；失败恢复旧静态包和同Web镜像，不回滚业务数据。

**范围与恢复**：18/18、M5 PASS_WITH_RISKS、CONTRACT_MERGED_VERIFIED及接受84.3%偏差保持。生产状态`READY_FOR_USER_CONFIRMATION`，仍未发布；不再调Prompt、不重跑140，不执行配置发布、迁移或重索引。旧草稿五个Prompt槽与生效正文不同，实际生产测试簿无关键用例资格；隔离rev1门禁不移作草稿17资格。具体执行、停止条件与回滚见[本机生产发布方案](execution/evidence/M5/REL-20261014-本机生产发布方案.md)，实际只读证据见[核对记录](execution/evidence/M5/REL-20261014-本机发布只读核对.json)。方案证据及6.4KB差异包已保存，生产目录、容器、镜像标签和配置没有修改；仅等待用户对该具体方案确认。

### 2026-10-14：本机生产发布完成，实际验证通过

**授权与范围**：用户明确确认按方案发布到当前本机hayyo-docs Docker，先备份，仅同步两份静态文档并重建Web，保持16/64、Prompt、解析器和JSON，失败回滚；同时核对此前契约变动是否已同步文档。本轮没有恢复延期优化、修改业务校验或追加模型请求。

**实际发布**：完整备份1729份旧静态文件、原报告、配置和测试簿并核对hash后，用冻结两文件差异包重建1729文件的已验收目标；保留备份及原目录，整体切换www/报告，仅按原Web image ID重建Web，未重新构建镜像或从工作区生成产物。API与Web本地版本标签`rel-20261014-accepted-843`固定原ID；API、MySQL、Qdrant容器身份/启动时间不变，端口与挂载/持久卷不变。API仍为`sha256:8f51cb7a9ea23474710fe4c2f70930f25df9fc55a903654e2a9b8897fa8a599e`，生效包`pkg-1a134ab9d8e-85d6aac7`、草稿17、16/64、配置hash和实际Prompt不变，47源及346块payload/vector不变。

**实际验证**：当前Web挂载1729文件逐项等于目标清单，仅充值/YallaPay两份brief与备份不同，其余1727文件不变；HTTP18765/HTTPS18769登录200、健康200、匿名身份401、后台302到登录页，两组共8项通过，Nginx配置通过。已有Chrome登录会话刷新后从文档索引/功能描述实际看到两处付款人限定，收货人VIP及首充限制保留，截图已保存；未新登录、发送问题或调用模型。HTTPS链路核对关闭证书信任验证，不外推公网/新证书/标准端口。Web重建6.293秒；0.1秒间隔采样60次，其中5次不可达，首末不可达采样间隔0.455秒，此值不是精确停机时长。之后恢复，未触发回滚。

**过程偏差**：首次发布工具在切换前因Docker挂载数组返回顺序变化而停止，所有容器/挂载值相同，生产尚未切换。诊断完整字段一致后仅按挂载目标排序比较，并验证实际读写属性变化仍会被拒绝，再执行成功；没有弱化业务/版本/路径/配置校验。原失败及诊断保留。

**文档同步**：02～18的17项协议/持久事实/查询/门禁及M2～M5临时契约已在现有kb-qa/kb-auth唯一落点，源SHA、正式技术条款、实现符号仍与收尾证据一致；Check窄调、数字守卫停用和登录可靠性也已有正式条款，不重复写新合同。本轮同步本机发布状态，修正专题入口仍写0/18/DOCUMENT_ONLY的过期导航；问答/后台/H5契约明确本机实际范围和历史未部署说明，不改变技术协议、PRD/STEP正文或验收口径。

**结算与恢复**：生产状态`PRODUCTION_RELEASE_VERIFIED`，18/18、M5 PASS_WITH_RISKS、CONTRACT_MERGED_VERIFIED和接受84.3%偏差保持。旧www、报告、配置/测试簿、原目录和本次Web镜像覆盖文件保留于`site/release/rollbacks/REL-20261014-accepted-843`；回滚只恢复静态目录/报告和同Web镜像，不恢复聊天或数据库，不发布旧草稿/历史包。后续优化和生产变更须相应授权，本期无需继续调Prompt或重跑140。

**证据**：[发布前核对](execution/evidence/M5/REL-20261014-发布前核对.json)、[实际发布验证](execution/evidence/M5/REL-20261014-实际发布验证.json)、[浏览器实际页面](execution/evidence/M5/REL-20261014-浏览器实际页面核对.json)、[首轮排序断言诊断](execution/evidence/M5/REL-20261014-首次切换前排序断言诊断.json)、[本机发布方案及结果](execution/evidence/M5/REL-20261014-本机生产发布方案.md)。旧验收、准备和工程证据保持原日期与条件，不覆盖历史状态。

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

### 8.3 当前阶段结果与权威状态

本节保留2026-10-09原STEP文档复审阶段的结论；下列0/18、未实施及G01～G06风险均指当时状态，不代表2026-10-14现状。当前工程、契约、已接受偏差及本机发布结果以§7最新记录为准。

**`PASS_WITH_RISKS / STEPS_VERIFIED`**。r1修复后已从原始PRD及当前34项核心来源完整复审；九维中8项PASS，技术债N/A（PRD无TD-*，未编号限制另有处置）。三项文档问题复审通过：五条既有映射边闭合；10/14及18明确同快照下对象身份、多重集、归属、usage与缺失对账及同总量错身份反例；13/14及18明确加载、失败反馈和返回条件保持。详细初审、授权、逐项Diff、复审和来源摘要只维护在[step-audit.md](history/step-audit.md)。

风险仍为G01～G06：业务标准/fixture、实际网关usage、运行包/迁移与验收环境未核实，新协议/载体/查询尚待实施。必要既有代码/契约已定位，足以判断有停止门的STEP定义；这些风险对本轮文档签发非阻断，不等于对后续实施非阻断。各步先完成其工程核查及直接依赖，门未闭合不得越过对应停止位置；无法满足关键前提时停止受影响步骤。

执行进度0/18，未运行模型、HTTP/SSE、SQL或浏览器业务验收，未形成正式实施计划或执行代码/配置/部署。本阶段到此结束；后续按执行授权从本文和step-audit的当前范围、决定、来源及停止门恢复。
