# 2026-06-16 记录

## 已完成
- 重构 [frontend/src/pages/NewsView.tsx](/Users/gaominghui/Desktop/hermes/jianweizhigu/frontend/src/pages/NewsView.tsx)。
- 首页改成“新闻冲击分析工作台”，包含左侧筛选、中间冲击轴和新闻流、右侧影响检查器。
- “波及链”视觉升级为“冲击地图”，改了 [frontend/src/components/BlastChainModal.tsx](/Users/gaominghui/Desktop/hermes/jianweizhigu/frontend/src/components/BlastChainModal.tsx)。
- 调整 [frontend/src/components/Layout.tsx](/Users/gaominghui/Desktop/hermes/jianweizhigu/frontend/src/components/Layout.tsx) 的宽度和移动端底部留白。
- 补了全局盒模型和横向溢出控制，见 [frontend/src/styles/globals.css](/Users/gaominghui/Desktop/hermes/jianweizhigu/frontend/src/styles/globals.css)。
- 写了前端改版方案文档 [FRONTEND_REVAMP_PLAN.md](/Users/gaominghui/Desktop/hermes/jianweizhigu/FRONTEND_REVAMP_PLAN.md)。
- 补做移动端收紧：
  - [frontend/src/pages/NewsView.tsx](/Users/gaominghui/Desktop/hermes/jianweizhigu/frontend/src/pages/NewsView.tsx) 外层容器从 `100vw` 计算宽改为 `w-full` + 响应式 padding。
  - 新闻行、影响检查器和筛选按钮增加 `min-w-0`、`truncate`、`break-words` 等约束。
  - [frontend/src/components/BlastChainModal.tsx](/Users/gaominghui/Desktop/hermes/jianweizhigu/frontend/src/components/BlastChainModal.tsx) 弹窗宽度改为父容器内 `100%`，小屏节点尺寸收紧。
  - [frontend/src/styles/globals.css](/Users/gaominghui/Desktop/hermes/jianweizhigu/frontend/src/styles/globals.css) 降低 `.card` specificity，让组件里的 `p-0` / `p-4` 等工具类能覆盖默认卡片 padding。

## 已验证
- `npm run build` 通过。
- 桌面端视觉方向已确认，整体更像投研工作台。
- `git diff --check` 通过。
- 390px headless 截图可以打开页面骨架；真实新闻列表内容态未完成验证，因为本地 Vite `/api` 代理到 `110.42.189.221:8001` 超时。

## TODO
- API 能正常返回后，重新用 390px 检查新闻列表和冲击地图内容态是否还有横向溢出。
- 右侧影响检查器后续可考虑做成移动端抽屉或底部面板。
- 需要时再做 commit / deploy。

## 当前状态
- 代码改动已落盘，但还没提交。
- Vite 预览当前跑在 `http://127.0.0.1:5174/`。
- 临时 Chrome 截图进程已清理。
