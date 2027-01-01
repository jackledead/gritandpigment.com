// assets/js/site-shell.js
const BASE_NAV = [
  { label: "HOME",       href: "/" },
  { label: "GALLERY",    href: "/hub/" },
  { label: "TIMELINE",   href: "/lore/" },
  { label: "ITEMS",      href: "/items/" },
  { label: "GAMES",      href: "/games/" },
  { label: "PLAYGROUND", href: "/playground/" },
  { label: "CONTACT",    href: "/contact/" },
  { label: "SHOP",       href: "https://gritandpigment.threadless.com/", external: true },
  { label: "ITCH",       href: "https://jackledead.itch.io/", external: true },
];

function ensureFavicon() {
  if (!document.querySelector('link[rel*="icon"]')) {
    const link = document.createElement("link");
    link.rel = "icon"; link.type = "image/png"; link.href = "/assets/ui/gp_logo.png";
    document.head.appendChild(link);
  }
}

function getActiveLayout() {
  const q = new URLSearchParams(window.location.search).get("view");
  if (q === "sea" || q === "gp") { try { localStorage.setItem("gp_layout", q); } catch (_) {} return q; }
  try { const saved = localStorage.getItem("gp_layout"); if (saved === "sea" || saved === "gp") return saved; } catch (_) {}
  return "gp";
}

function applyLayout(mode, updateUrl) {
  const layout = mode === "sea" ? "sea" : "gp";
  document.body.dataset.layout = layout;
  try { localStorage.setItem("gp_layout", layout); } catch (_) {}
  const btn = document.getElementById("layout-toggle-btn");
  if (btn) btn.textContent = layout === "sea" ? "A: Grit & Pigment" : "B: thebreathingsea";
  const wm = document.getElementById("gp-wordmark");
  if (wm) wm.textContent = layout === "sea" ? "thebreathingsea" : "GRIT & PIGMENT";
  if (updateUrl && window.history && window.history.replaceState) {
    const u = new URL(window.location.href);
    if (layout === "sea") u.searchParams.set("view", "sea"); else u.searchParams.delete("view");
    window.history.replaceState({}, "", u.pathname + u.search + u.hash);
  }
}

window.toggleSiteLayout = function () {
  const hasSea = Boolean(document.getElementById("view-sea"));
  const next = document.body.dataset.layout === "sea" ? "gp" : "sea";
  if (!hasSea && next === "sea") { window.location.href = "/?view=sea"; return; }
  applyLayout(next, true);
};

window.toggleBgSim = function () {
  const cur = localStorage.getItem("gp_pond_bg") !== "off";
  const next = !cur;
  try { localStorage.setItem("gp_pond_bg", next ? "on" : "off"); } catch (_) {}
  const btn = document.getElementById("pond-toggle-btn");
  if (btn) btn.textContent = "BG SIM: " + (next ? "ON" : "OFF");
  window.dispatchEvent(new CustomEvent("gp-pond-toggle", { detail: next }));
};

async function loadPublicNavExtras() {
  try {
    const r = await fetch("/data/live_drafts.json", { cache: "no-store" });
    return (await r.json()).filter((x) => x.show_in_nav).map((x) => ({ label: String(x.title || "NEW").toUpperCase(), href: x.url }));
  } catch (_) { return []; }
}

async function renderShell() {
  ensureFavicon();
  const path = window.location.pathname;
  const navItems = BASE_NAV.concat(await loadPublicNavExtras());
  const navHost = document.getElementById("gp-nav");
  const pondOn = (() => { try { return localStorage.getItem("gp_pond_bg") !== "off"; } catch (_) { return true; } })();
  if (navHost) {
    const links = navItems.map((it) => {
      const isGal = it.href === "/hub/" && (path.startsWith("/hub") || path.startsWith("/feed"));
      const active = !it.external && (isGal || path === it.href || (it.href !== "/" && path.startsWith(it.href)));
      const ext = it.external ? ' target="_blank" rel="noopener"' : "";
      return `<a class="gp-nav-link${active ? " is-active" : ""}" href="${it.href}"${ext}>${it.label}</a>`;
    }).join("");
    navHost.innerHTML = `<header class="gp-topbar"><a class="gp-wordmark" id="gp-wordmark" href="/">GRIT &amp; PIGMENT</a><div class="gp-nav-right"><nav class="gp-nav-links" aria-label="Primary">${links}</nav><button id="pond-toggle-btn" class="gp-pond-switch" type="button" onclick="window.toggleBgSim()">BG SIM: ${pondOn ? "ON" : "OFF"}</button><button id="layout-toggle-btn" class="gp-layout-switch" type="button" onclick="window.toggleSiteLayout()">B: thebreathingsea</button></div></header>`;
  }
  const foot = document.getElementById("gp-footer");
  if (foot) {
    foot.innerHTML = `<footer class="gp-footer">&copy; ${new Date().getFullYear()} Grit &amp; Pigment LLC &middot; <a href="/contact/">No commissions &mdash; support via itch.io tips</a> &middot; <a href="mailto:contact@gritandpigment.com">contact@gritandpigment.com</a></footer>`;
  }
  applyLayout(document.getElementById("view-sea") ? getActiveLayout() : "gp", false);
}
document.addEventListener("DOMContentLoaded", renderShell);

/* gp-hide-sea-btn: hides Layout B nav button while keeping ?view=sea alive */
(function () {
  function hideSeaToggle() {
    document.querySelectorAll("#gp-nav button, #gp-nav a, header button, header a").forEach(function (el) {
      var txt = (el.textContent || "").toLowerCase();
      if (txt.indexOf("thebreathingsea") !== -1 || txt.indexOf("layout b") !== -1 || txt.indexOf("b:") === 0) {
        el.classList.add("gp-hide-sea-btn");
        el.style.display = "none";
      }
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hideSeaToggle);
  else hideSeaToggle();
  setTimeout(hideSeaToggle, 150);
  setTimeout(hideSeaToggle, 600);
})();

