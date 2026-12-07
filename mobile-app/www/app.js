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

function getCfg() {
  return {
    wpUrl: localStorage.getItem("ma_wp_url") || "",
    apiKey: localStorage.getItem("ma_api_key") || "",
    ghRepo: localStorage.getItem("ma_gh_repo") || "",
  };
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
  if (cfg.wpUrl && cfg.apiKey) {
    try {
      const r = await fetch(`${cfg.wpUrl.replace(/\/$/, "")}/wp-json/meta-ai/v1/dashboard`, {
        headers: { "X-Meta-AI-Key": cfg.apiKey },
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
  document.getElementById("storeTitle").textContent = reportData.store_name || "Daily Agent Dashboard";
  render();
}

async function confirmOrder(orderId) {
  const cfg = getCfg();
  if (!cfg.wpUrl || !cfg.apiKey) {
    alert("Connect your WordPress Store URL & API Key in the Connect tab to update live orders.");
    return;
  }
  const r = await fetch(`${cfg.wpUrl.replace(/\/$/, "")}/wp-json/meta-ai/v1/orders/${orderId}/confirm`, {
    method: "POST",
    headers: { "X-Meta-AI-Key": cfg.apiKey },
  });
  if (r.ok) {
    alert(`Order #${orderId} confirmed and moved to Processing!`);
    syncAll();
  }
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
        <p class="meta-line" style="margin-bottom:12px;">🔥 <b>${reportData.hero_product?.name || "-"}</b> (${reportData.hero_product?.price || ""} ${reportData.currency || ""})</p>
        ${(reportData.agent_timeline || []).map(t => `<div class="timeline-item"><b>${t.step}</b><span>${t.summary}</span></div>`).join("")}
      </div>`;
  } else if (activeTab === "orders") {
    const list = reportData.orders_to_confirm || [];
    root.innerHTML = `
      <div class="card">
        <h2>AI-Closed Orders Ready for Human Call (${list.length})</h2>
        ${list.length === 0 ? '<p class="meta-line">No pending orders waiting for phone confirmation.</p>' : list.map(o => `
          <div class="order-card">
            <div class="order-head"><span>Order #${o.id} — ${o.customer_name}</span><span class="badge">${o.status}</span></div>
            <div class="meta-line">📞 ${o.phone || "N/A"}</div>
            <div class="meta-line">📍 ${o.address || "N/A"}</div>
            <div class="meta-line">🛍️ ${o.items} — <b>${o.total} ${o.currency || ""}</b></div>
            <div class="actions">
              <a class="btn btn-call" href="tel:${o.phone}">📞 Call Customer</a>
              <button class="btn btn-confirm" onclick="confirmOrder(${o.id})">✅ Confirm Order</button>
            </div>
          </div>`).join("")}
      </div>`;
  } else if (activeTab === "research") {
    const bp = reportData.market_blueprint || {};
    const imgUrl = reportData.creative?.public_image_url;
    root.innerHTML = `
      <div class="card">
        <h2>Market Research Blueprint (Score ${bp.demand_score || 85}/100)</h2>
        <p class="meta-line"><b>Target Buyers:</b> ${(bp.target_buyers || []).join(", ")}</p>
        <p class="meta-line"><b>Marketplaces:</b> ${(bp.top_marketplaces || []).join(", ")}</p>
        <p class="meta-line"><b>Benchmark:</b> ${bp.competitor_benchmark || ""}</p>
        <p class="meta-line"><b>Recommended Groups:</b> ${(bp.recommended_group_niches || []).join(", ")}</p>
      </div>
      <div class="card">
        <h2>Poster &amp; Group Ready-Share Pack</h2>
        ${imgUrl ? `<img class="poster-img" src="${imgUrl}" alt="Generated Poster" />` : ""}
        <p class="meta-line">${reportData.creative?.group_share_pack || ""}</p>
        <button id="copyGroupBtn" class="btn btn-copy">📋 Copy Group Share Text</button>
      </div>`;
    const copyBtn = document.getElementById("copyGroupBtn");
    if (copyBtn) {
      copyBtn.addEventListener("click", () => {
        navigator.clipboard.writeText(reportData.creative?.group_share_pack || "");
        alert("Copied Group Share text!");
      });
    }
  } else {
    const cfg = getCfg();
    root.innerHTML = `
      <div class="card">
        <h2>Connect Store &amp; GitHub Repo</h2>
        <div class="input-group"><label>WordPress / WooCommerce Store URL</label><input id="inWp" value="${cfg.wpUrl}" placeholder="https://yourstore.com" /></div>
        <div class="input-group"><label>Plugin App API Key (X-Meta-AI-Key)</label><input id="inKey" type="password" value="${cfg.apiKey}" placeholder="ma_..." /></div>
        <div class="input-group"><label>GitHub Repo (owner/repo) for Daily Report Sync</label><input id="inGh" value="${cfg.ghRepo}" placeholder="username/meta-commerce-ai-agent" /></div>
        <button class="btn btn-confirm" style="width:100%;" onclick="localStorage.setItem('ma_wp_url',inWp.value.trim());localStorage.setItem('ma_api_key',inKey.value.trim());localStorage.setItem('ma_gh_repo',inGh.value.trim());syncAll();alert('Saved & Syncing!')">💾 Save &amp; Sync</button>
      </div>`;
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
syncAll();
