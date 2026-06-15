"""评分结果模型 - 新闻对公司的评分"""

from datetime import datetime
from sqlalchemy import String, Text, DateTime, Integer, Float, Boolean, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column
from app.database import Base


class Score(Base):
    """AI评分结果 - 每条新闻对每家公司的冲击评分"""

    __tablename__ = "scores"
    __table_args__ = (
        UniqueConstraint("news_id", "company_id", name="uq_scores_news_company"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    news_id: Mapped[int] = mapped_column(Integer, index=True, comment="关联新闻ID")
    company_id: Mapped[int] = mapped_column(Integer, index=True, comment="关联公司ID")
    score: Mapped[float] = mapped_column(Float, comment="评分值 -1 ~ +1")
    raw_score: Mapped[float] = mapped_column(Float, nullable=True, comment="原始评分（衰减前）")
    reason: Mapped[str] = mapped_column(Text, comment="评分原因（可解释性）")
    is_direct: Mapped[bool] = mapped_column(Boolean, default=True, comment="是否直接影响")
    confidence: Mapped[float] = mapped_column(Float, default=0.5, comment="置信度 0~1")
    decay_type: Mapped[str] = mapped_column(
        String(16), nullable=True, comment="衰减类型: short/medium/long"
    )
    decay_rate: Mapped[float] = mapped_column(Float, default=1.0, comment="当前衰减系数 0~1")
    last_decay_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=True, comment="上次衰减更新时间"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    def __repr__(self):
        return f"<Score news={self.news_id} company={self.company_id} score={self.score}>"
