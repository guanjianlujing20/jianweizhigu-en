"""数据库连接 - 同步连接（生产环境用）"""

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase
from sqlalchemy.pool import NullPool
from config import settings

# 同步引擎（生产使用）
sync_engine = create_engine(
    settings.database_url_sync,
    pool_pre_ping=True,
    pool_size=5,
    max_overflow=10,
)

SyncSession = sessionmaker(bind=sync_engine)


class Base(DeclarativeBase):
    pass


def get_db():
    """同步数据库会话（FastAPI 依赖注入用）"""
    db = SyncSession()
    try:
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()
