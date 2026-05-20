#!/usr/bin/env python3
"""测试新增财经新闻源 API + 上交所接口修复"""
import json, re, httpx
from datetime import datetime, timezone


def test_mktnews():
    print("=" * 50)
    print("MKTNews 快讯")
    print("=" * 50)
    try:
        resp = httpx.get("https://api.mktnews.net/v1/breaking-news?limit=5", headers={
            "User-Agent": "Mozilla/5.0",
            "Referer": "https://mktnews.net/",
        }, timeout=10)
        print(f"  状态: {resp.status_code}, {resp.text[:200]}")
    except Exception as e:
        print(f"  ❌ {e}")

    # Try alternative endpoints
    for url in [
        "https://www.mktnews.net/api/lives?limit=5",
        "https://mktnews.net/api/flash?limit=5",
    ]:
        try:
            resp = httpx.get(url, headers={"User-Agent": "Mozilla/5.0"}, timeout=10)
            print(f"  Alt: {url} -> {resp.status_code}, {resp.text[:100]}")
        except Exception as e:
            print(f"  Alt: {url} -> ❌ {e}")


def test_cls():
    print("\n" + "=" * 50)
    print("财联社 电报 (CLS)")
    print("=" * 50)
    # CLS uses a signed API
    try:
        # Main API endpoint
        resp = httpx.get(
            "https://www.cls.cn/api/telegraph/list?category=all&limit=5",
            headers={
                "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
                "Referer": "https://www.cls.cn/telegraph",
            },
            timeout=10,
        )
        print(f"  状态: {resp.status_code}")
        if resp.status_code == 200:
            try:
                data = resp.json()
                items = data.get("data", {}).get("roll_data", []) or data.get("data", [])
                print(f"  数据: {len(items)} 条")
                for i in items[:3]:
                    print(f"    - {str(i.get('title','') or i.get('content',''))[:60]}")
            except:
                print(f"  响应: {resp.text[:200]}")
        else:
            print(f"  响应: {resp.text[:200]}")
    except Exception as e:
        print(f"  ❌ {e}")

    # Try with cookie approach
    try:
        s = httpx.Client(headers={
            "User-Agent": "Mozilla/5.0",
            "Referer": "https://www.cls.cn/",
        })
        # First visit homepage to get cookies
        s.get("https://www.cls.cn/", timeout=10)
        resp = s.get(
            "https://www.cls.cn/api/telegraph/list?category=all&limit=5",
            timeout=10,
        )
        print(f"  带Cookie尝试: {resp.status_code}")
        if resp.status_code == 200:
            try:
                data = resp.json()
                items = data.get("data", {}).get("roll_data", []) or data.get("data", [])
                print(f"  数据: {len(items)} 条")
            except:
                pass
    except Exception as e:
        print(f"  ❌ {e}")


def test_gelonghui():
    print("\n" + "=" * 50)
    print("格隆汇")
    print("=" * 50)
    for url in [
        "https://www.gelonghui.com/api/lives/home?size=5",
        "https://www.gelonghui.com/api/lives?size=5",
    ]:
        try:
            resp = httpx.get(url, headers={
                "User-Agent": "Mozilla/5.0",
                "Referer": "https://www.gelonghui.com/",
            }, timeout=10)
            print(f"  {url}: {resp.status_code}")
            if resp.status_code == 200:
                data = resp.json()
                items = data.get("result", []) if isinstance(data, dict) else data
                if isinstance(items, list):
                    print(f"  数据: {len(items)} 条")
                    for i in items[:3]:
                        print(f"    - {str(i.get('title','') or i.get('content',''))[:60]}")
                else:
                    print(f"  响应: {str(data)[:200]}")
        except Exception as e:
            print(f"  ❌ {e}")


def test_jin10():
    print("\n" + "=" * 50)
    print("金十数据")
    print("=" * 50)
    for url in [
        "https://cdn.jin10.com/data_center/reports/telegraph/list?category=stock&limit=5",
        "https://flash-api.jin10.com/get_flash_list?channel=-8200&vip=1&max_time=&_=",
    ]:
        try:
            resp = httpx.get(url, headers={
                "User-Agent": "Mozilla/5.0",
                "Referer": "https://www.jin10.com/",
                "x-app-id": "bVBF4FyRTn5NJF5n",
            }, timeout=10)
            print(f"  {url}: {resp.status_code}, {resp.text[:150] if resp.status_code==200 else resp.text[:100]}")
        except Exception as e:
            print(f"  ❌ {e}")


