#!/usr/bin/env python3
"""探索 akshare 可用函数"""
import akshare as ak

# 查找所有与 announcement/news/stock_sse 相关的函数
targets = ['announce', 'news', 'sse', 'szse', 'global', 'finance', 'eastmoney', 'flash', 'live']
all_funcs = [f for f in dir(ak) if any(t in f.lower() for t in targets) and not f.startswith('_')]
print(f"共找到 {len(all_funcs)} 个相关函数:")
for f in sorted(all_funcs):
    print(f"  ak.{f}")
