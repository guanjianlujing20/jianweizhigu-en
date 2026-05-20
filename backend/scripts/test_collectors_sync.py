#!/usr/bin/env python3
"""测试华尔街见闻采集器 - 同步版"""

import sys, os, json, logging
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

DB_URL = "postgresql+psycopg2://jianweizhigu:jwzg_dev_2026@127.0.0.1:5432/jianweizhigu"

import httpx
from sqlalchemy import create_engine, text
from datetime import datetime, timezone

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

engine = create_engine(DB_URL, pool_pre_ping=True)


def parse_ts(ts):
    if not ts:
        return None
    try:
        ts = int(ts)
        if ts > 1e12:
            ts = ts / 1000
        return datetime.fromtimestamp(ts, tz=timezone.utc)
    except:
        return None


def test_live():
    print("=" * 50)
    print("测试华尔街见闻快讯采集器...")
    print("=" * 50)

    url = "https://api-one.wallstcn.com/apiv1/content/lives"
    params = {"channel": "a-stock-channel", "limit": 5}

    with httpx.Client(timeout=15) as client:
        resp = client.get(url, params=params, headers={
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
            "Referer": "https://wallstreetcn.com/",
        })
        resp.raise_for_status()
        data = resp.json()

    items = data.get("data", {}).get("items", [])
    print(f"✅ API 请求成功: {len(items)} 条\n")

    saved = 0
    for raw in items:
        title = raw.get("title", "") or raw.get("content_text", "")[:40]
        content = raw.get("content_text", "") or ""
        url_val = raw.get("uri", "") or f"wallstreetcn-live-{raw.get('id')}"
        author = raw.get("author", {}).get("display_name", "华尔街见闻")
        pub_at = parse_ts(raw.get("display_time"))

        print(f"  标题: {title[:50]}")
        print(f"  作者: {author}  | 时间: {pub_at}")
        print(f"  内容: {content[:80]}...")
        print()

        # 入库
        with engine.begin() as conn:
            # 去重检查
            existing = conn.execute(
                text("SELECT id FROM news WHERE url = :url"), {"url": url_val}
            ).fetchone()
            if existing:
                print(f"  ⏭️ 已存在，跳过")
                continue

            conn.execute(
                text("""
                    INSERT INTO news (source_code, source_rank, title, content, url, author, published_at)
                    VALUES (:sc, :sr, :title, :content, :url, :author, :pub_at)
                """),
                {"sc": "wallstreetcn_live", "sr": "B", "title": title,
                 "content": content, "url": url_val, "author": author, "pub_at": pub_at},
            )
            saved += 1
            print(f"  ✅ 已入库")

    print(f"\n📊 本次新增: {saved} 条")


def test_article():
    print()
    print("=" * 50)
    print("测试华尔街见闻文章采集器...")
    print("=" * 50)

    url = "https://api-one.wallstcn.com/apiv1/content/articles"
    params = {"period": "day", "limit": 5}

    with httpx.Client(timeout=15) as client:
        resp = client.get(url, params=params, headers={
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
            "Referer": "https://wallstreetcn.com/",
        })
        resp.raise_for_status()
        data = resp.json()

    items = data.get("data", {}).get("items", [])
    print(f"✅ API 请求成功: {len(items)} 条\n")

    saved = 0
    for raw in items:
        resource = raw.get("resource", {}) or raw
        title = resource.get("title", "") or ""
        content = resource.get("content_text", "") or resource.get("content_short", "") or ""
        url_val = resource.get("uri", "") or f"wallstreetcn-article-{resource.get('id')}"
        pub_at = parse_ts(resource.get("display_time"))

        print(f"  标题: {title[:50]}")
        print(f"  时间: {pub_at}")

        with engine.begin() as conn:
            existing = conn.execute(
                text("SELECT id FROM news WHERE url = :url"), {"url": url_val}
            ).fetchone()
            if existing:
                print(f"  ⏭️ 已存在，跳过")
                continue

            conn.execute(
                text("""
                    INSERT INTO news (source_code, source_rank, title, content, url, author, published_at)
                    VALUES (:sc, :sr, :title, :content, :url, :author, :pub_at)
                """),
                {"sc": "wallstreetcn_article", "sr": "B",
                 "title": title, "content": content,
                 "url": url_val, "author": "华尔街见闻", "pub_at": pub_at},
            )
            saved += 1
            print(f"  ✅ 已入库")

    print(f"\n📊 本次新增: {saved} 条")


def verify():
    print()
    print("=" * 50)
    print("验证数据库中的新闻...")
    print("=" * 50)

    with engine.connect() as conn:
        result = conn.execute(
            text("SELECT source_code, COUNT(*) as cnt FROM news GROUP BY source_code")
        )
        rows = result.fetchall()
        if rows:
            for row in rows:
                print(f"  {row.source_code}: {row.cnt} 条")
        else:
            print("  (无数据)")

        total = conn.execute(text("SELECT COUNT(*) FROM news")).scalar()
        print(f"\n📊 新闻总数: {total} 条")


if __name__ == "__main__":
    test_live()
    test_article()
    verify()
    print("\n✅ 测试完成")
