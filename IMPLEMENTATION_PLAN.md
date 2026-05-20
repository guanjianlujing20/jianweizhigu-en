# 见微知股 — 详细实施方案

> 基于 PRD v1.0 的技术实施方案
> 2026-05-20

---

## 一、关键决策记录

| 决策点 | PRD原方案 | 最终决定 | 理由 |
|--------|----------|---------|------|
| AI模型 | GPT-4o-mini | **DeepSeek v4 Flash** | 已有API Key，中文能力强，日均成本~$0.10 |
| 公司覆盖 | 100家（MVP） | **全量~4600家** | 已有全量数据，不做白不做 |
| 部署服务器 | — | **110.42.189.221** | 用户已有服务器 |
| 前端框架 | Next.js | **Taro 3+ (React)** | 一套代码编译到 Web + iOS App + Android App + 微信小程序 |
| 新闻源 | 6个信源 | **优先接入3个** | 逐步扩展，先接最可靠的 |

---

## 二、技术架构总览

```
                            ┌──────────────────────┐
                            │    Cloudflare CDN      │
                            │  (静态资源 + HTTPS)    │
                            └──────────┬───────────┘
                                       │
                            ┌──────────┴───────────┐
                            │    Nginx 反向代理      │
                            │  /api/* → backend     │
                            │  /* → frontend        │
                            └──────┬──────────┬─────┘
                                   │          │
                            ┌──────┴──┐ ┌─────┴────────┐
                            │ Frontend │ │   Backend     │
                            │ Taro H5 │ │ FastAPI:8000  │
                            │ :3000   │ │               │
                            │         │ │ API路由       │
                            │ Web     │ │ 新闻采集器    │
                            │ iOS App │ │ AI评分引擎    │
                            │ Android │ │ 衰减调度      │
                            │ 小程序  │ │ 波及推理      │
                            └─────────┘ │ 知识图谱      │
                                        └──────┬────────┘
                                               │
                            ┌──────────────────┴──────────┐
                            │    PostgreSQL + Redis        │
                            │  companies  news  scores     │
                            │  + Redis缓存热点评分        │
                            └─────────────────────────────┘

              ▲ 外部信源
              │
    ┌─────────┴──────────┐
    │ RSS/API 采集器       │
    │                      │
    │ 上交所(sse) ── JSONP │
    │ 深交所(szse) ── POST │
    │ 华尔街见闻 ── REST  │
    │ (后续扩展更多)       │
    └──────────────────────┘
```

---

## 三、前端跨平台方案详解

### 3.1 为什么选 Taro 3+

| 方案 | Web | iOS App | Android App | 微信小程序 | 评价 |
|------|:---:|:--------:|:-----------:|:----------:|------|
| **Taro 3+** | ✅ H5 | ✅ RN | ✅ RN | ✅ 原生 | **推荐** |
| Uni-app | ✅ H5 | ❌ WebView | ❌ WebView | ✅ 原生 | App体验差 |
| Flutter | ⚠️ | ✅ | ✅ | ❌ 不支持 | 不能做小程序 |
| React Native | ✅ via RN Web | ✅ | ✅ | ❌ 不支持 | 不能做小程序 |
| Next.js | ✅ SSR | ❌ | ❌ | ❌ 不支持 | 需全部重写 |

### 3.2 Taro 编译输出

**同一份代码，不同平台：**

```
src/pages/timeline/index.tsx
  ├── build/h5/            → Web 网站 (部署到 Nginx)
  ├── build/weapp/         → 微信小程序 (上传到微信)
  └── build/rn/            → React Native (打包 iOS/Android)
```

**代码复用率：85-95%**
- 共用部分：组件、状态管理、API 调用、样式
- 平台差异部分（~10%）：用 `process.env.TARO_ENV` 条件编译

```typescript
// 示例：条件编译
if (process.env.TARO_ENV === 'weapp') {
  // 微信小程序特有的逻辑（如 wx.login）
} else if (process.env.TARO_ENV === 'rn') {
  // RN 特有的逻辑（如推送通知）
}
```

### 3.3 技术栈

| 层 | 技术 | 说明 |
|----|------|------|
| UI 框架 | **Taro 3+** (React) | JD.com 出品，React 语法 |
| 样式 | **Tailwind CSS** (via unocss) | 与 PRD 设计规范兼容 |
| 状态管理 | **Zustand** | 轻量，跨平台一致 |
| 图表 | **ECharts** (taro-echarts) | 情绪趋势图 |
| HTTP | **axios** | API 调用 |
| 打包 | H5: Webpack / 小程序: 微信IDE / RN: Metro |

---

## 四、数据流设计

### 4.1 核心数据流

```
[新闻源] → 采集器 → [news表] → AI评分引擎 → [scores表] → API → 前端
                                                     ↑
                                             衰减调度(每60s)
```

### 4.2 公司知识图谱（已就绪）

我们已经有的数据（`ashare_full_profiles.csv`，4597家公司）：

