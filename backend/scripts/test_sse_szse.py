#!/usr/bin/env python3
"""测试上交所和深交所公告API"""
import json, re, httpx, sys
from datetime import datetime, timezone

def test_sse():
    print("=" * 50)
    print("测试上交所公告 API")
    print("=" * 50)

    # SSE uses JSONP with Referer
    endpoints = [
        # 方式1: 旧版 queryBulletinStock
        {
            "url": "http://query.sse.com.cn/security/stock/queryBulletinStock.do",
            "params": {
                "jsonCallBack": "jsonpCallback",
                "isPagination": "false",
                "pageHelp.pageSize": 3,
                "pageHelp.pageNo": 1,
                "securityType": "0101",
                "reportType": "ALL",
            },
        },
        # 方式2: 新版 latestBulletin
        {
            "url": "https://query.sse.com.cn/infodisplay/queryLatestBulletinNew.do",
            "params": {
                "jsonCallBack": "jsonpCallback",
                "isPagination": "false",
                "pageHelp.pageSize": 3,
                "pageHelp.pageNo": 1,
                "securityType": "0101",
                "reportType": "ALL",
                "sdate": "20260501",
                "edate": "20260520",
            },
        },
        # 方式3: companyBulletin
        {
            "url": "http://query.sse.com.cn/security/stock/queryCompanyBulletinStock.do",
            "params": {
                "jsonCallBack": "jsonpCallback",
                "isPagination": "false",
                "pageHelp.pageSize": 3,
                "pageHelp.pageNo": 1,
                "securityType": "0101",
                "reportType": "ALL",
            },
        },
    ]

    for i, ep in enumerate(endpoints, 1):
        try:
            resp = httpx.get(
                ep["url"], params=ep["params"],
                headers={
                    "Referer": "http://www.sse.com.cn/",
                    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
                    "Accept": "*/*",
                },
                timeout=10,
            )
            text = resp.text
            m = re.search(r"jsonpCallback\((.*)\)", text, re.DOTALL)
            if m:
                data = json.loads(m.group(1))
                items = data.get("result") or data.get("pageHelp", {}).get("data") or []
                print(f"  方式{i}: ✅ JSONP OK, {len(items)}条")
                if items:
                    for k, v in items[0].items():
                        print(f"    {k}: {str(v)[:60]}")
            else:
                print(f"  方式{i}: ❌ 无JSONP, 响应={text[:100]}")
        except Exception as e:
            print(f"  方式{i}: ❌ 错误: {e}")


def test_szse():
    print()
    print("=" * 50)
    print("测试深交所公告 API")
    print("=" * 50)

    # SZSE uses POST JSON
    url = "http://www.szse.cn/api/disc/announcement/annList"
    payload = {
        "seDate": ["2026-05-01", "2026-05-20"],
        "stock": ["000001", "000002", "000333"],
        "channelCode": ["fixed_disc"],
        "pageSize": 3,
        "pageNum": 1,
    }

    try:
        resp = httpx.post(
            url, json=payload,
            headers={
                "Referer": "http://www.szse.cn/",
                "User-Agent": "Mozilla/5.0",
                "Content-Type": "application/json",
                "Accept": "*/*",
            },
            timeout=10,
        )
        data = resp.json()
        items = data.get("data") or []
        print(f"  POST JSON: ✅ OK, {len(items)}条")
        if items:
            for k, v in items[0].items():
                print(f"    {k}: {str(v)[:60]}")
    except Exception as e:
        print(f"  ❌ 错误: {e}")

    # 尝试不带股票代码过滤
    print()
    payload2 = {
        "seDate": ["2026-05-20", "2026-05-20"],
        "stock": [],
        "channelCode": ["fixed_disc"],
        "pageSize": 3,
        "pageNum": 1,
    }
    try:
        resp = httpx.post(
            url, json=payload2,
            headers={
                "Referer": "http://www.szse.cn/",
                "User-Agent": "Mozilla/5.0",
                "Content-Type": "application/json",
            },
            timeout=10,
        )
        data = resp.json()
        items = data.get("data") or []
        print(f"  POST JSON (全量): ✅ OK, {len(items)}条")
        if items:
            for k, v in items[0].items():
                print(f"    {k}: {str(v)[:60]}")
    except Exception as e:
        print(f"  ❌ 错误: {e}")


if __name__ == "__main__":
    test_sse()
    test_szse()
