#!/usr/bin/env python3
"""测试华尔街见闻采集器"""

import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import asyncio
import logging
logging.basicConfig(level=logging.INFO)

from app.database import async_session_factory
from app.collectors.wallstreet_cn import WallstreetCNLiveCollector, WallstreetCNArticleCollector


async def test():
    print("=" * 50)
    print("测试华尔街见闻快讯采集器...")
    print("=" * 50)

    live = WallstreetCNLiveCollector(limit=5)
    async with async_session_factory() as db:
        result = await live.collect(db)
        await db.commit()
        print(f"结果: {result}")

    print()
    print("=" * 50)
    print("测试华尔街见闻文章采集器...")
    print("=" * 50)

    article = WallstreetCNArticleCollector(limit=5)
    async with async_session_factory() as db:
        result = await article.collect(db)
        await db.commit()
        print(f"结果: {result}")

    print()
    print("=" * 50)
    print("验证数据库中的新闻...")

    from sqlalchemy import text
    from app.database import async_engine
    async with async_engine.connect() as conn:
        rows = await conn.execute(
            text("SELECT source_code, COUNT(*) as cnt FROM news GROUP BY source_code")
        )
        for row in rows:
            print(f"  {row.source_code}: {row.cnt} 条")

    print("✅ 测试完成")


if __name__ == "__main__":
    asyncio.run(test())
