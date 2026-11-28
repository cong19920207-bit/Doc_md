# STEP-CHK-09 调用归属与受理身份增量

状态：G05增量定稿且已验证；正式契约待M5。

qa_rounds新增config_package_id（nullable VARCHAR64）、config_binding（nullable JSON）、llm_requests（nullable JSON）；LogStore白名单、初始写入、JSON读写、新DDL与旧卷补列相同。旧NULL保持未记录，不用当前包补旧执行。

config_binding在受理配置快照上计算实际整包SHA、包ID/候选修订、各实际Prompt SHA和解析器Schema身份，不存正文。llm_requests为llm-requests-v1、数据域production/test、稳定exec/conv/logical_round/user_msg身份、观察范围/完整性及真实请求集合。每次08回调按request_id幂等保存，记录step_id/stage/任务集合/共享范围；router和任务准备为本执行共享准备，成功解析后关联实际初始任务集合。生成/检查/修正仅关联各次真正消费的有效集合；Recall按实际gap关联。没有请求不伪造调用。刷新新exec，内部重试/400回退同exec、不同request_id。

已知请求每次结束立即持久更新，终态与状态同句保存；失败/取消/总截止已得事实保留，若终态保存失败数据库已有快照标partial，不宣称完整。句读与旧记录按存储事实重开。新事实嵌入源qa_rounds，实际删除随源行删；保存回调重查既有is_purged屏障，关闭后晚到回调不写，UPDATE-only不复活已删除源行。隔离测试复制随现有受管副本撤销/删除规则，16接入测试域载体。

不改变消息、用户Memory、权限、预算、保留期限或现有统计资格。10负责授权查询/对象去重汇总。
