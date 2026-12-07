const DEMO_DATA = {
  store_name: "Demo Fashion & Tech BD",
  currency: "BDT",
  hero_product: { id: 101, name: "Pro ANC Wireless Earbuds V5.4", price: "1490" },
  market_blueprint: {
    demand_score: 91,
    target_buyers: ["University students", "Remote commuters", "Gift buyers (18-36)"],
    top_marketplaces: ["Daraz", "Pickaboo", "Facebook Gadget Pages"],
    competitor_benchmark: "Competitors average 1,850-2,200 BDT without 7-day replacement guarantee.",
    recommended_group_niches: ["Tech Deals Bangladesh", "Gadget Lovers Community", "Online Shopping BD"],
    winning_hook: "36H Battery + Deep ANC at 1,490 BDT Only!",
  },
  creative: {
    public_image_url: "",
    group_share_pack: "Pro ANC Wireless Earbuds V5.4 এখন মাত্র ১,৪৯০ টাকায়! সারা দেশে ক্যাশ অন ডেলিভারি। অর্ডার করতে ইনবক্স করুন।",
  },
  published_posts: [
    { platform: "facebook_page", id: "demo_fb_1" },
    { platform: "instagram", id: "demo_ig_1" },
    { platform: "threads", id: "demo_th_1" },
  ],
  engagement: { total_reactions: 142, total_comments: 29, replies_sent: 24 },
  orders_to_confirm: [
    {
      id: 1042,
      status: "on-hold",
      customer_name: "Tanvir Ahmed",
      phone: "01711000000",
      address: "House 14, Road 6, Dhanmondi, Dhaka",
      items: "Pro ANC Wireless Earbuds V5.4 x1",
      total: "1550",
      currency: "BDT",
      source: "messenger_ai_closer",
    },
  ],
  agent_timeline: [
    { step: "1. CatalogAnalystAgent", summary: "Selected Hero Product #101: Pro ANC Wireless Earbuds V5.4" },
    { step: "2. MarketBlueprintAgent", summary: "Analyzed marketplaces & built Target Buyer Blueprint (Score 91/100)" },
    { step: "3. CreativeStudioAgent", summary: "Generated 1080x1080 branded poster & bilingual captions" },
    { step: "4. MetaPublisherAgent", summary: "Published to Facebook Page, Instagram Business & Threads" },
    { step: "5. EngagementAgent", summary: "Replied naturally to 24 product inquiries & guided buyers to DM" },
    { step: "6. SalesCloserAgent", summary: "Closed 1 order in Messenger DM -> awaiting human phone confirmation" },
  ],
};

let activeTab = "biodata";
let reportData = DEMO_DATA;
let discoveredPages = [];
let workflowRuns = [];
let hubStatusMsg = "";

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getCfg() {
  return window.MetaControlHub ? window.MetaControlHub.loadConfig() : { wpUrl: "", wpApiKey: "", ghRepo: "" };
}

function readControlFormIntoCfg() {
  const g = (id) => {
    const el = document.getElementById(id);
    return el ? el.value.trim() : undefined;
  };
  const patch = {};
  const map = {
    inGhToken: "ghToken",
    inGhRepo: "ghRepo",
    inWpUrl: "wpUrl",
    inStoreName: "storeName",
    inCurrency: "currency",
    inDelivery: "deliveryPolicy",
    inAiKey: "aiKey",
    inImgbbKey: "imgbbKey",
    inMetaAppId: "metaAppId",
    inMetaAppSecret: "metaAppSecret",
    inMetaUserToken: "metaUserToken",
    inPageId: "metaPageId",
    inPageToken: "metaPageToken",
    inIgId: "metaIgId",
    inThreadsToken: "metaThreadsToken",
    inThreadsId: "metaThreadsId",
    inTgToken: "tgBotToken",
    inTgChat: "tgChatId",
  };
  for (const [elId, key] of Object.entries(map)) {
    const val = g(elId);
    if (val !== undefined) patch[key] = val;
  }
  return window.MetaControlHub.saveConfig(patch);
}

