"""基于 akshare 的财经新闻采集器

利用 akshare 库获取：
- 财联社快讯（A级信源）
- 东方财富全球财经（B级信源）
- 央视新闻
- 上交所/深交所总貌数据
"""

import logging
from datetime import datetime, timezone, timedelta
from typing import Optional

CST = timezone(timedelta(hours=8), name="CST")  # Asia/Shanghai
import akshare as ak
import pandas as pd

from app.collectors.base import BaseCollector

logger = logging.getLogger(__name__)


def _parse_pub_time(date_str: str, time_str: str = "") -> Optional[datetime]:
    """解析时间为 datetime"""
    full = f"{date_str} {time_str}".strip()
    for fmt in ["%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M", "%Y%m%d", "%Y-%m-%d"]:
        try:
            return datetime.strptime(full, fmt).replace(tzinfo=CST).astimezone(timezone.utc)
        except (ValueError, TypeError):
            continue
    # 如果只有时间（如 10:11:33），用今天日期
    if time_str and not date_str:
        try:
            return datetime.strptime(f"{datetime.now().strftime('%Y-%m-%d')} {time_str}", "%Y-%m-%d %H:%M:%S").replace(tzinfo=CST).astimezone(timezone.utc)
        except ValueError:
            pass
    return None


def _safe_str(val) -> str:
    """安全转字符串"""
    if val is None or (isinstance(val, float) and pd.isna(val)):
        return ""
    return str(val).strip()


class CLSCollector(BaseCollector):
    """财联社电报采集器（A级信源）"""

    def __init__(self):
        super().__init__(source_code="cls_telegraph")

    async def fetch(self) -> list[dict]:
        items = []
        try:
            df = ak.stock_info_global_cls(symbol="快讯")
            for _, row in df.iterrows():
                title = _safe_str(row.get("标题", ""))
                content = _safe_str(row.get("内容", ""))
                date_str = _safe_str(row.get("发布日期", ""))
                time_str = _safe_str(row.get("发布时间", ""))
                pub_time = _parse_pub_time(date_str, time_str)

                if not title:
                    continue

                items.append({
                    "title": title,
                    "content": content,
                    "summary": content[:200],
                    "url": f"cls-{hash(title)}",
                    "author": "财联社",
                    "news_type": "industry",
                    "published_at": pub_time,
                })
        except Exception as e:
            logger.error(f"财联社采集失败: {e}")

        return items


class EastMoneyGlobalCollector(BaseCollector):
    """东方财富全球财经采集器（B级信源）"""

    def __init__(self):
        super().__init__(source_code="eastmoney_global")

    async def fetch(self) -> list[dict]:
        items = []
        try:
            df = ak.stock_info_global_em()
            for _, row in df.iterrows():
                title = _safe_str(row.get("标题", ""))
                summary = _safe_str(row.get("摘要", ""))
                link = _safe_str(row.get("链接", row.get("url", "")))
                pub_str = _safe_str(row.get("发布时间", ""))
                pub_time = _parse_pub_time(pub_str) if pub_str else None

                if not title:
                    continue

                items.append({
                    "title": title,
                    "content": summary,
                    "summary": summary[:200],
                    "url": link,
                    "author": "东方财富",
                    "news_type": "industry",
                    "published_at": pub_time,
                })
        except Exception as e:
            logger.error(f"东方财富全球采集失败: {e}")

        return items


class CCTVNewsCollector(BaseCollector):
    """央视新闻采集器"""

    def __init__(self):
        super().__init__(source_code="news_cctv")

    async def fetch(self) -> list[dict]:
        items = []
        try:
            df = ak.news_cctv()
            for _, row in df.iterrows():
                title = _safe_str(row.get("title", ""))
                content = _safe_str(row.get("content", ""))
                date_str = _safe_str(row.get("date", ""))
                pub_time = _parse_pub_time(date_str)

                if not title:
                    continue

                items.append({
                    "title": title,
                    "content": content,
                    "summary": content[:200],
                    "url": f"cctv-{hash(title)}",
                    "author": "央视新闻",
                    "news_type": "policy",
                    "published_at": pub_time,
                })
        except Exception as e:
            logger.error(f"央视新闻采集失败: {e}")

        return items