| 字段 | 来源 | 状态 |
|------|------|------|
| 股票代码 | akshare | ✅ 已有 |
| 公司全称 | akshare | ✅ 已有 |
| 简称 | akshare | ✅ 已有 |
| 行业归属 | akshare | ✅ 已有 |
| 主营业务 | akshare | ✅ 已有 |
| 经营范围 | akshare | ✅ 已有 |
| 公司简介 | akshare | ✅ 已有 |
| 上市日期 | akshare | ✅ 已有 |
| **上下游关系** | **需补充** | ⏳ V2 阶段 |
| **竞争对手** | **需补充** | ⏳ V2 阶段 |

**MVP 直接使用现有数据**，上下游和竞争对手关系在 V2 迭代。

---

## 五、新闻源接入方案

### 5.1 首批接入（P0，Day 3-4）

按接入难度从易到难：

| # | 信源 | 接入方式 | 难度 | 采集频率 | 推荐等级 |
|:-:|------|---------|:----:|:--------:|:--------:|
| 1 | **华尔街见闻** | REST API（无需认证） | ⭐ | 每5分钟 | **B+** |
| 2 | **上交所公告** | JSONP + Referer | ⭐⭐ | 每10分钟 | **S** |
| 3 | **深交所公告** | POST JSON + Referer | ⭐⭐ | 每10分钟 | **S** |

### 5.2 华尔街见闻 API（最佳首选）

```bash
# 快讯（短线交易者最爱）
GET https://api-one.wallstcn.com/apiv1/content/lives?channel=a-stock-channel&limit=50
→ 返回实时快讯，含正文、时间、分类

# 文章
GET https://api-one.wallstcn.com/apiv1/content/articles?period=day&limit=20
→ 返回当日深度文章
```

**优点**: 完全开放，无需任何认证，纯文本 JSON，覆盖 A 股实时快讯。

### 5.3 后续扩展信源（P1，V2 阶段）

| 信源 | 接入方式 | 难度 |
|------|---------|:----:|
| 证券时报 | HTML 爬取 kuaixun.stcn.com | ⭐⭐⭐ |
| 财联社 | 需逆向签名算法 | ⭐⭐⭐⭐⭐ |
| 澎湃新闻 | Headless browser | ⭐⭐⭐⭐ |

### 5.4 新闻过滤策略

```
原始新闻 → 标题/正文
         → 去重（URL 精确 + 标题模糊）
         → 过滤（排除：娱乐、体育、八卦、广告）
         → 实体识别（匹配公司名/股票代码）
         → 如果匹配到任何公司 → 入库并触发AI评分
         → 如果未匹配到任何公司 → 暂存，日终清理
```

---

## 六、AI 评分引擎（DeepSeek）

### 6.1 模型选择

| 项 | 值 |
|---|-----|
| 模型 | **deepseek-v4-flash** (非思考模式) |
| 日调用量 | ~50条新闻 × 2次（解析+评分）= 100次 |
| 每次 Token | ~4K-6K（含 few-shot 示例） |
| 日成本 | ~$0.10 |
| 月成本 | **~$2-3** |

### 6.2 评分流程（两阶段）

**阶段1：新闻解析**

```
输入：新闻标题 + 正文(≤2000字)
输出：{ entities: [...], news_type, sentiment, summary, confidence }

→ 识别新闻中提到的实体（公司名、产品、政策）
→ 分类新闻类型（policy/earnings/supply/lawsuit/industry/hr/rumor）
→ 初步情绪判断
```

**阶段2：定向评分**

```
输入：解析结果 + 匹配的公司列表
输出：每家公司 { code, score(-1~+1), reason, is_direct }

→ 对每条新闻-公司对进行评分
→ 附带评分原因（可解释性）
→ 使用 few-shot 示例提升稳定性
```

### 6.3 Few-shot 设计（复用 PRD 附录）

```python
FEW_SHOT_EXAMPLES = [
    {
        "news": "特斯拉砍单宁德时代，供应商通知将减少电池采购量",
        "output": [
            {"code": "300750", "score": -0.85, "reason": "被大客户砍单直接影响", "is_direct": True},
            {"code": "300014", "score": 0.30, "reason": "竞争对手可能承接订单", "is_direct": False},
            {"code": "002460", "score": -0.15, "reason": "上游需求减少的间接影响", "is_direct": False},
        ]
    },
]
```

### 6.4 波及推理（V2）

MVP 阶段先用规则引擎实现简单的波及：
- **同行共振**: 同行业公司 ±score × 0.15
- **竞争反向**: 竞争对手 ±score × -0.3

---

## 七、MVP 两周开发计划

### 7.1 时间线

```
第1周 ──── 后端核心
第2周 ──── 前端 + 部署上线
```

### 7.2 详细排期

#### Day 1：项目脚手架 + 数据库
- 创建项目目录结构 `jianweizhigu/`
- PostgreSQL 建表（companies, news, scores, news_sources）
- FastAPI 骨架 + config + DB 连接
- Redis 集成

