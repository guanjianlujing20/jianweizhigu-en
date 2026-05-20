"""采集器调度器 - 基于 APScheduler 定时运行"""

import logging
from datetime import datetime, timezone
from contextlib import asynccontextmanager

from sqlalchemy.ext.asyncio import AsyncSession
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.interval import IntervalTrigger

from app.database import async_session_factory
from app.collectors.wallstreet_cn import WallstreetCNLiveCollector, WallstreetCNArticleCollector
from app.collectors.sse_szse import SZSEAnnouncementCollector
from app.collectors.akshare_collectors import CLSCollector, EastMoneyGlobalCollector, CCTVNewsCollector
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
        # 如果新增了新闻，可以触发评分
        if result.get("saved", 0) > 0:
            logger.info(f"  → 新增 {result['saved']} 条新闻, 等待AI评分引擎处理")
    return result


def setup_schedulers():
    """配置所有采集器定时任务"""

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

    # 深交所公告 - 每10分钟
    scheduler.add_job(
        run_collector,
        args=[SZSEAnnouncementCollector],
        kwargs={"page_size": 20},
        trigger=IntervalTrigger(seconds=settings.collector_szse_interval),
        id="szse_announcement",
        replace_existing=True,
        name="深交所公告采集",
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

    logger.info("✅ 采集器调度已配置: wallstreetcn_live, wallstreetcn_article, szse_announcement, cls_telegraph, eastmoney_global")


def start():
    """启动调度器"""
    if not scheduler.running:
        setup_schedulers()
        scheduler.start()
        logger.info("🚀 采集器调度器已启动")


def stop():
    """停止调度器"""
    if scheduler.running:
        scheduler.shutdown(wait=False)
        logger.info("🛑 采集器调度器已停止")
