"""公司匹配引擎 - 从新闻文本中识别相关A股公司"""

import re
import logging
from typing import Optional
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

logger = logging.getLogger(__name__)


class CompanyMatcher:
    """公司名称匹配器"""

    def __init__(self):
        self._companies: list[dict] = []
        self._loaded = False

    async def load(self, db: AsyncSession):
        """从数据库加载所有公司"""
        result = await db.execute(
            text("SELECT code, short_name, name, industry FROM companies ORDER BY LENGTH(short_name) DESC")
        )
        rows = result.fetchall()
        self._companies = [
            {"code": r[0], "short_name": r[1], "name": r[2], "industry": r[3]}
            for r in rows
        ]
        self._loaded = True
        logger.info(f"📚 已加载 {len(self._companies)} 家公司用于匹配")

    async def match(self, text_content: str, db: Optional[AsyncSession] = None) -> list[dict]:
        """从文本中匹配相关公司

        返回: [{"code": "300750", "short_name": "宁德时代", "confidence": 0.95}, ...]
        """
        if not self._loaded and db:
            await self.load(db)

        if not text_content or not self._companies:
            return []

        matched = []
        seen_codes = set()

        for c in self._companies:
            name = c["short_name"] or c["name"]
            if not name or name in seen_codes:
                continue

            # 公司简称出现在新闻文本中
            if name in text_content:
                # 置信度基于匹配精确度
                confidence = 0.9 if len(name) >= 4 else 0.7
                matched.append({
                    "code": c["code"],
                    "short_name": name,
                    "name": c["name"],
                    "industry": c["industry"],
                    "confidence": confidence,
                })
                seen_codes.add(name)

        return matched
