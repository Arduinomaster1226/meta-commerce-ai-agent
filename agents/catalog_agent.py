import json
import os
import requests
from agents.config import (
    HISTORY_FILE,
    SAMPLE_CATALOG_FILE,
    WC_CONSUMER_KEY,
    WC_CONSUMER_SECRET,
    WC_STORE_URL,
    WP_APP_API_KEY,
)


def _load_history() -> list[int]:
    if not os.path.exists(HISTORY_FILE):
        return []
    try:
        with open(HISTORY_FILE, "r", encoding="utf-8") as f:
            return json.load(f).get("promoted_ids", [])
    except Exception:
        return []


def mark_product_promoted(product_id: int) -> None:
    os.makedirs(os.path.dirname(HISTORY_FILE), exist_ok=True)
    hist = _load_history()
    if product_id not in hist:
        hist.append(product_id)
    with open(HISTORY_FILE, "w", encoding="utf-8") as f:
        json.dump({"promoted_ids": hist[-100:]}, f, indent=2)


def fetch_woocommerce_products() -> list[dict]:
    """Fetch published in-stock products from WordPress Plugin API, WC REST API, or sample catalog."""
    if WC_STORE_URL and WP_APP_API_KEY:
        try:
            r = requests.get(
                f"{WC_STORE_URL}/wp-json/meta-ai/v1/products",
                headers={
                    "X-Meta-AI-Key": WP_APP_API_KEY,
                    "User-Agent": "Mozilla/5.0 (compatible; MetaCommerceAIAgent/2.0)",
                },
                timeout=20,
            )
            if r.ok and r.json().get("products"):
                return r.json()["products"]
        except Exception as e:
            print(f"[CatalogAgent] Plugin API fetch warning: {e}")

    if WC_STORE_URL and WC_CONSUMER_KEY and WC_CONSUMER_SECRET:
        try:
            r = requests.get(
                f"{WC_STORE_URL}/wp-json/wc/v3/products",
                auth=(WC_CONSUMER_KEY, WC_CONSUMER_SECRET),
                headers={"User-Agent": "Mozilla/5.0 (compatible; MetaCommerceAIAgent/2.0)"},
                params={"status": "publish", "per_page": 40, "orderby": "date", "order": "desc"},
                timeout=20,
            )
            if r.ok:
                items = []
                for p in r.json():
                    imgs = p.get("images") or []
                    cats = ", ".join(c.get("name", "") for c in p.get("categories") or [])
                    items.append({
                        "id": p["id"],
                        "name": p["name"],
                        "sku": p.get("sku", ""),
                        "price": p.get("price", "0"),
                        "regular_price": p.get("regular_price", ""),
                        "sale_price": p.get("sale_price", ""),
                        "currency": "BDT",
                        "stock_status": p.get("stock_status", "instock"),
                        "stock_quantity": p.get("stock_quantity"),
                        "categories": cats,
                        "short_description": p.get("short_description", ""),
                        "permalink": p.get("permalink", ""),
                        "image_url": imgs[0]["src"] if imgs else "",
                        "date_created": p.get("date_created", ""),
                    })
                return items
        except Exception as e:
            print(f"[CatalogAgent] WC REST fetch warning: {e}")

    with open(SAMPLE_CATALOG_FILE, "r", encoding="utf-8") as f:
        return json.load(f).get("products", [])


def run_catalog_agent(limit: int = 1, target_product_id: int | None = None) -> list[dict]:
    """Analyze WooCommerce catalog and rank top hero product(s) for today's campaign."""
    products = [p for p in fetch_woocommerce_products() if p.get("stock_status", "instock") == "instock"]
    if not products:
        raise RuntimeError("No published in-stock products found in catalog.")

    if target_product_id:
        matched = [p for p in products if int(p["id"]) == int(target_product_id)]
        if matched:
            print(f"[CatalogAgent] Targeted new/specific product #{target_product_id}: {matched[0]['name']}")
            return matched

    promoted = set(_load_history())

    def score_product(p: dict) -> tuple:
        not_recent = 1 if int(p["id"]) not in promoted else 0
        on_sale = 1 if p.get("sale_price") else 0
        has_img = 1 if p.get("image_url") else 0
        qty = int(p.get("stock_quantity") or 10)
        return (not_recent, on_sale, has_img, qty)

    ranked = sorted(products, key=score_product, reverse=True)
    chosen = ranked[:limit]
    for c in chosen:
        print(f"[CatalogAgent] Selected Hero Product #{c['id']}: {c['name']} ({c['price']} {c.get('currency', '')})")
    return chosen
