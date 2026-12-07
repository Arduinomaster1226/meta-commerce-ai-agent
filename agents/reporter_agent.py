import json
import os
from datetime import datetime, timezone
import requests
from agents.config import DAILY_REPORT_FILE, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID


def _send_telegram_summary(report: dict) -> None:
    if not (TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID):
        return
    orders = report.get("orders_to_confirm", [])
    order_lines = "\n".join(
        f"• #{o['id']} | {o['customer_name']} | 📞 {o['phone']} | {o['items']} ({o['total']} {o.get('currency', '')})"
        for o in orders[:5]
    ) or "• No pending phone confirmations right now."

    text = (
        f"📊 *Meta AI Marketing Daily Bio-Data*\n"
        f"Store: {report['store_name']}\n"
        f"Hero Product: {report['hero_product']['name']} ({report['hero_product']['price']} {report['currency']})\n"
        f"Demand Score: {report['market_blueprint'].get('demand_score', 85)}/100\n"
        f"Posts Published: {len(report['published_posts'])} | Reactions: {report['engagement']['total_reactions']} | Replies: {report['engagement']['replies_sent']}\n\n"
        f"📦 *Orders Ready for Phone Confirmation:*\n{order_lines}"
    )
    try:
        requests.post(
            f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}/sendMessage",
            json={"chat_id": TELEGRAM_CHAT_ID, "text": text, "parse_mode": "Markdown"},
            timeout=15,
        )
    except Exception as e:
        print(f"[ReporterAgent] Telegram push warning: {e}")


def run_reporter_agent(
    cfg: dict,
    product: dict,
    blueprint: dict,
    creative: dict,
    published_posts: list[dict],
    engagement: dict,
    sales_data: dict,
) -> dict:
    """Compile comprehensive daily Agent Bio-Data & Orders Report for the Mobile App."""
    os.makedirs(os.path.dirname(DAILY_REPORT_FILE), exist_ok=True)
    orders = sales_data.get("orders", [])
    pending_calls = [o for o in orders if o.get("status") in ("on-hold", "pending")]

    timeline = [
        {"step": "1. CatalogAnalystAgent", "summary": f"Picked Hero Product #{product['id']}: {product['name']} ({product['price']} {cfg.get('currency')})"},
        {"step": "2. MarketBlueprintAgent", "summary": f"Researched market demand (Score {blueprint.get('demand_score', 85)}/100) & target buyers"},
        {"step": "3. CreativeStudioAgent", "summary": f"Designed branded 1080x1080 poster & copies for FB/IG/Threads + Group Pack"},
        {"step": "4. MetaPublisherAgent", "summary": f"Published across {len(published_posts)} Meta channel(s)"},
        {"step": "5. EngagementAgent", "summary": f"Tracked {engagement.get('total_reactions', 0)} reactions & posted {engagement.get('replies_sent', 0)} AI comment replies"},
        {"step": "6. SalesCloserAgent", "summary": f"Synced {len(orders)} orders ({len(pending_calls)} awaiting human phone confirmation)"},
    ]

    report = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "store_name": cfg.get("store_name", "My Store"),
        "currency": cfg.get("currency", "BDT"),
        "hero_product": product,
        "market_blueprint": blueprint,
        "creative": {
            "poster_path": f"state/creatives/product_{product['id']}_banner.png",
            "public_image_url": creative.get("public_image_url", ""),
            "facebook_caption": creative.get("facebook_caption", ""),
            "group_share_pack": creative.get("group_share_pack", ""),
            "recommended_groups": creative.get("recommended_groups", []),
        },
        "published_posts": published_posts,
        "engagement": engagement,
        "orders_to_confirm": pending_calls,
        "all_orders": orders,
        "recent_dm_leads": sales_data.get("leads", [])[:15],
        "agent_timeline": timeline,
    }

    with open(DAILY_REPORT_FILE, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2, ensure_ascii=False)

    _send_telegram_summary(report)
    print(f"[ReporterAgent] Daily Bio-Data Report written -> {DAILY_REPORT_FILE}")
    return report
