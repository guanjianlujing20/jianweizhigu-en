"""评分衰减引擎 - 指数衰减模型"""

import logging
from datetime import datetime, timezone, timedelta
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings

logger = logging.getLogger(__name__)

# 半衰期配置（小时）
DECAY_HALF_LIFE = {
    "short": settings.decay_short_hours / 24.0,   # 1天
    "medium": settings.decay_medium_hours / 24.0,  # 3天
    "long": settings.decay_long_hours / 24.0,      # 7天
}


def calculate_decay_rate(created_at: datetime, decay_type: str = "medium") -> float:
    """计算当前的衰减系数

    使用指数衰减: rate = 2^(-t / half_life)
    - 刚发布: rate = 1.0
    - 经过一个半衰期: rate = 0.5
    - 经过两个半衰期: rate = 0.25
    """
    half_life_days = DECAY_HALF_LIFE.get(decay_type, 1.0)

    if not created_at.tzinfo:
        created_at = created_at.replace(tzinfo=timezone.utc)

    elapsed = (datetime.now(timezone.utc) - created_at).total_seconds() / 86400.0  # 转为天
    if elapsed <= 0:
        return 1.0

    rate = 2 ** (-elapsed / half_life_days)
    return max(0.01, min(1.0, rate))


async def run_decay(db: AsyncSession):
    """执行一次衰减更新"""
    now = datetime.now(timezone.utc)

    # 找出所有需要更新衰减的评分
    result = await db.execute(
        text("""
            SELECT s.id, s.created_at, s.decay_type
            FROM scores s
            WHERE s.decay_rate > 0.01
              AND (s.last_decay_at IS NULL OR s.last_decay_at < :cutoff)
            LIMIT 500
        """),
        {"cutoff": now - timedelta(minutes=30)},
    )
    rows = result.fetchall()

    if not rows:
        return 0

    updated = 0
    for row in rows:
        score_id = row[0]
        created_at = row[1]
        decay_type = row[2]

        new_rate = calculate_decay_rate(created_at, decay_type)

        await db.execute(
            text("""
                UPDATE scores
                SET decay_rate = :rate, last_decay_at = :now,
                    score = raw_score * :rate,
                    updated_at = :now
                WHERE id = :sid
            """),
            {"rate": new_rate, "now": now, "sid": score_id},
        )
        updated += 1

    if updated > 0:
        logger.info(f"⏱️ 衰减更新: {updated} 条评分")

    return updated
