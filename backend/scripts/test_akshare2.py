#!/usr/bin/env python3
"""测试 akshare 关键数据源"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

DB_URL = "postgresql+psycopg2://jianweizhigu:jwzg_dev_2026@127.0.0.1:5432/jianweizhigu"
from sqlalchemy import create_engine, text
engine = create_engine(DB_URL, pool_pre_ping=True)

import akshare as ak
import pandas as pd


def save_news(df, source_code, source_rank):
    """入库"""
    saved = 0
    for _, row in df.iterrows():
        title = str(row.get("标题", row.get("title", ""))).strip()
        content = str(row.get("摘要", row.get("content", row.get("summary", "")))).strip()
        url = str(row.get("链接", row.get("url", row.get("link", "")))).strip()
        pub_time = str(row.get("发布时间", row.get("发布时间", row.get("date", "")))).strip()

        if not title or title == "nan":
            continue

        if not url or url == "nan":
            url = f"akshare-{source_code}-{hash(title)}"

        with engine.begin() as conn:
            existing = conn.execute(
                text("SELECT id FROM news WHERE url = :url"),
                {"url": url},
            ).fetchone()
            if existing:
                continue

            conn.execute(
                text("""
                    INSERT INTO news (source_code, source_rank, title, content, url, author, published_at)
                    VALUES (:sc, :sr, :title, :content, :url, :author, :pub)
                """),
                {"sc": source_code, "sr": source_rank,
                 "title": title[:500], "content": content[:5000],
                 "url": url, "author": source_code,
                 "pub": pub_time if pub_time and pub_time != "nan" else None},
            )
            saved += 1
    return saved


def test_cls():
    """财联社 - 最关键的金融新闻源"""
    print("=" * 60)
    print("财联社 stock_info_global_cls")
    print("=" * 60)
    try:
        df = ak.stock_info_global_cls(symbol="快讯")
        print(f"  列: {list(df.columns)}")
        print(f"  行数: {len(df)}")
        print(df.head(3).to_string())

        saved = save_news(df, "cls_telegraph", "A")
        print(f"  ✅ 入库 {saved} 条")
        return df
    except Exception as e:
        print(f"  ❌ {str(e)[:200]}")
        try:
            df = ak.stock_info_global_cls()
            print(f"  无参数: {list(df.columns)} x {len(df)}")
            print(df.head(3).to_string())
        except Exception as e2:
            print(f"  无参数也失败: {e2}")
        return None


def test_news_sources():
    """测试其他新闻源"""
    sources = [
        ("news", {}),
        ("news_cctv", {}),
    ]
    for name, kwargs in sources:
        print(f"\n{'='*60}")
        print(f"ak.{name}")
        print(f"{'='*60}")
        try:
            fn = getattr(ak, name)
            df = fn(**kwargs)
            print(f"  列: {list(df.columns)}")
            print(f"  行数: {len(df)}")
            if len(df) > 0:
                for col in df.columns[:5]:
                    print(f"  示例 {col}: {str(df[col].iloc[0])[:60]}")
                saved = save_news(df, name, "B")
                print(f"  ✅ 入库 {saved} 条")
        except Exception as e:
            print(f"  ❌ {str(e)[:150]}")


def test_global_em_detail():
    """东方财富全球资讯 - 更多数据"""
    print(f"\n{'='*60}")
    print("stock_info_global_em - 更多")
    print(f"{'='*60}")
    try:
        df = ak.stock_info_global_em()
        print(f"  列: {list(df.columns)}")
        print(f"  行数: {len(df)}")
        print(df.head(5).to_string())
        saved = save_news(df, "eastmoney_global", "B")
        print(f"  ✅ 入库 {saved} 条")
    except Exception as e:
        print(f"  ❌ {str(e)[:150]}")


def test_sse_summary():
    """上交所总貌数据"""
    print(f"\n{'='*60}")
    print("stock_sse_summary")
    print(f"{'='*60}")
    try:
        df = ak.stock_sse_summary()
        print(f"  列: {list(df.columns)}")
        print(f"  行数: {len(df)}")
        print(df.to_string())
    except Exception as e:
        print(f"  ❌ {str(e)[:150]}")


if __name__ == "__main__":
    test_cls()
    test_global_em_detail()
    test_news_sources()
    test_sse_summary()

    print(f"\n{'='*60}")
    print("验证数据库新闻总数")
    print(f"{'='*60}")
    with engine.connect() as conn:
        result = conn.execute(text("SELECT source_code, COUNT(*) FROM news GROUP BY source_code"))
        for row in result:
            print(f"  {row.source_code}: {row.cnt}")
        total = conn.execute(text("SELECT COUNT(*) FROM news")).scalar()
        print(f"  📊 总计: {total} 条")
