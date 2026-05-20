#!/usr/bin/env python3
"""建表脚本 - 独立版，不依赖项目模块"""

import sys
import os

DB_URL = "postgresql+psycopg2://jianweizhigu:jwzg_dev_2026@127.0.0.1:5432/jianweizhigu"

from sqlalchemy import create_engine, MetaData, Table, Column, Integer, String, Text, Float, Boolean, DateTime, text
from sqlalchemy import ForeignKey

engine = create_engine(DB_URL, pool_pre_ping=True)
meta = MetaData()

# 公司表
companies = Table(
    "companies", meta,
    Column("id", Integer, primary_key=True, autoincrement=True),
    Column("code", String(6), unique=True, index=True, nullable=False),
    Column("name", String(128), nullable=False),
    Column("short_name", String(32), index=True, nullable=False),
    Column("industry", String(64), nullable=False),
    Column("main_business", Text),
    Column("business_scope", Text),
    Column("company_intro", Text),
    Column("website", String(256)),
    Column("legal_rep", String(32)),
    Column("registered_capital", String(32)),
    Column("establish_date", String(16)),
    Column("list_date", String(16)),
    Column("market", String(32)),
    Column("created_at", DateTime(timezone=True), server_default=text("NOW()")),
    Column("updated_at", DateTime(timezone=True), server_default=text("NOW()")),
)

# 新闻信源表
news_sources = Table(
    "news_sources", meta,
    Column("id", Integer, primary_key=True, autoincrement=True),
    Column("name", String(64), unique=True, nullable=False),
    Column("code", String(32), unique=True, nullable=False),
    Column("rank", String(2), nullable=False),
    Column("base_url", String(256)),
    Column("collector_type", String(32), nullable=False),
    Column("enabled", Boolean, default=True),
    Column("collect_interval", Integer, default=300),
    Column("created_at", DateTime(timezone=True), server_default=text("NOW()")),
)

# 新闻表
news = Table(
    "news", meta,
    Column("id", Integer, primary_key=True, autoincrement=True),
    Column("source_id", Integer),
    Column("source_code", String(32), nullable=False),
    Column("source_rank", String(2), nullable=False),
    Column("title", String(256), nullable=False),
    Column("summary", Text),
    Column("content", Text),
    Column("url", String(512), unique=True, nullable=False),
    Column("author", String(64)),
    Column("news_type", String(32)),
    Column("published_at", DateTime(timezone=True)),
    Column("collected_at", DateTime(timezone=True), server_default=text("NOW()")),
    Column("is_scored", Boolean, default=False),
    Column("is_filtered", Boolean, default=False),
    Column("created_at", DateTime(timezone=True), server_default=text("NOW()")),
)

# 评分表
scores = Table(
    "scores", meta,
    Column("id", Integer, primary_key=True, autoincrement=True),
    Column("news_id", Integer, nullable=False, index=True),
    Column("company_id", Integer, nullable=False, index=True),
    Column("score", Float, nullable=False),
    Column("raw_score", Float),
    Column("reason", Text, nullable=False),
    Column("is_direct", Boolean, default=True),
    Column("confidence", Float, default=0.5),
    Column("decay_type", String(16)),
    Column("decay_rate", Float, default=1.0),
    Column("last_decay_at", DateTime(timezone=True)),
    Column("created_at", DateTime(timezone=True), server_default=text("NOW()")),
    Column("updated_at", DateTime(timezone=True), server_default=text("NOW()")),
)


def main():
    print("🔨 创建数据库表...")
    meta.create_all(engine)
    print("✅ 建表完成!")

    with engine.connect() as conn:
        result = conn.execute(
            text("SELECT table_name FROM information_schema.tables WHERE table_schema='public'")
        )
        tables = [r[0] for r in result]
        print(f"📋 表列表: {tables}")

    engine.dispose()


if __name__ == "__main__":
    main()
