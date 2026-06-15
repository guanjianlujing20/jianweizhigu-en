"""公司仪表盘 API"""
from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.database import get_db

router = APIRouter(prefix="/api/v1", tags=["companies"])


@router.get("/companies")
def list_companies(
    keyword: str = Query(""),
    industry: str = Query(""),
    limit: int = Query(20, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    where = []
    params = {"limit": limit, "offset": offset}
    if keyword:
        where.append("(c.short_name LIKE :kw OR c.code LIKE :kw OR c.name LIKE :kw)")
        params["kw"] = f"%{keyword}%"
    if industry:
        where.append("c.industry LIKE :ind")
        params["ind"] = f"%{industry}%"
    where_clause = " AND ".join(where) if where else "TRUE"

    rows = db.execute(
        text(f"""
            SELECT c.code, c.short_name, c.name, c.industry, c.market, c.main_business
            FROM companies c WHERE {where_clause}
            ORDER BY c.short_name ASC LIMIT :limit OFFSET :offset
        """),
        params,
    ).fetchall()

    total = db.execute(
        text(f"SELECT COUNT(*) FROM companies c WHERE {where_clause}"), params
    ).scalar()

    return {
        "items": [
            {
                "code": r[0], "short_name": r[1], "name": r[2],
                "industry": r[3], "market": r[4],
                "main_business": r[5][:100] + "..." if r[5] and len(r[5]) > 100 else r[5],
            } for r in rows
        ],
        "total": total, "limit": limit, "offset": offset,
    }


@router.get("/companies/{code}")
def get_company_detail(
    code: str,
    days: int = Query(7, ge=1, le=90),
    db: Session = Depends(get_db),
):
    company = db.execute(
        text("SELECT code, short_name, name, industry, main_business, company_intro, website, market, list_date FROM companies WHERE code = :code"),
        {"code": code},
    ).fetchone()
    if not company:
        raise HTTPException(status_code=404, detail=f"公司 {code} 未找到")

    scores = db.execute(
        text("""
            SELECT s.score, s.raw_score, s.reason, s.is_direct, s.decay_rate,
                   s.confidence, s.decay_type, s.created_at,
                   n.id, n.title, n.source_code, n.source_rank, n.published_at, n.url
            FROM scores s JOIN news n ON n.id = s.news_id
            WHERE s.company_id = (SELECT id FROM companies WHERE code = :code)
              AND n.published_at >= NOW() - (:days * INTERVAL '1 day')
            ORDER BY ABS(s.score * s.decay_rate) DESC LIMIT 50
        """),
        {"code": code, "days": days},
    ).fetchall()

    total_score = sum(s[0] * s[4] for s in scores) if scores else 0
    positive = sum(1 for s in scores if s[0] > 0)
    negative = sum(1 for s in scores if s[0] < 0)

    return {
        "company": {
            "code": company[0], "short_name": company[1], "name": company[2],
            "industry": company[3], "main_business": company[4],
            "intro": company[5][:300] if company[5] else None,
            "website": company[6], "market": company[7], "list_date": company[8],
        },
        "dashboard": {
            "total_news": len(scores), "total_score": round(total_score, 2),
            "positive_news": positive, "negative_news": negative,
        },
        "related_news": [
            {
                "title": s[9], "score": round(s[0], 2),
                "raw_score": round(s[1], 2) if s[1] is not None else None,
                "decay_rate": round(s[4], 3), "reason": s[2],
                "is_direct": s[3], "confidence": round(s[5], 2),
                "published_at": str(s[12]) if s[12] else None,
                "url": s[13],
            } for s in scores
        ],
    }
