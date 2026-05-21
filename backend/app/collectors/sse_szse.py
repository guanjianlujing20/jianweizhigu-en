"""沪深交易所公告采集器

深交所 (SZSE):
  API: POST http://www.szse.cn/api/disc/announcement/annList
  参数: seDate, stock, channelCode, pageSize, pageNum
  多个channelCode获取所有公告类型

上交所 (SSE):
  通过 akshare 的 stock_info_sse_dashboard() 获取公告列表
  备用: 直接请求 SSE 公告页面
"""

import logging
from datetime import datetime, timezone
from typing import Optional
import httpx

from app.collectors.base import BaseCollector

logger = logging.getLogger(__name__)

CST = timezone.utc  # 存储统一用 UTC

# 深交所公告频道代码 - 全覆盖
SZSE_CHANNEL_CODES = [
    "fixed_disc",       # 定期报告
    "temp_disc",        # 临时公告
    "non_disc_ann",     # 非披露性公告
    "further_ann",      # 进一步公告
    "static_disc",      # 静态披露
]

SZSE_MAX_PAGES = 5  # 每次采集翻5页


class SZSEAnnouncementCollector(BaseCollector):
    """深交所公告采集器"""

    LIST_URL = "http://www.szse.cn/api/disc/announcement/annList"

    def __init__(self, page_size: int = 50):
        super().__init__(source_code="szse_announcement")
        self.page_size = page_size

    async def fetch(self) -> list[dict]:
        items = []
        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

        headers = {
            "Referer": "http://www.szse.cn/",
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                          "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        }

        async with httpx.AsyncClient(timeout=20) as client:
            for page in range(1, SZSE_MAX_PAGES + 1):
                payload = {
                    "seDate": [today, today],
                    "stock": [],
                    "channelCode": SZSE_CHANNEL_CODES,
                    "pageSize": self.page_size,
                    "pageNum": page,
                }

                try:
                    resp = await client.post(
                        self.LIST_URL,
                        json=payload,
                        headers=headers,
                    )
                    resp.raise_for_status()
                    data = resp.json()
                except Exception as e:
                    logger.error(f"深交所公告第{page}页请求失败: {e}")
                    break

                raw_items = data.get("data") or []
                if not raw_items:
                    break  # 没数据了，停止翻页

                for raw in raw_items:
                    item = self._parse_item(raw)
                    if item:
                        items.append(item)

                logger.info(f"  深交所第{page}页: {len(raw_items)}条")

        return items

    def _parse_item(self, raw: dict) -> Optional[dict]:
        title = raw.get("title", "") or ""
        if not title:
            return None

        sec_codes = raw.get("secCode") or []
        sec_names = raw.get("secName") or []

        # 公告PDF链接
        attach_path = raw.get("attachPath", "")
        pdf_url = f"https://disc.szse.cn{attach_path}" if attach_path else ""

        # 公告分类信息
        big_cat = raw.get("bigCategoryId") or ""
        small_cat = raw.get("smallCategoryId") or ""
        cat_info = f"{big_cat}/{small_cat}" if small_cat else big_cat

        content = (
            f"【{','.join(sec_names)}】{title}\n"
            f"类型: {cat_info}\n"
            f"附件: {pdf_url}"
        )

        ann_id = raw.get("annId", "")
        url = f"szse-ann-{ann_id}" if ann_id else title

        pub_time = None
        pub_str = raw.get("publishTime", "")
        if pub_str:
            for fmt in ["%Y-%m-%d %H:%M:%S", "%Y-%m-%d"]:
                try:
                    pub_time = datetime.strptime(pub_str, fmt).replace(tzinfo=CST)
                    break
                except ValueError:
                    continue

        return {
            "title": title.strip(),
            "content": content.strip(),
            "summary": title.strip(),
            "url": url,
            "author": ",".join(sec_names) if sec_names else "深交所",
            "news_type": "announcement",
            "published_at": pub_time,
        }


class SSEAnnouncementCollector(BaseCollector):
    """上交所公告采集器

    通过 akshare 获取上交所公告数据。
    stock_info_sse_dashboard 提供上交所基本信息。
    同时尝试直接抓取 SSE 公告页面。
    """

    def __init__(self, page_size: int = 20):
        super().__init__(source_code="sse_announcement")
        self.page_size = page_size

    async def fetch(self) -> list[dict]:
        items = []

        # 方式1: akshare 获取上交所公告
        try:
            items = await self._fetch_akshare()
        except Exception as e:
            logger.warning(f"SSE akshare方案失败: {e}")

        # 方式2: 直接API
        if not items:
            try:
                items = await self._fetch_from_api()
            except Exception as e:
                logger.warning(f"SSE API方案失败: {e}")
                items = []

        return items

    async def _fetch_akshare(self) -> list[dict]:
        """方式1: 通过 akshare 获取"""
        import akshare as ak
        import pandas as pd

        items = []
        try:
            df = ak.stock_info_sse_dashboard(date=datetime.now().strftime("%Y%m%d"))
            if df is not None and not df.empty:
                for _, row in df.iterrows():
                    title = str(row.get("title", row.get("名称", "")) or "")
                    if title and title != "nan":
                        items.append({
                            "title": title.strip(),
                            "content": title.strip(),
                            "summary": title.strip(),
                            "url": str(row.get("url", row.get("链接", "")) or ""),
                            "author": "上交所",
                            "news_type": "announcement",
                            "published_at": None,
                        })
        except ImportError:
            pass
        except Exception as e:
            logger.error(f"akshare SSE dashboard获取失败: {e}")

        if items:
            logger.info(f"  akshare SSE: {len(items)}条")
        return items

    async def _fetch_from_api(self) -> list[dict]:
        """方式2: SSE披露页面API"""
        headers = {
            "Referer": "https://www.sse.com.cn/disclosure/listedinfo/announcement/",
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
            "Accept": "application/json, text/plain, */*",
        }

        params = {
            "jsonCallBack": "jsonpCallback",
            "isPagination": "false",
            "pageHelp.pageSize": self.page_size,
            "pageHelp.pageNo": 1,
            "securityType": "0101",
            "reportType": "ALL",
        }

        async with httpx.AsyncClient(timeout=10, follow_redirects=True) as client:
            resp = await client.get(
                "https://query.sse.com.cn/infodisplay/queryLatestBulletinNew.do",
                params=params,
                headers=headers,
            )
            import re, json
            text = resp.text
            m = re.search(r"jsonpCallback\((.+)\)", text, re.DOTALL)
            if m:
                data = json.loads(m.group(1))
                raw_items = data.get("result") or data.get("pageHelp", {}).get("data") or []
                if raw_items:
                    logger.info(f"  SSE API: {len(raw_items)}条")
                    return self._parse_sse_items(raw_items)

        return []

    def _parse_sse_items(self, raw_items: list) -> list[dict]:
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
                    pub_time = datetime.strptime(pub_str, "%Y-%m-%d").replace(tzinfo=CST)
                except ValueError:
                    pass

            if title:
                items.append({
                    "title": title.strip(),
                    "content": f"【{code}】{title}",
                    "summary": title.strip(),
                    "url": url,
                    "author": code or "上交所",
                    "news_type": "announcement",
                    "published_at": pub_time,
                })
        return items
