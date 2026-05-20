#!/usr/bin/env python3
"""测试DeepSeek API连通性"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import json
from openai import OpenAI

from config import settings

print(f"模型: {settings.deepseek_model}")
print(f"Base URL: {settings.deepseek_base_url}")
print(f"API Key: {'已配置' if settings.deepseek_api_key else '未配置'}")

if not settings.deepseek_api_key:
    print("❌ 请先配置 DEEPSEEK_API_KEY")
    sys.exit(1)

client = OpenAI(
    api_key=settings.deepseek_api_key,
    base_url=settings.deepseek_base_url,
)

try:
    resp = client.chat.completions.create(
        model=settings.deepseek_model,
        messages=[
            {"role": "system", "content": "你是一个A股新闻分析专家。输出JSON。"},
            {"role": "user", "content": (
                '新闻：宁德时代发布第三代CTP电池技术，能量密度提升20%\n'
                '请分析这条新闻对相关A股公司的影响，输出JSON格式评分结果。'
            )},
        ],
        response_format={"type": "json_object"},
        temperature=0.1,
        max_tokens=500,
    )
    content = resp.choices[0].message.content
    print(f"\n✅ DeepSeek API 响应成功!")
    print(f"   耗时: {resp.usage.total_tokens} tokens")
    print(f"   响应: {json.dumps(json.loads(content), ensure_ascii=False, indent=2)}")
except Exception as e:
    print(f"\n❌ DeepSeek API 调用失败: {e}")
