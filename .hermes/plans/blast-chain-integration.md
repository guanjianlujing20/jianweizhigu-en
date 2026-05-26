# 波及链爆炸图 — 集成计划

## 目标

在新闻卡片上新增「波及链」按钮，点击弹出模态框，展示该条新闻对公司影响的爆炸扩散动画。

## 数据来源

每条 `NewsItem` 已有：
- `item.top_companies` — 受影响的公司列表（含公司名、评分、原因、是否直接）
- `item.title` — 新闻标题，作为中心节点标签
- `item.impact_count` — 波及公司数量

`CompanyImpact` 字段：
```
code, short_name, industry, score, reason, is_direct, decay_rate, confidence
```

## 实现步骤

### 1. 新建组件 `BlastChainModal.tsx`

路径：`frontend/src/components/BlastChainModal.tsx`

接收 props：
- `open: boolean`
- `onClose: () => void`
- `newsTitle: string`
- `companies: CompanyImpact[]` — 从 `item.top_companies` 传入

组件结构：
- 模态框背景遮罩 + 居中容器（800×640px）
- 内嵌 SVG + GSAP 动画
- 与 demo-blast.html 相同的爆炸入场逻辑：
  1. 冲击波圆环扩散
  2. 中心"石头"节点弹出 + 涟漪动画
  3. 连线从中心画向各公司
  4. 公司卡片逐行飞入
  5. 原因标签浮现
  6. 公司间关系线浮现

### 2. 核心逻辑（从 demo-blast.html 移植）

| 模块 | 说明 |
|---|---|
| **数据映射** | `companies` → 按 `is_direct` 分内外圈，`score` 定颜色 |
| **力导向布局** | 用 d3-force，5~10 个节点量级，物理弹开 |
| **连线绘制** | SVG `<line>`，颜色 = 利好红/利空绿 |
| **节点渲染** | HTML div 卡片（名称 + 评分圆头） |
| **拖拽** | pointer events，所有连线实时跟随 |
| **动画** | GSAP timeline，冲击波 → 中心 → 连线 → 节点 → 标签 |
| **公司间关系** | 竞对、同业、上下游等标签（通过行业字段自动推断） |

### 3. 嵌入 NewsView

在卡片右上角「波及 N 家」标签旁加按钮：

```tsx
{item.impact_count > 0 && (
  <button onClick={() => setBlastItem(item)}>
    查看波及链
  </button>
)}
```

全局 state `blastItem` — 非 null 时渲染 `<BlastChainModal>`。

### 4. 技术决策

| 选项 | 选择 |
|---|---|
| 布局方式 | CSS radial + 少量 d3-force（demo 已验证） |
| 动画引擎 | GSAP（已在项目中） |
| 节点可拖拽 | 原生 pointer events（demo 已验证） |
| 公司间关系 | 简单规则：同行业 → 同业，不同行业 → 上下游 |
| 模态框 | 自定义 div + fixed 定位（无第三方依赖） |
| 代码复用 | 直接移植 demo-blast.html 的 HTML+CSS+JS 逻辑，适配 React |

### 5. 估算工作量

- 组件框架 + 模态框样式：~30 min
- 数据映射 + 布局计算：~20 min
- SVG 连线 + 节点渲染：~30 min
- GSAP 动画移植：~30 min
- 拖拽 + 连线联动：~20 min
- 嵌入 NewsView：~10 min

**总计约 2~2.5 小时**

### 6. demo 文件

当前原型：`frontend/public/demo-blast.html`
