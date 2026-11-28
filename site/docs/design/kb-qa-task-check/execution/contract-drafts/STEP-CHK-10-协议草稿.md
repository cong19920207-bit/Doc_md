# STEP-CHK-10 授权同口径用量查询增量

状态：对应G05/G06查询载体已核实定稿，已验证；正式契约待M5。

沿现有rounds和概览/会话入口增量：GET /api/kb/rounds/usage为新增只读查询（问答明细权限），支持原问句logical_round_id、会话conv_id、时间since/until、截止cutoff及已有执行筛选；GET /rounds/{exec_id}增加actual_usage。后续12～14消费该同口径数据。生产SQL同一筛选读取来源qa_rounds，包含失败/取消/无保存Assistant执行，不以版本列表或当前采用版本作为分母。实际删除屏障排除已purged会话；隐藏/清空保留管理审计读取，与用户有效Memory分开。

返回同截止范围的source_exec_ids/request_ids、各调用步骤/任务/归属/actual三项/已知缺失、执行汇总与已知小计/完整性。按稳定request_id去重共享引用；不同真实请求ID即使输入相同也各计一次。冲突身份/归属不得冒充可靠量。每字段独立已知计数，无可靠值为null，真实0保持0；total仅累加供应商total，禁止input+output推算。缓存、估算及其它工具单位不加入actual三项；调用次数沿原统计另列。

读失败明确503，不当空。domain=prod只读生产来源，测试域沿已有隔离test_run入口/权限（16接入实际记录），误置test请求载体不流入生产用量。查询不触发模型或恢复；下钻执行重新检查问答明细，历史正文仍对话审计。概览只返回聚合、不在数据概览权限下泄露正文；展示接入待14。
