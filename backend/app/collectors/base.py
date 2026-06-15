"""采集器基类"""

import difflib
import re
from abc import ABC, abstractmethod
from datetime import datetime, timedelta, timezone
from typing import Optional
import logging

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.news import News, NewsSource

logger = logging.getLogger(__name__)


class BaseCollector(ABC):
    """采集器基类"""

    TITLE_SIMILARITY_THRESHOLD = 0.85  # 标题相似度阈值
    DEDUP_WINDOW_HOURS = 24  # 去重查询时间窗口（小时）

    def __init__(self, source_code: str):
        self.source_code = source_code
        self.source: Optional[NewsSource] = None

    @abstractmethod
    async def fetch(self) -> list[dict]:
        """从信源获取原始新闻列表
        返回: [{"title": ..., "content": ..., "url": ..., "published_at": ..., ...}, ...]
        """
        ...

    def _normalize_title(self, title: str) -> str:
        """归一化标题用于模糊匹配"""
        s = re.sub(r'\d+[月/-]\d+[日号]?', '', title)  # 5月23日 / 05-23
        s = re.sub(r'今日|明日|昨日|上午|下午|将于|即将|正式', '', s)  # 时间词
        s = re.sub(r"""[，。！？、：；"'\s（）【】《》]""", '', s)  # 标点
        return s.strip().lower()

    async def load_source(self, db: AsyncSession) -> Optional[NewsSource]:
        """加载信源配置"""
        result = await db.execute(
            select(NewsSource).where(NewsSource.code == self.source_code)
        )
        self.source = result.scalar_one_or_none()
        return self.source

    async def is_duplicate(self, db: AsyncSession, url: str) -> bool:
        """检查URL是否已存在（去重）"""
        result = await db.execute(select(News).where(News.url == url))
        return result.scalar_one_or_none() is not None

    async def _load_recent_titles(self, db: AsyncSession) -> list[str]:
        """加载最近 DEDUP_WINDOW_HOURS 小时的新闻标题"""
        cutoff = datetime.now(timezone.utc) - timedelta(hours=self.DEDUP_WINDOW_HOURS)
        result = await db.execute(
            select(News.title).where(News.collected_at >= cutoff)
        )
        return [row[0] for row in result.fetchall() if row[0]]

    async def _is_title_duplicate(
        self, title: str, recent_normalized: list[str]
    ) -> bool:
        """用模糊匹配检查标题是否与已有新闻重复"""
        norm = self._normalize_title(title)
        if len(norm) < 5:
            return False  # 过短的标题不比较，避免误杀
        for existing in recent_normalized:
            ratio = difflib.SequenceMatcher(None, norm, existing).ratio()
            if ratio > self.TITLE_SIMILARITY_THRESHOLD:
                logger.info(
                    "标题去重 [%.2f] %s", ratio, title[:50]
                )
                return True
        return False

    async def save_news(self, db: AsyncSession, items: list[dict]) -> int:
        """批量保存新闻到数据库（URL去重 + 标题模糊去重）"""
        # 加载最近标题缓存用于去重
        recent_raw = await self._load_recent_titles(db)
        recent_normalized = [self._normalize_title(t) for t in recent_raw]
        batch_normalized: list[str] = []  # 当前批次已保存的，用于批次内去重

        saved = 0
        for item in items:
            try:
                if await self.is_duplicate(db, item.get("url", "")):
                    continue

                title = item.get("title", "")
                if await self._is_title_duplicate(title, recent_normalized):
                    continue
                if await self._is_title_duplicate(title, batch_normalized):
                    continue

                news = News(
                    source_id=self.source.id if self.source else None,
                    source_code=self.source_code,
                    source_rank=self.source.rank if self.source else "C",
                    title=title[:256],
                    summary=item.get("summary", "")[:2000],
                    content=item.get("content", "")[:5000],
                    url=item.get("url", ""),
                    author=item.get("author", ""),
                    news_type=item.get("news_type"),
                    published_at=item.get("published_at"),
                )
                db.add(news)
                batch_normalized.append(self._normalize_title(title))
                saved += 1
            except Exception as e:
                logger.warning(f"保存新闻失败: {item.get('title', '')[:30]} - {e}")

        if saved > 0:
            await db.flush()
        return saved

    async def collect(self, db: AsyncSession) -> dict:
        """执行一次完整的采集流程"""
        await self.load_source(db)
        if self.source and not self.source.enabled:
            return {"source": self.source_code, "status": "disabled", "saved": 0}

        raw_items = await self.fetch()
        saved = await self.save_news(db, raw_items)
        return {
            "source": self.source_code,
            "status": "ok",
            "fetched": len(raw_items),
            "saved": saved,
            "new": saved,
        }
