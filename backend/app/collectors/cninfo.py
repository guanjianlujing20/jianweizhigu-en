"""巨潮资讯网 (Cninfo) 公告采集器

覆盖深交所 + 上交所 + 北交所全量公告
API: POST https://www.cninfo.com.cn/new/disclosure
"""

import logging
from datetime import datetime, timezone
from typing import Optional

import httpx

from app.collectors.base import BaseCollector

logger = logging.getLogger(__name__)

API_URL = "https://www.cninfo.com.cn/new/disclosure"
CST = timezone.utc  # 存储统一用 UTC

# 各板块配置
PLATES = [
    {"plate": "szse", "column": "szse_latest", "name": "深市主板+创业板"},
    {"plate": "sse", "column": "sse_latest", "name": "沪市主板+科创板"},
    {"plate": "bj", "column": "bj_latest", "name": "北交所"},
]

PAGE_SIZE = 30      # 单页条数（改小避免超时）
MAX_PAGES = 3       # 每个板块翻3页
MAX_RETRIES = 2     # 每页最多重试2次

COMMON_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                  "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Content-Type": "application/x-www-form-urlencoded",
    "Referer": "https://www.cninfo.com.cn/new/commonUrl?url=disclosure/list/notice",
    "X-Requested-With": "XMLHttpRequest",
    "Accept": "application/json, text/javascript, */*; q=0.01",
}


def _ts_to_dt(ts_ms: int) -> Optional[datetime]:
    """Unix毫秒时间戳 → UTC datetime"""
    try:
        return datetime.fromtimestamp(ts_ms / 1000, tz=timezone.utc)
    except (OSError, ValueError, OverflowError):
        return None


class CninfoCollector(BaseCollector):
    """巨潮资讯网公告采集器（覆盖深交所+上交所+北交所）"""

    def __init__(self):
        super().__init__(source_code="cninfo")

    async def fetch(self) -> list[dict]:
        all_items = []

        async with httpx.AsyncClient(timeout=30) as client:
            for plate_cfg in PLATES:
                plate_name = plate_cfg["name"]
                logger.info(f"  开始采集【{plate_name}】")

                for page in range(1, MAX_PAGES + 1):
                    payload_data = {
                        "stock": "",
                        "pageNum": page,
                        "pageSize": PAGE_SIZE,
                        "tabName": "fulltext",
                        "plate": plate_cfg["plate"],
                        "searchkey": "",
                        "secid": "",
                        "category": "",
                        "trade": "",
                        "column": plate_cfg["column"],
                        "sortName": "createdate",
                        "sortType": "desc",
                        "isHLtitle": "true",
                        "seDate": "",
                    }

                    # 带重试的请求
                    raw_items = []
                    for attempt in range(MAX_RETRIES + 1):
                        try:
                            resp = await client.post(
                                API_URL,
                                data=payload_data,
                                headers=COMMON_HEADERS,
                            )
                            resp.raise_for_status()
                            raw_json = resp.text.strip()
                            if not raw_json:
                                raise ValueError("空响应")

                            data = resp.json()
                        except Exception as e:
                            if attempt < MAX_RETRIES:
                                logger.warning(f"  【{plate_name}】第{page}页重试{attempt+1}: {e}")
                                continue
                            else:
                                logger.warning(f"  【{plate_name}】第{page}页失败(已重试): {e}")
                                break

                        # 解析 classifiedAnnouncements
                        classified = data.get("classifiedAnnouncements") or []
                        raw_items = []
                        for group in classified:
                            if isinstance(group, list):
                                raw_items.extend(group)
                        break  # 成功，跳出重试循环

                    if not raw_items:
                        logger.info(f"    【{plate_name}】第{page}页无数据")
                        continue

                    for raw in raw_items:
                        item = self._parse_item(raw, plate_cfg["plate"])
                        if item:
                            all_items.append(item)

                    logger.info(f"    【{plate_name}】第{page}页: {len(raw_items)}条")

        logger.info(f"  Cninfo总计: {len(all_items)}条")
        return all_items

    def _parse_item(self, raw: dict, plate: str) -> Optional[dict]:
        title = raw.get("announcementTitle") or ""
        if not title:
            return None

        sec_code = raw.get("secCode") or ""
        sec_name = raw.get("secName") or ""
        ann_id = raw.get("announcementId") or ""

        # PDF 链接
        adjunct_url = raw.get("adjunctUrl") or ""
        pdf_url = f"https://www.cninfo.com.cn/new/{adjunct_url}" if adjunct_url else ""

        # 公告类型
        ann_type = raw.get("announcementType") or ""

        # 公告时间（毫秒时间戳）
        pub_time = None
        ts = raw.get("announcementTime")
        if ts:
            pub_time = _ts_to_dt(ts)

        content = (
            f"【{sec_name}({sec_code})】{title}\n"
            f"板块: {plate} | 类型: {ann_type}\n"
            f"PDF: {pdf_url}"
        )

        url = f"cninfo-{ann_id}" if ann_id else title

        return {
            "title": title.strip(),
            "content": content.strip(),
            "summary": title.strip(),
            "url": pdf_url or url,  # PDF 链接优先
            "author": sec_name or plate,
            "news_type": "announcement",
            "published_at": pub_time,
        }
