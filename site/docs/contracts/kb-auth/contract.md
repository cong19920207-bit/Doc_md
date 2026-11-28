# 账号体系与管理模块 · 实现契约

> 现行实现合同。给改本站登录 / 问答身份 / 管理站 / 证书的人与 AI 用。  
> 账号基础需求见 [账号体系 v2](../../design/kb-auth/PRD-账号体系与管理模块-v2.md)；多轮编排后台增量见[知识问答任务与依赖检查、实际用量追踪与管理后台](../../design/kb-qa-task-check/PRD-知识问答任务与依赖检查-v1.md#adm-s0) §14 管理后台基线。本文件记录当前实现，未落地条款见本契约 §14。\
> 旧账号 M1～M4 与多轮编排 M1～M8 草案保留为阶段快照；当前实现以正式契约为准。整合映射和回归证据见 [专题进度](../../design/kb-qa-multdesign/steps-verified.md#2026-10-03-开发收尾与正式契约整合)。\
> 契约总入口：[`../INDEX.md`](../INDEX.md)。更新：2026-11-27。纠错审计与运营见 §15。新增配置页草稿试问、变更分类与取消恢复；覆盖任务事实、实际请求用量、问句/版本与同域下钻、Prompt协议包及精确修订门禁；来源与验证见[任务检查进度 §7](../../design/kb-qa-task-check/steps-verified.md#7-本期step进度)。保留权限拆分、实际删除、九个工作区及配置内高级调试、静态扫描/TLS和登录可靠性增量。

## 1. 怎么用

| 你要做的事 | 读 |
|---|---|
| 改接口鉴权、401/403、Cookie | §3 鉴权矩阵、§4 API |
| 改 H5 登录墙 / 顶栏 / 会话 | §5、`site/feature-interaction/qa.js` |
| 改管理站入口或角色页 | §6、`site/kb-admin/`、nginx `/kb-admin/` |
| 查越权 / 串会话 / 漏打点 | §8 优先于翻 PRD |
| 对照回归 | §9 测试文件、专题进度 |
| 改对话审计、执行详情、实际删除 | §10 |
| 改配置、Prompt、调试、发布 | §11 |
| 改问题、知识来源、Memory 运维 | §12 |
| 改诊断、概览、热度、审计 | §13 |

不要写进 `site/core-docs/prd/design/auth-login` 或 `site/core-docs/prd/design/admin`。不要套 `workspace/_kit/admin-skin/`。不要改 `pipeline.py` / `indexer.py` 来做鉴权。

## 2. 落地符号

| 名 | 值 |
|---|---|
| Cookie | `hayyo_kb_sid`（HttpOnly、SameSite=Lax、Path=/、Max-Age=604800；Secure 仅 HTTPS） |
| 引导 | `KB_BOOTSTRAP_USER` / `KB_BOOTSTRAP_PASSWORD`（仅账号表空时创建一次） |
| 管理 URL | `/kb-admin/`；nginx `auth_request` → `GET /api/kb/auth/admin-gate` |
| 会话表 | `kb_conversations`；取消 40 条上限；用户删除为隐藏；超管实际删除见 §10 |
| 审计表 | `kb_audit_logs`（≠ `qa_rounds`） |
| 本地旧对话键 | `hayyo-kb-qa-conversations-v1`；**登录后不导入云端** |
| HTTP 端口 | `HAYYO_WEB_PORT` 默认 18765 → 容器 80 |
| TLS 端口 | `HAYYO_TLS_PORT` 默认 18769 → 容器 443；默认宿主机 443 连不上 |
| 证书目录 | `TLS_DIR`；缺省为 `DATA_DIR/tls`，Compose 显式设为 `/tls` |
| 证书开关 | `TLS_DIR/https.enabled`（Compose 为 `/tls/https.enabled`）；私钥不回显 |
| JWT | 无；响应体无 token；无自助注册 |

账号表仍为 `kb_roles`、`kb_role_permissions`、`kb_accounts`、`kb_sessions`、`kb_login_locks`、`kb_audit_logs`。消息/执行事实见 [kb-qa §9](../kb-qa/contract.md#9-消息事实执行版本与保存)；问题、索引任务和删除操作由对应 Store 启动建表/补列。已有卷不重跑 `init.sql`，启动迁移按缺列/索引增补，不能只依赖 `CREATE TABLE IF NOT EXISTS`。

代码锚点：`site/kb-api/app/main.py`（`auth_guard` / `_ops_perm` / `_is_public`）、`auth_store.py`、`conv_store.py`、`tls_store.py`、`site/docker/nginx.conf`、`site/docker-compose.yml`。

## 3. 鉴权矩阵

中间件分档（`main.py`）：

1. 白名单：不要求 Session（handler 仍可 401）。
2. 页级勾选：`_ops_perm` 命中则须登录且有该勾选，**不叠加「进管理模块」**（R-API-DOOR）。
3. 其余：须登录；个别路径再查勾选或超管。

| 路径 | 未登录 | 已登录无对应勾选 | 有勾选 / 超管 |
|---|---|---|---|
| `POST /api/kb/auth/login` `logout` | 放行 | — | — |
| `GET /api/kb/auth/me` | 401 | 200 | 200 |
| `GET /api/kb/auth/admin-gate` | **401** | 无「进管理模块」**403** | 204 |
| `GET /api/kb/health` | 200（仍匿名） | 200 | 200 |
| `POST /api/kb/ask` | 401（非 SSE done） | 无「知识问答」403 | SSE |
| `GET /api/kb/heatmap` | 401 | 无「知识问答」403 | 200（给 chips） |
| `GET /api/kb/admin/heatmap` | 401 | 无「功能热度」403 | 200（热度页） |
| `GET /api/kb/config` | 401 | 无「配置查看」且无「Prompt查看」403 | 按查看权限过滤 |
| `GET /api/kb/config/versions/{package_id}` | 401 | 无「配置查看」且无「Prompt查看」403 | 对比前后快照分别按查看权限过滤；不存在404 |
| `GET /api/kb/config/release-check?rev=` | 401 | 须配置与Prompt两种查看 | 精确草稿修订的原门禁预检；过期/无草稿409，不发布 |
| `POST /api/kb/config/prepare-candidate` | 401 | 须配置与Prompt两种查看和两种编辑 | 精确整数rev；保留正文补齐协议，仅保存唯一草稿 |
| `PUT /api/kb/config` | 401 | 参数须配置查看+编辑，Prompt 须 Prompt查看+编辑 | 保存草稿，混合字段全有权才写 |
| `POST /api/kb/config/publish`、`rollback` | 401 | 须配置发布+配置查看+Prompt查看 | 审阅修订并过发布门禁 |
| `POST /api/kb/config/discard`、`restore-draft` | 401 | 须两种查看+两种编辑 | 整包草稿操作 |
| `GET /api/kb/config/ops/{op_id}` | 401 | 无配置发布403 | 查已完成操作 |
| `/api/kb/admin/test-runs*`、`GET /api/kb/admin/test-cases` | 401 | 须 Prompt调试+Prompt查看+配置查看 | 本人测试/超管，来源另校验 |
| `POST /api/kb/admin/test-cases` | 401 | 无配置发布403 | 建立用例，当前无编辑/删除接口 |
| `POST /api/kb/reindex` | 401 | 无「重建」403 | 2xx |
| `GET /api/kb/rounds`、`GET /api/kb/rounds/{id}` | 401 | 无「问答明细」403 | 200 |
| `POST /api/kb/rounds/{id}/feedback` | 401 | 非提问人 403（管理员也 403） | 提问人 2xx |
| `/api/kb/conversations*` | 401 | 只能触达自己的 id；他人 404 | 自己的 CRUD |
| `GET /api/kb/admin/conversations*`、`GET /api/kb/rounds/{id}/context/{msg_id}` | 401 | 无「对话审计」403 | 保留事实与指定历史原文 |
| `POST /api/kb/admin/conversations/{id}/purge`、`GET /api/kb/admin/purge-ops/{op_id}` | 401 | 非超管403 | 实际删除 / 查结果 |
| `/api/kb/admin/issues*` | 401 | 无「问题处理」403 | 来源另按原文权限校验 |
| `/api/kb/admin/knowledge-sources*`、`GET /api/kb/admin/memory-coverage` | 401 | 无「知识源查看」403 | 受控来源与覆盖，禁止任意接入 |
| `GET /api/kb/admin/index-tasks*` | 401 | 无知识源查看且无重建403 | 任务分页与详情 |
| `POST /api/kb/admin/index-tasks/{id}/retry`、`memory-backfill`、`memory-coverage/complete` | 401 | 无重建403 | 重试/回填；手工宣告覆盖完成始终拒绝 |
| `GET /api/kb/admin/overview` | 401 | 无数据概览403 | 仅聚合 |
| `GET /api/kb/admin/diagnostics`、`GET /api/kb/admin/diag-events*`、`POST .../{id}/ack` | 401 | 无健康403 | 观察/标记已查看，不修复故障 |
| `GET /api/kb/admin/audits` | 401 | 无「操作审计」403 | 200 |
| `GET /api/kb/admin/feedback-summary`、`GET /api/kb/admin/feedback*` | 401 | 无「反馈汇总」403 | 200 |
| `/api/kb/admin/accounts*` `/roles*` `/unlock` `/tls*` `/perms` `/perm-migration` `/login-lock` | 401 | 非超管 403 | 超管 2xx |
| 浏览器 `GET /kb-admin/` | nginx **302 到 /login/** | 无大门 **403** | 页面 200 |

锁定：同一 `username` 连续 5 次失败锁 15 分钟；锁定期内即使密码正确也返回 401。到期（当前时间等于 `locked_until` 即算到期）后的下一次失败先清旧计数及锁定时间，再记为新一轮第 1 次；重新累计 5 次失败才再次锁定。登录成功或管理员解锁清零。错密文案「用户名或密码不正确」；锁定含「稍后重试」。比较用户名不是 IP。

Session：绝对 7 天；登出 / 改密 / 禁用 → `SESSION_DEAD`（须登录接口 401）。不强制首次改密。

认证读取或提交异常返回 503 `auth_unavailable`，不清 Cookie，不解释为未登录；确认 Session 无效时仍返回 401。匿名 `GET /api/kb/health` 不因认证读取失败改为 503。

普通用户预设角色初始只有「知识问答」，权限按角色分配，不在账号上逐项勾选；超管 `is_super` 视为全勾选。`PERM_CHECKBOX` 现为 18 项：知识问答、进管理模块、配置查看、配置编辑、Prompt查看、Prompt编辑、Prompt调试、配置发布、重建、问答明细、功能热度、对话审计、健康、操作审计、反馈汇总、知识源查看、数据概览、问题处理。旧「配置」停用且不自动映射到新权限，`/admin/perm-migration` 报告受影响角色和账号数；`PENDING_PERMS` 当前为空。

`GET /chunk` 与本人 `GET /rounds/{exec_id}/status` 要「知识问答」，状态查询不走「问答明细」。本人会话接口只校验登录与归属，不额外要求知识问答。

写接口校验 Origin，缺省看 Referer；按完整 scheme、hostname、端口与请求来源或 `KB_TRUSTED_ORIGINS` 比较，省略端口分别归一为 HTTP 80 / HTTPS 443。Referer 可带路径；非法来源、不同协议或不同端口均拒绝。`Origin: null` 拒绝；两头均缺失继续允许非浏览器调用。拒绝为 403 `csrf_rejected`。nginx API 转发使用 `$http_host` 保留浏览器端口；HTTPS 终止代理的配置要求见 §7。

## 4. API 终态

| 方法路径 | 行为要点 |
|---|---|
| `POST /api/kb/auth/login` | 成功 Set-Cookie；体 `{ok,id,username}`；登录成败记审计，校验后账号状态 / 密码摘要变化导致建会话被拒绝时，记 `login_fail`、`result=failed`、账号 / IP / 非敏感原因，仍返回 401 |
| `POST /api/kb/auth/logout` | 撤销成功后清 Cookie；撤销异常 503、不清 Cookie，可重试；无 Session / 已撤销可重复成功 |
| `GET /api/kb/auth/me` | `id` = `ME_ID`；带 `permissions` / `is_super` |
| `POST /api/kb/auth/password` | 旧密+新密；密码更新与该账号全部 Session 撤销同一事务，失败回滚；登录建 Session 与改密锁同一账号行，拒绝旧密码校验后跨过改密提交建立 Session；成功清 Cookie，异常 503；审计无密码 |
| `POST /api/kb/ask` | `user_id` 只取 Session，忽略请求体 `user_id`；现网 `owner_id` / `tenant_id` / `role` 仍可读请求体写入日志 |
| `POST /api/kb/rounds/{id}/feedback` | 仅提问人；写库失败不阻断问答链路 |
| `GET/POST /api/kb/conversations` | 按 `ME_ID` 隔离，无 40 条淘汰；用户列表 offset 分页 |
| `GET/PUT/DELETE /api/kb/conversations/{id}` | 只能操作自己的；删除为隐藏，清空走独立服务端边界接口 |
| `PUT /api/kb/config` | 只写草稿；审计 `config_update` 记录字段名，不记录正文或密钥 |
| `POST /api/kb/reindex` | 审计 `reindex`，主体操作者 `ME_ID` |
| `GET /api/kb/admin/feedback-summary` | 保留旧入口；当前版本绑定反馈与新列表见 kb-qa-feedback §9 |
| `POST /api/kb/admin/accounts` | 开户指定初始密码与角色 |
| `PATCH /api/kb/admin/accounts/{id}` | 启用/禁用/改角色；禁用立即作废 Session；不能去掉最后一名启用超管 |
| `GET/POST /api/kb/admin/roles`、`PUT .../permissions` | 勾选只用 `PERM_CHECKBOX`；超管角色清单不可改 |
| `POST /api/kb/admin/unlock` | 清失败次数后立即能登录 |
| `POST /api/kb/admin/tls` | 只保存 PEM，不启用 |
| `POST /api/kb/admin/tls/enable` | 校验通过才写开关；坏证书协议不变 |
| `POST /api/kb/admin/tls/disable` | 关闭回 HTTP |
| `GET /api/kb/admin/tls` | `scheme=http`、`redirect_https=false`（非标准端口）；无私钥 |

KDF：`pbkdf2_sha256`。无 `/auth/register`。

## 5. H5

- 四 Tab 有序：知识问答、客户端 ↔ 后台、客户端交叉、文档索引（2026-10-03 用户明确要求问答优先）。
- 整站页面由 nginx `/_kb_site_gate` 登录保护，关系图和文档索引也需 Session；未登录跳 `/login/?next=...`。`/login/` 及 API 自鉴权例外；静态阅读本身不依赖模型/Qdrant。
- 未登录问答：`#qaLoginUser` / `#qaLoginPass` / `#qaLoginSubmit`；`#qaSend` 不得发出成功 ask。登出后再打开仍是登录墙。
- 顶栏无配置/重建/明细/热度四钮；保留 `#qaHealth`。账号菜单 {退出, 修改密码}。有「进管理模块」才有 `ADMIN_ENTRY` → `/kb-admin/`。
- 登录且有知识问答：空状态 `CHIP_FIXED` 四对 + 热度 chip 最多 4；未登录不请求 heatmap。热度**页**走管理站，要「功能热度」。
- 登录后对话列表权威为云端，不把 `hayyo-kb-qa-conversations-v1` 写入云端。
- 受保护请求只有明确 401 才清前端身份并跳登录；`/auth/me` 网络或服务故障提示稍后重试，保留当前账号、对话与输入。退出仅在接口成功确认后跳登录，失败保留页面并允许再次退出。

### 5.1 独立登录页（2026-10-03）

- `/login/` 自带匿名可加载的 `login.css`、`login.js`、`ion-scene.js` 和内联H图标，不依赖登录后工作台资源。桌面为离子互动区与登录表单双栏，小屏按自身样式收缩；不受工作台主题存储控制。
- 登录模块底部按“Hayyo｜你的知识，有处可寻｜浙ICP备2026035072号-2”排列，文案无句号，分隔线样式及两侧间距一致；备案号链接工信部备案查询网站，沿用底部字号和颜色，窄屏换行后不保留行首分隔线。
- `#loginForm` 复用 `/auth/me` 和 `/auth/login`，已有Session直接进入目标。`next` 只接受站内单斜线开头且无反斜线/协议的路径，拒绝再次进入login路径，其他值回退 `/feature-interaction/`。
- 提交期间禁止重复请求、按钮禁用并设置 `aria-busy`；失败保留输入并用文本提示，成功清空密码后跳转。密码显隐更新 `aria-pressed`/名称，不改变登录载荷。
- 动效有离子涡环、引力扭结、星核脉动、流光薄膜、H共振五种形态，支持自动/三种手选颜色、拖动、鼠标拖尾和代码雨。暂停、页面隐藏与不可见时停止动画调度；减少动态效果偏好默认静态，显式形态/颜色控件仍可用；WebGL不可用保留静态背景，不影响登录表单。显示恢复不能覆盖用户暂停选择。
- 自动化回归：`site/login/tests/login.test.cjs`（请求、重定向、显隐与失败反馈）、`scene-controls.test.cjs`（静态偏好、暂停、恢复和WebGL回退）。

## 6. 管理站

- 自做 `site/kb-admin/`，不引用 admin-skin，不跟随 H5 主题。页面怎么摆：[`../../design/kb-admin-ui/INDEX.md`](../../design/kb-admin-ui/INDEX.md)。
- 无「进管理模块」：问答顶栏无入口；URL 403。
- 顶栏下设九个工作区，包括总览、问答、纠错词库、问题跟踪、配置、知识与记忆、运行状态、操作记录和访问管理。高级调试位于配置内。无内容的入口不显示；工作区不等于权限。按原接口权限独立请求，页面打开不自动调用模型、重建或回填。
- 顶栏健康点仅当角色有「健康」，保留原健康字段；运行状态工作区读取完整依赖诊断。`GET /api/kb/health` 继续匿名。
- `ROLE_MINGXI` = {进管理模块, 问答明细}：直接进入问答「全部轮次」，可切换全部执行/需关注；无配置、重建、热度、反馈、记录、访问。`PUT config` / `POST reindex` → 403。
- 页级接口只按勾选，不叠加大门。只勾「问答明细」、不勾大门：无管理 UI，curl `GET /rounds` 仍可能 200。
- 证书 / 开户 / 解锁仅超管，都在「访问管理」；证书是单独页签。后台无端口面板。
- 管理站请求明确 401 时跳登录；启动时认证网络 / 服务故障显示「登录状态暂时无法确认」和重试按钮，403 或缺少入口权限仍显示「没有权限」。

## 7. TLS 与 compose

- Web 只读挂载 `site/release/www` 为 `/usr/share/nginx/html`；API 只读挂载 `site/core-docs` 为 `/core-docs`。两处 bind mount 均禁止 Docker 在源缺失时自动创建空目录。不得重新挂载整仓库或整个 `site` 为 Web 根；文件选择、保留页面例外及本地刷新以 [H5 契约 §8](../h5-kb/contract.md#8-核心文档与受控发布) 为准。
- `/`、`/site`、`/site/` 重定向到 `/feature-interaction/`，工作台与已发布的 `/prd/...` 仍经 Session 门保护；不能由访问地址获得管理员身份。`/kb-admin/` 另经管理员门，已登录但无「进管理模块」返回 403。
- `autoindex off`，历史选单使用生成的 JSON；未发布文件不存在于 Web 根，兜底路径返回 404。不存在合法首页的目录不提供文件列表。保留的 `/admin-skin-demo/` 与两个复盘汇总页也受登录门保护；旧 `/workspace/_kit/admin-skin/...` 仅为该原型的 URL 跳转，不开放其他工作区。`/docs/`、`/site/docs/` 及物理 `/site/core-docs/...` 不是文档公开入口。
- 证书存储由 `TLS_DIR=/tls` 指定，使用独立 `kb-tls-data` 卷（API 可写、Web 只读）。API 数据仍在 `kb-api-data:/data`，Web 不挂载该数据卷。API 启动调用 `TlsStore.migrate_legacy(DATA_DIR)`，完成后 Web 才按 API 健康检查启动。
- 旧 `/data` 迁移只复制 `cert.pem`、`key.pem`、`pending-cert.pem`、`pending-key.pem`、`state.json`、`https.enabled`，保留原件；新旧同名内容冲突或符号链接会报错，不覆盖目标。未完成迁移可补齐缺失文件；成功写入 `/tls/.legacy-migrated`，后续启动不覆盖新证书。配置、审计等其他数据不得随证书迁移进入 TLS 卷。

- 上传仅保存待启用证书；`pending` 标明与活动证书不同或尚未启用，`last_enable_error`、`last_enable_error_at` 记录最近启用失败；`port_note` 说明非标准端口行为。坏证书启用失败不替换活动证书、不改变现有开关。
- Host 带非标准端口（如 `:18765`）即使已启用也不强制 301 HTTPS。
- compose 正文无 `0.0.0.0`；MySQL/Qdrant 仍绑 127.0.0.1。无 ACME、无后台改端口。
- 本机默认 `127.0.0.1:18765` HTTP 可登录问答。把 `HAYYO_TLS_PORT` 设为 443 才占宿主机 443。
- 标准 80/443 且已启用时的跳转：nginx `$kb_std_port` + `/tls/https.enabled`（默认环境未测特权端口）。
- 浏览器使用 HTTPS、后端接收 HTTP 时，部署前通过 `site/.env` 的 `KB_TRUSTED_ORIGINS` 显式配置完整公开来源，例如 `https://docs.example.com`；非标准端口须写出端口，多个来源逗号分隔，只填实际可信来源。本轮仅修完整来源比较与 Host 端口保留，未修 HTTPS Cookie 的协议识别、代理传递和信任关系；不能由此次修复推定生产 Cookie 已有 Secure。

## 8. 查 bug 优先点

按越权 / 串数据 / 机密泄漏排，而不是按文件名扫。

1. **R-API-DOOR**：管理 UI 有大门，页级 API 没有。修「没入口却能改配置」时先分清是 UI 还是 API。
2. **提问人赞踩**：有明细权限的管理员不能改他人 `feedback`；不要改回匿名白名单。
3. **会话隔离**：`/conversations/{id}` 不得靠猜 id 读到别人；对话审计接口才能列全站 id。
4. **最后一名启用超管**：禁用或去掉超管角色必须 403，人数仍 ≥ 1。
5. **禁用踢会话**：禁用后旧 Cookie 调 `/me` 必须 401，不是「还能用到过期」。
6. **`user_id` 伪造**：ask 请求体里的 `user_id` 必须忽略。
7. **CONV_KEY**：登录成功路径不得把 localStorage 会话 POST 上云。
8. **审计泄漏**：`kb_audit_logs` / audits API 不得出现密码、PEM 私钥、API Key。
9. **热度双路径**：chips 用 `/heatmap` + 知识问答；管理页用 `/admin/heatmap` + 功能热度。不要把 chips 改成要「功能热度」。
10. **`qa.js` 残留 overlay**：顶栏四钮已删，但 `openConfig` / `openReindex` 等函数可能仍在；不应再挂回顶栏。
11. **health 仍匿名**：不要误把健康灯做成须登录，除非另开需求。
12. **证书**：启用失败不得改 `https.enabled`；GET tls 不得回显 key。
13. **compose**：禁止写 `0.0.0.0`；不要把宿主机 3306 映出来。
14. **「健康」勾选**：`PERM_CHECKBOX` 有该项，管理站也能勾；**不**挡住 `GET /api/kb/health`（该接口仍匿名）。没有 `GET /health`。

## 9. 回归锚点

| 文件 | 覆盖 |
|---|---|
| `site/kb-api/tests/test_auth_m1.py` | 引导、Cookie、锁定、改密、OPS 401/403 |
| `site/kb-api/tests/test_auth_m2.py` | 登录墙静态、ask 403、ROUND_UID、会话隔离 |
| `site/kb-api/tests/test_auth_m3.py` | 去四钮、admin-gate、ROLE_MINGXI、开户/禁用/解锁、对话审计 |
| `site/kb-api/tests/test_auth_m4.py` | 审计字段、反馈汇总、证书三态、compose 无端口面板 |
| `site/kb-api/tests/test_auth_reliability.py` | 退出失败重试、认证故障 503、改密回滚、旧密码登录竞争、完整来源与非标准端口、锁定到期边界及重新计数 |
| `site/kb-api/tests/test_auth_mysql_reliability.py` | 独立 MySQL 测试库内实际事务提交、SQL 失败回滚、登录 / 改密行锁竞争及锁定到期重新计数；未显式提供测试库时跳过 |
| `site/feature-interaction/tests/auth-state.test.cjs`、`site/kb-admin/tests/auth-state.test.cjs` | 执行完整前端脚本，替换 DOM / 网络边界；认证故障保留状态、退出失败重试、401 跳转及管理站重试 |
| `site/kb-api/tests/test_site_contract.py` | 四 Tab、无四钮、compose 127.0.0.1 与端口变量 |
| `site/kb-api/tests/test_feedback.py` | 赞踩带 Session |
| `site/kb-api/tests/test_core_docs_migration.py` | TLS 独立目录、白名单复制、冲突保护、中断恢复和后续启动不覆盖 |
| `site/kb-api/tests/test_publication.py` | 发布产物排除源码、配置、测试和未授权工作区文件 |

追加回归：`test_m3_admin_base.py`、`test_m4_admin_observe.py`、`test_m7_exec.py`、`test_m7_index.py`、`test_m7_issues.py`、`test_m7_purge.py`、`test_m8_config.py`、`test_m8_rest.py`、`test_admin_review_regressions.py`（均在 `site/kb-api/tests/`）；管理站原生 Node 交互回归在 `site/kb-admin/tests/admin-contract.test.cjs`，覆盖角色确认/预览、超管只读和固定规则只读。测试通过范围见专题进度，不由本表推定真实模型质量。

比较键与验收符号定义见 [`../../design/kb-auth/steps-verified.md`](../../design/kb-auth/steps-verified.md) 比较表（`SESSION_DEAD`、`ROLE_MINGXI`、`AUDIT_CFG` 等）。

迁移后的实际 HTTP 角色矩阵、文档 URL、目录列表及 TLS 本地验证见[迁移执行记录](../../design/core-docs-migration/execution/核心文档迁移开发执行记录.md)，其未部署说明是原批次历史。2026-10-14经用户确认，本期冻结版本已发布到指定的当前本机hayyo-docs，保持原持久卷和127.0.0.1:18765/18769；仅重建Web，API配置和TLS未切换。两组入口健康、未登录身份401/后台登录跳转及已有会话读取两份文档通过，实际证据见[发布方案及结果](../../design/kb-qa-task-check/execution/evidence/M5/REL-20261014-本机生产发布方案.md)。该结果不覆盖远端生产、证书迁移、证书信任或标准80/443跳转。

2026-10-11 登录可靠性第 2–5 项的范围、回归结果与当时运行环境未发布说明见[账号执行记录](../../design/kb-auth/execution/账号体系与管理模块开发执行记录.md#2026-10-11-登录可靠性修复)。当前本机API镜像的47份应用源码身份已与最新验收源码核对一致，本轮新增发布验证按上段范围记录。默认引导密码、7 天绝对期限、锁定计数与 HTTPS Cookie 修复均不在该增量范围。


## 10. 对话审计、执行详情与实际删除

### 10.1 列表与事实读取

后台分页统一由 `listing.py` 输出 `items, next_cursor, has_more, total, coverage{complete,note}, data_cutoff, time_field, stored_tz, tz`；默认 50、最多 200，游标以时间+id 保持稳定。无可计算总数时为 null，不以当前页长度冒充总量。存储 UTC，默认按 Asia/Shanghai 解释日期；错误游标400 `bad_cursor`，读取失败503 `list_unavailable`，不能显示成无数据。旧 rounds 未传page_size时默认limit=100、上限500；显式page_size走统一规则。按feature_id的旧筛选只在最近limit条内过滤并标coverage不完整；用户会话仍为offset分页，不能混用。

- `/admin/conversations` 可按账号、会话、标题/消息关键词、时间、可见性、是否清空和交互状态筛选，包含隐藏但排除实际删除。关键词扫描有5000候选上限，覆盖受限须说明；旧历史缺少信息不填完整回合数。更新时间筛选与末条消息时间分开。
- `/admin/conversations/{id}` 按 seq 展示服务端已保存事实、清空边界、隐藏标志、逻辑回合与所有回答版本；查看旧版不切换采用版本。旧 payload 只作有限只读兼容，不覆盖消息事实。
- `/rounds/{id}` 的 `exec_view` 分七组：输入与上下文、路由与任务、历史恢复、改写与知识、生成/检查/修正、预算与异常、交付与保存。六类状态独立，旧版缺失明示未知。
- 任务详情消费源 `task_check` 的初判/变化/最终任务、依赖/缺口/整体组、实际消费者及完成/未完成原因；旧 NULL 不从旧 task_prep 补成通过。新增 `actual_usage` 展示服务端小计、覆盖及子问题→step_id→request_id：同一共享请求在各任务下引用相同身份并显示整次用量，DOM不重算执行总量。无任务的真实调用归执行共同步骤；请求/响应模型、HTTP状态、实际三项token与缺失、流式终帧、受理包/Prompt SHA/Schema来自保存事实，不展示Prompt正文或回填当前配置。
- 明细中的历史 id 不等于正文权限。`/rounds/{id}/context/{msg_id}` 要对话审计且该消息确在快照引用中；执行查看者不能由 id 扩大到全会话原文。敏感读取记审计，跳转目标继续校验自身权限。
- 实际绑定历史及对应原问句 ID 纳入执行可读引用集合，正文仍独立鉴权/检查存续。`/admin/conversations/{id}` 按源 qa_rounds 的 conv_id/logical_round_id/user_msg_id 与同截止精确关联各问句 actual_usage/executions，包含失败、取消和未保存Assistant尝试；回答版本仍按实际 exec_id 打开，旧缺关系未知，不从版本列表拼执行、不生成虚构版本或改变采用版本。详情/下钻有局部加载、失败/无权/删除提示及原范围返回；返回重鉴权并保持日期、截止、筛选/分页与版本选择，旧异步响应不能覆盖新工作区，读取不重放模型。

### 10.2 超管实际删除

`POST /admin/conversations/{conv_id}/purge` 要超管、明确 `confirm` 会话 id；与用户隐藏不同。操作先持久化 running，再设置 `purged_at`/隐藏及缓存屏障，阻断继续写入和来源副本读取；屏障失败不继续删正文。清理服务端消息、Runtime、Memory/索引，以及关联问题和测试副本中的正文。问题标题、现象、关闭依据和追加记录均清理；保留必要关系/状态和最小审计，不复制新正文。

响应含 op_id；重复请求返回已有操作，`GET /admin/purge-ops/{op_id}` 查持久状态。部分失败是 partial，不记成功；结果写入无法确定时503 `purge_result_unknown`，不能重试后猜成功。当前不承诺清理数据库备份、外部副本或已经被用户另存的内容。所有者普通 DELETE 不执行此清理。

## 11. 配置包、Prompt 与隔离测试

### 11.1 草稿、发布和版本

- 配置落盘 `DATA_DIR/kb-config.json`。`GET /config` 分别过滤参数/Prompt 的 writable、readonly、draft、published、history；同时返回权限、package_id、draft_rev、固定规则、话术池和预算。
- `GET /config` 另返回 `versions`：发布版本从初始 V1 起单调编号，按编号倒序，含 id/number/status/initial/previous_id/previous_number/reason；草稿修订独立于发布编号。编号和说明由原发布链只读投影，不改旧包或发布门禁。旧 `history` 每行 reason 属于其 `next_id`，页面按新版本归属展示；缺失说明不从相邻版本补造。
- `GET /config/versions/{package_id}` 返回 version 元信息及上一发布版本 before / 所选版本 after 的精确留存快照；初始版本 before=null，无上一快照则明确无法完整还原。前后均按参数/Prompt查看权限过滤；读取不补默认Prompt、不迁移、不保存、不调用模型。早期未留存正文显示未知，不能当作没有变更。
- 「版本管理」仅唯一当前草稿置顶，其余含当前生效包均按发布编号倒序；点击草稿对比当前生效→已保存草稿，点击发布版本对比上一发布版本→所选版本。差异分类为参数/Prompt/话术，显示具体旧值与新值；仅兼容存储的历史字段明确标注。恢复历史将替换已有唯一草稿时，页面先确认；发布、取消与原修订/门禁规则不变。
- 版本采用左侧列表、右侧稳定详情：默认选中唯一草稿，无草稿时选中当前生效版本；重复点击不收起。右侧展示分类数量、发布说明及按字段展开的具体差异。草稿显示编辑/测试/审阅入口，历史版本显示恢复为草稿，当前生效版本仅查看。换项/离页后的迟到结果不覆盖当前项，仅查看不改配置。窄屏将版本列表改为横向选择，详情放在下方。
- 审阅发布先读取原门禁预检；失败时留在草稿详情显示原因并提供测试入口，通过后打开居中确认弹窗，只展示草稿修订、修改分类数量、校验状态和必填说明，不重复全文差异。提交保留精确修订、操作幂等及原最终校验；提交中禁止重复操作，失败保留说明和草稿，取消只关闭弹窗。成功后自动选中新生效版本，其发布说明属于新版本。
- `GET /config` 的 `compatibility` 对有Prompt查看者返回保存草稿的协议静态状态（ok/message/slots），无草稿或无该权限为null。旧草稿提示缺口；点击 `POST /config/prepare-candidate` 才调用原 `build_candidate`，保留每个原正文前缀，仅给缺失的task_prep/rewriter/recall追加完整现行协议并冻结声明，保存新修订；参数/话术/预算和生效包不改。已兼容重复准备不新增修订，过期修订或无草稿409。新修订的旧测试失效，仍须实际测试。
- `GET /config/release-check?rev=` 在配置锁内对精确草稿重用原预算/兼容/发布门禁及实际覆盖证据，返回rev/ready/message/warnings，不产生发布操作或版本。测试结束显示完整预检结果；审阅前预检不通过时直接定位到测试Tab并说明缺口，不先提交失败发布。预检通过不代替最终提交时重新校验，也不代替填写发布说明。
- `PUT /config` 只保存草稿；可带期望 `rev`，冲突409 `draft_conflict`，冲突中的草稿也按权限过滤。混合字段必须同时满足各自查看和编辑；审计实际动作名为 `config_update`。
- `POST /config/publish` 须已审阅的精确 `rev`、非空说明并通过发布门禁。`op_id` 绑定操作类型和修订，重复同一操作返回已有结果；复用为别的操作/修订409。操作记录及单调修订跨重启保留；`/config/ops/{op_id}` 只查已完成结果。
- 发布、草稿、历史和操作记录一起以临时文件、fsync、原子替换保存；落盘失败回退内存。ask 受理时深拷贝生效包，在途执行不受后来发布影响。
- `POST /config/rollback` 将历史整包作为一次新发布，仍过门禁；含旧40条淘汰或 schema=v0/0 的包拒绝。页面走 `/config/restore-draft` 恢复历史整包为新修订草稿，审阅测试后再发布；`/config/discard` 只丢弃精确修订草稿，修订不归零。恢复/丢弃整包须两种查看和两种编辑。
- L1 10回合/5000tokens、最多一次修正、当前会话范围和取消40条淘汰均为固定规则，写入拒绝。Key、模型、collection 只读；已配置不代表可用。故障重试、分类兜底、在线换模型尚未接入。
- `history_recovery=false` 只停用历史追溯，L1 仍有效。显式追溯预算缺字段/空值/0不能发布启用；默认未配置预算使用代码默认有限值，不能解释为无限；parallel 不得大于 calls。
- ack 与 out_of_scope 两个话术池分别配置和取用，发布时都必须有启用文本，不互借；不得含密钥。旧 `history_turns` 与 `rewrite_prompt` 仅兼容存储，前者不再截断 L1、后者不再覆盖 Rewriter；`system_prompt` 仍实际生效。
- `prompt-protocol-bundle-v1` 记录受影响 task_prep/rewriter/recall Schema、effective-input/history-binding/task-check/llm-requests消费者版本、精确职责Prompt SHA及可选旧包来源身份。显式 `build_candidate` 只改副本，保留定制正文并追加完整现行结构模板；`freeze_candidate` 固定所有已接入职责实际正文。保存不等于真实输出通过；发布/回退校验模板、Schema/消费者与SHA成套一致。读取旧包不自动迁移，旧执行不补绑定；生产生效或草稿同步仍走对应授权与门禁。

### 11.2 Prompt 与页面行为

注册职责：router、task_prep、rewriter、check、repair、smalltalk、clarify、restate、recall 已接入；generate 为未接入，禁止保存 `prompts.generate`。已接入职责都读取执行所绑定包的正文，启动不以旧默认覆盖已发布正文。

`prompts.py/check_prompts` 当前只检查登记/接入状态、非空、职责必需关键词与 Router 禁词（tool_call/function_call/tools）。没有完整变量/Schema/渲染/长度静态验证，不能将保存成功等同于结构或模型质量通过。页面可以预览将发送的原文，预览不调用模型。

配置页为运行参数、Prompt 与话术、测试、版本管理及有权时的高级调试五个页签，切换不丢未保存配置输入；测试问题不进入保存内容或配置脏标记。已保存修改按参数/Prompt/话术分类，并在原字段及审阅差异标记草稿；固定规则只读。取消整包草稿后重新读取当前生效包，在原位置恢复参数、Prompt 和话术，历史版本保留。独立发布者可审阅发布但无保存按钮；离开未保存配置/角色须提示。发布先显示实际差异与非空说明，提交所审阅的修订，冲突不能自行抓新版本发布。取消审阅后隐藏说明不妨碍保存。旧页面异步响应不得覆盖新工作区；具体页面规则以 [管理站页面规则](../../design/kb-admin-ui/INDEX.md) 为准。

Prompt/话术编辑为左侧选择、右侧保留各自输入，支持按需查看当前生效正文；只读对比不参与草稿序列化或脏标记。话术编辑为正文与启用状态，不要求用户填写存储格式；保存仍提交原接口的整份变更和精确修订，不产生多个草稿。保存并去测试仅在保存成功后跳转，无内容变更不新增修订。

独立测试页以当前已保存草稿的固定测试方案为主：显示修改分类、匹配分组与总项数，一次「开始测试」运行完整方案，无需填写问题。固定方案包含原全部关键用例及匹配专项；手动试用放在次要折叠入口，不能替代固定测试或满足发布门禁。进度及逐项结果来自当前精确修订的实际运行，失败展开原因，区分未通过与运行异常，审阅入口取决于原预检 ready。保存新修订后清空本页旧结果资格；缺草稿显示编辑入口。对比/手动试问输入不进入配置保存，具体权限与证据要求见§11.3。

### 11.3 隔离调试与关键用例

- `POST /admin/test-runs` 异步202；GET列表/详情/compare读取持久结果，存储 `DATA_DIR/tests/book.json`，重启遗留 queued/running 标 interrupted。结果只给本人或超管，读取/对比时复核来源当前权限与有效性。
- 配置测试 Tab 默认使用服务端固定方案：`GET /config/test-plan?rev=` 沿 Prompt调试+Prompt查看+配置查看权限，仅对精确已保存草稿返回修改分类、方案版本/指纹、分组、固定输入/资料/历史、通过要求及本人/超管可见的同方案运行。读取不启动模型、不修改草稿或用户用例。
- 一键执行复用 `POST /admin/test-runs`，用途 `config_suite` 仅接受 `{purpose,rev,plan_id,case_id}`，服务端重新计算方案并冻结完整草稿；禁止替换问题、资料、断言、模式、来源或模拟依赖。原全部 critical 用例为公共基础检查，按 Prompt 职责、temperature、检索/重排、历史/预算及话术差异叠加版本化固定场景并去重；保留唯一草稿与版本号规则。固定场景不写入/覆盖用户用例表；其编号保留，正文、断言、资料和历史共同参与版本指纹。
- 原发布校验中的兼容性、预算、全部关键用例、协议/受影响职责覆盖、实际请求证据、配置指纹和精确修订要求均保留；自动匹配的固定场景追加相同标准的校验，不能用自由试问、模拟或仅客户端通过标记替代。方案/用例版本变化或草稿更新使相应证据失效。最终发布仍重新执行原门禁、要求发布说明并沿用操作幂等。
- 固定方案的核验状态、启用话术、明确期限数值/单位、追溯停用行为由服务端断言检查；停用历史查找时专项验证不调用追溯，不修改原注册 critical 用例的适用规则。澄清/闲聊的非空检查只代表对应基础响应能力，不代表完整语义质量评判。原 contains 断言的兼容语义保留。
- 测试主流程无需填写问题或选择执行选项，单次点击运行完整方案，展示进度及每项通过/未通过/运行异常，详情包含输入、要求、实际输出和断言结果。停止后不启动下一项；刷新读取同修订结果，不自动新增模型调用。固定知识场景使用冻结合成资料与真实模型/向量化/重排，不代表当前知识库的全量检索质量；规则自动检查不等同于自然语言质量全量判定。
- 配置页自由试问复用 `POST /admin/test-runs`，请求仅允许 `{purpose:"config_preview", input, rev}`；服务端固定整链路和受控真实知识读取，沿用调试三项权限并要求知识问答或知识源查看。额外执行选项返回400 `test_rejected`；无草稿、缺失/非整数/过期修订返回409 `draft_conflict`，在同一配置锁内校验并复制完整草稿，不能回退到生效包。`purpose` 随结果持久化；缺省仍是原有 debug，旧记录兼容读取。
- 测试 Tab 不展示模式/职责/材料/断言选择；未保存修改禁用开始，无草稿为空态。支持既有停止接口；固定方案一键运行原全部关键用例及匹配专项，复用冻结输入/断言并绑定精确修订。自由试问始终不能满足发布门禁；所有原有发布校验、历史版本恢复、权限及审计保留。发布/取消草稿后当前测试展示清空，历史测试仍保留；旧页面/旧修订响应不得回填新界面。
- `execution_facts` 保存测试域源任务事实、`config_binding` 和 `llm_requests`，实际请求完成/终态/中断时增量原子落盘；事实回调不接受客户端传入。详情增加服务端 actual_usage 与七组 view，旧记录未知；`POST /admin/test-runs/{id}/cancel` 保留调试三项权限、本人/超管和来源边界，终态返回 cancel_requested=false。取消/超时/重启保留已有事实，不重放；事实保存失败不能满足门禁。
- 高级调试入口位于配置内，统一须 Prompt调试+Prompt查看+配置查看；独立表单不参与配置序列化/脏标记，打开只读，不调用模型。往返保留输入，清除执行来源时失效缓存、移除原关联；新增用例后刷新可选列表。会话导入须对话审计、显式 message_ids；按 exec_id 导入须问答明细，仅给该次提问/回复，不能带入无权历史。真实知识须知识问答或知识源查看；合成输入不要求原文权限。
- 单职责走实际模型/解析器，整链路复用 `_ask_flow`。消息、Runtime、Memory 在测试副本中；Memory 独立 collection，embedding 计入预算；合成 Knowledge 明示合成。隐藏/清空/实际删除使来源副本失效，结果查询不能继续展示失效正文。
- 有限预算控制调用、步骤、估算tokens与秒数，默认16/24/24000/120；服务端分别计算 schema_ok、biz_resolved、预期拒答和断言，不信客户端 passed。simulate_tool 是模拟证据，不能冒充真实通过或满足发布。
- 对比独立标注输入、来源和时间基准是否相同。测试不写生产消息/Runtime/Memory、不计生产概览或热度；测试数据域单独统计，估算tokens不是供应商计费值。
- `/admin/test-cases` 当前仅GET列表、POST建立；建立须配置发布。关键用例必须同用例版本、精确配置修订与快照、来源仍有效且实际达到预期；未完成预算不能通过。无关键用例阻断发布，非关键失败仅警告。
- 发布关键用例可选携带固定 `messages` 合成历史输入（最多20条 / 总正文20000字，每条6000字）。仅接受消息/回合/执行身份、角色、正文、回答版本与当前标记；每回合须先提问并有且仅有一个当前回答。服务端生成序号与时间、标记 `synthetic_case`，与用例一起冻结版本；执行不得以生产来源或另组消息替换，门禁同时比对固定历史内容。它是显式测试输入，不代表真实用户对话；模型请求和断言仍须真实执行，原 simulate_tool 拒绝规则保留。配置页运行关键用例自动带入这些固定输入，无新增测试选项。
- 问答及隔离整链路的首次/再次改写事实保存完整解析结果，含 schema_version、query_task_ids、standalone_query 和原表达约束等字段；不得从阶段进入或最终任务集合倒推改写范围。旧缺失记录仍未知，不补填、不能据此满足相关发布断言。
- 发布按改动实际职责检查分支覆盖，两话术池各自经过对应分支；停用追溯可由整链路验证，不强制跑已停用 Recall。当前采用整修订保守失效，不复用无关字段变更前的旧测试；通过不保证零幻觉。
- 单职责历史查找可使用 `recall_result` 断言，明确允许的合法退出原因及是否要求空来源；无结果时允许既有 `not_found` / `no_progress`，同时拒绝协议错误、工具错误、虚构 sources/resolved/bound_sources/recovered_text。此断言不改变原门禁或其它用例断言。
- 用例版本不可覆盖，绑定输入、模式/职责、结构断言和知识材料；compare分别说明输入/来源/时间基准/材料/配置是否相同，左右实际量与估算独立展示。首次协议/消费者升级须覆盖普通表达、当前原话核验、指定旧版本、改写范围和整链路消费者五类断言；后续正文变动按实际受影响协议/职责覆盖。发布资格同时要求精确整数修订、配置SHA、受理绑定、来源有效、服务端断言达到预期、预算完整结束及持久实际HTTP请求身份/步骤/Prompt/Schema一致。模拟、客户端passed、进入某阶段或covered_slots不能代替实际请求；真实usage缺失保留未知，不补成0或推算。发布与回退仍由原ConfigStore原子/幂等机制执行，回退先restore-draft为新修订并完成该修订测试，不暗中再造修订或绕门禁。

## 12. 问题、知识来源与索引任务

### 12.1 问题闭环

`GET/POST /admin/issues`、`GET/POST /admin/issues/{id}`、`POST /admin/issues/{id}/notes`：问题处理权限、单一处理人、open/doing/closed，可重开；处理记录只追加。关联反馈、执行、索引任务或异常由服务端查源并绑定真实会话，不能信客户端 conv_id 或因此获得源正文权限。关联本身不复制长正文；实际删除清理副本，见 §10。

页面名为「问题跟踪」，默认先展示列表；新建抽屉复用原创建接口与权限。关闭必须有依据，声称已验证须有 retested；发布配置不自动关闭问题。反馈仍是提问人对特定版本的评价，管理员处理问题不改用户赞踩。详细反馈关联见 [反馈契约 §9](../kb-qa-feedback/contract.md#9-管理反馈列表与问题关联)。

编辑表单回填记录的当前状态、关闭结论和依据，复测确认不从既有状态推定；重开原因与关闭依据分别保留输入。同一选择内，追加记录与保存状态可并行提交；各次成功均刷新当前详情、各次失败均显示错误，不因另一提交先完成刷新而丢弃结果，详情读取仍只采用最新请求。切换问题、重新选择或离开页面后，旧详情成功/失败及旧提交的完成不得覆盖当前选择，旧表单不可继续发起写入；打开记录只读。

### 12.2 知识来源与任务

- `/admin/knowledge-sources`、`/admin/knowledge-sources/detail` 仅列受控 brief，详情返回当前块内容/hash/索引一致性。不存在或读取失败如实报错；不接纳任意路径或新来源，POST拒绝。来源列表游标分页。
- 来源页面左侧选择切片，右侧直接读对应安全 Markdown 正文；默认首条，筛选仅作用于已加载切片，更多内容沿原游标加载。hash/路径/索引核对信息与原始 Markdown 折叠；保留切片范围说明和未知/已变化状态，迟到响应不覆盖当前选择。无新正文接口、整篇读取或权限扩张；对话记忆覆盖仍不带聊天正文。
- `POST /reindex` 为 Knowledge 重建；`POST /admin/memory-backfill` 为 Memory 回填；`GET /admin/index-tasks`、`/{id}` 查任务，`POST /{id}/retry` 建新任务并关联原任务，保留旧失败记录。
- 重叠受理检查全部运行中任务，不能只查最近100条；MySQL命名锁串行受理。不同知识/Memory任务按范围冲突，部分失败计真实失败，不宣称完成；任务分页、阶段、进度和详情由 `index_tasks.py` 管理。
- `GET /admin/memory-coverage?conv_id=` 返回实际覆盖、应索引/已索引、空洞、积压、失败、generation、来源质量和 stale_ids；不带聊天正文。旧时间不可靠标受限，不能确定的数量为null。`manual_complete=false`，POST `/admin/memory-coverage/complete` 始终400 `manual_complete_forbidden`。
- 回填/重建不恢复用户隐藏或清空可见性；Memory 是派生索引，消息事实源与检索范围仍以 kb-qa §11 为准。

## 13. 审计、诊断与运行概览

### 13.1 写操作审计

审计字段含 op_id、result（accepted/success/failed/unknown）、error_code、object_type、操作者角色、changed_fields、before_ver/after_ver、relation、reason。高风险操作先持久 accepted，失败503 `audit_unavailable` 并阻断业务写；同一审计行补最终结果，补写失败保留 accepted 待核实，不重复执行或补造成功。敏感读取的审计尽力记录，失败不扩大读取权限。

密码、API Key、私钥、完整 Prompt/问答正文不进审计；明文变化以字段名、版本和关系表达。审计完整性计数为进程内观测，重启清零；页面空列表不能证明历史无失败。

### 13.2 诊断与异常

`GET /admin/diagnostics` 只主动探测 MySQL/Qdrant，不调用模型、不重建；消息、Runtime、Knowledge、Memory、模型、配置、审计分别呈现。Memory连接和绑定生效包读取当前状态，Key只说明已配置。事件存 `DATA_DIR/diag/events.jsonl`，5MB轮转并保留.1～.3；失败使用有界进程内缓冲（最多500），明确 observation.limited。

`GET /admin/diag-events`、`/{id}` 读事件，`POST /{id}/ack` 仅追加已查看记录，不解除保存阻塞/删除失败，也不代表故障修复。关联会话/执行入口仍查目标权限；日志不存消息正文。模型诊断只覆盖已有上报点，Router错误当前保留在Runtime，尚无对应旁路 model_error 事件，不能由“诊断无错误”断言链路无故障。

### 13.3 统计与热度

`GET /admin/overview` 默认生产域，默认7天、最大92天，按执行 created_at 和明确时区计算；真实SQL聚合，无旧前端缓存拼总数。请求/逻辑回合/执行、业务/技术/检查/保存、非知识分支、未知旧记录分别计数；比例须保留分子分母，不能把未知当成功或零失败。原调用次数来自call_usage；新增实际LLM用量从源llm_requests汇总，与调用次数/耗时/估算及embedding/rerank工具单位分列。测试域只读test book，生产来源不混入测试记录。

页面按「概览 / 使用与质量统计 / 模型用量」拆分，同一数据域/时间/截止快照切换，各指标旁展开口径。总览不请求需关注问答正文，获权入口进入问答服务端筛选列表。`activity` 复用本次已读取的源事实，生产接受条件与统计一致（schema_ver/logical_round_id 非 NULL），按显示时区聚合所选范围最后最多7日，仅日期/计数及未知时间计数；源读取失败为 null。`actual_usage.by_stage` 从同源已去重请求投影白名单职责、请求数、字段独立已知小计与完整性，其他职责归 other；无请求身份/账号/正文。估算不替代实际量，未知仍为 null，真实0保留。

`GET /rounds/usage` 在问答明细权限下按原问句logical_round_id、会话conv_id、since/until/cutoff和既有筛选只读源qa_rounds；失败/取消/未保存回答执行仍是来源，实际删除排除，隐藏/清空管理审计与用户Memory边界分开。返回source_exec_ids/request_ids、步骤/任务归属、各请求实际三项/已知缺失、同截止小计与覆盖。先按稳定request_id校验身份/归属再去重共享引用，不同真实重发保留；相同数量/token而换身份不能视为相同来源，冲突身份标不可靠。字段独立累计已知值，全部未知为null、真实0保持，total只加供应商total，缓存/估算不另加；读取失败503，不当空。

会话与概览直接消费同源服务端actual_usage和usage_query，不由DOM求和。数据概览权限只获得白名单聚合投影，不包含账号/会话/执行/请求身份或正文；下钻重新鉴权问答明细并保留原域/时间/截止/筛选。测试下钻为 `GET /admin/test-runs/usage`，沿Prompt调试+Prompt查看+配置查看、本人/超管与每个来源当前有效性读取独立test_run事实；撤销后副本及execution_facts不继续展示。加载、读取失败、无权/删除、无数据和旧关系/部分覆盖分别说明，返回/重读只读且不新增模型调用或自动业务重试。

`GET /admin/heatmap` 的v2口径按真正使用Knowledge且有选用功能的执行去重，旧记录另列。扫描有20000上限，coverage说明截断；chips旧 `/heatmap` 窗口5000仍单独兼容。问答“需关注”条件为非success或被踩，分页前筛选；不是“问题未处理”，关闭关联问题不改变历史执行结果。

## 14. 当前限制与验收边界

- Generate完整职责未接入；Prompt静态验证未覆盖原STEP所列完整变量/Schema/渲染/长度；关键测试用例只有建立与列表，没有编辑/删除接口。这些有效需求仍未完成，不因本次契约同步而取消。
- 诊断“是否仍在发生”等完整筛选/下钻、执行详情部分筛选尚未完整落地；Router旁路诊断缺口见 §13.2。真实模型输出质量、故障场景与供应商计费不由自动化替身测试证明。
- 发布结果采用整修订失效；故障重试/分类兜底/在线换模型未接入；不把模拟工具结果计作真实发布证据。
- 消息/版本/Memory的剩余边界见 kb-qa §12。开发批次与文档收尾的状态、历史证据和本轮验证分列在专题进度；不能据本契约宣称整个PRD已验收通过。
- 用户2026-10-14接受84.3%及既有20不符合/2歧义，将剩余业务及模型问题延期、冻结当前Prompt。该决定不豁免权限、协议、真实持久化、请求身份或发布门禁；工程/契约结算与生产发布分开。本期经用户确认已发布到指定的当前本机hayyo-docs，未发布草稿17或更换生效包；后续生产变更仍须相应授权。

<a id="correction-governance"></a>

## 15. 纠错审计、词库运营与样本删除

进入管理模块后，具有“配置查看”权限的账号可从左侧一级导航或 `/kb-admin/?view=lexicon` 打开纠错词库。默认页支持按词形、标准词和 ID 搜索及按类型筛选，展开条目可查字段。试跑与校验、版本记录、运行设置分别有独立页签，切换页签保留未保存的词库修改。直接访问同样核对查看权限。[管理工作台](../../../kb-admin/admin.js)

标准词的「依据章节」保存时必填，发布前须能定位到现行文档中的小节。仅建议、保留原词的表达规则可只关联目标标准词。启用的自动采用规则可以先存草稿，发布前必须有可定位的依据章节、审核过的精确匹配规则和至少一条正例及一条反例。表单会随处置方式标明章节要求，也可复用当前修订已填写的章节。[词库校验](../../../kb-api/app/correction_lexicon.py)

| 操作 | 所需权限和可读范围 |
|---|---|
| 查询输入 | 对话审计可在问答的“输入纠错”按接收时间、原句、候选、状态、修订或执行筛选。每次发送一行，续页沿用截止与游标。按会话及输入、修订、正式用户消息或执行的确切身份读取。旧消息显示“历史未采集”。 |
| 比对回答 | 对话审计可对照原句、生效问句、逐处决定及所选执行的实际检索。问答明细可开该执行的检索、证据检查与交付情况。两项权限兼具时可从两个入口往返。仅反馈汇总可见被评价的业务问句与回答版本。敏感读取记录访问对象、操作者。 |
| 样本建草稿 | 对话审计、配置查看及配置编辑齐备时，可从指定片段建立草稿。受限来源独立保存，每次打开来源都检查当前权限及原会话存续。公共规则使用单独编写的合成正反例。 |
| 试跑、发布 | 草稿按预期修订号保存。配置查看、Prompt 查看和 Prompt 调试可对确切修订试跑。配置查看、Prompt 查看和配置发布可审阅差异并发布已通过必测的确切修订。同一操作号可查询原回执。 |
| 独立回退与设置 | 词库回退核对当前生效身份、目标历史版本及当前草稿修订，替换草稿前明确确认。回退生成新的生效标识。检测开关和确认卡时长分别保存、分别生效。默认时长为 8 小时，已保存的卡沿用各自原截止和冻结候选。问答包与未发布问答草稿独立。 |
| 审计与删除 | 操作审计可按动作、操作者、时间、结果、操作号查编辑、试跑、发布、设置生效及回退。普通清空保留授权审计。超管确认彻底删除指定会话后，先阻断读取，再清除输入、修订、关联执行、消息、记忆索引及受限来源，处理问题摘录和测试副本。失败可见部分失败状态。已独立编写的规则仍可按版本查看。 |

输入列表和详情入口为 `/api/kb/admin/input-corrections`、`/lookup`，样本草稿及来源位于同前缀的 `/drafts`、`/source/{rev}`。词库接口前缀为 `/api/kb/config/correction`。有配置查看权限可读指定修订及首发草稿；保存草稿同时需要配置编辑并校验预期修订。发布门禁取该修订的固定用例与启用自动规则的合成正反例结果，自由试问不能取得发布资格。发布、回退、设置及逐次操作各有独立回执。检测详情按实际显示当前词库、备用快照、主动停用或不可用。[输入审计](../../../kb-api/app/correction_audit.py) · [受控来源](../../../kb-api/app/correction_sources.py) · [发布与运行设置接口](../../../kb-api/app/correction_routes.py)

本机联验使用隔离历史词库构造“虫子皮肤多少钱”的误报。保护规则通过 16 条发布检查，新输入放行，原样本保留原处置。仅回退词库后，两张卡仍分别维持 8 与 4 小时，问答包和待发布草稿可分别对账。普通清空后受限来源可读，彻底删除后来源及原输入返回 404，问题摘录显示“来源已删除”。[浏览器运营联验](../../../kb-admin/tests/correction-operations-loop.cjs) · [操作、时间与回执](../../design/duihua_jiucuo/execution/evidence/M8/运营闭环实测.json) · [权限与删除回归](../../../kb-api/tests/test_correction_governance.py)
