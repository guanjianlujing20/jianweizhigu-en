"""新闻过滤和分类模块"""

import re
from typing import Optional

# 非财经关键词黑名单
NON_FINANCE_KEYWORDS = [
    "娱乐", "体育", "八卦", "美食", "旅游攻略", "穿搭", "美妆",
    "游戏攻略", "明星", "综艺", "电视剧", "电影", "动漫",
    "宠物", "搞笑", "星座", "运势",
]

# 新闻类型关键词
NEWS_TYPE_PATTERNS = {
    "policy": [
        "政策", "监管", "证监会", "央行", "国务院", "发改委",
        "财政部", "降准", "降息", "加息", "利率", "税收",
        "改革", "法规", "条例", "宏观调控", "产业政策",
    ],
    "earnings": [
        "财报", "净利润", "营收", "业绩", "盈利", "亏损",
        "季报", "年报", "预告", "扭亏", "增长", "下降",
        "分红", "派息", "回购",
    ],
    "supply": [
        "供应链", "供货", "产能", "订单", "交付", "涨价",
        "降价", "原材料", "芯片", "缺货", "扩产", "减产",
        "供需", "库存",
    ],
    "lawsuit": [
        "诉讼", "起诉", "判决", "罚款", "处罚", "调查",
        "立案", "仲裁", "违规", "违法", "约谈", "警告",
    ],
    "industry": [
        "板块", "行业", "概念", "赛道", "风口", "景气",
        "复苏", "爆发", "增长", "渗透率", "市场空间",
    ],
    "hr": [
        "裁员", "招聘", "人事变动", "CEO", "董事长", "辞职",
        "任命", "管理层", "股权激励", "员工",
    ],
    "rumor": [
        "传闻", "消息称", "爆料", "知情人士", "据传",
        "或", "可能", "疑似",
    ],
}


def is_finance_news(title: str, content: str = "") -> bool:
    """判断是否财经相关新闻"""
    text = (title + " " + content).lower()

    # 非财经关键词检查
    for kw in NON_FINANCE_KEYWORDS:
        if kw in text:
            return False

    # 财经关键词检查
    finance_keywords = ["股", "基金", "涨", "跌", "涨停", "跌停",
                        "A股", "港股", "美股", "上市", "收盘", "开盘",
                        "指数", "板块", "概念", "行情", "交易", "投资",
                        "公司", "企业", "银行", "证券", "保险", "ETF",
                        "期货", "债券", "融资", "融券", "减持", "增持",
                        "回购", "分红", "财报", "营收", "净利润"]

    for kw in finance_keywords:
        if kw in text:
            return True

    return False


def classify_news_type(title: str, content: str = "") -> str:
    """根据内容分类新闻类型"""
    text = (title + " " + (content or "")).lower()

    # 按权重匹配
    best_type = "industry"
    best_score = 0

    for ntype, patterns in NEWS_TYPE_PATTERNS.items():
        score = sum(1 for p in patterns if p in text)
        if score > best_score:
            best_score = score
            best_type = ntype

    return best_type


def extract_company_codes(text: str, companies: list[dict]) -> list[str]:
    """从新闻文本中提取匹配的公司代码

    模糊匹配: 根据公司简称匹配
    companies 格式: [{"code": "300750", "short_name": "宁德时代", ...}, ...]
    """
    matched_codes = []
    if not text or not companies:
        return matched_codes

    # 按简称长度排序列（长简称优先匹配，避免"平安"匹配到"平安银行"之前被"中国平安"截胡）
    sorted_companies = sorted(companies, key=lambda c: len(c.get("short_name", "")), reverse=True)

    for company in sorted_companies:
        name = company.get("short_name", "") or company.get("name", "")
        if not name:
            continue
        if name in text:
            matched_codes.append(company["code"])

    return matched_codes
