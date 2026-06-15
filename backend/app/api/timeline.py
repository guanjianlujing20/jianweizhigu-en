"""炸弹时间线 API"""
from fastapi import APIRouter, Depends, Query
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.database import get_db

router = APIRouter(prefix="/api/v1", tags=["timeline"])


@router.get("/timeline")
def get_timeline(
    source: str = Query(""),
    news_type: str = Query(""),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    where = ["n.is_scored = TRUE"]
    params = {"limit": limit, "offset": offset}
    if source:
        if source == "wallstreetcn":
            where.append("n.source_code IN ('wallstreetcn_live', 'wallstreetcn_article')")
        else:
            where.append("n.source_code = :source")
            params["source"] = source
    if news_type:
        where.append("n.news_type = :news_type")
        params["news_type"] = news_type
    where_clause = " AND ".join(where)

    rows = db.execute(
        text(f"""
            SELECT n.id, n.title, n.summary, n.source_code, n.source_rank,
                   n.news_type, n.published_at, n.collected_at, n.author, n.url,
                   n.market_insight
            FROM news n WHERE {where_clause}
            ORDER BY n.published_at DESC NULLS LAST, n.id DESC
            LIMIT :limit OFFSET :offset
        """),
        params,
    ).fetchall()

    total = db.execute(
        text(f"SELECT COUNT(*) FROM news n WHERE {where_clause}"), params
    ).scalar()

    items = []
    for row in rows:
        scores = db.execute(
            text("""
                SELECT s.score, s.raw_score, s.reason, s.is_direct, s.decay_rate, s.confidence,
                       c.code, c.short_name, c.industry,
                       COUNT(*) OVER() AS impact_count
                FROM scores s JOIN companies c ON c.id = s.company_id
                WHERE s.news_id = :nid
                ORDER BY ABS(s.score) DESC LIMIT 5
            """),
            {"nid": row[0]},
        ).fetchall()
        impact_count = scores[0][9] if scores else 0

        items.append({
            "id": row[0],
            "title": row[1],
            "summary": row[2],
            "source": {"code": row[3], "rank": row[4]},
            "news_type": row[5],
            "published_at": str(row[6]) if row[6] else None,
            "collected_at": str(row[7]) if row[7] else None,
            "author": row[8],
            "url": row[9],
            "market_insight": row[10] or "",
            "top_companies": [
                {
                    "code": s[6], "short_name": s[7], "industry": s[8],
                    "score": round(s[0], 2),
                    "raw_score": round(s[1], 2) if s[1] is not None else None,
                    "reason": s[2], "is_direct": s[3],
                    "decay_rate": round(s[4], 3), "confidence": round(s[5], 2),
                } for s in scores
            ],
            "impact_count": impact_count,
        })

    return {"items": items, "total": total, "limit": limit, "offset": offset}
