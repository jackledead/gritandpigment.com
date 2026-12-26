// hub/nsfw-gate.js — Per-piece NSFW flagging helper
// Matches either entry.nsfw === true in hub/manifest.json OR any entry listed in /data/nsfw_flags.json.
window.GP_NSFW = {
  async loadFlags() {
    try {
      const res = await fetch("/data/nsfw_flags.json", { cache: "no-store" });
      const data = await res.json();
      const rawList = Array.isArray(data) ? data : (data.flagged || []);
      return {
        blurDefault: data.blur_default !== false,
        set: new Set(rawList.map((s) => String(s).trim().toLowerCase())),
      };
    } catch (_) {
      return { blurDefault: true, set: new Set() };
    }
  },
  isFlagged(entry, flags) {
    if (!entry) return false;
    if (entry.nsfw === true) return true;
    if (!flags || !flags.set || flags.set.size === 0) return false;
    const p = String(entry.path || "").toLowerCase();
    const fname = p.split("/").pop() || "";
    const n = String(entry.name || "").toLowerCase();
    return flags.set.has(p) || flags.set.has(fname) || flags.set.has(n);
  },
};
