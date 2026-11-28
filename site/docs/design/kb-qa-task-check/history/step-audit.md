# step-audit

## 1. 当前结论与授权边界

- 审查/修复日期：2026-10-09（Asia/Shanghai）。当前模式：`standalone / review-repair`。
- 当前结果：**`PASS_WITH_RISKS`**；STEP文档权威状态：**`STEPS_VERIFIED`**。已生成[steps-verified.md](../steps-verified.md)，作为当前STEP及后续进度来源。
- r1完整复审覆盖原始PRD、18个STEP、必要契约与当前代码事实；3项P2 `DETERMINISTIC_DOC_ERROR`均复审通过。没有未决产品语义或新的修复义务。九维中8项PASS，技术债N/A，证据见§3。
- `USER_DECISION UD-20261009-REPAIR`：用户在初审后明确“确定修复”，授权范围为SDR-20261009-01～03；用户没有授权业务实施或生产发布。r1由step-doc-review主审唯一写入，三个代理全程只读；原稿[steps-draft.md](steps-draft.md)、PRD与业务源码保持只读，执行进度仍0/18 `NOT_STARTED`。
- 初审历史：`review-only → FAILED_VALIDATION / REPAIR_REQUIRED`；当时修复授权为空，未生成候选或权威版。此历史保留在首次发现、初审矩阵和Diff，不能误作当前阻断。当前授权已覆盖三项局部文档修复，无需重复确认。

`STEPS_VERIFIED`只验证有工程停止门的STEP定义，不表示G01～G06已闭合、代码已实施或功能验收通过。实际网关、运行包、材料与验收环境仍须在对应步骤核查；本阶段停止于文档签发，不自动进入实施计划、代码或发布。

## 2. 来源快照与效力

事实顺序按`USER_DECISION → PRD → CONTRACT → REPO_BASELINE`处理。本轮已有产品决定以S01的已确认台账为依据，未将派生STEP或代码现状变成新需求。本轮没有业务`RUNTIME`证据。

- 首次来源登记时间：2026-10-09T10:58:03.797181+08:00；初审末次复核：2026-10-09T11:06:17+08:00；r1修复前复核：2026-10-09T11:26:02+08:00；签发前末次复核：2026-10-09T11:36:23+08:00。
- 当前源码HEAD：`6a0b41be61faf54ed66e372bd4017c2eadbda841`，与原草稿一致；工作区既有未提交改动保留。
- 核心来源共34项（原STEP＋原文列出的33项定向来源）。没有扫描全仓作为证据。所有摘要在末次复核中与登记时一致。
- `source_digest = a8467fc58f0de102a367d7d9354ff5003b65f884ffe75eb93554741329fe345f`。算法：按下表顺序拼接`source_id + TAB + 绝对路径 + TAB + sha256 + LF`，UTF-8编码后计算SHA-256。
- r1完整复审输入：[steps-candidate-r1.md](steps-candidate-r1.md)，`candidate_sha256 = b38c35db8001c57e61499477ecaefed6692b104189f7865b281c3e123e4ec785`；保留其`STEP_REVIEW_READY`交接状态作为只读修复快照，不维护并行进度。
- 签发产物：[steps-verified.md](../steps-verified.md)，`verified_sha256 = 6dd65f17d6cd7679e59dbeb5bd29b8f3c48b1143b810d50bc610acee3ceaaae5`；签发仅更新文档身份/阶段状态/进度来源/复审结论，业务目标、职责、依赖与验收主体等同已复审候选。原STEP和PRD摘要均未变化。
- 初审audit快照SHA：`b6fe1944cafbdded8e5bc58cce766ede1e9249760399837b035ac5ed22d5c21b`；初审内容按本文件内部历史保留，不新增第二当前审计记录。
- S38原入口为`site/kb-api/.venv/bin/python`；下表记录解析符号链接后的真实二进制，仅核对存在、可执行属性与摘要，没有启动它。