async function syncAll() {
  const cfg = getCfg();
  let merged = JSON.parse(JSON.stringify(DEMO_DATA));

  if (cfg.ghRepo) {
    try {
      const r = await fetch(`https://raw.githubusercontent.com/${cfg.ghRepo}/main/state/daily_report.json?t=${Date.now()}`);
      if (r.ok) merged = await r.json();
    } catch (e) { console.warn("GitHub report fetch skipped", e); }
  }
  if (cfg.wpUrl && cfg.wpApiKey) {
    try {
      const r = await fetch(`${cfg.wpUrl.replace(/\/$/, "")}/wp-json/meta-ai/v1/dashboard`, {
        headers: { "X-Meta-AI-Key": cfg.wpApiKey },
      });
      if (r.ok) {
        const wp = await r.json();
        merged.store_name = wp.store_name || merged.store_name;
        merged.all_orders = wp.orders || [];
        merged.orders_to_confirm = merged.all_orders.filter(o => o.status === "on-hold" || o.status === "pending");
        merged.recent_dm_leads = wp.leads || [];
      }
    } catch (e) { console.warn("WordPress dashboard sync error", e); }
  }
  reportData = merged;
  document.getElementById("storeTitle").textContent = reportData.store_name || cfg.storeName || "Daily Agent Dashboard";
  render();
}

async function confirmOrder(orderId) {
  const cfg = getCfg();
  if (!cfg.wpUrl || !cfg.wpApiKey) {
    alert("Complete Setup & Hub first so your Store URL & API Key are connected.");
    return;
  }
  const r = await fetch(`${cfg.wpUrl.replace(/\/$/, "")}/wp-json/meta-ai/v1/orders/${orderId}/confirm`, {
    method: "POST",
    headers: { "X-Meta-AI-Key": cfg.wpApiKey },
  });
  if (r.ok) {
    alert(`Order #${orderId} confirmed and moved to Processing!`);
    syncAll();
  }
}

function setHubStatus(msg) {
  hubStatusMsg = msg;
  const box = document.getElementById("hubStatus");
  if (box) box.innerHTML = msg;
}

