"""采集器包"""
from app.collectors.base import BaseCollector
from app.collectors.wallstreet_cn import WallstreetCNLiveCollector, WallstreetCNArticleCollector
from app.collectors.sse_szse import SZSEAnnouncementCollector, SSEAnnouncementCollector
from app.collectors.filter import is_finance_news, classify_news_type, extract_company_codes