| source_id | 本轮实际使用来源 | SHA-256 |
| --- | --- | --- |
| STEP_ORIGINAL | [site/docs/design/kb-qa-task-check/steps-draft.md](/Users/umark/Desktop/lxm-tm/Doc_md/site/docs/design/kb-qa-task-check/history/steps-draft.md) | `44d3c7358a9f12ac3d4238ea25ff04e93920d31b7e29015b283dcbb2a233b2a3` |
| S01 | [site/docs/design/kb-qa-task-check/PRD-知识问答任务与依赖检查-v1.md](/Users/umark/Desktop/lxm-tm/Doc_md/site/docs/design/kb-qa-task-check/PRD-知识问答任务与依赖检查-v1.md) | `3b881f10d1322bd5e744fa32e7437d1c10db7a6ea82e735cbef2e710139a4de0` |
| S02 | [site/docs/contracts/kb-qa/contract.md](/Users/umark/Desktop/lxm-tm/Doc_md/site/docs/contracts/kb-qa/contract.md) | `86a1213582789955d9aa3b28d15e4aa5fa9f8987b20998200c0b225a7643142c` |
| S03 | [site/docs/contracts/kb-auth/contract.md](/Users/umark/Desktop/lxm-tm/Doc_md/site/docs/contracts/kb-auth/contract.md) | `b67bb564a7abe188659c72a0d01e84d75ab6f9af26107a7207311351468fb14f` |
| S04 | [site/docs/design/kb-qa-multdesign/PRD-知识问答多轮对话编排-Phase1-v1.10.md](/Users/umark/Desktop/lxm-tm/Doc_md/site/docs/design/kb-qa-multdesign/PRD-知识问答多轮对话编排-Phase1-v1.10.md) | `9394c15e3303567cea45371046284581f1f5939824ba16579a32c8b9951bdfa9` |
| S05 | [site/docs/design/kb-qa-multdesign/steps-verified.md](/Users/umark/Desktop/lxm-tm/Doc_md/site/docs/design/kb-qa-multdesign/steps-verified.md) | `a79901b1d7c02a8991b13626b0ac94c2610faada2a1c003b5c1d78303b7643ab` |
| S06 | [site/docs/design/kb-admin-ui/INDEX.md](/Users/umark/Desktop/lxm-tm/Doc_md/site/docs/design/kb-admin-ui/INDEX.md) | `60e4cd641045b154e96a72b0f1d80ec8d4ad26f7741dc58a1fcf8a1a449a1115` |
| S10 | [site/kb-api/app/tasks.py](/Users/umark/Desktop/lxm-tm/Doc_md/site/kb-api/app/tasks.py) | `72fdd3cc20eaebee2c6590bfe57c8f5211817c7507a8dd17c46dd1a11ef8d83b` |
| S11 | [site/kb-api/app/recall.py](/Users/umark/Desktop/lxm-tm/Doc_md/site/kb-api/app/recall.py) | `33aecdc8578a0998da15566b18dc192f1a5d4a9c44b2bb8e3e5560737d4103ca` |
| S12 | [site/kb-api/app/pipeline.py](/Users/umark/Desktop/lxm-tm/Doc_md/site/kb-api/app/pipeline.py) | `dee6cd38bb165486d56f167ebd7b00865ebcb2adf02ae72821ef4526b1408469` |
| S13 | [site/kb-api/app/main.py](/Users/umark/Desktop/lxm-tm/Doc_md/site/kb-api/app/main.py) | `e6f080af7b76c3bc6084d08de9b315e2590e693fadaaea17f735761184a17119` |
| S14 | [site/kb-api/app/prompts.py](/Users/umark/Desktop/lxm-tm/Doc_md/site/kb-api/app/prompts.py) | `b29a39f3a8436abee2519d30abd33220aa7c16d2f2f6ae5cc0c9f2b556ae17b1` |
| S15 | [site/kb-api/app/settings.py](/Users/umark/Desktop/lxm-tm/Doc_md/site/kb-api/app/settings.py) | `d6e695e60283ff67a5f80ecc28affb8e223d4b0e759da2f2c030f6864140e0cd` |
| S16 | [site/kb-api/app/models_ext.py](/Users/umark/Desktop/lxm-tm/Doc_md/site/kb-api/app/models_ext.py) | `630bad02f3bf80ec77f439515fb2e3132902f31236f8c38df1d5d8b0e6bcdc16` |
| S17 | [site/kb-api/app/logs.py](/Users/umark/Desktop/lxm-tm/Doc_md/site/kb-api/app/logs.py) | `398121a79dffd41ebad136938ad0041e9e7d61a43ccd19e35dcd8a6179e281fc` |
| S18 | [site/kb-api/sql/init.sql](/Users/umark/Desktop/lxm-tm/Doc_md/site/kb-api/sql/init.sql) | `05c9f6c319b94f6fcb8818bcfae958bf079f055b78c07d36e4674fdd943d961b` |
| S19 | [site/kb-api/app/exec_view.py](/Users/umark/Desktop/lxm-tm/Doc_md/site/kb-api/app/exec_view.py) | `d627f1f75143c7fd4057a62dc854028ec5daeb645204db1a9139d1bda835b05f` |
| S20 | [site/kb-api/app/overview.py](/Users/umark/Desktop/lxm-tm/Doc_md/site/kb-api/app/overview.py) | `ac7fe0f1f967f16699c1bcb137647ed5bab700ee271c90f76d23e58ff9e414e9` |
| S21 | [site/kb-api/app/config_store.py](/Users/umark/Desktop/lxm-tm/Doc_md/site/kb-api/app/config_store.py) | `279e88d9c38c1cb59df8d4fe0bfe418cc689dcb690b4b5b8fe696dbce9db0b28` |
| S22 | [site/kb-api/app/admin_test_runtime.py](/Users/umark/Desktop/lxm-tm/Doc_md/site/kb-api/app/admin_test_runtime.py) | `401ea347ff3c41df299e3810647cc5e536ef9843df96ad7b2a618fb2d6023a5e` |
| S23 | [site/kb-api/app/test_runs.py](/Users/umark/Desktop/lxm-tm/Doc_md/site/kb-api/app/test_runs.py) | `aa7a9864360c108b02c8e4450ec4906632f73dd8711fd871b60026edd7761cd5` |
| S24 | [site/kb-api/app/purge.py](/Users/umark/Desktop/lxm-tm/Doc_md/site/kb-api/app/purge.py) | `66d4470b19cc2708112968c25af331746b981b3651de4e8550686560e27d93a0` |
| S25 | [site/kb-admin/admin.js](/Users/umark/Desktop/lxm-tm/Doc_md/site/kb-admin/admin.js) | `9d45deadf7d16c88a9bb8df3b943fd1e571aaf9f173469bf25a253d91dbfe73c` |
| S30 | [site/kb-api/tests/test_m5_orchestration.py](/Users/umark/Desktop/lxm-tm/Doc_md/site/kb-api/tests/test_m5_orchestration.py) | `5a6154950dadf48ffe1ecca8b3c2154fa0439e7e12a2c902f522075b09b62e40` |
| S31 | [site/kb-api/tests/test_m6_memory.py](/Users/umark/Desktop/lxm-tm/Doc_md/site/kb-api/tests/test_m6_memory.py) | `f09bbfaa286299d15d9372bcbe1a511475127d70278d9a99f8d1b62ea0c47ed8` |
| S32 | [site/kb-api/tests/test_m8_rest.py](/Users/umark/Desktop/lxm-tm/Doc_md/site/kb-api/tests/test_m8_rest.py) | `34af92ac131f9b16e71fe4d177e12e3e42098715bcf8a2b9138a507709011c0b` |
| S33 | [site/kb-api/tests/test_m8_config.py](/Users/umark/Desktop/lxm-tm/Doc_md/site/kb-api/tests/test_m8_config.py) | `e6540ff7d9008155c689794a9a4244e07e44a7af98c6fbf8231d2d7ef45292b9` |
| S34 | [site/kb-api/tests/test_m7_purge.py](/Users/umark/Desktop/lxm-tm/Doc_md/site/kb-api/tests/test_m7_purge.py) | `714f412f399a82032573516f6ac346d033b0df53fb4690edfb8b82c2984b0d9e` |
| S35 | [site/kb-api/tests/test_admin_review_regressions.py](/Users/umark/Desktop/lxm-tm/Doc_md/site/kb-api/tests/test_admin_review_regressions.py) | `392b78c963fbe40ca76e508c671545f9c13113b58dd2df20fed09f106b7fb63b` |
| S36 | [site/kb-admin/tests/admin-contract.test.cjs](/Users/umark/Desktop/lxm-tm/Doc_md/site/kb-admin/tests/admin-contract.test.cjs) | `a79852b40335945e27ef3dd807486f7f6fe134db412e6b9bae97f11cf47833a6` |
| S37 | [site/kb-api/pytest.ini](/Users/umark/Desktop/lxm-tm/Doc_md/site/kb-api/pytest.ini) | `b160d82f7811555051f8966d8e02750a985227c1d022208c784e606946f2eada` |
| S38 | [/Library/Developer/CommandLineTools/Library/Frameworks/Python3.framework/Versions/3.9/bin/python3.9](/Library/Developer/CommandLineTools/Library/Frameworks/Python3.framework/Versions/3.9/bin/python3.9) | `4b42b1a117605cafc8607b67b0892a609c2cd125012dd56288abeed8c89cdfb1` |
| S40 | [site/docs/backlog/条目/2026-10-08-任务与依赖语义纠偏.md](/Users/umark/Desktop/lxm-tm/Doc_md/site/docs/backlog/条目/2026-10-08-任务与依赖语义纠偏.md) | `ea1fa11d99080b7c3d10093aec00687c0fa9ec5dee0152f4e18eca2dfe5b0f1d` |
| S41 | [site/docs/backlog/条目/2026-10-08-问答实际用量与流程追踪.md](/Users/umark/Desktop/lxm-tm/Doc_md/site/docs/backlog/条目/2026-10-08-问答实际用量与流程追踪.md) | `df1e7acbbd70f2ea357e2a25383e5702e377d4c52e13bc30250e704710dd79db` |

S01为本期权威PRD（含完整后台基线）；S02/S03/S06为必要契约与页面规范，S04为继承的编排PRD。S05只证明旧责任矩阵和历史验证边界，不继承历史完成状态。S10～S38为静态`REPO_BASELINE`；S40/S41仅佐证S01已明确的延期／升格记录，不单独创造修复义务。源码、网关或包清单发生变化时须重核最早受影响部分。

## 3. 九维完整审查

“首次审查/原稿复核”为初审历史，均发现三项问题；“r1完整复审”为授权修复后从原始PRD及同一核心来源检查完整候选，包含三路独立只读核查和主审全量集合/边界核对，不只看Diff。状态仅评价STEP文档，不表示功能运行通过。

