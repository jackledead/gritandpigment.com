// assets/js/feed-web.js — Unified Gallery (Columns + Lightbox + Slideshow + Trail + NSFW Gate)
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
        items.push({
          id: "hub-" + idx, title: art.name || "Untitled Art", kind: "art",
          tags: ["art-hub"].concat(art.tags || []), posted_at: art.date || "2026-12-25",
          lore_year: art.lore_year || null, lore_era: art.lore_era || "",
          image: p, path: p, nsfw: Boolean(art.nsfw), nsfw_note: art.nsfw_note || "",
          url: "/hub/", body: art.note || "Archived in the Art Hub.", pin_style: "dragon"
        });
      });
    }
    const flags = window.GP_NSFW ? await window.GP_NSFW.loadFlags() : { blurDefault: true, set: new Set() };
    return {
      blurDefault: flags.blurDefault,
      items: items.map((it, i) => {
        const norm = Object.assign({ pin_style: TEX_KEYS[i % TEX_KEYS.length], path: it.image || "" }, it);
        norm.flagged = window.GP_NSFW ? window.GP_NSFW.isFlagged(norm, flags) : Boolean(norm.nsfw);
        return norm;
      })
    };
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
    const related = allItems.filter((x) => x.id !== item.id && !x.flagged).map((x) => ({ item: x, s: scoreItem(x, [{ id: item.id, kind: item.kind, tags: item.tags, era: item.lore_era }]) })).sort((a, b) => b.s - a.s).slice(0, 3).map((r) => r.item);
    const bodyEl = modal.querySelector("#gp-modal-body");
    const imgHtml = item.image ? `<img src="${esc(item.image)}" alt="${esc(item.title)}" style="border:3px solid #000;margin:10px 0;max-height:420px;object-fit:contain;" />` : "";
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

  function makeCardHtml(it, trail, blurOn) {
    const sc = scoreItem(it, trail), tex = TEX_MAP[it.pin_style] || "var(--tex-gold)";
    const blurred = it.flagged && blurOn;
    const veil = it.flagged ? `<button class="nsfw-veil" type="button"><strong>NSFW</strong><span>${esc(it.nsfw_note || "Click to reveal")}</span></button>` : "";
    const imgHtml = it.image ? `<div class="pin-media"><img src="${esc(it.image)}" alt="${esc(it.title)}" loading="lazy" onerror="this.closest('.pin-card').remove()" />${veil}</div>` : "";
    const loreBadge = it.lore_year !== null && it.lore_year !== undefined ? `<span class="pin-badge is-lore">${esc(it.lore_year)}${it.lore_era ? " &middot; " + esc(it.lore_era) : ""}</span>` : "";
    const recBadge = sc >= 4 ? `<span class="pin-badge is-rec">TRAIL MATCH</span>` : "";
    const nsfwBadge = it.flagged ? `<span class="nsfw-chip">NSFW</span>` : "";
    return `<article class="pin-card${blurred ? " gal-card-blur" : ""}" style="--pin-tex:${tex}" data-id="${esc(it.id)}"><div class="pin-card-in">${imgHtml}<div class="pin-badges"><span class="pin-badge">${esc(it.kind || "post")}</span>${loreBadge}${recBadge}${nsfwBadge}</div><h3>${esc(it.title)}</h3><p>${esc(it.body || "")}</p><div class="pin-foot"><span>POSTED ${esc(it.posted_at || "")}</span><button class="pin-open-btn" type="button">Details &rarr;</button></div></div></article>`;
  }

  async function initGalleryOrHome(allItems, blurDefault) {
    const host = document.getElementById("gp-masonry"), ctrl = document.getElementById("gp-feed-controls");
    if (!host || !ctrl) return;
    const isGallery = host.dataset.gallery === "1";
    const limit = Number(host.dataset.limit || 0);
    const trailNote = document.getElementById("gp-trail-note");

    let sortMode = "trail", filterKind = "all", blurOn = blurDefault, numCols = 4;
    let currentList = [];

    // Lightbox & Slideshow overlays (created once for gallery mode)
    let lbBack = null, ssBack = null, lbIdx = 0, ssOrd = [], ssIdx = 0, ssPaused = false, ssTimer = null, ssMs = 4000;
    if (isGallery) {
      lbBack = document.createElement("div"); lbBack.className = "gal-lb-back";
      lbBack.innerHTML = `<button class="gal-x" type="button">CLOSE [ESC]</button><button class="gal-arr prev" type="button">&lsaquo;</button><img class="gal-lb-img" src="" alt="" /><button class="gal-arr next" type="button">&rsaquo;</button><div class="gal-bar"><button class="feed-pill" id="lb-det" type="button">Details</button><a class="feed-pill" id="lb-dl" href="#" download>Save</a><strong id="lb-title"></strong><span id="lb-cap" style="flex:1;opacity:0.85;"></span><span id="lb-ctr"></span></div>`;
      document.body.appendChild(lbBack);

      ssBack = document.createElement("div"); ssBack.className = "gal-ss-back";
      ssBack.innerHTML = `<div class="gal-ss-prog" id="ss-prog"></div><button class="gal-x" type="button">CLOSE [ESC]</button><img class="gal-ss-img" src="" alt="" /><div class="gal-bar"><button class="feed-pill" id="ss-prev" type="button">&lsaquo; Prev</button><button class="feed-pill is-active" id="ss-pause" type="button">Pause</button><button class="feed-pill" id="ss-next" type="button">Next &rsaquo;</button><label>Speed <input id="ss-spd" type="range" min="1" max="15" value="4" /> <span id="ss-spd-v">4s</span></label><strong id="ss-title" style="flex:1;"></strong><span id="ss-ctr"></span></div>`;
      document.body.appendChild(ssBack);
    }

    function openLB(idx) {
      const imgs = currentList.filter((x) => x.image && !(x.flagged && blurOn));
      if (!imgs.length) return;
      lbIdx = Math.max(0, Math.min(idx, imgs.length - 1));
      const it = imgs[lbIdx];
      recordClick(it);
      lbBack.querySelector(".gal-lb-img").src = it.image;
      lbBack.querySelector("#lb-title").textContent = it.title || "";
      lbBack.querySelector("#lb-cap").textContent = it.body || "";
      lbBack.querySelector("#lb-ctr").textContent = `${lbIdx + 1} / ${imgs.length}`;
      lbBack.querySelector("#lb-dl").href = it.image;
      lbBack.querySelector("#lb-det").onclick = () => { lbBack.classList.remove("is-open"); openItemReader(it, allItems); };
      lbBack.classList.add("is-open");
    }
    function stepLB(d) {
      const imgs = currentList.filter((x) => x.image && !(x.flagged && blurOn));
      if (!imgs.length) return;
      openLB((lbIdx + d + imgs.length) % imgs.length);
    }
    function renderSS() {
      if (!ssOrd.length) return;
      const it = ssOrd[ssIdx];
      ssBack.querySelector(".gal-ss-img").src = it.image;
      ssBack.querySelector("#ss-title").textContent = it.title || "";
      ssBack.querySelector("#ss-ctr").textContent = `${ssIdx + 1} / ${ssOrd.length}`;
      const bar = ssBack.querySelector("#ss-prog");
      bar.style.transition = "none"; bar.style.width = "0%";
      requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.transition = `width ${ssMs}ms linear`; bar.style.width = "100%"; }));
    }
    function schedSS() { clearTimeout(ssTimer); if (!ssPaused && ssBack.classList.contains("is-open")) ssTimer = setTimeout(() => { ssIdx = (ssIdx + 1) % ssOrd.length; renderSS(); schedSS(); }, ssMs); }
    function startSS(rand) {
      ssOrd = currentList.filter((x) => x.image && !(x.flagged && blurOn));
      if (!ssOrd.length) return;
      if (rand) ssOrd = ssOrd.slice().sort(() => Math.random() - 0.5);
      ssIdx = 0; ssPaused = false; ssBack.querySelector("#ss-pause").textContent = "Pause";
      ssBack.classList.add("is-open"); renderSS(); schedSS();
    }
    if (isGallery) {
      lbBack.querySelector(".gal-x").onclick = () => lbBack.classList.remove("is-open");
      lbBack.querySelector(".prev").onclick = () => stepLB(-1);
      lbBack.querySelector(".next").onclick = () => stepLB(1);
      lbBack.onclick = (e) => { if (e.target === lbBack) lbBack.classList.remove("is-open"); };
      ssBack.querySelector(".gal-x").onclick = () => { clearTimeout(ssTimer); ssBack.classList.remove("is-open"); };
      ssBack.querySelector("#ss-prev").onclick = () => { ssIdx = (ssIdx - 1 + ssOrd.length) % ssOrd.length; renderSS(); schedSS(); };
      ssBack.querySelector("#ss-next").onclick = () => { ssIdx = (ssIdx + 1) % ssOrd.length; renderSS(); schedSS(); };
      ssBack.querySelector("#ss-pause").onclick = () => { ssPaused = !ssPaused; ssBack.querySelector("#ss-pause").textContent = ssPaused ? "Resume" : "Pause"; if (ssPaused) clearTimeout(ssTimer); else schedSS(); };
      ssBack.querySelector("#ss-spd").oninput = (e) => { ssMs = Number(e.target.value) * 1000; ssBack.querySelector("#ss-spd-v").textContent = `${e.target.value}s`; schedSS(); };
      document.addEventListener("keydown", (e) => {
        if (lbBack.classList.contains("is-open")) {
          if (e.key === "Escape") lbBack.classList.remove("is-open");
          if (e.key === "ArrowLeft") stepLB(-1);
          if (e.key === "ArrowRight") stepLB(1);
        } else if (ssBack.classList.contains("is-open")) {
          if (e.key === "Escape") { clearTimeout(ssTimer); ssBack.classList.remove("is-open"); }
          if (e.key === "ArrowLeft") { ssIdx = (ssIdx - 1 + ssOrd.length) % ssOrd.length; renderSS(); schedSS(); }
          if (e.key === "ArrowRight") { ssIdx = (ssIdx + 1) % ssOrd.length; renderSS(); schedSS(); }
          if (e.key === " ") { e.preventDefault(); ssBack.querySelector("#ss-pause").click(); }
        }
      });
    }

    function draw() {
      const trail = getTrail();
      if (trailNote) trailNote.textContent = trail.length ? "Trail active: prioritizing matches for " + (trail[0].tags || []).slice(0, 3).join(", ") : "Click any card to teach the local Trail recommendation sort.";
      let list = allItems.slice();
      if (filterKind === "sfw") list = list.filter((x) => !x.flagged);
      else if (filterKind === "nsfw") list = list.filter((x) => x.flagged);
      else if (filterKind !== "all") list = list.filter((x) => x.kind === filterKind);

      if (sortMode === "trail") list.sort((a, b) => (scoreItem(b, trail) - scoreItem(a, trail)) || String(b.posted_at || "").localeCompare(String(a.posted_at || "")));
      else if (sortMode === "newest") list.sort((a, b) => String(b.posted_at || "").localeCompare(String(a.posted_at || "")));
      else list.sort(() => Math.random() - 0.5);
      if (limit > 0) list = list.slice(0, limit);
      currentList = list;

      if (isGallery) {
        host.className = "gal-cols";
        const cols = Array.from({ length: numCols }, () => []);
        list.forEach((it, i) => cols[i % numCols].push(makeCardHtml(it, trail, blurOn)));
        host.innerHTML = cols.map((c) => `<div class="col gal-col">${c.join("")}</div>`).join("");
      } else {
        host.innerHTML = list.map((it) => makeCardHtml(it, trail, blurOn)).join("");
      }

      host.querySelectorAll(".nsfw-veil").forEach((btn) => btn.addEventListener("click", (e) => {
        e.stopPropagation();
        btn.closest(".pin-card").classList.remove("gal-card-blur");
      }));
      host.querySelectorAll(".pin-open-btn, .pin-card h3").forEach((el) => el.addEventListener("click", () => {
        const item = allItems.find((x) => x.id === el.closest(".pin-card").dataset.id);
        if (item) openItemReader(item, allItems);
      }));
      if (isGallery) {
        host.querySelectorAll(".pin-media img").forEach((imgEl) => imgEl.addEventListener("click", () => {
          const card = imgEl.closest(".pin-card");
          if (card.classList.contains("gal-card-blur")) { card.classList.remove("gal-card-blur"); return; }
          const imgs = currentList.filter((x) => x.image && !(x.flagged && blurOn));
          const idx = imgs.findIndex((x) => x.id === card.dataset.id);
          if (idx >= 0) openLB(idx);
        }));
      }
    }

    const kinds = isGallery ? ["all", "art", "game", "blog", "lore", "tool", "sfw", "nsfw"] : ["all", "game", "art", "blog", "lore", "tool"];
    const colBtns = isGallery ? `<div class="feed-btn-row">${[2, 3, 4, 5, 6].map((n) => `<button class="feed-pill${n === numCols ? " is-active" : ""}" data-col="${n}" type="button">${n} Cols</button>`).join("")}<button class="feed-pill" id="gal-ss-btn" type="button">&blacktriangleright; Slideshow</button><button class="feed-pill" id="gal-rand-btn" type="button">Random</button><button class="feed-pill is-nsfw-btn" id="gal-blur-btn" type="button">Blur NSFW: ${blurOn ? "ON" : "OFF"}</button></div>` : "";
    ctrl.innerHTML = `<div class="feed-btn-row">${kinds.map((k) => `<button class="feed-pill${k === filterKind ? " is-active" : ""}" data-fk="${k}" type="button">${k}</button>`).join("")}</div><div class="feed-btn-row"><button class="feed-pill is-active" data-sm="trail" type="button">Trail (For You)</button><button class="feed-pill" data-sm="newest" type="button">Newest</button><button class="feed-pill" data-sm="shuffle" type="button">Shuffle</button></div>${colBtns}`;
    ctrl.querySelectorAll("[data-fk]").forEach((b) => b.addEventListener("click", () => { ctrl.querySelectorAll("[data-fk]").forEach((x) => x.classList.remove("is-active")); b.classList.add("is-active"); filterKind = b.dataset.fk; draw(); }));
    ctrl.querySelectorAll("[data-sm]").forEach((b) => b.addEventListener("click", () => { ctrl.querySelectorAll("[data-sm]").forEach((x) => x.classList.remove("is-active")); b.classList.add("is-active"); sortMode = b.dataset.sm; draw(); }));
    if (isGallery) {
      ctrl.querySelectorAll("[data-col]").forEach((b) => b.addEventListener("click", () => { ctrl.querySelectorAll("[data-col]").forEach((x) => x.classList.remove("is-active")); b.classList.add("is-active"); numCols = Number(b.dataset.col); draw(); }));
      ctrl.querySelector("#gal-ss-btn").addEventListener("click", () => startSS(false));
      ctrl.querySelector("#gal-rand-btn").addEventListener("click", () => startSS(true));
      const bBtn = ctrl.querySelector("#gal-blur-btn");
      bBtn.addEventListener("click", () => { blurOn = !blurOn; bBtn.textContent = "Blur NSFW: " + (blurOn ? "ON" : "OFF"); draw(); });
    }
    draw();
  }

  async function initSpotlight(allItems) {
    const host = document.getElementById("home-featured-picks");
    if (!host) return;
    const picks = allItems.filter((x) => x.featured === true).slice(0, 4);
    host.innerHTML = picks.map((p) => {
      const tex = TEX_MAP[p.pin_style] || "var(--tex-peel)";
      const img = p.image ? `<img class="spot-thumb" src="${esc(p.image)}" alt="${esc(p.title)}" loading="lazy" onerror="this.remove()" />` : "";
      const ext = p.external || String(p.url || "").startsWith("http") ? ' target="_blank" rel="noopener"' : "";
      return `<a class="spot-card" style="--spot-tex:${tex}" href="${esc(p.url || "/hub/")}"${ext}><div class="spot-card-in">${img}<span class="spot-kicker">${esc(p.kind || "page")} ${p.lore_era ? "// " + esc(p.lore_era) : ""}</span><h3>${esc(p.title)}</h3><p>${esc(p.body || "")}</p></div></a>`;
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
    const { items, blurDefault } = await loadAllFeedItems();
    initSpotlight(items);
    initGalleryOrHome(items, blurDefault);
    initTimeline(items);
  });
})();