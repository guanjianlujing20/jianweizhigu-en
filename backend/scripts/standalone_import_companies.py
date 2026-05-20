#!/usr/bin/env python3
"""导入公司数据 - 独立版"""

import sys
import os

DB_URL = "postgresql+psycopg2://jianweizhigu:jwzg_dev_2026@127.0.0.1:5432/jianweizhigu"

import pandas as pd
from sqlalchemy import create_engine, text


def import_companies(csv_path):
    if not os.path.exists(csv_path):
        print(f"❌ CSV 不存在: {csv_path}")
        return 0

    print(f"📂 读取 CSV: {csv_path}")
    df = pd.read_csv(csv_path, encoding="utf-8-sig")
    print(f"📊 原始行数: {len(df)}")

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

    df = df.rename(columns=column_map)
    keep_cols = [c for c in column_map.values() if c in df.columns]
    df = df[keep_cols]
    df = df.dropna(subset=["code"])
    df["code"] = df["code"].astype(str).str.zfill(6)
    # registered_capital might have floats, convert to string
    if "registered_capital" in df.columns:
        df["registered_capital"] = df["registered_capital"].apply(
            lambda x: str(int(x)) if isinstance(x, float) and x == x else str(x)
        )
    df = df.fillna("")
    print(f"📊 清洗后行数: {len(df)}")

    engine = create_engine(DB_URL, pool_pre_ping=True)
    with engine.begin() as conn:
        conn.execute(text("TRUNCATE TABLE companies RESTART IDENTITY CASCADE"))
        print("🗑️ 已清空 companies 表")
        df.to_sql("companies", conn, if_exists="append", index=False, method="multi", chunksize=200)
        result = conn.execute(text("SELECT COUNT(*) FROM companies"))
        count = result.scalar()
    print(f"✅ 导入完成: {count} 家公司")
    engine.dispose()
    return count


if __name__ == "__main__":
    import_companies("/root/jianweizhigu/seed_data/ashare_full_profiles.csv")
