// assets/js/feed-web.js
(function () {
  const TEX_MAP = {
    gold: "var(--tex-gold)", tribal: "var(--tex-tribal)", muscle: "var(--tex-muscle)",
    moldy: "var(--tex-moldy)", sand: "var(--tex-sand)", shadow: "var(--tex-shadow)",
    shag: "var(--tex-shag)", trim: "var(--tex-trim)", fir: "var(--tex-fir)", timber: "var(--tex-timber)",
    dragon: "var(--tex-dragon)", peel: "var(--tex-peel)", snake: "var(--tex-snake)", snow: "var(--tex-snow)",
  };
  const TEX_KEYS = Object.keys(TEX_MAP);
  function esc(s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function getTrail() { try { return JSON.parse(localStorage.getItem("gp_taste_trail") || "[]"); } catch (_) { return []; } }
  function recordClick(item) {
    const trail = getTrail();
    trail.unshift({ id: item.id, kind: item.kind, tags: item.tags || [], era: item.lore_era || "" });
    try { localStorage.setItem("gp_taste_trail", JSON.stringify(trail.slice(0, 12))); } catch (_) {}
  }
  function scoreItem(item, trail) {
    if (!trail.length) return 0;
    let score = 0;
    const itemTags = new Set((item.tags || []).map((t) => t.toLowerCase()));
    trail.forEach((tr, idx) => {
      const weight = Math.max(1, 6 - idx);
      if (tr.id === item.id) return;
      if (tr.kind === item.kind) score += weight * 1.5;
      if (tr.era && item.lore_era && tr.era === item.lore_era) score += weight * 2;
      (tr.tags || []).forEach((tg) => { if (itemTags.has(String(tg).toLowerCase())) score += weight * 3; });
    });
    return score;
  }

  async function loadAllFeedItems() {
    const [feedRes, sortedRes, hubRes] = await Promise.allSettled([
      fetch("/data/feed.json", { cache: "no-store" }),
      fetch("/data/sorted_media.json", { cache: "no-store" }),
      fetch("/hub/manifest.json", { cache: "no-store" }),
    ]);
    let items = [];
    const seenImg = new Set();
    if (feedRes.status === "fulfilled" && feedRes.value.ok) {
      (await feedRes.value.json()).forEach((it) => { items.push(it); if (it.image) seenImg.add(String(it.image).toLowerCase()); });
    }
    if (sortedRes.status === "fulfilled" && sortedRes.value.ok) {
      (await sortedRes.value.json()).forEach((it) => {
        if (!it.image || !seenImg.has(String(it.image).toLowerCase())) {
          items.push(it); if (it.image) seenImg.add(String(it.image).toLowerCase());
        }
      });
    }
    if (hubRes.status === "fulfilled" && hubRes.value.ok) {
      const man = await hubRes.value.json();
      (man.art_pics || []).forEach((art, idx) => {
        const p = String(art.path || "");
        if (!p || seenImg.has(p.toLowerCase())) return;
        items.push({ id: "hub-" + idx, title: art.name || "Untitled Art", kind: "art", tags: ["art-hub"].concat(art.tags || []), posted_at: art.date || "2026-12-25", lore_year: art.lore_year || null, lore_era: art.lore_era || "", image: p, url: "/hub/", body: art.note || "Archived in the Art Hub.", pin_style: "dragon" });
      });
    }
    return items.map((it, i) => Object.assign({ pin_style: TEX_KEYS[i % TEX_KEYS.length] }, it));
  }

  function ensureModal() {
    let back = document.getElementById("gp-reader-modal");
    if (back) return back;
    back = document.createElement("div");
    back.id = "gp-reader-modal"; back.className = "gp-modal-back";
    back.innerHTML = `<div class="gp-modal-box"><div class="gp-modal-in"><button class="gp-modal-close" type="button">CLOSE [X]</button><div id="gp-modal-body"></div></div></div>`;
    document.body.appendChild(back);
    back.querySelector(".gp-modal-close").addEventListener("click", () => back.classList.remove("is-open"));
    back.addEventListener("click", (e) => { if (e.target === back) back.classList.remove("is-open"); });
    return back;
  }

  function openItemReader(item, allItems) {
    recordClick(item);
    const modal = ensureModal();
    const related = allItems.filter((x) => x.id !== item.id).map((x) => ({ item: x, s: scoreItem(x, [{ id: item.id, kind: item.kind, tags: item.tags, era: item.lore_era }]) })).sort((a, b) => b.s - a.s).slice(0, 3).map((r) => r.item);
    const bodyEl = modal.querySelector("#gp-modal-body");
    const imgHtml = item.image ? `<img src="${esc(item.image)}" alt="${esc(item.title)}" style="border:3px solid #000;margin:10px 0;max-height:360px;object-fit:contain;" />` : "";
    const ext = item.external || String(item.url || "").startsWith("http") ? ' target="_blank" rel="noopener"' : "";
    const jumpBtn = item.url ? `<a class="pin-open-btn" style="display:inline-block;margin-top:8px;" href="${esc(item.url)}"${ext}>Go To Page &rarr;</a>` : "";
    const loreTag = item.lore_year !== null && item.lore_year !== undefined ? `<span class="pin-badge is-lore">LORE YEAR: ${esc(item.lore_year)}</span>` : "";
    bodyEl.innerHTML = `<div class="pin-badges"><span class="pin-badge">${esc(item.kind || "post")}</span>${loreTag}<span class="pin-badge">POSTED ${esc(item.posted_at || "")}</span></div><h2 style="font-family:var(--poster);font-size:2rem;text-transform:uppercase;margin:0 0 8px;">${esc(item.title)}</h2>${imgHtml}<p style="font-family:var(--mono);font-size:0.84rem;line-height:1.6;">${esc(item.body || "")}</p>${jumpBtn}<div style="margin-top:16px;border-top:3px solid #000;padding-top:10px;"><strong style="font-family:var(--mono);font-size:0.74rem;">RECOMMENDED NEXT FROM THIS CARD:</strong><div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">${related.map((r) => `<button class="feed-pill" type="button" data-rel="${esc(r.id)}">${esc(r.title)}</button>`).join("")}</div></div>`;
    bodyEl.querySelectorAll("[data-rel]").forEach((btn) => btn.addEventListener("click", () => {
      const next = allItems.find((x) => x.id === btn.dataset.rel);
      if (next) openItemReader(next, allItems);
    }));
    modal.classList.add("is-open");
  }

  async function initSpotlight(allItems) {
    const host = document.getElementById("home-featured-picks");
    if (!host) return;
    const picks = allItems.filter((x) => x.featured === true).slice(0, 4);
    host.innerHTML = picks.map((p) => {
      const tex = TEX_MAP[p.pin_style] || "var(--tex-peel)";
      const img = p.image ? `<img class="spot-thumb" src="${esc(p.image)}" alt="${esc(p.title)}" loading="lazy" onerror="this.remove()" />` : "";
      const ext = p.external || String(p.url || "").startsWith("http") ? ' target="_blank" rel="noopener"' : "";
      return `<a class="spot-card" style="--spot-tex:${tex}" href="${esc(p.url || "/feed/")}"${ext}><div class="spot-card-in">${img}<span class="spot-kicker">${esc(p.kind || "page")} ${p.lore_era ? "// " + esc(p.lore_era) : ""}</span><h3>${esc(p.title)}</h3><p>${esc(p.body || "")}</p></div></a>`;
    }).join("");
  }

  async function initRoomGallery() {
    const host = document.getElementById("room-auto-gallery");
    if (!host) return;
    const bucket = host.dataset.bucket || "";
    try {
      const items = (await (await fetch("/data/sorted_media.json", { cache: "no-store" })).json()).filter((x) => x.bucket === bucket);
      if (!items.length) return;
      host.innerHTML = items.map((it) => `<div class="zine-shot-mat"><img src="${esc(it.image)}" alt="${esc(it.title)}" loading="lazy" onerror="this.parentElement.remove()" /><div class="zine-shot-cap">${esc(it.title)}</div></div>`).join("");
    } catch (_) {}
  }

  async function initMasonryFeed(allItems) {
    const grid = document.getElementById("gp-masonry"), ctrl = document.getElementById("gp-feed-controls");
    if (!grid || !ctrl) return;
    const trailNote = document.getElementById("gp-trail-note"), limit = Number(grid.dataset.limit || 0);
    let sortMode = "trail", filterKind = "all";

    function draw() {
      const trail = getTrail();
      if (trailNote) trailNote.textContent = trail.length ? "Trail active: prioritizing cards matching your recent picks (" + (trail[0].tags || []).slice(0, 3).join(", ") + ")" : "Click any card to teach the local Trail recommendation sort.";
      let list = allItems.slice();
      if (filterKind !== "all") list = list.filter((x) => x.kind === filterKind);
      if (sortMode === "trail") list.sort((a, b) => (scoreItem(b, trail) - scoreItem(a, trail)) || String(b.posted_at || "").localeCompare(String(a.posted_at || "")));
      else if (sortMode === "newest") list.sort((a, b) => String(b.posted_at || "").localeCompare(String(a.posted_at || "")));
      else list.sort(() => Math.random() - 0.5);
      if (limit > 0) list = list.slice(0, limit);

      grid.innerHTML = list.map((it) => {
        const sc = scoreItem(it, trail), tex = TEX_MAP[it.pin_style] || "var(--tex-gold)";
        const imgHtml = it.image ? `<div class="pin-media"><img src="${esc(it.image)}" alt="${esc(it.title)}" loading="lazy" onerror="this.parentElement.remove()" /></div>` : "";
        const loreBadge = it.lore_year !== null && it.lore_year !== undefined ? `<span class="pin-badge is-lore">${esc(it.lore_year)}${it.lore_era ? " &middot; " + esc(it.lore_era) : ""}</span>` : "";
        const recBadge = sc >= 4 ? `<span class="pin-badge is-rec">TRAIL MATCH</span>` : "";
        return `<article class="pin-card" style="--pin-tex:${tex}" data-id="${esc(it.id)}"><div class="pin-card-in">${imgHtml}<div class="pin-badges"><span class="pin-badge">${esc(it.kind || "post")}</span>${loreBadge}${recBadge}</div><h3>${esc(it.title)}</h3><p>${esc(it.body || "")}</p><div class="pin-foot"><span>POSTED ${esc(it.posted_at || "")}</span><button class="pin-open-btn" type="button">Open &rarr;</button></div></div></article>`;
      }).join("");

      grid.querySelectorAll(".pin-open-btn, .pin-card h3").forEach((el) => el.addEventListener("click", () => {
        const item = allItems.find((x) => x.id === el.closest(".pin-card").dataset.id);
        if (item) openItemReader(item, allItems);
      }));
    }

    const kinds = ["all", "game", "art", "blog", "lore", "tool"];
    ctrl.innerHTML = `<div class="feed-btn-row">${kinds.map((k) => `<button class="feed-pill${k === filterKind ? " is-active" : ""}" data-fk="${k}" type="button">${k}</button>`).join("")}</div><div class="feed-btn-row"><button class="feed-pill is-active" data-sm="trail" type="button">Trail (For You)</button><button class="feed-pill" data-sm="newest" type="button">Newest</button><button class="feed-pill" data-sm="shuffle" type="button">Shuffle</button></div>`;
    ctrl.querySelectorAll("[data-fk]").forEach((b) => b.addEventListener("click", () => { ctrl.querySelectorAll("[data-fk]").forEach((x) => x.classList.remove("is-active")); b.classList.add("is-active"); filterKind = b.dataset.fk; draw(); }));
    ctrl.querySelectorAll("[data-sm]").forEach((b) => b.addEventListener("click", () => { ctrl.querySelectorAll("[data-sm]").forEach((x) => x.classList.remove("is-active")); b.classList.add("is-active"); sortMode = b.dataset.sm; draw(); }));
    draw();
  }

  async function initTimeline(allItems) {
    const tl = document.getElementById("wa-timeline");
    if (!tl) return;
    const dated = allItems.filter((x) => x.lore_year !== null && x.lore_year !== undefined && x.lore_year !== "").sort((a, b) => Number(a.lore_year) - Number(b.lore_year));
    if (!dated.length) { tl.innerHTML = '<p class="muted-note">Add "lore_year": 2033 to any post in data/feed.json to pin it here.</p>'; return; }
    tl.innerHTML = dated.map((it, i) => {
      const side = i % 2 === 0 ? "is-left" : "is-right", tex = TEX_MAP[it.pin_style] || "var(--tex-gold)";
      return `<article class="wa-event ${side}" style="--ev-tex:${tex}"><div class="wa-event-in"><div class="wa-dates"><span class="wa-lore-date">IN-UNIVERSE: ${esc(it.lore_year)} ${it.lore_era ? "// " + esc(it.lore_era) : ""}</span><span class="wa-real-date">POSTED: ${esc(it.posted_at || "")}</span></div><h3>${esc(it.title)}</h3><p>${esc(it.body || "")}</p><button class="pin-open-btn" data-tl-id="${esc(it.id)}" type="button">Open Card &rarr;</button></div></article>`;
    }).join("");
    tl.querySelectorAll("[data-tl-id]").forEach((btn) => btn.addEventListener("click", () => {
      const item = allItems.find((x) => x.id === btn.dataset.tlId);
      if (item) openItemReader(item, allItems);
    }));
  }

  async function initGifBar() {
    const bar = document.getElementById("y2k-gif-bar");
    if (!bar) return;
    try {
      const gifs = await (await fetch("/data/gifs.json", { cache: "no-store" })).json();
      if (!gifs.length) return;
      const html = gifs.map((g, i) => `<img class="y2k-sticker-gif" style="--rot:${((i % 5) - 2) * 2.2}deg" src="${esc(g)}" alt="Sticker" loading="lazy" />`).join("");
      bar.insertAdjacentHTML("afterbegin", html);
    } catch (_) {}
  }

  document.addEventListener("DOMContentLoaded", async () => {
    initGifBar();
    initRoomGallery();
    const allItems = await loadAllFeedItems();
    initSpotlight(allItems);
    initMasonryFeed(allItems);
    initTimeline(allItems);
  });
})();
