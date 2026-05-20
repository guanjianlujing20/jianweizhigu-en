#!/usr/bin/env python3
"""测试深交所/上交所公告采集器 + 过滤模块"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

DB_URL = "postgresql+psycopg2://jianweizhigu:jwzg_dev_2026@127.0.0.1:5432/jianweizhigu"
from sqlalchemy import create_engine, text
import httpx

engine = create_engine(DB_URL, pool_pre_ping=True)


def test_company_match():
    """测试新闻中的公司匹配"""
    print("=" * 50)
    print("测试公司匹配逻辑")
    print("=" * 50)

    # 从数据库取一些公司
    with engine.connect() as conn:
        result = conn.execute(
            text("SELECT code, short_name FROM companies ORDER BY RANDOM() LIMIT 20")
        )
        companies = [{"code": r[0], "short_name": r[1]} for r in result]

    test_news = [
        "宁德时代发布第三代CTP电池技术，能量密度提升20%",
        "贵州茅台2025年净利润同比增长15%，拟10派300元",
        "特朗普宣布对中国商品加征关税，中国平安、招商银行等金融股承压",
        "特斯拉上海工厂产能恢复，比亚迪、宁德时代供应链受益",
        "光伏板块集体拉升，隆基绿能、通威股份领涨",
    ]

    for news in test_news:
        matched = []
        for c in companies:
            name = c.get("short_name", "")
            if name and name in news:
                matched.append(f"{name}({c['code']})")
        if matched:
            print(f"  📰 {news}")
            print(f"    匹配: {', '.join(matched)}\n")


def test_filter():
    """测试新闻过滤"""
    from app.collectors.filter import is_finance_news, classify_news_type

    print("=" * 50)
    print("测试新闻过滤")
    print("=" * 50)

    tests = [
        ("板块轮动加速，科技股领涨大盘", "industry"),
        ("美联储降息预期升温，利好A股", "policy"),
        ("明星出轨事件持续发酵，网友热议", None),  # 非财经
        ("宁德时代2025年财报：营收突破5000亿", "earnings"),
        ("今天吃什么：推荐五道家常菜", None),  # 非财经
    ]

    for title, expected in tests:
        is_finance = is_finance_news(title)
        ntype = classify_news_type(title)
        status = "✅" if (is_finance == (expected is not None)) else "❌"
        print(f"  {status} {title}")
        print(f"    财经={is_finance}, 类型={ntype}\n")


def test_szse():
    """测试深交所公告"""
    print("=" * 50)
    print("测试深交所公告采集器")
    print("=" * 50)

    try:
        resp = httpx.post(
            "http://www.szse.cn/api/disc/announcement/annList",
            json={
                "seDate": ["2026-05-20", "2026-05-20"],
                "stock": [],
                "channelCode": ["fixed_disc"],
                "pageSize": 5,
                "pageNum": 1,
            },
            headers={
                "Referer": "http://www.szse.cn/",
                "User-Agent": "Mozilla/5.0",
                "Content-Type": "application/json",
            },
            timeout=10,
        )
        data = resp.json()
        items = data.get("data") or []
        total = data.get("totalCount", 0)
        print(f"  总公告: {total}, 本次: {len(items)} 条")

        saved = 0
        for item in items:
            ann_id = item.get("annId", "")
            title = item.get("title", "")
            sec_names = ",".join(item.get("secName", []))
            attach_path = item.get("attachPath", "")
            pub_time = item.get("publishTime", "")

            # 入库
            url = f"szse-ann-{ann_id}"
            with engine.begin() as conn:
                existing = conn.execute(text("SELECT id FROM news WHERE url = :url"), {"url": url}).fetchone()
                if existing:
                    print(f"  ⏭️ 已存在: {title[:40]}")
                    continue

                content = f"【{sec_names}】{title}"
                conn.execute(
                    text("""
                        INSERT INTO news (source_code, source_rank, title, content, url, author, published_at)
                        VALUES (:sc, :sr, :title, :content, :url, :author, :pub)
                    """),
                    {"sc": "szse_announcement", "sr": "S",
                     "title": title, "content": content,
                     "url": url, "author": sec_names,
                     "pub": pub_time if pub_time else None},
                )
                saved += 1
                print(f"  ✅ [{sec_names}] {title[:50]}")

        print(f"\n📊 本次新增: {saved} 条")

    except Exception as e:
        print(f"  ❌ {e}")


if __name__ == "__main__":
    test_company_match()
    test_filter()
    test_szse()
