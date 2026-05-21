"""采集器调度器 + AI评分管线"""

import logging
from datetime import datetime, timezone
from contextlib import asynccontextmanager

from sqlalchemy.ext.asyncio import AsyncSession
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.interval import IntervalTrigger

from app.database import async_session_factory
from app.collectors.wallstreet_cn import WallstreetCNLiveCollector, WallstreetCNArticleCollector
from app.collectors.sse_szse import SZSEAnnouncementCollector, SSEAnnouncementCollector
from app.collectors.akshare_collectors import CLSCollector, EastMoneyGlobalCollector, CCTVNewsCollector
from app.engine.pipeline import process_unscored_news
from app.engine.decay import run_decay
from config import settings

logger = logging.getLogger(__name__)

scheduler = AsyncIOScheduler()


async def run_collector(collector_class, **kwargs):
    """运行单个采集器"""
    collector = collector_class(**kwargs)
    async with async_session_factory() as db:
        result = await collector.collect(db)
        await db.commit()
        logger.info(
            f"采集完成 [{result['source']}]: "
            f"获取 {result['fetched']} 条, 新增 {result['saved']} 条"
        )
        if result.get("saved", 0) > 0:
            logger.info(f"  → 新增 {result['saved']} 条新闻, 触发AI评分")
            # 有新新闻时触发评分
            await process_unscored_news(api_key=settings.deepseek_api_key)
            await db.commit()
    return result


def setup_schedulers():
    """配置所有定时任务"""

    # 华尔街见闻快讯 - 每5分钟
    scheduler.add_job(
        run_collector,
        args=[WallstreetCNLiveCollector],
        kwargs={"limit": 50},
        trigger=IntervalTrigger(seconds=settings.collector_live_interval),
        id="wallstreetcn_live",
        replace_existing=True,
        name="华尔街见闻快讯采集",
    )

    # 华尔街见闻文章 - 每15分钟
    scheduler.add_job(
        run_collector,
        args=[WallstreetCNArticleCollector],
        kwargs={"limit": 20},
        trigger=IntervalTrigger(seconds=settings.collector_article_interval),
        id="wallstreetcn_article",
        replace_existing=True,
        name="华尔街见闻文章采集",
    )

    # 深交所公告 - 每10分钟（翻5页，每页50条）
    scheduler.add_job(
        run_collector,
        args=[SZSEAnnouncementCollector],
        kwargs={"page_size": 50},
        trigger=IntervalTrigger(seconds=settings.collector_szse_interval),
        id="szse_announcement",
        replace_existing=True,
        name="深交所公告采集",
    )

    # 上交所公告 - 每10分钟
    scheduler.add_job(
        run_collector,
        args=[SSEAnnouncementCollector],
        kwargs={"page_size": 20},
        trigger=IntervalTrigger(seconds=settings.collector_szse_interval),
        id="sse_announcement",
        replace_existing=True,
        name="上交所公告采集",
    )

    # 财联社电报 - 每5分钟（A级信源）
    scheduler.add_job(
        run_collector,
        args=[CLSCollector],
        trigger=IntervalTrigger(seconds=settings.collector_live_interval),
        id="cls_telegraph",
        replace_existing=True,
        name="财联社电报采集",
    )

    # 东方财富全球财经 - 每10分钟
    scheduler.add_job(
        run_collector,
        args=[EastMoneyGlobalCollector],
        trigger=IntervalTrigger(seconds=600),
        id="eastmoney_global",
        replace_existing=True,
        name="东方财富全球财经采集",
    )

    # AI评分引擎 - 每2分钟处理未评分新闻
    scheduler.add_job(
        process_unscored_news,
        kwargs={"api_key": settings.deepseek_api_key},
        trigger=IntervalTrigger(seconds=120),
        id="ai_scoring",
        replace_existing=True,
        name="AI评分引擎",
    )

    # 衰减计算 - 每5分钟
    async def decay_job():
        async with async_session_factory() as db:
            updated = await run_decay(db)
            await db.commit()
            if updated > 0:
                logger.info(f"⏱️ 衰减更新完成")

    scheduler.add_job(
        decay_job,
        trigger=IntervalTrigger(seconds=300),
        id="score_decay",
        replace_existing=True,
        name="评分衰减引擎",
    )

    logger.info(
        "✅ 调度已配置: 5个采集器 + AI评分引擎 + 衰减引擎"
    )


def start():
    """启动调度器"""
    if not scheduler.running:
        setup_schedulers()
        scheduler.start()
        logger.info("🚀 见微知股调度系统已启动")


def stop():
    """停止调度器"""
    if scheduler.running:
        scheduler.shutdown(wait=False)
        logger.info("🛑 见微知股调度系统已停止")
