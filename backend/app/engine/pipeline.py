"""评分引擎运行管线 - 定期处理未评分的新闻"""

import asyncio
import logging
from sqlalchemy import text

from app.database import async_session_factory
from app.engine.scorer import ScoringEngine
from config import settings

logger = logging.getLogger(__name__)

_scoring_lock = asyncio.Lock()


async def process_unscored_news(api_key: str = None):
    """处理所有未评分的新闻"""
    if _scoring_lock.locked():
        logger.info("⏳ AI评分引擎已有任务在运行，跳过本次触发")
        return {"processed": 0, "total_scores": 0}

    async with _scoring_lock:
        return await _process_unscored_news(api_key=api_key)


async def _process_unscored_news(api_key: str = None):
    """处理一批未评分新闻。调用方必须先获取 _scoring_lock。"""
    engine = ScoringEngine(api_key=api_key)
    if not engine.is_ready():
        logger.warning("⚠️ AI评分引擎未就绪（缺少API Key），跳过评分")
        return {"processed": 0, "total_scores": 0}

    async with async_session_factory() as db:
        # 获取未评分的新闻
        result = await db.execute(
            text("""
                SELECT id, title, content
                FROM news
                WHERE is_scored = FALSE AND is_filtered = FALSE
                ORDER BY id ASC
                LIMIT :limit
            """),
            {"limit": settings.score_batch_size},
        )
        news_list = result.fetchall()
        total_news = len(news_list)

        if total_news == 0:
            logger.info("📭 没有待评分的新闻")
            return {"processed": 0, "total_scores": 0}

        logger.info(f"🎯 开始评分: {total_news} 条待处理新闻")
        total_scores = 0

        for row in news_list:
            news_id = row[0]
            title = row[1] or ""
            content = row[2] or ""
            try:
                n_scored = await engine.score_news(db, news_id, title, content)
                total_scores += n_scored
                await db.commit()
            except Exception as e:
                logger.error(f"评分新闻 #{news_id} 失败: {e}")
                await db.rollback()

        logger.info(f"✅ 评分完成: {total_news} 条新闻, 共 {total_scores} 条评分")
        return {"processed": total_news, "total_scores": total_scores}
