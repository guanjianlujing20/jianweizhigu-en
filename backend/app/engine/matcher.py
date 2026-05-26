"""公司匹配引擎 - 从新闻文本中识别相关A股公司

改进策略：
1. 同时匹配 short_name 和 name（全称）
2. 去掉 ST/*ST 前缀进行匹配
3. 处理公司名中的空格/特殊字符（如"万  科Ａ"）
4. 处理 A/B 后缀尾缀
5. 解析内容中的【name(code)】格式直接提取
6. 匹配股票代码模式
"""

import re
import logging
from typing import Optional
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

logger = logging.getLogger(__name__)


def _normalize(s: str) -> str:
    """归一化公司名：去除多余空格、全角转半角"""
    # 全角字母数字 → 半角
    s = s.replace("Ａ", "A").replace("Ｂ", "B").replace("ａ", "a").replace("ｂ", "b")
    s = s.replace("０", "0").replace("１", "1").replace("２", "2").replace("３", "3").replace("４", "4")
    s = s.replace("５", "5").replace("６", "6").replace("７", "7").replace("８", "8").replace("９", "9")
    # 压缩空白
    s = re.sub(r"\s+", "", s)
    return s


def _strip_st(name: str) -> str:
    """去掉 ST/*ST 前缀"""
    return re.sub(r"^[\*]*ST", "", name)


def _strip_suffix(name: str) -> str:
    """去掉尾部的 A/B 标识"""
    return re.sub(r"[ＡＢAB]$", "", name)


def _compile_name_variants(short_name: str, full_name: str) -> list[str]:
    """生成一个公司名称的所有变体，用于匹配"""
    variants = set()

    # 原始名称
    if short_name:
        variants.add(short_name)
    if full_name:
        variants.add(full_name)

    # 归一化后的
    if short_name:
        n = _normalize(short_name)
        variants.add(n)
    if full_name:
        n = _normalize(full_name)
        variants.add(n)

    # 去 ST 前缀
    for name in [short_name, full_name]:
        if not name:
            continue
        stripped = _strip_st(name)
        if stripped and stripped != name:
            variants.add(stripped)
            # ST去掉后再归一化
            variants.add(_normalize(stripped))

    # 去 A/B 后缀
    for name in [short_name, full_name]:
        if not name:
            continue
        suffixed = _strip_suffix(name)
        if suffixed and suffixed != name:
            variants.add(suffixed)
            # 去后缀 + 归一化
            variants.add(_normalize(suffixed))

    # 去 ST 再去后缀
    if short_name:
        no_st = _strip_st(short_name)
        if no_st != short_name:
            no_st_suffix = _strip_suffix(no_st)
            if no_st_suffix != no_st:
                variants.add(no_st_suffix)

    # 去空格（原始版可能有空格）
    for name in list(variants):
        no_space = name.replace(" ", "").replace("　", "")
        if no_space != name:
            variants.add(no_space)

    # 按长度降序排序（长匹配优先）
    result = sorted(variants, key=len, reverse=True)
    # 去空字符串和太短的（2个字以下容易误匹配）
    result = [v for v in result if len(v) >= 2]
    return result


def _extract_stock_codes(text: str) -> list[str]:
    """从文本中提取股票代码模式，如 (600021) 或 600021"""
    # 匹配【名(6位数字)】模式
    bracket_patterns = re.findall(r'【[^】]+\((\d{6})\)】', text)
    # 匹配普通括号 (600021)
    paren_patterns = re.findall(r'\((\d{6})\)', text)
    # 合并去重
    all_codes = set(bracket_patterns + paren_patterns)
    return list(all_codes)


