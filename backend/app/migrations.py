"""轻量级数据库迁移"""

import logging
from sqlalchemy import text
from app.database import sync_engine

logger = logging.getLogger(__name__)

MIGRATIONS = [
    {
        "name": "20260524_add_market_insight",
        "sql": "ALTER TABLE news ADD COLUMN IF NOT EXISTS market_insight TEXT",
    },
]


def run_migrations():
    """运行所有未执行的迁移"""
    for m in MIGRATIONS:
        try:
            with sync_engine.connect() as conn:
                conn.execute(text(m["sql"]))
                conn.commit()
            logger.info(f"✅ 迁移完成: {m['name']}")
        except Exception as e:
            logger.warning(f"迁移 {m['name']} 失败: {e}")
