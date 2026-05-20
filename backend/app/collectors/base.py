"""采集器基类"""

from abc import ABC, abstractmethod
from datetime import datetime
from typing import Optional
import logging

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.models.news import News, NewsSource

logger = logging.getLogger(__name__)


class BaseCollector(ABC):
    """采集器基类"""

    def __init__(self, source_code: str):
        self.source_code = source_code
        self.source: Optional[NewsSource] = None

    @abstractmethod
    async def fetch(self) -> list[dict]:
        """从信源获取原始新闻列表
        返回: [{"title": ..., "content": ..., "url": ..., "published_at": ..., ...}, ...]
        """
        ...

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

    async def save_news(self, db: AsyncSession, items: list[dict]) -> int:
        """批量保存新闻到数据库（去重）"""
        saved = 0
        for item in items:
            try:
                if await self.is_duplicate(db, item.get("url", "")):
                    continue

                news = News(
                    source_id=self.source.id if self.source else None,
                    source_code=self.source_code,
                    source_rank=self.source.rank if self.source else "C",
                    title=item.get("title", "")[:500],
                    summary=item.get("summary", "")[:2000],
                    content=item.get("content", "")[:5000],
                    url=item.get("url", ""),
                    author=item.get("author", ""),
                    news_type=item.get("news_type"),
                    published_at=item.get("published_at"),
                )
                db.add(news)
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