class CompanyMatcher:
    """公司匹配器"""

    def __init__(self):
        self._companies: list[dict] = []
        self._code_index: dict[str, dict] = {}       # code → company
        self._name_variants: list[tuple[str, str]] = []  # (name_variant, company_code)
        self._loaded = False

    async def load(self, db: AsyncSession):
        """从数据库加载所有公司"""
        result = await db.execute(
            text("SELECT code, short_name, name, industry FROM companies ORDER BY LENGTH(short_name) DESC")
        )
        rows = result.fetchall()
        self._companies = [
            {"code": r[0], "short_name": r[1] or "", "name": r[2] or "", "industry": r[3] or ""}
            for r in rows
        ]
        # 建立代码索引
        self._code_index = {}
        for c in self._companies:
            self._code_index[c["code"]] = c

        # 构建名称变体索引
        self._name_variants = []
        seen_variants = set()
        for c in self._companies:
            variants = _compile_name_variants(c["short_name"], c["name"])
            for v in variants:
                if v not in seen_variants and len(v) >= 2:
                    seen_variants.add(v)
                    self._name_variants.append((v, c["code"]))

        # 按长度降序排序，保证长匹配优先
        self._name_variants.sort(key=lambda x: len(x[0]), reverse=True)

        self._loaded = True
        logger.info(f"📚 已加载 {len(self._companies)} 家公司, {len(self._name_variants)} 个名称变体")

    async def match(self, text_content: str, db: Optional[AsyncSession] = None) -> list[dict]:
        """从文本中匹配相关公司

        匹配策略（按优先级）：
        1. 【名称(代码)】格式直接提取
        2. 名称变体（含简称、全称、去ST、去A/B后缀）
        3. 股票代码 6位数字

        返回: [{"code": "300750", "short_name": "宁德时代", "confidence": 0.95}, ...]
        """
        if not self._loaded and db:
            await self.load(db)

        if not text_content or not self._companies:
            return []

        matched_codes = set()
        matched = []

        # — 策略1: 提取【名称(代码)】格式 —
        bracket_codes = _extract_stock_codes(text_content)
        for code in bracket_codes:
            if code in self._code_index and code not in matched_codes:
                c = self._code_index[code]
                matched.append({
                    "code": code,
                    "short_name": c["short_name"],
                    "name": c["name"],
                    "industry": c["industry"],
                    "confidence": 0.99,  # 格式精确提取，高置信度
                })
                matched_codes.add(code)

        # — 策略2: 名称变体匹配 —
        norm_text = _normalize(text_content)

        for variant, code in self._name_variants:
            if code in matched_codes:
                continue
            # 原始名称在原文中
            if variant in text_content or _normalize(variant) in norm_text:
                c = self._code_index[code]
                # 置信度：完全匹配（含全称）> 去ST > 去后缀
                base_confidence = 0.9
                if len(variant) >= 6:  # 全称较长，高置信度
                    base_confidence = 0.95
                if variant != (c["short_name"] or c["name"]):
                    base_confidence = max(0.7, base_confidence - 0.1)

                matched.append({
                    "code": code,
                    "short_name": c["short_name"],
                    "name": c["name"],
                    "industry": c["industry"],
                    "confidence": base_confidence,
                })
                matched_codes.add(code)

        # — 策略3: 直接匹配股票代码 6位数字 —
        # 只在没有其他匹配时使用，避免误匹配
        if len(matched) == 0:
            all_codes_in_text = re.findall(r'\b(6\d{5}|0\d{5}|3\d{5}|8\d{5}|9\d{5})\b', text_content)
            for code in all_codes_in_text:
                if code in self._code_index and code not in matched_codes:
                    c = self._code_index[code]
                    matched.append({
                        "code": code,
                        "short_name": c["short_name"],
                        "name": c["name"],
                        "industry": c["industry"],
                        "confidence": 0.6,  # 纯数字匹配，低置信度
                    })
                    matched_codes.add(code)

        # 按置信度降序
        matched.sort(key=lambda x: x["confidence"], reverse=True)
        return matched

    async def expand_with_competitors(
        self,
        matched: list[dict],
        db: AsyncSession,
        max_per_industry: int = 3,
    ) -> list[dict]:
        """对匹配到的公司，扩展同行业其他公司（竞对）

        比如匹配到宁德时代，会补充亿纬锂能、国轩高科等同行业公司，
        让LLM判断竞对是否受益。

        返回: 扩展后的公司列表（新增的竞对用较低置信度）
        """
        if not matched:
            return []

        # 收集所有涉及到的行业
        industries = set()
        for c in matched:
            if c.get("industry"):
                industries.add(c["industry"])

        if not industries:
            return matched

        existing_codes = {c["code"] for c in matched}

        for industry in industries:
            # 从数据库查询同行业其他公司（排除已匹配的）
            result = await db.execute(
                text("""
                    SELECT code, short_name, name, industry FROM companies
                    WHERE industry = :industry AND NOT (code = ANY(:excluded))
                    ORDER BY id ASC
                    LIMIT :limit
                """),
                {"industry": industry, "excluded": list(existing_codes) if existing_codes else ["__none__"], "limit": max_per_industry},
            )
            rows = result.fetchall()
            for r in rows:
                code, short_name, name, ind = r
                if code not in existing_codes:
                    matched.append({
                        "code": code,
                        "short_name": short_name or "",
                        "name": name or "",
                        "industry": ind or "",
                        "confidence": 0.5,  # 竞对匹配，中等偏低置信度
                    })
                    existing_codes.add(code)

        return matched