function renderControlTab(root) {
  const cfg = window.MetaControlHub.saveConfig({});
  const cleanWp = (cfg.wpUrl || "https://yourstore.com").replace(/\/$/, "");
  const webhookUrl = `${cleanWp}/wp-json/meta-ai/v1/meta-webhook`;
  const redirectUri = window.MetaControlHub.getOAuthRedirectUri(cfg);
  const hasMsgScope = (cfg.metaGrantedScopes || []).includes("pages_messaging");
  const hasIgScope = (cfg.metaGrantedScopes || []).includes("instagram_content_publish");

  root.innerHTML = `
    <div class="card">
      <span class="step-badge">STEP 1 • GITHUB CONTROL</span>
      <h2>Connect &amp; Auto-Fork GitHub</h2>
      <div class="input-group"><label>GitHub Personal Access Token (repo + workflow scope)</label><input id="inGhToken" type="password" value="${esc(cfg.ghToken)}" placeholder="ghp_..." /></div>
      <div class="input-group"><label>GitHub Repository (owner/repo)</label><input id="inGhRepo" value="${esc(cfg.ghRepo)}" placeholder="username/meta-commerce-ai-agent" /></div>
      <div class="actions">
        <button id="btnGhConnect" class="btn btn-call">🔗 Connect &amp; Auto-Fork</button>
      </div>
    </div>

    <div class="card">
      <span class="step-badge">STEP 2 • STORE &amp; AI BRAIN</span>
      <h2>WooCommerce &amp; OpenRouter / Gemini</h2>
      <div class="input-group"><label>WordPress / WooCommerce Store URL</label><input id="inWpUrl" value="${esc(cfg.wpUrl)}" placeholder="https://yourstore.com" /></div>
      <div class="grid-2">
        <div class="input-group"><label>Store Name</label><input id="inStoreName" value="${esc(cfg.storeName)}" /></div>
        <div class="input-group"><label>Currency</label><input id="inCurrency" value="${esc(cfg.currency)}" /></div>
      </div>
      <div class="input-group"><label>OpenRouter (sk-or-...) or Gemini API Key</label><input id="inAiKey" type="password" value="${esc(cfg.aiKey)}" placeholder="sk-or-v1-... or AIza..." /></div>
      <div class="input-group"><label>Delivery Charges &amp; Policy</label><input id="inDelivery" value="${esc(cfg.deliveryPolicy)}" /></div>
      <div class="grid-2">
        <div class="input-group"><label>ImgBB API Key (for IG Posters)</label><input id="inImgbbKey" type="password" value="${esc(cfg.imgbbKey)}" placeholder="Optional" /></div>
        <div class="input-group"><label>Telegram Bot Token (Alerts)</label><input id="inTgToken" type="password" value="${esc(cfg.tgBotToken)}" placeholder="Optional" /></div>
      </div>
      <div class="input-group"><label>Telegram Chat ID</label><input id="inTgChat" value="${esc(cfg.tgChatId)}" placeholder="Optional" /></div>
    </div>

    <div class="card">
      <span class="step-badge">STEP 3 • META OAUTH (FACEBOOK • INSTAGRAM • MESSENGER • THREADS)</span>
      <h2>1-Click OAuth Social Connector</h2>
      <div class="kpi-grid" style="margin-bottom:10px;">
        <div class="kpi"><b style="font-size:14px;">${cfg.metaPageId ? "✅ Connected" : "⚪ Pending"}</b><span>Facebook Page</span></div>
        <div class="kpi"><b style="font-size:14px;">${cfg.metaIgId ? "✅ Linked" : (hasIgScope ? "🟡 Link IG" : "⚪ Pending")}</b><span>Instagram</span></div>
        <div class="kpi"><b style="font-size:14px;">${cfg.metaMessengerSubscribed ? "✅ Active" : (hasMsgScope ? "🟡 Ready" : "⚪ Pending")}</b><span>Messenger DM</span></div>
      </div>
      <div class="actions" style="margin-bottom:8px;">
        <button id="btnMetaOAuth" class="btn btn-purple">🔐 Connect Facebook + IG + Messenger (OAuth)</button>
      </div>
      <label class="meta-line" style="display:flex;align-items:center;gap:6px;margin-bottom:10px;cursor:pointer;">
        <input id="chkIgEngage" type="checkbox" /> Include optional IG comments/messages scopes (if enabled in Meta App)
      </label>
      <div class="status-box" style="margin-bottom:10px;">
        <b>OAuth Redirect URI</b> (add once in Meta App → Facebook Login → Valid OAuth Redirect URIs):<br/>
        <code>${esc(redirectUri)}</code>
        <button id="btnCopyOAuthUrl" class="btn btn-secondary" style="width:100%;margin-top:6px;">📋 Copy Redirect URI</button>
      </div>
      <div class="grid-2">
        <div class="input-group"><label>Meta App ID</label><input id="inMetaAppId" value="${esc(cfg.metaAppId)}" /></div>
        <div class="input-group"><label>Meta App Secret (HMAC)</label><input id="inMetaAppSecret" type="password" value="${esc(cfg.metaAppSecret)}" placeholder="Optional" /></div>
      </div>
      <div class="input-group"><label>OAuth / Access Token (auto-filled after OAuth, or paste manually)</label><input id="inMetaUserToken" type="password" value="${esc(cfg.metaUserToken)}" placeholder="Auto-filled by OAuth..." /></div>
      <div class="actions">
        <button id="btnDiscoverPages" class="btn btn-call">🔍 Refresh Connected Pages &amp; IG</button>
        ${cfg.metaUserToken ? `<button id="btnCopyUserToken" class="btn btn-secondary">📋 Copy Token</button>` : ""}
      </div>
      <div id="discoveredPagesBox" style="margin-top:10px;">
        ${discoveredPages.map((p, idx) => `
          <div class="page-card ${cfg.metaPageId === p.id ? "selected" : ""}">
            <div class="order-head"><span>📘 ${esc(p.name)}</span><span class="badge done">ID: ${esc(p.id)}</span></div>
            <div class="meta-line">Instagram Business: ${p.ig_id ? `@${esc(p.ig_username || "linked")} (${esc(p.ig_id)})` : "Not linked to this page"}</div>
            <button class="btn btn-confirm pick-page-btn" data-idx="${idx}" style="width:100%;margin-top:6px;">✅ Select Page &amp; Connect Messenger + IG</button>
          </div>
        `).join("")}
      </div>
      <div class="grid-2" style="margin-top:8px;">
        <div class="input-group"><label>Selected Page ID</label><input id="inPageId" value="${esc(cfg.metaPageId)}" /></div>
        <div class="input-group"><label>IG Business Account ID</label><input id="inIgId" value="${esc(cfg.metaIgId)}" /></div>
      </div>
      <div class="input-group"><label>Page Access Token</label><input id="inPageToken" type="password" value="${esc(cfg.metaPageToken)}" /></div>
      <button id="btnSubMessenger" class="btn btn-call" style="width:100%;margin-bottom:10px;">💬 Subscribe Selected Page to Messenger DM Webhook</button>
      <div class="grid-2">
        <div class="input-group"><label>Threads Access Token (Optional)</label><input id="inThreadsToken" type="password" value="${esc(cfg.metaThreadsToken)}" /></div>
        <div class="input-group"><label>Threads User ID (Optional)</label><input id="inThreadsId" value="${esc(cfg.metaThreadsId)}" /></div>
      </div>
      <button id="btnDiscoverThreads" class="btn btn-secondary" style="width:100%;">🧵 Auto-Fetch Threads User ID from Token</button>
      <div class="status-box">
        <b>Messenger Webhook Info (baked into your Plugin ZIP):</b><br/>
        URL: <code>${esc(webhookUrl)}</code><br/>
        Verify Token: <code>${esc(cfg.verifyToken)}</code>
      </div>
    </div>

    <div class="card">
      <span class="step-badge">STEP 4 • DEPLOY TO GITHUB &amp; WORDPRESS</span>
      <h2>Zero-Code Deploy &amp; Plugin ZIP</h2>
      <div class="actions">
        <button id="btnSyncGitHub" class="btn btn-confirm">☁️ Push Secrets &amp; Config to GitHub</button>
        <button id="btnExportZip" class="btn btn-copy">📦 Download Pre-Configured Plugin (.zip)</button>
      </div>
      <div class="actions">
        <button id="btnVerifyStore" class="btn btn-secondary">🔌 Verify WordPress Connection</button>
      </div>
      <div id="hubStatus" class="status-box">${hubStatusMsg || "Ready: Tap Connect OAuth above, push to GitHub, then download &amp; install the Plugin ZIP in WordPress."}</div>
    </div>

    <div class="card">
      <span class="step-badge">STEP 5 • REMOTE AGENT CONTROL</span>
      <h2>Run &amp; Monitor Marketing Pipeline</h2>
      <div class="actions">
        <button id="btnRunDry" class="btn btn-secondary">🧪 Test Run (Dry)</button>
        <button id="btnRunLive" class="btn btn-confirm">🚀 Run Campaign Live</button>
        <button id="btnRunEng" class="btn btn-call">💬 Sync DM &amp; Comments</button>
      </div>
      <button id="btnRefreshRuns" class="btn btn-secondary" style="width:100%;margin-top:8px;">↻ Check GitHub Workflow Runs</button>
      <div id="runsBox" style="margin-top:10px;">
        ${workflowRuns.map(r => `
          <div class="timeline-item">
            <b>${esc(r.name)} — ${esc(r.conclusion || r.status)}</b>
            <span>${esc(new Date(r.created_at).toLocaleString())}</span>
          </div>`).join("")}
      </div>
    </div>
  `;

  document.getElementById("btnGhConnect").onclick = async () => {
    const c = readControlFormIntoCfg();
    if (!c.ghToken) return setHubStatus("⚠️ Enter your GitHub Personal Access Token first.");
    setHubStatus("⏳ Connecting to GitHub & checking fork...");
    try {
      const res = await window.MetaControlHub.githubGetUserAndFork(c.ghToken, true);
      window.MetaControlHub.saveConfig({ ghRepo: res.repo });
      setHubStatus(`✅ Connected as <b>${esc(res.login)}</b>! Repo ready: <b>${esc(res.repo)}</b>`);
      render();
    } catch (e) { setHubStatus(`❌ GitHub Error: ${esc(e.message)}`); }
  };

  document.getElementById("btnMetaOAuth").onclick = () => {
    const c = readControlFormIntoCfg();
    const incIg = Boolean(document.getElementById("chkIgEngage")?.checked);
    try {
      const res = window.MetaControlHub.startMetaOAuth(c, incIg);
      if (res.openedExternal) {
        setHubStatus(`🌐 Opened Meta OAuth in browser! After approving, copy the token from the web studio and paste below.`);
      }
    } catch (e) { setHubStatus(`⚠️ ${esc(e.message)}`); }
  };

  document.getElementById("btnCopyOAuthUrl").onclick = () => {
    navigator.clipboard.writeText(redirectUri);
    setHubStatus(`📋 Copied OAuth Redirect URI: <code>${esc(redirectUri)}</code>`);
  };

  const copyTokBtn = document.getElementById("btnCopyUserToken");
  if (copyTokBtn) {
    copyTokBtn.onclick = () => {
      navigator.clipboard.writeText(cfg.metaUserToken || "");
      setHubStatus("📋 Copied OAuth Token! You can paste it into your Android APK if needed.");
    };
  }

  document.getElementById("btnDiscoverPages").onclick = async () => {
    const c = readControlFormIntoCfg();
    const tok = c.metaUserToken || c.metaPageToken;
    setHubStatus("⏳ Discovering Facebook Pages, Messenger & Instagram Business accounts...");
    try {
      const res = await window.MetaControlHub.discoverMetaPages(tok);
      discoveredPages = res.pages;
      const patch = { metaGrantedScopes: res.granted || [] };
      if (discoveredPages.length === 1) {
        const p = discoveredPages[0];
        Object.assign(patch, {
          metaPageId: p.id, metaPageName: p.name, metaPageToken: p.access_token,
          metaIgId: p.ig_id, metaIgUsername: p.ig_username,
        });
      }
      window.MetaControlHub.saveConfig(patch);
      setHubStatus(`✅ Found ${discoveredPages.length} Facebook Page(s). Tap Select Page below!`);
      render();
    } catch (e) { setHubStatus(`❌ Meta Error: ${esc(e.message)}`); }
  };

  document.querySelectorAll(".pick-page-btn").forEach(btn => {
    btn.onclick = async () => {
      const p = discoveredPages[Number(btn.dataset.idx)];
      let subOk = false;
      try {
        subOk = await window.MetaControlHub.subscribePageToMessenger(p.id, p.access_token);
      } catch {}
      window.MetaControlHub.saveConfig({
        metaPageId: p.id, metaPageName: p.name, metaPageToken: p.access_token,
        metaIgId: p.ig_id, metaIgUsername: p.ig_username, metaMessengerSubscribed: subOk,
      });
      setHubStatus(`✅ Connected <b>${esc(p.name)}</b>${p.ig_id ? " + Instagram" : ""}${subOk ? " + Messenger Subscribed" : ""}!`);
      render();
    };
  });

  document.getElementById("btnSubMessenger").onclick = async () => {
    const c = readControlFormIntoCfg();
    setHubStatus("⏳ Subscribing page to Messenger DM webhook...");
    try {
      await window.MetaControlHub.subscribePageToMessenger(c.metaPageId, c.metaPageToken);
      window.MetaControlHub.saveConfig({ metaMessengerSubscribed: true });
      setHubStatus("✅ Page subscribed to Messenger DM (`messages`, `messaging_postbacks`)!");
      render();
    } catch (e) { setHubStatus(`⚠️ Messenger Subscribe Note: ${esc(e.message)} (Verify Webhook Callback URL in Meta App first!)`); }
  };

  document.getElementById("btnDiscoverThreads").onclick = async () => {
    const c = readControlFormIntoCfg();
    if (!c.metaThreadsToken) return setHubStatus("⚠️ Paste a Threads Token first.");
    try {
      const t = await window.MetaControlHub.discoverThreadsAccount(c.metaThreadsToken);
      window.MetaControlHub.saveConfig({ metaThreadsId: t.id, metaThreadsUsername: t.username });
      setHubStatus(`✅ Connected Threads: @${esc(t.username || t.id)} (${esc(t.id)})`);
      render();
    } catch (e) { setHubStatus(`❌ Threads Error: ${esc(e.message)}`); }
  };

  document.getElementById("btnSyncGitHub").onclick = async () => {
    const c = readControlFormIntoCfg();
    setHubStatus("⏳ Encrypting secrets with LibSodium & pushing to GitHub...");
    try {
      const res = await window.MetaControlHub.githubSyncAll(c);
      setHubStatus(`✅ Synced <code>config/agent_config.json</code> &amp; encrypted ${res.pushed.length} secrets (${esc(res.pushed.join(", "))}) to <b>${esc(res.repo)}</b>!`);
    } catch (e) { setHubStatus(`❌ Sync Failed: ${esc(e.message)}`); }
  };

  document.getElementById("btnExportZip").onclick = async () => {
    const c = readControlFormIntoCfg();
    try {
      await window.MetaControlHub.exportWooCommercePluginZip(c);
      setHubStatus(`📦 Generated <b>meta-ai-marketing-connector.zip</b> with all your keys baked in! Upload &amp; Activate it in WordPress → Plugins → Add New.`);
    } catch (e) { setHubStatus(`❌ ZIP Error: ${esc(e.message)}`); }
  };

  document.getElementById("btnVerifyStore").onclick = async () => {
    const c = readControlFormIntoCfg();
    setHubStatus("⏳ Pinging WordPress store plugin...");
    try {
      const h = await window.MetaControlHub.testStoreConnection(c);
      setHubStatus(`✅ Connected to <b>${esc(h.store_name)}</b>! WooCommerce: ${h.woocommerce_active ? "Active" : "Missing"} | Products: ${h.products_count}`);
    } catch (e) { setHubStatus(`❌ Store Connection Error: ${esc(e.message)}`); }
  };

  const triggerRun = async (mode, dryRun) => {
    const c = readControlFormIntoCfg();
    setHubStatus(`⏳ Triggering GitHub workflow (${mode}, dry_run=${dryRun})...`);
    try {
      await window.MetaControlHub.githubTriggerWorkflow(c, mode, dryRun);
      setHubStatus(`🚀 Workflow triggered! Tap <b>Check GitHub Workflow Runs</b> in a few seconds to monitor progress.`);
    } catch (e) { setHubStatus(`❌ Trigger Failed: ${esc(e.message)}`); }
  };
  document.getElementById("btnRunDry").onclick = () => triggerRun("daily", true);
  document.getElementById("btnRunLive").onclick = () => triggerRun("daily", false);
  document.getElementById("btnRunEng").onclick = () => triggerRun("engagement", false);

  document.getElementById("btnRefreshRuns").onclick = async () => {
    const c = readControlFormIntoCfg();
    try {
      workflowRuns = await window.MetaControlHub.githubGetRuns(c);
      render();
    } catch (e) { setHubStatus(`❌ Could not fetch runs: ${esc(e.message)}`); }
  };
}

