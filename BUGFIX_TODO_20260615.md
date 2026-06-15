# 见微知股 Bugfix TODO - 2026-06-15

## 当前状态

- 本轮 bugfix 已完成代码修改。
- 本文档记录已发现问题、实际修改项和验证清单。
- 本地验证已通过。
- 部署前线上版本记录为 `4173ec0`。
- 后续提交要求：只提交 Gitee，不提交 GitHub。

## 已确认通过的检查

- `python3 -m compileall backend/app` 通过。
- `python3 -m compileall backend/scripts` 通过。
- `npm run build` 通过。
- `git diff --check` 通过。
- 后端路由导入检查确认 SPA catch-all 已注册 `GET` 和 `HEAD`。
- 线上接口抽样正常：
  - `https://jianweizhigu.com/api/v1/health`
  - `https://jianweizhigu.com/api/v1/timeline?limit=1`
  - `https://jianweizhigu.com/api/v1/daily`

## 已发现问题与计划修改

### 1. 波及链弹窗事件监听累积

涉及文件：

- `frontend/src/components/BlastChainModal.tsx`

问题：

- `useEffect` 每次打开弹窗都会创建 DOM 节点、GSAP timeline，并给中心节点绑定 `pointerdown`。
- 当前没有 cleanup。
- 多次打开后可能出现事件重复触发、拖拽异常、内存增长。

计划修改：

- 已在 `useEffect` 内收集需要清理的节点、事件处理函数和 timeline。
- effect 已返回 cleanup：
  - kill 当前 GSAP timeline。
  - 移除动态创建的 `.blast-node`、`.blast-eline`、`.blast-rlabel`、`.blast-rline`。
  - 清空 SVG 子节点。
  - 移除中心节点 `pointerdown` 监听。
  - 清理 tooltip 状态和 ref 数组。

### 2. 华尔街见闻筛选分页不准确

涉及文件：

- `frontend/src/pages/NewsView.tsx`
- `backend/app/api/timeline.py`

问题：

- 前端选择“华尔街见闻”时没有把 source 传给后端，而是拉全部新闻后在前端过滤 `wallstreetcn_live` / `wallstreetcn_article`。
- 这会导致分页和总数不准确。
- 如果第一页没有华尔街见闻新闻，页面可能显示暂无，但后续页其实有数据。

计划修改：

- 后端 `timeline` 接口已支持 `source=wallstreetcn` 时映射为：
  - `wallstreetcn_live`
  - `wallstreetcn_article`
- 前端选择“华尔街见闻”时已正常传 `source=wallstreetcn`。
- 已移除前端的二次 source 过滤，避免分页错位。

### 3. 反馈表缺少主迁移

涉及文件：

- `backend/app/migrations.py`
- `backend/app/api/feedback.py`

问题：

- `/api/v1/feedback` 写入 `feedbacks` 表。
- 主迁移没有创建 `feedbacks` 表。
- 当前服务器可能已经通过手工脚本创建过，但新环境会导致反馈接口 500。

计划修改：

- 已在 `MIGRATIONS` 中加入 `CREATE TABLE IF NOT EXISTS feedbacks (...)`。
- 已为 `content` 和 `contact` 增加长度校验，避免超大请求写入数据库。

### 4. AI 评分返回值校验不足

涉及文件：

- `backend/app/engine/scorer.py`

问题：

- 模型返回的 `score` 如果不是数字，当前 `float(...)` 会抛异常。
- 一个坏评分会导致整条新闻评分流程回滚。
- 新闻可能一直停留在未评分状态，后续反复重试。

计划修改：

- 已增加安全转换函数：
  - `score` 非数字则跳过该 impact。
  - `confidence` 非数字则默认 `0.7`。
  - `is_direct` 做布尔归一。
- 单条 impact 异常只跳过该 impact，不影响整条新闻后续评分。

### 5. 新闻标题保存长度超过模型定义

涉及文件：

- `backend/app/collectors/base.py`
- `backend/app/models/news.py`

问题：

- `News.title` 定义为 `String(256)`。
- 保存时使用 `title[:500]`。
- 超长标题可能插入失败，导致新闻被跳过。

计划修改：

- 已采用保守方案：保存时改为 `title[:256]`，避免数据库迁移风险。

### 6. 根路径 HEAD 返回 405

涉及文件：

- `backend/app/main.py`

问题：

- `GET /` 正常返回前端页面。
- `HEAD /` 返回 `405 Method Not Allowed`。
- 浏览器访问不受影响，但 HEAD 健康检查可能误报。

计划修改：

- 已为 SPA catch-all 增加 `HEAD` 路由。
- 对非 API 路径返回空响应。
- 对 `api/*` 仍返回 404。

### 7. 维护脚本和当前数据库模块命名不一致

涉及文件：

- `backend/scripts/create_tables.py`
- `backend/scripts/test_collectors.py`

问题：

- 脚本引用 `from app.database import engine`。
- 当前数据库模块实际是 `async_engine` / `sync_engine`。
- 这些脚本不是线上主流程，但新环境初始化或手工测试会失败。

计划修改：

- 已将相关异步脚本里的 `engine` 改为 `async_engine`。

### 8. `force_score.py` 使用 `eval`

涉及文件：

- `backend/scripts/force_score.py`

问题：

- 使用 `eval(resp.choices[0].message.content)` 解析模型输出。
- 这是维护脚本风险，不建议保留。

计划修改：

- 已改为 `json.loads(...)`。
- 已增加评分和布尔值安全转换。

## 建议修复顺序

1. 反馈表迁移。
2. 评分返回值安全校验。
3. 华尔街见闻后端筛选和前端分页修复。
4. 波及链弹窗 cleanup。
5. 标题长度截断。
6. 根路径 HEAD。
7. 维护脚本修复。
8. `force_score.py` 去掉 `eval`。

## 验证清单

本地验证：

- `python3 -m compileall backend/app`
- `python3 -m compileall backend/scripts`
- `npm run build`
- `git diff --check`

线上验证：

- `curl -sS https://jianweizhigu.com/api/v1/health`
- `curl -sS 'https://jianweizhigu.com/api/v1/timeline?source=wallstreetcn&limit=5'`
- `curl -sS 'https://jianweizhigu.com/api/v1/timeline?limit=1'`
- `curl -sS 'https://jianweizhigu.com/api/v1/daily'`
- `curl -sS -I https://jianweizhigu.com/`
- 浏览器检查：
  - 首页有内容。
  - 华尔街见闻筛选能正确分页。
  - 波及链弹窗反复打开、拖拽不重复触发。
  - 反馈提交不报错。

## 部署提醒

- 只 push 到 Gitee：`origin`。
- 不 push GitHub。
- 服务器 `/root/jianweizhigu` 从 Gitee 拉取。
- 服务器上已有未跟踪文件 `frontend/src/pages/NewsView.tsx.bak`，除非用户明确要求，不删除。
