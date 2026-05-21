#!/usr/bin/env python3
"""测试数据库连接"""
from sqlalchemy import create_engine, text
import sys

url = "postgresql+psycopg2://jianweizhigu:jwzg_dev_2026@127.0.0.1:5432/jianweizhigu"
print(f"连接: {url}")

try:
    engine = create_engine(url, pool_pre_ping=True, connect_args={"connect_timeout": 5})
    with engine.connect() as conn:
        result = conn.execute(text("SELECT count(*) FROM news"))
        print(f"✅ 连接成功! 新闻数: {result.scalar()}")
        result = conn.execute(text("SELECT count(*) FROM scores"))
        print(f"✅ 评分数: {result.scalar()}")
except Exception as e:
    print(f"❌ 连接失败: {e}")
    sys.exit(1)