| 维度 | 首次审查 | 原稿复核 | r1完整复审 | 证据与判断 |
| --- | --- | --- | --- | --- |
| 1. 幻觉 | PASS | PASS | PASS | 新协议/载体/迁移/查询仍PLANNED，工程门UNVERIFIED；没有新字段/API名、错误码、预算或业务完成声明。新增反例为原CHK-AC17/20/25直接断言；14仅标AC20/25，不暗增AC17主责。 |
| 2. 遗漏 | FAIL | FAIL | PASS | 专题RQ/F/G/D、25条AC、B/H适用材料及全部继承基线有处置；13/14新增用量链及18补齐加载、分别失败提示、部分覆盖和返回状态，03解决；排除项/未编号限制/文档回传保留。 |
| 3. 冲突 | PASS | PASS | PASS | 原始PRD/CONTRACT支持真实对象对账和新增入口状态；未改变产品、安全/权限、数据域/生命周期或业务恢复语义；全后台外部责任保留，代码缺口未创造本批义务。 |
| 4. 清晰度 | FAIL | FAIL | PASS | 01五条既有责任同步；10/14明定冻结验收输入、稳定ID/元组及反例；13/14/18有具体状态和返回字段；候选/签发/工程门/业务进度明确区分。 |
| 5. 依赖 | PASS | PASS | PASS | 总览、逐STEP、进度三表同为18节点/35条直接边，未知前置0、环0，与原稿完全一致；01/18材料分工及15→16→17候选包/精确测试门禁闭合，不强加01→15循环。 |
| 6. 可测性 | FAIL | FAIL | PASS | 每步正常/异常/边界和完成标志保留；10/14/18先比较对象集合/多重集再逐项归属/usage/未知与小计，错身份同总量反例必须失败；13/14/18完整客户端只读链可取证。02/03解决；这些是验收定义，尚未运行。 |
| 7. 覆盖率 | FAIL | FAIL | PASS | 正向/逐STEP/进度148条追踪边集合差均为空，较原稿仅增加批准的5条展示边；25条AC子句角色一致，ADM-T01～101主责完整无重复，T102～111折叠别名、H16延期。 |
| 8. 技术债 | N/A | N/A | N/A | PRD和STEP无TD-*，没有逐TD来源对象；PRD §12.7未编号限制与范围外问题处置仍在遗漏/覆盖核对中保留，未将代码缺口自行升级为本批技术债。 |
| 9. 代码事实 | PASS | PASS | PASS | 34核心来源签发前SHA一致；existing路径/符号/测试定义/命令入口及生产读写、网关消费缺口、配置/删除屏障和现有后台入口已真实读取。新增usage路由未冒充existing；G门不等于运行支持。 |

## 4. 本轮不可变发现与修复契约

### SDR-20261009-01 — 同一责任在三个覆盖视图中失配

| 字段组 | 内容 |
| --- | --- |
| ID | `SDR-20261009-01`，本轮固定。 |
| 证据 | `PRD` S01 §5.3 RQ-08、§8.1/8.4验收材料、§4.1/12.6最小事实；`REPO_BASELINE`原STEP §2.1 RQ-08（当前L96）、§2.2 CSTR-01/03（L145/147），与09/10/12来源表（L1076～1078/L1160～1161/L1314～1315）、11来源表（L1240～1243）、18来源表及§7进度（L1915～1918/L1924）对比。来源SHA见§2对应S01/STEP_ORIGINAL。 |
| 类型与理由 | `DETERMINISTIC_DOC_ERROR`；P2；`obligation_source=PRD`；`scope_class=CURRENT_BATCH_TRACEABILITY`。共有5条已声明责任未同步：RQ-08缺09/10/12，CSTR-03缺11，CSTR-01缺18。相应行为已在正文承担，是追踪展示错误，不能报为新功能遗漏。 |
| 目标与边界 | 唯一目标：在对应逐STEP来源映射及§7需求／验收约束列补齐这5条既有关系，并核对受影响自检表述。允许仅同步ID及准确子句；禁止改需求、验收语义、职责边界、依赖、进度状态，禁止覆盖原STEP。属于局部元数据同步，不需拆分STEP或重建责任关系。 |
| 责任与授权 | `repair_owner=step-doc-review`；当前授权：**已获**，UD-20261009-REPAIR“确定修复”覆盖01～03。r1候选/签发/audit由主审唯一写入，三个核查代理全程只读；初审授权为空。 |
| 验证 | 将三个视图规范化成`(有效ID, STEP, 责任子句/角色)`集合：RQ-08应一致为08/09/10/12/13/14/16，CSTR-03为07/11，CSTR-01材料与取证责任为01/18；正反向集合差异为空，不能删正向责任掩盖差异。全局约束CSTR-02/04/05不要求在每步机械重复。 |
| 状态 | **复审通过**；历史：初审待修复→r1已执行待复审→完整复审通过。五条边三视图差异为空，证据见§8/9。 |

反证已检查：09/10/12已有采集保存／查询／展示行为，11已有正文独立鉴权与不存私有推理约束，18验收表已列CSTR-01（当前L1881）。所以答案唯一是同步展示，不是增加产品范围。

### SDR-20261009-02 — 用量数值相等不能证明下钻对象一致

| 字段组 | 内容 |
| --- | --- |
| ID | `SDR-20261009-02`，本轮固定。 |
| 证据 | `PRD` S01 CHK-AC17/20/25（§8.5/8.6）、§14.11.6（当前L1295～1299）；原STEP-CHK-10正常验收（L1214）“调用明细等于相应已知小计”，14开发/验收（L1512/L1520～1522）主要要求数字及同条件一致，18联合入口取证（L1872/L1883）没有补对象身份对账。S01及STEP摘要见§2。 |
| 类型与理由 | `DETERMINISTIC_DOC_ERROR`；P2；`obligation_source=PRD`；`scope_class=CURRENT_BATCH_ACCEPTANCE`。09/12保存真实身份的要求不能替代10/14查询与下钻结果的直接断言。相同数量／token总量仍可能来自错归属、替换、漏记或重复对象。 |
| 目标与边界 | 唯一目标：仅在10/14直接验收及18联合取证中，规定同一冻结fixture/输入快照、授权范围、数据域、时间、筛选与截止下，先比较预期与实际执行/真实请求稳定ID集合及必要多重集，再逐项比较usage、缺失状态与小计；共享引用只计一次，实际重发分别保留。没有稳定ID时比较相关可见字段元组多重集。禁止指定新字段/API名、生产快照事务机制、新模型请求或数值门槛。 |
| 责任与授权 | `repair_owner=step-doc-review`；当前授权：**已获**，UD-20261009-REPAIR覆盖本项；初审授权为空。无需用户选择新的产品语义。 |
| 验证 | 正常样本的对象集合、重复次数、执行/步骤归属、实际已知值及未知覆盖全部一致；加入“数量和token总量相同但请求身份被替换”的反例必须失败；共享重复、真实重发、失败/取消/无保存版本执行漏计都应被直接断言识别。 |
| 状态 | **复审通过**；历史：初审待修复→r1已执行待复审→完整复审通过。10/14直接验收及18联合取证已具备身份反例和逐项判据；未运行这些业务断言，证据见§8。 |

