"""公司信息模型 - A股上市公司知识图谱"""

from datetime import datetime
from sqlalchemy import String, Text, DateTime, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


class Company(Base):
    """A股上市公司"""

    __tablename__ = "companies"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(6), unique=True, index=True, comment="股票代码")
    name: Mapped[str] = mapped_column(String(256), comment="公司全称")
    short_name: Mapped[str] = mapped_column(String(64), index=True, comment="股票简称")
    industry: Mapped[str] = mapped_column(String(128), comment="所属行业")
    main_business: Mapped[str] = mapped_column(Text, nullable=True, comment="主营业务")
    business_scope: Mapped[str] = mapped_column(Text, nullable=True, comment="经营范围")
    company_intro: Mapped[str] = mapped_column(Text, nullable=True, comment="公司简介")
    website: Mapped[str] = mapped_column(String(512), nullable=True, comment="公司网站")
    legal_rep: Mapped[str] = mapped_column(String(64), nullable=True, comment="法定代表人")
    registered_capital: Mapped[str] = mapped_column(String(64), nullable=True, comment="注册资本")
    establish_date: Mapped[str] = mapped_column(String(16), nullable=True, comment="成立日期")
    list_date: Mapped[str] = mapped_column(String(16), nullable=True, comment="上市日期")
    market: Mapped[str] = mapped_column(String(64), nullable=True, comment="上市板块")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), comment="创建时间"
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), comment="更新时间"
    )

    def __repr__(self):
        return f"<Company {self.code} {self.short_name}>"
