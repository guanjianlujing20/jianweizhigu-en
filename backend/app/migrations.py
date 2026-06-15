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
    {
        "name": "20260615_create_feedbacks",
        "sql": """
            CREATE TABLE IF NOT EXISTS feedbacks (
                id SERIAL PRIMARY KEY,
                content TEXT NOT NULL,
                contact VARCHAR(128),
                created_at TIMESTAMPTZ DEFAULT NOW()
            )
        """,
    },
    {
        "name": "20260615_dedupe_scores",
        "sql": """
            DELETE FROM scores s
            USING (
                SELECT id,
                       ROW_NUMBER() OVER (
                           PARTITION BY news_id, company_id
                           ORDER BY ABS(COALESCE(raw_score, score, 0)) DESC,
                                    ABS(COALESCE(score, 0)) DESC,
                                    updated_at DESC NULLS LAST,
                                    id DESC
                       ) AS rn
                FROM scores
            ) ranked
            WHERE s.id = ranked.id AND ranked.rn > 1
        """,
    },
    {
        "name": "20260615_unique_scores_news_company",
        "sql": "CREATE UNIQUE INDEX IF NOT EXISTS uq_scores_news_company ON scores(news_id, company_id)",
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
