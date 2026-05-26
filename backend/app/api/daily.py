"""日报 API — 每日新闻冲击波综述"""
from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.database import get_db
from datetime import date

router = APIRouter(prefix="/api/v1", tags=["daily"])


@router.get("/daily")
def get_daily_summary(db: Session = Depends(get_db)):
    today = date.today()

    # 今日新闻总数
    total_news = db.execute(
        text("SELECT COUNT(*) FROM news WHERE collected_at::date = :today"),
        {"today": today},
    ).scalar() or 0

    # 今日评分总数
    total_scores = db.execute(
        text("SELECT COUNT(*) FROM scores s JOIN news n ON n.id = s.news_id WHERE n.collected_at::date = :today"),
        {"today": today},
    ).scalar() or 0

    # 评分统计
    stats = db.execute(
        text("""
            SELECT
                COUNT(*) FILTER (WHERE s.score > 0) AS positive,
                COUNT(*) FILTER (WHERE s.score < 0) AS negative,
                COALESCE(AVG(s.score), 0) AS avg_score
            FROM scores s
            JOIN news n ON n.id = s.news_id
            WHERE n.collected_at::date = :today
        """),
        {"today": today},
    ).fetchone()

    # 受影响最大的公司 Top 10
    top_companies = db.execute(
        text("""
            SELECT c.code, c.short_name, c.industry,
                   COUNT(*) as hit_count,
                   SUM(s.score) as total_impact,
                   COUNT(*) FILTER (WHERE s.score > 0) as positive,
                   COUNT(*) FILTER (WHERE s.score < 0) as negative
            FROM scores s
            JOIN companies c ON c.id = s.company_id
            JOIN news n ON n.id = s.news_id
            WHERE n.collected_at::date = :today
            GROUP BY c.code, c.short_name, c.industry
            ORDER BY SUM(ABS(s.score)) DESC
            LIMIT 10
        """),
        {"today": today},
    ).fetchall()

    # 今日最重磅新闻 Top 10
    top_news = db.execute(
        text("""
            SELECT n.id, n.title, n.source_code, n.source_rank,
                   n.published_at, n.url, n.market_insight,
                   COUNT(s.id) as impact_count,
                   SUM(ABS(s.score)) as total_power
            FROM news n
            JOIN scores s ON s.news_id = n.id
            WHERE n.collected_at::date = :today
            GROUP BY n.id, n.title, n.source_code, n.source_rank, n.published_at, n.url, n.market_insight
            ORDER BY SUM(ABS(s.score)) DESC
            LIMIT 10
        """),
        {"today": today},
    ).fetchall()

    # 监控公司数
    total_companies = db.execute(text("SELECT COUNT(*) FROM companies")).scalar() or 0

    return {
        "date": str(today),
        "total_news": total_news,
        "total_scores": total_scores,
        "total_companies": total_companies,
        "positive": stats[0] or 0,
        "negative": stats[1] or 0,
        "avg_score": round(float(stats[2]), 3),
        "sentiment_label": "偏正面" if (stats[2] or 0) > 0.05 else "偏负面" if (stats[2] or 0) < -0.05 else "中性",
        "top_news": [
            {
                "id": n[0], "title": n[1], "source_code": n[2], "source_rank": n[3],
                "published_at": str(n[4]) if n[4] else None,
                "url": n[5] or "",
                "market_insight": n[6] or "",
                "impact_count": n[7], "total_power": round(float(n[8]), 2),
            }
            for n in top_news
        ],
        "top_companies": [
            {
                "code": c[0], "short_name": c[1], "industry": c[2],
                "hit_count": c[3], "total_impact": round(float(c[4]), 2),
                "positive": c[5], "negative": c[6],
            }
            for c in top_companies
        ],
    }
