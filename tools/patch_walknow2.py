#!/usr/bin/env python3
"""tools/fix_getwalkpath.py
Adds missing `prev` parent pointers and `getWalkPath()` into getReach() in tactics.js,
and keeps faction-ui badge icons in purgeUnusedCaches() on Pi/Potato.
"""
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JS = ROOT / "games" / "radiopunk-tactics" / "tactics.js"


def main() -> None:
    if not JS.exists():
        raise SystemExit(f"Missing {JS}")

    bak = JS.with_suffix(".js.walkfix.bak")
    if not bak.exists():
        shutil.copy2(JS, bak)

    t = JS.read_text(encoding="utf-8")

    old_reach = """  function getReach(u, mrOver) {
    const mr = mrOver || u.moveRange;
    if (reachCache && reachCache.uid === u.id && reachCache.col === u.col && reachCache.row === u.row && reachCache.mr === mr) return reachCache;
    const dist = new Float32Array(cols * rows).fill(999), list = [];
    dist[u.row * cols + u.col] = 0; const q = [{ col: u.col, row: u.row, c: 0 }];
    while (q.length) {
      let bi = 0; for (let i = 1; i < q.length; i++) if (q[i].c < q[bi].c) bi = i;
      const cur = q.splice(bi, 1)[0]; if (cur.c > dist[cur.row * cols + cur.col]) continue;
      list.push(cur); const ct = tAt(cur.col, cur.row);
      for (const nb of hexNeighbors(cur.col, cur.row)) {
        const nt = tAt(nb.col, nb.row), occ = unitAt(nb.col, nb.row);
        if (isBlockedTile(nt) || (occ && (occ.hp > 0 || occ.downed > 0))) continue;
        const dz = nt.z - ct.z; if (dz > ((ct.kind === 5 || nt.kind === 5) ? 2 : 1)) continue;
        const nc = cur.c + (nt.kind === 7 ? 2 : dz > 0 ? 1.5 : 1), ni = nb.row * cols + nb.col;
        if (nc <= mr && nc < dist[ni]) { dist[ni] = nc; q.push({ col: nb.col, row: nb.row, c: nc }); }
      }
    }
    reachCache = { uid: u.id, col: u.col, row: u.row, mr, dist, list }; return reachCache;
  }"""

    new_reach = """  function getReach(u, mrOver) {
    const mr = mrOver || u.moveRange;
    if (reachCache && reachCache.uid === u.id && reachCache.col === u.col && reachCache.row === u.row && reachCache.mr === mr) return reachCache;
    const dist = new Float32Array(cols * rows).fill(999);
    const prev = new Int32Array(cols * rows).fill(-1);
    const list = [];
    dist[u.row * cols + u.col] = 0; const q = [{ col: u.col, row: u.row, c: 0 }];
    while (q.length) {
      let bi = 0; for (let i = 1; i < q.length; i++) if (q[i].c < q[bi].c) bi = i;
      const cur = q.splice(bi, 1)[0]; const ci = cur.row * cols + cur.col;
      if (cur.c > dist[ci]) continue;
      list.push(cur); const ct = tAt(cur.col, cur.row);
      for (const nb of hexNeighbors(cur.col, cur.row)) {
        const nt = tAt(nb.col, nb.row), occ = unitAt(nb.col, nb.row);
        if (isBlockedTile(nt) || (occ && (occ.hp > 0 || occ.downed > 0))) continue;
        const dz = nt.z - ct.z; if (dz > ((ct.kind === 5 || nt.kind === 5) ? 2 : 1)) continue;
        const nc = cur.c + (nt.kind === 7 ? 2 : dz > 0 ? 1.5 : 1), ni = nb.row * cols + nb.col;
        if (nc <= mr && nc < dist[ni]) { dist[ni] = nc; prev[ni] = ci; q.push({ col: nb.col, row: nb.row, c: nc }); }
      }
    }
    reachCache = { uid: u.id, col: u.col, row: u.row, mr, dist, prev, list }; return reachCache;
  }
  function getWalkPath(reach, tc, tr) {
    if (!reach || !reach.prev || !inB(tc, tr)) return [];
    const path = [];
    let idx = tr * cols + tc;
    let guard = 0;
    while (idx >= 0 && guard < 48) {
      guard++;
      const c = idx % cols, r = (idx / cols) | 0;
      const p = hexCenterWorld(c, r, tAt(c, r).z);
      path.push({ col: c, row: r, x: p.cx, y: p.cy });
      const pIdx = reach.prev[idx];
      if (pIdx === -1 || pIdx === idx) break;
      idx = pIdx;
    }
    path.reverse();
    return path;
  }"""

    if "function getWalkPath(" in t:
        print("[skip] getWalkPath() already defined")
    elif old_reach in t:
        t = t.replace(old_reach, new_reach, 1)
        print("[ok]   added prev pointers + getWalkPath() right after getReach()")
    else:
        print("[warn] getReach() anchor did not match - paste getReach() lines")
        return

    # Bonus: keep the 6 tiny faction-ui badges cached on Pi/Potato between matches
    old_keep = "if (units[i].sprite) keep.add(window.RPT_ASSET_URL(units[i].sprite));"
    new_keep = "if (units[i].sprite) keep.add(window.RPT_ASSET_URL(units[i].sprite));\n        if (units[i].facIcon) keep.add(window.RPT_ASSET_URL(units[i].facIcon));"
    if old_keep in t and "units[i].facIcon" not in t:
        t = t.replace(old_keep, new_keep, 1)
        print("[ok]   kept faction-ui badge PNGs inside purgeUnusedCaches()")

    JS.write_text(t, encoding="utf-8")

    try:
        res = subprocess.run(["node", "--check", str(JS)], capture_output=True, text=True, timeout=10)
        if res.returncode == 0:
            print("[PASS] node --check games/radiopunk-tactics/tactics.js -> ZERO ERRORS")
        else:
            print(f"[FAIL] node --check:\n{res.stderr}")
    except FileNotFoundError:
        pass


if __name__ == "__main__":
    main()