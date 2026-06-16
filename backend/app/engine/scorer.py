"""DeepSeek AI评分引擎

两阶段：
1. 新闻解析 - 提取实体、分类、情绪
2. 定向评分 - 对每条新闻-公司对打分 (-1 ~ +1)
"""

import json
import logging
import math
from datetime import datetime, timezone
from typing import Optional
from openai import AsyncOpenAI
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from app.engine.matcher import CompanyMatcher

logger = logging.getLogger(__name__)

# 纯盘面回顾/马后炮新闻 — 只描述当前盘面涨跌，无新增信息量，对股市无影响
_MARKET_RECAP_PATTERNS = [
    "整点回顾", "盘后回顾", "收盘回顾", "午间回顾",
    "午评", "收评", "盘面速递", "盘面综述",
    "A股收", "A股午", "早盘回顾",
    "X股收盘", "X股午盘",
]


def _is_market_recap(title: str, content: str) -> bool:
    """检测是否为纯盘面回顾类新闻（马后炮，无影响）"""
    text = (title + " " + (content or "")[:200])
    for p in _MARKET_RECAP_PATTERNS:
        if p in text:
            # 进一步确认：内容主要是描述涨跌幅数字
            if any(kw in text for kw in ["跌超", "涨超", "翻绿", "翻红", "震荡", "下行"]):
                return True
    return False


def _safe_score(value) -> float | None:
    """评分必须是有限数字；无效值跳过该 impact。"""
    try:
        score = float(value)
    except (TypeError, ValueError):
        return None
    if not math.isfinite(score):
        return None
    return max(-1.0, min(1.0, score))


def _safe_confidence(value, default: float = 0.7) -> float:
    try:
        confidence = float(value)
    except (TypeError, ValueError):
        return default
    if not math.isfinite(confidence):
        return default
    return max(0.0, min(1.0, confidence))


def _safe_bool(value, default: bool = True) -> bool:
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
    return default


# Few-shot 示例
FEW_SHOT_EXAMPLES = [
    {
        "role": "user",
        "content": (
            '新闻：特斯拉砍单宁德时代，供应商通知将减少电池采购量\n'
            '请分析这条新闻对以下公司的影响，用JSON格式输出评分结果。'
        ),
    },
    {
        "role": "assistant",
        "content": (
            '{\n'
            '  "news_type": "announcement",\n'
            '  "sentiment": "negative",\n'
            '  "summary": "特斯拉通知宁德时代将减少电池采购量",\n'
            '  "impacts": [\n'
            '    {"code": "300750", "score": -0.85, "reason": "被大客户砍单，直接影响营收和产能利用率", "is_direct": true},\n'
            '    {"code": "300014", "score": 0.30, "reason": "竞争对手可能承接特斯拉订单转移", "is_direct": false},\n'
            '    {"code": "002460", "score": -0.15, "reason": "上游锂资源需求间接减少", "is_direct": false}\n'
            '  ]\n'
            '}'
        ),
    },
    {
        "role": "user",
        "content": (
            '新闻：贵州茅台2025年净利润同比增长15%，拟10派300元\n'
            '请分析这条新闻对以下公司的影响，用JSON格式输出评分结果。'
        ),
    },
    {
        "role": "assistant",
        "content": (
            '{\n'
            '  "news_type": "earnings",\n'
            '  "sentiment": "positive",\n'
            '  "summary": "茅台净利润增长15%，大额分红",\n'
            '  "impacts": [\n'
            '    {"code": "600519", "score": 0.70, "reason": "业绩超预期+高分红，直接利好", "is_direct": true},\n'
            '    {"code": "000858", "score": 0.25, "reason": "白酒龙头业绩提振行业信心，间接利好", "is_direct": false}\n'
            '  ]\n'
            '}'
        ),
    },
]