反证已检查：S03 §10.1已有稳定时间＋id分页、data_cutoff；S01 §14.11.6允许真实数据变化时显示刷新时间差。这些都不能替代冻结验收输入下的对象级比较，也不要求新增生产快照机制。

### SDR-20261009-03 — 新用量下钻缺少失败返回与状态保持验收

| 字段组 | 内容 |
| --- | --- |
| ID | `SDR-20261009-03`，本轮固定。 |
| 证据 | `PRD` S01 §14.3.3（当前L772）要求目标删除/无权/旧关联不可靠/无数据分别提示，§14.5.1（L818/822）与ADM-T91（L1897）要求加载、真空、异常、部分覆盖及返回筛选保留。原STEP §3.4受影响T91行（L357）只概括删除/安全/鉴权；13任务与验收（L1433～1446）、14（L1509～1522）、18入口取证（L1872）未把新增链的客户端失败与返回状态写成具体断言。来源SHA见§2 S01/STEP_ORIGINAL。 |
| 类型与理由 | `DETERMINISTIC_DOC_ERROR`；P2；`obligation_source=PRD`；`scope_class=IN_SCOPE_AFFECTED_BASELINE`。服务端权限、读失败不当空及同口径下钻已有部分覆盖，缺的是本期新增跨页链的直接客户端反馈与返回状态验收；不是要求补齐全部旧后台。 |
| 目标与边界 | 唯一目标：补13/14新增用量入口及18联合验收的“入口→用户动作→客户端加载状态→只读请求→服务结果→分别提示→返回原列表”断言；返回保持原数据域、时间、筛选、游标/窗口及目标问句或选定版本。允许复用既有页面规则与提示组织；禁止换相似记录顶替、请求模型、重放业务、新增业务恢复/自动重试，禁止扩修无关历史T91或全后台。 |
| 责任与授权 | `repair_owner=step-doc-review`；当前授权：**已获**，UD-20261009-REPAIR覆盖本项；初审授权为空。产品预期由原PRD唯一限定。 |
| 验证 | 分别设置读取失败、目标无权、目标删除、无数据、关联不可靠和部分覆盖：页面提示可区分，失败不当空，加载不误报结束；返回后原条件/目标选择保持，重新读取仍沿原口径并复核目标权，全程无额外LLM请求或业务重放。 |
| 状态 | **复审通过**；历史：初审待修复→r1已执行待复审→完整复审通过。13/14/18具备各失败输入、客户端反馈、原状态保持及再次只读鉴权的判据；未运行浏览器验收，证据见§8。 |

反证已检查：S06 §3/4已有返回概览恢复滚动、块内加载失败规则；S25现有pageOverview/openOverviewQa是既有反馈/执行路径，不能证明尚未新增的用量下钻链满足这些断言。S06 §1明确无权“不请求、不渲染”，因此14“仅授权可见入口”有独立UI契约支持，未从服务端403擅自推导按钮隐藏。

## 5. 唯一规范化覆盖视图

下表是本审计唯一覆盖视图。简写01～18均指`STEP-CHK-xx`；同一验收按可独立子句拆分责任，18只承担最终取证。重复引用折叠为同一`(命名空间, ID, 子句, 角色, STEP)`关系；源编号／模块编号不混入需求集合。

范围表达式已展开核对：13行专题RQ（12确认＋RQ-07延期）、10功能、6目标、7决定、25条专题AC、101条旧后台详细验收；ADM-T102～111折叠别名，H16过滤为延期，ADM-C01～03保留为无独立语义的继承组。原后台和Phase1责任取S05现行可定位矩阵，不据历史DONE推定完成。