function render() {
  const root = document.getElementById("content");
  if (activeTab === "biodata") {
    const ordersCount = (reportData.orders_to_confirm || []).length;
    root.innerHTML = `
      <div class="card">
        <h2>Today's Agent Bio-Data</h2>
        <div class="kpi-grid">
          <div class="kpi"><b>${(reportData.published_posts || []).length}</b><span>Meta Posts</span></div>
          <div class="kpi"><b>${reportData.engagement?.total_reactions || 0}</b><span>Reactions</span></div>
          <div class="kpi"><b>${ordersCount}</b><span>Pending Calls</span></div>
        </div>
      </div>
      <div class="card">
        <h2>Hero Product &amp; Timeline</h2>
        <p class="meta-line" style="margin-bottom:12px;">🔥 <b>${esc(reportData.hero_product?.name || "-")}</b> (${esc(reportData.hero_product?.price || "")} ${esc(reportData.currency || "")})</p>
        ${(reportData.agent_timeline || []).map(t => `<div class="timeline-item"><b>${esc(t.step)}</b><span>${esc(t.summary)}</span></div>`).join("")}
      </div>`;
  } else if (activeTab === "orders") {
    const list = reportData.orders_to_confirm || [];
    root.innerHTML = `
      <div class="card">
        <h2>AI-Closed Orders Ready for Human Call (${list.length})</h2>
        ${list.length === 0 ? '<p class="meta-line">No pending orders waiting for phone confirmation.</p>' : list.map(o => `
          <div class="order-card">
            <div class="order-head"><span>Order #${esc(o.id)} — ${esc(o.customer_name)}</span><span class="badge">${esc(o.status)}</span></div>
            <div class="meta-line">📞 ${esc(o.phone || "N/A")}</div>
            <div class="meta-line">📍 ${esc(o.address || "N/A")}</div>
            <div class="meta-line">🛍️ ${esc(o.items)} — <b>${esc(o.total)} ${esc(o.currency || "")}</b></div>
            <div class="actions">
              <a class="btn btn-call" href="tel:${esc(o.phone)}">📞 Call Customer</a>
              <button class="btn btn-confirm" onclick="confirmOrder(${Number(o.id)})">✅ Confirm Order</button>
            </div>
          </div>`).join("")}
      </div>`;
  } else if (activeTab === "research") {
    const bp = reportData.market_blueprint || {};
    const imgUrl = reportData.creative?.public_image_url;
    root.innerHTML = `
      <div class="card">
        <h2>Market Research Blueprint (Score ${esc(bp.demand_score || 85)}/100)</h2>
        <p class="meta-line"><b>Target Buyers:</b> ${esc((bp.target_buyers || []).join(", "))}</p>
        <p class="meta-line"><b>Marketplaces:</b> ${esc((bp.top_marketplaces || []).join(", "))}</p>
        <p class="meta-line"><b>Benchmark:</b> ${esc(bp.competitor_benchmark || "")}</p>
        <p class="meta-line"><b>Recommended Groups:</b> ${esc((bp.recommended_group_niches || []).join(", "))}</p>
      </div>
      <div class="card">
        <h2>Poster &amp; Group Ready-Share Pack</h2>
        ${imgUrl ? `<img class="poster-img" src="${esc(imgUrl)}" alt="Generated Poster" />` : ""}
        <p class="meta-line">${esc(reportData.creative?.group_share_pack || "")}</p>
        <button id="copyGroupBtn" class="btn btn-copy" style="width:100%;margin-top:8px;">📋 Copy Group Share Text</button>
      </div>`;
    const copyBtn = document.getElementById("copyGroupBtn");
    if (copyBtn) {
      copyBtn.addEventListener("click", () => {
        navigator.clipboard.writeText(reportData.creative?.group_share_pack || "");
        alert("Copied Group Share text!");
      });
    }
  } else {
    renderControlTab(root);
  }
}

