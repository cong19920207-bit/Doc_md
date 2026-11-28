# STEP-CHK-02 任务准备协议增量

状态：G05 本步字段定稿，STEP-CHK-02 已验证；正式契约未整合。来源：已确认 CHK-F01～03/08、CHK-AC01～03/07/12。位置：`tasks.py`、`settings.py`，沿用一次 TaskPrep 请求，不增模型职责或预算。

- 顶层必需 `schema_version = task-prep-v2`、`tasks`、`excluded`、`information_gaps`、`response_constraint`、`history_requirements`；旧结构缺字段或旧版本按系统异常拒绝，不能补成无依赖。
- 每个任务保留现有 ID/goal/mode/check，`scope/constraints/depends_on/gap_ids` 必须显式提供（可空）；新增必需 `history_requirement_ids` 和 `target`。target 有 `kind/text/history_requirement_id`，kind 为 `none/current_input/history_answer/history_clarification`。核验任务不能使用 none；当前目标有明确 text，无历史引用；历史目标有对应历史要求，正文身份待04实际绑定。
- `history_requirements` 每项有 `requirement_id(H数字)`、`task_ids`、`purpose`（continuation/deduplicate/verification/reference/comparison）、`required`、`source(kind=current_input/carry, quote)`、`target`。source.quote 必须是对应当前原句／合法承接内容的连续原文片段，current_input 目标 text 必须来自当前原句；来源声明与实际输入不符报 history_source_unproven／current_target_unproven。source 必须有非空原始依据，不接受 model_advice 作为历史来源；普通表达要求留在已有 response_constraint/constraints，不创建历史要求。
- 历史 target 包含 `kind(answer/clarification)`、`clue` 及可空 `message_id/exec_id/round_id/version_no`；至少有线索或实际身份，版本号为正整数且不能是布尔值。这些是待实际回源的声明，不能因字段合法就证明历史对象或语义依赖成立。
- 任务/历史要求双向关联、目标类别/要求匹配、ID存在/无重复及任务依赖无环必须校验。结构非法整体报 task_prep_invalid；ready 与必要未解决gap的可解释状态矛盾由03复核。
- 原字段和控制原则兼容；新增输出不会把用户历史指令当业务命令。02不定位历史正文，不更换运行包；旧持久化Prompt迁移/回退在15处理，04/06/07依次消费和持久化本协议增量。

验收记录只维护在 `../steps-verified.md §7`。单位/受控模型证明协议与一次调用，不代替M5真实模型和页面取证。

STEP18 R7 本地候选输入补充（用户批准；真实模型未验证）：L1 turn 将已选 assistant 的实际 `version_no/is_current` 原值交给 TaskPrep 身份表，缺失为 `null`，不猜版本1或已采用。常规 L1 仍只选当前完整回答；刷新仍按原 `l1_msg_ids` 读回选定消息，不以最新版本补位。快照读回的采用标识来自消息当前存储值，不回填快照当时的采用状态。原10回合/5000历史token选择和摘要字段保持。TaskPrep 输出 Schema、来源连续引用及历史身份匹配守卫未变。R7 仅独立候选追加角色省略承接、补齐事实查询/明确当前说法核验的成对例子；默认模板未升级、运行配置未激活。精确候选、实际输入重建与验证见 `../evidence/M5/STEP-18-R7-本地候选验证.json`。
