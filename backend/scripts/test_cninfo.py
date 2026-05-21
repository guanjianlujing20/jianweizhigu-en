#!/usr/bin/env python3
"""测试 Cninfo — 打印原始响应"""
import sys, json, httpx
sys.path.insert(0, '/root/jianweizhigu/backend')

API_URL = "https://www.cninfo.com.cn/new/disclosure"
headers = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Content-Type": "application/x-www-form-urlencoded",
    "Referer": "https://www.cninfo.com.cn/new/commonUrl?url=disclosure/list/notice",
    "X-Requested-With": "XMLHttpRequest",
}
payload = "stock=&pageNum=1&pageSize=3&tabName=fulltext&plate=szse&stock=&searchkey=&secid=&category=&trade=&column=szse_latest&sortName=createdate&sortType=desc&isHLtitle=true"

import asyncio

async def test():
    async with httpx.AsyncClient(timeout=15) as client:
        resp = await client.post(API_URL, data=payload, headers=headers)
        print(f"Status: {resp.status_code}")
        print(f"Content-Type: {resp.headers.get('content-type', '?')}")
        text = resp.text
        print(f"First 100 chars: {text[:100]}")
        if 'class' in text[:200]:
            print("→ HTML 响应（非 JSON），可能缺 Cookie")
        else:
            try:
                d = resp.json()
                items = d.get("classifiedAnnouncements", [])
                if items:
                    print(f"→ JSON 有效，公告组数: {len(items)}")
            except Exception as e:
                print(f"→ JSON 解析失败: {e}")

asyncio.run(test())
