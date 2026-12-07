# Meta Commerce AI Agent (7-Agent E-Commerce Marketing & Sales Studio)

An open-source, fork-and-run **Meta AI E-Commerce Marketing & Sales System** that connects any **WooCommerce** store with **Facebook Page**, **Instagram Business**, **Threads**, and **Messenger DM Auto-Sales Closer**, plus an installable **Android APK / Mobile Web Dashboard** showing daily Agent Bio-Data & Orders ready for human phone confirmation.

---

## Complete System Architecture

| Component | Location | What It Does |
| :--- | :--- | :--- |
| **WordPress / WooCommerce Plugin** | [`wordpress-plugin/meta-ai-marketing-connector`](wordpress-plugin/meta-ai-marketing-connector/meta-ai-marketing-connector.php) | Connects WooCommerce products, hosts live **Messenger Sales Closer Webhook**, auto-creates `wc_create_order` orders, and fires triggers when new products are added |
| **Agent 1: `CatalogAnalystAgent`** | [`agents/catalog_agent.py`](agents/catalog_agent.py) | Syncs WooCommerce catalog, scores stock/discounts/recency, and picks today's hero product(s) |
| **Agent 2: `MarketBlueprintAgent`** | [`agents/market_intel_agent.py`](agents/market_intel_agent.py) | Searches marketplaces, public communities & optional Meta Ad Library API to build a target buyer & pricing Blueprint |
| **Agent 3: `CreativeStudioAgent`** | [`agents/creative_studio_agent.py`](agents/creative_studio_agent.py) | Composites real WooCommerce product photos into branded **1080×1080** posters + FB, IG, Threads & Group Share copy |
| **Agent 4: `MetaPublisherAgent`** | [`agents/meta_publisher_agent.py`](agents/meta_publisher_agent.py) | Publishes officially to **Facebook Page**, **Instagram Business**, and **Threads** |
| **Agent 5: `EngagementAgent`** | [`agents/engagement_agent.py`](agents/engagement_agent.py) | Tracks reactions/comments and posts humanized AI replies inviting buyers to Messenger/DM |
| **Agent 6: `SalesCloserAgent`** | [`agents/sales_closer_agent.py`](agents/sales_closer_agent.py) + WP Webhook | Chats naturally with buyers in DM, collects Name/Phone/Address, books WooCommerce Orders (`on-hold`), and syncs leads |
| **Agent 7: `DailyBioReportAgent`** | [`agents/reporter_agent.py`](agents/reporter_agent.py) | Generates daily Agent Bio-Data (`state/daily_report.json`) + optional Telegram alert for human phone confirmation |
| **Mobile App (Android APK + PWA)** | [`mobile-app/`](mobile-app/www/index.html) | Shows today's Agent Bio-Data timeline, Blueprints, Poster & Group Share Pack, and 1-tap `Call Customer` / `Confirm Order` |

---

## Important Meta Platform Policy Notes

- **Facebook Pages, Instagram Business, Threads & Messenger:** 100% automated via official Meta Graph API & Threads API.
- **Facebook Groups Notice:** Meta permanently shut down the official Facebook Groups API (`publish_to_groups`) in April 2024. To keep accounts safe from bans, `CreativeStudioAgent` generates a **Group Ready-Share Pack** inside the Mobile App so owners can share to recommended niche groups safely in one tap.

---

## Quick Start

1. **Fork this repository** (`Fork` button top-right).
2. **Download Plugin ZIP & Android APK:**
   Run **Actions → Build WordPress Plugin ZIP & Android APK → Run workflow** (or check **Releases**) to download:
   - `meta-ai-marketing-connector.zip` (install in WordPress)
   - `MetaCommerceAgent.apk` (install on Android, or host `mobile-app/www` anywhere as a PWA)
3. **WordPress / WooCommerce Setup:** Follow [`docs/WORDPRESS_SETUP.md`](docs/WORDPRESS_SETUP.md).
4. **Meta Developer & GitHub Secrets Setup:** Follow [`docs/META_API_SETUP.md`](docs/META_API_SETUP.md).
5. **Run Campaign:** Go to **Actions → Meta AI Autonomous Commerce Marketing → Run workflow** (`daily`, `engagement`, or `dry_run`).