| 有效 ID／组（范围已展开核对） | 规范化处置／责任 | 权威定位与当前差异 |
| --- | --- | --- |
| RQ-01 | STEP-CHK-02 | S01 §5.3 |
| RQ-02 | STEP-CHK-01、STEP-CHK-18 | S01 §5.3 |
| RQ-03 | STEP-CHK-18 | S01 §5.3 |
| RQ-03.1 | STEP-CHK-18 | S01 §5.3 |
| RQ-03.2 | STEP-CHK-01、STEP-CHK-18 | S01 §5.3 |
| RQ-03.3 | STEP-CHK-18 | S01 §5.3 |
| RQ-04 | STEP-CHK-09、STEP-CHK-15、STEP-CHK-17 | S01 §5.3 |
| RQ-05 | STEP-CHK-18 | S01 §5.3 |
| RQ-06 | STEP-CHK-03、STEP-CHK-04 | S01 §5.3 |
| RQ-07 | 本期无实施 STEP | S01 §5.3 |
| RQ-08 | STEP-CHK-08、STEP-CHK-09、STEP-CHK-10、STEP-CHK-12、STEP-CHK-13、STEP-CHK-14、STEP-CHK-16 | S01 §5.3；r1逐STEP/进度09/10/12已同步，当前集合一致 |
| RQ-08.1 | STEP-CHK-09、STEP-CHK-12 | S01 §5.3 |
| RQ-09 | STEP-CHK-18 | S01 §5.3 |
| CHK-F01 | STEP-CHK-02、STEP-CHK-07、STEP-CHK-11 | S01 §6.1 |
| CHK-F02 | STEP-CHK-02、STEP-CHK-06 | S01 §6.1 |
| CHK-F03 | STEP-CHK-02、STEP-CHK-04、STEP-CHK-06 | S01 §6.1 |
| CHK-F04 | STEP-CHK-03、STEP-CHK-07、STEP-CHK-11 | S01 §6.1 |
| CHK-F05 | STEP-CHK-04 | S01 §6.1 |
| CHK-F06 | STEP-CHK-03、STEP-CHK-05 | S01 §6.1 |
| CHK-F07 | STEP-CHK-05、STEP-CHK-06、STEP-CHK-07、STEP-CHK-11、STEP-CHK-15、STEP-CHK-17 | S01 §6.1 |
| CHK-F08 | STEP-CHK-02、STEP-CHK-03、STEP-CHK-05、STEP-CHK-15 | S01 §6.1 |
| CHK-F09 | STEP-CHK-08、STEP-CHK-09、STEP-CHK-10、STEP-CHK-16 | S01 §6.1 |
| CHK-F10 | STEP-CHK-10、STEP-CHK-12、STEP-CHK-13、STEP-CHK-14、STEP-CHK-16 | S01 §6.1 |
| CHK-G01 | STEP-CHK-02、STEP-CHK-06、STEP-CHK-18 | S01 §1.1 |
| CHK-G02 | STEP-CHK-04、STEP-CHK-06、STEP-CHK-18 | S01 §1.1 |
| CHK-G03 | STEP-CHK-02、STEP-CHK-04、STEP-CHK-06、STEP-CHK-18 | S01 §1.1 |
| CHK-G04 | STEP-CHK-03、STEP-CHK-05、STEP-CHK-06、STEP-CHK-18 | S01 §1.1 |
| CHK-G05 | STEP-CHK-01、STEP-CHK-18 | S01 §1.1 |
| CHK-G06 | STEP-CHK-08、STEP-CHK-09、STEP-CHK-10、STEP-CHK-12、STEP-CHK-13、STEP-CHK-14、STEP-CHK-16、STEP-CHK-18 | S01 §1.1 |
| CHK-D01 | STEP-CHK-18 | S01 §5.2 |
| CHK-D02 | STEP-CHK-02、STEP-CHK-06 | S01 §5.2 |
| CHK-D03 | STEP-CHK-03、STEP-CHK-05、STEP-CHK-06 | S01 §5.2 |
| CHK-D04 | STEP-CHK-02 | S01 §5.2 |
| CHK-D05 | STEP-CHK-01、STEP-CHK-18 | S01 §5.2 |
| CHK-D06 | STEP-CHK-07、STEP-CHK-09、STEP-CHK-15 | S01 §5.2 |
| CHK-D07 | STEP-CHK-08、STEP-CHK-09、STEP-CHK-10、STEP-CHK-12、STEP-CHK-13、STEP-CHK-14、STEP-CHK-16 | S01 §5.2 |
| CHK-Q01 | 已由RQ-01确认；02落实无新增纠偏边界；S40后续记录，无H16必测 | S01 §9.3 |
| CHK-Q02 | 已由RQ-02/03确认；01材料准备、18验收取证 | S01 §9.3 |
| CHK-Q03 | 继承最小事实，无新增产品ID；07存储、11可读详情 | S01 §9.3 |
| CHK-Q04 | 已由RQ-04确认；09绑定事实、15成套兼容、17原门禁 | S01 §9.3 |
| CSTR-01 | STEP-CHK-01、STEP-CHK-18 | 原 STEP §2.2 所列 PRD／CONTRACT 约束；r1的18来源/进度已同步验收约束 |
| CSTR-02 | 全部STEP的动作边界；不是新增功能 | 原 STEP §2.2 所列 PRD／CONTRACT 约束 |
| CSTR-03 | STEP-CHK-07、STEP-CHK-11 | 原 STEP §2.2 所列 PRD／CONTRACT 约束；r1的11来源/进度已同步约束 |
| CSTR-04 | STEP-CHK-04、STEP-CHK-05、STEP-CHK-06、STEP-CHK-08、STEP-CHK-16、STEP-CHK-18 | 原 STEP §2.2 所列 PRD／CONTRACT 约束 |
| CSTR-05 | 原STEP外部责任；本批受影响子句见§3 | 原 STEP §2.2 所列 PRD／CONTRACT 约束 |
| CHK-AC01 | STEP-CHK-02：准备阶段完整新问题不要求旧回答；STEP-CHK-06：完整新问题进入正确知识链路；18仅最终取证 | S01 §8.2／8.5／8.6；正向、逐STEP、进度集合一致 |
| CHK-AC02 | STEP-CHK-02：本轮表达约束保留；STEP-CHK-06：当前表达约束送达；18仅最终取证 | S01 §8.2／8.5／8.6；正向、逐STEP、进度集合一致 |
| CHK-AC03 | STEP-CHK-02：普通模型建议不增历史前提；18仅最终取证 | S01 §8.2／8.5／8.6；正向、逐STEP、进度集合一致 |
| CHK-AC04 | STEP-CHK-04：历史去重定位正确原文；STEP-CHK-06：正确历史原文及约束到生成；18仅最终取证 | S01 §8.2／8.5／8.6；正向、逐STEP、进度集合一致 |
| CHK-AC05 | STEP-CHK-04：指定较早/旧版本和旧澄清版本；18仅最终取证 | S01 §8.2／8.5／8.6；正向、逐STEP、进度集合一致 |
| CHK-AC06 | STEP-CHK-04：多候选/缺失/关闭/清空/不可见；18仅最终取证 | S01 §8.2／8.5／8.6；正向、逐STEP、进度集合一致 |
| CHK-AC07 | STEP-CHK-02：当前说法/旧回答目标分类；STEP-CHK-04：历史核验对应旧回答；STEP-CHK-06：当前/旧核验输入正确；18仅最终取证 | S01 §8.2／8.5／8.6；正向、逐STEP、进度集合一致 |
| CHK-AC08 | STEP-CHK-04：Router false不跳过下游真实依赖；18仅最终取证 | S01 §8.2／8.5／8.6；正向、逐STEP、进度集合一致 |
| CHK-AC09 | STEP-CHK-03：更正/补条件后仅重算受影响项；18仅最终取证 | S01 §8.2／8.5／8.6；正向、逐STEP、进度集合一致 |
| CHK-AC10 | STEP-CHK-03：任务准备返回点保留独立项；STEP-CHK-05：改写返回点独立项和有效Query；STEP-CHK-06：暂缓任务不被原句拼接带回；18仅最终取证 | S01 §8.2／8.5／8.6；正向、逐STEP、进度集合一致 |
| CHK-AC11 | STEP-CHK-03：比较对象/全部组合约束；STEP-CHK-05：整体约束不在改写中丢失；STEP-CHK-06：必要组合与整体约束贯穿；18仅最终取证 | S01 §8.2／8.5／8.6；正向、逐STEP、进度集合一致 |
| CHK-AC12 | STEP-CHK-02：必需字段、JSON、引用和环的合法性；STEP-CHK-03：ready与必要未解决gap冲突的可复核子句；18仅最终取证 | S01 §8.2／8.5／8.6；正向、逐STEP、进度集合一致 |
| CHK-AC13 | STEP-CHK-04：Memory预算/权限/失败；STEP-CHK-05：再次改写/恢复共用预算；18仅最终取证 | S01 §8.2／8.5／8.6；正向、逐STEP、进度集合一致 |
| CHK-AC14 | STEP-CHK-07：旧记录不补造新核验事实；STEP-CHK-15：旧Prompt/定制包/旧记录/刷新/回退兼容子句；STEP-CHK-17：回退不破坏权限/保存/预算；18仅最终取证 | S01 §8.2／8.5／8.6；正向、逐STEP、进度集合一致 |
| CHK-AC15 | STEP-CHK-04：错误历史不能视为满足；STEP-CHK-06：缺正确交接不能普通成功；18仅最终取证 | S01 §8.2／8.5／8.6；正向、逐STEP、进度集合一致 |
| CHK-AC16 | STEP-CHK-08：普通/流式取得供应商实际usage；STEP-CHK-09：持久化重开、模型/步骤/真实请求关联；STEP-CHK-12：详情展示actual三项、模型/步骤/请求且重开一致；STEP-CHK-13：原始问句/选定版本重开入口；18仅最终取证 | S01 §8.2／8.5／8.6；正向、逐STEP、进度集合一致 |
| CHK-AC17 | STEP-CHK-09：共享任务集合事实；STEP-CHK-10：执行/会话按真实调用汇总一次；STEP-CHK-12：子问题展开/共享整次量与汇总一次；18仅最终取证 | S01 §8.2／8.5／8.6；正向、逐STEP、进度集合一致 |
| CHK-AC18 | STEP-CHK-08：缺失/超时/取消保留已知事实和缺失原因；STEP-CHK-09：旧数据/部分保存/失败取消的已知量；STEP-CHK-10：已知小计及完整性查询；STEP-CHK-12：未知/已知小计完整性显示；STEP-CHK-16：测试失败/取消/部分实际量保存；18仅最终取证 | S01 §8.2／8.5／8.6；正向、逐STEP、进度集合一致 |
| CHK-AC19 | STEP-CHK-08：HTTP兼容回退/带usage失败每真实请求一次；STEP-CHK-09：刷新独立执行、内部尝试归当前执行；STEP-CHK-12：刷新/内部/回退/失败真实尝试可见；18仅最终取证 | S01 §8.2／8.5／8.6；正向、逐STEP、进度集合一致 |
| CHK-AC20 | STEP-CHK-10：共享去重、重发累计、缓存/估算/工具单位分离；STEP-CHK-14：展示与逐调用汇总一致、缓存/估算/单位分离；18仅最终取证 | S01 §8.2／8.5／8.6；正向、逐STEP、进度集合一致 |
| CHK-AC21 | STEP-CHK-09：存储生命周期/删除与晚到写入；STEP-CHK-10：读取/下钻权限与生产测试域；STEP-CHK-12：详情只读与分别鉴权；STEP-CHK-13：入口与目标下钻分别鉴权；STEP-CHK-14：统计/下钻权限及域隔离；STEP-CHK-16：测试隔离与来源权限/生命周期；18仅最终取证 | S01 §8.2／8.5／8.6；正向、逐STEP、进度集合一致 |
| CHK-AC22 | STEP-CHK-07：服务端事实：初判/最终结果、目标身份、原因与实际范围一致；STEP-CHK-11：可读详情全子句；正文单独鉴权；18仅最终取证 | S01 §8.2／8.5／8.6；正向、逐STEP、进度集合一致 |
| CHK-AC23 | STEP-CHK-09：受理配置/Prompt/Schema身份、历史不回填；STEP-CHK-12：详情显示本次受理真实配置/Prompt/Schema身份，旧执行不随发布回填；STEP-CHK-15：Schema与解析器兼容，保留定制正文，不兼容不得标生效；STEP-CHK-17：精确修订必测/原子发布/回退门禁；18仅最终取证 | S01 §8.2／8.5／8.6；正向、逐STEP、进度集合一致 |
| CHK-AC24 | STEP-CHK-16：单职责/整链路实际流程、用量、缺失、精确配置与材料；18仅最终取证 | S01 §8.2／8.5／8.6；正向、逐STEP、进度集合一致 |
| CHK-AC25 | STEP-CHK-10：纳入真实无保存版本执行与同口径读取；STEP-CHK-13：成功/失败/取消/无保存版本执行均有真实入口；STEP-CHK-14：包含无保存版本执行，同域/时间/筛选下钻；18仅最终取证 | S01 §8.2／8.5／8.6；正向、逐STEP、进度集合一致 |
| B01～B06（6项） | 01制作各类适用矩阵与标准证据；18按矩阵取证 | S01 §8.1；逐类覆盖，不强配全笛卡尔积 |
| H01～H15（15项） | 按S01 §8.2关联CHK-AC01～08及10～14的对应直接子句；01制作，18取证 | H03/H04同AC03、H08/H09同AC07；H16延期，过滤出本期必测集合 |
| ADM-R01～R15（15项） | 沿原STEP外部责任；R12包含A04/A09/A10 | S01 §14.18；S05责任矩阵；不继承历史DONE |
| ADM-R16 | 07～17按CHK-AC16～25的直接子句承接 | S01 §14.18、本期§6.5；未把全后台建设纳入本批 |
| ADM-T74、ADM-T78、ADM-T96 | 原STEP-A01（外部主责）；本期只保护原STEP §3.4明列的受影响子句 | S01 §14.20；S05原后台验收矩阵（当前L396～414）；101项展开后无缺漏／重复 |
| ADM-T81、ADM-T82、ADM-T83、ADM-T84、ADM-T85、ADM-T86、ADM-T101 | 原STEP-A02（外部主责）；本期只保护原STEP §3.4明列的受影响子句 | S01 §14.20；S05原后台验收矩阵（当前L396～414）；101项展开后无缺漏／重复 |
| ADM-T75、ADM-T76、ADM-T77、ADM-T79、ADM-T80 | 原STEP-A03（外部主责）；本期只保护原STEP §3.4明列的受影响子句 | S01 §14.20；S05原后台验收矩阵（当前L396～414）；101项展开后无缺漏／重复 |
| ADM-T91、ADM-T92 | 原STEP-A04（外部主责）；T91仅本期新增用量链加载/失败/返回由13/14直接验收、18联合取证，其余沿§3.4受影响子句边界 | S01 §14.20；S05原后台验收矩阵（当前L396～414）；101项展开后无缺漏／重复 |
| ADM-T01、ADM-T02、ADM-T03、ADM-T04、ADM-T05、ADM-T06、ADM-T07、ADM-T10 | 原STEP-A05（外部主责）；本期只保护原STEP §3.4明列的受影响子句 | S01 §14.20；S05原后台验收矩阵（当前L396～414）；101项展开后无缺漏／重复 |
| ADM-T08、ADM-T09 | 原STEP-A06（外部主责）；本期只保护原STEP §3.4明列的受影响子句 | S01 §14.20；S05原后台验收矩阵（当前L396～414）；101项展开后无缺漏／重复 |
| ADM-T11、ADM-T12、ADM-T13、ADM-T14、ADM-T15、ADM-T16、ADM-T17、ADM-T18、ADM-T19、ADM-T20、ADM-T73 | 原STEP-A07（外部主责）；本期只保护原STEP §3.4明列的受影响子句 | S01 §14.20；S05原后台验收矩阵（当前L396～414）；101项展开后无缺漏／重复 |
| ADM-T24、ADM-T87、ADM-T88、ADM-T89、ADM-T90 | 原STEP-A08（外部主责）；本期只保护原STEP §3.4明列的受影响子句 | S01 §14.20；S05原后台验收矩阵（当前L396～414）；101项展开后无缺漏／重复 |
| ADM-T21、ADM-T22、ADM-T23、ADM-T25、ADM-T26、ADM-T27、ADM-T28 | 原STEP-A09（外部主责）；本期只保护原STEP §3.4明列的受影响子句 | S01 §14.20；S05原后台验收矩阵（当前L396～414）；101项展开后无缺漏／重复 |
| ADM-T29、ADM-T30、ADM-T36、ADM-T40 | 原STEP-A10（外部主责）；本期只保护原STEP §3.4明列的受影响子句 | S01 §14.20；S05原后台验收矩阵（当前L396～414）；101项展开后无缺漏／重复 |
| ADM-T31、ADM-T32、ADM-T33、ADM-T34、ADM-T35、ADM-T37、ADM-T38、ADM-T39、ADM-T97、ADM-T98 | 原STEP-A11（外部主责）；本期只保护原STEP §3.4明列的受影响子句 | S01 §14.20；S05原后台验收矩阵（当前L396～414）；101项展开后无缺漏／重复 |
| ADM-T99 | 原STEP-A12（外部主责）；本期只保护原STEP §3.4明列的受影响子句 | S01 §14.20；S05原后台验收矩阵（当前L396～414）；101项展开后无缺漏／重复 |
| ADM-T41、ADM-T42、ADM-T43、ADM-T47、ADM-T100 | 原STEP-A13（外部主责）；本期只保护原STEP §3.4明列的受影响子句 | S01 §14.20；S05原后台验收矩阵（当前L396～414）；101项展开后无缺漏／重复 |
| ADM-T44、ADM-T45、ADM-T46、ADM-T48 | 原STEP-A14（外部主责）；本期只保护原STEP §3.4明列的受影响子句 | S01 §14.20；S05原后台验收矩阵（当前L396～414）；101项展开后无缺漏／重复 |
| ADM-T49、ADM-T50、ADM-T51、ADM-T52、ADM-T53、ADM-T54、ADM-T55、ADM-T56、ADM-T57、ADM-T58 | 原STEP-A15（外部主责）；本期只保护原STEP §3.4明列的受影响子句 | S01 §14.20；S05原后台验收矩阵（当前L396～414）；101项展开后无缺漏／重复 |
| ADM-T59、ADM-T60 | 原STEP-A16（外部主责）；本期只保护原STEP §3.4明列的受影响子句 | S01 §14.20；S05原后台验收矩阵（当前L396～414）；101项展开后无缺漏／重复 |
| ADM-T61、ADM-T62、ADM-T63、ADM-T64 | 原STEP-A17（外部主责）；本期只保护原STEP §3.4明列的受影响子句 | S01 §14.20；S05原后台验收矩阵（当前L396～414）；101项展开后无缺漏／重复 |
| ADM-T65、ADM-T66、ADM-T67、ADM-T68、ADM-T69、ADM-T70、ADM-T71、ADM-T72 | 原STEP-A18（外部主责）；本期只保护原STEP §3.4明列的受影响子句 | S01 §14.20；S05原后台验收矩阵（当前L396～414）；101项展开后无缺漏／重复 |
| ADM-T93、ADM-T94、ADM-T95 | 原STEP-A19（外部主责）；本期只保护原STEP §3.4明列的受影响子句 | S01 §14.20；S05原后台验收矩阵（当前L396～414）；101项展开后无缺漏／重复 |
| ADM-T102～T111（10个别名） | 顺序对应CHK-AC16～25；折叠到上方唯一详细验收，不新增第二套断言 | S01 §14.20.14 |
| ADM-D01～D10（10项） | 按原STEP §3.2列明的原A责任／动作边界继承 | S01 §14.21；未声明旧文已有逐D矩阵 |
| ADM-C04～C22（19项） | 按原STEP §3.2列明原A／Q责任继承 | S01 §14.22；ADM-C01～03仅保留未分别定义语义的旧基线组，不造三项独立义务 |
| ADM-E01～E07（7项） | 原工程责任继续有效；本期只接新Schema／用量／查询所需增量 | S01 §14.23；既已冻结部分以S03及S05为准，不重开产品决定 |
| Phase1-RQ-01～20（20项） | 独立命名空间，沿原STEP §3.3原Q／A责任；本期触点按上方CHK子句 | S04已确认RQ台账；S05编排责任矩阵 |
| Phase1-E01～E08（8项） | 原STEP §3.3保留正式协议、有限预算、索引、兼容、竞态、删除与时区边界 | S04工程交接；新增工程名称／值仍PLANNED |
| M01～M10、原后台G01～G07、原后台S01～S10 | 模块／目标／来源保留原义，按原STEP §3.3触点继承；不是额外验收或十个新服务 | S01 §14.0／14.1／14.3；与本轮Sxx、工程门Gxx分开 |
| PRD §12.7未编号限制／非目标 | 逐任务知识不足、独立检查及范围外既有质量问题不自动扩修；03.1新增退化规则仍有效 | 原STEP §2.2／§3保留；PRD与STEP均无TD-* |

