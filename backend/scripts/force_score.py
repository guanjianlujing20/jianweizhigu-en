#!/usr/bin/env python3
"""强制评分 — 使用同步数据库连接"""
import json
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

DB = "postgresql+psycopg2://jianweizhigu:jwzg_dev_2026@127.0.0.1:5432/jianweizhigu"
import openai
openai.api_key = os.environ.get("DEEPSEEK_API_KEY", open("/root/jianweizhigu/backend/.env").read().split("DEEPSEEK_API_KEY=")[1].split("\n")[0])

from openai import OpenAI
from sqlalchemy import create_engine, text

engine = create_engine(DB, pool_pre_ping=True)
client = OpenAI(api_key=openai.api_key, base_url="https://api.deepseek.com")


def safe_score(value):
    try:
        return max(-1.0, min(1.0, float(value)))
    except (TypeError, ValueError):
        return None


def safe_bool(value):
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return bool(value)
    if isinstance(value, str):
        normalized = value.strip().lower()
        if normalized in {"true", "1", "yes", "y", "是", "直接"}:
            return True
        if normalized in {"false", "0", "no", "n", "否", "间接"}:
            return False
    return True

print(f"🔑 AI Key: {'已配置' if client.api_key else '未配置'}")

while True:
    rows = engine.execute(text("SELECT id, title, content FROM news WHERE is_scored = FALSE AND is_filtered = FALSE ORDER BY id LIMIT 5")).fetchall()
    if not rows:
        print("✅ 全部新闻已评分")
        break

    for row in rows:
        nid, title, content = row[0], row[1] or "", row[2] or ""
        txt = f"{title} {content}"[:2000]

        try:
            resp = client.chat.completions.create(
                model="deepseek-v4-flash",
                messages=[{"role": "system", "content": "你是一个A股新闻分析专家。分析新闻对相关公司的影响(-1~+1)。输出JSON格式：{\"impacts\":[{\"code\":\"300750\",\"score\":-0.8,\"reason\":\"原因\",\"is_direct\":true}]}"},
                          {"role": "user", "content": f"新闻：{txt}\n从以下A股公司中找出受影响的，输出评分。公司列表用stock代码表示。返回JSON。"}],
                response_format={"type": "json_object"},
                temperature=0.1, max_tokens=500,
            )
            data = json.loads(resp.choices[0].message.content)
        except Exception as e:
            print(f"  ❌ #{nid} DeepSeek失败: {str(e)[:60]}")
            engine.execute(text("UPDATE news SET is_scored = TRUE WHERE id = :id"), {"id": nid})
            continue

        impacts = data.get("impacts", []) if isinstance(data, dict) else data
        saved = 0

        for imp in impacts:
            if not isinstance(imp, dict):
                continue
            code = imp.get("code", "")
            score = safe_score(imp.get("score"))
            if score is None:
                continue
            reason = imp.get("reason", "")[:300]
            direct = safe_bool(imp.get("is_direct", True))

            com = engine.execute(text("SELECT id FROM companies WHERE code = :code"), {"code": code}).fetchone()
            if not com:
                continue
            engine.execute(text("INSERT INTO scores (news_id, company_id, score, raw_score, reason, is_direct, decay_rate) VALUES (:nid, :cid, :score, :score, :reason, :direct, 1.0)"), {
                "nid": nid, "cid": com[0], "score": score, "reason": reason, "direct": direct,
            })
            saved += 1

        engine.execute(text("UPDATE news SET is_scored = TRUE WHERE id = :id"), {"id": nid})
        print(f"  ✅ #{nid}: 匹配{len(impacts)}家, 评分{saved}条")

print("🎯 评分完成")
