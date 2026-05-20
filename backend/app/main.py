"""见微知股 API 入口"""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from config import settings


@asynccontextmanager
async def lifespan(app: FastAPI):
    """应用生命周期"""
    # 启动时
    print(f"🚀 见微知股服务启动 - log_level={settings.log_level}")
    yield
    # 关闭时
    print("👋 见微知股服务关闭")


app = FastAPI(
    title="见微知股 API",
    description="A股上市公司新闻影响评分系统",
    version="0.1.0",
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


@app.get("/api/v1/health")
async def health():
    """健康检查"""
    return {"status": "ok", "version": "0.1.0"}


@app.get("/")
async def root():
    return {
        "name": "见微知股",
        "version": "0.1.0",
        "docs": "/docs",
    }
