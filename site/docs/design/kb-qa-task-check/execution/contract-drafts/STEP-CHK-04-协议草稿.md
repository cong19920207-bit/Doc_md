# STEP-CHK-04 历史绑定增量

状态：STEP-CHK-04 已验证，正式契约未整合。历史要求新增必需required_scope(full/fragment)，默认完整目标；只有用户明确指定旧原文片段且task.target.text保留当前指定原话才允许fragment。只读取到片段时标partial，不把片段当已满足完整目标。服务端引用可带同历史回合原问句的实际ID和有范围的短原文。历史要求增加服务端`gap_id`和`resolution(status,reason,references)`，与初始模型声明分开。引用保留实际message_id／round_id／exec_id／version_no、原文text、full/fragment及range/total_chars；每次绑定重新核对本人当前会话、清空／隐藏、提问快照边界和实际内容，不用旧回答作知识证据。

L1／合法承接已读对象有服务端身份；目标准确且已经读到才直接绑定。仅有线索不能自动取最近回答；未知目标使用原有限Recall与同执行预算。Recall交接针对新版历史要求必须声明实际已读message_ids，满足目标身份／类别，不能用round_id代替选定版本。一个回合读取多个版本时保留各消息，不互相覆盖。多候选明确澄清；失败／关闭／预算限制保持真实未完成原因，独立任务继续。

find_carry增加准确选定message_id入口及有限版本身份／原文选项。selected_carry只对已实际绑定且属于同一承接逻辑回合的旧澄清／部分交付版本切换承接执行事实，不改默认采用版本，不新增TaskPrep调用，不以语义相似度猜承接。

进度只维护在steps-verified.md §7；07保存最终事实，06统一有效输入，真实模型／页面验收仍由18负责。

Recall read可指定round_id+version_no；缺版本拒绝，不回退当前版。与message_id同时提供时必须指向同一实际版本。源码及受控回归292通过；真实模型／SQL／页面仍未验收。
