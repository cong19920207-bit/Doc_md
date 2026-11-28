# STEP-CHK-08 请求观察协议增量

状态：G02已实际探测闭合，采集正常/异常/边界已验证，正式契约待M5整合。

内部llm_usage观察上下文只采集ModelClients实际chat/completions HTTP尝试，不改变rewrite字符串/stream_chat正文迭代接口。每次已派发请求独立request_id；thinking兼容400回退保持原一次次数并产生两个请求身份。派发前缺Key无记录。普通和流式均采供应商prompt_tokens/completion_tokens/total_tokens，映射input/output/total；未知为null且标原因，禁止估算或推算total。真实0保留。缓存/推理分项单列，不能二次加入总量。

记录请求/响应模型、provider、供应商请求ID、普通/流式、状态/错误、开始结束时间；不记录密钥/请求正文/供应商私有推理。HTTP失败响应先采usage再报错；流式每帧先处理模型与usage，含无正文统计帧；取消/超时/迭代关闭保留已有量，未知原因明确。每个尝试结束通知一次，回调失败不掩盖模型正文/异常。09负责真实任务/步骤/执行/受理配置归属及持久化。

G02证据：evidence/M3/STEP-08-实际网关探测.json，已配置官方DeepSeek返回普通/流式三项8/1/9，流式统计帧has_content=false且DONE=true。受控响应验证终帧/异常/回退边界；真实探测不推定业务链路通过。
