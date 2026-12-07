# WordPress & Mobile App Setup Guide

## 1. Install the Custom WooCommerce Plugin
1. Download `meta-ai-marketing-connector.zip` from GitHub **Releases** (or zip the `wordpress-plugin/meta-ai-marketing-connector` folder).
2. In WordPress Admin go to **Plugins → Add New → Upload Plugin**, upload the ZIP, and click **Activate**.
3. Open **Meta AI Agent** in the left WordPress sidebar.
4. Enter your **AI API Key** (`Gemini` or `OpenRouter`), **Meta Page ID & Page Token**, **App Secret**, **Delivery Charges**, and optionally your **GitHub Repo (`owner/repo`) + GitHub PAT** so adding any new WooCommerce product auto-triggers the marketing agent.
5. Click **Save Meta AI Settings** and copy the **Mobile App Endpoint** + **Mobile App API Key**.

## 2. Connect the Mobile App (Android APK or Browser)
1. Install `MetaCommerceAgent.apk` on your Android phone (or open `mobile-app/www/index.html` / GitHub Pages).
2. Tap **Connect (⚙️)** in the bottom navigation bar.
3. Paste your **WordPress Store URL**, **Plugin App API Key (`ma_...`)**, and **GitHub Repo (`owner/repo`)**, then tap **Save & Sync**.
4. Use **Bio-Data** to audit daily AI actions, **Share & Ads** to view Blueprints & copy Group Share text, and **Orders** to call customers & tap **Confirm Order**!
