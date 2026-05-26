"""巨潮资讯网 (Cninfo) 公告采集器

覆盖深交所 + 上交所 + 北交所全量公告
API: POST https://www.cninfo.com.cn/new/disclosure

=== 公告过滤策略 ===
巨潮公告中绝大部分为例行披露（股东会决议、持续督导等），
对股价无明显影响，直接过滤掉以降低噪音。
保持有实质影响的公告类型：
  - 减持/增持/回购   → 股东行为
  - 处罚/调查/监管   → 合规风险
  - 风险警示/退市     → 退市风险
  - 重组/收购/要约    → 资本运作
  - 业绩预告/快报     → 财务变动
  - 中标/重大合同     → 经营利好
  - 担保/质押/冻结    → 信用风险
  - 资产交易          → 资产变动
"""

import logging
import re
from datetime import datetime, timezone
from typing import Optional

import httpx

from app.collectors.base import BaseCollector

logger = logging.getLogger(__name__)

API_URL = "https://www.cninfo.com.cn/new/disclosure"
CST = timezone.utc  # 存储统一用 UTC

# 各板块配置
PLATES = [
    {"plate": "szse", "column": "szse_latest", "name": "深市主板+创业板"},
    {"plate": "sse", "column": "sse_latest", "name": "沪市主板+科创板"},
    {"plate": "bj", "column": "bj_latest", "name": "北交所"},
]

PAGE_SIZE = 30      # 单页条数
MAX_PAGES = 3       # 每个板块翻3页
MAX_RETRIES = 2     # 每页最多重试2次

COMMON_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                  "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Content-Type": "application/x-www-form-urlencoded",
    "Referer": "https://www.cninfo.com.cn/new/commonUrl?url=disclosure/list/notice",
    "X-Requested-With": "XMLHttpRequest",
    "Accept": "application/json, text/javascript, */*; q=0.01",
}

# ============================================================
# 交易所/监管层面公告模式 — 由交易所或监管机构发布，有较高影响力
# ============================================================
EXCHANGE_PATTERNS = [
    r"问询函",
    r"关注函",
    r"监管函",
    r"警示函",
    r"监管问询",
    r"通报批评",
    r"公开谴责",
    r"立案",
    r"处罚决定",
    r"行政处罚",
    r"监管措施",
    r"暂停上市",
    r"终止上市",
    r"退市",
    r"风险警示",
    r"异常波动",
    r"决定书",
    r"申请.*[核审批覆]",
    r"上市审核",
    r"并购重组委",
    r"发审委",
]

# ============================================================
# 有实质影响的公司公告关键词 — 对股价有潜在影响
# ============================================================
IMPACTFUL_KEYWORDS = [
    # 股东行为
    "减持", "增持", "回购", "要约收购",
    # 重组 / 并购
    "重组", "并购", "收购", "出售资产", "置入资产", "借壳",
    # 业绩
    "业绩预告", "业绩快报", "预亏", "预盈", "预增", "预减", "扭亏",
    # 诉讼 / 仲裁
    "诉讼", "仲裁", "判决", "裁决",
    # 信用风险
    "担保", "质押", "冻结", "司法拍卖", "债务逾期", "违约", "展期",
    # 经营
    "中标", "重大合同", "战略合作", "订单", "投产", "停产", "复产",
    # 财务
    "分红", "送股", "转增", "利润分配预案", "资产减值", "商誉",
    # 人事
    "辞职",
    # 发行
    "定增", "非公开发行", "配股", "可转债发行",
    # 其他
    "更正公告", "补充公告", "致歉", "澄清",
]


def _ts_to_dt(ts_ms: int) -> Optional[datetime]:
    """Unix毫秒时间戳 → UTC datetime"""
    try:
        return datetime.fromtimestamp(ts_ms / 1000, tz=timezone.utc)
    except (OSError, ValueError, OverflowError):
        return None


def _should_keep_announcement(title: str) -> bool:
    """判断公告是否应该保留

    默认过滤，只保留以下两类：
    1. 交易所/监管层面公告（问询函、监管函等）
    2. 有实质影响的公司公告（减持、重组、业绩预告等）
    """
    if not title:
        return False

    # 1. 交易所/监管层面公告 → 保留
    for pattern in EXCHANGE_PATTERNS:
        if re.search(pattern, title):
            return True

    # 2. 有实质影响的公司公告 → 保留
    for kw in IMPACTFUL_KEYWORDS:
        if kw in title:
            return True

    # 3. 其余全部过滤
    return False


