"""见微知股 API 入口"""

import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from config import settings

# 配置日志
logging.basicConfig(
    level=getattr(logging, settings.log_level.upper(), logging.INFO),
    format="%(asctime)s [%(name)s] %(levelname)s: %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """应用生命周期"""
    logger.info("🚀 见微知股服务启动中...")

    # 运行数据库迁移
    try:
        from app.migrations import run_migrations
        run_migrations()
    except Exception as e:
        logger.warning(f"⚠️ 数据库迁移失败: {e}")

    # 启动采集调度器
    try:
        from app.collectors.scheduler import start as start_collectors
        start_collectors()
        logger.info("✅ 采集器+评分调度已启动")
    except Exception as e:
        logger.warning(f"⚠️ 调度启动失败: {e}")

    yield

    try:
        from app.collectors.scheduler import stop as stop_collectors
        stop_collectors()
    except Exception:
        pass
    logger.info("👋 见微知股服务关闭")


app = FastAPI(
    title="见微知股 API",
    description="A股上市公司新闻影响评分系统",
    version="0.2.0",
    lifespan=lifespan,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins.split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 注册路由
from app.api.timeline import router as timeline_router
from app.api.companies import router as companies_router
from app.api.search import router as search_router
from app.api.feedback import router as feedback_router
from app.api.daily import router as daily_router
app.include_router(timeline_router)
app.include_router(companies_router)
app.include_router(search_router)
app.include_router(feedback_router)
app.include_router(daily_router)

# 后端API路由
@app.get("/api/v1/health")
async def health():
    """健康检查"""
    return {"status": "ok", "version": "0.2.0"}

@app.get("/api/v1/collectors/status")
async def collector_status():
    """采集器状态"""
    try:
        from app.collectors.scheduler import scheduler
        jobs = []
        for job in scheduler.get_jobs():
            jobs.append({
                "id": job.id,
                "name": job.name,
                "next_run": str(job.next_run_time) if job.next_run_time else None,
                "interval": str(job.trigger.interval) if hasattr(job.trigger, "interval") else None,
            })
        return {"status": "running" if scheduler.running else "stopped", "jobs": jobs}
    except Exception as e:
        return {"status": "error", "error": str(e)}

# 前端SPA托管 - 注意: 必须放在所有API路由之后
# 所有非API路径都返回 index.html
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, Response
import os

FRONTEND_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "frontend", "dist")
if os.path.exists(FRONTEND_DIR):
    # 静态资源（JS/CSS）走 /assets/
    app.mount("/assets", StaticFiles(directory=os.path.join(FRONTEND_DIR, "assets")), name="assets")

    # SPA catch-all: 所有非API路径返回 index.html
    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API route not found")
        file_path = os.path.join(FRONTEND_DIR, full_path)
        if os.path.isfile(file_path):
            return FileResponse(file_path)
        return FileResponse(os.path.join(FRONTEND_DIR, "index.html"))

    @app.head("/{full_path:path}")
    async def serve_frontend_head(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API route not found")
        return Response(status_code=200)
else:
    logger.warning(f"⚠️ 前端构建目录不存在: {FRONTEND_DIR}")
