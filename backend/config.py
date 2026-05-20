"""见微知股 配置模块"""

from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    # 数据库
    database_url: str = "postgresql+asyncpg://jianweizhigu:jwzg_dev_2026@110.42.189.221:5432/jianweizhigu"
    database_url_sync: str = "postgresql+psycopg2://jianweizhigu:jwzg_dev_2026@110.42.189.221:5432/jianweizhigu"

    # Redis
    redis_url: str = "redis://110.42.189.221:6379/0"

    # DeepSeek AI
    deepseek_api_key: Optional[str] = None
    deepseek_model: str = "deepseek-v4-flash"
    deepseek_base_url: str = "https://api.deepseek.com"

    # 服务
    cors_origins: str = "*"
    log_level: str = "INFO"

    # 采集器配置
    collector_live_interval: int = 300       # 华尔街见闻快讯采集间隔（秒）
    collector_article_interval: int = 900    # 文章采集间隔（秒）
    collector_sse_interval: int = 600        # 上交所采集间隔（秒）
    collector_szse_interval: int = 600       # 深交所采集间隔（秒）

    # 衰减配置
    decay_short_hours: float = 24      # 短效新闻半衰期（小时）
    decay_medium_hours: float = 72     # 中效新闻半衰期（小时）
    decay_long_hours: float = 168      # 长效新闻半衰期（小时，7天）

    # 评分引擎
    score_batch_size: int = 5           # 每批次评分新闻数
    score_max_text_length: int = 2000   # 截取正文最大字数
    score_min_confidence: float = 0.3   # 最小置信度阈值

    # 知识图谱
    companies_csv_path: str = "../ashare_data_fetcher/output/ashare_full_profiles.csv"

    model_config = {"env_file": ".env", "env_file_encoding": "utf-8"}


settings = Settings()
