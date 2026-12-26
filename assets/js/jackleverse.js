// assets/js/jackleverse.js — Renders Jackleverse Zine Thread Web across /lore/ and /games/*
(function () {
  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  async function loadData() {
    const res = await fetch("/data/jackleverse.json", { cache: "no-store" });
    return await res.json();
  }

  function renderThreadCards(nodes) {
    return nodes.map(function (n) {
      return `<a class="jv-thread-card" href="/lore/${esc(n.slug)}/">
        <div>
          <div class="jv-thread-kicker">${esc(n.epoch || "")} &middot; ${esc(n.kind || "Thread")}</div>
          <h3>${esc(n.title)}</h3>
          <p>${esc(n.summary || "")}</p>
        </div>
        <span class="jv-thread-go">Open Dossier &rarr;</span>
      </a>`;
    }).join("");
  }

  async function hydrateGameThreads() {
    const host = document.getElementById("jv-game-threads");
    if (!host) return;
    const gameSlug = host.dataset.gameSlug || "";
    try {
      const data = await loadData();
      const matched = (data.nodes || []).filter(function (n) {
        return n.game_slug === gameSlug || (Array.isArray(n.games) && n.games.includes(gameSlug));
      });
      if (!matched.length) return;
      host.innerHTML = `<div class="jv-threads-inner">
        <h2 class="jv-threads-head">Connected Jackleverse Threads</h2>
        <p class="gp-slam-sub" style="margin-bottom:0;">Pull any thread to step into its field dossier or cross-epoch link.</p>
        <div class="jv-threads-grid">${renderThreadCards(matched)}</div>
      </div>`;
    } catch (_) {}
  }

  async function hydrateLoreHub() {
    const spineEl = document.getElementById("jv-epoch-spine");
    const filterEl = document.getElementById("jv-pin-filters");
    const gridEl = document.getElementById("jv-pin-grid");
    if (!spineEl || !gridEl) return;

    try {
      const data = await loadData();
      const epochs = data.epochs || [];
      const nodes = data.nodes || [];

      spineEl.innerHTML = epochs.map(function (ep) {
        const action = ep.game_url
          ? `<a class="jv-ep-link" href="${esc(ep.game_url)}">Enter Room &rarr;</a>`
          : `<span class="jv-ep-static">${esc(ep.era || "Canon Anchor")}</span>`;
        const texClass = ep.tex_class ? " " + esc(ep.tex_class) : "";
        return `<article class="jv-ep-slab${texClass}" style="--ep-accent:${esc(ep.accent || "#c5b66e")}">
          <div class="jv-ep-inner">
            <div>
              <div class="jv-ep-num">${esc(ep.epoch)} &middot; ${esc(ep.era || "")}</div>
              <h3>${esc(ep.title)}</h3>
              <p>${esc(ep.blurb || "")}</p>
              ${ep.fork_note ? `<div class="jv-ep-fork">${esc(ep.fork_note)}</div>` : ""}
            </div>
            ${action}
          </div>
        </article>`;
      }).join("");

      const kinds = ["All"];
      nodes.forEach(function (n) {
        const k = n.kind || "Thread";
        if (!kinds.includes(k)) kinds.push(k);
      });

      let activeKind = "All";
      function drawPins() {
        filterEl.innerHTML = kinds.map(function (k) {
          return `<button type="button" class="jv-filter-btn${k === activeKind ? " is-active" : ""}" data-kind="${esc(k)}">${esc(k)}</button>`;
        }).join("");
        filterEl.querySelectorAll("button").forEach(function (b) {
          b.addEventListener("click", function () {
            activeKind = b.dataset.kind;
            drawPins();
          });
        });

        const vis = activeKind === "All" ? nodes : nodes.filter(function (n) { return (n.kind || "Thread") === activeKind; });
        gridEl.innerHTML = renderThreadCards(vis);
      }
      drawPins();
    } catch (_) {
      gridEl.innerHTML = '<p class="muted-note">Run local server (python -m http.server 8080) to load data/jackleverse.json.</p>';
    }
  }

  async function hydrateDossier() {
    const host = document.getElementById("jv-dossier-host");
    if (!host) return;
    const presetSlug = host.dataset.nodeSlug || "";
    const qSlug = new URLSearchParams(window.location.search).get("id") || "";
    const targetSlug = presetSlug || qSlug;
    if (!targetSlug) return;

    try {
      const data = await loadData();
      const nodes = data.nodes || [];
      const bySlug = {};
      nodes.forEach(function (n) { bySlug[n.slug] = n; });
      const node = bySlug[targetSlug];
      if (!node) {
        if (!presetSlug) {
          host.innerHTML = '<p class="muted-note">No dossier found for "' + esc(targetSlug) + '". <a href="/lore/">Return to Lore Web</a>.</p>';
        }
        return;
      }

      if (!presetSlug) {
        document.title = node.title + " // Jackleverse Dossier";
        const notesHtml = (node.notes || []).map(function (p) { return `<p>${esc(p)}</p>`; }).join("");
        const imgHtml = node.image ? `<img class="jv-dos-img" src="${esc(node.image)}" alt="${esc(node.title)}" onerror="this.remove()" />` : "";
        host.innerHTML = `
          <div class="jv-dos-frame">
            <div class="jv-dos-card" style="--dos-accent:${esc(node.accent || "#c5b66e")}">
              <div class="jv-dos-kicker">${esc(node.epoch || "")} &middot; ${esc(node.kind || "Dossier")}</div>
              <h1>${esc(node.title)}</h1>
              <p class="jv-dos-lead">${esc(node.summary || "")}</p>
              ${imgHtml}
              <div class="jv-dos-body">${notesHtml}</div>
            </div>
          </div>
          <div id="jv-dossier-links"></div>
        `;
      }

      const linksHost = document.getElementById("jv-dossier-links");
      if (!linksHost) return;

      const connected = [];
      const seen = new Set();

      (node.links || []).forEach(function (lk) {
        const tgt = bySlug[lk.target];
        if (tgt && !seen.has(tgt.slug)) {
          seen.add(tgt.slug);
          connected.push({ node: tgt, relation: lk.relation || "Connected to" });
        }
      });

      nodes.forEach(function (other) {
        if (other.slug === node.slug || seen.has(other.slug)) return;
        (other.links || []).forEach(function (lk) {
          if (lk.target === node.slug && !seen.has(other.slug)) {
            seen.add(other.slug);
            connected.push({ node: other, relation: "Linked via: " + (lk.relation || "thread") });
          }
        });
      });

      if (!connected.length) {
        linksHost.innerHTML = "";
        return;
      }

      linksHost.innerHTML = `
        <section class="jv-threads-block">
          <div class="jv-threads-inner">
            <h2 class="jv-threads-head">Connected To</h2>
            <div class="jv-threads-grid">
              ${connected.map(function (c) {
                return `<a class="jv-thread-card" href="/lore/${esc(c.node.slug)}/">
                  <div>
                    <div class="jv-thread-kicker">${esc(c.relation)}</div>
                    <h3>${esc(c.node.title)}</h3>
                    <p>${esc(c.node.summary || "")}</p>
                  </div>
                  <span class="jv-thread-go">${esc(c.node.epoch || "Open")} &rarr;</span>
                </a>`;
              }).join("")}
            </div>
          </div>
        </section>
      `;
    } catch (_) {}
  }

  document.addEventListener("DOMContentLoaded", function () {
    hydrateGameThreads();
    hydrateLoreHub();
    hydrateDossier();
  });
})();
