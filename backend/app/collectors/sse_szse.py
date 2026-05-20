#!/usr/bin/env python3
"""深交所公告采集器 - SZSE Announcement Collector

API: POST http://www.szse.cn/api/disc/announcement/annList
参数: seDate, stock (空=全量), channelCode, pageSize, pageNum
"""

import logging
from datetime import datetime, timezone
from typing import Optional
import httpx

from app.collectors.base import BaseCollector

logger = logging.getLogger(__name__)


class SZSEAnnouncementCollector(BaseCollector):
    """深交所公告采集器"""

    LIST_URL = "http://www.szse.cn/api/disc/announcement/annList"
    DETAIL_URL = "http://www.szse.cn/api/disc/announcement/annDetail"

    def __init__(self, page_size: int = 20):
        super().__init__(source_code="szse_announcement")
        self.page_size = page_size

    async def fetch(self) -> list[dict]:
        items = []
        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

        payload = {
            "seDate": [today, today],
            "stock": [],
            "channelCode": ["fixed_disc"],
            "pageSize": self.page_size,
            "pageNum": 1,
        }

        async with httpx.AsyncClient(timeout=15) as client:
            try:
                resp = await client.post(
                    self.LIST_URL,
                    json=payload,
                    headers={
                        "Referer": "http://www.szse.cn/",
                        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                    },
                )
                resp.raise_for_status()
                data = resp.json()
            except Exception as e:
                logger.error(f"深交所公告请求失败: {e}")
                return items

            raw_items = data.get("data") or []

        for raw in raw_items:
            title = raw.get("title", "") or ""
            sec_codes = raw.get("secCode") or []
            sec_names = raw.get("secName") or []

            # 构建公告URL (PDF)
            attach_path = raw.get("attachPath", "")
            pdf_url = f"https://disc.szse.cn{attach_path}" if attach_path else ""

            # 构建新闻内容
            content = (
                f"【{','.join(sec_names)}】{title}\n"
                f"公告类型: {raw.get('bigCategoryId', '')}\n"
                f"附件: {pdf_url}"
            )

            # URL唯一标识用 annId
            ann_id = raw.get("annId", "")
            url = f"szse-ann-{ann_id}" if ann_id else title

            pub_time = None
            pub_str = raw.get("publishTime", "")
            if pub_str:
                try:
                    pub_time = datetime.strptime(pub_str, "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone.utc)
                except ValueError:
                    pass

            items.append({
                "title": title.strip(),
                "content": content.strip(),
                "summary": title.strip(),
                "url": url,
                "author": ",".join(sec_names) if sec_names else "深交所",
                "news_type": "announcement",
                "published_at": pub_time,
            })

        return items


class SSEAnnouncementCollector(BaseCollector):
    """上交所公告采集器

    注意: SSE API 可能限制访问, 尝试多种方式
    """

    def __init__(self, page_size: int = 20):
        super().__init__(source_code="sse_announcement")
        self.page_size = page_size

    async def fetch(self) -> list[dict]:
        items = []

        # 方式1: latestBulletinNew
        try:
            items = await self._fetch_latest_bulletin()
        except Exception as e:
            logger.error(f"SSE 方式1失败: {e}")

        # 如果方式1没数据，尝试方式2: 从 SSE 公告页面抓取
        if not items:
            try:
                items = await self._fetch_from_webpage()
            except Exception as e:
                logger.error(f"SSE 方式2失败: {e}")

        return items

    async def _fetch_latest_bulletin(self) -> list[dict]:
        """方式1: JSONP API"""
        params = {
            "jsonCallBack": "jsonpCallback",
            "isPagination": "false",
            "pageHelp.pageSize": self.page_size,
            "pageHelp.pageNo": 1,
            "securityType": "0101",
            "reportType": "ALL",
        }

        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.get(
                "https://query.sse.com.cn/infodisplay/queryLatestBulletinNew.do",
                params=params,
                headers={
                    "Referer": "http://www.sse.com.cn/",
                    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
                },
            )
            import re, json

            text = resp.text
            m = re.search(r"jsonpCallback\((.*)\)", text, re.DOTALL)
            if m:
                data = json.loads(m.group(1))
                raw_items = data.get("result") or data.get("pageHelp", {}).get("data") or []
                return self._parse_sse_items(raw_items)
        return []

    async def _fetch_from_webpage(self) -> list[dict]:
        """方式2: 从 SSE 公告页面抓取"""
        async with httpx.AsyncClient(timeout=10) as client:
            try:
                resp = await client.get(
                    "http://www.sse.com.cn/disclosure/listedinfo/announcement/",
                    headers={
                        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
                    },
                )
                import re

                text = resp.text
                # 查找公告列表
                matches = re.findall(
                    r'<a[^>]*href="([^"]+)"[^>]*title="([^"]*)"',
                    text,
                )
                items = []
                for href, title in matches[:self.page_size]:
                    if title.strip():
                        items.append({
                            "title": title.strip(),
                            "content": title.strip(),
                            "summary": title.strip(),
                            "url": href if href.startswith("http") else f"http://www.sse.com.cn{href}",
                            "author": "上交所",
                            "news_type": "announcement",
                            "published_at": None,
                        })
                return items
            except Exception:
                return []

    def _parse_sse_items(self, raw_items: list) -> list[dict]:
        """解析 SSE API 返回的公告"""
        items = []
        for raw in raw_items:
            title = raw.get("bulletinTitle") or raw.get("title") or ""
            code = raw.get("securityCode") or raw.get("productId") or ""
            url = raw.get("URL") or raw.get("url") or f"sse-bulletin-{raw.get('bulletinId', '')}"

            if url and not url.startswith("http"):
                url = f"http://www.sse.com.cn{url}"

            pub_time = None
            pub_str = raw.get("bulletinDate") or raw.get("date") or ""
            if pub_str:
                try:
                    pub_time = datetime.strptime(pub_str, "%Y-%m-%d").replace(tzinfo=timezone.utc)
                except ValueError:
                    pass

            if title:
                items.append({
                    "title": title.strip(),
                    "content": f"【{code}】{title}",
                    "summary": title.strip(),
                    "url": url,
                    "author": code,
                    "news_type": "announcement",
                    "published_at": pub_time,
                })
        return items
