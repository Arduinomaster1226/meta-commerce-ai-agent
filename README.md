# Meta Commerce AI Agent (App-First 7-Agent E-Commerce Studio)

An open-source, **App-First Meta AI E-Commerce Marketing & Sales System** that connects any **WooCommerce** store with **Facebook Page**, **Instagram Business**, **Threads**, and **Messenger DM Auto-Sales Closer**.

Users **do NOT need to manually configure GitHub Secrets, Graph API Explorer queries, or WordPress settings forms**—everything is managed right from the **Mobile Control Center App (`MetaCommerceAgent.apk` or Web PWA)**, which also exports a **pre-configured WooCommerce Plugin `.zip`** ready for 1-click upload!

---

## Complete System Architecture

| Component | Location | What It Does |
| :--- | :--- | :--- |
| **Mobile App Control Studio (Android APK + PWA)** | [`mobile-app/`](mobile-app/www/index.html) | **All-in-One Control Hub:** Connect GitHub (auto-fork + encrypted secrets + workflow triggers), OpenRouter/Gemini API, Meta accounts (FB Page/Messenger/IG/Threads), export **pre-configured WooCommerce Plugin `.zip`**, audit Daily Agent Bio-Data, and `Call Customer` / `Confirm Order` |
| **Pre-Configured WordPress / WooCommerce Plugin** | [`wordpress-plugin/meta-ai-marketing-connector`](wordpress-plugin/meta-ai-marketing-connector/meta-ai-marketing-connector.php) | Auto-applies baked-in credentials on activation, syncs WooCommerce products, hosts live **Messenger Sales Closer Webhook**, creates `wc_create_order` orders, and enables CORS for the Mobile App |
| **Agent 1: `CatalogAnalystAgent`** | [`agents/catalog_agent.py`](agents/catalog_agent.py) | Syncs WooCommerce catalog, scores stock/discounts/recency, and picks today's hero product(s) |
| **Agent 2: `MarketBlueprintAgent`** | [`agents/market_intel_agent.py`](agents/market_intel_agent.py) | Searches marketplaces, public communities & optional Meta Ad Library API to build a target buyer & pricing Blueprint |
| **Agent 3: `CreativeStudioAgent`** | [`agents/creative_studio_agent.py`](agents/creative_studio_agent.py) | Composites real WooCommerce product photos into branded **1080×1080** posters + FB, IG, Threads & Group Share copy |
| **Agent 4: `MetaPublisherAgent`** | [`agents/meta_publisher_agent.py`](agents/meta_publisher_agent.py) | Publishes officially to **Facebook Page**, **Instagram Business**, and **Threads** |
| **Agent 5: `EngagementAgent`** | [`agents/engagement_agent.py`](agents/engagement_agent.py) | Tracks reactions/comments and posts humanized AI replies inviting buyers to Messenger/DM |
| **Agent 6: `SalesCloserAgent`** | [`agents/sales_closer_agent.py`](agents/sales_closer_agent.py) + WP Webhook | Chats naturally with buyers in DM, collects Name/Phone/Address, books WooCommerce Orders (`on-hold`), and syncs leads |
| **Agent 7: `DailyBioReportAgent`** | [`agents/reporter_agent.py`](agents/reporter_agent.py) | Generates daily Agent Bio-Data (`state/daily_report.json`) + optional Telegram alert |

---

## App-First Quick Start (3 Simple Steps)

1. **Download & Install the App:**
   Run **Actions → Build WordPress Plugin ZIP & Android APK → Run workflow** (or check **Releases**) and install **`MetaCommerceAgent.apk`** on Android (or open `mobile-app/www/index.html`).
2. **Connect Everything Inside the App (`🚀 Setup & Hub` Tab):**
   - **Step 1:** Paste your GitHub Token (`repo` + `workflow` scope) and tap **Connect & Auto-Fork**.
   - **Step 2:** Enter your **Store URL**, **OpenRouter (`sk-or-...`) or Gemini API key**, and Delivery Policy.
   - **Step 3:** Tap **1-Click Facebook OAuth** (or paste token → **Load Pages & IG**) to select your **Facebook Page**, **Instagram Business**, and optional **Threads** account.
   - **Step 4:** Tap **Push Secrets & Config to GitHub** and **Download Pre-Configured Plugin (.zip)**.
3. **Upload Plugin ZIP to WordPress & Launch:**
   - Upload the generated **`meta-ai-marketing-connector.zip`** in WordPress → **Plugins → Add New → Upload Plugin → Activate** (zero manual typing needed!).
   - Back in the Mobile App, tap **Verify WordPress Connection**, then tap **Run Campaign Live**!

---

## Important Meta Platform Policy Notes

- **Facebook Pages, Instagram Business, Threads & Messenger:** Automated via official Meta Graph API & Threads API. Note: For 1-click Meta OAuth for public third-party store owners without creating their own Meta App, your central Meta App ID must complete Meta Business Verification & App Review (`Live Mode`).
- **Facebook Groups Notice:** Meta permanently shut down the official Groups API (`publish_to_groups`) in April 2024. `CreativeStudioAgent` generates a **Group Ready-Share Pack** inside the Mobile App so owners can copy & share to recommended niche groups safely in one tap.
