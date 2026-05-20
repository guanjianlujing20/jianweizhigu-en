"""华尔街见闻新闻采集器

API 文档（公开，无需认证）：
- 快讯: GET https://api-one.wallstcn.com/apiv1/content/lives?channel=a-stock-channel&limit=50
- 文章: GET https://api-one.wallstcn.com/apiv1/content/articles?period=day&limit=20
"""

import logging
from datetime import datetime, timezone
from typing import Optional
import httpx

from app.collectors.base import BaseCollector

logger = logging.getLogger(__name__)

# 华尔街见闻的 display_time 是 Unix 秒级时间戳（含毫秒如 1747699312028）
# 注意：接口返回的时间戳有时是毫秒级，需转换


def _parse_timestamp(ts) -> Optional[datetime]:
    """解析华尔街见闻的时间戳（可能是秒或毫秒）"""
    if not ts:
        return None
    try:
        ts = int(ts)
        if ts > 1e12:  # 毫秒级
            ts = ts / 1000
        return datetime.fromtimestamp(ts, tz=timezone.utc)
    except (ValueError, TypeError, OverflowError):
        return None


class WallstreetCNLiveCollector(BaseCollector):
    """华尔街见闻 - 快讯采集器"""

    API_URL = "https://api-one.wallstcn.com/apiv1/content/lives"
    CHANNEL = "a-stock-channel"

    def __init__(self, limit: int = 50):
        super().__init__(source_code="wallstreetcn_live")
        self.limit = limit

    async def fetch(self) -> list[dict]:
        items = []
        async with httpx.AsyncClient(timeout=15) as client:
            try:
                resp = await client.get(
                    self.API_URL,
                    params={"channel": self.CHANNEL, "limit": self.limit},
                    headers={
                        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                        "Referer": "https://wallstreetcn.com/",
                    },
                )
                resp.raise_for_status()
                data = resp.json()
            except Exception as e:
                logger.error(f"华尔街见闻快讯 API 请求失败: {e}")
                return items

        # 解析响应
        raw_items = data.get("data", {}).get("items", [])
        for raw in raw_items:
            title = raw.get("title", "") or ""
            content = raw.get("content_text", "") or ""
            # 快讯可能没有标题，用内容前40字做标题
            if not title.strip() and content.strip():
                title = content[:40] + ("..." if len(content) > 40 else "")

            items.append(
                {
                    "title": title.strip(),
                    "content": content.strip(),
                    "summary": content[:200].strip(),
                    "url": raw.get("uri", "") or f"wallstreetcn-live-{raw.get('id')}",
                    "author": raw.get("author", {}).get("display_name", "华尔街见闻"),
                    "news_type": "industry",
                    "published_at": _parse_timestamp(raw.get("display_time")),
                }
            )

        return items


class WallstreetCNArticleCollector(BaseCollector):
    """华尔街见闻 - 文章采集器"""

    API_URL = "https://api-one.wallstcn.com/apiv1/content/articles"

    def __init__(self, limit: int = 20):
        super().__init__(source_code="wallstreetcn_article")
        self.limit = limit

    async def fetch(self) -> list[dict]:
        items = []
        async with httpx.AsyncClient(timeout=15) as client:
            try:
                resp = await client.get(
                    self.API_URL,
                    params={"period": "day", "limit": self.limit},
                    headers={
                        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                        "Referer": "https://wallstreetcn.com/",
                    },
                )
                resp.raise_for_status()
                data = resp.json()
            except Exception as e:
                logger.error(f"华尔街见闻文章 API 请求失败: {e}")
                return items

        raw_items = data.get("data", {}).get("items", [])
        seen_urls = set()
        for raw in raw_items:
            # 文章数据在 resource 字段里
            resource = raw.get("resource", {}) or raw

            # 内容提取：优先取 content_text，再取 content_short
            content = (
                resource.get("content_text", "")
                or resource.get("content_short", "")
                or ""
            )
            title = resource.get("title", "") or ""

            url = resource.get("uri", "") or f"wallstreetcn-article-{resource.get('id')}"
            if url in seen_urls:
                continue
            seen_urls.add(url)

            items.append(
                {
                    "title": title.strip(),
                    "content": content.strip(),
                    "summary": content[:200].strip(),
                    "url": url,
                    "author": "华尔街见闻",
                    "news_type": resource.get("category", {}).get("slug", "industry"),
                    "published_at": _parse_timestamp(resource.get("display_time")),
                }
            )

        return items