document.querySelectorAll(".nav-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    activeTab = btn.dataset.tab;
    render();
  });
});

document.getElementById("refreshBtn").addEventListener("click", syncAll);

(async function boot() {
  const oauth = window.MetaControlHub && window.MetaControlHub.consumeOAuthResponse();
  if (oauth && (oauth.token || oauth.error)) {
    activeTab = "control";
    document.querySelectorAll(".nav-btn").forEach(b => b.classList.toggle("active", b.dataset.tab === "control"));
    if (oauth.error) {
      hubStatusMsg = `❌ Meta OAuth Error: ${esc(oauth.error)}. Copy the Redirect URI above into Meta App → Facebook Login → Valid OAuth Redirect URIs.`;
    } else if (oauth.token) {
      window.MetaControlHub.saveConfig({ metaUserToken: oauth.token });
      try {
        const res = await window.MetaControlHub.discoverMetaPages(oauth.token);
        discoveredPages = res.pages;
        const patch = { metaGrantedScopes: res.granted || [] };
        if (discoveredPages.length === 1) {
          const p = discoveredPages[0];
          let subOk = false;
          try { subOk = await window.MetaControlHub.subscribePageToMessenger(p.id, p.access_token); } catch {}
          Object.assign(patch, {
            metaPageId: p.id, metaPageName: p.name, metaPageToken: p.access_token,
            metaIgId: p.ig_id, metaIgUsername: p.ig_username, metaMessengerSubscribed: subOk,
          });
        }
        window.MetaControlHub.saveConfig(patch);
        hubStatusMsg = `✅ Meta OAuth connected! Found ${discoveredPages.length} Page(s) &amp; synced permissions.`;
      } catch (e) {
        hubStatusMsg = `⚠️ OAuth token received, tap Refresh Connected Pages: ${esc(e.message)}`;
      }
    }
  }
  syncAll();
})();
