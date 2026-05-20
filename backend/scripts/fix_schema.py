#!/usr/bin/env python3
"""修复表结构 - 增加字段长度"""

import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

DB_URL = "postgresql+psycopg2://jianweizhigu:jwzg_dev_2026@127.0.0.1:5432/jianweizhigu"
from sqlalchemy import create_engine, text

engine = create_engine(DB_URL, pool_pre_ping=True)

statements = [
    # 先删表重建
    "DROP TABLE IF EXISTS scores CASCADE",
    "DROP TABLE IF EXISTS news CASCADE",
    "DROP TABLE IF EXISTS news_sources CASCADE",
    "DROP TABLE IF EXISTS companies CASCADE",
]

create_tables = """
CREATE TABLE companies (
    id SERIAL PRIMARY KEY,
    code VARCHAR(6) UNIQUE NOT NULL,
    name VARCHAR(256) NOT NULL,
    short_name VARCHAR(64) NOT NULL,
    industry VARCHAR(128) NOT NULL,
    main_business TEXT,
    business_scope TEXT,
    company_intro TEXT,
    website VARCHAR(512),
    legal_rep VARCHAR(64),
    registered_capital VARCHAR(64),
    establish_date VARCHAR(16),
    list_date VARCHAR(16),
    market VARCHAR(64),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_companies_code ON companies(code);
CREATE INDEX idx_companies_short_name ON companies(short_name);

CREATE TABLE news_sources (
    id SERIAL PRIMARY KEY,
    name VARCHAR(128) UNIQUE NOT NULL,
    code VARCHAR(64) UNIQUE NOT NULL,
    rank VARCHAR(2) NOT NULL,
    base_url VARCHAR(512),
    collector_type VARCHAR(64) NOT NULL,
    enabled BOOLEAN DEFAULT TRUE,
    collect_interval INTEGER DEFAULT 300,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE news (
    id SERIAL PRIMARY KEY,
    source_id INTEGER,
    source_code VARCHAR(64) NOT NULL,
    source_rank VARCHAR(2) NOT NULL,
    title VARCHAR(512) NOT NULL,
    summary TEXT,
    content TEXT,
    url VARCHAR(1024) UNIQUE NOT NULL,
    author VARCHAR(128),
    news_type VARCHAR(64),
    published_at TIMESTAMPTZ,
    collected_at TIMESTAMPTZ DEFAULT NOW(),
    is_scored BOOLEAN DEFAULT FALSE,
    is_filtered BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_news_scored ON news(is_scored);
CREATE INDEX idx_news_published ON news(published_at DESC);

CREATE TABLE scores (
    id SERIAL PRIMARY KEY,
    news_id INTEGER NOT NULL,
    company_id INTEGER NOT NULL,
    score FLOAT NOT NULL,
    raw_score FLOAT,
    reason TEXT NOT NULL,
    is_direct BOOLEAN DEFAULT TRUE,
    confidence FLOAT DEFAULT 0.5,
    decay_type VARCHAR(16),
    decay_rate FLOAT DEFAULT 1.0,
    last_decay_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_scores_news ON scores(news_id);
CREATE INDEX idx_scores_company ON scores(company_id);
CREATE INDEX idx_scores_score ON scores(score DESC);
"""

with engine.begin() as conn:
    for stmt in statements:
        conn.execute(text(stmt))
        print(f"✅ 删除表")
    conn.execute(text(create_tables))
    print("✅ 重建表完成")

# 验证
with engine.connect() as conn:
    result = conn.execute(text("SELECT table_name FROM information_schema.tables WHERE table_schema='public'"))
    tables = [r[0] for r in result]
    print(f"📋 表列表: {tables}")

engine.dispose()
