import json
import os

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG_FILE = os.path.join(BASE_DIR, "config", "agent_config.json")
SAMPLE_CATALOG_FILE = os.path.join(BASE_DIR, "config", "sample_catalog.json")
STATE_DIR = os.path.join(BASE_DIR, "state")
CREATIVES_DIR = os.path.join(STATE_DIR, "creatives")
BLUEPRINTS_DIR = os.path.join(STATE_DIR, "blueprints")

HISTORY_FILE = os.path.join(STATE_DIR, "marketed_history.json")
POSTS_FILE = os.path.join(STATE_DIR, "published_posts.json")
REPLIED_FILE = os.path.join(STATE_DIR, "replied_comments.json")
ORDERS_FILE = os.path.join(STATE_DIR, "orders.json")
DAILY_REPORT_FILE = os.path.join(STATE_DIR, "daily_report.json")

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
OPENROUTER_API_KEY = os.environ.get("OPENROUTER_API_KEY", "")
GEMINI_MODEL = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash")

# WooCommerce / WordPress Plugin Connection
WC_STORE_URL = os.environ.get("WC_STORE_URL", "").rstrip("/")
WP_APP_API_KEY = os.environ.get("WP_APP_API_KEY", "")
WC_CONSUMER_KEY = os.environ.get("WC_CONSUMER_KEY", "")
WC_CONSUMER_SECRET = os.environ.get("WC_CONSUMER_SECRET", "")

# Meta Ecosystem Credentials
META_PAGE_ID = os.environ.get("META_PAGE_ID", "")
META_PAGE_TOKEN = os.environ.get("META_PAGE_TOKEN", "")
META_IG_ACCOUNT_ID = os.environ.get("META_IG_ACCOUNT_ID", "")
META_THREADS_USER_ID = os.environ.get("META_THREADS_USER_ID", "")
META_THREADS_TOKEN = os.environ.get("META_THREADS_TOKEN", "")
META_AD_LIBRARY_TOKEN = os.environ.get("META_AD_LIBRARY_TOKEN", "")
IMGBB_API_KEY = os.environ.get("IMGBB_API_KEY", "")

# Optional Telegram Notifications for Daily Order Bio-Data
TELEGRAM_BOT_TOKEN = os.environ.get("TELEGRAM_BOT_TOKEN", "")
TELEGRAM_CHAT_ID = os.environ.get("TELEGRAM_CHAT_ID", "")


def load_agent_config() -> dict:
    defaults = {
        "store_name": "My E-Commerce Brand",
        "store_url": WC_STORE_URL,
        "currency": "BDT",
        "target_language": "bilingual",
        "brand_tagline": "Premium Quality • Fast Cash on Delivery",
        "brand_primary_color": "#0F172A",
        "brand_accent_color": "#F97316",
        "daily_posts_limit": 2,
        "publish_to": {"facebook_page": True, "instagram_business": True, "threads": True},
        "delivery_policy": "Inside City: 60 BDT, Outside City: 120 BDT (Cash on Delivery)",
        "timezone_offset_hours": 6,
    }
    if os.path.exists(CONFIG_FILE):
        try:
            with open(CONFIG_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
            if isinstance(data, dict):
                defaults.update(data)
        except Exception as e:
            print(f"[Config] Warning reading agent_config.json: {e}")
    if WC_STORE_URL:
        defaults["store_url"] = WC_STORE_URL
    return defaults
