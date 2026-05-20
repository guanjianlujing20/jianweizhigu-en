"""全局搜索 API - 跨新闻和公司搜索"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text

from app.database import get_db

router = APIRouter(prefix="/api/v1", tags=["search"])


@router.get("/search")
async def search(
    q: str = Query(..., min_length=1, max_length=100, description="搜索关键词"),
    limit: int = Query(20, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
):
    """全局搜索 - 同时搜索公司和新闻"""
    keyword = f"%{q}%"

    # 搜索公司
    companies = await db.execute(
        text("""
            SELECT code, short_name, name, industry, market
            FROM companies
            WHERE short_name LIKE :kw OR code LIKE :kw OR name LIKE :kw
            ORDER BY
                CASE
                    WHEN code = :q2 THEN 0
                    WHEN short_name = :q2 THEN 1
                    ELSE 2
                END,
                short_name ASC
            LIMIT 10
        """),
        {"kw": keyword, "q2": q},
    )
    company_rows = companies.fetchall()

    # 搜索新闻
    news_items = await db.execute(
        text("""
            SELECT n.id, n.title, n.summary, n.source_code, n.source_rank,
                   n.news_type, n.published_at
            FROM news n
            WHERE n.title LIKE :kw OR n.content LIKE :kw
            ORDER BY n.published_at DESC NULLS LAST
            LIMIT :limit
        """),
        {"kw": keyword, "limit": limit},
    )
    news_rows = news_items.fetchall()

    return {
        "query": q,
        "companies": [
            {
                "code": r[0],
                "short_name": r[1],
                "name": r[2],
                "industry": r[3],
                "market": r[4],
            }
            for r in company_rows
        ],
        "news": [
            {
                "id": r[0],
                "title": r[1],
                "summary": r[2],
                "source": {"code": r[3], "rank": r[4]},
                "news_type": r[5],
                "published_at": str(r[6]) if r[6] else None,
            }
            for r in news_rows
        ],
        "total_companies": len(company_rows),
        "total_news": len(news_rows),
    }
