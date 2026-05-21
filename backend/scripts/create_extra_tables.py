"""建反馈表和日报统计表"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

DB_URL = "postgresql+psycopg2://jianweizhigu:jwzg_dev_2026@127.0.0.1:5432/jianweizhigu"
from sqlalchemy import create_engine, text

engine = create_engine(DB_URL, pool_pre_ping=True)

statements = [
    """CREATE TABLE IF NOT EXISTS feedbacks (
        id SERIAL PRIMARY KEY,
        content TEXT NOT NULL,
        contact VARCHAR(128),
        created_at TIMESTAMPTZ DEFAULT NOW()
    )""",
    """CREATE TABLE IF NOT EXISTS daily_summaries (
        id SERIAL PRIMARY KEY,
        summary_date DATE UNIQUE NOT NULL,
        total_news INT DEFAULT 0,
        total_scores INT DEFAULT 0,
        top_news JSONB DEFAULT '[]',
        top_companies JSONB DEFAULT '[]',
        industry_heat JSONB DEFAULT '{}',
        sentiment_index FLOAT DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
    )""",
]

with engine.begin() as conn:
    for s in statements:
        conn.execute(text(s))
        print("✅ 表创建/确认完成")

with engine.connect() as conn:
    r = conn.execute(text("SELECT table_name FROM information_schema.tables WHERE table_schema='public'"))
    tables = [row[0] for row in r]
    print(f"📋 表列表: {tables}")
