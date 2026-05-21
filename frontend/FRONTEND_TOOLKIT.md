---
name: frontend-toolkit
description: "见微知股前端工具包 — shadcn/ui + Linear 设计系统 + Tailwind CSS v4"
version: 1.0.0
author: Hermes Agent
platforms: [macos, linux]
---

# 前端工具包 (Frontend Toolkit)

## 技术栈
- **框架**: Vite 5 + React 18 + TypeScript
- **CSS**: Tailwind CSS v4 + Linear 设计系统
- **UI 组件**: shadcn/ui (Radix 基座)
- **状态管理**: Zustand

## 组件
`src/components/ui/` — shadcn 风格组件：
- `card.tsx` — Card, CardHeader, CardTitle, CardContent, CardFooter
- `badge.tsx` — Badge (variant: default/positive/negative/outline)
- `button.tsx` — Button (variant: default/ghost/icon)

## 设计 Token (Linear 风格)
定义在 `src/styles/globals.css` 的 `@theme` 中：

| CSS 变量 | 值 | 用途 |
|----------|-----|------|
| `--color-bg-primary` | `#08090a` | 页面背景 |
| `--color-bg-panel` | `#0f1011` | 面板背景 |
| `--color-bg-surface` | `#191a1b` | 卡片/表面 |
| `--color-text-primary` | `#f7f8f8` | 主文字 |
| `--color-text-secondary` | `#d0d6e0` | 副文字 |
| `--color-brand` | `#5e6ad2` | 品牌色 |
| `--color-brand-accent` | `#7170ff` | 强调色 |
| `--color-success` | `#10b981` | 成功/利好 |
| `--color-error` | `#ff1744` | 错误/利空 |

## 使用方式

```tsx
import { Card, CardTitle, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

// 示例
<Card>
  <CardTitle>新闻标题</CardTitle>
  <CardContent>
    <Badge variant="positive">+0.85</Badge>
    <Badge variant="negative">-0.50</Badge>
  </CardContent>
</Card>
```

## 安装新 shadcn 组件
```bash
cd ~/Desktop/hermes/jianweizhigu/frontend
npx shadcn@latest add [component-name] --yes
```

## Tip
- Linear 的字体设置: Inter Variable + `font-feature-settings: "cv01", "ss03"`
- 暗色背景层级: `#08090a` → `#0f1011` → `#191a1b` (越浅越靠前)
- 评分正负极: positive=green, negative=red
