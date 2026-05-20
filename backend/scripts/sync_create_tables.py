#!/usr/bin/env python3
"""同步建表脚本 - 使用同步 SQLAlchemy"""

import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import create_engine, text
from config import settings


def create_tables():
    print("🔨 连接数据库...")
    engine = create_engine(settings.database_url_sync, pool_pre_ping=True)

    with engine.begin() as conn:
        # 建表（基于 models）
        from sqlalchemy.orm import DeclarativeBase
        from app.models import Company, News, NewsSource, Score
        from app.database import Base

        print("🔨 创建表结构...")
        Base.metadata.create_all(engine)

        # 列出表
        result = conn.execute(
            text("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'")
        )
        tables = [row[0] for row in result]
        print(f"📋 数据库现有表: {tables}")
    
    print("✅ 完成!")
    return tables


if __name__ == "__main__":
    create_tables()
