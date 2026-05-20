"""新闻信息模型"""

from datetime import datetime
from sqlalchemy import String, Text, DateTime, Integer, Boolean, func
from sqlalchemy.orm import Mapped, mapped_column
from app.database import Base


class NewsSource(Base):
    """新闻信源配置"""

    __tablename__ = "news_sources"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(64), unique=True, comment="信源名称")
    code: Mapped[str] = mapped_column(String(32), unique=True, comment="信源代码（配置用）")
    rank: Mapped[str] = mapped_column(String(2), comment="信源等级: S/A/B/C")
    base_url: Mapped[str] = mapped_column(String(256), nullable=True, comment="基础URL")
    collector_type: Mapped[str] = mapped_column(String(32), comment="采集器类型: rest/rss/jsonp/post")
    enabled: Mapped[bool] = mapped_column(Boolean, default=True, comment="是否启用")
    collect_interval: Mapped[int] = mapped_column(Integer, default=300, comment="采集间隔（秒）")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    def __repr__(self):
        return f"<NewsSource {self.code} ({self.rank})>"


class News(Base):
    """已采集的新闻"""

    __tablename__ = "news"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    source_id: Mapped[int] = mapped_column(Integer, nullable=True, comment="信源ID")
    source_code: Mapped[str] = mapped_column(String(32), comment="信源代码")
    source_rank: Mapped[str] = mapped_column(String(2), comment="信源等级")
    title: Mapped[str] = mapped_column(String(256), comment="新闻标题")
    summary: Mapped[str] = mapped_column(Text, nullable=True, comment="摘要")
    content: Mapped[str] = mapped_column(Text, nullable=True, comment="正文（截取前2000字）")
    url: Mapped[str] = mapped_column(String(512), unique=True, comment="原始URL")
    author: Mapped[str] = mapped_column(String(64), nullable=True, comment="作者/来源")
    news_type: Mapped[str] = mapped_column(
        String(32), nullable=True, comment="新闻类型: policy/earnings/supply/lawsuit/industry/hr/rumor"
    )
    published_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=True, comment="原文发布时间"
    )
    collected_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), comment="采集时间"
    )
    is_scored: Mapped[bool] = mapped_column(Boolean, default=False, comment="是否已完成AI评分")
    is_filtered: Mapped[bool] = mapped_column(Boolean, default=False, comment="是否被过滤（非财经）")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    def __repr__(self):
        return f"<News {self.id} {self.title[:30]}>"
