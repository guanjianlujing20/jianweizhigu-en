"""公司仪表盘 API - 公司详情 + 相关新闻 + 评分聚合"""

from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text

from app.database import get_db

router = APIRouter(prefix="/api/v1", tags=["companies"])


@router.get("/companies")
async def list_companies(
    keyword: str = Query("", description="搜索公司简称/代码"),
    industry: str = Query("", description="行业过滤"),
    limit: int = Query(20, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
):
    """公司列表"""
    where = []
    params = {"limit": limit, "offset": offset}

    if keyword:
        where.append("(c.short_name LIKE :kw OR c.code LIKE :kw OR c.name LIKE :kw)")
        params["kw"] = f"%{keyword}%"
    if industry:
        where.append("c.industry LIKE :ind")
        params["ind"] = f"%{industry}%"

    where_clause = " AND ".join(where) if where else "TRUE"

    result = await db.execute(
        text(f"""
            SELECT c.code, c.short_name, c.name, c.industry, c.market,
                   c.main_business
            FROM companies c
            WHERE {where_clause}
            ORDER BY c.short_name ASC
            LIMIT :limit OFFSET :offset
        """),
        params,
    )
    rows = result.fetchall()

    total = (
        await db.execute(text(f"SELECT COUNT(*) FROM companies c WHERE {where_clause}"), params)
    ).scalar()

    items = [
        {
            "code": r[0],
            "short_name": r[1],
            "name": r[2],
            "industry": r[3],
            "market": r[4],
            "main_business": r[5][:100] + "..." if r[5] and len(r[5]) > 100 else r[5],
        }
        for r in rows
    ]

    return {"items": items, "total": total, "limit": limit, "offset": offset}


@router.get("/companies/{code}")
async def get_company_detail(
    code: str,
    days: int = Query(7, ge=1, le=90, description="回溯天数"),
    db: AsyncSession = Depends(get_db),
):
    """公司仪表盘 - 详情 + 相关新闻 + 评分聚合"""
    # 公司基本信息
    company = await db.execute(
        text("""
            SELECT code, short_name, name, industry, main_business,
                   company_intro, website, market, list_date
            FROM companies WHERE code = :code
        """),
        {"code": code},
    )
    company_row = company.fetchone()
    if not company_row:
        raise HTTPException(status_code=404, detail=f"公司 {code} 未找到")

    # 最近 N 天的相关评分（按时间衰减后排序）
    scores = await db.execute(
        text("""
            SELECT s.score, s.raw_score, s.reason, s.is_direct, s.decay_rate,
                   s.confidence, s.decay_type, s.created_at,
                   n.id as news_id, n.title, n.source_code, n.source_rank,
                   n.published_at
            FROM scores s
            JOIN news n ON n.id = s.news_id
            WHERE s.company_id = (SELECT id FROM companies WHERE code = :code)
              AND n.published_at >= NOW() - INTERVAL ':days days'
            ORDER BY ABS(s.score * s.decay_rate) DESC
            LIMIT 50
        """),
        {"code": code, "days": days},
    )
    score_rows = scores.fetchall()

    # 聚合评分
    total_score = sum(s[0] * s[4] for s in score_rows) if score_rows else 0
    positive = sum(1 for s in score_rows if s[0] > 0)
    negative = sum(1 for s in score_rows if s[0] < 0)

    related_news = [
        {
            "news_id": s[8],
            "title": s[9],
            "source": f"{s[10]} ({s[11]})",
            "published_at": str(s[12]) if s[12] else None,
            "score": round(s[0], 2),
            "raw_score": round(s[1], 2),
            "decay_rate": round(s[4], 3),
            "reason": s[2],
            "is_direct": s[3],
            "confidence": round(s[5], 2),
        }
        for s in score_rows
    ]

    return {
        "company": {
            "code": company_row[0],
            "short_name": company_row[1],
            "name": company_row[2],
            "industry": company_row[3],
            "main_business": company_row[4],
            "intro": company_row[5][:300] if company_row[5] else None,
            "website": company_row[6],
            "market": company_row[7],
            "list_date": company_row[8],
        },
        "dashboard": {
            "total_news": len(score_rows),
            "total_score": round(total_score, 2),
            "positive_news": positive,
            "negative_news": negative,
            "lookback_days": days,
        },
        "related_news": related_news,
    }
