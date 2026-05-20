#!/usr/bin/env python3
"""一键运行评分引擎 + 启动FastAPI"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import asyncio
import logging
logging.basicConfig(level=logging.INFO)

from app.engine.pipeline import process_unscored_news
from app.database import async_session_factory


async def main():
    print("=" * 50)
    print("运行AI评分引擎 - 处理未评分新闻")
    print("=" * 50)

    # 检查key
    from config import settings
    if settings.deepseek_api_key:
        print(f"✅ DeepSeek API Key 已配置")
        print(f"   模型: {settings.deepseek_model}")
    else:
        print("❌ DeepSeek API Key 未配置")
        print("   请在 .env 中设置 DEEPSEEK_API_KEY")
        return

    # 检查待评分新闻
    async with async_session_factory() as db:
        from sqlalchemy import text
        total = (await db.execute(text("SELECT COUNT(*) FROM news"))).scalar()
        unscored = (await db.execute(
            text("SELECT COUNT(*) FROM news WHERE is_scored = FALSE AND is_filtered = FALSE")
        )).scalar()
        print(f"\n📊 新闻总数: {total}")
        print(f"📊 待评分: {unscored}")

    # 分批评分
    total_processed = 0
    total_scores = 0
    batch = 1
    while True:
        result = await process_unscored_news(api_key=settings.deepseek_api_key)
        total_processed += result["processed"]
        total_scores += result["total_scores"]
        print(f"\n  批次 {batch}: 处理 {result['processed']} 条, 评分 {result['total_scores']} 条")
        if result["processed"] == 0:
            break
        batch += 1

    print(f"\n{'='*50}")
    print(f"✅ 评分完成!")
    print(f"   共处理 {total_processed} 条新闻")
    print(f"   共生成 {total_scores} 条评分")
    print(f"{'='*50}")


if __name__ == "__main__":
    asyncio.run(main())
