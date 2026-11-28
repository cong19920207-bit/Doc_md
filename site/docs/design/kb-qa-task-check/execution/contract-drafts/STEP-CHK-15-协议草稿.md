# STEP-CHK-15 Prompt/解析器兼容增量

状态：已验证增量；正式契约待M5。

新增`prompt-protocol-bundle-v1`：受影响task_prep/rewrite/recall Schema、effective-input/history-binding/task-check/llm-requests消费者身份、最终职责Prompt SHA与可选旧包来源身份。记录的是精确声明，不把静态配套当模型语义或发布资格。

`build_candidate`只处理副本；保留定制原正文，受影响旧结构追加完整现行结构协议；其他已注册正文原样冻结。无草稿/历史定制的当前真实pkg-base已通过运行进程HTTP与配置文件盘点。未加载迁移、未改运行包、未一律拒绝所有旧包。旧执行NULL及旧绑定不回填。

支持完整结构模板的草稿保存时冻结全部已接入职责文本；有限静态保存仍不等于完整输出Schema校验。发布前核对协议/文本/消费者精确对应，缺当前受影响模板或声明失配拒绝；实际输出继续走严格解析器，真实关键用例由16/17判定。回退同样走候选及原门禁，不绕权限/预算/原子保存。Generate完整槽位仍未接入。

受理config_binding仅在受理配置已有protocol_bundle时附其SHA；不从当前配置补历史身份。在途快照独立，刷新重新受理。候选产物见M4证据；8项专用测试及102项相关回归，受控正常/异常/边界不替代真实模型验收。

R2 补充：真实历史关键用例发现保留的旧 Recall 默认仅按回合/下一条读取并用 round_ids 交接。现保留旧正文并追加现行完整 Recall 模板：指定 message_id 或 round_id + version_no 时按 around/count=1 读取选定版本，不能自动取最新；handoff 用 message_ids 对应实际读取正文。R1/R2 候选分别保留，真实五类关键用例在 R2 均通过，15 原兼容路径专用测试更新为9项。

STEP18 R7 本地候选补充：保留 R6 全部 TaskPrep 原文，仅追加公开合成成对例子；其余8个注册槽位及 Generate 正文逐字不变，协议 Schema/消费者版本、预算与模型参数不变，候选独立冻结为 `isolated-local-r7`，没有保存成运行草稿或发布。Check 输入保留 c_gen 既有 heading（缺失为空，不从正文猜），在原文前后标出对应 E 编号的正文开始/结束；完整正文、来源身份与哈希不变，内部含下一节标题也不删改。元数据只改变 Check/复查的证据表示，Repair 输入原样，Check/Repair 的 system Prompt、0.0温度、最多一次修正及严格解析守卫不变。新输入不能复用原 R6 模型结果证明 R7 通过。这里只同步输入表示和候选身份，不新增正式契约版本、不授予发布资格。
