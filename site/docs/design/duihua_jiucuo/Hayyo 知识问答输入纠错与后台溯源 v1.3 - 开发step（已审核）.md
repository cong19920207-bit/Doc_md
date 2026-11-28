# Hayyo 知识问答输入纠错与后台溯源 v1.3 - 开发step（已审核）

**文档状态** `STEPS_VERIFIED`　｜　**完整复审** `PASS_WITH_RISKS`　｜　**实施进度** 33 / 33　｜　2026-11-28 结项

依据已确认的 v1.3 管理后台补充版，覆盖 Hayyo 内部知识问答工作台的 H5、问答服务和管理站。15 项本期需求拆为 33 个 STEP，第八章的 18 组端到端场景和 8 组后台专项均有直接责任步骤。RQ-09 的用户侧自然语言追溯延期，本期交付要求是由管理站实际调用结构化读取服务。[PRD 第 3–18、347–360 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L3>)。

[本轮审核报告](<Hayyo 知识问答输入纠错与后台溯源 v1.3 - 开发step文档审核.md>) · [STEP 总览与进度](#step-index) · [需求映射](#requirement-map) · [验收映射](#acceptance-map) · [完整提示词](#prompts) · [源码与契约依据](#sources) · [自检与阶段结果](#check)

## 交付范围

| 使用场景 | 可验收的结果 | 主要 STEP |
|---|---|---|
| 问一条含错词的问题 | 用户看到实际发送的原句。歧义卡先逐处选择再确认整句。待确认不占会话执行锁，没有正式执行或业务调用。 | [STEP-003](#step-003)、[STEP-010](#step-010)、[STEP-011](#step-011)、[STEP-012](#step-012)、[STEP-014](#step-014)、[STEP-017](#step-017) |
| 返回、重试、换题 | 待确认与定稿待受理各有操作。2 小时决定返回的默认会话。到期时间从等待卡首次保存起冻结，默认 8 小时。 | [STEP-011](#step-011)、[STEP-013](#step-013)、[STEP-015](#step-015)、[STEP-016](#step-016)、[STEP-018](#step-018) |
| 继续同一个业务问题 | 普通追问承接已生效的版本。用户改口只影响可定位的任务。主动重新生成沿用原题首次快照。 | [STEP-019](#step-019)、[STEP-020](#step-020)、[STEP-021](#step-021)、[STEP-022](#step-022)、[STEP-032](#step-032) |
| 核对一条输入 | 一输入一行，包括从未启动问答的输入。审计员能在同一页比对原句、所选执行绑定的定稿与实送检索文本。 | [STEP-001](#step-001)、[STEP-023](#step-023)、[STEP-024](#step-024)、[STEP-025](#step-025)、[STEP-026](#step-026)、[STEP-027](#step-027)、[STEP-029](#step-029)、[STEP-030](#step-030) |
| 运营修正规则 | 从受控样本形成草稿，以合成正反例测试确切修订。独立发布、回退词库，另行保存与生效运行设置。 | [STEP-002](#step-002)、[STEP-004](#step-004)、[STEP-005](#step-005)、[STEP-006](#step-006)、[STEP-007](#step-007)、[STEP-008](#step-008)、[STEP-009](#step-009)、[STEP-028](#step-028)、[STEP-031](#step-031)、[STEP-033](#step-033) |

实施顺序沿用第八章。先建立输入记录及词库版本，再接真实发送与受理，接着核对多轮、后台和权限，最后从同一批受控输入对照页面、下游和后台。每一步所需的前置产物与核验方法列在进度表和相应提示词中。

### 延期、排除与资料缺口

| 项目 | 本期处理 | 依据 |
|---|---|---|
| RQ-09　对话中询问“我刚才输错了什么字么” | 保留按会话列出、按输入/消息/修订/执行精确读取的服务，由后台交付和验收。自然语言指代、对话意图接入及用户侧答复延期。 | [PRD 第 5、16、172、220、306–315、360 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L5>) |
| 运营统计与首发词表 | 保留可用于后续统计的明细和事件。卡片率、采用率等运营汇总视图延期。首发以文中场景验收，其余业务词后续走运营维护。 | [PRD 第 14、123–130、193、341 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L14>) |
| 其他入口及增强 | 文档索引搜索框、批量修订 PRD、跨会话纠错记忆、通用中文校对均另行排期。未来模型辅助排序不进入首发交付。 | [PRD 第 18、136–142、250 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L18>) |
| 技术债与业务资料 | 原方案未单列带编号的技术债。明确的资料缺口是 VIP 等级门槛与完整美元充值档位。作为 AC-15 的回答边界，不新增补资料或改计费规则的开发项。 | [PRD 第 296–304、340 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L296>) |

<a id="requirement-map"></a>

## 需求与约束映射

需求编号沿用原文。RQ-07、RQ-08 按第八章明确归属的场景汇总描述。每一行只列直接承担条款或可分割子条款的 STEP，依赖关系另见进度表。

| 需求 | 已确认内容或延期项 | 负责 STEP | 来源 |
|---|---|---|---|
| RQ-01 | 实际自动修正时展示原词、采用词与完整生效问句 | [STEP-024](#step-024) | [PRD 第 88、328 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L88>) |
| RQ-02 | 词库与匹配配置独立试跑、发布、回退，按实际版本检测 | [STEP-002](#step-002)、[STEP-005](#step-005)、[STEP-006](#step-006)、[STEP-007](#step-007)、[STEP-008](#step-008)、[STEP-009](#step-009)、[STEP-028](#step-028)、[STEP-031](#step-031)、[STEP-033](#step-033) | [PRD 第 117–123、235–252、338 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L117>) |
| RQ-03 | 旧网页可阅读，首次发送或重新生成提示刷新并恢复原输入 | [STEP-017](#step-017) | [PRD 第 105、334 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L105>) |
| RQ-04 | 等待期间允许阅读和切会话，限制本会话重新生成，另发题须明确结束旧题 | [STEP-015](#step-015) | [PRD 第 101、334 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L101>) |
| RQ-05 | 等待卡默认 8 小时，首次成功保存时冻结到期，支持本人跨设备恢复 | [STEP-008](#step-008)、[STEP-011](#step-011)、[STEP-018](#step-018)、[STEP-031](#step-031)、[STEP-033](#step-033) | [PRD 第 80、93、99、248、327、335 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L80>) |
| RQ-06 | 后台交付可筛选的输入明细、详情和事件，保留统计事实 | [STEP-001](#step-001)、[STEP-025](#step-025)、[STEP-027](#step-027) | [PRD 第 14、188–197、212–216、341 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L14>) |
| RQ-07 | 核心纠错案例从首次提问、决定、异常恢复接到普通追问及事后更正 | [STEP-003](#step-003)、[STEP-010](#step-010)、[STEP-012](#step-012)、[STEP-014](#step-014)、[STEP-016](#step-016)、[STEP-017](#step-017)、[STEP-019](#step-019)、[STEP-020](#step-020)、[STEP-021](#step-021)、[STEP-022](#step-022)、[STEP-032](#step-032) | [PRD 第 22、92–107、136–142、168–176、329、331、336、339 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L22>) |
| RQ-08 | 保留可核对的决定、结构化读取和权限边界，落实会话数据生命周期 | [STEP-001](#step-001)、[STEP-012](#step-012)、[STEP-013](#step-013)、[STEP-019](#step-019)、[STEP-025](#step-025)、[STEP-026](#step-026)、[STEP-027](#step-027)、[STEP-028](#step-028)、[STEP-029](#step-029)、[STEP-030](#step-030)、[STEP-033](#step-033) | [PRD 第 14–16、150–162、220、254–264、331、341–343 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L14>) |
| RQ-09 | 用户用自然语言追问纠错历史 | 延期，无实施 STEP | [PRD 第 5、16、172、306–315、341、360 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L5>) |
| RQ-10 | 可提交的整条长句逐分句召回未登记词，逐位置判断，有限最近回合可作线索 | [STEP-003](#step-003)、[STEP-010](#step-010) | [PRD 第 136–140、330 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L136>) |
| RQ-11 | 首发词库按本文已列业务词与场景验收，其他词后续运营补充 | [STEP-004](#step-004)、[STEP-032](#step-032) | [PRD 第 123–130、328、330 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L123>) |
| RQ-12 | 一张多处进度卡、每处最多三个可信候选、预览后一次提交完整问句 | [STEP-003](#step-003)、[STEP-010](#step-010)、[STEP-012](#step-012)、[STEP-022](#step-022) | [PRD 第 84–86、137–138、332 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L84>) |
| RQ-13 | 定稿待受理时可重试，或确认放弃后在同一会话另发新题 | [STEP-016](#step-016) | [PRD 第 94–97、103、337 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L94>) |
| RQ-14 | 审计员按所选执行在同一页对照原句、绑定定稿及当次实际送检索文本 | [STEP-021](#step-021)、[STEP-023](#step-023)、[STEP-026](#step-026)、[STEP-027](#step-027)、[STEP-029](#step-029) | [PRD 第 215–220、258、351、354 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L215>) |
| RQ-15 | 取消、过期和定稿后放弃的输入随会话审计保留，直到彻底删除 | [STEP-013](#step-013)、[STEP-030](#step-030)、[STEP-033](#step-033) | [PRD 第 160–162、343 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L160>) |
| RQ-16 | 重新登录或保持登录重开时按可靠问答活动时间判定 2 小时边界。两项都不可靠时沿用原本要恢复的可见会话（UD-01） | [STEP-018](#step-018) | [PRD 第 69–80、326–327 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L69>) |

### 正文中未单独编号的约束

CSTR 是正文条款的本地追踪编号，与原需求同时适用。

| 约束 | 正文条款 | 直接负责 STEP | 来源 |
|---|---|---|---|
| CSTR-01 | 各入口共用服务端编排，正式受理后才运行现有六类意图路由 | [STEP-010](#step-010)、[STEP-014](#step-014)、[STEP-015](#step-015)、[STEP-017](#step-017) | [PRD 第 22–34、65、93–95、168 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L22>) |
| CSTR-02 | 接收、片段、修订、正式消息与执行、事件五类逻辑事实及旧消息读法 | [STEP-001](#step-001)、[STEP-010](#step-010)、[STEP-011](#step-011)、[STEP-012](#step-012)、[STEP-014](#step-014)、[STEP-017](#step-017)、[STEP-019](#step-019)、[STEP-021](#step-021)、[STEP-023](#step-023)、[STEP-024](#step-024)、[STEP-026](#step-026) | [PRD 第 148–158 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L148>) |
| CSTR-03 | 原文坐标、保护优先、同位冲突撤销自动、非重叠替换不递归 | [STEP-003](#step-003)、[STEP-004](#step-004)、[STEP-012](#step-012)、[STEP-027](#step-027) | [PRD 第 132–138 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L132>) |
| CSTR-04 | 引文按所声明版本逐字定位，保留未采用候选的片段约束并检查检索分路 | [STEP-019](#step-019)、[STEP-020](#step-020)、[STEP-022](#step-022) | [PRD 第 168–176 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L168>) |
| CSTR-05 | 按本轮知识证据回答金额，保留业务不确定性 | [STEP-032](#step-032) | [PRD 第 294–304、340 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L294>) |
| CSTR-06 | 用户提问、确认、重试和受理复核“知识问答”。管理网页、服务端操作及关联来源、原文和日志按各自权限读取 | [STEP-002](#step-002)、[STEP-005](#step-005)、[STEP-006](#step-006)、[STEP-008](#step-008)、[STEP-010](#step-010)、[STEP-012](#step-012)、[STEP-014](#step-014)、[STEP-016](#step-016)、[STEP-024](#step-024)、[STEP-025](#step-025)、[STEP-026](#step-026)、[STEP-027](#step-027)、[STEP-028](#step-028)、[STEP-029](#step-029)、[STEP-031](#step-031) | [PRD 第 34、107、228–231、254–264、272–276 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L34>) · [CON-02 §3 问答与管理操作权限](<../../contracts/kb-auth/contract.md#L49>) |
| CSTR-07 | 列表按接收时间和输入标识分页，保留返回位置，空结果、失败、受限分别呈现 | [STEP-025](#step-025)、[STEP-027](#step-027) | [PRD 第 193–206、216、272 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L193>) |
| CSTR-08 | 开关、默认时长分别从草稿生效，匹配参数随词库，回答 Prompt 随问答配置 | [STEP-002](#step-002)、[STEP-005](#step-005)、[STEP-006](#step-006)、[STEP-007](#step-007)、[STEP-008](#step-008)、[STEP-009](#step-009) | [PRD 第 243–252、276 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L243>) |
| CSTR-09 | 从样本建草稿时只引用受控来源，公共正反例独立构造 | [STEP-002](#step-002)、[STEP-028](#step-028)、[STEP-030](#step-030)、[STEP-033](#step-033) | [PRD 第 224–233、238、264 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L224>) |
| CSTR-10 | 输入请求、卡片动作、首次受理、派发各自去重，外部调用结果未知记中断 | [STEP-001](#step-001)、[STEP-010](#step-010)、[STEP-011](#step-011)、[STEP-012](#step-012)、[STEP-014](#step-014)、[STEP-016](#step-016)、[STEP-017](#step-017) | [PRD 第 92–107、336 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L92>) |
| CSTR-11 | 清空或隐藏使该范围内旧卡与未受理恢复失效，授权审计保留事实。彻底删除先阻断读取、派发、回执和迟到写回，再清理可还原副本 | [STEP-013](#step-013)、[STEP-014](#step-014)、[STEP-030](#step-030) | [PRD 第 160–162、231、264 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L160>) |
| CSTR-12 | 试跑隔离并绑定确切修订，页面只读打开，真实问答另按既有链路验收 | [STEP-005](#step-005)、[STEP-006](#step-006) | [PRD 第 34、193、237–241、254、274 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L34>) |
| CSTR-13 | 词库与运行设置的操作记录可核对身份、实际前后值、时间、结果和说明 | [STEP-006](#step-006)、[STEP-007](#step-007)、[STEP-008](#step-008)、[STEP-031](#step-031) | [PRD 第 191、241、247–252、262、275–276 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L191>) |
| CSTR-14 | 同一批输入联查用户所见、下游实收、后台事实，测试与真实执行分域 | [STEP-032](#step-032)、[STEP-033](#step-033) | [PRD 第 280–304、317–322、347–360 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L280>) |
| CSTR-15 | 输入纠错、检索改写和回答证据修复按同一修订与执行分别对账 | [STEP-023](#step-023)、[STEP-032](#step-032) | [PRD 第 65 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L65>) |

### 本轮用户决定与交付约束

UD-01 记录已确认的会话落点。BASE-01 与 DOC-01 追踪现有部署契约和实施收尾要求。

| 条款 | 已确认内容 | 直接负责 STEP | 来源 |
|---|---|---|---|
| UD-01 | 若原本要恢复的会话可见，但两项问答活动时间均不可靠，沿用原本要恢复的可见会话，不用创建或改名时间代算。 | [STEP-018](#step-018) | 本轮用户对 RQ-16 的确认 |
| BASE-01 | 在含旧消息的数据卷上升级并重复启动，保留旧标识并验证新增去重约束 | [STEP-001](#step-001) | [site/docs/contracts/kb-auth/contract.md](<../../contracts/kb-auth/contract.md#L40>) §2 |
| DOC-01 | 问答及管理功能验收后同步实际改变的所属正式契约及必要导航 | [STEP-032](#step-032)、[STEP-033](#step-033) | 协作说明“实施与交付”及 [site/docs/contracts/INDEX.md](<../../contracts/INDEX.md#L12>) |

<a id="acceptance-map"></a>

## 验收映射

AC-01 至 AC-18 按第八章原表行序就地编号。“后台-01”至“后台-08”沿用 PRD 编号。右栏写明各 STEP 实际承担的子断言。同一组跨端验收可以由不同 STEP 分别留证。

### 端到端场景 · 18 组

| 验收 ID | 原场景 | 直接负责的 STEP 与断言 |
|---|---|---|
| AC-01 | [两种返回入口与 2 小时边界](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L326>)（L326） | [STEP-018](#step-018) 两种返回入口均核对可靠时间、恰好 2 小时、无可靠时间和原会话身份 |
| AC-02 | [用户操作较晚且旧卡仍有效](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L327>)（L327） | [STEP-011](#step-011) 恢复原卡时沿用冻结的候选与截止<br>[STEP-018](#step-018) 新对话可返回旧会话的同一有效卡 |
| AC-03 | [正常输入及自动规则](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L328>)（L328） | [STEP-004](#step-004) 首发正常问法与有权威依据的券名精确规则<br>[STEP-010](#step-010) 正常或纯自动输入直达定稿<br>[STEP-019](#step-019) 普通历史只包含有效业务问答<br>[STEP-024](#step-024) 每次实际自动采用提示完整问句且不污染普通历史<br>[STEP-032](#step-032) 用户首轮看到的实际纠错结果与后台对应 |
| AC-04 | [健康词库、核心案例及字面义反例](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L329>)（L329） | [STEP-001](#step-001) 一次发送一条输入，等待时正式对象为零<br>[STEP-003](#step-003) 近音正例、字面义反例与精确坐标<br>[STEP-004](#step-004) 无需登记虫子错词的正例及三个反例<br>[STEP-010](#step-010) 等待中的输入与正式链路完全分离<br>[STEP-014](#step-014) 只有正式受理后启动业务工作流<br>[STEP-017](#step-017) 从真实发送、回车、推荐问法和直接接口进入相同屏障<br>[STEP-032](#step-032) 预览前后正式调用和业务路由次数 |
| AC-05 | [长句多处命中与首发词库范围](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L330>)（L330） | [STEP-003](#step-003) 整条长句逐位置处理<br>[STEP-004](#step-004) 已列首发长句的三个分句<br>[STEP-010](#step-010) 长句混合命中只产生同一输入<br>[STEP-012](#step-012) 三处分句按逐处决定形成一份定稿<br>[STEP-027](#step-027) 后台能定位长句中两处相同写法 |
| AC-06 | [按候选、按原句、整句手改或取消](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L331>)（L331） | [STEP-012](#step-012) 采用、保留、原句继续、手改及取消<br>[STEP-022](#step-022) 检索独立改写、功能分路和实收文本遵守片段决定<br>[STEP-024](#step-024) 用户选择、手改、取消及原句继续的提示据实表达 |
| AC-07 | [多处歧义的进度卡与最终提交](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L332>)（L332） | [STEP-003](#step-003) 每处候选顺序冻结，最多展示三项<br>[STEP-012](#step-012) 多处进度与整句提交屏障<br>[STEP-022](#step-022) 明确保留与跳过后提交均按该处原词检索 |
| AC-08 | [多片段、引文和受保护字符](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L333>)（L333） | [STEP-003](#step-003) 按码点映射并只合并非重叠命中<br>[STEP-012](#step-012) 预览标出双位置原文中实际跳过的一处<br>[STEP-019](#step-019) 手改后的引文按声明的修订逐字定位<br>[STEP-027](#step-027) 实际浏览器核对两处原文高亮、可映射定稿及手改全文 |
| AC-09 | [旧版网页与同会话操作](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L334>)（L334） | [STEP-015](#step-015) 跨设备等待互斥、可继续阅读、替换须明确同意<br>[STEP-017](#step-017) 旧页发送或重新生成可见升级提示，新页恢复同题 |
| AC-10 | [到期、跨设备及迟到回执](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L335>)（L335） | [STEP-008](#step-008) 等待卡默认值及适用时点<br>[STEP-011](#step-011) 默认八小时、截止与迟到操作 |
| AC-11 | [重复受理、忙碌及异常恢复](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L336>)（L336） | [STEP-001](#step-001) 首次登记重传与保存失败<br>[STEP-010](#step-010) 登记失败阻断后续<br>[STEP-012](#step-012) 两个有效并发决定恰好一份生效，写入失败另验<br>[STEP-014](#step-014) 首次受理唯一，恢复沿用原执行、原截止及实际问答包<br>[STEP-016](#step-016) 上一题仍待补存时点击重试，先补原回答再受理原修订<br>[STEP-017](#step-017) 断线重启后本人页面按原执行恢复或显示真实终态 |
| AC-12 | [定稿后放弃并在同一会话换题](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L337>)（L337） | [STEP-016](#step-016) 放弃与受理竞争，新题重新检测 |
| AC-13 | [词库发布、回退与不可用](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L338>)（L338） | [STEP-006](#step-006) 词库发布只切换获审阅的词库与匹配配置<br>[STEP-007](#step-007) 新检测切到回退版本，旧输入按各自快照<br>[STEP-009](#step-009) 已验证备用、完全不可用、主动停用及健康无建议分别留痕<br>[STEP-014](#step-014) 问答配置在正式受理时另行绑定 |
| AC-14 | [原话回看、继续追问与事后更正](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L339>)（L339） | [STEP-019](#step-019) 正常追问承接采用语义，原话仍可独立回看<br>[STEP-020](#step-020) 明确更正替代唯一相关目标，歧义先澄清<br>[STEP-021](#step-021) 重新生成固定旧输入修订与首次上下文<br>[STEP-032](#step-032) 普通追问用本轮 VIP9 证据 |
| AC-15 | [业务证据与金额](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L340>)（L340） | [STEP-032](#step-032) 在固定业务资料下准确陈述金额及缺口 |
| AC-16 | [管理列表、事件与读取](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L341>)（L341） | [STEP-001](#step-001) 输入、候选、修订及去重事件可分别回读<br>[STEP-025](#step-025) 所有状态按输入列出，可从会话查无正式消息的输入<br>[STEP-026](#step-026) 单目标结构化读取的身份、归属和结果状态<br>[STEP-027](#step-027) 详情按时间呈现真实事件与实际逐项处置 |
| AC-17 | [权限、清空、隐藏与彻底删除](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L342>)（L342） | [STEP-013](#step-013) 清空或隐藏后旧卡不能读、操作或恢复受理<br>[STEP-029](#step-029) 明细、反馈、跨账号及撤权后不能取得纠错前原文<br>[STEP-030](#step-030) 彻底删除及迟到回写均不能再提供原文 |
| AC-18 | [未启动问答的输入随会话保留](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L343>)（L343） | [STEP-013](#step-013) 三类未启动输入跟随会话保留<br>[STEP-030](#step-030) 三类未启动样本彻底删除后均不可读 |

### 管理站专项 · 8 组

| 验收 ID | 原场景 | 直接负责的 STEP 与断言 |
|---|---|---|
| 后台-01 | [两次执行的同页三文对照](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L351>)（L351） | [STEP-021](#step-021) 同一输入下两次执行有各自执行及回答版本<br>[STEP-023](#step-023) 两个执行各取真实检索输入，区分未检索和旧缺失<br>[STEP-025](#step-025) 多片段和多次执行仍按一条输入显示<br>[STEP-026](#step-026) 按执行读取当次修订和实际检索输入<br>[STEP-027](#step-027) 审计员在同一页切换两次执行对照三种文字 |
| 后台-02 | [原句包含与建议词检索、返回及失败](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L352>)（L352） | [STEP-025](#step-025) 同一截止两类筛选的有序 ID 和多重集、失败恢复与返回位置 |
| 后台-03 | [无回执的过期与已定稿后的检索失败](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L353>)（L353） | [STEP-011](#step-011) 区分候选已生成和已收到展示回执，缺回执标为展示未确认<br>[STEP-023](#step-023) 已定稿但检索失败仍有真实决定、版本和失败状态<br>[STEP-026](#step-026) 未受理和检索失败都能准确读回<br>[STEP-027](#step-027) 未回执过期与已定稿失败在详情可辨 |
| 后台-04 | [审计、明细、配置编辑及发布的页面与 API 权限](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L354>)（L354） | [STEP-002](#step-002) 配置查看与编辑权限分别约束网页和写接口<br>[STEP-005](#step-005) 主动试跑权限和测试详情归属<br>[STEP-006](#step-006) 实际生效操作的授权<br>[STEP-008](#step-008) 设置编辑与生效分别验权<br>[STEP-024](#step-024) 含原词提示受审计授权<br>[STEP-028](#step-028) 真实样本须同时具备审计和配置编辑相关权限<br>[STEP-029](#step-029) 审计、明细、反馈汇总及配置各角色的正向读取、字段裁剪、业务对象与敏感读留痕 |
| 后台-05 | [样本建草稿、精确修订试跑与并发冲突](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L355>)（L355） | [STEP-002](#step-002) 草稿有确切修订，保存冲突可见<br>[STEP-005](#step-005) 同版匹配的正反例、实际依据、冲突和数据域隔离<br>[STEP-006](#step-006) 旧修订结果不能发布新修订<br>[STEP-028](#step-028) 从审计详情生成带受控来源的草稿和独立例句 |
| 后台-06 | [审阅发布去重、独立回退与操作记录](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L356>)（L356） | [STEP-006](#step-006) 精确修订及匹配参数实际生效，发布操作号去重<br>[STEP-007](#step-007) 近音参数独立回退，新检测实用回退版本、旧卡照原快照<br>[STEP-031](#step-031) 按操作号核对发布、回退和责任人<br>[STEP-033](#step-033) 回退后以新输入及旧卡核对两个版本域 |
| 后台-07 | [时长、停用、备用、故障与回退隔离](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L357>)（L357） | [STEP-007](#step-007) 回退匹配规则不回退运行设置<br>[STEP-008](#step-008) 开关和时长分项生效及操作反馈<br>[STEP-009](#step-009) 降级原因与实际词库版本可区分<br>[STEP-027](#step-027) 在四份真实详情中区分停用、备用、完全不可用与健康无建议<br>[STEP-031](#step-031) 设置生效动作与词库回退各自可审计<br>[STEP-033](#step-033) 按两张卡的首次保存时间验证原 8 小时和新时长，回退后各自截止及设置可对账 |
| 后台-08 | [误报复核、发布、历史保留与彻底删除](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L358>)（L358） | [STEP-013](#step-013) 清空后授权审计仍保留来源<br>[STEP-028](#step-028) 误报修订不覆盖旧样本事实<br>[STEP-030](#step-030) 连同问题／测试来源副本清理，通用规则不回填原句<br>[STEP-033](#step-033) 复核误报、发布排除、旧事实保留、清空与彻底删除 |

<a id="sources"></a>

## 来源摘要与仓库基线

需求以用户指定文件的 2026-11-27 确认版为准。PRD 引用提交与当前 HEAD 均为 `0dfc424ce8b0d066314d9b6203c56443ee9222ca`。下表行号和 SHA-256 前 12 位取自本次实际读取的工作树。文件内容与 HEAD 有差异时单独标注。需求文档为用户提供的工作树文件。

`existing` 表示表内文件和行号已核实。`planned` 表示本轮拟新增的能力或契约。各 STEP 的业务字段、规则及权限来自 `PRD`。实现方式标 `PLANNED`。本次只核对文档、源码和既有测试入口，新增功能运行结果为 `UNVERIFIED`。

| 来源 ID | 状态与类别 | 文件及已核实定位 | 文件摘要／版本 | 适用事实 |
|---|---|---|---|---|
| <a id="prd-01"></a>`PRD-01` | `existing` · `PRD` | [site/docs/design/duihua_jiucuo/Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L3>)<br>L3 v1.3 管理后台补充版 · L317 实施次序 · L345 管理站专项验收 | `fe6103760457`<br>用户指定的确认版 | 2026-11-27 确认版，需求、排除项与产品验收的依据。 |
| <a id="con-01"></a>`CON-01` | `existing` · `CONTRACT` | [site/docs/contracts/kb-qa/contract.md](<../../contracts/kb-qa/contract.md#L87>)<br>L87 POST /api/kb/ask · L240 L1 · L295 Conversation Memory | `87c5cbae4f8b`<br>与 HEAD 一致 | 正式流、消息、执行互斥、补存、历史边界和刷新。 |
| <a id="con-02"></a>`CON-02` | `existing` · `CONTRACT` | [site/docs/contracts/kb-auth/contract.md](<../../contracts/kb-auth/contract.md#L49>)<br>L49 页级勾选 · L219 后台分页 · L230 purge · L236 草稿 · L255 Prompt | `7f6e844d06e5`<br>与 HEAD 一致 | 网页入口、服务端权限、只读审计、实际删除、整包发布和隔离测试。 |
| <a id="con-03"></a>`CON-03` | `existing` · `CONTRACT` | [site/docs/design/kb-admin-ui/INDEX.md](<../kb-admin-ui/INDEX.md#L38>)<br>L38 工作区 | `dc537c419fd4`<br>工作树与 HEAD 有差异 | 管理站分区、分段、保留列表与详情的页面约定。 |
| <a id="src-01"></a>`SRC-01` | `existing` · `REPO_BASELINE` | [site/feature-interaction/qa.js](<../../../feature-interaction/qa.js#L312>)<br>L312 refreshMe · L336 saveCloud · L385 loadCloud · L444 persist( · L1176 /ask · L1335 error · L1500 send( · L1572 regen( · L2194 send( · L2219 els.send · L2236 onEnter | `f303aff2e49d`<br>与 HEAD 一致 | 工作台默认会话、发送/推荐/回车、旧版错误反馈和重新生成。 |
| <a id="src-02"></a>`SRC-02` | `existing` · `REPO_BASELINE` | [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L3425>)<br>L3355 _refresh_l1 · L3425 _ask_events · L3486 _ask_flow_impl · L3525 insert_running · L3804 append_user · L3907 router.route · L4451 pipeline.retrieve · L4600 回答证据核验 · L4733 exec_status · L4825 def ask( | `5ad491ee3427`<br>与 HEAD 一致 | 当前正式流会先登记执行，之后查重、抢锁、写消息。收取定稿及派发须改造此边界。 |
| <a id="src-03"></a>`SRC-03` | `existing` · `REPO_BASELINE` | [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L372>)<br>L245 migrate_legacy · L257 auth_guard · L372 _ops_perm · L913 put_conversation · L1002 clear_conversation · L1029 retry_save_reply · L1239 admin_conversation_detail · L1393 admin_purge_conversation · L1585 admin_audits · L2483 _require_debug | `5ad491ee3427`<br>与 HEAD 一致 | 所有者、后台接口鉴权、会话、补存、敏感读、审计与实际删除入口。 |
| <a id="src-04"></a>`SRC-04` | `existing` · `REPO_BASELINE` | [site/kb-api/sql/init.sql](<../../../kb-api/sql/init.sql#L7>)<br>L7 qa_rounds · L105 kb_audit_logs · L127 kb_conversations · L145 kb_conv_messages · L167 kb_conv_clears | `db4cce43ac6b`<br>与 HEAD 一致 | 现存会话、消息、清空事件、执行与操作日志表。 |
| <a id="src-05"></a>`SRC-05` | `existing` · `REPO_BASELINE` | [site/kb-api/app/msg_store.py](<../../../kb-api/app/msg_store.py#L351>)<br>L351 set_clear · L454 append_user · L528 effective_messages · L557 visible_round · L578 adopt_version | `35480c6a38c2`<br>与 HEAD 一致 | 清空事件有单独身份，消息正文为 content，正式消息、可见回合与采用版本均有既有读写方。 |
| <a id="src-06"></a>`SRC-06` | `existing` · `REPO_BASELINE` | [site/kb-api/app/conv_store.py](<../../../kb-api/app/conv_store.py#L396>)<br>L396 class ConvStore · L429 acquire_run · L457 set_save_block · L513 note_clear · L525 is_purged · L562 get_owned | `8ef30d809d35`<br>与 HEAD 一致 | 会话归属、执行互斥、待补存与删除状态。 |
| <a id="src-07"></a>`SRC-07` | `existing` · `REPO_BASELINE` | [site/kb-api/app/logs.py](<../../../kb-api/app/logs.py#L117>)<br>L117 class LogStore · L148 insert_running · L198 update_round | `ef9a92f3573a`<br>与 HEAD 一致 | 正式执行写入，与消息存储有各自的调用入口。 |
| <a id="src-08"></a>`SRC-08` | `existing` · `REPO_BASELINE` | [site/kb-api/app/config_store.py](<../../../kb-api/app/config_store.py#L353>)<br>L353 save_draft · L417 accept_config · L482 def publish · L541 def rollback | `162b38fd4667`<br>与 HEAD 一致 | 问答整包现有发布、回退与受理快照。 |
| <a id="src-09"></a>`SRC-09` | `existing` · `REPO_BASELINE` | [site/kb-api/app/aliases.py](<../../../kb-api/app/aliases.py#L12>)<br>L12 贵族 · L44 load_aliases | `25b4493637c2`<br>与 HEAD 一致 | 功能别名加载与业务域线索，含贵族/VIP 关联。 |
| <a id="src-10"></a>`SRC-10` | `existing` · `REPO_BASELINE` | [site/kb-api/feature_aliases.json](<../../../kb-api/feature_aliases.json#L8>)<br>L8 首充 · L14 VIP体验券 | `afaaa4d1f71d`<br>与 HEAD 一致 | 充值、券等功能的召回别名。 |
| <a id="src-11"></a>`SRC-11` | `existing` · `REPO_BASELINE` | [site/kb-api/app/router.py](<../../../kb-api/app/router.py#L46>)<br>L46 parse_router_output · L102 build_router_messages · L149 def route | `14a5f176e70e`<br>与 HEAD 一致 | 路由消息与现有意图输出的解析入口。 |
| <a id="src-12"></a>`SRC-12` | `existing` · `REPO_BASELINE` | [site/kb-api/app/l1.py](<../../../kb-api/app/l1.py#L8>)<br>L8 MAX_TURNS · L9 MAX_HISTORY_TOKENS · L53 assemble_l1 · L109 snapshot_meta | `1edb44bddeab`<br>与 HEAD 一致 | 以实际采用回答组装完整回合、估算 tokens 并记录快照。 |
| <a id="src-13"></a>`SRC-13` | `existing` · `REPO_BASELINE` | [site/kb-api/app/tasks.py](<../../../kb-api/app/tasks.py#L542>)<br>L542 find_carry · L643 def prepare · L660 declared_from | `01399762d600`<br>与 HEAD 一致 | 任务准备、承接目标和按来源逐字核验。 |
| <a id="src-14"></a>`SRC-14` | `existing` · `REPO_BASELINE` | [site/kb-api/app/history_binding.py](<../../../kb-api/app/history_binding.py#L54>)<br>L54 bind_history · L145 selected_carry | `990ad6502b8f`<br>与 HEAD 一致 | 把历史引用和相关任务绑定。 |
| <a id="src-15"></a>`SRC-15` | `existing` · `REPO_BASELINE` | [site/kb-api/app/memory_index.py](<../../../kb-api/app/memory_index.py#L47>)<br>L47 indexable · L247 note_saved · L318 backfill | `0d1440b9d810`<br>与 HEAD 一致 | 新增与回填的消息正文都会成为索引输入。 |
| <a id="src-16"></a>`SRC-16` | `existing` · `REPO_BASELINE` | [site/kb-api/app/memory_tool.py](<../../../kb-api/app/memory_tool.py#L213>)<br>L213 scope_rows · L264 def search · L404 def read | `fc7e8233703c`<br>与 HEAD 一致 | 会话内历史搜索与按消息／版本回源。 |
| <a id="src-17"></a>`SRC-17` | `existing` · `REPO_BASELINE` | [site/kb-api/app/effective_input.py](<../../../kb-api/app/effective_input.py#L6>)<br>L6 scoped_original · L11 make_effective_input | `4e1258b2a8b3`<br>与 HEAD 一致 | 生成统一有效任务文本与历史范围。 |
| <a id="src-18"></a>`SRC-18` | `existing` · `REPO_BASELINE` | [site/kb-api/app/rewrite_scope.py](<../../../kb-api/app/rewrite_scope.py#L9>)<br>L9 effective_query_input · L27 apply_rewrite_gaps | `3bbcf8e7ed0f`<br>与 HEAD 一致 | 改写后的任务范围核对。 |
| <a id="src-19"></a>`SRC-19` | `existing` · `REPO_BASELINE` | [site/kb-api/app/pipeline.py](<../../../kb-api/app/pipeline.py#L309>)<br>L309 def retrieve · L318 query_text · L336 named_ids · L355 query_text · L395 generate_messages | `5de39a348d39`<br>与 HEAD 一致 | 实际检索组合文本、功能分路与回答输入。 |
| <a id="src-20"></a>`SRC-20` | `existing` · `REPO_BASELINE` | [site/kb-api/app/evidence.py](<../../../kb-api/app/evidence.py#L230>)<br>L230 build_check_messages · L276 def check · L293 def repair | `dfe4005ad364`<br>与 HEAD 一致 | 回答证据核验与既有修正。 |
| <a id="src-21"></a>`SRC-21` | `existing` · `REPO_BASELINE` | [site/kb-admin/admin.js](<../../../kb-admin/admin.js#L235>)<br>L235 qaSegs · L722 pageQa · L1491 openConvExecution · L1913 pageConfig · L3195 pageAudits | `8ef258e7a4e7`<br>工作树与 HEAD 有差异 | 当前工作树的问答分段、联动、配置页和操作记录。 |
| <a id="src-22"></a>`SRC-22` | `existing` · `REPO_BASELINE` | [site/kb-api/app/listing.py](<../../../kb-api/app/listing.py#L58>)<br>L58 page_size · L93 paginate | `f87e28cef491`<br>与 HEAD 一致 | 服务端分页、时间与 ID 的稳定游标。 |
| <a id="src-23"></a>`SRC-23` | `existing` · `REPO_BASELINE` | [site/kb-api/app/auth_store.py](<../../../kb-api/app/auth_store.py#L386>)<br>L386 page_audits · L958 _audit_row · L1059 record_sensitive_read | `19c6351df861`<br>与 HEAD 一致 | 操作记录及敏感读取审计。 |
| <a id="src-24"></a>`SRC-24` | `existing` · `REPO_BASELINE` | [site/kb-api/app/purge.py](<../../../kb-api/app/purge.py#L131>)<br>L131 def run · L140 mark_purged | `66d4470b19cc`<br>与 HEAD 一致 | 先设读取屏障，再处理事实与派生索引，保留实际结果。 |
| <a id="src-25"></a>`SRC-25` | `existing` · `REPO_BASELINE` | [site/kb-api/app/issues.py](<../../../kb-api/app/issues.py#L360>)<br>L360 invalidate_conv | `f6eec2a32d02`<br>与 HEAD 一致 | 真实会话关联问题副本的失效与清理入口。 |
| <a id="src-26"></a>`SRC-26` | `existing` · `REPO_BASELINE` | [site/kb-api/app/test_runs.py](<../../../kb-api/app/test_runs.py#L141>)<br>L141 def start · L277 mark_stale · L283 invalidate · L289 def gate | `380683dda19f`<br>与 HEAD 一致 | 测试结果、修订失效、来源删除和现有整包测试门禁。 |
| <a id="src-27"></a>`SRC-27` | `existing` · `REPO_BASELINE` | [site/kb-api/app/admin_test_runtime.py](<../../../kb-api/app/admin_test_runtime.py#L69>)<br>L69 class TestLogs · L147 async def execute | `aefbcd359ff2`<br>与 HEAD 一致 | 同版编排器的隔离测试载体。 |
| <a id="con-04"></a>`CON-04` | `existing` · `CONTRACT` | [site/core-docs/prd/design/vip/brief/current.md](<../../../core-docs/prd/design/vip/brief/current.md#L65>)<br>L65 200 金币 · L216 各 VIP 等级 | `ec3888e5c519`<br>与 HEAD 一致 | 财富值计入规则和等级门槛资料缺口。 |
| <a id="con-05"></a>`CON-05` | `existing` · `CONTRACT` | [site/core-docs/prd/design/recharge/brief/current.md](<../../../core-docs/prd/design/recharge/brief/current.md#L68>)<br>L68 0.99 · L141 IAP 档位表 | `adefe9158926`<br>与 HEAD 一致 | 首充礼包条件和充值美元档位缺口。 |
| <a id="con-06"></a>`CON-06` | `existing` · `CONTRACT` | [site/core-docs/prd/design/merchant/brief/current.md](<../../../core-docs/prd/design/merchant/brief/current.md#L63>)<br>L63 0.000952 | `623ca59ec110`<br>与 HEAD 一致 | 代理转账展示汇率的适用范围。 |
| <a id="con-07"></a>`CON-07` | `existing` · `CONTRACT` | [site/core-docs/prd/design/coupon/brief/current.md](<../../../core-docs/prd/design/coupon/brief/current.md#L31>)<br>L31 VIP 体验券 · L58 VIP体验券 | `576bfc8bd98c`<br>与 HEAD 一致 | 券的权威写法及其业务位置。 |
| <a id="src-28"></a>`SRC-28` | `existing` · `REPO_BASELINE` | [site/kb-api/pytest.ini](<../../../kb-api/pytest.ini#L2>)<br>L2 pythonpath · L3 testpaths | `b160d82f7811`<br>与 HEAD 一致 | 后端定向回归的测试目录与导入约定。 |
| <a id="src-29"></a>`SRC-29` | `existing` · `REPO_BASELINE` | [site/feature-interaction/tests/qa-concurrency.test.cjs](<../../../feature-interaction/tests/qa-concurrency.test.cjs#L1>)<br>L1 node:test | `7cec2bff1f7c`<br>与 HEAD 一致 | H5 并发与流反馈的 Node 测试入口。 |
| <a id="src-30"></a>`SRC-30` | `existing` · `REPO_BASELINE` | [site/kb-admin/tests/admin-contract.test.cjs](<../../../kb-admin/tests/admin-contract.test.cjs#L1>)<br>L1 node:test | `c6640f2b30f4`<br>工作树与 HEAD 有差异 | 管理站交互的 Node 测试入口。 |
| <a id="src-31"></a>`SRC-31` | `existing` · `REPO_BASELINE` | [site/feature-interaction/tests/qa-browser-acceptance.cjs](<../../../feature-interaction/tests/qa-browser-acceptance.cjs#L1>)<br>L1 session_lock_browser_server.py · L5 chromium · L7 only the isolated loopback fixture | `ddfc66711c7b`<br>与 HEAD 一致 | 仅用于受控本机回环夹具的 Chromium 脚本。可借用页面动作，真实问答另从适用入口取证。 |
| <a id="src-32"></a>`SRC-32` | `existing` · `REPO_BASELINE` | [site/kb-api/app/migrate.py](<../../../kb-api/app/migrate.py#L40>)<br>L40 pair_messages · L83 build_rows · L130 migrate_legacy | `0936e157db01`<br>与 HEAD 一致 | 旧会话快照整理为消息及逻辑回合的启动迁移。 |
| <a id="con-08"></a>`CON-08` | `existing` · `CONTRACT` | [site/docs/contracts/INDEX.md](<../../contracts/INDEX.md#L21>)<br>“功能”表的 kb-auth、kb-qa 路由 | `8646869a87a2`<br>与 HEAD 一致 | 正式契约的登记位置和收尾定位。 |

### 接入位置与现状

| 本期要改变的边界 | 现有依据 | 对应开发任务 |
|---|---|---|
| 发送与受理 | H5 的发送先创建用户气泡和待答占位。正式问答会先写执行，再核验会话、去重、抢锁和写用户消息。 | [STEP-010](#step-010) 将输入登记前移，[STEP-014](#step-014) 以定稿原子受理和持久待办取代等待时启动正式流。 |
| 版本生效 | 现有配置发布、回退面向问答整包。标准词的召回别名没有定义纠错的授权动作。 | [STEP-002](#step-002) 至 [STEP-009](#step-009) 单独管理词库修订、发布证据和运行设置。其他配置延续各自的生效流程。 |
| 三种文本 | 知识检索实际消费有效任务加独立改写，并使用功能 ID 分路。当前检索函数在正常返回时提供组合文本，后续存在失败分支。 | [STEP-022](#step-022) 校验拒选片段，[STEP-023](#step-023) 在实际消费点取证。[STEP-027](#step-027) 按所选执行读当次记录。 |
| 清空与旧页 | 现有清空记录有自身 ID，清空后的正式消息序号可以仍为零。旧 H5 还会暂存会话内容。 | [STEP-013](#step-013) 核对清空事件，[STEP-017](#step-017) 验证旧页的可见升级提示及暂存，[STEP-030](#step-030) 检查删除屏障及可还原副本。 |

后端可从 `site/kb-api` 使用现有 `.venv/bin/python -m pytest` 按影响选择测试，本次仅确认 pytest 8.3.5 可加载。前端可在仓库根以 `node --test` 运行 [H5 并发测试](<../../../feature-interaction/tests/qa-concurrency.test.cjs#L1>) 或 [管理站交互测试](<../../../kb-admin/tests/admin-contract.test.cjs#L1>)。既有 [Chromium 用例](<../../../feature-interaction/tests/qa-browser-acceptance.cjs#L1>) 只接受受控回环服务。STEP-032 须另外记录真实问答链的证据。

新增纠错服务的具体 HTTP 路径、物理表名、动作编码与新测试文件名均属 `planned` / `PLANNED`，实施时按已核实的项目约定确定。第 6.3 节给出的 `get_input_correction(conversation_id, target_type, target_id)` 是计划中的读取语义。此路径表不把它列为既有实现。

<a id="step-index"></a>

## STEP 总览与实施进度

进度内嵌于本文件。PRD 来源 [Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L3>)。实施以本文件 33 个步骤为准。文档状态为 `STEPS_VERIFIED`。

### 进度总览

| 完成数 | 总数 | 当前状态 |
|---|---|---|
| 33 | 33 | `DONE` · M1–M8 全部通过。2026-11-28 用户审阅确认，STEP-032、033 已结算，正式契约已核验。 |

### STEP 明细

| STEP | 功能名称 | 需求 ID | 验收 ID | 前置 STEP | 状态 | 实施证据 |
|---|---|---|---|---|---|---|
| [STEP-001](#step-001) | 登记不可变原句与纠错事实 | RQ-06、RQ-08 | AC-04、AC-11、AC-16 | 无 | `DONE`（VERIFIED） | 2026-11-27，独立 MySQL 8.0 合成旧卷；tests/test_input_storage_mysql.py 1 通过，test_m1_conv_facts.py 26 通过。两进程启动；conv-ffb01ada7451 / msg-ffb01ada7451 的旧正文、身份可回读；8 并发、重启重传均 in-1a21c01bd23-6166cd39，候选和 3 个事件可查，定稿为空，新增消息/回合/执行 0/0/0，首次保存失败已回滚。实改 kb-api/sql/init.sql、app/input_store.py、app/main.py 及上述新增 MySQL 用例。契约增量为原句/位置、事件和请求去重、旧消息未采集；下一步 002。 |
| [STEP-002](#step-002) | 在配置台维护标准词和规则草稿 | RQ-02 | 后台-04、后台-05 | 无 | `DONE`（VERIFIED） | 本机 Chrome + FastAPI + 隔离 SQLite，correction-browser.cjs 通过。两位编辑从修订 0 保存，一人成功、一人收到 409 并保留 s/sh；修订 1、2 的词条相同，两版 z/zh 为开、关，生效版均为空；只读者按词形查明规则、无保存控件、直接写 403；校验点名 coupon-typo、near-auto、conflict。管理站 169 项回归通过。实改 app/correction_{lexicon,routes}.py、app/main.py、kb-admin/admin.js 和两份浏览器夹具。管理站原三个摘要匹配；契约增量为独立词库修订、权限、冲突与引用校验。下一步 003。 |
| [STEP-003](#step-003) | 按原文位置生成受保护的匹配结果 | RQ-07、RQ-10、RQ-12 | AC-04、AC-05、AC-07、AC-08 | [STEP-002](#step-002) | `DONE`（VERIFIED） | A/B 两个持久草稿；test_correction_match.py：短句 [9,11) 建议充值，三分句 [0,6) 自动、[19,21) 建议、[34,36) 保留。表情与全角、四选限三、历史仅同会话近三轮、重叠与非递归通过。新增 app/correction_match.py、依赖 pypinyin 0.55.0、匹配测试，纯本地匹配；下一步 004。 |
| [STEP-004](#step-004) | 准备首发词库和可重复的正反例 | RQ-11 | AC-03、AC-04、AC-05 | [STEP-002](#step-002)、[STEP-003](#step-003) | `DONE`（VERIFIED） | app/correction_seed.py 提供有来源的六词条、五规则与首发按钮（correction_routes.py、admin.js）。隔离草稿 rev1 未审核，rev2 已审核，首发 12 个原句与独立预期逐例核对，源小节可定位；本组匹配器测试 5 通过。下一步 005。 |
| [STEP-005](#step-005) | 在隔离环境试跑确切词库修订 | RQ-02 | 后台-04、后台-05 | [STEP-002](#step-002)、[STEP-003](#step-003)、[STEP-004](#step-004) | `DONE`（VERIFIED） | app/correction_trials.py、correction_routes.py、correction_lexicon.py 与管理页试跑控件。Chrome 通过自由/必测及逐例失败明细；test_correction_operations.py 2 通过。两个普通试跑者仅可读本人 run，查看/发布者可读摘要；rev1 核心建议充值，rev2 关闭 z/zh 后只保留美金。服务端拒收自报结果；独立 MySQL 两次计数均为输入/修订/消息/执行 2/0/2/0。契约增量为修订、试跑归属和摘要；下一步 006。 |
| [STEP-006](#step-006) | 审阅并独立发布已测试的词库 | RQ-02 | AC-13、后台-04、后台-05、后台-06 | [STEP-005](#step-005) | `DONE`（VERIFIED） | correction_release.py、correction_routes.py、admin.js；隔离 API 及 Chrome 验证精确修订差异、权限、旧试跑拒绝、运行异常、写失败、重复点击和丢回执。两版通过首发必测，同一句“会员需要虫子多少美金”从无建议变为建议，问答包及草稿独立。 契约见 M2 临时契约。 |
| [STEP-007](#step-007) | 只回退词库并保留历史检测版本 | RQ-02 | AC-13、后台-06、后台-07 | [STEP-001](#step-001)、[STEP-006](#step-006) | `DONE`（VERIFIED） | 同模块 rollback；回退后新词库 e82ad575a66845c4bd4116d583cdb609。MySQL 三条旧输入 in-1a21c0f1700-055afa84、in-1a21c0f170d-34786810、in-1a21c0f1718-a158a08b 的候选、修订、截止及执行关系逐字段相同。Chrome 取消及确认、写失败回滚及其他版本域独立均通过。 契约见 M2 临时契约。 |
| [STEP-008](#step-008) | 独立保存并使纠错运行设置生效 | RQ-02、RQ-05 | AC-10、后台-04、后台-07 | [STEP-002](#step-002) | `DONE`（VERIFIED） | correction_settings.py、管理页和设置接口。编辑/发布权限、空值、非数、非正、操作号重传及丢回执通过；Chrome 实测编辑者保存、发布者将时长从 8 改为 4 小时，开关独立停用/启用通过 API。 契约见 M2 临时契约。 |
| [STEP-009](#step-009) | 为新检测选择实际可用的词库快照 | RQ-02 | AC-13、后台-07 | [STEP-001](#step-001)、[STEP-003](#step-003)、[STEP-006](#step-006)、[STEP-008](#step-008) | `DONE`（VERIFIED） | correction_detection.py 与持久最近可用快照。test_detection_freezes_existing_input_while_snapshots_fail 于独立 MySQL/SQLite 验证健康、备用、完全不可用与主动停用；恢复后核心句仍建议充值，同 ID 旧候选、期限、版本与全文均相同。 契约见 M2 临时契约。 |
| [STEP-010](#step-010) | 把输入登记和纠错判断接到正式问答之前 | RQ-07、RQ-10、RQ-12 | AC-03、AC-04、AC-05、AC-11 | [STEP-001](#step-001)、[STEP-009](#step-009) | `DONE`（VERIFIED） | MySQL、FastAPI 与 test_preflight_only_records_received_inputs：普通、纯自动定稿，混合等待；两个请求入口、撤权、登记失败时匹配 0、匹配写失败重用同 ID 均通过。新增正式消息/回合/执行 0，执行锁及到期为空。实改 question_inputs.py、question_routes.py、input_store.py、main.py。 |
| [STEP-011](#step-011) | 恢复本人等待卡并在截止时终止操作 | RQ-05 | AC-02、AC-10、后台-03 | [STEP-008](#step-008)、[STEP-010](#step-010) | `DONE`（VERIFIED） | 两次登录、MySQL、受控时钟：10:00 存卡，16:00 异端读原候选，18:00 截止，迟到回执不复活；一次实际回执去重，另一账号 404，原定稿保留。见 test_two_sessions_display_expiry_and_existing_final 及 012 的有效决定/错后拒绝核对。 |
| [STEP-012](#step-012) | 用一张进度卡选择、预览并提交完整问句 | RQ-07、RQ-08、RQ-12 | AC-05、AC-06、AC-07、AC-08、AC-11 | [STEP-003](#step-003)、[STEP-011](#step-011) | `DONE`（VERIFIED） | Chrome：😀ＡVIP8需要虫子多少美金，VIP9需要虫子多少美金。原文 [8,10)、[21,23)，第一处改充值、第二处跳过并高亮。交给 027：会话 c-1a21c1895aa-8751637c、输入 in-1a21c1895f8-22f6ad33、修订 ir-1a21c1896f2-f6723737。双端竞争、四种提交方式、写失败和撤权 MySQL 对账通过。实页已验证 4 个候选显示前 3、另一处显示 1 个，以及原句继续、手改、逐项保留/跳过和取消。 |
| [STEP-013](#step-013) | 会话清空或隐藏后使旧输入失效并保留审计事实 | RQ-08、RQ-15 | AC-17、AC-18、后台-08 | [STEP-001](#step-001)、[STEP-011](#step-011) | `DONE`（VERIFIED） | 同一组合成事实还原后分别清空和隐藏，test_clear_and_hide_restored_same_input_set 通过；正式消息序号 0，清空事件 clr-1a21c1a4dcc-acaa726d。交给 030：会话 c7085aeb2c304459ac309d3106a58b65；取消 in-1a21c1a4d56-04425061、过期 in-1a21c1a4d71-9766cc9d 均无修订；定稿后放弃 in-1a21c1a4d87-b48f5175，修订 ir-1a21c1a4d90-c7c220ae，全文“合成无歧义原句”；执行与受控来源副本当前均为空。用户失效及有权审计按同 ID 读回。 |
| [STEP-014](#step-014) | 原子受理定稿并恢复同一执行的派发 | RQ-07 | AC-04、AC-11、AC-13 | [STEP-010](#step-010)、[STEP-012](#step-012)、[STEP-013](#step-013) | `DONE`（VERIFIED） | input_dispatch.py、main.py、sql/init.sql；test_atomic_accept_and_dispatch_restart 真实 MySQL，隔离 Router、独立进程崩溃/重启。首次/超时/中断 exec 分别 qi-1a21c1ecf1a-a81a5e05、qi-1a21c1ed2e0-1ac3dc1d、qi-1a21c1ed5af-1a50e4a9；原包温度 0.45，变更后的 0.99 未覆盖它，未知结果同一执行未重调。忙、撤权、事务中途失败与重复受理已核对。 |
| [STEP-015](#step-015) | 等待确认时约束同会话重新生成和另发新题 | RQ-04 | AC-09 | [STEP-012](#step-012)、[STEP-014](#step-014) | `DONE`（VERIFIED） | 本机 Chrome 跨会话阅读和发问，刷新恢复同一张卡，拒绝另发保留输入，同意另发后原卡取消。实测会话 c-1a21c2d3d52-b11055c3、卡 in-1a21c2d3e50-d88df33e。直接请求及数据库在 test_waiting_exclusion_replacement_and_direct_refresh 对账新旧标识、取消原因、忙碌与补存时拒绝刷新，正式对象均为零。实改 question_inputs.py、input_store.py、question_routes.py、input_dispatch.py、main.py、qa.js。 |
| [STEP-016](#step-016) | 在同一会话重试定稿或放弃后改问 | RQ-07、RQ-13 | AC-11、AC-12 | [STEP-012](#step-012)、[STEP-014](#step-014) | `DONE`（VERIFIED） | test_retry_repairs_same_answer_and_abandon_race 在真实 MySQL 验证先补存 prev-b65d74190aa942a58707d4f21308368a 的同一回答，再受理 qi-1a21c28f320-c11523a1，检测次数零。核对补存失败、撤权以及受理与放弃两种顺序，旧定稿不可重试、另发有新身份。Chrome 实际操作重试、撤权、重新登录态读取、确认放弃。实改 main.py、question_inputs.py、qa.js；可继续 017。 |
| [STEP-017](#step-017) | 接通新版 H5 并给旧页可见的升级提示 | RQ-03、RQ-07 | AC-04、AC-09、AC-11 | [STEP-010](#step-010)、[STEP-012](#step-012)、[STEP-014](#step-014)、[STEP-015](#step-015)、[STEP-016](#step-016) | `DONE`（VERIFIED） | 真实新旧 Chrome、MySQL。按钮/回车/推荐/直接请求已核对。旧发送及重新生成均可见升级反馈，两次刷新恢复 in-1a21c39a8b9-6939575f；先写快照、迟到 PUT 与重启在 test_legacy_snapshot_both_orders_and_index 对账正式计数为 0，合法对照成功回填 2 行。原任务继续、超时、外部结果未知的 UI 与外调计数 1/0/1 对齐（本地可计数 Router）。实改 main.py、migrate.py、question_inputs.py、qa.js，相关并发回归 44 通过。 |
| [STEP-018](#step-018) | 按两小时边界选择返回工作台的会话 | RQ-05、RQ-16 | AC-01、AC-02 | [STEP-011](#step-011)、[STEP-014](#step-014)、[STEP-016](#step-016)、[STEP-017](#step-017) | `DONE`（VERIFIED） | verifyReturn 在真实登录页和新开 H5 各核对两项可靠、仅主动、仅答完、两项缺失及三种创建/改名快照；12:05 与超过 1 秒落点正确，跨界草稿及手动导航保留，过期或另一端已提交时按旧卡 ID 读回实际状态。示例 c-1a21c39c376-c6747aa6 / in-1a21c39c384-e01835f1。实改 question_inputs.py、question_routes.py、qa.js。 |
| [STEP-019](#step-019) | 让正常追问、历史索引和引文读取正确修订 | RQ-07、RQ-08 | AC-03、AC-08、AC-14 | [STEP-014](#step-014) | `DONE`（VERIFIED） | test_correction_workflow.py，真实 MySQL 与受控模型、向量适配器。输入 in-1a21c46ff17-ec83eb40 两轮路由/任务读采用问句、回答和原修订，普通原词搜索与回填隔离，手改“消费”冒称原句引文被拒。混入四种未启动状态与 11 个旧回合，最近 10 轮整轮保留，窗口外按需回读生效问句。实改 msg_store、memory_tool/index、l1、路由、tasks、H5 引文。后续 020–022。 |
| [STEP-020](#step-020) | 将用户事后改口绑定到正确的相关任务 | RQ-07 | AC-14 | [STEP-019](#step-019) | `DONE`（VERIFIED） | test_020_resolve_unique_amendment_and_clarify_ambiguous。qi-1a21c4702de-e39c1f08 的 T1 被 qi-1a21c4703e3-12cf7155 明确改成积分余额，其他任务与原文仍可查。两个提现目标并存时 qi-1a21c47071d-677fc7cf 先澄清，检索调用无增加。实改 question_amendments、main、router、l1。 |
| [STEP-021](#step-021) | 按原修订和首次上下文重新生成已答问题 | RQ-07、RQ-14 | AC-14、后台-01 | [STEP-014](#step-014)、[STEP-015](#step-015)、[STEP-019](#step-019) | `DONE`（VERIFIED） | test_021 两组用例共 4 项通过。ir-1a21c470863-3913ba83 绑定 qi-1a21c47086a-f2ec43d5 和 qr-1a21c470a4e-07194488。重新生成不重检词库，原题、首次上下文与回答版本分别核对。另验完整旧快照、缺一条原消息、无快照 ID 三种旧历史。实改 input_dispatch、main、l1。后续 023。 |
| [STEP-022](#step-022) | 阻止下游改写重新采用已拒绝的候选 | RQ-07、RQ-12 | AC-06、AC-07 | [STEP-012](#step-012)、[STEP-019](#step-019) | `DONE`（VERIFIED） | test_022 五组受控下游改写、真实修订和执行。明确保留与跳过均把“虫子”送检索/生成/证据检查，分路去除 recharge；同题 VIP9充值限额保留 recharge。整题按原句恢复“体验卷”；手改完整句保留否定、30、美金。实改 input_constraints、correction_match、input_dispatch、main。后续 023。 |
| [STEP-023](#step-023) | 将每次执行的实际检索文本与回答版本留存 | RQ-14 | 后台-01、后台-03 | [STEP-014](#step-014)、[STEP-021](#step-021)、[STEP-022](#step-022) | `DONE`（VERIFIED） | 真实 Pipeline.retrieve 和隔离向量/模型适配器。ir-1a21c49fbe0-16931f5b 首次 qi-1a21c49fbe8-65316739 初检失败→一次修复→复查通过，落存/采用 v1。qr-1a21c49fcbd-f2a1c1ce 实送不同文字后失败，失败版本 v2 未采用；路由失败 qi-1a21c49fda1-3c3754c4 没有检索实参，等待输入零执行。审计/明细按权限对账。实改 pipeline、input_dispatch、main。后续 024–026。 |
| [STEP-024](#step-024) | 从绑定修订展示实际发生的纠错说明 | RQ-01 | AC-03、AC-06、后台-04 | [STEP-017](#step-017)、[STEP-019](#step-019)、[STEP-023](#step-023) | `DONE`（VERIFIED） | 真实 Chrome、隔离 MySQL。从选词、手改、取消、按原句继续，到自动券名的固定话术、刷新与原气泡逐项对账。自动例路由失败仍有提示，仅明细无原词，普通索引和回答正文独立。样本 in-1a21c4bd82a-01826bc8。实改 correction_notice、main、question_inputs、qa.js。后续 025–026。 |
| [STEP-025](#step-025) | 交付可筛选的输入纠错列表与会话下钻 | RQ-06、RQ-08 | AC-16、后台-01、后台-02 | [STEP-001](#step-001)、[STEP-013](#step-013)、[STEP-016](#step-016)、[STEP-023](#step-023) | `DONE`（VERIFIED） | 真实 MySQL，同刻原句筛出 5 条，候选筛出 3 条，逐页有序 ID 与独立多重集一致，晚到新题不混入。会话、执行过滤、故障重试和撤权通过。实改 correction_audit、admin.js、correction-audit.js。 |
| [STEP-026](#step-026) | 按输入、消息、修订或执行精确读取纠错事实 | RQ-08、RQ-14 | AC-16、后台-01、后台-03 | [STEP-001](#step-001)、[STEP-013](#step-013)、[STEP-023](#step-023) | `DONE`（VERIFIED） | test_026_exact_targets_legacy_and_failures 验明四类身份、两次执行、另一会话、404 / 403 / 503 和旧消息历史未采集。实改 correction_audit、main。 |
| [STEP-027](#step-027) | 在管理详情核对原句、定稿、逐词决定和实际执行 | RQ-06、RQ-08、RQ-14 | AC-05、AC-08、AC-16、后台-01、后台-03、后台-07 | [STEP-012](#step-012)、[STEP-025](#step-025)、[STEP-026](#step-026) | `DONE`（VERIFIED） | 真实 Chrome 复用 012 的 in-1a21c1895f8-22f6ad33，核对左右 [8,10)、[21,23) 与手改全文；请求失败、重试、迟到与撤权。停用 in-1a21c578fc5-d4c5f763、备用 in-1a21c579060-882e57cf、不可用 in-1a21c5790ec-df40fd6c、健康 in-1a21c57914f-22150c40；023 两次执行分别对账。实改管理前端及读接口。 |
| [STEP-028](#step-028) | 从有权查看的样本建立词库草稿 | RQ-02、RQ-08 | 后台-04、后台-05、后台-08 | [STEP-002](#step-002)、[STEP-027](#step-027) | `DONE`（VERIFIED） | 真实 Chrome 在隔离历史词库产生“虫子皮肤多少钱”误报 in-1a21c57925c-42c1d06e；原句继续保留，运营独立查证后建立 skin-literal 修订 3，仍未生效。来源链接按权限重新读取，泛化规则和独立样例与原话分开。MySQL/SQLite API 角色及试跑通过。实改 correction_sources、correction_lexicon、correction_trials、管理页。 |
| [STEP-029](#step-029) | 复核各入口的权限裁剪与撤权后页面状态 | RQ-08、RQ-14 | AC-17、后台-04 | [STEP-005](#step-005)、[STEP-006](#step-006)、[STEP-008](#step-008)、[STEP-024](#step-024)、[STEP-027](#step-027)、[STEP-028](#step-028) | `DONE`（VERIFIED） | 问答 qi-1a21c5b5f68-4ce878da 已有实际踩反馈；反馈角色成功读业务问句，审计员查同一原句、明细者仅查执行；只读前后对象相等，敏感读按对象留痕。四个不同 Chrome 登录页核对含 M6 撤权和迟到响应。实改 main、admin、correction-audit。 |
| [STEP-030](#step-030) | 彻底删除会话纠错正文及关联副本 | RQ-08、RQ-15 | AC-17、AC-18、后台-08 | [STEP-013](#step-013)、[STEP-014](#step-014)、[STEP-019](#step-019)、[STEP-028](#step-028) | `DONE`（VERIFIED） | M3 指定会话 c7085aeb2c304459ac309d3106a58b65 的三条原输入、修订经清空/隐藏后以 pg-1a21c5c50dd-9ec2c8a1 彻底删除，关联 issue is-1a21c5c50d7-0ce5b7a5、测试 snap-c3f9fbc8eb0c4c14b9e19c6bc0e4d5b3 摘录/快照清除。另验记录 pg-1a21c5b62ac-b1f84ff0 部分清理失败与迟到写回，失败项不可读且可核底层。实改 input_store、input_dispatch、memory_index、msg_store、correction_lexicon、logs、main。 |
| [STEP-031](#step-031) | 在操作记录中核对词库和设置变更 | RQ-02、RQ-05 | 后台-06、后台-07 | [STEP-002](#step-002)、[STEP-005](#step-005)、[STEP-007](#step-007)、[STEP-008](#step-008) | `DONE`（VERIFIED） | SQLite 的修订、试跑、操作回执与既有列表合并。test_031 核对前后值、操作者、日期、成功/失败/待核对、重复回退只有一行；Chrome 仅操作审计账号查看。实改 correction_ops_view、main、auth_store、admin.js。 |
| [STEP-032](#step-032) | 沿真实问答入口验收 VIP8 首问与 VIP9 追问 | RQ-07、RQ-11 | AC-03、AC-04、AC-14、AC-15 | [STEP-004](#step-004)、[STEP-017](#step-017)、[STEP-019](#step-019)、[STEP-022](#step-022)、[STEP-024](#step-024)、[STEP-027](#step-027) | `DONE`（VERIFIED） | 四个真实问法已核对。VIP8 首问 qi-1a21c7f065b-d88b5392 与 VIP9 追问 qi-1a21c7f256d-1facebb3 均按当轮 VIP、充值资料分别取证，预览阶段零正式调用。另在后台两处核对受控修复 1 次及采用 v1。实改 pipeline.py 的 VIP 充值金额取证及 [问答契约 §4/§6/§13](../../contracts/kb-qa/contract.md#input-correction)。[测试集、原回答、页面及资料版本](execution/VIP充值纠错与追问场景测试集.md)。 |
| [STEP-033](#step-033) | 联验从误报样本到新规则生效的运营闭环 | RQ-02、RQ-05、RQ-08、RQ-15 | 后台-06、后台-07、后台-08 | [STEP-007](#step-007)、[STEP-009](#step-009)、[STEP-011](#step-011)、[STEP-017](#step-017)、[STEP-028](#step-028)、[STEP-029](#step-029)、[STEP-030](#step-030)、[STEP-031](#step-031) | `DONE`（VERIFIED） | 历史误报来源 in-1a21c9208f0-01df3a69，修订 3 的 16 个检查通过；新题放行、旧样本保留。独立问答包发布后另存草稿，只回退词库，两张卡保留各自截止。清空可读、彻底删除后两处 404，关联摘录已清理。实改[管理契约 §15](../../contracts/kb-auth/contract.md#correction-governance)与[目录](../../contracts/INDEX.md)。[操作号、前后版本及删除记录](execution/evidence/M8/运营闭环实测.json)。 |

### 阻断与来源变化

| 日期 | STEP | 类型 | 证据或变化 | 处理结果 |
|---|---|---|---|---|
| 2026-11-27 | 涉及管理站的 STEP | 来源差异 | 管理站脚本、页面约定和管理站测试的工作树版本与 PRD 引用提交有差异。 | 已按当前内容核对并记录摘要，开始相应 STEP 前只复核变化的入口。 |
| 2026-11-27 | M1 | GATE_EVIDENCE_READY → PASS | 001–004 已验证。旧卷启动再次回归时输入 in-1a21c097be3-607bb2b7，重传相同；管理站浏览器与 169 个回归通过，匹配器及首发样例 5 项通过。 | 已归集 [M1 临时契约](execution/contract-drafts/M1-输入事实与匹配.md)，进入 M2。 |
| 2026-11-27 | M2 | GATE_EVIDENCE_READY → PASS | 005–009 各原场景见进度行及 test_correction_operations.py、correction-browser.cjs。问答配置与匹配器受影响回归 11 通过。 | 已归集 [M2 临时契约](execution/contract-drafts/M2-词库版本与运行设置.md)，下一步 010。 |
| 2026-11-27 | M3 | GATE_EVIDENCE_READY → PASS | MySQL 等待阶段正式对象与执行锁均为空；真实 Chrome 及并发 SQL 核对唯一修订，受理与独立进程恢复核对原时限/问答包。012、013 样本身份已留。 | 已归集 [M3 临时契约](execution/contract-drafts/M3-确认受理与恢复.md)。恢复点是 M4 的 015。 |
| 2026-11-27 | M4 | GATE_EVIDENCE_READY → PASS | 新旧 H5、两小时边界及 UD-01、隔离重启、兼容迁移、44 项并发回归通过。 | 已归集 [M4 临时契约](execution/contract-drafts/M4-换题与工作台恢复.md)，进入 M5。 |
| 2026-11-27 | M5 | GATE_EVIDENCE_READY → PASS | 019–024 的真实 MySQL + 受控管线 14 项、Chrome 的修订提示和 44 项 H5 并发回归通过。 | 已核对 [M5 临时契约](execution/contract-drafts/M5-问句版本与实际检索.md)。进入 M6。 |
| 2026-11-27 | M6 | GATE_EVIDENCE_READY → PASS | 隔离数据库的列表、归属和样本测试及 Chrome 管理工作台实测。 | 已归集 [M6 临时契约](execution/contract-drafts/M6-输入审计与样本来源.md)。进入 M7，先 031。 |
| 2026-11-27 | M7 | GATE_EVIDENCE_READY → PASS | 4 个隔离数据库场景和 1 个指定样本删除通过，Chrome 四种角色核对通过，受影响既有问答与记忆测试 284 通过。 | 已归集 [M7 临时契约](execution/contract-drafts/M7-权限日志与删除.md)。进入 M8，业务结果先交用户。 |
| 2026-11-27 | M8 · DOC-01 | 用户决定「先给我看结果，再结项」 | 两项业务实测通过后，由执行方归集证据、整理正式条款并逐条核对，先向用户呈现实测结果、对应条款与偏差。 | 等用户审阅确认再结算 032、033 并关闭 M8。前序里程碑继续。 |
| 2026-11-27 | M8 · 联验结果 | `GATE_EVIDENCE_READY` | 已获授权，仅合成会话与 VIP、充值、币商、体验券四份资料。问答契约 §13、管理契约 §15 及目录已按保存的联验结果核对。运营侧初始问答协议为合成的当前协议包，参数变更通过真实 Router 发布检查。 | 已提交结果供审阅。恢复位置为用户对 032、033 的结项决定。 |
| 2026-11-27 | M8 · 界面复核 | 用户要求词库独立左侧导航，优化词库页面和问答纠错卡。 | 本机网页容器已读到本次六个静态文件。225 项前后台回归通过，隔离账号在桌面与手机尺寸核对一级入口、权限、查词与版本操作，并验证原句下的逐处选词和整句确认。[词库实屏](execution/evidence/M8/界面复核/后台-纠错词库.png) · [纠错卡实屏](execution/evidence/M8/界面复核/问答-确认用词.png) | 待用户看结果，维持 31/33。 |
| 2026-11-27 | M8 · 纠错卡交互调整 | 用户要求按 Codex 的位置和交互重做纠错卡。 | 卡片切换到底部输入区，选择、推进与最终提交分开，可收起后另写。已核对桌面长对话、窄屏、键盘操作、手改与等待期零执行。[桌面选词](execution/evidence/M8/界面复核/输入区确认/问答-确认用词.png) · [手机选词](execution/evidence/M8/界面复核/输入区确认/问答-手机确认用词.png) · [整句确认](execution/evidence/M8/界面复核/输入区确认/问答-整句确认.png) | 待用户审阅，维持 31/33。 |
| 2026-11-27 | M8 · 词库页面排版 | 用户要求修正对齐和窄屏适配，并解释章节关联。 | 表头与数据共用列宽，展开表单按屏宽排成双列或单列。隔离浏览器检查 320、390、768、1280 像素下的列表、表单及工具栏，并实测无章节的建议规则可发布、自动规则缺章节时被阻止。[桌面词库](execution/evidence/M8/界面复核/词库排版/后台-纠错词库.png) · [手机词库](execution/evidence/M8/界面复核/词库排版/后台-手机词库.png) · [标准词编辑](execution/evidence/M8/界面复核/词库排版/后台-纠错词库-编辑.png) | 待用户审阅，维持 31/33。 |
| 2026-11-28 | M8 · 客户端纠错卡 | 按用户提供的 Codex 问题卡调整排版，候选改用带选中态的按钮。 | 核对底部回复栏、选词与跳过、整句手改及预览。[卡片实屏](execution/evidence/M8/界面复核/按钮纠错卡/纠错卡-选词.png) · [手机实屏](execution/evidence/M8/界面复核/按钮纠错卡/问答-手机确认用词.png) | 待用户审阅。 |
| 2026-11-28 | M8 · 选项编号与折叠交互 | 用户要求候选纵向编号，查看跳过、更多和收起按钮的交互。 | 桌面和手机均逐项编号。实测跳过与明确保留的预览及后台记录，核对收起、恢复草稿和最终提交。[六种状态实屏](execution/evidence/M8/界面复核/逐项编号/纠错卡交互拆解.html) | 待用户审阅。 |
| 2026-11-28 | M8 · 逐处确认 | 用户将“跳过此处”并入“保留原词”，移除整句级“按原句继续”。此决定更新 STEP-012 原卡片的操作和展示要求。 | 本机 H5 实测先保留后采用、先采用后保留及两处都保留。第一处点保留直接进入 2/2，最后一处点保留直接进预览；提交前没有定稿和问答执行。后台核对到当前输入“明确保留”和历史样本“跳过后按原词提交”。[两处测试问句与实屏](execution/VIP充值纠错与追问场景测试集.md) | 已同步本机问答页，待用户审阅后结项。 |
| 2026-11-28 | M8 · 候选与保留均单击确认 | 任一编号选项都确认当前词并推进，最后一处直接进入预览。整句仍由用户最终确认。 | 本机 Chrome 实测两个词各选候选或保留的四种组合，预览、逐处决定一致。验证返回重选、键盘操作和预览前后仍处于等待。[两处均选充值的预览](execution/evidence/M8/界面复核/点选即前进/两处均选充值.png) | 已同步本机问答页，待用户审阅后结项。 |
| 2026-11-28 | M8 · 预览按位置重选 | 已采用的词与明确保留的原词都可点击，只重选对应位置，选完直接回预览。 | 本机 Chrome 验证只改第一处、点第二处保留词、两处显示相同词及替换词长变化。320 像素宽下点按与结果一致，正式提交前未发起定稿或受理请求。[只改第一处的三步实屏](execution/evidence/M8/界面复核/按位置重选/只改第一处-完整流程.png) | 已同步本机问答页，待用户审阅后结项。 |
| 2026-11-27 | M8 · 数据范围 | 用户明确授权将合成会话与指定 VIP、充值、币商、体验券四份业务资料用于本次 DeepSeek、阿里云百炼实际调用。 | 实际联验限定这四份资料。 |
| 2026-11-28 | M8 · DOC-01 结算 | `CONTRACT_VERIFICATION_READY` → `CONTRACT_MERGED_VERIFIED` | 对照 M1–M8 增量、问答 §4/§6/§13、管理 §15 和目录；补列匹配回执、两小时恢复、事后更正及词库草稿权限。按本机真实记录核对四份资料摘要、两轮执行、一次受控修复、词库操作回执、两张卡的 8/4 小时截止与删除结果。金额及改写范围定向回归（`test_rewrite_scope.py`）13 项通过。 | [M8 契约增量和证据](execution/contract-drafts/M8-跨端联验与契约增量.md) |
| 2026-11-28 | M8 · 用户确认结项 | `GATE_EVIDENCE_READY` → `PASS` | 用户已审阅实测及本机 Docker 的最终页面，明确“确认完成，按照M8进行收尾”。032 的 5 个场景及 033 的 4 个场景已回传，前置 M1–M7 已通过。 | 032、033 均为 `DONE`（VERIFIED），合计 33/33，无后续 STEP。扩展 B 别名的 17 条失败样本按原决定[登记并暂缓修复](execution/B与金币别名分类测试结果.md)。 |

实施回传使用 `NOT_STARTED`、`IN_PROGRESS`、`DONE`、`BLOCKED`。各 STEP 的实际结果见上表，日期行保留当时的决定与证据。

<a id="prompts"></a>

## 完整 STEP 提示词

每一步都列出输入、唯一交付目标、必要前置证据和可观察的通过条件。出现上游缺件时只记录受影响步骤，回传时注明真实环境与隔离夹具。

<a id="step-001"></a>

### [STEP-001] 登记不可变原句与纠错事实

**实施状态** `NOT_STARTED`　 **目标与输出** 使一次发送拥有可独立于正式问答回读的输入记录。

**输入**　已验证归属的账号、会话、发送请求标识及用户实际发送的整句。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 90–97、107、148–158 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L90>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-06 | 后台交付可筛选的输入明细、详情和事件，保留统计事实 |
| 需求 | RQ-08 | 保留可核对的决定、结构化读取和权限边界，落实会话数据生命周期 |
| 正文约束 | CSTR-02 | 接收、片段、修订、正式消息与执行、事件五类逻辑事实及旧消息读法 |
| 正文约束 | CSTR-10 | 输入请求、卡片动作、首次受理、派发各自去重，外部调用结果未知记中断 |
| 交付约束 | BASE-01 | 在含旧消息的数据卷上升级并重复启动，保留旧标识并验证新增去重约束 |
| 验收 | AC-04 | 一次发送一条输入，未受理时正式对象为零 |
| 验收 | AC-11 | 首次登记重传与保存失败 |
| 验收 | AC-16 | 输入、候选、修订及去重事件可分别回读 |

**前置依赖与核验**

无前置 STEP。使用本步列出的 PRD 和既有契约建立隔离验证。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-01` [site/docs/contracts/kb-qa/contract.md](<../../contracts/kb-qa/contract.md#L87>) L87
- `existing` · `REPO_BASELINE`　`SRC-04` [site/kb-api/sql/init.sql](<../../../kb-api/sql/init.sql#L127>) L127、145　/　`SRC-05` [site/kb-api/app/msg_store.py](<../../../kb-api/app/msg_store.py#L454>) L454　/　`SRC-07` [site/kb-api/app/logs.py](<../../../kb-api/app/logs.py#L148>) L148
- `existing` · `CONTRACT`　`CON-02` [site/docs/contracts/kb-auth/contract.md](<../../contracts/kb-auth/contract.md#L40>)，§2 已有数据卷的启动增补。
- `planned` · `PLANNED`　本步拟交付“登记不可变原句与纠错事实”。

**业务定义**　会话保留期间，原句绑定本输入且不可覆盖。等待中定稿为空，展示回执、逐项决定、修订和执行关系都是独立事实。 输入用 input_id、conversation_id 和 raw_text 标识归属与原句。生效修订用 input_revision_id、input_id 和 effective_text 标识完整定稿。

**开发任务**

1. 将输入、候选/决定、修订、执行关系及事件落实为可持久化的逻辑对象，兼容已有消息。记录实际时间、操作者、关联标识和检测用版本或不可用原因。
2. 为接收和事件写入做幂等约束。为后续片段保存原文范围、冻结顺序、规则或策略及理由，为旧消息保留原有正文读法。
3. 把新增对象和去重约束接入已有卷的增量升级入口。以含旧会话、正式消息的隔离副本演练两次启动，并按所选存储验证约束。

**范围边界**　此步交付存储与读回，不发起检测、登记正式执行或建设管理页面。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 保存原句和一组隔离候选，再读该输入 | 原句逐字一致，候选及原因可回读，定稿为空，正式消息、逻辑回合、执行均为零。 | AC-04、AC-16 |
| 异常 | 使首次保存失败，再用同一请求重试 | 失败有明确结果，后续处理未启动。成功后仅有一条输入。 | AC-11 |
| 边界 | 同一会话并发重传相同请求、重复写入同一事件，再读取旧消息 | 每种事实按相应标识去重。旧消息沿用现存正文并可标明未采集。 | AC-11、AC-16 |
| 补充 | 记录已有卷副本中的 conversation_id、消息 ID 与正文。首次启动后按存储入口登记一条新输入，再次启动并用同一发送请求标识登记第二次。 | 两次启动后旧标识和正文逐字一致，旧记录显示历史未采集，无虚构纠错事实。新增对象及唯一性约束可用，跨重启两次登记读回同一 input_id。 | BASE-01 |

**完成标志与回传**　附同一请求重传前后及无正式对象的存储对账。 附已有卷两次启动前后的标识、字段和去重结果。所列断言全部取得证据后，在内嵌进度表回填 STEP-001、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-002"></a>

### [STEP-002] 在配置台维护标准词和规则草稿

**实施状态** `NOT_STARTED`　 **目标与输出** 让运营在管理后台一级导航“纠错词库”中查找、建立、编辑和停用词条或规则，保存后得到可核对的草稿修订。

**输入**　标准词与权威文档小节、表达规则、读取时的草稿修订、操作者权限。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 111–123、222–239、258–261、274 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L111>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-02 | 词库与匹配配置独立试跑、发布、回退，按实际版本检测 |
| 正文约束 | CSTR-06 | 用户提问、确认、重试和受理复核“知识问答”。管理网页、服务端操作及关联来源、原文和日志按各自权限读取 |
| 正文约束 | CSTR-08 | 开关、默认时长分别从草稿生效，匹配参数随词库，回答 Prompt 随问答配置 |
| 正文约束 | CSTR-09 | 从样本建草稿时只引用受控来源，公共正反例独立构造 |
| 验收 | 后台-04 | 配置查看与编辑权限分别约束网页和写接口 |
| 验收 | 后台-05 | 草稿有确切修订，保存冲突可见 |

**前置依赖与核验**

无前置 STEP。使用本步列出的 PRD 和既有契约建立隔离验证。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-02` [site/docs/contracts/kb-auth/contract.md](<../../contracts/kb-auth/contract.md#L49>) L49、236　/　`CON-03` [site/docs/design/kb-admin-ui/INDEX.md](<../kb-admin-ui/INDEX.md#L38>) L38　/　`CON-07` [site/core-docs/prd/design/coupon/brief/current.md](<../../../core-docs/prd/design/coupon/brief/current.md#L31>) L31
- `existing` · `REPO_BASELINE`　`SRC-08` [site/kb-api/app/config_store.py](<../../../kb-api/app/config_store.py#L353>) L353　/　`SRC-21` [site/kb-admin/admin.js](<../../../kb-admin/admin.js#L1913>) L1913　/　`SRC-09` [site/kb-api/app/aliases.py](<../../../kb-api/app/aliases.py#L44>) L44
- `planned` · `PLANNED`　本步拟交付“在配置台维护标准词和规则草稿”。

**业务定义**　标准词含稳定标识、写法、语言、读音索引、域、适用功能、来源小节和启停。规则含稳定标识、匹配类型或词形、目标、处置、范围、正向及排除条件、优先级、正反例。 词条和规则使用 PRD 的 term_id、rule_id，发布快照另有 release_id。

**开发任务**

1. 页头区分生效词库、草稿修订与保存状态，按标准词、输入词形、规则 ID 搜索。历史词库快照只读，读取权威正文另验来源权限。
2. 按预期修订保存或返回冲突并保留本地编辑。列出无效或停用目标、越过保护和同范围自动冲突的具体规则。自动规则须有明确来源、至少一正一反，模糊或近音最多建议。
3. 在同一词库草稿中编辑近音映射、适用条件、阈值及规则启停，保存后按草稿修订读回。页面按配置查看与编辑的授权提供相应操作。

**范围边界**　草稿不改变生效内容。本步编辑独立构造的词条、规则及匹配参数，真实样本导入见 STEP-028。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 新建“VIP体验券”及有依据的规则，保存后重开 | 可按标识查到并定位来源，显示新草稿修订及保存状态，生效内容照原版本读取。 | 后台-05 |
| 异常 | 只读账号直接请求保存，或两位编辑者基于同一修订先后保存 | 只读者不能写。第二位看见修订冲突，保留输入供比对，旧测试不能代表新修订。 | 后台-04、后台-05 |
| 边界 | 停用仍被引用的目标词、设置近音自动或建立同范围不唯一的自动规则 | 列出受影响条目和具体冲突，协调状态或修正规则前不能作为合格发布内容。 | 后台-05 |
| 补充 | 用同一组词条保存修订 A，再只改变 z/zh 近音开关保存修订 B，分别重开。 | 两次读回的词条相同，近音设置按各自修订显示，生效词库仍取原版本。 | 后台-05、CSTR-08 |
| 补充 | 给能进后台的账号仅授配置查看，打开已有词库并尝试直接保存。 | 页面能查看已有规则及匹配参数，没有可保存控件。写接口拒绝，修订和生效版本均未变。 | 后台-04 |

**完成标志与回传**　附页面草稿状态、两人保存结果，以及引用校验的具体条目。 附两版参数和只读账号实际所见。所列断言全部取得证据后，在内嵌进度表回填 STEP-002、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-003"></a>

### [STEP-003] 按原文位置生成受保护的匹配结果

**实施状态** `NOT_STARTED`　 **目标与输出** 对完整可提交输入返回每个命中位置的候选、顺序、处置建议和可核对的理由。

**输入**　一份确定版本的本地词库、原句和可选的同会话有效回合引用。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 125–140、329–333 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L125>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-07 | 核心纠错案例从首次提问、决定、异常恢复接到普通追问及事后更正 |
| 需求 | RQ-10 | 可提交的整条长句逐分句召回未登记词，逐位置判断，有限最近回合可作线索 |
| 需求 | RQ-12 | 一张多处进度卡、每处最多三个可信候选、预览后一次提交完整问句 |
| 正文约束 | CSTR-03 | 原文坐标、保护优先、同位冲突撤销自动、非重叠替换不递归 |
| 验收 | AC-04 | 近音正例、字面义反例与精确坐标 |
| 验收 | AC-05 | 整条长句逐位置处理 |
| 验收 | AC-07 | 每处候选顺序冻结，最多展示三项 |
| 验收 | AC-08 | 按码点映射并只合并非重叠命中 |

**前置依赖与核验**

- [STEP-002](#step-002)　读取一个已保存修订的词条、规则和匹配配置，确认可区分保护、精确自动与仅建议。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-07` [site/core-docs/prd/design/coupon/brief/current.md](<../../../core-docs/prd/design/coupon/brief/current.md#L31>) L31
- `existing` · `REPO_BASELINE`　`SRC-09` [site/kb-api/app/aliases.py](<../../../kb-api/app/aliases.py#L12>) L12、44　/　`SRC-10` [site/kb-api/feature_aliases.json](<../../../kb-api/feature_aliases.json#L8>) L8　/　`SRC-12` [site/kb-api/app/l1.py](<../../../kb-api/app/l1.py#L53>) L53
- `planned` · `PLANNED`　本步拟交付“按原文位置生成受保护的匹配结果”。

**业务定义**　用匹配副本统一全半角和拉丁大小写，坐标为原文 Unicode 码点，从 0 起、左闭右开。保护、排除优先，然后才判断唯一已审核的精确自动规则。

**开发任务**

1. 逐分句核对对象、动作、金额及字面义。中文支持同音、指定近音及词形，本例明确允许忽略声调和 z/zh 差异。中英文产品名可用受限编辑距离。承接句最多参考同会话三个完整有效回合，记录实际消息和修订，禁止调用历史向量检索。
2. 同一处优先最长可信命中，重叠冲突撤销自动，只对原文非重叠位置合并一次。保留候选顺序与真实策略依据，分数只在实际计算时留存。

**范围边界**　这里只生成候选和处置建议，不写用户决定。近音、单独金额和召回别名均不能授权自动替换。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 用最小夹具 A，仅含“充值”标准词、指定近音与业务条件，送短问“VIP等级8级需要虫子多少美金”，再送含券名错词的句子 | 短问在原文 [9,11) 建议“充值”。此夹具没有券名自动规则，“VIP体验卷”保留原字。 | AC-04 |
| 异常 | 测试“虫子皮肤多少钱”、逐字引文、代码、产品 ID、否定比较句与重叠冲突规则 | 字面义及保护内容均可逐字回读。冲突处无静默自动替换，替换结果不再进入下一轮匹配。 | AC-04、AC-08 |
| 边界 | 表情及全半角字符前后制造多个命中，一处给四个可信候选，另一处只给一个 | 原文码点范围各自可回读。各处保留冻结顺序，可展示数分别为三和一。 | AC-07、AC-08 |
| 补充 | 准备四个完整有效回合、一个待确认输入和另一个会话的同类词 | 仅在承接表达时可引入最近三个有效回合中的相关业务词，来源标识可查，全程无新增模型调用。 | AC-04、AC-05 |
| 补充 | 用匹配器夹具 B，在 A 上加入有来源且已审核的“VIP体验卷 → VIP体验券”精确规则，送 PRD 的三分句长问。 | 按原文逐处分账，券名自动采用，金额分句的“虫子”建议“充值”，头像分句的“虫子”保留。保存 A/B 夹具身份和逐处结果。 | AC-05 |

**完成标志与回传**　附逐位置匹配结果、原文切片及使用过的历史标识。 所列断言全部取得证据后，在内嵌进度表回填 STEP-003、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-004"></a>

### [STEP-004] 准备首发词库和可重复的正反例

**实施状态** `NOT_STARTED`　 **目标与输出** 提供一份范围可点验、可送审的首发词库草稿及相应合成正反例。

**输入**　PRD 已列场景、合成样例、VIP 与券等权威资料小节。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 119–140、328–330 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L119>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-11 | 首发词库按本文已列业务词与场景验收，其他词后续运营补充 |
| 正文约束 | CSTR-03 | 原文坐标、保护优先、同位冲突撤销自动、非重叠替换不递归 |
| 验收 | AC-03 | 首发正常问法与有权威依据的券名精确规则 |
| 验收 | AC-04 | 无需登记虫子错词的正例及三个反例 |
| 验收 | AC-05 | 已列首发长句的三个分句 |

**前置依赖与核验**

- [STEP-002](#step-002)　确认可保存标准词与规则，自动规则有来源和正反例。
- [STEP-003](#step-003)　对选定草稿读取实测位置、条件及建议动作。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-04` [site/core-docs/prd/design/vip/brief/current.md](<../../../core-docs/prd/design/vip/brief/current.md#L65>) L65　/　`CON-05` [site/core-docs/prd/design/recharge/brief/current.md](<../../../core-docs/prd/design/recharge/brief/current.md#L68>) L68　/　`CON-07` [site/core-docs/prd/design/coupon/brief/current.md](<../../../core-docs/prd/design/coupon/brief/current.md#L31>) L31
- `existing` · `REPO_BASELINE`　`SRC-10` [site/kb-api/feature_aliases.json](<../../../kb-api/feature_aliases.json#L8>) L8　/　`SRC-09` [site/kb-api/app/aliases.py](<../../../kb-api/app/aliases.py#L12>) L12、44
- `planned` · `PLANNED`　本步拟交付“准备首发词库和可重复的正反例”。

**业务定义**　覆盖充值近音建议、VIP体验卷精确错词、保护和长句多处命中。“美金”保留原写法，“首充”和“首提”各有原意。

**开发任务**

1. 将词条来源和正反例写进确切草稿。以‘VIP等级8级需要虫子多少美金’及两个字面义和一个逐字反例验证条件，包含合法别称、已下线贵族概念和长句复现样例。
2. 让自动用例明确区分已审核与未获准的修订。首发通过条件使用第八章原句，其他业务词交由运营后续维护。

**范围边界**　首发不扩充全业务词表，不将功能别名批量变成错字，也不把一次用户点选提升成全局规则。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 送审草稿对照原样正常句、券名句和三分句长问 | 正常问句放行。已审核自动规则只改“卷→券”。长问保留三分句和各自预期。 | AC-03、AC-05 |
| 异常 | 去掉显式“虫子→充值”错词映射，另验“虫子皮肤多少钱”、头像和逐字查找 | 核心正例仍给充值建议，三个反例保留原义。健康配置漏掉核心候选即判失败。 | AC-04 |
| 边界 | 分别输入首充、首提、美金、贵族业务，并在引文中出现券名错字 | 合法表达与逐字引文保留原写法。来源与合成例可逐条核对。 | AC-03、AC-05 |

**完成标志与回传**　附首发草稿修订、权威小节、正反例及逐例预期。 所列断言全部取得证据后，在内嵌进度表回填 STEP-004、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-005"></a>

### [STEP-005] 在隔离环境试跑确切词库修订

**实施状态** `NOT_STARTED`　 **目标与输出** 使配置人员能够复现某一修订的实测结果，供发布者审核。

**输入**　保存后的词库修订、合成问题、可选合成上下文及预期结果。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 235–239、254–261、274、355 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L235>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-02 | 词库与匹配配置独立试跑、发布、回退，按实际版本检测 |
| 正文约束 | CSTR-06 | 用户提问、确认、重试和受理复核“知识问答”。管理网页、服务端操作及关联来源、原文和日志按各自权限读取 |
| 正文约束 | CSTR-08 | 开关、默认时长分别从草稿生效，匹配参数随词库，回答 Prompt 随问答配置 |
| 正文约束 | CSTR-12 | 试跑隔离并绑定确切修订，页面只读打开，真实问答另按既有链路验收 |
| 验收 | 后台-04 | 主动试跑权限和测试详情归属 |
| 验收 | 后台-05 | 同版匹配的正反例、实际依据、冲突和数据域隔离 |

**前置依赖与核验**

- [STEP-002](#step-002)　可读取确切的已保存草稿。
- [STEP-003](#step-003)　同一匹配器可读指定修订并返回原文坐标和原因。
- [STEP-004](#step-004)　取首发必须通过的正反例，核对每条预期。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-02` [site/docs/contracts/kb-auth/contract.md](<../../contracts/kb-auth/contract.md#L49>) L49、236
- `existing` · `REPO_BASELINE`　`SRC-26` [site/kb-api/app/test_runs.py](<../../../kb-api/app/test_runs.py#L141>) L141、277、289　/　`SRC-27` [site/kb-api/app/admin_test_runtime.py](<../../../kb-api/app/admin_test_runtime.py#L147>) L147　/　`SRC-08` [site/kb-api/app/config_store.py](<../../../kb-api/app/config_store.py#L353>) L353　/　`SRC-21` [site/kb-admin/admin.js](<../../../kb-admin/admin.js#L1913>) L1913
- `planned` · `PLANNED`　本步拟交付“在隔离环境试跑确切词库修订”。

**业务定义**　主动试跑需配置查看、Prompt 查看、Prompt 调试。测试详情受归属约束。发布者可读确切修订的验证摘要。

**开发任务**

1. 分别提供自由试一句和发布必测正反例。使用同版本匹配器，展示范围、候选顺序、保护/排除理由、建议动作、整句预览、实测是否符合或是否运行异常。
2. 合成上下文只取允许的最多三个完整有效回合。由服务端关联修订、试跑者、时间、样例及实测结果，区分测试域与生产。
3. 每次试跑读取被选修订的词条和匹配参数。分别提供该修订的验证摘要及受归属约束的试跑详情。

**范围边界**　本地词库试跑不创建生产输入、卡片、消息或执行，不调用纠错模型。真实问答另行验收。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 以确切修订运行近音、字面义、逐字保护、精确自动四组用例 | 逐例显示实际原因与预期对照，可由修订找到结果。生产对象计数没有增加。 | 后台-05 |
| 异常 | 只具编辑权直接请求试跑，或客户端上报通过而服务端用例失败 | 按权限拒绝未授权试跑。自报结果或失败用例不能取得发布资格。 | 后台-04、后台-05 |
| 边界 | 先自由试一句，再改动草稿。旧修订测试与新修订并列检查 | 自由试用、旧修订和未保存内容均不能替代新修订的必测结果。 | 后台-05 |
| 补充 | 用 STEP-002 的修订 A、B 和同一合成金额问句试跑。仅一版允许 z/zh，排除条件及词条均相同。 | 允许近音的版本给出“充值”及实际条件，另一版不因此给出候选。旧试跑结果不可为新修订放行。 | 后台-05、CSTR-08 |
| 补充 | 两个均有试跑三项权限的普通账号分别运行已保存修订。另以仅配置查看者和有发布组合者打开结果。 | 两人分别可读自己 run 的详情，互读对方详情受拒。配置查看者可见确切修订的验证摘要。有权发布者能据获准摘要审阅，原文、Prompt 及他人试跑详情仍按各自权限与归属裁剪。 | 后台-04 |

**完成标志与回传**　附同一修订的实测清单、测试归属与生产计数对照。 附两版同句试跑和按账号、修订、run ID 的读回结果。所列断言全部取得证据后，在内嵌进度表回填 STEP-005、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-006"></a>

### [STEP-006] 审阅并独立发布已测试的词库

**实施状态** `NOT_STARTED`　 **目标与输出** 让发布者只将通过审阅的词库修订切换为生效版本。

**输入**　当前生效版本、确切草稿修订、服务端验证摘要、操作号及发布说明。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 117–123、237–241、258–262、274–275 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L117>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-02 | 词库与匹配配置独立试跑、发布、回退，按实际版本检测 |
| 正文约束 | CSTR-06 | 用户提问、确认、重试和受理复核“知识问答”。管理网页、服务端操作及关联来源、原文和日志按各自权限读取 |
| 正文约束 | CSTR-08 | 开关、默认时长分别从草稿生效，匹配参数随词库，回答 Prompt 随问答配置 |
| 正文约束 | CSTR-12 | 试跑隔离并绑定确切修订，页面只读打开，真实问答另按既有链路验收 |
| 正文约束 | CSTR-13 | 词库与运行设置的操作记录可核对身份、实际前后值、时间、结果和说明 |
| 验收 | AC-13 | 词库发布只切换获审阅的词库与匹配配置 |
| 验收 | 后台-04 | 实际生效操作的授权 |
| 验收 | 后台-05 | 旧修订结果不能发布新修订 |
| 验收 | 后台-06 | 精确修订及匹配参数实际生效，发布操作号去重 |

**前置依赖与核验**

- [STEP-005](#step-005)　按待发布修订查到服务端生成的有效必测记录和失败明细。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-02` [site/docs/contracts/kb-auth/contract.md](<../../contracts/kb-auth/contract.md#L236>) L236
- `existing` · `REPO_BASELINE`　`SRC-08` [site/kb-api/app/config_store.py](<../../../kb-api/app/config_store.py#L482>) L482　/　`SRC-26` [site/kb-api/app/test_runs.py](<../../../kb-api/app/test_runs.py#L277>) L277、289　/　`SRC-03` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L372>) L372　/　`SRC-21` [site/kb-admin/admin.js](<../../../kb-admin/admin.js#L1913>) L1913
- `planned` · `PLANNED`　本步拟交付“审阅并独立发布已测试的词库”。

**业务定义**　审阅、生效需配置发布＋配置查看＋Prompt 查看。测试结果绑定修订。问答整包仍由原流程发布。

**开发任务**

1. 在页面呈现当前与待发布差异、影响条目及逐例结果。提交时服务端再验权限、预期生效版本、审阅修订与必测结果。
2. 去重并保存操作关系和发布快照，关联上个生效版本。明确成功才显示新版本，写入失败保留上版，未知凭原操作号查询。
3. 审阅差异须包含匹配参数的前后值。发布对象使用通过必测的同一修订，实际生效快照包含这组参数。

**范围边界**　本步只发布获审阅的词库及匹配参数，不发布等候时长、检测开关或其他问答草稿。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 审阅合格修订，在还存在问答草稿时重复点击发布 | 同一操作号只有一次成功切换。版本、人员、说明可查，问答草稿未随之生效。 | AC-13、后台-06 |
| 异常 | 分别用缺发布权账号、缺必测项、运行异常、用例失败、提交前被他人修改的修订发布 | 服务端拒绝，明确缺项或失败条目，原生效版本仍可用。修正后验新修订。 | 后台-04、后台-05 |
| 边界 | 注入明确写入失败和回执丢失，随后查询同一操作号 | 分别显示失败或待核对，查实成功才改变页面所报生效版本。 | 后台-06 |
| 补充 | 使用两份均能通过首发必测场景的隔离修订，只改变另一组合成词的近音适用条件，送一条能区分两套参数的合成问句。分别在发布前、后通过生效快照入口运行匹配。 | 发布前后实取 release_id 与已审阅参数分别一致，同一问句的匹配随生效版改变。旧试跑不能放行更新后的草稿。 | 后台-05、后台-06、CSTR-08 |

**完成标志与回传**　附修订、用例、操作号和发布前后词库与问答版本的对账。 所列断言全部取得证据后，在内嵌进度表回填 STEP-006、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-007"></a>

### [STEP-007] 只回退词库并保留历史检测版本

**实施状态** `NOT_STARTED`　 **目标与输出** 让获授权人员可比对并恢复历史词库，之后能还原每条旧输入检测时使用的版本。

**输入**　当前生效词库、历史目标版本、已有草稿和相互独立的问答配置、合成运行设置与旧卡夹具。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 119–121、237–241、247–252、338、356–357 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L119>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-02 | 词库与匹配配置独立试跑、发布、回退，按实际版本检测 |
| 正文约束 | CSTR-08 | 开关、默认时长分别从草稿生效，匹配参数随词库，回答 Prompt 随问答配置 |
| 正文约束 | CSTR-13 | 词库与运行设置的操作记录可核对身份、实际前后值、时间、结果和说明 |
| 验收 | AC-13 | 新检测切到回退版本，旧输入按各自快照 |
| 验收 | 后台-06 | 近音参数独立回退，新检测实用回退版本、旧卡照原快照 |
| 验收 | 后台-07 | 回退匹配规则不回退运行设置 |

**前置依赖与核验**

- [STEP-001](#step-001)　用持久化输入夹具保存历史检测版本、候选快照及已有执行关联，按 ID 读回。
- [STEP-006](#step-006)　已有可读的生效版本、历史快照和精确修订发布门禁。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-02` [site/docs/contracts/kb-auth/contract.md](<../../contracts/kb-auth/contract.md#L236>) L236
- `existing` · `REPO_BASELINE`　`SRC-08` [site/kb-api/app/config_store.py](<../../../kb-api/app/config_store.py#L417>) L417、541　/　`SRC-21` [site/kb-admin/admin.js](<../../../kb-admin/admin.js#L1913>) L1913
- `planned` · `PLANNED`　本步拟交付“只回退词库并保留历史检测版本”。

**业务定义**　回退以词库自身的授权及检查生效，留存回退人、原因、来源与新生效身份。已有词库草稿若会被替换，须确认影响。

**开发任务**

1. 从历史版本对比当前生效内容，按词库检查与审阅流程提交。改变新检测读取的版本，历史快照保持可按版本读取。
2. 用前后存储快照核对其他版本域与未发布草稿。本步在隔离存储核对版本。STEP-033 再从真实页面核对后台-06 的新输入、旧卡和实际设置。
3. 在隔离存储使用按既有结构保存的旧等待卡夹具。分别用独立回退前、后的实际词库快照匹配同一合成问句，并回读旧卡。

**范围边界**　回退不调用问答整包回退，不把旧输入的候选、顺序、依据按当前词库重算。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 先发布词库，再独立调整问答检索参数，随后只回退词库 | 新检测读取回退后的生效词库。原问答参数、Prompt、话术和其他草稿保持各自身份。 | AC-13、后台-06 |
| 异常 | 回退会替换已有词库草稿，分别取消确认及模拟写入失败 | 先显示受影响草稿。取消或明确失败均能核对上一生效版本，失败不显示成功。 | 后台-06 |
| 边界 | 跨回退时点读取已按契约保存的等待、已定稿、已受理样本及独立设置夹具 | 旧输入仍指向各自词库版本和候选快照，已受理样本另有问答版本。运行设置维持其实际生效值。 | AC-13、后台-07 |
| 补充 | 回退一项能改变合成问句匹配结果的近音参数。对照新检测及同一旧卡的 input_id、候选顺序、所用版本和截止。 | 新检测使用回退后实际生效的参数，实测结果恢复对应行为。旧卡的四项冻结事实一致，开关、时长和问答包仍取各自生效值。 | 后台-06、后台-07、CSTR-08 |

**完成标志与回传**　附跨版本读回、回退操作号和四类配置/草稿的前后对照。 所列断言全部取得证据后，在内嵌进度表回填 STEP-007、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-008"></a>

### [STEP-008] 独立保存并使纠错运行设置生效

**实施状态** `NOT_STARTED`　 **目标与输出** 使运营能分别管理新检测开关和新等待卡时长，核对每项生效时间和结果。

**输入**　实际生效值、拟变更值、设置项、预期修订、发布者的操作号。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 99、243–262、276、335、357 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L99>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-02 | 词库与匹配配置独立试跑、发布、回退，按实际版本检测 |
| 需求 | RQ-05 | 等待卡默认 8 小时，首次成功保存时冻结到期，支持本人跨设备恢复 |
| 正文约束 | CSTR-06 | 用户提问、确认、重试和受理复核“知识问答”。管理网页、服务端操作及关联来源、原文和日志按各自权限读取 |
| 正文约束 | CSTR-08 | 开关、默认时长分别从草稿生效，匹配参数随词库，回答 Prompt 随问答配置 |
| 正文约束 | CSTR-13 | 词库与运行设置的操作记录可核对身份、实际前后值、时间、结果和说明 |
| 验收 | AC-10 | 等待卡默认值及适用时点 |
| 验收 | 后台-04 | 设置编辑与生效分别验权 |
| 验收 | 后台-07 | 开关和时长分项生效及操作反馈 |

**前置依赖与核验**

- [STEP-002](#step-002)　确认配置台能区分查看、编辑与只读状态。核对既有配置权限契约。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-02` [site/docs/contracts/kb-auth/contract.md](<../../contracts/kb-auth/contract.md#L49>) L49、236
- `existing` · `REPO_BASELINE`　`SRC-08` [site/kb-api/app/config_store.py](<../../../kb-api/app/config_store.py#L353>) L353、482　/　`SRC-21` [site/kb-admin/admin.js](<../../../kb-admin/admin.js#L1913>) L1913　/　`SRC-03` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L372>) L372
- `planned` · `PLANNED`　本步拟交付“独立保存并使纠错运行设置生效”。

**业务定义**　时长默认 8 小时，必须为正数并有明确单位。运行设置不随匹配规则回退。编辑需配置查看＋配置编辑，生效需配置发布＋配置查看＋Prompt 查看。

**开发任务**

1. 页上显示生效值、拟变更值、最近变更人和时间。逐项保存草稿，审阅影响后用确切修订和操作号使该项生效。
2. 保存失败保留编辑输入。生效失败沿用原值，结果未知查询原操作。输出设置值及适用时点供检测或首次保存等待卡读取。

**范围边界**　匹配规则的近音映射、阈值随词库，回答 Prompt 修改走原有权限和问答包发布流程。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 读取默认 8 小时并仅更改时长，随后单独关闭/恢复检测 | 每项独立显示草稿、生效前后值和记录，新时长只供之后首次保存的等待卡使用。 | AC-10、后台-07 |
| 异常 | 使用只读账号写、编辑员尝试生效，提交空值、非数值或非正值 | 服务端拒绝相应操作。告知具体错误，保留原生效值和可重试的编辑内容。 | 后台-04、后台-07 |
| 边界 | 同时存在词库草稿和设置草稿。重复提交或丢失一次生效回执 | 只处理目标项，重复按同一操作号核对。未确定结果不能被显示为已生效。 | 后台-07 |

**完成标志与回传**　附两种权限、无效时长以及独立生效前后的记录。 所列断言全部取得证据后，在内嵌进度表回填 STEP-008、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-009"></a>

### [STEP-009] 为新检测选择实际可用的词库快照

**实施状态** `NOT_STARTED`　 **目标与输出** 每次新检测都如实返回所用版本、匹配结果或放行原因。

**输入**　新输入、检测开关、生效快照及最近验证成功的可用快照。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 121、137–142、247–249、338、357 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L121>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-02 | 词库与匹配配置独立试跑、发布、回退，按实际版本检测 |
| 正文约束 | CSTR-08 | 开关、默认时长分别从草稿生效，匹配参数随词库，回答 Prompt 随问答配置 |
| 验收 | AC-13 | 已验证备用、完全不可用、主动停用及健康无建议分别留痕 |
| 验收 | 后台-07 | 降级原因与实际词库版本可区分 |

**前置依赖与核验**

- [STEP-001](#step-001)　用已落存储的等待、定稿夹具，按 input_id 读出同一份候选顺序、词库版本或已冻结修订。
- [STEP-003](#step-003)　同一原句可用指定快照得到可复核的候选。
- [STEP-006](#step-006)　按版本能读取新生效的词库及已验证历史快照。
- [STEP-008](#step-008)　读取已生效的检测开关，区分待保存和已生效值。

**参考路径与符号**

- `existing` · `REPO_BASELINE`　`SRC-08` [site/kb-api/app/config_store.py](<../../../kb-api/app/config_store.py#L417>) L417　/　`SRC-09` [site/kb-api/app/aliases.py](<../../../kb-api/app/aliases.py#L44>) L44　/　`SRC-27` [site/kb-api/app/admin_test_runtime.py](<../../../kb-api/app/admin_test_runtime.py#L147>) L147
- `planned` · `PLANNED`　本步拟交付“为新检测选择实际可用的词库快照”。

**业务定义**　加载新快照失败时优先用最近验证成功的快照。没有可用快照时原句继续并记检测不可用。主动停用、健康无建议分别记录。

**开发任务**

1. 把开关及快照选择置于新检测入口。备用版本与其实际匹配结果分别记录，一条输入可以同时具有这两项事实。
2. 已保存候选或已绑定定稿从该输入读回，恢复动作不依赖当前快照可加载。

**范围边界**　此处不延长旧卡期限，也不以降级掩盖健康配置漏掉核心候选。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 启用健康词库，分别运行普通问法和核心近音案例 | 普通问法记录健康无建议，核心案例有候选。若未召回应判匹配失败。 | AC-13、后台-07 |
| 异常 | 模拟新快照加载失败，分别提供和移去已验证备用快照 | 有备用就记录其身份及实际匹配。全不可用按原句并记录检测不可用。 | AC-13、后台-07 |
| 边界 | 停用后提交新输入，恢复开关后再测，同时读此前冻结的候选 | 停用标明主动原因。恢复后新输入用已验证生效版本。在停用、完全不可用及恢复后分别按相同 input_id 读回，旧候选顺序、词库版本、已有 input_revision_id 与全文逐项一致。此处使用输入存储夹具，正式发问入口由 STEP-010 接入。 | AC-13、后台-07 |

**完成标志与回传**　附四种检测结果及旧输入读回的对照。 所列断言全部取得证据后，在内嵌进度表回填 STEP-009、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-010"></a>

### [STEP-010] 把输入登记和纠错判断接到正式问答之前

**实施状态** `NOT_STARTED`　 **目标与输出** 同一服务端编排器先登记并匹配，再按结果保存原句定稿、自动定稿或一张等待卡。

**输入**　所有新问答请求的账号、会话、请求标识和原句，以及服务端可读取的已完成有效历史。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 22–34、84–95、107、136–142、319–320 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L22>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-07 | 核心纠错案例从首次提问、决定、异常恢复接到普通追问及事后更正 |
| 需求 | RQ-10 | 可提交的整条长句逐分句召回未登记词，逐位置判断，有限最近回合可作线索 |
| 需求 | RQ-12 | 一张多处进度卡、每处最多三个可信候选、预览后一次提交完整问句 |
| 正文约束 | CSTR-01 | 各入口共用服务端编排，正式受理后才运行现有六类意图路由 |
| 正文约束 | CSTR-02 | 接收、片段、修订、正式消息与执行、事件五类逻辑事实及旧消息读法 |
| 正文约束 | CSTR-06 | 用户提问、确认、重试和受理复核“知识问答”。管理网页、服务端操作及关联来源、原文和日志按各自权限读取 |
| 正文约束 | CSTR-10 | 输入请求、卡片动作、首次受理、派发各自去重，外部调用结果未知记中断 |
| 验收 | AC-03 | 正常或纯自动输入直达定稿 |
| 验收 | AC-04 | 等待中的输入与正式链路完全分离 |
| 验收 | AC-05 | 长句混合命中只产生同一输入 |
| 验收 | AC-11 | 登记失败阻断后续 |

**前置依赖与核验**

- [STEP-001](#step-001)　重传可找回原输入，原句可读且未写正式消息。
- [STEP-009](#step-009)　可返回实际版本、逐位置候选、保护与放行原因。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-01` [site/docs/contracts/kb-qa/contract.md](<../../contracts/kb-qa/contract.md#L87>) L87
- `existing` · `REPO_BASELINE`　`SRC-02` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L3425>) L3425、3525、4825　/　`SRC-05` [site/kb-api/app/msg_store.py](<../../../kb-api/app/msg_store.py#L454>) L454、528　/　`SRC-06` [site/kb-api/app/conv_store.py](<../../../kb-api/app/conv_store.py#L429>) L429　/　`SRC-11` [site/kb-api/app/router.py](<../../../kb-api/app/router.py#L149>) L149　/　`SRC-01` [site/feature-interaction/qa.js](<../../../feature-interaction/qa.js#L1500>) L1500、2219　/　`SRC-12` [site/kb-api/app/l1.py](<../../../kb-api/app/l1.py#L53>) L53
- `existing` · `CONTRACT`　`CON-02` [site/docs/contracts/kb-auth/contract.md](<../../contracts/kb-auth/contract.md#L58>)，§3“知识问答”页级权限。
- `planned` · `PLANNED`　本步拟交付“把输入登记和纠错判断接到正式问答之前”。

**业务定义**　混合命中只要有待判断片段就进入等待。纯自动和无建议可直接定稿。检测只在需要承接时读取最近至多三个完整有效回合及其消息/修订标识。

**开发任务**

1. 登记任何新输入前，服务端先核对“知识问答”权限、本人归属及可见会话。在现有正式执行登记、查重抢锁、正式用户消息和 SSE 开始之前设置共同入口。直接问答调用与新版客户端使用相同判定。按发送请求找回原输入。
2. 保存所用版本或原因、片段与候选快照。直通分支输出一份完整修订，等待分支保存原句和所有待选择位置，按既有完整回合和实际采用回答读历史，以本题可见范围排除等待/取消/过期/放弃的输入，留存实际引用的消息及修订标识。

**范围边界**　正式受理、派发与模型分支由 STEP-014 负责。后台配置试跑保持隔离。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 分别提交正常句、仅含已审核自动命中的问句及三分句长问 | 前两者得到原句或正确修订。混合命中只保存同一条待确认输入，原句保留三个分句。 | AC-03、AC-05 |
| 异常 | 让原句或检测结果所需写入失败，再重传同一请求 | 未保存原句不进入匹配，未成功保存决定不申请问答。重试回到同一条已存事实。 | AC-11 |
| 边界 | 绕过 H5 直接提交核心歧义句，在预览前统计存储和调用 | 有一条输入，正式消息、逻辑回合、执行、路由、业务检索、生成全为零。无正式流、会话执行锁及回答时限。 | AC-04 |
| 补充 | 同一账号保有会话可见性，先撤去“知识问答”后从网页和直接发送入口提交，再恢复授权发送。 | 失权两次请求均被拒，新输入、正式受理、路由及模型调用增量均为零。恢复授权后同一会话按输入内容正常登记。 | CSTR-06 |

**完成标志与回传**　附服务端入口的输入标识及等待时的调用和存储计数。各 H5 发送方式另由 STEP-017 联验。 所列断言全部取得证据后，在内嵌进度表回填 STEP-010、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-011"></a>

### [STEP-011] 恢复本人等待卡并在截止时终止操作

**实施状态** `NOT_STARTED`　 **目标与输出** 跨设备恢复同一张卡，按首次保存的期限决定其是否还可操作。

**输入**　本人账号、会话、输入标识、冻结快照、服务端时钟、动作或实际展示回执。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 80、90–99、107、152–156、214、327、335 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L80>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-05 | 等待卡默认 8 小时，首次成功保存时冻结到期，支持本人跨设备恢复 |
| 正文约束 | CSTR-02 | 接收、片段、修订、正式消息与执行、事件五类逻辑事实及旧消息读法 |
| 正文约束 | CSTR-10 | 输入请求、卡片动作、首次受理、派发各自去重，外部调用结果未知记中断 |
| 验收 | AC-02 | 恢复原卡时沿用冻结的候选与截止 |
| 验收 | AC-10 | 默认八小时、截止与迟到操作 |
| 验收 | 后台-03 | 区分候选已生成和已收到展示回执，缺回执标为展示未确认 |

**前置依赖与核验**

- [STEP-008](#step-008)　读出当时生效的等待时长和单位。
- [STEP-010](#step-010)　能按本人会话与输入标识恢复首次保存的等待输入。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-01` [site/docs/contracts/kb-qa/contract.md](<../../contracts/kb-qa/contract.md#L240>) L240
- `existing` · `REPO_BASELINE`　`SRC-03` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L913>) L913、1002　/　`SRC-05` [site/kb-api/app/msg_store.py](<../../../kb-api/app/msg_store.py#L351>) L351　/　`SRC-06` [site/kb-api/app/conv_store.py](<../../../kb-api/app/conv_store.py#L562>) L562　/　`SRC-01` [site/feature-interaction/qa.js](<../../../feature-interaction/qa.js#L385>) L385
- `planned` · `PLANNED`　本步拟交付“恢复本人等待卡并在截止时终止操作”。

**业务定义**　首个成功的等待状态写入和到期时间一起保存。默认 8 小时。服务端在每次动作前核验期限、归属、可见性和状态。

**开发任务**

1. 按原输入读回同一候选顺序和截止时间。生成与真实展示回执分别记事件，回执按动作身份去重，缺失写“展示未确认”。
2. 截止时即使后台清理尚未运行也执行过期判定。取消、已过期、已定稿或已处理的卡返回实际状态。

**范围边界**　不从首次展示起计时，不靠浏览器倒计时决定可用性，不把未收到展示回执当作未展示。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 10:00 首次成功保存默认卡，16:00 在本人另一设备首次打开 | 仍是原会话、原输入、原候选，当日 18:00 截止，展示回执另记。 | AC-02、AC-10 |
| 异常 | 截止时未运行清理，送达旧决定及迟到或重复回执 | 18:00 起不可操作，无正式执行且不能复活。没收到展示回执的记录显示展示未确认。 | AC-10、后台-03 |
| 边界 | 分别在截止前完成定稿、在截止时仍等待以及用其他账号请求恢复 | 已定稿者保持既有修订。仍等待者过期。他人读不到卡片，也不能提交动作。 | AC-02、AC-10 |
| 补充 | 对同一卡先读生成事件，客户端实际显示但暂不送达回执，再送达该回执并重传一次。 | 到达前展示未确认，到达后保留一次真实展示回执和各自事件时间，冻结截止相同。 | 后台-03 |

**完成标志与回传**　附两个已登录客户端对同一输入的服务端时间、候选和到期前后状态，返回工作台的页面联动在 STEP-018 核对。 所列断言全部取得证据后，在内嵌进度表回填 STEP-011、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-012"></a>

### [STEP-012] 用一张进度卡选择、预览并提交完整问句

**实施状态** `NOT_STARTED`　 **目标与输出** 让用户对每处做出选择，预览后一次确认，或取消本题。

**输入**　同一输入的冻结候选和拟自动修改、卡片版本、动作标识及服务端当前状态。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 82–97、101、107、138、152–156、289–294、330–332 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L82>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-07 | 核心纠错案例从首次提问、决定、异常恢复接到普通追问及事后更正 |
| 需求 | RQ-08 | 保留可核对的决定、结构化读取和权限边界，落实会话数据生命周期 |
| 需求 | RQ-12 | 一张多处进度卡、每处最多三个可信候选、预览后一次提交完整问句 |
| 正文约束 | CSTR-02 | 接收、片段、修订、正式消息与执行、事件五类逻辑事实及旧消息读法 |
| 正文约束 | CSTR-03 | 原文坐标、保护优先、同位冲突撤销自动、非重叠替换不递归 |
| 正文约束 | CSTR-06 | 用户提问、确认、重试和受理复核“知识问答”。管理网页、服务端操作及关联来源、原文和日志按各自权限读取 |
| 正文约束 | CSTR-10 | 输入请求、卡片动作、首次受理、派发各自去重，外部调用结果未知记中断 |
| 验收 | AC-05 | 三处分句按逐处决定形成一份定稿 |
| 验收 | AC-06 | 采用、保留、原句继续、手改及取消 |
| 验收 | AC-07 | 多处进度与整句提交屏障 |
| 验收 | AC-08 | 预览标出双位置原文中实际跳过的一处 |
| 验收 | AC-11 | 两个有效并发决定恰好一份生效，写入失败另验 |

**前置依赖与核验**

- [STEP-003](#step-003)　按原文范围读回冻结顺序与可展示的候选。
- [STEP-011](#step-011)　同一卡的归属、状态、截止时间与回执可以在服务端复核。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-01` [site/docs/contracts/kb-qa/contract.md](<../../contracts/kb-qa/contract.md#L87>) L87
- `existing` · `REPO_BASELINE`　`SRC-01` [site/feature-interaction/qa.js](<../../../feature-interaction/qa.js#L1500>) L1500、2194　/　`SRC-02` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L3486>) L3486、3804　/　`SRC-05` [site/kb-api/app/msg_store.py](<../../../kb-api/app/msg_store.py#L454>) L454
- `existing` · `CONTRACT`　`CON-02` [site/docs/contracts/kb-auth/contract.md](<../../contracts/kb-auth/contract.md#L58>)，§3“知识问答”页级权限。
- `planned` · `PLANNED`　本步拟交付“用一张进度卡选择、预览并提交完整问句”。

**业务定义**　保留实际发送的原句气泡。分母仅计须用户判断的位置，每处最多三个可信候选。跳过／未选提交与明确保留是两种决定。

**开发任务**

1. 实现逐处选择、保留、跳过、上一步重选、直接预览与卡内预填全文编辑。预览标出未选位置和“还有 N 处将保留原词”。“按原句继续”还原全句所有拟改。
2. 只有确认整句才冻结一份定稿、逐项最终决定及操作者。手改保留前后全文。取消直接结束，预览、翻页和编辑仍在等待。不同设备以输入、版本、动作标识争取一次有效决定。
3. 提交整句时再次核验“知识问答”权限和卡片有效性。正常并发提交在同一输入上原子选定唯一生效修订，并按此修订向两端返回同一实际处置。预览标注使用该输入的原文码点。

**范围边界**　不从手改文字差异推断曾选择某个候选。选词、试改和翻页都不启动正式问答。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 在三分句长问选“充值”提交，再分别以整句手改、原句继续和取消走四条路径。另对一处明确保留、另一处采用的混合修订按原位置对账 | 正常稿只改两个应改位置并保留头像分句。手改用提交全文。按原句继续撤回包括自动项的一切拟改。取消无定稿且未启动。 | AC-05、AC-06 |
| 异常 | 双端在卡有效、双方有权、存储可写时并发提交不同的有效决定，再重传这两个动作 | 恰好一个决定生效。两端读回相同的 input_revision_id、胜出操作者、全文与逐项处置。按动作核对事件，重传不追加决定。 | AC-06、AC-11 |
| 边界 | 隔离构造两处歧义，一处有四候选另一处一个。选词、返回重选，分别明确保留和跳过 | 显示 1/2、2/2 及前三个/实际一个。预览反映最后选择，标出未选位置并提示‘还有 1 处将保留原词’。两种保留处置可区分，确认前正式执行、路由、检索均为零。 | AC-07 |
| 补充 | 对全新有效卡单独注入决定写入失败。另在有权生成卡后撤去该账号的“知识问答”权限，同一可见会话再提交。 | 保存失败者没有生效修订或正式执行。失权提交被拒，既有事实可对账，新增修订、受理、路由和模型调用均为零。 | AC-11、CSTR-06 |
| 补充 | 用隔离词库使“😀ＡVIP8需要虫子多少美金，VIP9需要虫子多少美金”的两处“虫子”都需确认。第一处选充值，第二处跳过后打开预览。 | 核对服务端原文码点 [8,10)、[21,23)，预览实际标注落在第二处待保留的“虫子”，第一处预览为“充值”。逐字核对表情、全角字符和中间文字。提交后向 STEP-027 提供同一 input_id 的原文、修订和位置。 | AC-07、AC-08 |

**完成标志与回传**　附原句、预览和已提交定稿的页面对照、逐项决定以及并发结果。 附并发两端最终修订及预览实际标注。所列断言全部取得证据后，在内嵌进度表回填 STEP-012、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-013"></a>

### [STEP-013] 会话清空或隐藏后使旧输入失效并保留审计事实

**实施状态** `NOT_STARTED`　 **目标与输出** 使清空或隐藏对用户操作立即生效，同时保留该会话有权审计的历史输入。

**输入**　会话归属、清空事件或等效有效性标记、隐藏状态、保存中的卡片及审计事实。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 95–107、158–162、231、264、342–343 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L95>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-08 | 保留可核对的决定、结构化读取和权限边界，落实会话数据生命周期 |
| 需求 | RQ-15 | 取消、过期和定稿后放弃的输入随会话审计保留，直到彻底删除 |
| 正文约束 | CSTR-11 | 清空或隐藏使该范围内旧卡与未受理恢复失效，授权审计保留事实。彻底删除先阻断读取、派发、回执和迟到写回，再清理可还原副本 |
| 验收 | AC-17 | 清空或隐藏后旧卡不能读、操作或恢复受理 |
| 验收 | AC-18 | 三类未启动输入跟随会话保留 |
| 验收 | 后台-08 | 清空后授权审计仍保留来源 |

**前置依赖与核验**

- [STEP-001](#step-001)　已有输入、修订、候选及事件可按会话分别读回。
- [STEP-011](#step-011)　能够在本人恢复或动作前调用统一的会话有效性检查。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-02` [site/docs/contracts/kb-auth/contract.md](<../../contracts/kb-auth/contract.md#L219>) L219、230
- `existing` · `REPO_BASELINE`　`SRC-03` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L1002>) L1002、1393　/　`SRC-06` [site/kb-api/app/conv_store.py](<../../../kb-api/app/conv_store.py#L513>) L513、525　/　`SRC-05` [site/kb-api/app/msg_store.py](<../../../kb-api/app/msg_store.py#L351>) L351　/　`SRC-04` [site/kb-api/sql/init.sql](<../../../kb-api/sql/init.sql#L127>) L127、167
- `planned` · `PLANNED`　本步拟交付“会话清空或隐藏后使旧输入失效并保留审计事实”。

**业务定义**　取消、过期、定稿后放弃随会话审计保留，没有额外清理期。8 小时是等待时长。正式消息序号相同不能证明期间未发生清空。

**开发任务**

1. 让读卡、动作和未受理输入的重新启动共用会话有效性核验，向后续受理与后台审计提供不同读取范围。
2. 用持久化夹具分别保留无定稿的取消、过期和有定稿的放弃。超期、清空或隐藏均不得误清除其审计记录。
3. 为 STEP-030 留存同一批隔离身份。对取消、过期和定稿后放弃的三条 input_id 登记处置、修订 ID 或空、定稿或空、关联执行 ID 集合，并记录实际存在的来源副本 ID。

**范围边界**　本步处理清空、隐藏和既有保留事实。彻底删除与关联副本在 STEP-030 验收。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 构造三种未启动输入，过等待期限后分别清空或隐藏会话 | 有权审计仍能读三条处置，前两条尚未定稿，第三条保有冻结全文。三条均问答未启动。 | AC-18、后台-08 |
| 异常 | 第一条输入就在等待，另一端清空，原端再点采用，正式消息序号始终为零 | 服务端按清空事件或等效标记判旧卡失效，无法产生正式执行。 | AC-17 |
| 边界 | 让会话隐藏、撤销所有者访问后重进，或让清空前的未受理恢复任务迟到 | 用户不能读或操作，迟到任务不能受理。有权审计可按保留的范围核对事实。 | AC-17、AC-18 |
| 补充 | 在相同初始数据的隔离副本分别清空或隐藏，按同一批三个 input_id 对照操作前和操作后。 | 原卡用户侧不可操作，清空前和隐藏会话内的未受理题不可恢复。有权审计读回的三组 ID、原句、处置、定稿及执行集合与操作前逐项一致。将身份清单交给 STEP-030。 | AC-17、AC-18、后台-08 |

**完成标志与回传**　附清空事件身份、前后序号为零的反例，以及三种未启动输入的查询结果。 所列断言全部取得证据后，在内嵌进度表回填 STEP-013、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-014"></a>

### [STEP-014] 原子受理定稿并恢复同一执行的派发

**实施状态** `NOT_STARTED`　 **目标与输出** 一次原子受理关联正式用户消息、逻辑回合、首次执行及持久派发待办，断线重启可复核结果。

**输入**　已冻结输入修订、所用词库版本、有效会话、忙碌或待补存状态，以及受理时生效的问答包。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 50–62、92–97、103–107、121、154–155、168、336 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L50>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-07 | 核心纠错案例从首次提问、决定、异常恢复接到普通追问及事后更正 |
| 正文约束 | CSTR-01 | 各入口共用服务端编排，正式受理后才运行现有六类意图路由 |
| 正文约束 | CSTR-02 | 接收、片段、修订、正式消息与执行、事件五类逻辑事实及旧消息读法 |
| 正文约束 | CSTR-06 | 用户提问、确认、重试和受理复核“知识问答”。管理网页、服务端操作及关联来源、原文和日志按各自权限读取 |
| 正文约束 | CSTR-10 | 输入请求、卡片动作、首次受理、派发各自去重，外部调用结果未知记中断 |
| 正文约束 | CSTR-11 | 清空或隐藏使该范围内旧卡与未受理恢复失效，授权审计保留事实。彻底删除先阻断读取、派发、回执和迟到写回，再清理可还原副本 |
| 验收 | AC-04 | 只有正式受理后启动业务工作流 |
| 验收 | AC-11 | 首次受理唯一，恢复沿用原执行、原截止及实际问答包 |
| 验收 | AC-13 | 问答配置在正式受理时另行绑定 |

**前置依赖与核验**

- [STEP-010](#step-010)　无歧义路径已输出保存成功的定稿。
- [STEP-012](#step-012)　确认路径已输出唯一修订，取消和未定稿可识别。
- [STEP-013](#step-013)　核对清空或隐藏后的未受理输入无法通过有效性检查。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-01` [site/docs/contracts/kb-qa/contract.md](<../../contracts/kb-qa/contract.md#L87>) L87、240
- `existing` · `REPO_BASELINE`　`SRC-02` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L3425>) L3425、3525、3804、3907　/　`SRC-04` [site/kb-api/sql/init.sql](<../../../kb-api/sql/init.sql#L7>) L7、145　/　`SRC-05` [site/kb-api/app/msg_store.py](<../../../kb-api/app/msg_store.py#L454>) L454　/　`SRC-06` [site/kb-api/app/conv_store.py](<../../../kb-api/app/conv_store.py#L429>) L429　/　`SRC-07` [site/kb-api/app/logs.py](<../../../kb-api/app/logs.py#L148>) L148　/　`SRC-08` [site/kb-api/app/config_store.py](<../../../kb-api/app/config_store.py#L417>) L417　/　`SRC-11` [site/kb-api/app/router.py](<../../../kb-api/app/router.py#L149>) L149
- `existing` · `CONTRACT`　`CON-02` [site/docs/contracts/kb-auth/contract.md](<../../contracts/kb-auth/contract.md#L58>)，§3“知识问答”页级权限。
- `existing` · `REPO_BASELINE`　`SRC-02`、`SRC-03` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L3425>)，_ask_events、_ask_flow_impl 现有计时和配置读取，以及 exec_status 的进程与租约判断（L4733–4755）。
- `planned` · `PLANNED`　本步拟交付“原子受理定稿并恢复同一执行的派发”。

**业务定义**　每个输入最多一次首次受理。正式执行时限始于受理。问答配置和检测词库分别绑定。等待和定稿待受理期间不自动排队。

**开发任务**

1. 改造当前先写执行日志的顺序。在受理提交边界重新核验当前“知识问答”权限、归属、修订、会话有效性与执行权，让正式消息、回合、执行与待办一起成功或一起回滚。
2. 按既有执行标识消费持久待办。未成功派发可恢复，重复投递去重。断线可按原执行查询。外部模型调用结果未知时记录原执行中断，避免无依据重调。按该次已受理的完整定稿进入原六类 Router，输出沿用 route / requires_history / confidence / reason。
3. 从受理提交起持久关联 exec_id、原总截止和当时问答包的可复现快照。消费者恢复时使用原截止的剩余时间及原包实际运行。本人状态查询须识别已提交的持久待办，避免只凭进程内任务或租约把待恢复执行报作终止。

**范围边界**　不把数据库逐次写入或进程内任务的创建当作持久派发。主动重新生成有独立执行关系。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 先保存定稿，再改变问答配置，随后受理并执行 | 一条正式用户消息、一个逻辑回合、一次首次执行和一个可核对的派发关系。绑定检测时词库及受理时的问答包，Router 一次。 | AC-04、AC-13 |
| 异常 | 在受理事务中途、提交后尚未派发和外部调用结果未知三个位置分别中断 | 中途无半套正式对象。受理后恢复原执行。外部结果未知记录中断，不另起首次执行或暗中重调。 | AC-11 |
| 边界 | 对同修订双击、重复投递、断线重连，及遇会话忙／待补存 | 重复只返回原结果。忙或补存阻塞时保留待受理定稿，无自动排队、无第二条用户消息。 | AC-11 |
| 补充 | 定稿时有“知识问答”，提交受理前撤权并保留会话可见性。 | 受理被拒，原定稿未另写。该输入的正式消息、回合、执行、派发、路由及模型调用增量均为零。 | CSTR-06 |
| 补充 | 受理提交后、消费者派发前暂停，切换可观测的问答配置，推进受控时钟并重启。分别在原截止前恢复、原截止后恢复，以及在外部调用结果未知时重连。 | 截止前以同一 exec_id 按原包实际执行，消费者参数与原快照一致，排队时间计入原总时限。已过原截止按既有超时收尾，无新增派发。外部结果未知时原执行记中断，重连无重复外调。 | AC-11、AC-13 |

**完成标志与回传**　附持久存储事务边界、故障注入、重启后对象对账及调用次数。 附受理时点、原截止、恢复时点、消费者实参、同一执行的状态读数与调用次数。所列断言全部取得证据后，在内嵌进度表回填 STEP-014、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-015"></a>

### [STEP-015] 等待确认时约束同会话重新生成和另发新题

**实施状态** `NOT_STARTED`　 **目标与输出** 让待确认输入只限制本会话会冲突的操作。

**输入**　等待中的会话及卡片、旧回答、同账号的另一设备或另一会话。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 99–105、334 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L99>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-04 | 等待期间允许阅读和切会话，限制本会话重新生成，另发题须明确结束旧题 |
| 正文约束 | CSTR-01 | 各入口共用服务端编排，正式受理后才运行现有六类意图路由 |
| 验收 | AC-09 | 跨设备等待互斥、可继续阅读、替换须明确同意 |

**前置依赖与核验**

- [STEP-012](#step-012)　能定位卡片并区分卡内操作、取消及结束原因。
- [STEP-014](#step-014)　正式互斥和保存阻塞能按会话读到实际状态。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-01` [site/docs/contracts/kb-qa/contract.md](<../../contracts/kb-qa/contract.md#L240>) L240
- `existing` · `REPO_BASELINE`　`SRC-01` [site/feature-interaction/qa.js](<../../../feature-interaction/qa.js#L1500>) L1500、1572　/　`SRC-02` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L3486>) L3486、3804　/　`SRC-06` [site/kb-api/app/conv_store.py](<../../../kb-api/app/conv_store.py#L429>) L429、457　/　`SRC-03` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L1029>) L1029
- `planned` · `PLANNED`　本步拟交付“等待确认时约束同会话重新生成和另发新题”。

**业务定义**　读历史、刷新、切换其他会话仍可以。重新生成旧回答受同一服务端规则约束。主输入框另发新题须明确同意结束待确认题。

**开发任务**

1. 主输入框和卡内编辑分别处理，承接卡的操作带该卡身份。另发前展示“结束待确认问题并发送新问题”，同意后登记取消原因并单独登记新题。
2. 对前台、其他设备和直接请求统一核验。卡结束后重新按此时的会话忙碌和补存状态判定。

**范围边界**　本步只处理等待确认期间的冲突。已定稿后换题走 STEP-016。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 卡片等待时读历史、刷新、切到另一个会话发问，再返回 | 阅读与其他会话正常。返回的是原卡。 | AC-09 |
| 异常 | 在另一设备或直接对本会话旧回答请求重新生成，主输入框尝试另发但拒绝结束原题 | 重新生成不启动，没有新增题目或误取消原卡。 | AC-09 |
| 边界 | 同意结束旧题并另发。另测卡结束时会话恰有执行或待补存 | 原题按实际原因取消，新题有独立身份。重新生成继续遵守当前正式互斥和保存阻塞。 | AC-09 |

**完成标志与回传**　附跨会话明细、直接请求及新旧输入的身份和原因。 所列断言全部取得证据后，在内嵌进度表回填 STEP-015、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-016"></a>

### [STEP-016] 在同一会话重试定稿或放弃后改问

**实施状态** `NOT_STARTED`　 **目标与输出** 让用户在已定稿待受理时明确选择重试原题或放弃后另发。

**输入**　已定稿待受理的输入、冻结修订、当前会话及上一题的补存状态。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 94–103、107、176、336–337 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L94>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-07 | 核心纠错案例从首次提问、决定、异常恢复接到普通追问及事后更正 |
| 需求 | RQ-13 | 定稿待受理时可重试，或确认放弃后在同一会话另发新题 |
| 正文约束 | CSTR-06 | 用户提问、确认、重试和受理复核“知识问答”。管理网页、服务端操作及关联来源、原文和日志按各自权限读取 |
| 正文约束 | CSTR-10 | 输入请求、卡片动作、首次受理、派发各自去重，外部调用结果未知记中断 |
| 验收 | AC-11 | 上一题仍待补存时点击重试，先补原回答再受理原修订 |
| 验收 | AC-12 | 放弃与受理竞争，新题重新检测 |

**前置依赖与核验**

- [STEP-012](#step-012)　能拿到完整冻结定稿与逐项决定。
- [STEP-014](#step-014)　受理事务可标识同一输入是否已受理，并按执行查询。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-01` [site/docs/contracts/kb-qa/contract.md](<../../contracts/kb-qa/contract.md#L240>) L240
- `existing` · `REPO_BASELINE`　`SRC-01` [site/feature-interaction/qa.js](<../../../feature-interaction/qa.js#L1500>) L1500　/　`SRC-02` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L3486>) L3486　/　`SRC-03` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L1029>) L1029　/　`SRC-06` [site/kb-api/app/conv_store.py](<../../../kb-api/app/conv_store.py#L429>) L429、457　/　`SRC-05` [site/kb-api/app/msg_store.py](<../../../kb-api/app/msg_store.py#L454>) L454
- `existing` · `CONTRACT`　`CON-02` [site/docs/contracts/kb-auth/contract.md](<../../contracts/kb-auth/contract.md#L58>)，§3“知识问答”页级权限。
- `planned` · `PLANNED`　本步拟交付“在同一会话重试定稿或放弃后改问”。

**业务定义**　卡片只提供“重试本题”和“放弃本题，改问新题”。放弃只在尚未受理时生效。新题独立登记，用当时词库检测。

**开发任务**

1. 重试入口先核验当前“知识问答”权限及会话归属。获准重试后先处理上一题待补存，只补原回答。继续用原修订申请受理，不重做检测。忙碌保持原状态。
2. 确认放弃时与首次受理做互斥状态更新。成功后保留原句、定稿和放弃事件，回到同会话主输入框另发新题。

**范围边界**　不把已定稿放弃显示成等待中取消。不能重试已放弃的定稿。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 本题已定稿且上一题仍待补存。记下上一题 exec_id、待补存回答全文和本题 input_revision_id，再点一次“重试本题” | 观察点击后先补存上一题的同一份回答，成功解除阻塞后才受理本题的原修订。上一题无重新生成，本题不重做检测。 | AC-11 |
| 异常 | 另一端抢先完成受理，本端同时确认放弃 | 显示原执行实际状态。不会将已受理标成放弃。 | AC-12 |
| 边界 | 确认放弃成功后，先尝试重试旧题，再在同一会话主输入框另发 | 原题有定稿、执行数零且不可再受理。新题标识不同，按当前词库、忙碌与待补存规则处理。 | AC-12 |
| 补充 | 保持上一题待补存，点击重试后使补存失败。另在可见会话撤去该账号的“知识问答”权限后点击重试。 | 补存失败有可见反馈，上一题仍待补存，本题仍是同一待受理修订。失权动作被拒。两例均无新受理、路由、模型调用或重新检测。 | AC-11、CSTR-06 |

**完成标志与回传**　附两种竞态顺序、新旧输入对账及补存/检测次数。 所列断言全部取得证据后，在内嵌进度表回填 STEP-016、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-017"></a>

### [STEP-017] 接通新版 H5 并给旧页可见的升级提示

**实施状态** `NOT_STARTED`　 **目标与输出** 所有新版发送方式走同一纠错入口，旧页仍能阅读并在首次写操作时得到可见升级反馈。

**输入**　发布前的旧页静态客户端、新 H5、真实服务端受理入口及发送请求标识。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 32–34、84–93、101–107、320、329、334 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L32>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-03 | 旧网页可阅读，首次发送或重新生成提示刷新并恢复原输入 |
| 需求 | RQ-07 | 核心纠错案例从首次提问、决定、异常恢复接到普通追问及事后更正 |
| 正文约束 | CSTR-01 | 各入口共用服务端编排，正式受理后才运行现有六类意图路由 |
| 正文约束 | CSTR-02 | 接收、片段、修订、正式消息与执行、事件五类逻辑事实及旧消息读法 |
| 正文约束 | CSTR-10 | 输入请求、卡片动作、首次受理、派发各自去重，外部调用结果未知记中断 |
| 验收 | AC-04 | 从真实发送、回车、推荐问法和直接接口进入相同屏障 |
| 验收 | AC-09 | 旧页发送或重新生成可见升级提示，新页恢复同题 |
| 验收 | AC-11 | 断线重启后本人页面按原执行恢复或显示真实终态 |

**前置依赖与核验**

- [STEP-010](#step-010)　服务端可登记新输入并返回待确认或定稿。
- [STEP-012](#step-012)　原句在消息区可回看并标出当前词，待确认操作位于底部输入区。
- [STEP-014](#step-014)　直通题定稿后接入真实问答流。
- [STEP-015](#step-015)　服务端对旧回答重新生成执行等待期限制。
- [STEP-016](#step-016)　新页能显示待受理与已放弃的真实状态。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-01` [site/docs/contracts/kb-qa/contract.md](<../../contracts/kb-qa/contract.md#L87>) L87
- `existing` · `REPO_BASELINE`　`SRC-01` [site/feature-interaction/qa.js](<../../../feature-interaction/qa.js#L336>) L336、444、1176、1335、1500、1572、2194、2219　/　`SRC-02` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L3425>) L3425、4825　/　`SRC-29` [site/feature-interaction/tests/qa-concurrency.test.cjs](<../../../feature-interaction/tests/qa-concurrency.test.cjs#L1>) L1　/　`SRC-31` [site/feature-interaction/tests/qa-browser-acceptance.cjs](<../../../feature-interaction/tests/qa-browser-acceptance.cjs#L1>) L1、7　/　`SRC-03` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L913>) L913
- `existing` · `REPO_BASELINE`　`SRC-32` [site/kb-api/app/migrate.py](<../../../kb-api/app/migrate.py#L40>)，pair_messages、build_rows 和 migrate_legacy，服务启动调用位置见 SRC-03 的 L245。
- `existing` · `REPO_BASELINE`　`SRC-03` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L913>)，put_conversation 的兼容快照处理和 exec_status 的本人状态读取（L4733）。
- `existing` · `REPO_BASELINE`　`SRC-15` [site/kb-api/app/memory_index.py](<../../../kb-api/app/memory_index.py#L47>)，indexable 和 backfill（L318）。
- `planned` · `PLANNED`　本步拟交付“接通新版 H5 并给旧页可见的升级提示”。

**业务定义**　旧页的非成功 HTTP 响应分支只显示状态码。它还有可读服务端消息的流事件处理。旧页兼容反馈不得创建正式问答流或执行。

**开发任务**

1. 将发送按钮、回车、推荐问法统一接入，并处理原句气泡、等待卡、定稿后受理显示。服务端对旧页或直接接口一致检查，使用旧版实际能渲染的反馈通道。
2. 分别验证旧页发送与重新生成。刷新新版后按归属和原输入标识恢复实际状态。已有正在执行的请求回到同一执行，页面刷新不发起回答。首题即等待时，检查旧页整包会话暂存和新版原句气泡不会成为正式消息或普通历史。
3. 沿旧页 send → persist → saveCloud、服务端兼容 PUT、启动 migrate_legacy 到普通历史回填逐段处理。区分本次未受理气泡与合法迁移的旧问答，既有输入用自己的身份恢复。
4. 断线或刷新时查询本人的原 exec_id，页面按持久派发、执行终态和实际回答呈现恢复结果。

**范围边界**　不要求用户重发已保存的原题。旧页阅读历史不触发升级写操作。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 分别由按钮、回车、推荐问法和直接调用服务端提交歧义样例 | 每次独立发送仅建立一个输入，须等待时均无正式占位流、执行或下游调用。 | AC-04 |
| 异常 | 使用保留的旧版页面，分别首次发送或重新生成 | 页面看得到应刷新到新版的文字。不只是一个 HTTP 状态码。旧页既能继续阅读也不能绕过确认。 | AC-09 |
| 边界 | 已有持久化输入时升级刷新，再刷新一次。另测已受理后断线 | 同一输入按真实状态恢复或定位原执行，既不重发同题也不自动重新生成。 | AC-09 |
| 补充 | 在隔离旧页让首题形成用户气泡并进入整包暂存。分别在新服务启动前写入旧快照、在启动后才送达迟到的兼容 PUT，随后重启并完成普通历史回填。另保留有真实旧问答的对照片段。 | 对已登记的同一 input_id，升级刷新后找回逐字原句和实际状态。两种顺序下该未受理题的正式消息、逻辑回合、执行和普通历史索引均为零。真实旧问答仍按原迁移机制可查。 | AC-04、AC-09、CSTR-02 |
| 补充 | H5 在受理提交、尚未派发时断线，服务端切包、延迟派发并重启。分别在原截止内、已过原截止和外部调用结果未知三种条件下重连。 | 实际工作台经本人状态查询轮询同一 exec_id。前者可在原截止内继续并呈现按受理时包得到的结果，后者显示中断。过原截止展示实际超时结果。页面均未重发，执行和外调次数与服务记录一致。 | AC-11 |

**完成标志与回传**　附旧、新两版页面的可见反馈及按钮、回车、推荐和直接请求的实际记录。 附兼容保存和重启的两个先后顺序、升级前后四类计数、状态查询对应的页面结果。所列断言全部取得证据后，在内嵌进度表回填 STEP-017、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-018"></a>

### [STEP-018] 按两小时边界选择返回工作台的会话

**实施状态** `NOT_STARTED`　 **目标与输出** 仅在重新登录首次进入或保持登录重新打开时，为该账号选定正确的默认会话。

**输入**　原本会恢复的会话、服务端最近用户主动问答时间和最近回答完成时间、进入时刻。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 69–80、99、326–327 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L69>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-05 | 等待卡默认 8 小时，首次成功保存时冻结到期，支持本人跨设备恢复 |
| 需求 | RQ-16 | 重新登录或保持登录重开时按可靠问答活动时间判定 2 小时边界。两项都不可靠时沿用原本要恢复的可见会话（UD-01） |
| 用户决定 | UD-01 | 若原本要恢复的会话可见，但两项问答活动时间均不可靠，沿用原本要恢复的可见会话，不用创建或改名时间代算。 |
| 验收 | AC-01 | 两种返回入口均核对可靠时间、恰好 2 小时、无可靠时间和原会话身份 |
| 验收 | AC-02 | 新对话可返回旧会话的同一有效卡 |

**前置依赖与核验**

- [STEP-011](#step-011)　通过本人范围能返回卡片实际状态和首次冻结的截止。
- [STEP-014](#step-014)　服务端能定位正式问答完成事件。
- [STEP-016](#step-016)　手动重试与用户相关操作有事件身份。
- [STEP-017](#step-017)　新版 H5 已接通，可按原输入或执行恢复，旧页升级刷新能回到实际状态。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-01` [site/docs/contracts/kb-qa/contract.md](<../../contracts/kb-qa/contract.md#L240>) L240
- `existing` · `REPO_BASELINE`　`SRC-01` [site/feature-interaction/qa.js](<../../../feature-interaction/qa.js#L312>) L312、385　/　`SRC-03` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L913>) L913　/　`SRC-06` [site/kb-api/app/conv_store.py](<../../../kb-api/app/conv_store.py#L562>) L562　/　`SRC-04` [site/kb-api/sql/init.sql](<../../../kb-api/sql/init.sql#L127>) L127、145　/　`SRC-31` [site/feature-interaction/tests/qa-browser-acceptance.cjs](<../../../feature-interaction/tests/qa-browser-acceptance.cjs#L1>) L1、7
- `existing` · `REPO_BASELINE`　`SRC-01` [site/feature-interaction/qa.js](<../../../feature-interaction/qa.js#L312>)，refreshMe、loadCloud 及 HayyoQA.onEnter 调用 refreshMe（L2236）。
- `planned` · `PLANNED`　本步拟交付“按两小时边界选择返回工作台的会话”。

**业务定义**　先定位该账号原本要恢复的可见会话。服务端的最近主动问答和最近回答完成时间均可靠时取较晚者，仅一项可靠就用该项。距进入时刻小于或等于 2 小时续原会话，超过则创建空白新对话。两项时间均不可靠时沿用原本要恢复的可见 conversation_id，不用创建或改名时间代算（UD-01）。没有可恢复的可见会话时走工作台原有的新建入口。登录校验、页面加载、改标题、展开引用不计问答活动。

**开发任务**

1. 按服务端事实记录发送、提交纠错决定、手动重试、主动重新生成及回答完成的时点。不要把会话通用更新时间作为活动时间。
2. 新页仅在旧卡仍有效且等待确认时提供“继续上次问题”。点击重验服务端状态，回到原会话的原输入。保持页面打开阅读/输入、手动历史导航时尊重用户选择。
3. 在本步区分重新登录后首次进入、保持登录重新打开、工作台持续打开、用户从历史列表选会话，以及 STEP-017 已有的升级刷新。在两个返回入口各判定一次，持续阅读或输入、手动选会话及升级恢复均尊重其原定位。

**范围边界**　默认新会话的本轮上下文独立。2 小时决定落点，8 小时决定旧卡可否操作。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 两个入口分别测 10:00 发问、10:05 答完后在 12:03、12:05、12:05:01 返回 | 前两次继续原会话，最后一次为空白新会话，首问无旧历史，旧会话仍可手动打开。 | AC-01 |
| 异常 | 09:50 答完，10:00 发送并存卡，13:00 从新会话看到入口后让另一端先提交或等到 18:00 | 点击时读到已处理或已过期的真实状态，不能复活或再次提交。 | AC-02 |
| 边界 | 同一张默认卡分别在 12:00、13:00 返回。只保留一项活动时间，另做改标题和手动点历史 | 12:00 续原会话，13:00 可从新页返回同一输入，截止当日 18:00。单项按该项，非问答动作不延后边界，手动选中会话不被改写。 | AC-01、AC-02 |
| 补充 | 分别从重新登录、保持登录后重新打开进入。固定同一可见 conversation_id，主动问答与回答完成时间均不可靠。两种入口都用三份隔离快照验证，分别为创建和改名都在三小时前、三小时前创建而刚改名、刚创建且未改名。 | 两个入口每次均恢复相同 conversation_id，没有新建会话。改变创建或改名时间不改变落点。另设没有可恢复会话的账号，仍打开原有空白新对话。 | AC-01、UD-01 |
| 补充 | 在实际 H5 区分两个返回入口、持续打开阅读或输入、手动点历史与一次旧页升级刷新。并在两个返回入口各测仅主动时间可靠、仅完成时间可靠，分别恰好 2 小时和超过 1 秒。 | 两种返回入口各作一次默认判定，单项可靠时只用那项，恰好 2 小时续原会话，超过则开新会话。持续打开跨界仍在原会话，手动点选进入所选 ID，升级刷新恢复原输入或执行。 | AC-01 |

**完成标志与回传**　附两种登录状态的边界对照、服务端时间与返回后输入/会话标识。 附按入口、时间来源和进入前后 conversation_id 对照的记录。所列断言全部取得证据后，在内嵌进度表回填 STEP-018、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-019"></a>

### [STEP-019] 让正常追问、历史索引和引文读取正确修订

**实施状态** `NOT_STARTED`　 **目标与输出** 让下游按用途读取有效问答或指定原文，正常追问只继承已确认语义。

**输入**　本轮完整定稿、同会话完整有效回合、实际采用的回答、相关原句或修订的身份。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 152–158、164–178、304、328、333、339 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L152>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-07 | 核心纠错案例从首次提问、决定、异常恢复接到普通追问及事后更正 |
| 需求 | RQ-08 | 保留可核对的决定、结构化读取和权限边界，落实会话数据生命周期 |
| 正文约束 | CSTR-02 | 接收、片段、修订、正式消息与执行、事件五类逻辑事实及旧消息读法 |
| 正文约束 | CSTR-04 | 引文按所声明版本逐字定位，保留未采用候选的片段约束并检查检索分路 |
| 验收 | AC-03 | 普通历史只包含有效业务问答 |
| 验收 | AC-08 | 手改后的引文按声明的修订逐字定位 |
| 验收 | AC-14 | 正常追问承接采用语义，原话仍可独立回看 |

**前置依赖与核验**

- [STEP-014](#step-014)　正式用户消息、修订、回合和采用回答之间可绑定。取一条已受理样本。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-01` [site/docs/contracts/kb-qa/contract.md](<../../contracts/kb-qa/contract.md#L240>) L240、295
- `existing` · `REPO_BASELINE`　`SRC-12` [site/kb-api/app/l1.py](<../../../kb-api/app/l1.py#L53>) L53、109　/　`SRC-16` [site/kb-api/app/memory_tool.py](<../../../kb-api/app/memory_tool.py#L213>) L213、404　/　`SRC-15` [site/kb-api/app/memory_index.py](<../../../kb-api/app/memory_index.py#L47>) L47、247、318　/　`SRC-13` [site/kb-api/app/tasks.py](<../../../kb-api/app/tasks.py#L643>) L643、660　/　`SRC-14` [site/kb-api/app/history_binding.py](<../../../kb-api/app/history_binding.py#L54>) L54　/　`SRC-11` [site/kb-api/app/router.py](<../../../kb-api/app/router.py#L102>) L102、149　/　`SRC-05` [site/kb-api/app/msg_store.py](<../../../kb-api/app/msg_store.py#L528>) L528、578
- `planned` · `PLANNED`　本步拟交付“让正常追问、历史索引和引文读取正确修订”。

**业务定义**　Router 读取完整定稿和近期有效历史，仍输出 route / requires_history / confidence / reason。L1 沿用最多 10 个完整回合、约 5000 tokens。检测阶段最近 3 回合另计。

**开发任务**

1. 统一 L1、普通历史关键词/向量搜索、回填、回源、任务准备与引用校验，业务问句取生效修订、回答取实际采用的业务正文。未启动问答的记录不得入业务历史。旧消息无修订用既有正文。
2. 读取用户‘当时怎么打’使用获准原句。‘亲自改成什么’使用对应修订。把引用的来源及版本传给逐字校验器，保存实际引用 ID。对话任务按需取历史，其他路由沿现有分支。

**范围边界**　不将原句、候选、定稿三份一起送 Router。审计原句和纠错后缀不触发普通历史索引。用户自然语言查询纠错历史仍延期。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 首轮采用充值并得到业务回答，第二轮发送“那9级呢”，核对 Router、L1、任务及历史搜索 | 继承充值和美元，当前级别为 VIP9，使用采用的业务回答。审计原句另读仍为“虫子”。 | AC-14、AC-03 |
| 异常 | 用户整句编辑成“消费”，分别声明引自本次修订与原始消息 | 修订内逐字可定位的引文成立，冒称来自原句的“消费”无法通过该来源校验。 | AC-08 |
| 边界 | 让历史中混有未定稿、已取消、过期、定稿后放弃、旧消息和带提示的已答回合，执行新增索引及回填 | 未启动输入、原词后缀不进业务历史。旧消息沿用正文。超出 L1 窗口按完整回合淘汰，按需回源仍取有效文本。 | AC-14、AC-03 |

**完成标志与回传**　附模型实际输入、版本化逐字引文及普通历史实时写入/回填的取样对账。 所列断言全部取得证据后，在内嵌进度表回填 STEP-019、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-020"></a>

### [STEP-020] 将用户事后改口绑定到正确的相关任务

**实施状态** `NOT_STARTED`　 **目标与输出** 使后续关于同一问题的追问继承用户明确的新含义。

**输入**　作为新输入提交的更正话语，当前会话可定位的任务、对象、回合及输入修订。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 169–176、302–304、339 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L169>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-07 | 核心纠错案例从首次提问、决定、异常恢复接到普通追问及事后更正 |
| 正文约束 | CSTR-04 | 引文按所声明版本逐字定位，保留未采用候选的片段约束并检查检索分路 |
| 验收 | AC-14 | 明确更正替代唯一相关目标，歧义先澄清 |

**前置依赖与核验**

- [STEP-019](#step-019)　能按消息、修订和回合读取有效历史并保留原文引用。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-01` [site/docs/contracts/kb-qa/contract.md](<../../contracts/kb-qa/contract.md#L295>) L295
- `existing` · `REPO_BASELINE`　`SRC-13` [site/kb-api/app/tasks.py](<../../../kb-api/app/tasks.py#L542>) L542、643　/　`SRC-14` [site/kb-api/app/history_binding.py](<../../../kb-api/app/history_binding.py#L54>) L54、145　/　`SRC-12` [site/kb-api/app/l1.py](<../../../kb-api/app/l1.py#L53>) L53　/　`SRC-16` [site/kb-api/app/memory_tool.py](<../../../kb-api/app/memory_tool.py#L404>) L404　/　`SRC-17` [site/kb-api/app/effective_input.py](<../../../kb-api/app/effective_input.py#L11>) L11
- `planned` · `PLANNED`　本步拟交付“将用户事后改口绑定到正确的相关任务”。

**业务定义**　事后更正有自己的输入身份。只在可唯一定位时记录替代关系。旧消息、旧回答仍可回看，新的平台业务结论须重新取证。

**开发任务**

1. 用用户新输入绑定被更正的目标。把替代关系用于该对象此后的有效历史与任务准备，可核对更正前后来源。
2. 出现多个合理目标时先澄清，绝不扩大到全会话其他任务。

**范围边界**　不覆盖旧消息或改写既有执行的回答版本，也不把改口变成全局词库规则。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 用户明说“我说的是积分余额，不是提现”，且目标唯一，然后再就同一对象追问 | 记录新输入和被更正的目标，后续按积分余额查证据，过往问答仍可回看。 | AC-14 |
| 异常 | 准备两项都可合理指代的任务，再用模糊‘我说的是……’更正 | 先澄清，不先写任何一个未经确认的替代关系。 | AC-14 |
| 边界 | 同一会话还有其他提现任务或从历史打开被更正回合 | 其他任务原意保持。旧回合显示其原始修订与当时回答。 | AC-14 |

**完成标志与回传**　附目标唯一及多解两组绑定记录，以及后续任务实际输入。 所列断言全部取得证据后，在内嵌进度表回填 STEP-020、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-021"></a>

### [STEP-021] 按原修订和首次上下文重新生成已答问题

**实施状态** `NOT_STARTED`　 **目标与输出** 让用户主动重新生成时产生一条新的执行，保持原题和原先上下文可追溯。

**输入**　指定回答的原逻辑回合、原正式用户消息、可用的输入修订与首次上下文，以及会话当前可执行状态。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 95、121、155、176、215、339、351 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L95>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-07 | 核心纠错案例从首次提问、决定、异常恢复接到普通追问及事后更正 |
| 需求 | RQ-14 | 审计员按所选执行在同一页对照原句、绑定定稿及当次实际送检索文本 |
| 正文约束 | CSTR-02 | 接收、片段、修订、正式消息与执行、事件五类逻辑事实及旧消息读法 |
| 验收 | AC-14 | 重新生成固定旧输入修订与首次上下文 |
| 验收 | 后台-01 | 同一输入下两次执行有各自执行及回答版本 |

**前置依赖与核验**

- [STEP-014](#step-014)　首次执行已有稳定的消息、回合、输入修订及问答配置绑定。
- [STEP-015](#step-015)　等待期间的跨设备重新生成限制已有服务端核验。
- [STEP-019](#step-019)　可按所保存的版本读回当时的消息和有效正文。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-01` [site/docs/contracts/kb-qa/contract.md](<../../contracts/kb-qa/contract.md#L240>) L240
- `existing` · `REPO_BASELINE`　`SRC-02` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L3486>) L3486、3804　/　`SRC-05` [site/kb-api/app/msg_store.py](<../../../kb-api/app/msg_store.py#L557>) L557、578　/　`SRC-12` [site/kb-api/app/l1.py](<../../../kb-api/app/l1.py#L109>) L109　/　`SRC-07` [site/kb-api/app/logs.py](<../../../kb-api/app/logs.py#L198>) L198　/　`SRC-01` [site/feature-interaction/qa.js](<../../../feature-interaction/qa.js#L1572>) L1572
- `existing` · `REPO_BASELINE`　`SRC-02` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L3355>)，_refresh_l1 的 missing_messages 与 legacy_snapshot 两个受限分支。
- `planned` · `PLANNED`　本步拟交付“按原修订和首次上下文重新生成已答问题”。

**业务定义**　同一原题可有多次主动重新生成。新版原题按真实输入修订和首次上下文重新生成。升级前没有 input_revision_id 的原题使用服务端原正式用户消息正文，按已有首次快照或既有受限规则恢复上下文，本次问答配置取本次正式受理时版本。补存只补同一回答。

**开发任务**

1. 在现有重新生成入口核验原题可见及会话可执行，从服务端取与原题对应的修订或旧消息正文。有首次快照就按其消息引用读取，缺消息标记 missing_messages。无快照标识的旧题限用原题之前的有效回合并标记 legacy_snapshot。本次执行与实际交付／采用回答版本逐一关联。
2. 区分重复重传、用户主动重新生成、回答补存与看旧版本，防止看旧版或普通页面刷新产生执行。

**范围边界**　不重新运行纠错或建立第二条正式用户消息。后续新题的有效历史仍可使用用户明确的新含义。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 首轮答完后改变词库或出现新的会话内容，再主动重新生成原回答 | 仍是一个输入与一条用户消息。两条执行可分别定位，重新生成用原修订和首次上下文，不重跑检测。 | AC-14、后台-01 |
| 异常 | 会话仍有待确认卡、保存阻塞或已清空时重生成 | 遵守对应互斥与可见性。不能借旧版本启动不应受理的执行。 | AC-14 |
| 边界 | 重新生成成功、失败及仅补存上一份回答分别读回，再只查看某个旧版本 | 各执行保留真实结果及可用回答版本。补存和只读查看不增加主动重新生成执行。 | 后台-01 |
| 补充 | 以两组升级前已答题主动重新生成，均无 input_revision_id。第一组有完整首次快照，第二组分别缺一条引用消息或没有首次消息标识。各组都另加晚于原题的消息。 | 三例均绑定原逻辑回合和原用户消息正文。第一组按首次引用逐项取回，后两例分别记录 missing_messages 或 legacy_snapshot 并受原题时间范围约束。全部排除晚到消息，输入修订、纠错决定、检测及正式用户消息均无新增。 | AC-14 |

**完成标志与回传**　附同输入两执行、首次快照与本次绑定、补存及只读查看的计数。 附新旧题的原消息、上下文来源及两个受限读数。所列断言全部取得证据后，在内嵌进度表回填 STEP-021、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-022"></a>

### [STEP-022] 阻止下游改写重新采用已拒绝的候选

**实施状态** `NOT_STARTED`　 **目标与输出** 让每个已保留片段的实际检索语义与用户最终决定一致。

**输入**　修订中的逐片段保留约束、完整定稿、有效任务文本、独立改写及检索功能 ID。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 65、138、168–176、331–332 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L65>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-07 | 核心纠错案例从首次提问、决定、异常恢复接到普通追问及事后更正 |
| 需求 | RQ-12 | 一张多处进度卡、每处最多三个可信候选、预览后一次提交完整问句 |
| 正文约束 | CSTR-04 | 引文按所声明版本逐字定位，保留未采用候选的片段约束并检查检索分路 |
| 验收 | AC-06 | 检索独立改写、功能分路和实收文本遵守片段决定 |
| 验收 | AC-07 | 明确保留与跳过后提交均按该处原词检索 |

**前置依赖与核验**

- [STEP-012](#step-012)　已冻结每处原文、位置、未采用候选及最终处置。
- [STEP-019](#step-019)　任务准备和引用能确定本题生效修订及绑定历史。

**参考路径与符号**

- `existing` · `REPO_BASELINE`　`SRC-13` [site/kb-api/app/tasks.py](<../../../kb-api/app/tasks.py#L643>) L643、660　/　`SRC-18` [site/kb-api/app/rewrite_scope.py](<../../../kb-api/app/rewrite_scope.py#L9>) L9、27　/　`SRC-17` [site/kb-api/app/effective_input.py](<../../../kb-api/app/effective_input.py#L11>) L11　/　`SRC-19` [site/kb-api/app/pipeline.py](<../../../kb-api/app/pipeline.py#L309>) L309、318、336　/　`SRC-02` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L4451>) L4451　/　`SRC-20` [site/kb-api/app/evidence.py](<../../../kb-api/app/evidence.py#L276>) L276
- `planned` · `PLANNED`　本步拟交付“阻止下游改写重新采用已拒绝的候选”。

**业务定义**　明确保留与未选择提交分别记处置，二者都随修订冻结‘该处原词＋未采用候选’。同一句其他位置出现的合法同词仍可使用。

**开发任务**

1. 任务准备、检索改写和交接校验逐片段检查有效任务、独立改写问句及影响分路的功能 ID。失败回退到保留原意的有效任务或澄清。
2. 从真正送入检索的文字、分路与后续生成/核验输入回查同一有效范围。保留等级、数值、币种、否定和比较，用户主动整句编辑按其定稿。

**范围边界**　不全局屏蔽‘充值’等候选词，不扩大为通用改写重构或新增 Router 意图。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 明确保留和跳过后分别提交，混合句另一处正常使用‘充值’ | 两种逐项决定均保留对应‘虫子’原义，另处的合法充值可用于该任务。 | AC-06、AC-07 |
| 异常 | 让模型在独立改写文字、有效任务或功能分路任一位置重新引入被拒含义 | 在送出实际检索前回退或澄清。检查真正消费的文本与分路，没有偷换该片段含义。 | AC-06 |
| 边界 | 同题既有自动提议也有拒选，先按原句继续，再单独测逐项保留与整句手改 | 按原句继续恢复所有拟改，逐项保留只约束相应位置，真实手改则按所绑定完整修订执行。 | AC-06、AC-07 |

**完成标志与回传**　附每次原文位置、改写前后文本、功能分路与实际检索调用参数。 所列断言全部取得证据后，在内嵌进度表回填 STEP-022、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-023"></a>

### [STEP-023] 将每次执行的实际检索文本与回答版本留存

**实施状态** `NOT_STARTED`　 **目标与输出** 留下能按执行核对的检索与回答事实，包括未进入检索、失败和老数据。

**输入**　本次执行 ID、绑定修订和词库/问答版本、真正进入检索的参数、路由和回答交付/采用结果。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 150–156、174–178、215–220、273、351、353 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L150>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-14 | 审计员按所选执行在同一页对照原句、绑定定稿及当次实际送检索文本 |
| 正文约束 | CSTR-02 | 接收、片段、修订、正式消息与执行、事件五类逻辑事实及旧消息读法 |
| 正文约束 | CSTR-15 | 输入纠错、检索改写和回答证据修复按同一修订与执行分别对账 |
| 验收 | 后台-01 | 两个执行各取真实检索输入，区分未检索和旧缺失 |
| 验收 | 后台-03 | 已定稿但检索失败仍有真实决定、版本和失败状态 |

**前置依赖与核验**

- [STEP-014](#step-014)　可读取执行所绑定的正式输入修订和问答配置。
- [STEP-021](#step-021)　同一输入可产生独立的重新生成执行。
- [STEP-022](#step-022)　送检索的有效任务、独立改写和分路已经定案。

**参考路径与符号**

- `existing` · `REPO_BASELINE`　`SRC-19` [site/kb-api/app/pipeline.py](<../../../kb-api/app/pipeline.py#L309>) L309、318、355　/　`SRC-02` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L4451>) L4451　/　`SRC-07` [site/kb-api/app/logs.py](<../../../kb-api/app/logs.py#L198>) L198　/　`SRC-04` [site/kb-api/sql/init.sql](<../../../kb-api/sql/init.sql#L7>) L7　/　`SRC-17` [site/kb-api/app/effective_input.py](<../../../kb-api/app/effective_input.py#L6>) L6、11
- `existing` · `REPO_BASELINE`　`SRC-02` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L4600>)，knowledge 分支记录 evidence_check 的检查、修复与最终回答关系。
- `planned` · `PLANNED`　本步拟交付“将每次执行的实际检索文本与回答版本留存”。

**业务定义**　原句取输入，定稿取该执行绑定的修订，实际检索文本取该执行真正送检索的文本。点击详情或回放时禁止用当前改写重拼。

**开发任务**

1. 在实际消费点采集有效任务文本与独立改写形成的真实检索输入。分清进入前失败以及已发送后失败，保留可核实的事实。
2. 按执行持久关联路由、状态、检测词库、受理时问答包、回答版本。保留一对多关系，旧行缺资料明示历史未采集。
3. 按同一 input_revision_id 与 exec_id 关联三类实际事实。输入记录给出用户逐词处置，检索消费点给出实际改写及送达文字，回答执行记录给出证据初检、实际修复次数、复查和交付／采用版本。受控原句和逐词决定经对话审计授权读取，完整执行明细另验问答明细权限。

**范围边界**　这里不做列表或详情渲染。未受理没有执行，已受理但未到检索不能填入拟检索语句。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 同一原题首次执行并重新生成，让两个执行收到可区分的实际检索文本 | 各自记录的文字与对应检索调用完全一致，版本及关联回答可分别核对。 | 后台-01 |
| 异常 | 在检索真实收到文本后注入失败。另做路由失败未到检索的执行 | 前者保留已送文本、纠错决定、配置版本及失败。后者记未进入检索。 | 后台-03 |
| 边界 | 查询从未受理的输入、未检索的现行执行和缺记录的旧执行 | 分别呈现问答未启动、未进入检索、历史未采集，不使用定稿、拟改写或另一次执行的数据补齐。 | 后台-01 |
| 补充 | 在受控知识答复执行中使证据初检失败，预留既有修复预算。将原输入修订和执行标识固定，按既有检查记录核对实际送检索文本、回答交付与采用版本。 | 使修复后的答复通过复查。该样例在相同证据范围内实际修复一次并复查，交付及采用的版本分别可核，全程最多修复一次。输入修订、逐词决定及词库变更计数不增加。同时具备对话审计和问答明细的验收账号分别从纠错记录和完整执行明细对账，单有问答明细者只能读原入口获准的执行内容。 | CSTR-15 |

**完成标志与回传**　附同一执行 ID 下的真实调用参数、存储记录及一次失败样本。 附同一修订及执行下的三组事实、回答版本与权限入口。所列断言全部取得证据后，在内嵌进度表回填 STEP-023、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-024"></a>

### [STEP-024] 从绑定修订展示实际发生的纠错说明

**实施状态** `NOT_STARTED`　 **目标与输出** 让用户在每次实际自动修正后看到准确说明，且提示不会污染业务回答。

**输入**　已生效修订、原词/采用词、操作者、完整定稿、执行及真实检索状态。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 84–88、153–155、168–178、247–250、258、298、328 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L84>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-01 | 实际自动修正时展示原词、采用词与完整生效问句 |
| 正文约束 | CSTR-02 | 接收、片段、修订、正式消息与执行、事件五类逻辑事实及旧消息读法 |
| 正文约束 | CSTR-06 | 用户提问、确认、重试和受理复核“知识问答”。管理网页、服务端操作及关联来源、原文和日志按各自权限读取 |
| 验收 | AC-03 | 每次实际自动采用提示完整问句且不污染普通历史 |
| 验收 | AC-06 | 用户选择、手改、取消及原句继续的提示据实表达 |
| 验收 | 后台-04 | 含原词提示受审计授权 |

**前置依赖与核验**

- [STEP-017](#step-017)　新版 H5 已可读取输入和执行身份。
- [STEP-019](#step-019)　业务回答正文与 L1、普通搜索和索引输入可分别取样。
- [STEP-023](#step-023)　能判定所选执行是否已检索、失败以及实际绑定的修订。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-02` [site/docs/contracts/kb-auth/contract.md](<../../contracts/kb-auth/contract.md#L49>) L49、255
- `existing` · `REPO_BASELINE`　`SRC-01` [site/feature-interaction/qa.js](<../../../feature-interaction/qa.js#L1335>) L1335、1500　/　`SRC-02` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L3907>) L3907　/　`SRC-11` [site/kb-api/app/router.py](<../../../kb-api/app/router.py#L149>) L149　/　`SRC-20` [site/kb-api/app/evidence.py](<../../../kb-api/app/evidence.py#L276>) L276
- `planned` · `PLANNED`　本步拟交付“从绑定修订展示实际发生的纠错说明”。

**业务定义**　自动采用写明原词、采用词、完整生效问句。用户选词用‘按你的选择’，整句手改记录‘用户自行编辑’。提示与执行关联、与业务回答正文分开读取。

**开发任务**

1. 在 H5 从绑定事实展示一次。已定稿但尚未受理时按修订说明确已采用的修改，标清待受理或未启动。有执行时再关联该执行。若生成回答可放末尾。固定话术、失败或尚未检索同样按事实显示，尚未检索用‘本次按……理解’。
2. 渲染与模型业务正文、知识证据核验和普通历史/索引分离。管理端的含原词后缀服从对话审计权限。若实际修改现有回答 Prompt，沿原 Prompt 权限及问答包发布。

**范围边界**　纯建议、取消或‘按原句继续’均不得标为生效自动纠错。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 用已审核规则问‘VIP体验卷怎么领’，另用正常问句，再发普通追问 | 自动题原气泡保留，提示一次，逐项给原词、采用词与完整问句。普通问句无虚构修正，后续 L1/索引没有提示原词。 | AC-03 |
| 异常 | 命中自动规则后走固定话术或在检索前失败，以仅明细账号查看关联回答 | 用户仍能看到真实处理及相应执行状态。仅明细入口不返回含受控原词的后缀。 | AC-03、后台-04 |
| 边界 | 分别采用‘充值’、手改为‘消费’、取消和按原句继续 | 操作者与措辞准确，取消和按原句继续不会显示系统自动修改已生效。 | AC-06 |

**完成标志与回传**　附 H5 四类提示、实际执行状态和业务正文/历史的独立读回。 所列断言全部取得证据后，在内嵌进度表回填 STEP-024、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-025"></a>

### [STEP-025] 交付可筛选的输入纠错列表与会话下钻

**实施状态** `NOT_STARTED`　 **目标与输出** 在“问答 → 输入纠错”和“按会话”中找到同一条输入，包含尚无正式消息的记录。

**输入**　对话审计授权、会话范围、筛选、截止点及分页游标。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 186–206、216、258、270–273、341、351–352 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L186>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-06 | 后台交付可筛选的输入明细、详情和事件，保留统计事实 |
| 需求 | RQ-08 | 保留可核对的决定、结构化读取和权限边界，落实会话数据生命周期 |
| 正文约束 | CSTR-06 | 用户提问、确认、重试和受理复核“知识问答”。管理网页、服务端操作及关联来源、原文和日志按各自权限读取 |
| 正文约束 | CSTR-07 | 列表按接收时间和输入标识分页，保留返回位置，空结果、失败、受限分别呈现 |
| 验收 | AC-16 | 所有状态按输入列出，可从会话查无正式消息的输入 |
| 验收 | 后台-01 | 多片段和多次执行仍按一条输入显示 |
| 验收 | 后台-02 | 同一截止两类筛选的有序 ID 和多重集、失败恢复与返回位置 |

**前置依赖与核验**

- [STEP-001](#step-001)　能按归属读取原句、各处候选与事件。
- [STEP-013](#step-013)　能区分用户可见范围与仍可审计的记录。
- [STEP-016](#step-016)　按已实现的重试、放弃及取消流程取得各自状态，用于服务端筛选与显示。
- [STEP-023](#step-023)　能从执行身份追到输入和该次修订。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-02` [site/docs/contracts/kb-auth/contract.md](<../../contracts/kb-auth/contract.md#L219>) L219　/　`CON-03` [site/docs/design/kb-admin-ui/INDEX.md](<../kb-admin-ui/INDEX.md#L38>) L38
- `existing` · `REPO_BASELINE`　`SRC-21` [site/kb-admin/admin.js](<../../../kb-admin/admin.js#L235>) L235、722　/　`SRC-22` [site/kb-api/app/listing.py](<../../../kb-api/app/listing.py#L93>) L93　/　`SRC-03` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L372>) L372、1239　/　`SRC-30` [site/kb-admin/tests/admin-contract.test.cjs](<../../../kb-admin/tests/admin-contract.test.cjs#L1>) L1
- `planned` · `PLANNED`　本步拟交付“交付可筛选的输入纠错列表与会话下钻”。

**业务定义**　一行身份为 input_id。按接收时间倒序，同刻用输入标识稳定排序。日期按 Asia/Shanghai，接收、执行与操作时间各自有明确含义。

**开发任务**

1. 支持接收日期、会话、输入/消息/修订/执行精确 ID、原句包含、疑似原词/候选、规则/标准词/词库版本、输入/检测/处置、执行及展示状态筛选。多个片段任一匹配也只返回一行，备用与匹配结果可并存。
2. 返回接收时间、会话、原句摘要、状态、处置摘要、词库版本、执行情况、截止和下一游标。服务端过滤及鉴权覆盖结果数量。受限或总数未知要明示。进入、返回与重试保留筛选、游标和所选行。执行 ID 命中保留目标执行及修订。旧消息缺纠错事实时，按已有消息或执行标识进入并显示“历史未采集”，不虚构一条输入。
3. 锁定服务端筛选范围、授权、截止点和排序，独立从样本登记值建立原句包含、实际候选两个期望 input_id 序列。分页续取及返回均沿用原条件。

**范围边界**　列表不计算卡片率、采用率等运营汇总。读取不发起问答或试跑。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 同一输入含多处候选并有两次执行，从按会话或按执行 ID 找它。另查第一条即出卡的会话 | 多次执行仍是一行，执行 ID 保留其对应选择。等待而没有正式消息的输入能单独查出。 | AC-16、后台-01 |
| 异常 | 原文含‘虫子’但无候选，分别查原句包含与建议词。模拟服务端失败 | 原句筛选能找到漏检，建议筛选只找真实候选。空列表、失败和旧消息未采集分别展示，失败保留条件可重试。 | 后台-02 |
| 边界 | 同刻不同 ID 的输入跨页，包含仅原句命中、实际候选命中及多处命中。固定截止后再入一条新输入，分别跑两种筛选，打开一行再返回，再撤审计授权 | 服务端每种筛选的全部页拼接后，有序 ID 列表和多重集分别等于独立期望。重复一条或换入别条即失败。多处命中只计同一输入一次，截止后新输入不混入。返回保留筛选、游标和所选 ID。部分覆盖或未知总数明示，失权无摘要或命中数量。 | AC-16、后台-02 |

**完成标志与回传**　附有/无候选的筛选结果、跨页返回和服务端权限响应。 附固定截止、两套独立期望及实得的逐页 ID。所列断言全部取得证据后，在内嵌进度表回填 STEP-025、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-026"></a>

### [STEP-026] 按输入、消息、修订或执行精确读取纠错事实

**实施状态** `NOT_STARTED`　 **目标与输出** 提供给后台实际消费的单目标结构化读取，按指定身份返回同一份纠错事实。

**输入**　会话标识、唯一目标类型和目标 ID、调用者的权限。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 208–220、254–258、270–273、341、351–353 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L208>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-08 | 保留可核对的决定、结构化读取和权限边界，落实会话数据生命周期 |
| 需求 | RQ-14 | 审计员按所选执行在同一页对照原句、绑定定稿及当次实际送检索文本 |
| 正文约束 | CSTR-02 | 接收、片段、修订、正式消息与执行、事件五类逻辑事实及旧消息读法 |
| 正文约束 | CSTR-06 | 用户提问、确认、重试和受理复核“知识问答”。管理网页、服务端操作及关联来源、原文和日志按各自权限读取 |
| 验收 | AC-16 | 单目标结构化读取的身份、归属和结果状态 |
| 验收 | 后台-01 | 按执行读取当次修订和实际检索输入 |
| 验收 | 后台-03 | 未受理和检索失败都能准确读回 |

**前置依赖与核验**

- [STEP-001](#step-001)　能读取输入、候选及状态事件。
- [STEP-013](#step-013)　审计范围能识别清空、隐藏及删除屏障。
- [STEP-023](#step-023)　已核对真实检索文本按执行落存。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-02` [site/docs/contracts/kb-auth/contract.md](<../../contracts/kb-auth/contract.md#L219>) L219
- `existing` · `REPO_BASELINE`　`SRC-03` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L372>) L372、1239　/　`SRC-05` [site/kb-api/app/msg_store.py](<../../../kb-api/app/msg_store.py#L557>) L557　/　`SRC-07` [site/kb-api/app/logs.py](<../../../kb-api/app/logs.py#L198>) L198　/　`SRC-22` [site/kb-api/app/listing.py](<../../../kb-api/app/listing.py#L93>) L93
- `planned` · `PLANNED`　本步拟交付“按输入、消息、修订或执行精确读取纠错事实”，读取语义为 `get_input_correction(conversation_id, target_type, target_id)`，具体 HTTP 路径按项目约定确定。

**业务定义**　PRD 建议语义 get_input_correction(conversation_id, target_type, target_id)，新增符号属 planned。输入、正式用户消息、生效修订、正式执行四种目标均须核对归属。

**开发任务**

1. 按输入回候选、逐项决定、可空定稿、事件与关联执行。消息精确关联、修订取指定版本、执行取绑定修订和当次实送检索文本或缺失状态。
2. 分别返回查到、旧记录未采集、目标不存在、读取失败。未经授权用既有无权/不可见语义。裁剪正文和可见字段，敏感读取按既有机制留痕。

**范围边界**　具体新增 HTTP 路径按已核实的项目约定确定。首期只接管理站，RQ-09 的用户意图解析和自然语言回答延期。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 将同一输入从四种目标分别查询，再分别定位初次与重新生成执行 | 四类关联可对账。按执行只给指定执行绑定的修订和该次实际检索文本。 | AC-16、后台-01 |
| 异常 | 查错会话的标识、不存在的目标、库读取失败、已失权目标和旧消息 | 分别按归属、不可见或相应缺失/读取失败返回，不把故障报为无记录，不从其他目标补原句。 | AC-16、后台-03 |
| 边界 | 读无回执的过期输入、已定稿待受理、检索失败和未检索的执行 | 相应返回展示未确认、可空或冻结定稿、零执行／未进入检索／实际失败。已有决定和版本可独立回读。 | 后台-01、后台-03 |

**完成标志与回传**　附四种目标的响应对账、缺失状态，以及受控读取与归属证据。 所列断言全部取得证据后，在内嵌进度表回填 STEP-026、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-027"></a>

### [STEP-027] 在管理详情核对原句、定稿、逐词决定和实际执行

**实施状态** `NOT_STARTED`　 **目标与输出** 使有对话审计权限者在纠错详情独立复核一条输入从收到到结束的事实。

**输入**　来源页面及选择状态、可见输入的结构化详情、事件与所选执行。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 195–220、258–262、273、330、341、351–353 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L195>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-06 | 后台交付可筛选的输入明细、详情和事件，保留统计事实 |
| 需求 | RQ-08 | 保留可核对的决定、结构化读取和权限边界，落实会话数据生命周期 |
| 需求 | RQ-14 | 审计员按所选执行在同一页对照原句、绑定定稿及当次实际送检索文本 |
| 正文约束 | CSTR-03 | 原文坐标、保护优先、同位冲突撤销自动、非重叠替换不递归 |
| 正文约束 | CSTR-06 | 用户提问、确认、重试和受理复核“知识问答”。管理网页、服务端操作及关联来源、原文和日志按各自权限读取 |
| 正文约束 | CSTR-07 | 列表按接收时间和输入标识分页，保留返回位置，空结果、失败、受限分别呈现 |
| 验收 | AC-05 | 后台能定位长句中两处相同写法 |
| 验收 | AC-08 | 实际浏览器核对两处原文高亮、可映射定稿及手改全文 |
| 验收 | AC-16 | 详情按时间呈现真实事件与实际逐项处置 |
| 验收 | 后台-01 | 审计员在同一页切换两次执行对照三种文字 |
| 验收 | 后台-03 | 未回执过期与已定稿失败在详情可辨 |
| 验收 | 后台-07 | 在四份真实详情中区分停用、备用、完全不可用与健康无建议 |

**前置依赖与核验**

- [STEP-012](#step-012)　用一次三分句定稿产出两个相同词形的独立原文位置。
- [STEP-025](#step-025)　从列表和会话入口保留筛选、游标、所选输入及执行。
- [STEP-026](#step-026)　以等待、旧记录和两次执行验明四种目标读回的实际差异。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-02` [site/docs/contracts/kb-auth/contract.md](<../../contracts/kb-auth/contract.md#L219>) L219　/　`CON-03` [site/docs/design/kb-admin-ui/INDEX.md](<../kb-admin-ui/INDEX.md#L38>) L38
- `existing` · `REPO_BASELINE`　`SRC-21` [site/kb-admin/admin.js](<../../../kb-admin/admin.js#L722>) L722、1491　/　`SRC-03` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L1239>) L1239　/　`SRC-30` [site/kb-admin/tests/admin-contract.test.cjs](<../../../kb-admin/tests/admin-contract.test.cjs#L1>) L1
- `planned` · `PLANNED`　本步拟交付“在管理详情核对原句、定稿、逐词决定和实际执行”。

**业务定义**　左栏原句按码点高亮，右栏取所选修订，只有位置可证实才高亮。手工改全句则逐字显示前后全文。未定稿、未启动、未进入检索、历史未采集含义不同。

**开发任务**

1. 显示片段范围、冻结候选顺序、匹配/排除条件、规则或策略版本、操作者、时间与最终决定。按实际事件排序列出生成、已收到的展示回执、提交与终止。等待态并列保存时间、冻结到期和展示状态。
2. 一条输入下逐行列出初次与主动重新生成的执行及词库/问答版本、路由、结果、回答版本。选一行即在本页看三种文字。会话和全部轮次可互跳，完整执行详情另验问答明细权。返回还原原筛选与行，迟到响应不得覆盖新选择。
3. 详情同时呈现新检测的实际状态、所用词库版本或不可用原因，以及备用匹配的真实结果。按选中 input_id 刷新事件，局部请求失败时保留定位并提供重试。
4. 与 STEP-012 共用带表情和全角前缀的双位置输入。将服务端码点范围对应到浏览器渲染后的实际片段，仅对可验证的定稿位置标注。

**范围边界**　审计页只读，不能代用户选词或修改决定。没有执行时不显示执行链接。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 搜索‘虫子’，先看等待。确认后重新生成，切换两个执行，再打开三分句长问 | 等待有原句/候选/到期。确认后仍一行、两个执行。同页各取当次三文，长句两处‘虫子’可按不同原文范围定位。 | AC-05、后台-01 |
| 异常 | 打开未回执的过期输入与已定稿但检索失败的输入，快速切换并让旧响应迟到 | 前者展示未确认、冻结截止、尚未定稿/问答未启动。后者仍显示定稿、实际决定、版本和失败。旧响应不覆盖当前项。 | 后台-03、AC-16 |
| 边界 | 查看整句手改无可靠映射、定稿后放弃、未检索、旧数据。从执行跳入再返回 | 分别显示前后全文、定稿和未启动、未进入检索、历史未采集。执行入口默认定位当次，返回列表恢复条件和选中行。 | 后台-01、AC-16 |
| 补充 | 依次在管理详情打开四个隔离 input_id，分别为主动停用、启用但选用已验证备用快照、完全不可用、健康无建议。 | 四页逐一对回对应输入的原因及实际 release_id，无实际使用版本时据实显示。备用页同时显示备用版本和该版本真实匹配出的结果，健康无建议可与另外三类区分。 | 后台-07 |
| 补充 | 从 STEP-012 的同一输入“😀ＡVIP8需要虫子多少美金，VIP9需要虫子多少美金”打开详情，选择第一处采用、第二处跳过后按原词提交的修订，再查看另一次整句手改且无可靠映射的样本。 | 对照接口码点 [8,10)、[21,23)，浏览器左栏高亮的实际文字均为“虫子”，能逐个定位在 VIP8、VIP9 的原句位置。右栏只标有可靠定稿位置的对应文字，核对已采用的“充值”的位置，第二处原词仍可逐字读到，逐项处置显示未逐项选择而按原词提交。手改样本逐字显示前后全文，无推测高亮。 | AC-05、AC-08 |
| 补充 | 保持选中一个等待中的 input_id，由本人在工作台真实提交一次决定，随后在同一详情刷新。使事件区域一次读取失败，重试时让前一次响应迟到。 | 选中 ID 和页面定位不变，局部失败有提示和重试。成功响应显示该次新增的操作者、处置事件、修订及实际受理结果，迟到响应不能覆盖新事实。 | 后台-01、CSTR-07 |

**完成标志与回传**　附一输入两执行的实际页面、三种文字对照及一条从未产生执行的记录。 附四份详情、两处实际高亮和同一输入刷新前后的事件身份。所列断言全部取得证据后，在内嵌进度表回填 STEP-027、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-028"></a>

### [STEP-028] 从有权查看的样本建立词库草稿

**实施状态** `NOT_STARTED`　 **目标与输出** 使运营能从真实样本提出可复核的规则修改，同时限制生产正文的传播范围。

**输入**　具有样本对话审计权及配置查看＋配置编辑权的操作者、所选片段、目标规则和独立合成的正反例。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 224–233、254–264、355、358 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L224>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-02 | 词库与匹配配置独立试跑、发布、回退，按实际版本检测 |
| 需求 | RQ-08 | 保留可核对的决定、结构化读取和权限边界，落实会话数据生命周期 |
| 正文约束 | CSTR-06 | 用户提问、确认、重试和受理复核“知识问答”。管理网页、服务端操作及关联来源、原文和日志按各自权限读取 |
| 正文约束 | CSTR-09 | 从样本建草稿时只引用受控来源，公共正反例独立构造 |
| 验收 | 后台-04 | 真实样本须同时具备审计和配置编辑相关权限 |
| 验收 | 后台-05 | 从审计详情生成带受控来源的草稿和独立例句 |
| 验收 | 后台-08 | 误报修订不覆盖旧样本事实 |

**前置依赖与核验**

- [STEP-002](#step-002)　标准词或表达的草稿可编辑并返回确切修订。
- [STEP-027](#step-027)　能在有权访问的详情选中样本、原文片段并看当时规则。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-02` [site/docs/contracts/kb-auth/contract.md](<../../contracts/kb-auth/contract.md#L49>) L49、219
- `existing` · `REPO_BASELINE`　`SRC-21` [site/kb-admin/admin.js](<../../../kb-admin/admin.js#L722>) L722、1913　/　`SRC-03` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L372>) L372、2483　/　`SRC-23` [site/kb-api/app/auth_store.py](<../../../kb-api/app/auth_store.py#L1059>) L1059　/　`SRC-26` [site/kb-api/app/test_runs.py](<../../../kb-api/app/test_runs.py#L283>) L283
- `planned` · `PLANNED`　本步拟交付“从有权查看的样本建立词库草稿”。

**业务定义**　真实来源以受控关系保留。公开给配置查看者的词条、发布说明、测试样例及操作日志不得复制用户身份、原整句或会话上下文。

**开发任务**

1. 从详情提供‘建立词库草稿’，选片段与目标、补适用范围及独立构造的正反例，保存后显示草稿修订。来源链接每次打开重新鉴权，标出样本当时所用历史规则。
2. 区分运营查证的误报和用户保留原词的单一动作。从样本提出的更改只形成草稿，回到原样本仍可核对原处置。

**范围边界**　不替用户修改决定，不自动将一次采用或保留转成全局规则，不复制生产全文作为公共反例。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 从已确认‘虫子皮肤多少钱’误报的样本提出排除条件，另写独立合成反例 | 新草稿有来源关系和可试跑规则，原样本处置保持当时事实。 | 后台-05、后台-08 |
| 异常 | 分别用仅有对话审计者、仅配置编辑者直接操作，再用无来源权限的配置查看者打开链接 | 只有同时满足所需权限者可从样本建草稿。只读者能看获准配置，不能还原原句。 | 后台-04 |
| 边界 | 从只点过‘按原句继续’的记录进入，检查公共草稿、发布说明与日志 | 只记录真实保留事实，不自动判误报。公共内容只有独立构造样例与获准的通用规则。 | 后台-05、后台-08 |

**完成标志与回传**　附双权限组合、来源关联及普通配置读者实际可见的样例。 所列断言全部取得证据后，在内嵌进度表回填 STEP-028、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-029"></a>

### [STEP-029] 复核各入口的权限裁剪与撤权后页面状态

**实施状态** `NOT_STARTED`　 **目标与输出** 使每个入口和直接服务调用只交付调用者有权看到的纠错事实与操作。

**输入**　网页入口权限、同一样本及多种角色的会话/执行/反馈/词库/设置/操作记录入口。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 191–193、206、215–220、254–264、341–342、354 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L191>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-08 | 保留可核对的决定、结构化读取和权限边界，落实会话数据生命周期 |
| 需求 | RQ-14 | 审计员按所选执行在同一页对照原句、绑定定稿及当次实际送检索文本 |
| 正文约束 | CSTR-06 | 用户提问、确认、重试和受理复核“知识问答”。管理网页、服务端操作及关联来源、原文和日志按各自权限读取 |
| 验收 | AC-17 | 明细、反馈、跨账号及撤权后不能取得纠错前原文 |
| 验收 | 后台-04 | 审计、明细、反馈汇总及配置各角色的正向读取、字段裁剪、业务对象与敏感读留痕 |

**前置依赖与核验**

- [STEP-005](#step-005)　主动试跑可检查三项权限和归属。
- [STEP-006](#step-006)　审阅发布使用实际服务端授权。
- [STEP-008](#step-008)　设置草稿与生效分权。
- [STEP-024](#step-024)　含原词后缀与业务正文分别读取。
- [STEP-027](#step-027)　审计详情和完整执行详情可以分别打开。
- [STEP-028](#step-028)　真实样本有受控来源关联。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-02` [site/docs/contracts/kb-auth/contract.md](<../../contracts/kb-auth/contract.md#L49>) L49、219
- `existing` · `REPO_BASELINE`　`SRC-03` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L372>) L372、1239、2483　/　`SRC-23` [site/kb-api/app/auth_store.py](<../../../kb-api/app/auth_store.py#L1059>) L1059　/　`SRC-21` [site/kb-admin/admin.js](<../../../kb-admin/admin.js#L235>) L235、1491、1913　/　`SRC-01` [site/feature-interaction/qa.js](<../../../feature-interaction/qa.js#L336>) L336、1500　/　`SRC-30` [site/kb-admin/tests/admin-contract.test.cjs](<../../../kb-admin/tests/admin-contract.test.cjs#L1>) L1
- `planned` · `PLANNED`　本步拟交付“复核各入口的权限裁剪与撤权后页面状态”。

**业务定义**　管理网页沿用进管理模块。查纠错事实需对话审计。完整执行需问答明细，操作记录需操作审计，彻底删除限超管。词库查看、编辑、主动试跑和发布按第 6.6 节的不同组合复核。

**开发任务**

1. 检查列表摘要/数量、自动派生的标题或摘要、反馈、问答明细、纠错提示后缀、配置草稿、试跑详情和来源链接。选择执行后审计员可在本页比较三文，无需附加问答明细权。
2. 在各页面和直接服务端操作分别复验当前权限、目标归属及来源存续。撤权时清除已渲染和缓存的受控原文，失权、删除、网络失败区分处理。只读打开不改变用户问答、词库、运行设置或发布等业务对象，不触发试跑或模型调用。获准读取受控正文时按既有机制尽力记录敏感访问。
3. 用同一条确有原句／定稿差异且有实际反馈的样本，在反馈汇总页、相应服务端响应、提示后缀和关联入口复核既有可见字段。打开关联的纠错详情时重新检查对话审计权限。

**范围边界**　原问答明细可按原权展示执行问句。不能由此额外取得受控原句、含原词提示或逐词决定。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 对已能进入后台的账号分别只授对话审计和只授问答明细，比较网页与直接读取 | 前者能在纠错详情对三文，打开完整执行另验明细。后者按原权限看执行问句，不能从筛选数、摘要、后缀、反馈或来源取到额外正文。 | 后台-04 |
| 异常 | 跨账号读或操作他人卡，已打开详情后撤去审计权，随后重开缓存或迟到返回 | 服务端不返回他人/已撤权事实，页面撤下旧原文，已知 ID 也不能重建。网络故障另报读取失败。 | AC-17、后台-04 |
| 边界 | 配置查看、编辑、试跑者、发布者及只具操作审计者分别打开页面／提交对应操作 | 角色只看到获准结果。试跑三权限且读测试明细校验归属，发布三权限。日志和来源分别鉴权。只读前后业务对象一致，试跑、发布和模型调用均为零。对获准的受控详情，审计服务正常时可按访问对象、操作者和时间查到留痕，日志不含完整问句。 | 后台-04 |
| 补充 | 用能进入管理站、仅具反馈汇总的账号读取样本的反馈列表、详情和相应服务端响应，并访问关联入口。再用仅具对话审计者打开同一输入。 | 反馈读者成功读到获准反馈和该入口原允许展示的业务内容。摘要、详情、后缀、关联跳转及响应均未额外带出纠错前原句或逐词决定。审计员在同一 input_id 确认实际差异及处置。 | 后台-04 |
| 补充 | 按 STEP-002、005 相同的修订及 run ID，从配置页面和直接读取入口复核只读者、两位试跑者和发布角色。 | 仅配置查看者可核规则与确切修订验证摘要，无保存控件，直接写入被拒。两位普通试跑者只可读本人的试跑详情，发布者可用获准的修订摘要。 | 后台-04 |

**完成标志与回传**　附页面可见结果与直接 API 的角色矩阵，覆盖错误、缓存及跳转。 附反馈读者正向读取、敏感读留痕与业务对象对账。所列断言全部取得证据后，在内嵌进度表回填 STEP-029、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-030"></a>

### [STEP-030] 彻底删除会话纠错正文及关联副本

**实施状态** `NOT_STARTED`　 **目标与输出** 沿用站点彻底删除契约，使会话原文与可还原正文的派生副本不可再读。

**输入**　超管明确的彻底删除操作、会话及其输入/事件/执行/快照/索引和带真实原文的关联对象。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 107、160–162、231、262–264、342–343、358 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L107>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-08 | 保留可核对的决定、结构化读取和权限边界，落实会话数据生命周期 |
| 需求 | RQ-15 | 取消、过期和定稿后放弃的输入随会话审计保留，直到彻底删除 |
| 正文约束 | CSTR-09 | 从样本建草稿时只引用受控来源，公共正反例独立构造 |
| 正文约束 | CSTR-11 | 清空或隐藏使该范围内旧卡与未受理恢复失效，授权审计保留事实。彻底删除先阻断读取、派发、回执和迟到写回，再清理可还原副本 |
| 验收 | AC-17 | 彻底删除及迟到回写均不能再提供原文 |
| 验收 | AC-18 | 三类未启动样本彻底删除后均不可读 |
| 验收 | 后台-08 | 连同问题／测试来源副本清理，通用规则不回填原句 |

**前置依赖与核验**

- [STEP-013](#step-013)　清空、隐藏与物理删除前的审计保留可区分，含消息序号始终为零的情况。
- [STEP-014](#step-014)　能以会话状态阻止尚未派发和迟到结果。
- [STEP-019](#step-019)　普通历史索引、回填及真实来源文本的读写点已列明。
- [STEP-028](#step-028)　样本引用、关联副本与独立合成规则可区分。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-02` [site/docs/contracts/kb-auth/contract.md](<../../contracts/kb-auth/contract.md#L230>) L230
- `existing` · `REPO_BASELINE`　`SRC-24` [site/kb-api/app/purge.py](<../../../kb-api/app/purge.py#L131>) L131、140　/　`SRC-03` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L1393>) L1393　/　`SRC-06` [site/kb-api/app/conv_store.py](<../../../kb-api/app/conv_store.py#L525>) L525　/　`SRC-05` [site/kb-api/app/msg_store.py](<../../../kb-api/app/msg_store.py#L351>) L351　/　`SRC-15` [site/kb-api/app/memory_index.py](<../../../kb-api/app/memory_index.py#L318>) L318　/　`SRC-25` [site/kb-api/app/issues.py](<../../../kb-api/app/issues.py#L360>) L360　/　`SRC-26` [site/kb-api/app/test_runs.py](<../../../kb-api/app/test_runs.py#L283>) L283
- `planned` · `PLANNED`　本步拟交付“彻底删除会话纠错正文及关联副本”。

**业务定义**　先阻断读取、派发、回执和迟到写回，再清理输入正文、候选、修订、快照、派生索引以及关联问题和测试样本的原文副本。清空与隐藏沿用保留语义。

**开发任务**

1. 把新增事实和全部持久化正文副本纳入既有删除流程。进程内恢复、补存、后台索引回填、详情缓存和测试来源读取均复核删除屏障。
2. 按实际结果记录操作状态。与原样本语言来源独立的通用规则保留其发布内容，不得由其还原被删的原句。开发验收只在隔离样本会话执行。

**范围边界**　不另设纠错记录到期清理。以现有在线存储和可还原副本为核验范围，备份按既有契约处理。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 沿用 STEP-013 的三条隔离记录，为实际关联的问题和测试副本补登稳定 ID。先对账清空或隐藏后的保留事实，再由超管彻底删除 | 使用 STEP-013 同一批 input_id、已有修订、执行集合及副本 ID。用户、审计与配置来源入口均不可读。逐存储核对原文、可还原候选／修订、快照、派生索引、带真实原文的问题和测试副本已删除或已清除该正文，隔离存储中无可还原内容。 | AC-17、AC-18 |
| 异常 | 构造派发、客户端回执、回答补存或索引回填迟到，另模拟部分清理失败 | 删除屏障阻止重新写入或恢复可读性。在一处可还原副本清理失败时，接口仍不可读，底层能查到该未清项，操作返回部分失败。成功与失败均按契约只留必要的最小审计记录。 | AC-17、后台-08 |
| 边界 | 来源既被样本草稿引用，又留下独立构造的通用规则。另以非超管请求彻底删除 | 非超管被拒。合法彻底删除后真实来源不可读，通用规则仍是独立内容且不能回填原句。 | AC-18、后台-08 |

**完成标志与回传**　附删除操作结果、各副本回读及迟到任务对账，注明使用的隔离会话。 附三组稳定标识、各受控存储删除前后核验和部分失败的对照结果。所列断言全部取得证据后，在内嵌进度表回填 STEP-030、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-031"></a>

### [STEP-031] 在操作记录中核对词库和设置变更

**实施状态** `NOT_STARTED`　 **目标与输出** 让有操作审计权限的人在现有操作记录页核对每项更改和实际结果。

**输入**　操作者、动作、时间或操作号，及已留存的词库编辑、试跑、发布、回退、设置操作结果。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 188–193、239–241、247–252、262、275–276 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L188>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-02 | 词库与匹配配置独立试跑、发布、回退，按实际版本检测 |
| 需求 | RQ-05 | 等待卡默认 8 小时，首次成功保存时冻结到期，支持本人跨设备恢复 |
| 正文约束 | CSTR-06 | 用户提问、确认、重试和受理复核“知识问答”。管理网页、服务端操作及关联来源、原文和日志按各自权限读取 |
| 正文约束 | CSTR-13 | 词库与运行设置的操作记录可核对身份、实际前后值、时间、结果和说明 |
| 验收 | 后台-06 | 按操作号核对发布、回退和责任人 |
| 验收 | 后台-07 | 设置生效动作与词库回退各自可审计 |

**前置依赖与核验**

- [STEP-002](#step-002)　草稿编辑产生可定位的修订。
- [STEP-005](#step-005)　试跑结果可定位到修订和操作者。
- [STEP-007](#step-007)　发布与回退各有操作身份及版本。
- [STEP-008](#step-008)　开关和时长有独立草稿、生效值及操作号。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-02` [site/docs/contracts/kb-auth/contract.md](<../../contracts/kb-auth/contract.md#L219>) L219　/　`CON-03` [site/docs/design/kb-admin-ui/INDEX.md](<../kb-admin-ui/INDEX.md#L38>) L38
- `existing` · `REPO_BASELINE`　`SRC-21` [site/kb-admin/admin.js](<../../../kb-admin/admin.js#L3195>) L3195　/　`SRC-23` [site/kb-api/app/auth_store.py](<../../../kb-api/app/auth_store.py#L386>) L386、958　/　`SRC-03` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L1585>) L1585　/　`SRC-22` [site/kb-api/app/listing.py](<../../../kb-api/app/listing.py#L93>) L93
- `planned` · `PLANNED`　本步拟交付“在操作记录中核对词库和设置变更”。

**业务定义**　运行事件和配置操作分属不同事实。写操作含对象、动作、前后版本或值、操作者、时间、结果及说明。来源实体和受控原句另受权限限制。

**开发任务**

1. 补齐现有操作记录的所需筛选，包括按时间筛选。服务端分页，读真实操作时间。支持按操作号回查未知结果，区分成功、失败与待核对。
2. 词库编辑、试跑、发布、回退及设置操作用真实身份和修订串起。操作说明与来源各自鉴权，避免复制完整问句。

**范围边界**　不为本期增加卡片率或采用率仪表盘。日志查阅不触发规则或运行设置生效。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 按操作者、动作、时间及操作号检索一次发布和一次回退，再查一次试跑 | 可定位各自对象、前后版本、操作人、说明与真实结果。重复提交只有同一操作结果。 | 后台-06 |
| 异常 | 模拟保存失败、生效失败、响应丢失或无操作审计权直接请求日志 | 如实显示失败或待核对，可按原操作号查询。无权者不能打开记录，日志不带用户整句。 | 后台-06、后台-07 |
| 边界 | 先改等待时长再回退词库，分别查看动作与时间 | 可以逐项看到时长前后值及适用时间，独立回退只出现词库版本变化。 | 后台-07 |

**完成标志与回传**　附同一操作号的页面与服务端对照、按时间筛选、设置和词库的独立日志。 所列断言全部取得证据后，在内嵌进度表回填 STEP-031、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-032"></a>

### [STEP-032] 沿真实问答入口验收 VIP8 首问与 VIP9 追问

**实施状态** `NOT_STARTED`　 **目标与输出** 以同一条真实问答链证明首轮纠错、业务证据核验与下一轮语义承接一致。

**输入**　经授权的验收环境、真实前后台入口、固定资料、同一会话/输入/执行标识以及对应的可观察调用记录。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 280–304、317–322、328–329、339–340 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L280>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-07 | 核心纠错案例从首次提问、决定、异常恢复接到普通追问及事后更正 |
| 需求 | RQ-11 | 首发词库按本文已列业务词与场景验收，其他词后续运营补充 |
| 正文约束 | CSTR-05 | 按本轮知识证据回答金额，保留业务不确定性 |
| 正文约束 | CSTR-14 | 同一批输入联查用户所见、下游实收、后台事实，测试与真实执行分域 |
| 正文约束 | CSTR-15 | 输入纠错、检索改写和回答证据修复按同一修订与执行分别对账 |
| 交付约束 | DOC-01 | 问答及管理功能验收后同步实际改变的所属正式契约及必要导航 |
| 验收 | AC-03 | 用户首轮看到的实际纠错结果与后台对应 |
| 验收 | AC-04 | 预览前后正式调用和业务路由次数 |
| 验收 | AC-14 | 普通追问用本轮 VIP9 证据 |
| 验收 | AC-15 | 在固定业务资料下准确陈述金额及缺口 |

**前置依赖与核验**

- [STEP-004](#step-004)　固定首发样例和业务资料版本。
- [STEP-017](#step-017)　H5 的真实入口和正式问答流已接通。
- [STEP-019](#step-019)　可读取本轮有效历史、引用及采用回答。
- [STEP-022](#step-022)　真实检索前已核实片段保留约束。
- [STEP-024](#step-024)　可以比对用户实际看到的纠错说明。
- [STEP-027](#step-027)　可按同一输入和所选执行查三种文字及结果。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-04` [site/core-docs/prd/design/vip/brief/current.md](<../../../core-docs/prd/design/vip/brief/current.md#L65>) L65、216　/　`CON-05` [site/core-docs/prd/design/recharge/brief/current.md](<../../../core-docs/prd/design/recharge/brief/current.md#L68>) L68、141　/　`CON-06` [site/core-docs/prd/design/merchant/brief/current.md](<../../../core-docs/prd/design/merchant/brief/current.md#L63>) L63　/　`CON-07` [site/core-docs/prd/design/coupon/brief/current.md](<../../../core-docs/prd/design/coupon/brief/current.md#L31>) L31
- `existing` · `REPO_BASELINE`　`SRC-01` [site/feature-interaction/qa.js](<../../../feature-interaction/qa.js#L1500>) L1500　/　`SRC-02` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L3907>) L3907、4451　/　`SRC-19` [site/kb-api/app/pipeline.py](<../../../kb-api/app/pipeline.py#L318>) L318、395　/　`SRC-20` [site/kb-api/app/evidence.py](<../../../kb-api/app/evidence.py#L276>) L276　/　`SRC-31` [site/feature-interaction/tests/qa-browser-acceptance.cjs](<../../../feature-interaction/tests/qa-browser-acceptance.cjs#L1>) L1、7
- `existing` · `CONTRACT`　`CON-01` [site/docs/contracts/kb-qa/contract.md](<../../contracts/kb-qa/contract.md#L87>)，§4 问答入口、§9 消息和执行及首次上下文条款。
- `existing` · `REPO_BASELINE`　`SRC-02` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L4600>)，知识回答的证据核验、一次修复及复查记录。
- `planned` · `PLANNED`　本步拟交付“沿真实问答入口验收 VIP8 首问与 VIP9 追问”。

**业务定义**　固定资料下仅能说明符合规则的充值每 200 金币计 1 点 VIP 财富值。VIP8/9 门槛和完整美元充值档位须取当次资料。缺失时明确说明。

**开发任务**

1. 先问‘VIP等级8级需要虫子多少美金’，预览时核对零调用，选择充值、确认，核对 Router 一次知识查询及 VIP/充值实际检索，再问‘那9级呢’。逐轮关联 H5、实送文本、业务证据、后台记录。
2. 补测正常和券名自动纠错。将判断绑定到固定资料，区分真实入口证据与隔离匹配器断言。涉及实际问答服务时使用该环境已获授权的数据范围。
3. 在真实 VIP8／VIP9 主链路以外，另设可重复的受控样例，核对输入纠错、实际检索改写及回答证据修复三类事实。
4. 问答行为完成验收后，在 [site/docs/contracts/kb-qa/contract.md](<../../contracts/kb-qa/contract.md>) 同步已验证的纠错前置、原子受理／恢复、旧 H5 与旧消息兼容，以及消息、修订和执行关联。标注真实符号和对应验收证据。

**范围边界**　不补造金额。自然语言查询纠错历史不作为真实用户端验收项目。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 在真实问答入口完成 VIP8 首问、用户确认，再问‘那9级呢’ | 首问按充值/美元查 VIP8，追问按 VIP9 重新取证。原话回看仍是‘虫子’。在固定资料缺档时说明缺口。 | AC-04、AC-14、AC-15 |
| 异常 | 资料中同时出现首充礼包 0.99 美元、币商转账展示汇率 0.000952 美元/金币及靓号档位 | 不跨业务换算 VIP8，绝不产出由这些数值推算的伪确定美元金额。 | AC-15 |
| 边界 | 分别检查预览阶段、确认后的首个 Router 调用、已审核券名自动修正和无错问法 | 预览各正式副作用为零。确认后只有一次业务分类。自动例提示完整生效问句，正常例无额外纠错模型调用，后台与 H5 对应。 | AC-03、AC-04 |
| 补充 | 另取隔离输入确认定稿，令其知识答复初检失败、在已有预算内修复后复查。以同一 input_revision_id 和 exec_id 由同时具备对话审计和问答明细的账号在纠错详情及完整执行明细逐项对账。 | 可分别指出用户采纳的词、实际送入检索的改写、证据检查／修复和最终交付及采用的回答版本。该受控样例在同一证据范围内实际修复一次并通过复查，最多修复一次。输入修订、用户决定和词库操作没有增加。证据注明受控样例，与上方真实工作台结果分别登记。 | CSTR-15 |
| 补充 | 从本步已通过的问答场景打开所属正式契约，核对受理、兼容和读回的实际条款。 | 契约可定位已验证行为、真实接口或符号与证据。计划中尚未实现的接口继续留在设计稿。 | DOC-01 |

**完成标志与回传**　附两轮页面、执行标识、实际模型/检索输入、来源小节与输出对账，标明环境和资料版本。 回传问答契约实际修改的小节和对应证据。所列断言全部取得证据后，在内嵌进度表回填 STEP-032、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="step-033"></a>

### [STEP-033] 联验从误报样本到新规则生效的运营闭环

**实施状态** `NOT_STARTED`　 **目标与输出** 让运营从一条真实入口产生的受控误报追到规则修订，再用新旧样本验证生效和删除边界。

**输入**　隔离验收账号与会话、预置可重现误报的测试版本、独立构造的正反例、授权编辑/发布/审计角色。

**来源映射**　`existing` · `PRD` · `PRD-01`　[PRD 第 228–241、247–252、317–322、355–358 行](<Hayyo-知识问答输入纠错与后台溯源方案-v1.3-管理后台补充版.md#L228>)。

| 类型 | ID | 本步依据或负责的通过条件 |
|---|---|---|
| 需求 | RQ-02 | 词库与匹配配置独立试跑、发布、回退，按实际版本检测 |
| 需求 | RQ-05 | 等待卡默认 8 小时，首次成功保存时冻结到期，支持本人跨设备恢复 |
| 需求 | RQ-08 | 保留可核对的决定、结构化读取和权限边界，落实会话数据生命周期 |
| 需求 | RQ-15 | 取消、过期和定稿后放弃的输入随会话审计保留，直到彻底删除 |
| 正文约束 | CSTR-09 | 从样本建草稿时只引用受控来源，公共正反例独立构造 |
| 正文约束 | CSTR-14 | 同一批输入联查用户所见、下游实收、后台事实，测试与真实执行分域 |
| 交付约束 | DOC-01 | 问答及管理功能验收后同步实际改变的所属正式契约及必要导航 |
| 验收 | 后台-06 | 回退后以新输入及旧卡核对两个版本域 |
| 验收 | 后台-07 | 按两张卡的首次保存时间验证原 8 小时和新时长，回退后各自截止及设置可对账 |
| 验收 | 后台-08 | 复核误报、发布排除、旧事实保留、清空与彻底删除 |

**前置依赖与核验**

- [STEP-007](#step-007)　词库可独立回退，并可按原词库版本查旧快照。
- [STEP-009](#step-009)　开关、健康/备用/无快照有独立实测结果。
- [STEP-011](#step-011)　旧卡保存时的到期和版本可按原输入核对。
- [STEP-017](#step-017)　有真实前台入口可生成新的受控输入。
- [STEP-028](#step-028)　能从受控问题建立含独立正反例的草稿。
- [STEP-029](#step-029)　已核对编辑、试跑、发布和审计各自的权限。
- [STEP-030](#step-030)　隔离会话能执行彻底删除并验证副本。
- [STEP-031](#step-031)　可按操作号核对责任人、版本与实际结果。

**参考路径与符号**

- `existing` · `CONTRACT`　`CON-02` [site/docs/contracts/kb-auth/contract.md](<../../contracts/kb-auth/contract.md#L219>) L219、230、236
- `existing` · `REPO_BASELINE`　`SRC-21` [site/kb-admin/admin.js](<../../../kb-admin/admin.js#L722>) L722、1913、3195　/　`SRC-01` [site/feature-interaction/qa.js](<../../../feature-interaction/qa.js#L1500>) L1500　/　`SRC-02` [site/kb-api/app/main.py](<../../../kb-api/app/main.py#L3486>) L3486　/　`SRC-08` [site/kb-api/app/config_store.py](<../../../kb-api/app/config_store.py#L417>) L417、541　/　`SRC-24` [site/kb-api/app/purge.py](<../../../kb-api/app/purge.py#L131>) L131　/　`SRC-30` [site/kb-admin/tests/admin-contract.test.cjs](<../../../kb-admin/tests/admin-contract.test.cjs#L1>) L1
- `existing` · `CONTRACT`　`CON-08` [site/docs/contracts/INDEX.md](<../../contracts/INDEX.md#L1>)，问答、登录与权限等正式契约入口。
- `planned` · `PLANNED`　本步拟交付“联验从误报样本到新规则生效的运营闭环”。

**业务定义**　首发健康规则本应放行‘虫子皮肤多少钱’。误报起点在隔离的历史或特制词库构造，勿将健康首发配置的失败写作通过。

**开发任务**

1. 从样本详情核对实际命中、建草稿、补字面义排除、试跑确切修订、由有权者发布并从前台另发新题。用同一组身份对照旧样本、当前新输入、操作号和用例结果。
2. 在隔离环境另改问答参数、变更设置并单独回退词库，对照旧卡与新输入。结合所选会话的清空及彻底删除复核真实来源和关联副本。生产词库与用户生产数据无须参与验收。
3. 恢复检测后用确定会出歧义卡的问题生成第二张真实卡，核对两张卡各自的首次成功等待保存时间和生效时长。
4. 管理行为完成验收后在 [site/docs/contracts/kb-auth/contract.md](<../../contracts/kb-auth/contract.md>) 同步实际审计读取、权限组合、词库及设置独立生效、删除边界。核对 [site/docs/contracts/INDEX.md](<../../contracts/INDEX.md>) 中问答与管理契约导航，必要的变更指向已验证条款。

**范围边界**　本步联合验收已实现的流程，按实测结果同步管理契约和导航。样本运营判断不回写旧用户决定。

**测试与验收**

| 场景 | 输入或操作 | 可观察的通过条件 | 验收 ID |
|---|---|---|---|
| 正常 | 从受控误报建排除条件，独立样例试跑并发布，另发同类新题再回看旧样本 | 新题按新规则放行，旧样本的提议和实际处置不变，整条操作可追溯。 | 后台-08 |
| 异常 | 对验收会话先清空再彻底删除，并重新打开来源链接和已关联样本副本 | 清空后有权审计能查。彻底删除后不能读取原文和副本，独立例句/通用规则不能回填原文。 | 后台-08 |
| 边界 | 先建默认 8 小时卡，另使新时长生效、关闭再恢复检测。在另一隔离会话发送同类歧义问句取得第二张卡，另改问答参数并只回退词库，再用新输入核对 | 按两个不同 input_id 查服务器首次成功保存等待的时刻。旧卡截止＝其保存时刻＋8 小时，新卡截止＝其保存时刻＋实测生效的新时长。回退后两卡各自原截止与冻结候选不变，新检测实用回退词库，开关、时长及问答包维持各自生效值。操作人、版本和未发布草稿可对账。 | 后台-06、后台-07 |
| 补充 | 从完成的管理场景核对审计读取、权限、独立发布／回退、运行设置与彻底删除，再从正式契约目录打开对应条款。 | 管理契约与已验行为、权限和真实符号相符，问答与管理条款均能从现有目录定位。在回传中列出实际修改路径、小节及其验收证据。 | DOC-01 |

**完成标志与回传**　附样本、词库修订、操作号、新输入、旧卡及删除结果的完整对应关系。 回传管理契约与目录定位，以及两张真实卡的保存时刻和截止读数。所列断言全部取得证据后，在内嵌进度表回填 STEP-033、状态、环境与证据、实改文件、来源变化及依赖已满足的后续 STEP。

<a id="check"></a>

## 文档核对与阶段结果

| 校验对象 | 本次核对结果 |
|---|---|
| 需求、约束与排期 | 15 / 15 项有效 RQ 有直接负责的 STEP。RQ-09 独列延期。15 项正文约束、1 项用户决定和 2 项交付约束均可追溯到来源与负责步骤。 |
| 验收映射 | 18 / 18 组端到端、8 / 8 组管理站专项均映射到相应子断言。各组的直接责任步骤均有对应场景及可观察结果。 |
| 结构与依赖 | 33 / 33 个 STEP 均有唯一目标、输入、输出、来源、前置核验、开发边界、正常/异常/边界验收及完成回传。依赖均指向存在的 STEP，可以按依赖拓扑排序。 |
| 来源与命名 | 引用已区分 existing 与 planned。已读文件附来源 ID、定位与 SHA-256 摘要。本文首个 H1 与文件名一致。 |
| 实施与验证 | 2026-11-28 已完成 33 / 33。逐步实施、运行环境与 M8 最终验收见[进度记录](#step-index)。 |

### 非阻断风险

- 管理站脚本、界面约定和管理站测试带有与基线提交不同的工作树改动。已绑定本次实际文件摘要。涉及对应入口时比对摘要，保留并行改动，只复核受影响的选择状态、角色控制或分页。[管理站导航](<../../../kb-admin/admin.js#L235>) · [管理站工作区](<../kb-admin-ui/INDEX.md#L38>) · [管理站回归](<../../../kb-admin/tests/admin-contract.test.cjs#L1>)。
- 旧 H5 的非成功 HTTP 响应只显示状态码，发送与重新生成的错误渲染也有不同分支。STEP-017 须保留旧静态页实测两种写操作可见的升级文字，并核对刷新前后的输入身份。[旧页 HTTP 处理](<../../../feature-interaction/qa.js#L1176>) · [旧页流事件反馈](<../../../feature-interaction/qa.js#L1335>)。

**阶段结果** `PASS_WITH_RISKS`。全文复审通过，文档状态为 `STEPS_VERIFIED`。实施结算见[进度记录](#step-index)，M8 已于 2026-11-28 关闭。
