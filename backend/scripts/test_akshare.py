#!/usr/bin/env python3
"""测试 akshare 数据获取 - SSE/新闻等"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

DB_URL = "postgresql+psycopg2://jianweizhigu:jwzg_dev_2026@127.0.0.1:5432/jianweizhigu"
from sqlalchemy import create_engine, text
engine = create_engine(DB_URL, pool_pre_ping=True)

import akshare as ak


def test_individual_stock_news():
    """个股新闻（用宁德时代测试）"""
    print("=" * 60)
    print("个股新闻 - stock_info_news_em (东方财富)")
    print("=" * 60)
    try:
        df = ak.stock_info_news_em(symbol="300750")
        print(f"  列: {list(df.columns)}")
        print(f"  行数: {len(df)}")
        print(df.head(3).to_string())
        return True
    except Exception as e:
        print(f"  ❌ {e}")
        return False


def test_sse_announcements():
    """上交所公告"""
    print("\n" + "=" * 60)
    print("上交所公告")
    print("=" * 60)
    
    # 方法1: 个股公告
    funcs = [
        ("stock_info_sse_announcement", lambda: ak.stock_info_sse_announcement(
            stock="600519", start_date="20260101", end_date="20260520"
        )),
    ]
    
    for name, fn in funcs:
        try:
            df = fn()
            print(f"  {name}: ✅ {len(df)} 行")
            if len(df) > 0:
                print(f"  列: {list(df.columns)}")
                print(df.head(2).to_string())
        except Exception as e:
            print(f"  {name}: ❌ {str(e)[:100]}")


def test_sse_realtime():
    """上交所实时信息"""
    print("\n" + "=" * 60)
    print("上交所实时信息")
    print("=" * 60)
    
    funcs = [
        ("stock_info_sse_today", lambda: ak.stock_info_sse_today()),
    ]
    
    for name, fn in funcs:
        try:
            df = fn()
            print(f"  {name}: ✅ {len(df)} 行")
            if len(df) > 0:
                print(f"  列: {list(df.columns)}")
                print(df.head(2).to_string())
        except Exception as e:
            print(f"  {name}: ❌ {str(e)[:100]}")


def test_realtime_news():
    """实时财经新闻"""
    print("\n" + "=" * 60)
    print("实时财经新闻")
    print("=" * 60)
    
    funcs = [
        ("stock_info_global_em", lambda: ak.stock_info_global_em()),
        # 东方财富快讯
        ("stock_info_zixun_em", lambda: ak.stock_info_zixun_em()),
        # 个股新闻
        ("news_report_time_other", lambda: ak.news_report_time_other(
            symbol="港股情报", page=1
        )),
    ]
    
    for name, fn in funcs:
        try:
            df = fn()
            print(f"  {name}: ✅ {len(df)} 行")
            if len(df) > 0:
                print(f"  列: {list(df.columns)[:8]}")
                for col in df.columns[:5]:
                    print(f"    示例 {col}: {str(df[col].iloc[0])[:60]}")
        except Exception as e:
            print(f"  {name}: ❌ {str(e)[:100]}")


def test_market_news():
    """市场快讯"""
    print("\n" + "=" * 60)
    print("市场快讯")
    print("=" * 60)
    
    funcs = [
        # 东方财富快讯
        ("stock_info_cj_em", lambda: ak.stock_info_cj_em()),
        # 实时快讯
        ("stock_info_zh_stock", lambda: ak.stock_info_zh_stock()),
    ]
    
    for name, fn in funcs:
        try:
            df = fn()
            print(f"  {name}: ✅ {len(df)} 行")
            if len(df) > 0:
                print(f"  列: {list(df.columns)[:8]}")
                for col in df.columns[:5]:
                    val = str(df[col].iloc[0])[:60]
                    print(f"    示例 {col}: {val}")
        except Exception as e:
            print(f"  {name}: ❌ {str(e)[:100]}")


if __name__ == "__main__":
    test_individual_stock_news()
    test_sse_announcements()
    test_sse_realtime()
    test_realtime_news()
    test_market_news()
