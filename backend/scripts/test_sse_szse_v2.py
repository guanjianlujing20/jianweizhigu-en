#!/usr/bin/env python3
"""二次测试 - 优化参数"""
import json, re, httpx

def test_sse_v2():
    print("=" * 50)
    print("上交所 - 尝试更多参数组合")
    print("=" * 50)

    # 测试不同日期范围和不同参数
    tests = [
        # 带日期范围的 latestBulletin
        {
            "url": "https://query.sse.com.cn/infodisplay/queryLatestBulletinNew.do",
            "params": {
                "jsonCallBack": "jsonpCallback",
                "isPagination": "false",
                "pageHelp.pageSize": 5,
                "pageHelp.pageNo": 1,
                "securityType": "0101",
                "reportType": "ALL",
            },
        },
        # 带 securityCode 试试
        {
            "url": "https://query.sse.com.cn/infodisplay/queryLatestBulletinNew.do",
            "params": {
                "jsonCallBack": "jsonpCallback",
                "isPagination": "false",
                "pageHelp.pageSize": 5,
                "pageHelp.pageNo": 1,
                "reportType": "ALL",
            },
        },
        # 不同的 securityType
        {
            "url": "https://query.sse.com.cn/infodisplay/queryLatestBulletinNew.do",
            "params": {
                "jsonCallBack": "jsonpCallback",
                "isPagination": "false",
                "pageHelp.pageSize": 5,
                "pageHelp.pageNo": 1,
                "securityType": "0101",
                "reportType": "HQ",
                "sdate": "20260501",
                "edate": "20260520",
            },
        },
    ]

    for i, t in enumerate(tests, 1):
        try:
            resp = httpx.get(t["url"], params=t["params"], headers={
                "Referer": "http://www.sse.com.cn/",
                "User-Agent": "Mozilla/5.0",
                "Accept": "*/*",
            }, timeout=10)
            text = resp.text
            m = re.search(r"jsonpCallback\((.*)\)", text, re.DOTALL)
            if m:
                data = json.loads(m.group(1))
                items = data.get("result") or data.get("pageHelp", {}).get("data") or []
                print(f"  测试{i}: ✅ {len(items)}条")
                if items:
                    for k, v in items[0].items():
                        print(f"    {k}: {str(v)[:60]}")
            else:
                print(f"  测试{i}: ❌ {text[:100]}")
        except Exception as e:
            print(f"  测试{i}: ❌ {e}")

    # 试试从 SSE 官网首页的接口
    print()
    print("尝试 SSE 首页公告接口...")
    try:
        resp = httpx.get(
            "http://www.sse.com.cn/js/common/date_common.js",
            headers={"User-Agent": "Mozilla/5.0"},
            timeout=10,
        )
        print(f"  date_common.js: {resp.status_code}, {len(resp.text)} bytes")
    except Exception as e:
        print(f"  ❌ {e}")


def test_szse_v2():
    print()
    print("=" * 50)
    print("深交所 - 获取更多数据")
    print("=" * 50)

    url = "http://www.szse.cn/api/disc/announcement/annList"
    payload = {
        "seDate": ["2026-05-20", "2026-05-20"],
        "stock": [],
        "channelCode": ["fixed_disc"],
        "pageSize": 10,
        "pageNum": 1,
    }

    try:
        resp = httpx.post(url, json=payload, headers={
            "Referer": "http://www.szse.cn/",
            "User-Agent": "Mozilla/5.0",
            "Content-Type": "application/json",
        }, timeout=10)
        data = resp.json()
        items = data.get("data") or []
        total = data.get("totalCount") or len(items)
        print(f"  总公告数: {total}")
        print(f"  本次获取: {len(items)} 条")
        for item in items[:5]:
            title = item.get("title", "")[:60]
            code = ",".join(item.get("secCode", []))
            name = ",".join(item.get("secName", []))
            fmt = item.get("attachFormat", "")
            print(f"    [{fmt}] {title} | {name}({code})")
    except Exception as e:
        print(f"  ❌ {e}")

    # 也试试公告详情API
    print()
    print("尝试深交所公告详情...")
    detail_url = "http://www.szse.cn/api/disc/announcement/annDetail"
    if items:
        ann_id = items[0].get("annId")
        if ann_id:
            try:
                resp = httpx.post(detail_url, json={"annId": ann_id}, headers={
                    "Referer": "http://www.szse.cn/",
                    "User-Agent": "Mozilla/5.0",
                    "Content-Type": "application/json",
                }, timeout=10)
                detail = resp.json()
                print(f"  详情: {json.dumps(detail, ensure_ascii=False)[:300]}")
            except Exception as e:
                print(f"  ❌ {e}")


if __name__ == "__main__":
    test_sse_v2()
    test_szse_v2()
