#!/usr/bin/env python3
"""测试 API 路由模块"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

print("测试 API 模块导入...")

try:
    from app.api.timeline import router as timeline_router
    from app.api.companies import router as companies_router
    from app.api.search import router as search_router
    print("✅ API 路由模块全部导入成功")
except Exception as e:
    print(f"❌ 导入失败: {e}")
    sys.exit(1)

try:
    from app.main import app
    routes = [r.path for r in app.routes if hasattr(r, "path")]
    print(f"\n📋 注册的路由:")
    for r in sorted(routes):
        print(f"  {r}")
except Exception as e:
    print(f"❌ FastAPI 导入失败: {e}")