class ScoringEngine:
    """AI评分引擎"""

    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or settings.deepseek_api_key
        self.client = None
        self.matcher = CompanyMatcher()
        self._model = settings.deepseek_model
        self._base_url = settings.deepseek_base_url

    async def _ensure_client(self):
        if not self.client and self.api_key:
            self.client = AsyncOpenAI(
                api_key=self.api_key,
                base_url=self._base_url,
            )

    def is_ready(self) -> bool:
        """引擎是否可用"""
        return bool(self.api_key)

    async def _parse_news(self, title: str, content: str) -> dict:
        """阶段1: 解析新闻"""
        if not self.client:
            return {"entities": [], "news_type": "announcement", "sentiment": "neutral", "summary": title}

        text_input = f"标题：{title}\n正文：{(content or title)[:2000]}"

        messages = [
            {"role": "system", "content": (
                "你是一个A股市场分析专家。分析以下新闻，输出JSON格式：\n"
                "{\n"
                '  "news_type": "policy|earnings|geopolitics|lawsuit|industry|announcement|hr",\n'
                '  "sentiment": "positive|negative|neutral",\n'
                '  "summary": "新闻摘要，2-3句话，80字以内。不要只复述标题，要概括事件主体、动作、影响范围。",\n'
                '  "market_insight": "AI点评，80-160字。说明直接利好/利空的公司或行业，解释影响路径、确定性和可能受益的供应商/上下游；如果没有A股公司直接参与，明确说明。"\n'
                "}"
            )},
            {"role": "user", "content": text_input},
        ]

        try:
            resp = await self.client.chat.completions.create(
                model=self._model,
                messages=messages,
                response_format={"type": "json_object"},
                temperature=0.1,
                max_tokens=700,
            )
            data = json.loads(resp.choices[0].message.content)
            return {
                "news_type": data.get("news_type", "announcement"),
                "sentiment": data.get("sentiment", "neutral"),
                "summary": data.get("summary", title[:20]),
                "market_insight": data.get("market_insight", ""),
            }
        except Exception as e:
            logger.warning(f"新闻解析失败: {e}")
            return {"news_type": "announcement", "sentiment": "neutral", "summary": title[:20], "market_insight": ""}

    async def _score_companies(
        self,
        title: str,
        content: str,
        news_type: str,
        matched_companies: list[dict],
    ) -> list[dict]:
        """阶段2: 对匹配到的公司评分"""
        if not self.client or not matched_companies:
            return []

        # 构建公司列表字符串
        company_list = "\n".join(
            [f'{c["code"]}: {c["short_name"]} ({c["industry"]})' for c in matched_companies]
        )

        text_input = f"标题：{title}\n正文：{(content or title)[:2000]}\n\n相关公司：\n{company_list}"

        # 构建 few-shot 示例
        messages = [
            {"role": "system", "content": (
                "你是A股新闻影响评分专家。分析新闻对每家公司的影响，输出JSON。\n"
                "评分规则：\n"
                "- +1.0: 重大利好\n"
                "- +0.5: 一般利好\n"
                "- 0.0: 无明显影响（包括纯盘面回顾/行情播报/整点回顾等马后炮新闻）\n"
                "- -0.5: 一般利空\n"
                "- -1.0: 重大利空\n"
                "重要：如果新闻只是描述当前盘面涨跌（如\"X股跌超1%\"、\"板块震荡\"等），没有新的事件或政策信息，全部评0.0。\n"
                "输出格式：{\"impacts\": [{\"code\": \"300750\", \"score\": -0.85, \"reason\": \"原因\", \"is_direct\": true}]}"
            )},
        ]

        # 加 few-shot 示例
        for ex in FEW_SHOT_EXAMPLES:
            messages.append(ex)

        messages.append({"role": "user", "content": text_input})

        try:
            resp = await self.client.chat.completions.create(
                model=self._model,
                messages=messages,
                response_format={"type": "json_object"},
                temperature=0.1,
                max_tokens=1000,
            )
            data = json.loads(resp.choices[0].message.content)

            # 兼容两种输出格式：顶层数组 或 impacts 字段
            scores = data if isinstance(data, list) else data.get("impacts", [])
            if not isinstance(scores, list):
                return []

            # 过滤掉在匹配列表之外的公司，并按公司去重。模型偶尔会对同一家公司
            # 输出多条评分，保留绝对影响更强的一条。
            valid_codes = {c["code"] for c in matched_companies}
            deduped: dict[str, dict] = {}
            for s in scores:
                if not isinstance(s, dict):
                    continue
                code = str(s.get("code", "")).strip()
                if code not in valid_codes:
                    continue
                score = _safe_score(s.get("score"))
                if score is None:
                    logger.warning("跳过无效评分 impact: code=%s score=%r", code, s.get("score"))
                    continue
                normalized = {
                    "code": code,
                    "score": score,
                    "reason": str(s.get("reason") or "")[:500],
                    "is_direct": _safe_bool(s.get("is_direct", True)),
                    "confidence": _safe_confidence(s.get("confidence", 0.7)),
                }
                score_val = abs(score)
                prev = deduped.get(code)
                prev_score = abs(prev["score"]) if prev else -1.0
                if prev is None or score_val > prev_score:
                    deduped[code] = normalized
            return list(deduped.values())

        except Exception as e:
            logger.warning(f"评分失败: {e}")
            return []

    async def score_news(
        self,
        db: AsyncSession,
        news_id: int,
        title: str,
        content: str,
    ) -> int:
        """对一条新闻执行完整评分流程

        返回: 评分的公司数量
        """
        if not self.is_ready():
            logger.warning("⚠️ DeepSeek API Key 未配置，跳过AI评分")
            return 0

        await self._ensure_client()

        # 0. 检测盘面回顾类新闻（马后炮，直接跳过评分）
        if _is_market_recap(title, content):
            logger.info(f"  ⏭️ 新闻 #{news_id}: 盘面回顾/马后炮，跳过评分")
            await db.execute(
                text("UPDATE news SET is_scored = TRUE WHERE id = :nid"),
                {"nid": news_id},
            )
            return 0

        # 1. 匹配相关公司
        matched = await self.matcher.match(f"{title} {content}", db)

        # 1b. 扩展同行业竞对
        try:
            matched = await self.matcher.expand_with_competitors(matched, db, max_per_industry=3)
        except Exception as e:
            logger.warning(f"  新闻 #{news_id}: 竞对扩展失败: {e}")

        # 2. AI解析（市场洞察 + 摘要）
        parsed = await self._parse_news(title, content)
        summary = str(parsed.get("summary") or "")[:300]
        market_insight = parsed.get("market_insight", "")

        if not matched:
            logger.info(f"  新闻 #{news_id}: 未匹配到公司，跳过")
            # 仍然保存 market_insight
            await db.execute(
                text("""
                    UPDATE news
                    SET is_scored = TRUE,
                        summary = COALESCE(NULLIF(:summary, ''), summary),
                        market_insight = :mi
                    WHERE id = :nid
                """),
                {"summary": summary, "mi": market_insight[:500], "nid": news_id},
            )
            return 0

        # 3. AI评分
        scores = await self._score_companies(title, content, "industry", matched)
        if not scores:
            logger.info(f"  新闻 #{news_id}: AI评分返回空")
            await db.execute(
                text("""
                    UPDATE news
                    SET is_scored = TRUE,
                        summary = COALESCE(NULLIF(:summary, ''), summary),
                        market_insight = :mi
                    WHERE id = :nid
                """),
                {"summary": summary, "mi": market_insight[:500], "nid": news_id},
            )
            return 0

        # 4. 入库
        now = datetime.now(timezone.utc)
        saved = 0
        for s in scores:
            if not isinstance(s, dict):
                continue
            score_val = _safe_score(s.get("score"))
            if score_val is None:
                logger.warning("  新闻 #%s: 跳过无效评分 impact: %r", news_id, s)
                continue
            company_code = str(s.get("code", "")).strip()
            reason = str(s.get("reason") or "")[:500]
            is_direct = _safe_bool(s.get("is_direct", True))
            confidence = _safe_confidence(s.get("confidence", 0.7))

            # 找 company_id
            company = await db.execute(
                text("SELECT id FROM companies WHERE code = :code"),
                {"code": company_code},
            )
            company_row = company.fetchone()
            if not company_row:
                continue

            # 确定衰减类型
            decay_type = "short"  # 短效默认
            if abs(score_val) >= 0.7:
                decay_type = "long"  # 重大消息长期影响
            elif abs(score_val) >= 0.3:
                decay_type = "medium"

            result = await db.execute(
                text("""
                    INSERT INTO scores (news_id, company_id, score, raw_score, reason, is_direct, confidence, decay_type, decay_rate, created_at, updated_at)
                    VALUES (:nid, :cid, :score, :raw, :reason, :direct, :conf, :dtype, 1.0, :now, :now)
                    ON CONFLICT DO NOTHING
                """),
                {
                    "nid": news_id,
                    "cid": company_row[0],
                    "score": score_val,
                    "raw": score_val,
                    "reason": reason,
                    "direct": is_direct,
                    "conf": confidence,
                    "dtype": decay_type,
                    "now": now,
                },
            )
            if result.rowcount and result.rowcount > 0:
                saved += 1

        # 标记新闻已评分（保存 market_insight）
        await db.execute(
            text("""
                UPDATE news
                SET is_scored = TRUE,
                    news_type = :ntype,
                    summary = COALESCE(NULLIF(:summary, ''), summary),
                    market_insight = :mi
                WHERE id = :nid
            """),
            {"ntype": parsed.get("news_type", "announcement"), "summary": summary, "nid": news_id, "mi": market_insight[:500]},
        )

        logger.info(f"  ✅ 新闻 #{news_id}: 匹配 {len(matched)} 家, 评分 {saved} 家")
        return saved