def test_fastbull():
    print("\n" + "=" * 50)
    print("法布财经")
    print("=" * 50)
    try:
        resp = httpx.get("https://www.fastbull.com/api/express/list?pageSize=5", headers={
            "User-Agent": "Mozilla/5.0",
            "Referer": "https://www.fastbull.com/",
        }, timeout=10)
        print(f"  {resp.status_code}, {resp.text[:200]}")
    except Exception as e:
        print(f"  ❌ {e}")


def test_sse_fixed():
    """尝试修复后的上交所API - 带cookie预取"""
    print("\n" + "=" * 50)
    print("上交所公告 - 带Cookie预取修复")
    print("=" * 50)

    client = httpx.Client(headers={
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
    })

    # 先获取主页面，拿到cookie
    try:
        main = client.get("http://www.sse.com.cn/disclosure/listedinfo/announcement/", timeout=10)
        print(f"  主页面: {main.status_code}, cookies: {len(client.cookies)}")

        # 然后请求API
        resp = client.get(
            "http://query.sse.com.cn/infodisplay/queryLatestBulletinNew.do",
            params={
                "jsonCallBack": "jsonpCallback",
                "isPagination": "false",
                "pageHelp.pageSize": 5,
                "pageHelp.pageNo": 1,
                "securityType": "0101",
                "reportType": "ALL",
                "_": int(datetime.now().timestamp() * 1000),
            },
            headers={
                "Referer": "http://www.sse.com.cn/disclosure/listedinfo/announcement/",
            },
            timeout=10,
        )
        text = resp.text
        m = re.search(r"jsonpCallback\((.*)\)", text, re.DOTALL)
        if m:
            data = json.loads(m.group(1))
            items = data.get("result") or data.get("pageHelp", {}).get("data") or []
            print(f"  API: ✅ {len(items)} 条公告")
            for i in items[:3]:
                print(f"    - {i.get('bulletinTitle',i.get('title',''))[:60]}")
        else:
            print(f"  API: ❌ 无JSONP, {text[:150]}")
    except Exception as e:
        print(f"  ❌ {e}")
    finally:
        client.close()

    # 尝试 https
    print()
    client2 = httpx.Client(headers={
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
    })
    try:
        main2 = client2.get("https://www.sse.com.cn/disclosure/listedinfo/announcement/", timeout=10)
        print(f"  HTTPS主页面: {main2.status_code}, cookies: {len(client2.cookies)}")

        resp2 = client2.get(
            "https://query.sse.com.cn/infodisplay/queryLatestBulletinNew.do",
            params={
                "jsonCallBack": "jsonpCallback",
                "isPagination": "false",
                "pageHelp.pageSize": 5,
                "pageHelp.pageNo": 1,
                "securityType": "0101",
                "reportType": "ALL",
                "_": int(datetime.now().timestamp() * 1000),
            },
            headers={
                "Referer": "https://www.sse.com.cn/disclosure/listedinfo/announcement/",
            },
            timeout=10,
        )
        text2 = resp2.text
        m2 = re.search(r"jsonpCallback\((.*)\)", text2, re.DOTALL)
        if m2:
            data2 = json.loads(m2.group(1))
            items2 = data2.get("result") or data2.get("pageHelp", {}).get("data") or []
            print(f"  HTTPS API: ✅ {len(items2)} 条公告")
            for i in items2[:3]:
                print(f"    - {i.get('bulletinTitle',i.get('title',''))[:60]}")
        else:
            print(f"  HTTPS API: ❌ 无JSONP, {text2[:150]}")
    except Exception as e:
        print(f"  ❌ {e}")
    finally:
        client2.close()


if __name__ == "__main__":
    test_mktnews()
    test_cls()
    test_gelonghui()
    test_jin10()
    test_fastbull()
    test_sse_fixed()
