/**
 * App-First Control Center:
 * - GitHub Auth, 1-Tap Fork, Sealed-Box Secrets Sync, Config Commit, & Workflow Triggers
 * - Meta Page/Messenger/IG/Threads Discovery & OAuth Callback Capture
 * - Pre-Configured WooCommerce Plugin ZIP Export & Store Health Check
 */
(function (global) {
  const TEMPLATE_REPO = "nasibahanabinan/meta-commerce-ai-agent";
  const STORAGE_KEY = "ma_control_cfg_v2";

  function randomToken(len, prefix = "") {
    const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    const arr = new Uint8Array(len);
    crypto.getRandomValues(arr);
    let out = prefix;
    for (let i = 0; i < len; i++) out += chars[arr[i] % chars.length];
    return out;
  }

  function loadConfig() {
    const defaults = {
      ghToken: localStorage.getItem("ma_gh_token") || "",
      ghRepo: localStorage.getItem("ma_gh_repo") || "",
      wpUrl: localStorage.getItem("ma_wp_url") || "",
      wpApiKey: localStorage.getItem("ma_api_key") || "",
      verifyToken: "",
      aiKey: "",
      imgbbKey: "",
      metaAppId: "",
      metaAppSecret: "",
      metaUserToken: "",
      metaPageId: "",
      metaPageName: "",
      metaPageToken: "",
      metaIgId: "",
      metaIgUsername: "",
      metaThreadsId: "",
      metaThreadsToken: "",
      metaThreadsUsername: "",
      storeName: "My E-Commerce Brand",
      currency: "BDT",
      targetLanguage: "bilingual",
      deliveryPolicy: "Inside City: 60 BDT, Outside City: 120 BDT (Cash on Delivery)",
      brandPrimary: "#0F172A",
      brandAccent: "#F97316",
      tgBotToken: "",
      tgChatId: "",
    };
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return { ...defaults, ...saved };
    } catch {
      return defaults;
    }
  }

  function saveConfig(partial) {
    const merged = { ...loadConfig(), ...partial };
    if (!merged.wpApiKey) merged.wpApiKey = randomToken(26, "ma_");
    if (!merged.verifyToken) merged.verifyToken = randomToken(20);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    // Keep legacy keys in sync for dashboard syncAll()
    localStorage.setItem("ma_wp_url", merged.wpUrl || "");
    localStorage.setItem("ma_api_key", merged.wpApiKey || "");
    localStorage.setItem("ma_gh_repo", merged.ghRepo || "");
    localStorage.setItem("ma_gh_token", merged.ghToken || "");
    return merged;
  }

  function b64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function bytesToB64(bytes) {
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  async function ghRequest(path, token, opts = {}) {
    const r = await fetch(`https://api.github.com${path}`, {
      ...opts,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        ...(opts.headers || {}),
      },
    });
    const text = await r.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch {}
    if (!r.ok) {
      throw new Error((json && json.message) || `GitHub HTTP ${r.status}`);
    }
    return json;
  }

  async function githubGetUserAndFork(token, autoFork = false) {
    const user = await ghRequest("/user", token);
    const login = user.login;
    let targetRepo = `${login}/meta-commerce-ai-agent`;
    let exists = false;
    try {
      await ghRequest(`/repos/${targetRepo}`, token);
      exists = true;
    } catch {
      exists = false;
    }
    if (!exists && autoFork) {
      await ghRequest(`/repos/${TEMPLATE_REPO}/forks`, token, { method: "POST" });
      for (let i = 0; i < 8; i++) {
        await new Promise((res) => setTimeout(res, 1500));
        try {
          await ghRequest(`/repos/${targetRepo}`, token);
          exists = true;
          break;
        } catch {}
      }
    }
    return { login, avatar: user.avatar_url, repo: targetRepo, exists };
  }

  function sealGitHubSecret(publicKeyB64, secretValue) {
    if (!global.nacl || !global.sealedBox) {
      throw new Error("Encryption library not loaded.");
    }
    const keyBytes = b64ToBytes(publicKeyB64);
    const msgBytes = new TextEncoder().encode(String(secretValue));
    const encrypted = global.sealedBox.seal(msgBytes, keyBytes);
    return bytesToB64(encrypted);
  }

  async function githubSyncAll(cfg) {
    if (!cfg.ghToken || !cfg.ghRepo) {
      throw new Error("Enter GitHub Token and Repository (owner/repo) first.");
    }
    const cleanUrl = (cfg.wpUrl || "").trim().replace(/\/$/, "");
    const repo = cfg.ghRepo.trim();

    // 1. Update config/agent_config.json
    const agentConfig = {
      store_name: cfg.storeName || "My E-Commerce Brand",
      store_url: cleanUrl,
      currency: cfg.currency || "BDT",
      target_language: cfg.targetLanguage || "bilingual",
      brand_tagline: "Premium Quality • Fast Cash on Delivery",
      brand_primary_color: cfg.brandPrimary || "#0F172A",
      brand_accent_color: cfg.brandAccent || "#F97316",
      daily_posts_limit: 2,
      publish_to: {
        facebook_page: Boolean(cfg.metaPageId && cfg.metaPageToken),
        instagram_business: Boolean(cfg.metaIgId),
        threads: Boolean(cfg.metaThreadsId && cfg.metaThreadsToken),
      },
      delivery_policy: cfg.deliveryPolicy || "Inside City: 60 BDT, Outside City: 120 BDT",
      timezone_offset_hours: 6,
    };

    let sha = undefined;
    try {
      const existing = await ghRequest(`/repos/${repo}/contents/config/agent_config.json`, cfg.ghToken);
      sha = existing.sha;
    } catch {}

    await ghRequest(`/repos/${repo}/contents/config/agent_config.json`, cfg.ghToken, {
      method: "PUT",
      body: JSON.stringify({
        message: "chore: sync store brand config from Mobile Control Center",
        content: bytesToB64(new TextEncoder().encode(JSON.stringify(agentConfig, null, 2) + "\n")),
        sha,
      }),
    });

    // 2. Push encrypted GitHub Actions Secrets
    const pub = await ghRequest(`/repos/${repo}/actions/secrets/public-key`, cfg.ghToken);
    const secretMap = {
      WC_STORE_URL: cleanUrl,
      WP_APP_API_KEY: cfg.wpApiKey,
      META_PAGE_ID: cfg.metaPageId,
      META_PAGE_TOKEN: cfg.metaPageToken,
      META_IG_ACCOUNT_ID: cfg.metaIgId,
      META_THREADS_USER_ID: cfg.metaThreadsId,
      META_THREADS_TOKEN: cfg.metaThreadsToken,
      IMGBB_API_KEY: cfg.imgbbKey,
      TELEGRAM_BOT_TOKEN: cfg.tgBotToken,
      TELEGRAM_CHAT_ID: cfg.tgChatId,
    };
    if (cfg.aiKey) {
      if (cfg.aiKey.startsWith("sk-or-")) {
        secretMap.OPENROUTER_API_KEY = cfg.aiKey;
      } else {
        secretMap.GEMINI_API_KEY = cfg.aiKey;
      }
    }

    const pushed = [];
    for (const [name, val] of Object.entries(secretMap)) {
      if (!val) continue;
      const encrypted_value = sealGitHubSecret(pub.key, val);
      await ghRequest(`/repos/${repo}/actions/secrets/${name}`, cfg.ghToken, {
        method: "PUT",
        body: JSON.stringify({ encrypted_value, key_id: pub.key_id }),
      });
      pushed.push(name);
    }

    return { pushed, repo };
  }

  async function githubTriggerWorkflow(cfg, mode = "daily", dryRun = false) {
    if (!cfg.ghToken || !cfg.ghRepo) throw new Error("Connect GitHub first.");
    await ghRequest(`/repos/${cfg.ghRepo.trim()}/actions/workflows/daily_marketing.yml/dispatches`, cfg.ghToken, {
      method: "POST",
      body: JSON.stringify({
        ref: "main",
        inputs: { mode, product_id: "0", dry_run: dryRun ? "true" : "false" },
      }),
    });
    return true;
  }

  async function githubGetRuns(cfg) {
    if (!cfg.ghToken || !cfg.ghRepo) return [];
    const data = await ghRequest(`/repos/${cfg.ghRepo.trim()}/actions/runs?per_page=5`, cfg.ghToken);
    return data.workflow_runs || [];
  }

  async function discoverMetaPages(token) {
    if (!token) throw new Error("Paste a Meta User or Page Token (or use 1-Click Connect).");
    const r = await fetch(
      `https://graph.facebook.com/v21.0/me/accounts?fields=id,name,access_token,instagram_business_account{id,username}&access_token=${encodeURIComponent(token)}`
    );
    const data = await r.json();
    if (r.ok && Array.isArray(data.data) && data.data.length > 0) {
      return data.data.map((p) => ({
        id: p.id,
        name: p.name,
        access_token: p.access_token || token,
        ig_id: p.instagram_business_account?.id || "",
        ig_username: p.instagram_business_account?.username || "",
      }));
    }

    // Fallback: user may have pasted a Page Access Token directly
    const r2 = await fetch(
      `https://graph.facebook.com/v21.0/me?fields=id,name,instagram_business_account{id,username}&access_token=${encodeURIComponent(token)}`
    );
    const p2 = await r2.json();
    if (!r2.ok || p2.error) {
      throw new Error((p2.error && p2.error.message) || (data.error && data.error.message) || "Invalid Meta token");
    }
    return [{
      id: p2.id,
      name: p2.name || "Connected Page",
      access_token: token,
      ig_id: p2.instagram_business_account?.id || "",
      ig_username: p2.instagram_business_account?.username || "",
    }];
  }

  async function discoverThreadsAccount(token) {
    const r = await fetch(
      `https://graph.threads.net/v1.0/me?fields=id,username&access_token=${encodeURIComponent(token)}`
    );
    const data = await r.json();
    if (!r.ok || data.error) {
      throw new Error((data.error && data.error.message) || "Invalid Threads token");
    }
    return { id: data.id, username: data.username || "" };
  }

  function startMetaOAuth(appId) {
    if (!appId) {
      throw new Error("Enter your Meta App ID first (or paste a token directly below).");
    }
    const redirect = global.location.href.split("#")[0].split("?")[0];
    const scope = [
      "pages_show_list",
      "pages_read_engagement",
      "pages_manage_posts",
      "pages_manage_engagement",
      "pages_messaging",
      "instagram_basic",
      "instagram_content_publish",
      "instagram_manage_comments",
    ].join(",");
    const url = `https://www.facebook.com/v21.0/dialog/oauth?client_id=${encodeURIComponent(appId)}&redirect_uri=${encodeURIComponent(redirect)}&response_type=token&scope=${encodeURIComponent(scope)}`;
    global.location.href = url;
  }

  function consumeOAuthHash() {
    const hash = global.location.hash || "";
    if (!hash.includes("access_token=")) return null;
    const params = new URLSearchParams(hash.slice(1));
    const token = params.get("access_token");
    if (token) {
      history.replaceState(null, "", global.location.pathname + global.location.search);
    }
    return token;
  }

  async function exportWooCommercePluginZip(cfg) {
    const updated = saveConfig(cfg);
    const prefilled = {
      ai_api_key: updated.aiKey || "",
      meta_page_id: updated.metaPageId || "",
      meta_page_token: updated.metaPageToken || "",
      meta_app_secret: updated.metaAppSecret || "",
      meta_ig_id: updated.metaIgId || "",
      meta_threads_id: updated.metaThreadsId || "",
      meta_threads_token: updated.metaThreadsToken || "",
      delivery_info: updated.deliveryPolicy || "Inside City: 60 BDT, Outside City: 120 BDT",
      store_language: updated.targetLanguage === "bilingual" ? "Bangla + English (Natural Friendly Tone)" : updated.targetLanguage,
      github_repo: updated.ghRepo || "",
      github_pat: updated.ghToken || "",
      app_api_key: updated.wpApiKey,
      verify_token: updated.verifyToken,
    };
    const blob = global.MetaAIPluginZip.generatePreconfiguredPluginZip(prefilled);
    const method = await global.MetaAIPluginZip.saveOrDownloadZip(blob, "meta-ai-marketing-connector.zip");
    return { method, updated };
  }

  async function testStoreConnection(cfg) {
    if (!cfg.wpUrl || !cfg.wpApiKey) throw new Error("Enter Store URL and export/activate the plugin first.");
    const clean = cfg.wpUrl.trim().replace(/\/$/, "");
    const r = await fetch(`${clean}/wp-json/meta-ai/v1/health`, {
      headers: { "X-Meta-AI-Key": cfg.wpApiKey },
    });
    const data = await r.json();
    if (!r.ok || !data.ok) throw new Error(data.message || `HTTP ${r.status}`);
    return data;
  }

  global.MetaControlHub = {
    loadConfig,
    saveConfig,
    githubGetUserAndFork,
    githubSyncAll,
    githubTriggerWorkflow,
    githubGetRuns,
    discoverMetaPages,
    discoverThreadsAccount,
    startMetaOAuth,
    consumeOAuthHash,
    exportWooCommercePluginZip,
    testStoreConnection,
  };
})(window);
