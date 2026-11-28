# STEP-CHK-16 协议增量

定稿：2026-10-10。范围为隔离测试事实、可读结果与比较，发布资格由17负责。

- `TestLogs`复用源执行字段；`execution_facts`持久化隔离执行的`round_id/task_check/llm_requests/config_binding`。请求账`domain=test`，具有独立执行、逻辑回合、输入消息身份；生产统计不消费此域。职责测试的TaskPrep初判不补造最终交付。
- `TestBook.start`仍异步202受理，受理快照含精确配置/修订/材料/选定来源/时间基准。进程内部事实回调在请求返回、终态和中断时原子保存；回调不可由客户端传入。超时、取消、重启保留已取得的请求事实与未知覆盖，不重放。事实落盘失败不能通过发布断言。
- `GET /api/kb/admin/test-runs/{id}`增加服务端`actual_usage`与七组`view`，旧记录不回填。`POST .../{id}/cancel`沿用调试三项权限、本人/超级管理员及来源读取权限，记录`test_cancel`审计；已终态返回`cancel_requested=false`，不修改原结果。
- 原来源撤销屏障覆盖输入/输出/步骤/渲染/执行事实的全部受管副本；在途返回不得恢复被撤销内容。隔离Memory只消费获权选定副本，不写生产消息/Runtime/Memory。
- `usage.calls/estimated_tokens`继续约束原有限预算，供应商实际三项token独立从请求账汇总；embedding/rerank仅工具次数。模拟依赖标记不能满足真实关键测试。
- `compare`分别返回`same_input/same_source/same_time_base/same_materials/same_config`，左右各有实际用量与精确配置；页面不相加比较值，旧异步响应不得覆盖新目标或工作区。部分回答标签读取已保存`biz_result=partial`。
- 数字校验只剔除当前生成证据中真实、完整匹配且含字母的chunk身份；伪造更长身份及正文业务数字继续校验，纯数字身份不能隐藏数字主张。此项修复实际隔离链路将出处ID数字误当业务数字的问题。

证据：M4下16真实隔离测试、出处修复前失败/RED/GREEN、198项相关回归、8项部分保存/来源撤销断言、取消API权限断言、20项前端及真实浏览器报告。真实外部4组运行共8次LLM请求，仅职责Prompt与公开合成材料，生产运行包未激活。
