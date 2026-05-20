#!/usr/bin/env python3
"""测试引擎模块导入和公司匹配"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

DB_URL = "postgresql+psycopg2://jianweizhigu:jwzg_dev_2026@127.0.0.1:5432/jianweizhigu"
from sqlalchemy import create_engine, text

engine = create_engine(DB_URL, pool_pre_ping=True)

# 1. 测试 engine 模块导入
print("=" * 50)
print("测试引擎模块导入")
print("=" * 50)
try:
    from app.engine import ScoringEngine, CompanyMatcher, run_decay, process_unscored_news
    from app.engine.decay import calculate_decay_rate
    from app.engine.matcher import CompanyMatcher
    print("✅ 所有引擎模块导入成功")
except Exception as e:
    print(f"❌ 导入失败: {e}")
    sys.exit(1)

# 2. 测试公司匹配（用同步方式）
print("\n" + "=" * 50)
print("测试公司名称匹配")
print("=" * 50)

# 获取所有公司
with engine.connect() as conn:
    companies = conn.execute(
        text("SELECT code, short_name, name FROM companies ORDER BY LENGTH(short_name) DESC")
    ).fetchall()
    print(f"✅ 已加载 {len(companies)} 家公司")

# 测试新闻
test_news = [
    "宁德时代发布第三代CTP电池技术，能量密度提升20%",
    "贵州茅台2025年净利润同比增长15%，拟10派300元",
    "公安部：对上市公司财务造假类犯罪零容忍",
    "华为轮值董事长徐直军访问东风汽车，启动战略合作2.0",
    "光伏板块集体拉升，隆基绿能、通威股份领涨",
    "算力租赁概念表现活跃，宏景科技涨近10%",
]

for news in test_news:
    matched = []
    for c in companies:
        name = c[1] or c[2]
        if name and name in news:
            matched.append(f"{name}({c[0]})")
    if matched:
        print(f"\n  📰 {news}")
        print(f"    匹配: {', '.join(matched)}")
    else:
        print(f"\n  📰 {news}")
        print(f"    (未匹配到公司)")

# 3. 测试衰减计算
print("\n" + "=" * 50)
print("测试衰减计算")
print("=" * 50)
from datetime import datetime, timezone, timedelta

now = datetime.now(timezone.utc)
test_cases = [
    (now, "short"),
    (now - timedelta(hours=12), "short"),
    (now - timedelta(days=1), "short"),
    (now - timedelta(days=3), "medium"),
    (now - timedelta(days=7), "long"),
]

for created, dtype in test_cases:
    rate = calculate_decay_rate(created, dtype)
    age = (now - created).total_seconds() / 3600
    print(f"  创建后{age:.0f}h ({dtype}): decay_rate={rate:.3f}")

# 4. 检查待评分新闻
print("\n" + "=" * 50)
print("检查待评分新闻")
print("=" * 50)
with engine.connect() as conn:
    total = conn.execute(text("SELECT COUNT(*) FROM news")).scalar()
    unscored = conn.execute(text("SELECT COUNT(*) FROM news WHERE is_scored = FALSE AND is_filtered = FALSE")).scalar()
    scored = conn.execute(text("SELECT COUNT(*) FROM news WHERE is_scored = TRUE")).scalar()
    print(f"  总新闻: {total}")
    print(f"  待评分: {unscored}")
    print(f"  已评分: {scored}")
    print(f"  评分引擎需要 DeepSeek API Key 才能运行")
    print(f"  → 配置 backend/.env 中的 DEEPSEEK_API_KEY")

print("\n✅ 引擎测试完成")
