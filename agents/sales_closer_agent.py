import json
import os
import requests
from agents.config import (
    ORDERS_FILE,
    WC_CONSUMER_KEY,
    WC_CONSUMER_SECRET,
    WC_STORE_URL,
    WP_APP_API_KEY,
)


def run_sales_closer_sync(dry_run: bool = False) -> dict:
    """
    Sync live AI-closed customer orders & Messenger/IG DM leads from the WordPress
    Meta AI Connector Plugin (or WooCommerce REST API) into state/orders.json.
    """
    os.makedirs(os.path.dirname(ORDERS_FILE), exist_ok=True)
    orders, leads = [], []

    if not dry_run and WC_STORE_URL and WP_APP_API_KEY:
        try:
            r = requests.get(
                f"{WC_STORE_URL}/wp-json/meta-ai/v1/dashboard",
                headers={
                    "X-Meta-AI-Key": WP_APP_API_KEY,
                    "User-Agent": "Mozilla/5.0 (compatible; MetaCommerceAIAgent/2.0)",
                },
                timeout=20,
            )
            if r.ok:
                data = r.json()
                orders = data.get("orders", [])
                leads = data.get("leads", [])
        except Exception as e:
            print(f"[SalesCloserAgent] Plugin dashboard sync warning: {e}")

    elif not dry_run and WC_STORE_URL and WC_CONSUMER_KEY and WC_CONSUMER_SECRET:
        try:
            r = requests.get(
                f"{WC_STORE_URL}/wp-json/wc/v3/orders",
                auth=(WC_CONSUMER_KEY, WC_CONSUMER_SECRET),
                headers={"User-Agent": "Mozilla/5.0 (compatible; MetaCommerceAIAgent/2.0)"},
                params={"per_page": 25},
                timeout=20,
            )
            if r.ok:
                for o in r.json():
                    b = o.get("billing") or {}
                    orders.append({
                        "id": o["id"],
                        "status": o["status"],
                        "customer_name": f"{b.get('first_name', '')} {b.get('last_name', '')}".strip(),
                        "phone": b.get("phone", ""),
                        "address": b.get("address_1", ""),
                        "items": ", ".join(f"{li['name']} x{li['quantity']}" for li in o.get("line_items") or []),
                        "total": o.get("total", "0"),
                        "currency": o.get("currency", "BDT"),
                        "source": "woocommerce",
                        "created_at": o.get("date_created", ""),
                    })
        except Exception as e:
            print(f"[SalesCloserAgent] WC Orders sync warning: {e}")

    elif os.path.exists(ORDERS_FILE):
        try:
            with open(ORDERS_FILE, "r", encoding="utf-8") as f:
                existing = json.load(f)
            orders = existing.get("orders", [])
            leads = existing.get("leads", [])
        except Exception:
            pass

    ai_orders = [o for o in orders if "ai" in str(o.get("source", "")).lower() or o.get("status") == "on-hold"]
    payload = {"orders": orders, "ai_closed_count": len(ai_orders), "leads": leads}
    with open(ORDERS_FILE, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2, ensure_ascii=False)

    print(f"[SalesCloserAgent] Synced {len(orders)} orders ({len(ai_orders)} pending human phone confirmation) & {len(leads)} DM leads.")
    return payload
