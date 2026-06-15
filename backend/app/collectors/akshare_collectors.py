"""财经新闻采集器

数据源：
- 财联社快讯（A级信源）
- 东方财富全球财经（B级信源）
- 央视新闻
"""

import logging
import requests
from hashlib import md5, sha1
from datetime import datetime, timezone, timedelta
from typing import Optional
from urllib.parse import urlencode

CST = timezone(timedelta(hours=8), name="CST")  # Asia/Shanghai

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


_CLS_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Referer": "https://www.cls.cn/telegraph",
}


def _cls_signed_params(params: dict) -> dict:
    """Build current cls.cn web API signature."""
    signed = {
        "appName": "CailianpressWeb",
        "os": "web",
        "sv": "7.7.5",
        **params,
    }
    query = urlencode(sorted((key, str(value)) for key, value in signed.items()))
    signed["sign"] = md5(sha1(query.encode("utf-8")).hexdigest().encode("utf-8")).hexdigest()
    return signed


class CLSCollector(BaseCollector):
    """财联社电报采集器（A级信源）"""

    API_URL = "https://www.cls.cn/v1/roll/get_roll_list"

    def __init__(self):
        super().__init__(source_code="cls_telegraph")

    async def fetch(self) -> list[dict]:
        items = []
        try:
            resp = requests.get(
                self.API_URL,
                params=_cls_signed_params({
                    "last_time": int(datetime.now(timezone.utc).timestamp()),
                    "refresh_type": 1,
                    "rn": 50,
                }),
                headers=_CLS_HEADERS,
                timeout=15,
            )
            resp.raise_for_status()
            data = resp.json()
            roll_data = data.get("data", {}).get("roll_data", [])
            for entry in roll_data:
                if entry.get("is_ad"):
                    continue

                content = (entry.get("content") or entry.get("brief") or "").strip()
                title = (entry.get("title") or entry.get("brief") or content).strip()
                if not title:
                    continue

                pub_time = None
                ctime = entry.get("ctime")
                if ctime:
                    pub_time = datetime.fromtimestamp(ctime, tz=timezone.utc)

                # 优先用 shareurl，其次用 article_id 构造
                article_id = entry.get("id")
                shareurl = entry.get("shareurl") or ""
                if shareurl and not shareurl.startswith("http"):
                    shareurl = ""
                url = shareurl or (f"https://www.cls.cn/detail/{article_id}" if article_id else "")

                items.append({
                    "title": title,
                    "content": content,
                    "summary": content[:200],
                    "url": url,
                    "author": "财联社",
                    "news_type": "industry",
                    "published_at": pub_time,
                })
        except Exception as e:
            logger.error(f"财联社采集失败: {e}")

        return items


class EastMoneyGlobalCollector(BaseCollector):
    """东方财富全球财经采集器（B级信源）"""

    API_URL = "https://np-weblist.eastmoney.com/comm/web/getFastNewsList"

    def __init__(self):
        super().__init__(source_code="eastmoney_global")

    async def fetch(self) -> list[dict]:
        items = []
        params = {
            "client": "web",
            "biz": "web_724",
            "fastColumn": "102",
            "sortEnd": "",
            "pageSize": "200",
            "req_trace": "1710315450384",
        }
        try:
            import httpx
            async with httpx.AsyncClient(timeout=15) as client:
                resp = await client.get(
                    self.API_URL,
                    params=params,
                    headers={
                        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
                        "Referer": "https://kuaixun.eastmoney.com/",
                    },
                )
                resp.raise_for_status()
                data = resp.json()

            for entry in data.get("data", {}).get("fastNewsList", []):
                title = (entry.get("title") or "").strip()
                summary = (entry.get("summary") or "").strip()
                code = entry.get("code", "")
                show_time = entry.get("showTime", "")

                if not title:
                    continue

                pub_time = None
                if show_time:
                    try:
                        pub_time = datetime.strptime(
                            str(show_time)[:19], "%Y-%m-%d %H:%M:%S"
                        ).replace(tzinfo=CST).astimezone(timezone.utc)
                    except (ValueError, TypeError):
                        pass

                url = f"https://finance.eastmoney.com/a/{code}.html" if code else ""

                items.append({
                    "title": title,
                    "content": summary,
                    "summary": summary[:200],
                    "url": url,
                    "author": "东方财富",
                    "news_type": "industry",
                    "published_at": pub_time,
                })
        except Exception as e:
            logger.error(f"东方财富全球采集失败: {e}")

        return items


class CCTVNewsCollector(BaseCollector):
    """央视新闻采集器"""

    LIST_URL = "https://tv.cctv.com/lm/xwlb"

    def __init__(self):
        super().__init__(source_code="news_cctv")

    async def fetch(self) -> list[dict]:
        items = []
        try:
            import httpx
            from bs4 import BeautifulSoup
            async with httpx.AsyncClient(timeout=15, follow_redirects=True) as client:
                resp = await client.get(
                    self.LIST_URL,
                    headers={
                        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
                    },
                )
                resp.raise_for_status()
                soup = BeautifulSoup(resp.text, "html.parser")
                for a in soup.select("a[href*='cctv.com/']"):
                    href = a.get("href", "").strip()
                    title = a.get_text(strip=True)
                    if not title or not href.startswith("http"):
                        continue
                    # 过滤掉栏目页链接，只保留具体文章
                    if href.count("/") < 6:
                        continue
                    items.append({
                        "title": title[:200],
                        "content": title,
                        "summary": title[:200],
                        "url": href,
                        "author": "央视新闻",
                        "news_type": "policy",
                        "published_at": None,
                    })
        except Exception as e:
            logger.error(f"央视新闻采集失败: {e}")

        return items
