"""全局搜索 API"""
from fastapi import APIRouter, Depends, Query
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.database import get_db

router = APIRouter(prefix="/api/v1", tags=["search"])


@router.get("/search")
def search(
    q: str = Query(..., min_length=1, max_length=100),
    limit: int = Query(20, ge=1, le=50),
    db: Session = Depends(get_db),
):
    kw = f"%{q}%"

    companies = db.execute(
        text("""
            SELECT code, short_name, name, industry, market
            FROM companies
            WHERE short_name LIKE :kw OR code LIKE :kw OR name LIKE :kw
            ORDER BY CASE WHEN code = :q2 THEN 0 WHEN short_name = :q2 THEN 1 ELSE 2 END, short_name ASC
            LIMIT 10
        """),
        {"kw": kw, "q2": q},
    ).fetchall()

    news_rows = db.execute(
        text("""
            SELECT n.id, n.title, n.summary, n.source_code, n.source_rank, n.news_type, n.published_at
            FROM news n WHERE n.title LIKE :kw OR n.content LIKE :kw
            ORDER BY n.published_at DESC NULLS LAST LIMIT :limit
        """),
        {"kw": kw, "limit": limit},
    ).fetchall()

    return {
        "query": q,
        "companies": [
            {"code": r[0], "short_name": r[1], "name": r[2], "industry": r[3], "market": r[4]}
            for r in companies
        ],
        "news": [
            {
                "id": r[0], "title": r[1], "summary": r[2],
                "source": {"code": r[3], "rank": r[4]},
                "news_type": r[5], "published_at": str(r[6]) if r[6] else None,
            } for r in news_rows
        ],
    }