r1当前集合差异：正向、逐STEP和进度的148条专题RQ/F/AC及明确CSTR责任边差异均为空，原稿5条失配历史保留在01发现与§8 Diff。CHK-G/D/B/H、继承后台/Phase1及全局CSTR按同一规范化视图人工逐项核对；ADM-T01～101展开与S05现行矩阵完全一致、没有遗漏或重复。02/03已检查直接断言内容与取证链，未仅因编号出现判充分覆盖。

## 6. 依赖、代码事实与反证结论

- **依赖**：18节点、35条直接边，无环、无未知前置；编号没有被当成隐式依赖。15输出含候选整包、已实现兼容路径与代码/协议证据，16明确消费，17读取持久真实测试并校验精确修订，18联合取证；没有确认的断链。
- **01冻结材料**：18明确承担基线/修复版最终Prompt与包分别冻结及真实模型执行。01可先准备材料/记录栏位与基线身份，不能因此强加01→15循环。实施时最终候选身份仍须按18核对。
- **关键用例**：S23 `TestBook.start`（当前L100～128）在受理时固定case_id/case_version/assertions，`gate`（L220～224）比对。17本身已有登记与真实必测验收，未认定依赖错误；不能事后给16未绑定用例的结果补认关键证据。
- **采集／持久化现状**：S16 `_chat/_stream/_iter_sse`当前未消费usage，400兼容回退确为另一HTTP请求；S17白名单/JSON读写、新旧DDL与SQL汇总路径吻合；S13传入config_package_id而S17未存，原STEP-09事实准确。
- **测试与删除**：S22当前估算与actual_tokens=None分列；S23隔离结果与精确修订门禁存在。S24及S13先设删除/晚到写屏障，再清消息/Runtime/Memory及受管问题/测试副本，原STEP继承要求有PRD/契约依据。
- **入口与命令**：S25执行详情、会话、版本→精确执行、概览及测试入口存在；新usage查询/下钻未被当作existing。S30～S35引用定位与断言用途吻合；S36为受控DOM/网络，S37/38和S05支持所列pytest/Node入口。仅核对定义与存在，没有启动业务测试。
- **范围与权限**：S01明确全后台收录不等于本批补缺；S03 §14完整Generate槽位、旧完整静态检查等有效未完事项保留外部责任。权限按聚合/执行/会话/正文/调试分别处理，来源数据不能改变权限。没有新增纠偏、②、无限重试、生产发布或全后台补缺义务。

