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
# 例行公告模式 — 匹配这些模式的公告大概率无股价影响，直接过滤
# ============================================================
ROUTINE_PATTERNS = [
    # 股东会 / 董事会 / 监事会（常规会议）
    r"股东会决议",
    r"股东大会决议",
    r"法律意见书",
    r"股东会会议材料",
    r"董事会决议",
    r"监事会决议",
    r"独立董事.*意见",
    r"董事会.*公告",
    r"监事会.*公告",
    # 持续督导 / 保荐
    r"持续督导",
    r"保荐.*意见",
    r"保荐.*报[告道]",
    r"核查意见",
    r"核查报告",
    r"督导跟踪",
    r"现场检查",
    # 公司章程 / 制度
    r"公司章程",
    r"公司制度",
    r"议事规则",
    r"管理办法",
    r"实施细则",
    r"内部控制.*报告",
    r"内控.*报告",
    # 投资者关系
    r"投资者关系",
    r"调研.*记录",
    # 权益分派实施（例行分红实施，非分红预案）
    r"权益分派实施",
    r"红利发放",
    # 业绩说明会
    r"业绩说明会",
    r"网上说明会",
    r"投资者说明会",
    # 募集资金（例行）
    r"募集资金.*[核监]",
    r"募集资金.*报告",
    r"前次募集资金",
    # 可转债（例行转股价格调整等）
    r"可转债.*转股",
    r"可转债.*摘牌",
    r"可转债.*付息",
    r"债券.*付息公告",
    r"债券.*兑付",
    # 社会责任 / ESG
    r"社会责任报告",
    r"ESG报告",
    r"环境.*报告",
    r"可持续发展",
    # 其他例行
    r"关于举行.*说明会",
    r"关于召开.*大会",
    r"关于召开.*会议",
    r"股权激励.*[预留授予调整]",
    r"股权激励.*限制性股票",
    r"股权激励.*期权",
    r"对外投资进展",
    r"对外投资公告$",
    r"获得.*补助",
    r"获得政府",
    r"关于[\u4e00-\u9fff]{2,8}公司[\u4e00-\u9fff]+承诺",
]

# ============================================================
# 有实质影响的公告关键词 — 即使标题包含例行模式，但匹配这些的也要保留
# ============================================================
IMPACTFUL_KEYWORDS = [
    # 处罚 / 监管
    "处罚", "行政处罚", "监管措施", "警示函", "监管函",
    "立案", "调查", "通报批评", "公开谴责",
    # 退市 / 风险
    "退市", "风险警示", "ST", "*ST",
    "异常波动", "暂停上市", "终止上市",
    # 股东行为
    "减持", "增持", "回购", "要约收购",
    # 重组 / 并购
    "重组", "并购", "收购", "出售资产", "置入资产", "借壳",
    # 业绩
    "业绩预告", "业绩快报", "预亏", "预盈", "预增", "预减",
    "扭亏", "大幅.*增长", "大幅.*下降",
    # 诉讼 / 仲裁
    "诉讼", "仲裁", "判决", "裁决",
    # 信用风险
    "担保", "质押", "冻结", "司法拍卖",
    "债务逾期", "违约", "展期",
    # 经营
    "中标", "重大合同", "战略合作", "订单",
    "投产", "停产", "复产",
    # 财务
    "分红", "送股", "转增", "利润分配预案",
    "资产减值", "商誉",
    # 股价
    "异常波动",
    # 人事
    "辞职", "变更.*董事", "变更.*高管",
    # 发行
    "定增", "非公开发行", "配股", "可转债发行",
    # 其他
    "更正公告", "补充公告", "致歉",
    "澄清", "说明",
    "承诺",
]


def _ts_to_dt(ts_ms: int) -> Optional[datetime]:
    """Unix毫秒时间戳 → UTC datetime"""
    try:
        return datetime.fromtimestamp(ts_ms / 1000, tz=timezone.utc)
    except (OSError, ValueError, OverflowError):
        return None


def _is_routine_announcement(title: str) -> bool:
    """判断公告是否为例行公告（无股价影响）

    双重判定：
    1. 匹配例行模式 → 初步判定为噪音
    2. 但如果标题也包含有实质影响的关键词 → 解除判定，保留
    """
    if not title:
        return False

    # 检查是否匹配例行模式
    matched_routine = False
    for pattern in ROUTINE_PATTERNS:
        if re.search(pattern, title):
            matched_routine = True
            break

    if not matched_routine:
        return False  # 不匹配任何例行模式 → 保留

    # 如果匹配了例行模式，再检查是否包含有实质影响的关键词
    # 如果同时包含，说明是非例行的重要公告
    for kw in IMPACTFUL_KEYWORDS:
        if kw in title:
            return False  # 有实质性内容 → 保留

    # 纯例行公告 → 过滤
    logger.debug(f"  过滤例行公告: {title[:60]}")
    return True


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
                            # — 例行公告过滤 —
                            if _is_routine_announcement(item["title"]):
                                filtered_routine += 1
                                continue
                            all_items.append(item)

                    logger.info(f"    【{plate_name}】第{page}页: {len(raw_items)}条, 累计保留{len(all_items)}条")

        total_raw = len(all_items) + filtered_routine
        logger.info(f"  Cninfo总计: 获取{total_raw}条, 保留{len(all_items)}条, 过滤{filtered_routine}条例行公告")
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
