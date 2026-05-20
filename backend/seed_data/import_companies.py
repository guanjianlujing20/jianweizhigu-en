"""公司知识图谱导入脚本
从 ashare_full_profiles.csv 导入到 PostgreSQL companies 表"""

import sys
import os

# 确保能找到 backend 包
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import pandas as pd
from sqlalchemy import create_engine
from config import settings


def import_companies(csv_path: str = None) -> int:
    """导入公司数据到 PostgreSQL"""
    path = csv_path or settings.companies_csv_path
    if not os.path.exists(path):
        print(f"❌ CSV 文件不存在: {path}")
        return 0

    print(f"📂 读取 CSV: {path}")
    df = pd.read_csv(path, encoding="utf-8-sig")
    print(f"📊 原始数据: {len(df)} 行, 字段: {list(df.columns)}")

    # 重命名列以匹配数据库模型
    column_map = {
        "company_name": "name",
        "short_name": "short_name",
        "code": "code",
        "industry": "industry",
        "main_business": "main_business",
        "business_scope": "business_scope",
        "company_intro": "company_intro",
        "website": "website",
        "legal_rep": "legal_rep",
        "registered_capital": "registered_capital",
        "establish_date": "establish_date",
        "list_date": "list_date",
        "market": "market",
    }

    # 只取我们需要的列
    df = df.rename(columns=column_map)
    keep_cols = [c for c in column_map.values() if c in df.columns]
    df = df[keep_cols]

    # 去空 code
    df = df.dropna(subset=["code"])
    df["code"] = df["code"].astype(str).str.zfill(6)

    # 填充空值
    df = df.fillna("")

    print(f"📊 清洗后: {len(df)} 行")

    # 连接数据库（同步方式导入）
    engine = create_engine(settings.database_url_sync)

    with engine.begin() as conn:
        # 清空旧数据
        conn.execute(__import__("sqlalchemy").text("TRUNCATE TABLE companies RESTART IDENTITY CASCADE"))
        print("🗑️ 已清空 companies 表")

        # 批量插入
        df.to_sql("companies", conn, if_exists="append", index=False, method="multi")
        result = conn.execute(__import__("sqlalchemy").text("SELECT COUNT(*) FROM companies"))
        count = result.scalar()

    print(f"✅ 导入完成: {count} 家公司")
    return count


if __name__ == "__main__":
    import_companies()