#### Day 2：公司知识图谱导入
- 把 `ashare_full_profiles.csv` 导入 companies 表
- 验证 4597 条数据完整
- 创建知识图谱查询接口

#### Day 3：新闻采集器 v1
- 华尔街见闻 API 采集器（REST API，最简单）
- 上交所公告采集器（JSONP + Referer）
- 基础入库流程

#### Day 4：新闻采集器 v2 + 过滤
- 深交所公告采集器（POST JSON + Referer）
- 去重逻辑（URL 精确 + 标题模糊）
- 非财经新闻过滤器
- 采集器定时调度（APScheduler）

#### Day 5：AI 评分引擎
- DeepSeek API 集成
- 新闻解析 prompt + 定向评分 prompt + few-shot
- JSON mode 输出解析
- 评分结果入库

#### Day 6：API 开发
- `GET /api/v1/timeline`（炸弹时间线）
- `GET /api/v1/companies/{code}`（公司详情）
- `GET /api/v1/search`（全局搜索）
- 衰减计算（实时模式）

#### Day 7：后端集成测试
- 端到端跑通：采集 → 入库 → 评分 → API 返回
- 错误处理 + 降级策略
- 日志 + 监控

#### Day 8：前端脚手架（Taro）
- 初始化 Taro 项目（React + TypeScript + Tailwind）
- 基础组件 + API 封装
- 路由设计

#### Day 9：炸弹时间线
- 新闻卡片列表组件
- 受影响公司排名（带上评分进度条）
- 信源等级标签
- 展开/收起交互

#### Day 10：公司仪表盘
- 综合冲击评分卡片
- 近 7 天相关新闻列表
- 情绪趋势图（ECharts）
- 关联公司展示

#### Day 11：搜索 + 筛选器
- 全局搜索框
- 类型/信源/时间筛选器
- 搜索联调

#### Day 12：衰减 + 波及 UI
- 衰减百分比展示
- 波及标记（直接/波及/竞对）
- 响应式适配

#### Day 13：Docker + 部署
- Docker Compose 编排
- Nginx 配置（反向代理）
- 部署到 110.42.189.221（需先配置 SSH）

#### Day 14：上线
- 域名配置（jianweizhigu.com）
- Cloudflare CDN
- Bug 修复
- Beta 标注

---

## 八、部署方案

### 8.1 服务器配置

| 项 | 值 |
|---|-----|
| IP | 110.42.189.221 |
| 服务 | Docker Compose |
| 容器 | postgres, redis, backend(fastapi), frontend(nginx) |
| 域名 | jianweizhigu.com (已有) |

### 8.2 SSH 前置工作

**你需要手动执行一次：**（因为我本地 SSH 还没通）

```bash
# 在本机（macOS）执行
cat ~/.ssh/id_rsa.pub | ssh root@110.42.189.221 "mkdir -p ~/.ssh && cat >> ~/.ssh/authorized_keys"

# 或者如果你的服务器用密码登录，先密码登录一次：
ssh-copy-id -i ~/.ssh/id_rsa.pub gaominghui@110.42.189.221
```

### 8.3 Docker Compose

同 PRD 基本一致，增加一阶段构建：

```yaml
services:
  postgres:    # PostgreSQL 15
  redis:       # Redis 7
  backend:     # FastAPI + uvicorn
  frontend:    # Nginx 托管 Taro H5 静态文件
```

---

## 九、V2 迭代计划（MVP之后）

| 功能 | 说明 | 优先级 |
|------|------|:------:|
| 公司仪表盘完整版 | 完整情绪趋势图 + 行业对比 | P1 |
| 供应链波及推理 | 上下游 + 竞争对手波及计算 | P1 |
| 衰减模型上线 | 动态衰减 + UI 展示衰减百分比 | P1 |
| 扩展至 500+ 公司 | 知识图谱补充上下游/竞争对手 | P1 |
| 小程序开发 | Taro 编译到微信小程序 | P2 |
| 情绪趋势图 | 30 天趋势 ECharts | P2 |
| 更多信源 | 证券时报、财联社 | P2 |
| 性能优化 | Redis 缓存、CDN | P2 |

---

## 十、风险与注意事项

1. **SSH 免密登录** — 需要你先将公钥添加到服务器
2. **DeepSeek API 稳定性** — 准备降级方案（规则引擎兜底）
3. **上交所/深交所 API 可能改版** — 采集器设计为易替换模式
4. **Taro RN 编译** — 移动端 App 在 V2 阶段重点打磨，MVP 先做 Web + 小程序
5. **新闻质量** — 华尔街见闻快讯质量最高，优先保障；交易所公告最权威但格式最枯燥

---

> 📌 计划已就绪，如果你对以上方案没有疑问，我们明天从 **Day 1**（项目脚手架 + 数据库建表）开始动手。