## 7. 非阻断风险与未完成工程核查

| 原发现门 | 当前证据效力 | 后续停止位置／解除条件 |
| --- | --- | --- |
| G01 | UNVERIFIED：逐题业务资料、知识/历史fixture、标准标注未核定 | 01先核定来源与材料；18按相同fixture恢复和适用矩阵取证。不能把替身当真实业务标准。 |
| G02 | UNVERIFIED：实际网关普通/流式usage、终帧、模型身份未实测 | 08先核查协议/受控响应及授权环境；缺usage保留未知，不能由官方接口能力推出本环境已通过。 |
| G03 | UNVERIFIED：运行生效/定制/历史包清单及迁移未核实 | 15先盘点再定成套兼容路径；不能宣称仅改源码默认Prompt便已生效。 |
| G04 | UNVERIFIED：本期模型/SQL/浏览器/镜像/有效配置环境未验证 | 18联合取证前核查约定环境；历史Docker不可连接不代表本轮重新检查结果。 |
| G05 | PLANNED：任务/目标/gap/调用/配置身份载体与新旧库迁移待设计 | 02/04/07/09/10开工先按已核实项目约定定稿；本审计不造新字段名或版本值。 |
| G06 | PLANNED：新增usage同域查询/下钻待接入 | 10/13/14沿现有接口定稿增量合同；不能引用尚不存在的新路由。 |

这些是显式实施前停止门和未实施工作，不等于新增产品决定。r1已重新评估：必要既有代码/契约、入口和命令完整可定位；G01/03/04缺的是后续材料/环境证据，G02先核实真实网关且不虚报支持，G05/06是计划新增能力。依据S01 §9.3、§12.2/12.3、§14.22.2/14.22.3与各步明确的先核查、停止位置及解除条件，对本轮文档复审为非阻断风险，故采用PASS_WITH_RISKS；不因未来功能未运行改判DOCUMENT_ONLY。签发只验证有门的STEP定义：门未闭合不得越过受影响步骤的停止位置，无法满足关键前提时停止；不能用门存在替代门已闭合。未发生必要来源缺失或无风险定位不明的既存接口。

