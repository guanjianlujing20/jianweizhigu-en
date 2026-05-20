#!/usr/bin/env python3
"""初始化信源配置数据"""

import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

DB_URL = "postgresql+psycopg2://jianweizhigu:jwzg_dev_2026@127.0.0.1:5432/jianweizhigu"
from sqlalchemy import create_engine, text

sources = [
    # (name, code, rank, base_url, collector_type, enabled, collect_interval)
    ("华尔街见闻-快讯", "wallstreetcn_live", "B",
     "https://api-one.wallstcn.com/apiv1/content/lives", "rest", True, 300),
    ("华尔街见闻-文章", "wallstreetcn_article", "B",
     "https://api-one.wallstcn.com/apiv1/content/articles", "rest", True, 900),
    ("上交所公告", "sse_announcement", "S",
     "http://www.sse.com.cn/disclosure/announcement", "jsonp", True, 600),
    ("深交所公告", "szse_announcement", "S",
     "http://www.szse.cn/api/disc/announcement", "post", True, 600),
]

engine = create_engine(DB_URL, pool_pre_ping=True)

with engine.begin() as conn:
    # 清空
    conn.execute(text("TRUNCATE TABLE news_sources RESTART IDENTITY CASCADE"))
    for name, code, rank, url, ctype, enabled, interval in sources:
        conn.execute(
            text("""
                INSERT INTO news_sources (name, code, rank, base_url, collector_type, enabled, collect_interval)
                VALUES (:name, :code, :rank, :url, :ctype, :enabled, :interval)
            """),
            {"name": name, "code": code, "rank": rank, "url": url,
             "ctype": ctype, "enabled": enabled, "interval": interval},
        )
        print(f"✅ 信源: {name} ({code})")

with engine.connect() as conn:
    result = conn.execute(text("SELECT code, name, rank, enabled FROM news_sources"))
    for row in result:
        print(f"  [{row.rank}] {row.code} - {row.name} ({'启用' if row.enabled else '禁用'})")

engine.dispose()
print("✅ 信源配置初始化完成")
