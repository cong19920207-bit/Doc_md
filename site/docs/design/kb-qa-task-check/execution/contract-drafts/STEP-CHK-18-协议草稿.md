# STEP-CHK-18 实际验收发现的输入补充

状态：实现及局部验证已有证据；STEP18/M5未通过，正式契约未整合。

`RecallWorkflow._messages` 在既有 L1 正文后补充服务端确实提供的 `round_id`、`assistant_msg_id`、`exec_id`，按原 L1 回合序号对应。缺字段时不补造；没有实际身份表时，构造的请求消息与补充前逐字相同。显示序号不是可调用的实际 round_id。指定旧版仍需用实际回合与版本读取，不能把 L1 当前版本消息身份当成指定旧版本身份。

本增量只补足实际模型输入，未改变 Prompt/Schema、显式 message_ids 交接、严格来源及原文范围校验、预算、工具、权限或持久化合同。已读到原文不自动算已交接：R4三次 H06 中两次读成功后仍重复 read，有限无进展出口保留真实未完成原因，不能凭此宣称 CHK-AC05 正常项已满足。

实现：`site/kb-api/app/recall.py`。本次来源摘要 `68f7a0782830caefd3890b9131e96e53799519b78ff8c6e4a57b0db66768c58c`；补充前摘要 `fc40e3220312bd661039ceca8bd478f7f07d7933019d1b8812867278e91aaef0`。两项专用测试及83项相关回归、20文件435项后端回归通过；真实模型55个有可读L1的输入各3次另验，其他85个输入复用条件证明见 M5/Recall身份输入-源码与复用条件.json。

R5仅为待授权、未外发的精确候选，不属于已验收运行包。唯一进度仍为 `steps-verified.md §7`；不得用本草稿表示正式契约或生产已生效。

## 2026-10-12：单独授权的 Evidence Check 本地提示与修正输入补充

本补充实际已部署到本地 Docker，不是 R7 候选发布或 STEP18 语义验收通过。Check 默认文本及其草稿增加来源身份核对：同一 E 块的 `path/chunk_id/heading` 只用于来源定位，正文业务规则仍只能从该块知识原文取得；有非空 heading 时，不能用正文末尾其他节标题替代。允许忠实标题简称/概括，不要求补标题；缺 heading 不猜测标题。答案引用错配属于 issue，不使 conflict 自动为 true。

`build_repair_messages` 与既有 Check 共用 `_evidence_text(..., with_block_metadata=True)`：保留相同 E 编号、path、chunk_id、原文和片段标识，增加 JSON 转义后的 heading 及对应 E 的正文开始/结束边界，避免修正时丢失判定来源。Check JSON Schema、`parse_check`、温度及单次修正约束不变；未新增 API、存储字段或权限。

244 项本地相关验证及运行文本选择已核对，模型语义尚未复验，M5 仍 BLOCKED。部署、草稿保留及实际生效身份以 `steps-verified.md §7` 本地优化条目和 `execution/evidence/M5/Evidence-Check-20261012-本地更新结算.json` 为准，不将历史 R7 输出重标为通过。

## 2026-10-12：单独授权的 conflict 条件字段修复

本次将 `conflict` 改为有条件必需：`check_status/issues` 必需；`pass` 必须提供布尔 conflict；合法 `fail` 且 issues 有效时可以省略未完成判断的 conflict，后端保留为 `null`（未报告），不得推定为 false。模型明确返回 null/字符串等仍属非法；问题数组、证据编号、摘录及 status/issues 一致性校验保持。有效 fail 沿既有一次修正和严格复查流程，不直接交付失败草稿。Prompt 与代码同步，Runtime 使用 `check-v2`，旧记录不迁移；无需新增 API、SQL 字段或权限。

已部署本地 Docker，Check 草稿修订 10→11，其他字段及生效包参数保留；本期正式契约仅同步 §10.3 的必要条件字段增量。相关本地 213 项通过，另 1 条历史任务名称断言在更新前实际 Docker 源码同样失败，未改动；排除该条后为 213 passed/1 deselected。B05 同一标题错配样本真实 Check 连续 3/3 通过，其中第 2/3 次实际省略 conflict 后正常解析为未报告。真实修正整链路、其他门禁和 420 未执行，不代表 STEP18/M5 或整期契约整合完成。以 `steps-verified.md §7` 最新条目和 `execution/evidence/M5/Evidence-Check-20261012-conflict修复结算.json` 为当前增量证据；上段“尚未复验/协议不变”为前一次部署时历史。

## 2026-10-12：单独授权的 Markdown 定位容错与判定 Prompt 收敛

仅 `parse_check` 中answer_span定位增加成对加粗、斜体、行内代码的格式等价唯一匹配；输出恢复为真实连续原文。直接摘录/空摘录兼容，数值、否定、单位、正文标点及语义关系不模糊匹配；删除线/链接目标、未闭合标记保持，歧义仍拒绝。状态、issues/evidence_ids/reason、conflict规则及check-v2/JSON协议不变，不依据reason关键词自动删除实质问题。Check默认文本集中重写实质判定与摘录段，来源标题核对仍保留。实际部署及真实三类各3次结算以steps-verified.md §7最新条目为准；不是整期契约整合或M5通过。

## 2026-10-12：统一最小修复的来源与系统范围输入

经用户批准，TaskPrep在当前默认上保留完整角色×问点，补齐事实后的规则判断用查询/解释；来源quote用短连续原句。Check集中判定成立问题，允许忠实局部列举、明确否定、对照及有依据的未知说明。全部JSON输出模板和解析器保持，模型效果由固定9类各3次实测证明，不以文本改动宣称通过。

`evidence_items`保留已有feature_id，Check/Repair的来源行增加JSON转义后的feature_id，未知为空、不从path推导。两者另收到服务端同一KNOWLEDGE_VERSION_NOTE及本轮证据数量/已有功能来源，标为仅来源身份与系统范围；块正文、E编号不变，不以元数据或系统说明补业务规则。仅补已有运行事实，不增加API/SQL或Check输出字段、不改变修正/预算守卫。必要输入说明同步正式契约§10.3，不代表M5或整期契约整合完成。
