# STEP-CHK-03 任务复核增量

状态：STEP-CHK-03 已验证，正式契约未整合。沿用 task-prep-v2，增加显式 `answer_groups` 顶层必需数组（无整体约束时空）。组有 `group_id(A数字)`、至少两个实际 `task_ids`、`policy=all_ready`、`source(kind=current_input/carry,quote)`。原文来源和任务存在必须校验，不扫描约束词表猜组。

`settle` 每次复核引用／环，共享gap双向关联取已声明关系的并集；必要未解决gap阻塞对应任务，resolved恢复该对象状态，再沿依赖和整体组计算最大可执行集合。知识未知不生成用户条件gap。原有八类check不扩展。

服务端执行事实 `delivered_task_ids` 只允许在可靠的原任务承接身份下提供；不从目标相似度或模型建议推断已经交付。返回 `will_execute`、`execute_task_ids` 和 `blocking_group_ids`。已经交付且未重开的任务仍可满足依赖，但不再次执行；只读旧日志不能补造这些事实。实际历史／更正绑定由04接入，最终事实由07保存。

`reopen_task_gaps` 只重开显式更正任务的关联缺口，保留其他已解决缺口与独立交付事实；对象更正识别仍在原TaskPrep调用内完成。未引入任务引擎、知识判定或新增模型调用。

进度及验收只维护在 steps-verified.md §7。
