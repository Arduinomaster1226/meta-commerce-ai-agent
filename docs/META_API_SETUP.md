# Meta API & GitHub Secrets Setup Guide

## 1. Create a Meta Developer App
1. Open [developers.facebook.com](https://developers.facebook.com/) → **My Apps → Create App → Other → Business**.
2. Add **Messenger**, **Instagram**, and **Threads** products inside the app dashboard.
3. Under **Graph API Explorer**, generate a User/Page Token with:
   - `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `pages_manage_engagement`, `pages_messaging`
   - `instagram_basic`, `instagram_content_publish`, `instagram_manage_comments`, `instagram_manage_messages`
   - Exchange for a **Long-Lived Page Access Token** via Meta's Access Token Debugger.
4. For **Threads**, generate a Threads User ID & Token via `threads_basic`, `threads_content_publish`, `threads_manage_replies`.

## 2. Connect Live Messenger DM Sales Closer Webhook
1. Open your WordPress Admin → **Meta AI Agent** and copy:
   - **Webhook Callback URL** (`https://yourstore.com/wp-json/meta-ai/v1/meta-webhook`)
   - **Meta Verify Token**
2. In Meta App Dashboard → **Messenger → Settings → Webhooks**, paste the Callback URL & Verify Token, subscribe to `messages` & `messaging_postbacks`, and subscribe your Facebook Page.

## 3. Add GitHub Repository Secrets
In your forked repo **Settings → Secrets and variables → Actions**:

| Secret | Required | Description |
| :--- | :---: | :--- |
| `WC_STORE_URL` | Yes | Your store base URL (`https://yourstore.com`) |
| `WP_APP_API_KEY` | Yes* | From WordPress → **Meta AI Agent** (`ma_...`) |
| `WC_CONSUMER_KEY` / `WC_CONSUMER_SECRET` | Alt* | Standard WooCommerce REST API keys if not using `WP_APP_API_KEY` |
| `GEMINI_API_KEY` or `OPENROUTER_API_KEY` | Yes | AI key for Market Research, Copy & Engagement |
| `META_PAGE_ID` | Yes | Numeric Facebook Page ID |
| `META_PAGE_TOKEN` | Yes | Long-lived Page Access Token |
| `META_IG_ACCOUNT_ID` | Optional | Connected Instagram Business Account ID |
| `META_THREADS_USER_ID` / `META_THREADS_TOKEN` | Optional | Official Threads API credentials |
| `IMGBB_API_KEY` | Optional | Hosts generated PNG posters publicly for Instagram/Threads |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` | Optional | Instant Telegram alerts for AI-closed orders |
