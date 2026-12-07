import argparse
from agents.catalog_agent import mark_product_promoted, run_catalog_agent
from agents.config import load_agent_config
from agents.creative_studio_agent import run_creative_studio_agent
from agents.engagement_agent import run_engagement_agent
from agents.market_intel_agent import run_market_intel_agent
from agents.meta_publisher_agent import run_meta_publisher_agent
from agents.reporter_agent import run_reporter_agent
from agents.sales_closer_agent import run_sales_closer_sync


def main() -> None:
    parser = argparse.ArgumentParser(description="7-Agent Meta AI E-Commerce Marketing Studio")
    parser.add_argument("--mode", choices=("daily", "engagement", "new_product"), default="daily")
    parser.add_argument("--product-id", type=int, default=0, help="Target specific WooCommerce product ID")
    parser.add_argument("--dry-run", action="store_true", help="Run full research, poster design & report locally without live Meta API calls")
    args = parser.parse_args()

    cfg = load_agent_config()

    if args.mode == "engagement":
        eng = run_engagement_agent(cfg, dry_run=args.dry_run)
        sales = run_sales_closer_sync(dry_run=args.dry_run)
        print(f"[Pipeline] Engagement & Order Sync complete: {eng['replies_sent']} replies, {len(sales['orders'])} orders.")
        return

    products = run_catalog_agent(limit=1, target_product_id=args.product_id or None)
    hero = products[0]

    blueprint = run_market_intel_agent(hero, cfg)
    creative = run_creative_studio_agent(hero, blueprint, cfg)
    published = run_meta_publisher_agent(creative, cfg, dry_run=args.dry_run)
    engagement = run_engagement_agent(cfg, dry_run=args.dry_run)
    sales_data = run_sales_closer_sync(dry_run=args.dry_run)

    run_reporter_agent(cfg, hero, blueprint, creative, published, engagement, sales_data)
    if not args.dry_run and published:
        mark_product_promoted(int(hero["id"]))

    print("[Pipeline] Full 7-Agent Meta Marketing Cycle Completed!")


if __name__ == "__main__":
    main()
