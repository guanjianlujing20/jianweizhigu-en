#!/usr/bin/env python3
"""数据库建表脚本"""

import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import asyncio
from app.database import async_engine, Base
from app.models import Company, News, NewsSource, Score


async def create_tables():
    print("🔨 创建数据库表...")
    async with async_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    print("✅ 所有表创建完成!")

    # 列出已创建的表
    async with async_engine.begin() as conn:
        result = await conn.run_sync(
            lambda sync_conn: sync_conn.execute(
                __import__("sqlalchemy").text(
                    "SELECT table_name FROM information_schema.tables "
                    "WHERE table_schema = 'public' AND table_catalog = 'jianweizhigu'"
                )
            )
        )
        tables = result.scalars().all()
        print(f"📋 数据库表: {tables}")

    await async_engine.dispose()


if __name__ == "__main__":
    asyncio.run(create_tables())
