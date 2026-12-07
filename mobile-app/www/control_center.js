/**
 * App-First Control Center:
 * - GitHub Auth, 1-Tap Fork, Sealed-Box Secrets Sync, Config Commit, & Workflow Triggers
 * - Full Meta OAuth (Facebook Page + Instagram Business + Messenger) + Permissions Inspector + Messenger Auto-Subscribe
 * - Threads Account Discovery
 * - Pre-Configured WooCommerce Plugin ZIP Export & Store Health Check
 */
(function (global) {
  const TEMPLATE_REPO = "nasibahanabinan/meta-commerce-ai-agent";
  const DEFAULT_META_APP_ID = "1607063841174427";
  const DEFAULT_PAGES_ORIGIN = "https://nasibahanabinan.github.io/meta-commerce-ai-agent/";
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
      metaAppId: DEFAULT_META_APP_ID,
      metaAppSecret: "",
      metaUserToken: "",
      metaPageId: "",
      metaPageName: "",
      metaPageToken: "",
      metaIgId: "",
      metaIgUsername: "",
      metaMessengerSubscribed: false,
      metaGrantedScopes: [],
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
      const merged = { ...defaults, ...saved };
      if (!merged.metaAppId) merged.metaAppId = DEFAULT_META_APP_ID;
      return merged;
    } catch {
      return defaults;
    }
  }

  function saveConfig(partial) {
    const merged = { ...loadConfig(), ...partial };
    if (!merged.wpApiKey) merged.wpApiKey = randomToken(26, "ma_");
    if (!merged.verifyToken) merged.verifyToken = randomToken(20);
    if (!merged.metaAppId) merged.metaAppId = DEFAULT_META_APP_ID;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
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
    const targetRepo = `${login}/meta-commerce-ai-agent`;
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

  function getOAuthRedirectUri(cfg) {
    const loc = global.location;
    const isWebHost = loc && /^https?:$/.test(loc.protocol) && !/^(localhost|127\.0\.0\.1)$/i.test(loc.hostname);
    if (isWebHost) {
      return `${loc.origin}${loc.pathname}`;
    }
    if (cfg && cfg.ghRepo && cfg.ghRepo.includes("/")) {
      const [owner, repo] = cfg.ghRepo.trim().split("/");
      return `https://${owner}.github.io/${repo}/`;
    }
    return DEFAULT_PAGES_ORIGIN;
  }

  function startMetaOAuth(cfg, includeOptionalIgEngage = false) {
    const appId = (cfg && cfg.metaAppId) || DEFAULT_META_APP_ID;
    const redirect = getOAuthRedirectUri(cfg);
    const scopes = [
      "pages_show_list",
      "pages_read_engagement",
      "pages_manage_posts",
      "pages_manage_engagement",
      "pages_manage_metadata",
      "pages_messaging",
      "instagram_basic",
      "instagram_content_publish",
      "business_management",
    ];
    if (includeOptionalIgEngage) {
      scopes.push("instagram_manage_comments", "instagram_manage_messages");
    }
    const scope = scopes.join(",");
    const url =
      `https://www.facebook.com/v21.0/dialog/oauth?client_id=${encodeURIComponent(appId)}` +
      `&redirect_uri=${encodeURIComponent(redirect)}` +
      `&response_type=token&state=meta_oauth_v2&scope=${encodeURIComponent(scope)}`;

    const isCapacitorNative = Boolean(global.Capacitor && global.Capacitor.isNativePlatform && global.Capacitor.isNativePlatform());
    if (isCapacitorNative) {
      global.open(url, "_system");
      return { openedExternal: true, redirect };
    }
    global.location.href = url;
    return { openedExternal: false, redirect };
  }

  function consumeOAuthResponse() {
    const hash = global.location.hash || "";
    const search = global.location.search || "";
    const hashParams = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);
    const queryParams = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);

    const token = hashParams.get("access_token") || queryParams.get("access_token");
    const err = hashParams.get("error_description") || queryParams.get("error_description") || hashParams.get("error") || queryParams.get("error");
    if (token || err) {
      history.replaceState(null, "", global.location.pathname);
    }
    return { token: token || null, error: err || null };
  }

  async function inspectMetaPermissions(token) {
    try {
      const r = await fetch(`https://graph.facebook.com/v21.0/me/permissions?access_token=${encodeURIComponent(token)}`);
      const data = await r.json();
      if (r.ok && Array.isArray(data.data)) {
        return data.data.filter((p) => p.status === "granted").map((p) => p.permission);
      }
    } catch {}
    return [];
  }

  async function discoverMetaPages(token) {
    if (!token) throw new Error("Connect via OAuth or paste a Meta User/Page Token.");
    const granted = await inspectMetaPermissions(token);
    const r = await fetch(
      `https://graph.facebook.com/v21.0/me/accounts?fields=id,name,access_token,tasks,instagram_business_account{id,username,profile_picture_url}&access_token=${encodeURIComponent(token)}`
    );
    const data = await r.json();
    if (r.ok && Array.isArray(data.data) && data.data.length > 0) {
      return {
        granted,
        pages: data.data.map((p) => ({
          id: p.id,
          name: p.name,
          access_token: p.access_token || token,
          ig_id: p.instagram_business_account?.id || "",
          ig_username: p.instagram_business_account?.username || "",
          tasks: p.tasks || [],
        })),
      };
    }

    const r2 = await fetch(
      `https://graph.facebook.com/v21.0/me?fields=id,name,instagram_business_account{id,username}&access_token=${encodeURIComponent(token)}`
    );
    const p2 = await r2.json();
    if (!r2.ok || p2.error) {
      throw new Error((p2.error && p2.error.message) || (data.error && data.error.message) || "Invalid Meta token");
    }
    return {
      granted,
      pages: [{
        id: p2.id,
        name: p2.name || "Connected Page",
        access_token: token,
        ig_id: p2.instagram_business_account?.id || "",
        ig_username: p2.instagram_business_account?.username || "",
        tasks: [],
      }],
    };
  }

  async function subscribePageToMessenger(pageId, pageToken) {
    if (!pageId || !pageToken) throw new Error("Select a Facebook Page first.");
    const body = new URLSearchParams({
      subscribed_fields: "messages,messaging_postbacks",
      access_token: pageToken,
    });
    const r = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/subscribed_apps`, {
      method: "POST",
      body,
    });
    const data = await r.json();
    if (!r.ok || !data.success) {
      throw new Error((data.error && data.error.message) || "Could not subscribe page to Messenger webhook.");
    }
    return true;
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
    DEFAULT_META_APP_ID,
    loadConfig,
    saveConfig,
    githubGetUserAndFork,
    githubSyncAll,
    githubTriggerWorkflow,
    githubGetRuns,
    getOAuthRedirectUri,
    startMetaOAuth,
    consumeOAuthResponse,
    discoverMetaPages,
    subscribePageToMessenger,
    discoverThreadsAccount,
    exportWooCommercePluginZip,
    testStoreConnection,
  };
})(window);
