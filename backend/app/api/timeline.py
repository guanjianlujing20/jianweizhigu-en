"""炸弹时间线 API - 新闻列表 + 受影响公司排名"""

from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text

from app.database import get_db

router = APIRouter(prefix="/api/v1", tags=["timeline"])


@router.get("/timeline")
async def get_timeline(
    source: str = Query("", description="信源代码过滤"),
    news_type: str = Query("", description="新闻类型过滤"),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
):
    """炸弹时间线 - 获取新闻列表，按发布时间倒序"""
    where = ["n.is_scored = TRUE"]
    params = {"limit": limit, "offset": offset}

    if source:
        where.append("n.source_code = :source")
        params["source"] = source
    if news_type:
        where.append("n.news_type = :news_type")
        params["news_type"] = news_type

    where_clause = " AND ".join(where)

    # 查询新闻列表
    sql = f"""
        SELECT n.id, n.title, n.summary, n.source_code, n.source_rank,
               n.news_type, n.published_at, n.collected_at, n.author
        FROM news n
        WHERE {where_clause}
        ORDER BY n.published_at DESC NULLS LAST, n.id DESC
        LIMIT :limit OFFSET :offset
    """
    result = await db.execute(text(sql), params)
    news_list = result.fetchall()

    # 查询总数
    count_sql = f"SELECT COUNT(*) FROM news n WHERE {where_clause}"
    total = (await db.execute(text(count_sql), params)).scalar()

    items = []
    for row in news_list:
        news_id = row[0]

        # 查询每条新闻的评分 Top 5
        scores = await db.execute(
            text("""
                SELECT s.score, s.raw_score, s.reason, s.is_direct, s.decay_rate, s.confidence,
                       c.code, c.short_name, c.industry
                FROM scores s
                JOIN companies c ON c.id = s.company_id
                WHERE s.news_id = :nid
                ORDER BY ABS(s.score) DESC
                LIMIT 5
            """),
            {"nid": news_id},
        )
        score_rows = scores.fetchall()

        top_companies = [
            {
                "code": s[6],
                "short_name": s[7],
                "industry": s[8],
                "score": round(s[0], 2),
                "raw_score": round(s[1], 2) if s[1] else None,
                "reason": s[2],
                "is_direct": s[3],
                "decay_rate": round(s[4], 3),
                "confidence": round(s[5], 2),
            }
            for s in score_rows
        ]

        items.append({
            "id": news_id,
            "title": row[1],
            "summary": row[2],
            "source": {"code": row[3], "rank": row[4]},
            "news_type": row[5],
            "published_at": str(row[6]) if row[6] else None,
            "collected_at": str(row[7]) if row[7] else None,
            "author": row[8],
            "top_companies": top_companies,
            "impact_count": len(score_rows),
        })

    return {
        "items": items,
        "total": total,
        "limit": limit,
        "offset": offset,
    }
