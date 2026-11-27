(() => {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const EDIT = new URLSearchParams(location.search).has("edit");
  if (EDIT) document.body.classList.add("editing");

  // ---------------------------------------------------------------- données
  const MAP = window.MAP;
  const ZONES = window.ZONES || [];
  const zoneById = Object.fromEntries(ZONES.map((z) => [z.id, z]));
  const overrides = window.ITEM_OVERRIDES || {};

  const items = new Map();
  for (const it of [...(window.ITEMS || []), ...(window.EXTRA_ITEMS || [])]) {
    items.set(it.id, { ...it, name: overrides[it.id] || it.name });
  }

  // Normalise les spots ; un item inconnu (name+icon directs) est ajouté au catalogue.
  const spots = [];
  (window.FARMS || []).forEach((f, i) => {
    let id = f.item;
    if (!id && f.name) {
      id = "custom:" + norm(f.name).replace(/\W+/g, "_");
      if (!items.has(id)) items.set(id, { id, name: f.name, cat: "Astryx (custom)", icon: f.icon || "" });
    }
    if (!items.has(id)) {
      console.warn(`[farms.js] item inconnu : "${id}" (entrée ${i + 1})`);
      items.set(id, { id, name: id, cat: "Inconnu", icon: f.icon || "" });
    }
    const zone = zoneById[f.zone];
    if (!zone) console.warn(`[farms.js] zone inconnue : "${f.zone}" (entrée ${i + 1})`);
    spots.push({ idx: i, item: id, zone: f.zone, x: f.x, y: f.y, note: f.note || "" });
  });

  // Spots sans coordonnées : disposés en spirale autour du centre de leur zone.
  const perZoneAuto = {};
  for (const s of spots) {
    if (s.x != null && s.y != null) continue;
    const z = zoneById[s.zone];
    if (!z || !z.label) { s.offmap = true; continue; }
    const k = (perZoneAuto[s.zone] = (perZoneAuto[s.zone] || 0) + 1) - 1;
    const r = k === 0 ? 0 : 26 + 9 * Math.floor(k / 6);
    const a = k * 2.4;
    s.x = z.label[0] + Math.cos(a) * r;
    s.y = z.label[1] + 48 + Math.sin(a) * r;
  }

  const spotsByItem = {};
  const spotsByZone = {};
  for (const s of spots) {
    (spotsByItem[s.item] ||= []).push(s);
    (spotsByZone[s.zone] ||= []).push(s);
  }
  const itemList = [...items.values()];
  const searchIndex = itemList.map((it) => ({ it, key: norm(it.name + " " + it.id.replace(/_/g, " ")) }));

  // ---------------------------------------------------------------- carte
  const viewport = $("#viewport"), stage = $("#stage"), img = $("#map-img");
  const svg = $("#zones-svg"), pinsEl = $("#pins"), tooltip = $("#tooltip");
  stage.style.width = MAP.width + "px";
  stage.style.height = MAP.height + "px";
  img.src = MAP.image;
  img.width = MAP.width;
  img.height = MAP.height;
  svg.setAttribute("viewBox", `0 0 ${MAP.width} ${MAP.height}`);

  const view = { s: 1, x: 0, y: 0, min: 0.3, max: 6 };
  function apply() {
    stage.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.s})`;
    stage.style.setProperty("--s", view.s);
  }
  function fit(pad = 24) {
    const w = viewport.clientWidth, h = viewport.clientHeight;
    view.s = Math.min((w - pad * 2) / MAP.width, (h - pad * 2) / MAP.height);
    view.min = view.s * 0.8;
    view.x = (w - MAP.width * view.s) / 2;
    view.y = (h - MAP.height * view.s) / 2;
    apply();
  }
  function zoomAt(f, cx, cy, animate) {
    const ns = Math.max(view.min, Math.min(view.max, view.s * f));
    view.x = cx - (cx - view.x) * (ns / view.s);
    view.y = cy - (cy - view.y) * (ns / view.s);
    view.s = ns;
    stage.style.transition = animate ? "transform .25s ease" : "";
    apply();
  }
  function focusOn(x, y, scale) {
    const w = viewport.clientWidth, h = viewport.clientHeight;
    view.s = Math.max(view.s, scale || view.s);
    view.x = w / 2 - x * view.s;
    view.y = h / 2 - y * view.s;
    stage.style.transition = "transform .35s ease";
    apply();
  }
  function focusBox(points) {
    if (!points.length) return;
    const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const w = viewport.clientWidth, h = viewport.clientHeight;
    const s = Math.min(view.max, (w - 120) / Math.max(x1 - x0, 160), (h - 120) / Math.max(y1 - y0, 160));
    view.s = Math.max(view.min, Math.min(s, 2.2));
    view.x = w / 2 - ((x0 + x1) / 2) * view.s;
    view.y = h / 2 - ((y0 + y1) / 2) * view.s;
    stage.style.transition = "transform .35s ease";
    apply();
  }

  // pan / zoom (souris, molette, tactile)
  const pointers = new Map();
  let drag = null, moved = false, pinch = null;
  viewport.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".pin")) return;
    viewport.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    stage.style.transition = "";
    moved = false;
    if (pointers.size === 1) drag = { x: e.clientX - view.x, y: e.clientY - view.y, sx: e.clientX, sy: e.clientY };
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) };
      drag = null;
    }
  });
  viewport.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const r = viewport.getBoundingClientRect();
      zoomAt(d / pinch.d, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
      pinch.d = d;
      moved = true;
    } else if (drag) {
      if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 4) moved = true;
      if (moved) {
        viewport.classList.add("dragging");
        view.x = e.clientX - drag.x;
        view.y = e.clientY - drag.y;
        apply();
      }
    }
  });
  const end = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (!pointers.size) { drag = null; viewport.classList.remove("dragging"); }
  };
  viewport.addEventListener("pointerup", end);
  viewport.addEventListener("pointercancel", end);
  viewport.addEventListener("wheel", (e) => {
    e.preventDefault();
    const r = viewport.getBoundingClientRect();
    zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });
  $("#zoom-in").onclick = () => zoomAt(1.4, viewport.clientWidth / 2, viewport.clientHeight / 2, true);
  $("#zoom-out").onclick = () => zoomAt(1 / 1.4, viewport.clientWidth / 2, viewport.clientHeight / 2, true);
  $("#zoom-fit").onclick = () => { stage.style.transition = "transform .3s ease"; fit(); };
  window.addEventListener("resize", () => fit());

  function toMap(e) {
    const r = viewport.getBoundingClientRect();
    return [Math.round((e.clientX - r.left - view.x) / view.s), Math.round((e.clientY - r.top - view.y) / view.s)];
  }

  // ---------------------------------------------------------------- zones svg
  const NS = "http://www.w3.org/2000/svg";
  const shapes = {};
  for (const z of ZONES) {
    if (!z.poly) continue;
    const p = document.createElementNS(NS, "polygon");
    p.setAttribute("points", z.poly.map((q) => q.join(",")).join(" "));
    p.setAttribute("class", "zone-shape");
    p.style.setProperty("--c", z.color);
    p.addEventListener("click", () => { if (!moved && !EDIT) select({ zone: z.id }); });
    p.addEventListener("mousemove", (e) => {
      const n = (spotsByZone[z.id] || []).length;
      showTip(e, `<b>${esc(z.name)}</b> · ${esc(z.levels)}<br><span class="muted">${n} spot${n > 1 ? "s" : ""} de farm</span>`);
    });
    p.addEventListener("mouseleave", hideTip);
    svg.appendChild(p);
    shapes[z.id] = p;
  }
  const draftPoly = document.createElementNS(NS, "polygon");
  draftPoly.setAttribute("class", "draft");
  const draftPts = document.createElementNS(NS, "g");
  svg.append(draftPoly, draftPts);

  function showTip(e, html) {
    const r = viewport.getBoundingClientRect();
    tooltip.innerHTML = html;
    tooltip.hidden = false;
    const x = Math.min(e.clientX - r.left + 14, r.width - tooltip.offsetWidth - 8);
    tooltip.style.left = x + "px";
    tooltip.style.top = e.clientY - r.top + 14 + "px";
  }
  function hideTip() { tooltip.hidden = true; }

  // ---------------------------------------------------------------- épingles
  function renderPins(list) {
    pinsEl.innerHTML = "";
    for (const s of list) {
      if (s.offmap) continue;
      const it = items.get(s.item);
      const z = zoneById[s.zone];
      const el = document.createElement("div");
      el.className = "pin";
      el.style.left = s.x + "px";
      el.style.top = s.y + "px";
      el.dataset.idx = s.idx;
      el.innerHTML = `<div><div class="bubble"><img src="${esc(it.icon)}" alt=""></div></div>`;
      el.addEventListener("mousemove", (e) => showTip(e,
        `<b>${esc(it.name)}</b><br><span class="muted">${esc(z ? z.name + " · " + z.levels : s.zone)}</span>` +
        (s.note ? `<br>${esc(s.note)}` : "")));
      el.addEventListener("mouseleave", hideTip);
      el.addEventListener("click", () => select({ item: s.item, focus: s.idx }));
      pinsEl.appendChild(el);
    }
  }

  // ---------------------------------------------------------------- panneau
  const detail = $("#detail");
  let state = {};

  function lvChip(z) { return `<span class="lv-chip" style="background:${z.color}">${esc(z.levels)}</span>`; }

  function renderHome() {
    const rows = ZONES.map((z) => {
      const n = (spotsByZone[z.id] || []).length;
      return `<button class="zone-row" data-zone="${z.id}">
        <span class="dot" style="background:${z.color}"></span>
        <span class="zn">${esc(z.name)}</span><span class="lv">${esc(z.levels)}</span>
        <span class="cnt">${n || ""}</span></button>`;
    }).join("");
    const total = Object.keys(spotsByItem).length;
    detail.innerHTML = `
      <h2>Zones d'Astryx</h2>
      <p class="muted small">${total} item${total > 1 ? "s" : ""} répertorié${total > 1 ? "s" : ""} · ${spots.length} spot${spots.length > 1 ? "s" : ""} de farm</p>
      <div class="zone-list">${rows}</div>
      ${spots.length ? "" : `<p class="empty" style="margin-top:14px">Aucun spot de farm pour l'instant. Ajoutez-les dans <code>data/farms.js</code>.</p>`}
      <p class="hint">Recherchez un item en haut, ou cliquez sur une zone de la carte pour voir ce qu'on y farme.</p>`;
  }

  function renderZone(id) {
    const z = zoneById[id];
    const list = spotsByZone[id] || [];
    const byItem = {};
    for (const s of list) (byItem[s.item] ||= []).push(s);
    const body = Object.entries(byItem)
      .sort((a, b) => items.get(a[0]).name.localeCompare(items.get(b[0]).name, "fr"))
      .map(([iid, ss]) => {
        const it = items.get(iid);
        return `<button class="spot" data-item="${esc(iid)}" data-idx="${ss[0].idx}">
          <img src="${esc(it.icon)}" alt="">
          <div><div class="t">${esc(it.name)}${ss.length > 1 ? ` <span class="badge">${ss.length} spots</span>` : ""}</div>
          <div class="n">${esc(ss.map((s) => s.note).filter(Boolean).join("\n"))}</div></div></button>`;
      }).join("");
    detail.innerHTML = `
      <button class="back">← Toutes les zones</button>
      <div class="head"><span class="dot" style="width:18px;height:18px;border-radius:4px;transform:rotate(45deg);background:${z.color}"></span>
        <div><h2>${esc(z.name)}</h2><div class="sub">${lvChip(z)}${z.poly ? "" : " · hors carte"}</div></div></div>
      ${body ? `<div class="spot-list">${body}</div>` : `<p class="empty">Aucun item répertorié dans cette zone pour l'instant.</p>`}`;
  }

  function renderItem(id) {
    const it = items.get(id);
    const list = spotsByItem[id] || [];
    const body = list.map((s) => {
      const z = zoneById[s.zone] || { name: s.zone, levels: "?", color: "#888" };
      return `<button class="spot" data-idx="${s.idx}">
        <div style="flex:1"><div class="t">${esc(z.name)} ${lvChip(z)}${s.offmap ? ' <span class="badge off">hors carte</span>' : ""}</div>
        <div class="n">${esc(s.note) || "<i>Pas de description</i>"}</div></div></button>`;
    }).join("");
    detail.innerHTML = `
      <button class="back">← Toutes les zones</button>
      <div class="head"><img src="${esc(it.icon)}" alt="">
        <div><h2>${esc(it.name)}</h2><div class="sub">${esc(it.cat)} · <code>${esc(it.id)}</code></div></div></div>
      ${body ? `<div class="spot-list">${body}</div>` : `<p class="empty">Cet item n'a pas encore de zone de farm répertoriée.</p>`}`;
  }

  detail.addEventListener("click", (e) => {
    if (e.target.closest(".back")) return select({});
    const zr = e.target.closest(".zone-row");
    if (zr) return select({ zone: zr.dataset.zone });
    const sp = e.target.closest(".spot");
    if (sp && sp.dataset.item) return select({ item: sp.dataset.item, focus: +sp.dataset.idx });
    if (sp) focusSpot(+sp.dataset.idx);
  });

  function focusSpot(idx) {
    const s = spots.find((q) => q.idx === idx);
    if (!s || s.offmap) return;
    focusOn(s.x, s.y, 1.6);
    document.querySelectorAll(".pin.focus").forEach((p) => p.classList.remove("focus"));
    const p = pinsEl.querySelector(`.pin[data-idx="${idx}"]`);
    if (p) p.classList.add("focus");
  }

  // ---------------------------------------------------------------- sélection
  function select(next, { push = true } = {}) {
    state = next;
    Object.values(shapes).forEach((p) => p.classList.remove("hit"));
    svg.classList.remove("dim");
    showTab("zones");

    if (next.item && items.has(next.item)) {
      const list = spotsByItem[next.item] || [];
      renderItem(next.item);
      renderPins(list);
      const zs = [...new Set(list.map((s) => s.zone))];
      zs.forEach((z) => shapes[z] && shapes[z].classList.add("hit"));
      if (list.length) svg.classList.add("dim");
      if (next.focus != null) focusSpot(next.focus);
      else {
        const pts = list.filter((s) => !s.offmap).map((s) => [s.x, s.y]);
        zs.forEach((z) => zoneById[z]?.poly && pts.push(...zoneById[z].poly));
        if (pts.length) focusBox(pts);
      }
      $("#search").value = items.get(next.item).name;
    } else if (next.zone && zoneById[next.zone]) {
      const z = zoneById[next.zone];
      renderZone(next.zone);
      renderPins(spotsByZone[next.zone] || []);
      if (shapes[z.id]) { shapes[z.id].classList.add("hit"); svg.classList.add("dim"); focusBox(z.poly); }
    } else {
      state = {};
      renderHome();
      renderPins(spots);
    }
    if (push) {
      const h = state.item ? "#item=" + encodeURIComponent(state.item) : state.zone ? "#zone=" + state.zone : "";
      history.replaceState(null, "", location.pathname + location.search + h);
    }
  }

  // ---------------------------------------------------------------- recherche
  const input = $("#search"), sug = $("#suggest");
  let results = [], active = -1;

  function search(q, limit = 30) {
    const nq = norm(q).trim();
    if (!nq) return [];
    const terms = nq.split(/\s+/);
    const out = [];
    for (const { it, key } of searchIndex) {
      if (!terms.every((t) => key.includes(t))) continue;
      const n = norm(it.name);
      let score = n.startsWith(nq) ? 0 : n.includes(nq) ? 1 : 2;
      if (!spotsByItem[it.id]) score += 10;
      out.push([score, n.length, it]);
    }
    out.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    return out.slice(0, limit).map((o) => o[2]);
  }
  function renderSuggest() {
    if (!results.length) {
      sug.innerHTML = input.value.trim() ? `<li class="off"><span class="name">Aucun item trouvé</span></li>` : "";
      sug.hidden = !input.value.trim();
      return;
    }
    sug.innerHTML = results.map((it, i) => {
      const n = (spotsByItem[it.id] || []).length;
      return `<li data-id="${esc(it.id)}" class="${i === active ? "active" : ""} ${n ? "" : "off"}" role="option">
        <img src="${esc(it.icon)}" alt=""><span class="name">${esc(it.name)}<small>${esc(it.cat)}</small></span>
        <span class="badge ${n ? "" : "off"}">${n ? n + " spot" + (n > 1 ? "s" : "") : "non répertorié"}</span></li>`;
    }).join("");
    sug.hidden = false;
  }
  input.addEventListener("input", () => { results = search(input.value); active = results.length ? 0 : -1; renderSuggest(); });
  input.addEventListener("focus", () => { if (input.value) { input.select(); results = search(input.value); renderSuggest(); } });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { active = Math.min(results.length - 1, active + 1); renderSuggest(); e.preventDefault(); }
    else if (e.key === "ArrowUp") { active = Math.max(0, active - 1); renderSuggest(); e.preventDefault(); }
    else if (e.key === "Enter" && results[active]) { pick(results[active].id); }
    else if (e.key === "Escape") { sug.hidden = true; input.blur(); }
  });
  sug.addEventListener("mousedown", (e) => {
    const li = e.target.closest("li[data-id]");
    if (li) { e.preventDefault(); pick(li.dataset.id); }
  });
  input.addEventListener("blur", () => setTimeout(() => (sug.hidden = true), 100));
  input.addEventListener("search", () => { if (!input.value) select({}); });
  function pick(id) { sug.hidden = true; input.blur(); select({ item: id }); }

  // ---------------------------------------------------------------- onglets
  document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => showTab(b.dataset.tab)));
  function showTab(name) {
    document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
    for (const t of ["zones", "catalog", "edit"]) $("#tab-" + t).hidden = t !== name;
    if (name === "catalog" && !catalogBuilt) buildCatalog();
  }

  // ---------------------------------------------------------------- catalogue
  let catalogBuilt = false;
  const catEl = $("#catalog"), catSel = $("#cat-select"), catFilter = $("#cat-filter"), catOnly = $("#cat-only");
  function buildCatalog() {
    catalogBuilt = true;
    const cats = [...new Set(itemList.map((i) => i.cat))].sort((a, b) => a.localeCompare(b, "fr"));
    catSel.innerHTML = `<option value="">Toutes les catégories (${itemList.length})</option>` +
      cats.map((c) => `<option>${esc(c)}</option>`).join("");
    renderCatalog();
  }
  function renderCatalog() {
    const q = catFilter.value.trim(), c = catSel.value;
    let list = q ? search(q, 5000) : [...itemList].sort((a, b) => a.name.localeCompare(b.name, "fr"));
    if (c) list = list.filter((i) => i.cat === c);
    if (catOnly.checked) list = list.filter((i) => spotsByItem[i.id]);
    $("#cat-count").textContent = `${list.length} item${list.length > 1 ? "s" : ""}` + (EDIT ? " · clic = copier l'id" : "");
    catEl.innerHTML = list.slice(0, 600).map((it) =>
      `<div class="cell ${spotsByItem[it.id] ? "on" : "off"}" data-id="${esc(it.id)}" title="${esc(it.name)}\n${esc(it.id)}">
        <img src="${esc(it.icon)}" alt="${esc(it.name)}" loading="lazy"></div>`).join("") +
      (list.length > 600 ? `<p class="muted small" style="grid-column:1/-1">… affinez la recherche pour voir la suite.</p>` : "");
  }
  catFilter.addEventListener("input", renderCatalog);
  catSel.addEventListener("change", renderCatalog);
  catOnly.addEventListener("change", renderCatalog);
  catEl.addEventListener("click", (e) => {
    const cell = e.target.closest(".cell");
    if (!cell) return;
    if (EDIT) { copy(cell.dataset.id); $("#edit-item").value = cell.dataset.id; return; }
    select({ item: cell.dataset.id });
  });

  // ---------------------------------------------------------------- édition
  const toast = $("#toast");
  let toastT;
  function copy(text) {
    navigator.clipboard?.writeText(text).catch(() => {});
    toast.textContent = "Copié : " + (text.length > 40 ? text.slice(0, 40) + "…" : text);
    toast.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(() => (toast.hidden = true), 1600);
  }
  function pointInPoly([x, y], poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  const polyPts = [];
  let lastPt = null;
  function updateEdit() {
    const id = $("#edit-item").value.trim() || "ITEM_ID";
    if (lastPt) {
      const z = ZONES.find((zz) => zz.poly && pointInPoly(lastPt, zz.poly));
      $("#edit-snippet").textContent =
        `{ item: "${id}", zone: "${z ? z.id : "ZONE_ID"}", x: ${lastPt[0]}, y: ${lastPt[1]}, note: "" },`;
    }
    $("#edit-poly").textContent = "[" + polyPts.map((p) => `[${p[0]},${p[1]}]`).join(",") + "]";
    draftPoly.setAttribute("points", polyPts.map((p) => p.join(",")).join(" "));
    draftPts.innerHTML = polyPts.map((p) => `<circle class="draft-pt" cx="${p[0]}" cy="${p[1]}" r="4"/>`).join("");
  }
  if (EDIT) {
    viewport.addEventListener("click", (e) => {
      if (moved || e.target.closest(".pin")) return;
      lastPt = toMap(e);
      polyPts.push(lastPt);
      showTab("edit");
      updateEdit();
      copy($("#edit-snippet").textContent);
    });
    $("#edit-item").addEventListener("input", updateEdit);
    $("#edit-copy").onclick = () => copy($("#edit-snippet").textContent);
    $("#poly-copy").onclick = () => copy($("#edit-poly").textContent);
    $("#poly-undo").onclick = () => { polyPts.pop(); updateEdit(); };
    $("#poly-clear").onclick = () => { polyPts.length = 0; updateEdit(); };
  }

  // ---------------------------------------------------------------- démarrage
  function fromHash() {
    const h = new URLSearchParams(location.hash.slice(1));
    if (h.get("item")) select({ item: h.get("item") }, { push: false });
    else if (h.get("zone")) select({ zone: h.get("zone") }, { push: false });
    else select({}, { push: false });
  }
  img.addEventListener("load", fit);
  fit();
  fromHash();
  window.addEventListener("hashchange", fromHash);
  if (EDIT) showTab("edit");
})();
