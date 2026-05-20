"""见微知股 API 入口"""

import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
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
app.include_router(timeline_router)
app.include_router(companies_router)
app.include_router(search_router)

# 挂载前端静态文件（必须在API路由之后，但需要在根路由之前）
from fastapi.staticfiles import StaticFiles
import os
frontend_dist = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "frontend", "dist")
if os.path.exists(frontend_dist):
    app.mount("/", StaticFiles(directory=frontend_dist, html=True), name="frontend")
    logger.info(f"✅ 前端静态文件已挂载: {frontend_dist}")
    logger.info(f"   API 在 /api/v1/*  前端在 /")
else:
    logger.warning(f"⚠️ 前端构建目录不存在: {frontend_dist}")
    @app.get("/")
    async def root():
        return {
            "name": "见微知股",
            "version": "0.2.0",
            "docs": "/docs",
        }


@app.get("/api/v1/health")
async def health():
    """健康检查"""
    return {"status": "ok", "version": "0.1.0"}


@app.get("/api/v1/collectors/status")
async def collector_status():
    """采集器状态"""
    try:
        from app.collectors.scheduler import scheduler

        jobs = []
        for job in scheduler.get_jobs():
            jobs.append(
                {
                    "id": job.id,
                    "name": job.name,
                    "next_run": str(job.next_run_time) if job.next_run_time else None,
                    "interval": str(job.trigger.interval) if hasattr(job.trigger, "interval") else None,
                }
            )
        return {"status": "running" if scheduler.running else "stopped", "jobs": jobs}
    except Exception as e:
        return {"status": "error", "error": str(e)}


@app.get("/")
async def root():
    return {
        "name": "见微知股",
        "version": "0.1.0",
        "docs": "/docs",
    }
