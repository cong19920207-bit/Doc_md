# STEP-CHK-07 最小任务事实增量

状态：源码、受控编排及独立真实SQL验证完成；正式契约未整合。G05承载定稿为qa_rounds.task_check JSON NULL，沿LogStore Runtime白名单／解码／ensure_runtime_columns及init.sql新库DDL；旧行NULL保持未知。schema为task-check-v1，区分initial原Router／原TaskPrep、changes确定性复核及final终态。只保留短目标／约束／原因摘要、task／gap／依赖／整体组、来源声明和真实消息／执行／版本／原文范围，原文正文及私有长推理不进入本字段或L1。

final分别记录最终就绪范围、实际进入消费者的范围、交付／未完成、停止原因、知识链路使用及消息／Runtime保存状态。失败／未检查通过不把就绪等同已交付。初判字段不被最终事实覆盖。final与终态同句UPDATE；最终UPDATE失败仍partial，不以insert成功宣称全部事实已保存。执行详情与历史正文继续各自鉴权；11扩展可读展示。

验证只使用任务独立临时MySQL容器／测试库，不更改现有业务数据卷；真实SQL生产LogStore路径验证新建库、旧库补列、重读、终态保存及失败覆盖限制。当前进度仅steps-verified.md §7。