class CninfoCollector(BaseCollector):
    """巨潮资讯网公告采集器（覆盖深交所+上交所+北交所）"""

    def __init__(self):
        super().__init__(source_code="cninfo")

    async def fetch(self) -> list[dict]:
        all_items = []
        filtered_routine = 0

        async with httpx.AsyncClient(timeout=30) as client:
            for plate_cfg in PLATES:
                plate_name = plate_cfg["name"]
                logger.info(f"  开始采集【{plate_name}】")

                for page in range(1, MAX_PAGES + 1):
                    payload_data = {
                        "stock": "",
                        "pageNum": page,
                        "pageSize": PAGE_SIZE,
                        "tabName": "fulltext",
                        "plate": plate_cfg["plate"],
                        "searchkey": "",
                        "secid": "",
                        "category": "",
                        "trade": "",
                        "column": plate_cfg["column"],
                        "sortName": "createdate",
                        "sortType": "desc",
                        "isHLtitle": "true",
                        "seDate": "",
                    }

                    # 带重试的请求
                    raw_items = []
                    for attempt in range(MAX_RETRIES + 1):
                        try:
                            resp = await client.post(
                                API_URL,
                                data=payload_data,
                                headers=COMMON_HEADERS,
                            )
                            resp.raise_for_status()
                            raw_json = resp.text.strip()
                            if not raw_json:
                                raise ValueError("空响应")

                            data = resp.json()
                        except Exception as e:
                            if attempt < MAX_RETRIES:
                                logger.warning(f"  【{plate_name}】第{page}页重试{attempt+1}: {e}")
                                continue
                            else:
                                logger.warning(f"  【{plate_name}】第{page}页失败(已重试): {e}")
                                break

                        # 解析 classifiedAnnouncements
                        classified = data.get("classifiedAnnouncements") or []
                        raw_items = []
                        for group in classified:
                            if isinstance(group, list):
                                raw_items.extend(group)
                        break  # 成功，跳出重试循环

                    if not raw_items:
                        logger.info(f"    【{plate_name}】第{page}页无数据")
                        continue

                    for raw in raw_items:
                        item = self._parse_item(raw, plate_cfg["plate"])
                        if item:
                            # — 公告过滤：只保留交易所公告+有实质影响的 —
                            if not _should_keep_announcement(item["title"]):
                                filtered_routine += 1
                                continue
                            all_items.append(item)

                    logger.info(f"    【{plate_name}】第{page}页: {len(raw_items)}条, 累计保留{len(all_items)}条")

        total_raw = len(all_items) + filtered_routine
        logger.info(f"  Cninfo总计: 获取{total_raw}条, 保留{len(all_items)}条, 过滤{filtered_routine}条(默认过滤策略)")
        return all_items

    def _parse_item(self, raw: dict, plate: str) -> Optional[dict]:
        title = raw.get("announcementTitle") or ""
        if not title:
            return None

        sec_code = raw.get("secCode") or ""
        sec_name = raw.get("secName") or ""
        ann_id = raw.get("announcementId") or ""

        # PDF 链接
        adjunct_url = raw.get("adjunctUrl") or ""
        pdf_url = f"https://static.cninfo.com.cn/{adjunct_url}" if adjunct_url else ""

        # 公告类型
        ann_type = raw.get("announcementType") or ""

        # 公告时间（毫秒时间戳）
        pub_time = None
        ts = raw.get("announcementTime")
        if ts:
            pub_time = _ts_to_dt(ts)

        content = (
            f"【{sec_name}({sec_code})】{title}\n"
            f"板块: {plate} | 类型: {ann_type}\n"
            f"PDF: {pdf_url}"
        )

        url = f"cninfo-{ann_id}" if ann_id else title

        return {
            "title": title.strip(),
            "content": content.strip(),
            "summary": title.strip(),
            "url": pdf_url or url,  # PDF 链接优先
            "author": sec_name or plate,
            "news_type": "announcement",
            "published_at": pub_time,
        }