## 8. 修复记录、逐项Diff与完整复审

- 首次发现ID始终为SDR-20261009-01～03，初审均待修复；分类/义务来源/目标边界见§4，未改变ID或把三项文档问题升级业务义务。
- 用户决定引用：`USER_DECISION UD-20261009-REPAIR`，原话“确定修复”；授权ID集合为01/02/03，产品决定仍沿S01有效台账。不包含业务代码或生产环境动作。
- r1唯一写入方：step-doc-review主审；三项全属DETERMINISTIC_DOC_ERROR，未转交结构执行器。过程为REPAIR_REQUIRED→STEP_REVIEW_READY→STEPS_VERIFIED；本轮未发生结构重排或语义未决，修复轮数1。
- 完整复审输入为candidate SHA `b38c35db8001c57e61499477ecaefed6692b104189f7865b281c3e123e4ec785`，34核心来源digest未变；主审与三路代理从原始PRD/契约检查完整候选，覆盖九维、有效范围、直接验收、对象身份和客户端链。14局部验收标签收敛为AC20/25（共享不重计已在AC20），没有新增14→AC17主责。

| finding_id | changed_location（稳定定位；验证版当前行号辅助） | verification_evidence | item_status |
| --- | --- | --- | --- |
| SDR-20261009-01 | 09/10/12来源表RQ-08；11来源表CSTR-03；18来源表CSTR-01；§7对应需求/验收列 | 正向/来源/进度148边集合差0；较原稿只增加指定5条边、无删除；依赖/业务规则/输入输出/开发任务/排除项均未改 | 复审通过 |
| SDR-20261009-02 | 10“对象级对账验收”（L1226）；14同标题（L1554）；18“新增用量链的联合取证”（L1936） | 同冻结输入与条件，先稳定ID集合/多重集（无ID用可见元组）再逐项归属/usage/缺失/小计；同数量/token错身份须失败，共享重复/重发丢失/失败取消无保存执行漏计可直接识别 | 复审通过（文档断言，未运行） |
| SDR-20261009-03 | 13“新增用量入口交互验收”（L1468）；14同标题（L1564）；18联合取证 | 六类服务结果分别提示、加载不提前结束、失败不当空；返回原域/时间/筛选/游标窗口/目标选择；再次只读原口径重新鉴权，无模型/业务重放/自动恢复 | 复审通过（文档断言，未运行） |

逐项Diff（原稿→r1候选，正文不覆盖原稿）：

| 修复项 | 原稿 | r1最终候选 |
| --- | --- | --- |
| 01：RQ-08→09/10/12 | 正向已列责任，逐STEP与进度缺ID | 两处补RQ-08及各步已有持久化/查询/展示直接子句，正向不删 |
| 01：CSTR-03→11 | 正向已列、正文已保护，来源/进度缺约束 | 来源及需求列补最小事实/正文鉴权/不存私有推理 |
| 01：CSTR-01→18 | 正向/测试表已有，来源/进度缺验收约束 | 来源及验收列补冻结材料和完整业务答案规则 |
| 02：10/14/18直接断言 | 数量/token相等及同口径，未规定逐对象判据 | 保留原验收并附冻结输入下ID/多重集/逐项事实与错身份反例；14仅标原AC20/25 |
| 03：13/14/18客户端链 | 泛化只读/鉴权/重开，未明列失败返回状态 | 保留原验收并附加载、六类服务结果、返回条件/选择与再次读取判据 |
| 产物元数据（非新增修复义务） | 草稿身份、自检历史、原稿进度路径 | 候选H1/frontmatter及STEP_REVIEW_READY；历史自检明确不代表当前通过；签发版仅文档身份/阶段/进度来源/复审结论更新，业务进度不变 |

- 签发产物SHA：`6dd65f17d6cd7679e59dbeb5bd29b8f3c48b1143b810d50bc610acee3ceaaae5`；签发后静态复核时间2026-10-09T11:36:23+08:00。候选保持只读历史，不与验证版并行维护进度。
- 完整复审结果：九维见§3；3项全部解决，未出现新发现；§7风险明确非阻断于文档签发，仍是后续实施的停止门。当前PASS_WITH_RISKS / STEPS_VERIFIED，禁止解释为业务完成。
- 恢复位置：后续按执行授权读取steps-verified §1.2工程门、§4直接依赖及§7当前进度；全部NOT_STARTED，provisional步骤只可先核查自己的门。来源或候选换版时从最早受影响检查重新复审，不能自动沿用本次签发。

## 9. 本轮静态核查与交付自检

以下保留初审静态核查历史，并记录r1签发核查；记录工具进程退出码，不赋予业务`RUNTIME`标签：

| 检查 | 命令／工作目录／时间 | 结果与限制 |
| --- | --- | --- |
| 来源登记与摘要核对 | `python3`内联脚本：逐表路径read_bytes→SHA-256→按§2规则拼接；工作目录为仓库根；2026-10-09T10:58:03.797181+08:00登记，2026-10-09T11:06:17+08:00末次比对；退出0 | 34项来源未变化；PRD/原STEP只读。摘要只证明内容身份。 |
| 结构/链接 | `python3`内联脚本：按`### [STEP-CHK-xx]`切块、提取前置表、DFS判环、解析相对文件链接；仓库根；2026-10-09 10:59:20+08:00；退出0 | 18节点/35边、未知依赖0、环0、本地链接缺失0。不执行链接中的业务命令。 |
| 映射集合 | `python3`内联脚本：解析§2正向、逐STEP来源映射，排除全局CSTR-02/04/05后做集合差；仓库根；本轮执行；退出0 | 输出CSTR-01→18、CSTR-03→11、RQ-08→09/10/12；不是验证通过结果。 |
| 命令入口/测试定义 | 定向读取S05/S30～S38；核对HEAD、入口存在与可执行属性 | pytest/Node/模型/HTTP-SSE/SQL/浏览器业务验收均未执行；历史通过数不转成本次结果。 |

r1核查（仓库根`/Users/umark/Desktop/lxm-tm/Doc_md`，2026-10-09T11:36:23+08:00，退出0）：`python3 /private/tmp/kb-qa-step-r1-check.py steps-verified.md`读取完整文档/来源，核对34项SHA、正向/反向/进度集合、全图DFS、业务字段与旧验收保留、101条ADM-T及本地链接。结果：18节点/35边，148条追踪边集合差0，5条批准映射补齐，无未知前置/环/缺失链接，原稿/PRD/源码摘要未变。脚本是本轮临时静态检查，不是新增业务测试或生产验证要求。

- [x] 九维首次审查、原稿复核与r1完整复审均有状态及证据。
- [x] 三项发现满足七组契约；ID/义务来源/边界保持，授权引用和解决判据完整。
- [x] 权限/跨页高风险已对照PRD/CONTRACT反证，不制造产品决定。
- [x] 审计只保留§5一个规范化覆盖视图；历史差异仅在finding和Diff保留。
- [x] 核心来源和候选签发前SHA复核，定位以需求ID/章节/符号为主。
- [x] r1单一写入方，原稿/PRD/源码只读；业务进度0/18。
- [x] 完整复审通过后才签发steps-verified；三个生成Markdown的basename与首个H1一致。
- [x] 只返回PASS_WITH_RISKS，停于STEP文档阶段；没有业务运行通过声明或自动进入实施。
