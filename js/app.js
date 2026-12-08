// สมุดทริป: เว็บแอปวางแผนเที่ยวกับเพื่อน (ไม่ต้อง build)
(function () {
  "use strict";
  const { makeStore, randomKey, LS } = window.TripStore;

  // ---------- helpers ----------
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const safeUrl = (u) => (/^https:\/\/[^\s"'<>]+$/i.test(String(u || "").trim()) ? String(u).trim() : "");
  const safeImg = (u) => { u = String(u || "").trim(); return /^img\/[\w.-]+$/.test(u) ? u : safeUrl(u); };
  const BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
  const docRef = (u) => { const m = String(u || "").match(/^doc:([\w-]+)$/); return m ? m[1] : ""; };
  // ใช้กับรูปแผนที่รายวัน ซึ่งอาจเป็นไฟล์ในโปรเจกต์ ลิงก์ https หรือรูปที่อัปโหลด (doc:id)
  const imgAttr = (u) => { const id = docRef(u); return id ? `src="${BLANK}" data-doc="${esc(id)}"` : `src="${esc(safeImg(u))}"`; };
  const hasImg = (u) => !!(docRef(u) || safeImg(u));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const enc = encodeURIComponent;
  const DOW = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
  const DOW_FULL = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];
  const MON = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
  const ZHN = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];
  const dow = (d) => new Date(d + "T12:00:00Z").getUTCDay();
  const dShort = (d) => (d ? `${+d.slice(8, 10)} ${MON[+d.slice(5, 7) - 1]}` : "");
  const fmtDate = (d) => (d ? `${DOW[dow(d)]} ${dShort(d)}` : "");
  const fmtMin = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const startMin = (t) => { const m = String(t || "").match(/(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : 9999; };
  const closeMin = (h) => { const m = String(h || "").match(/(\d{1,2}):(\d{2})\s*$/); return m ? +m[1] * 60 + +m[2] : null; };
  const money = (n) => (Math.round(n * 100) / 100).toLocaleString("th-TH", { maximumFractionDigits: 2 });
  const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const dayDiff = (a, b) => Math.round((new Date(b + "T12:00:00Z") - new Date(a + "T12:00:00Z")) / 864e5);
  const zhShort = (zh) => String(zh || "").split(/[（(·]/)[0].trim();

  function nowIn(tz) {
    try {
      const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
        .formatToParts(new Date()).map((x) => [x.type, x.value]));
      return { date: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute };
    } catch (e) {
      const d = new Date();
      return { date: d.toISOString().slice(0, 10), min: d.getHours() * 60 + d.getMinutes() };
    }
  }

  const SV = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const I = {
    plan: SV('<path d="M5 4.5h11.5a2 2 0 0 1 2 2V20l-3-1.7-3 1.7-3-1.7-3 1.7-1.5-.9V6.5a2 2 0 0 1 2-2z"/><path d="M8.5 9h6M8.5 12.5h4"/>'),
    pin: SV('<path d="M12 21s-6.5-6.1-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 14.9 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.3"/>'),
    prep: SV('<rect x="4" y="5" width="16" height="15.5" rx="3"/><path d="M9 3.5h6v3H9zM8.5 12.5l2.3 2.3 4.7-4.6"/>'),
    money: SV('<rect x="3" y="6.5" width="18" height="12.5" rx="3"/><circle cx="12" cy="12.75" r="2.6"/><path d="M6.5 10v5.5M17.5 10v5.5"/>'),
    share: SV('<path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>'),
    check: SV('<path d="M5 12.5l4.5 4.5L19 7.5" stroke-width="3"/>'),
    map: SV('<path d="M9 4.5l-5 2v13l5-2 6 2 5-2v-13l-5 2z"/><path d="M9 4.5v13M15 6.5v13"/>'),
    route: SV('<circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="6" r="2.2"/><path d="M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/>'),
    edit: SV('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
    bed: SV('<path d="M3 18V7M3 14h18v4M21 14v-2.5a3 3 0 0 0-3-3h-7V14"/><circle cx="7" cy="11" r="1.8"/>'),
    info: SV('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.2" stroke-width="2.2"/>'),
    plus: SV('<path d="M12 5v14M5 12h14" stroke-width="2.4"/>'),
    compass: SV('<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>'),
  };
  const AVC = ["#B8241B", "#3D7A68", "#B9851F", "#2F5B7C", "#7A3E6B", "#566B2E", "#9A4A1E"];
  function avatar(m, cls = "") {
    if (!m) return "";
    let h = 0; for (const c of String(m.id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const ini = String(m.name).replace(/^[เแโใไ]/, "").slice(0, 1) || String(m.name).slice(0, 1);
    return `<span class="av ${cls}" style="background:${AVC[h % AVC.length]}" title="${esc(m.name)}">${esc(ini)}</span>`;
  }

  // ---------- state ----------
  const S = { sel: null, store: null, key: null, tab: "plan", dayId: null, me: null, q: "", zone: "all", sheet: null, introOpen: false, armed: null, stamped: null, scrollNow: false, justChosen: null };
  const app = $("#app");
  const sheetRoot = $("#sheet-root");
  const st = () => S.store;
  const meta = () => st().get("meta", "trip") || {};
  const meName = () => st().get("member", S.me)?.name || "";
  const member = (id) => st().get("member", id);
  const memberName = (id) => member(id)?.name || "ไม่ระบุ";

  function toast(msg) {
    document.querySelectorAll(".toast").forEach((t) => t.remove());
    const t = document.createElement("div");
    t.className = "toast";
    t.setAttribute("role", "status");
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2600);
  }
  async function save(kind, id, data) {
    try { return await st().put(kind, id, data, meName()); } catch (e) { console.error(e); toast("บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง"); }
  }
  async function remove(kind, id) {
    try { await st().del(kind, id); } catch (e) { console.error(e); toast("ลบไม่สำเร็จ ลองใหม่อีกครั้ง"); }
  }

  // ---------- data queries ----------
  const days = () => st().all("day").sort((a, b) => a.date.localeCompare(b.date));
  const dayNo = (id) => days().findIndex((d) => d.id === id) + 1;
  const slotsOf = (dayId) => st().all("slot").filter((s) => s.dayId === dayId).sort((a, b) => startMin(a.time) - startMin(b.time) || (a.ord ?? 0) - (b.ord ?? 0));
  const zones = () => st().all("zone");
  const zoneOf = (id) => st().get("zone", id);
  const sugsOf = (slotId) => st().all("sug").filter((s) => s.slotId === slotId);
  const votesOf = (sugId) => st().all("vote").filter((v) => v.sugId === sugId);
  const usesOf = (placeId) => st().all("slot").filter((s) => s.placeId === placeId || (s.also || []).includes(placeId));
  const showTitle = (s) => String(s.title).replace(/\bxx\b/g, s.chosen || "…");
  const isHotel = (p) => (p.tags || []).includes("hotel");

  function warnings(slot, day) {
    const p = st().get("place", slot.placeId);
    if (!p || !day) return [];
    const w = [];
    const wd = dow(day.date);
    if ((p.closed || []).includes(wd)) w.push(`ปิดวัน${DOW_FULL[wd]}`);
    const c = closeMin(p.hours);
    const s = startMin(slot.time);
    if (c != null && s < 9999 && s >= c) w.push(`เลยเวลาปิด ${fmtMin(c)} น.`);
    return w;
  }
  const hasXY = (p) => p && p.lat != null && p.lat !== "" && p.lng != null && p.lng !== "";
  const amapUrl = (p) => hasXY(p)
    ? `https://uri.amap.com/marker?position=${p.lng},${p.lat}&name=${enc(p.name)}&coordinate=gaode&callnative=1`
    : `https://uri.amap.com/search?keyword=${enc(p.zh || p.name)}&city=310000&callnative=1`;
  const gmapUrl = (p) => hasXY(p) ? `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}` : `https://www.google.com/maps/search/?api=1&query=${enc(p.name + " Shanghai")}`;
  function routeUrl(slots, day) {
    const pts = [];
    const hotel = st().get("place", day.hotelId);
    slots.forEach((s) => { const p = st().get("place", s.placeId); if (hasXY(p)) { const k = `${p.lat},${p.lng}`; if (pts[pts.length - 1] !== k) pts.push(k); } });
    if (hasXY(hotel) && pts[0] !== `${hotel.lat},${hotel.lng}`) pts.unshift(`${hotel.lat},${hotel.lng}`);
    return pts.length >= 2 ? "https://www.google.com/maps/dir/" + pts.join("/") : "";
  }
  const photoOf = (slot) => { const p = st().get("place", slot.placeId); return p && safeImg(p.photo) ? p : null; };

  // ---------- seeding ----------
  function seedRows(seed) {
    const rows = [{ kind: "meta", id: "trip", data: seed.meta }];
    seed.zones.forEach((z, i) => rows.push({ kind: "zone", id: z.id, data: { ...z, ord: i } }));
    seed.days.forEach((d) => rows.push({ kind: "day", id: d.id, data: d }));
    seed.slots.forEach((s) => rows.push({ kind: "slot", id: s.id, data: s }));
    seed.places.forEach((p) => rows.push({ kind: "place", id: p.id, data: p }));
    seed.tasks.forEach((t) => rows.push({ kind: "task", id: t.id, data: t }));
    return rows;
  }
  function blankRows({ title, start, n }) {
    const rows = [{ kind: "meta", id: "trip", data: { title, tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Bangkok", currency: "THB", flights: [], tips: [], backup: [] } }];
    for (let i = 0; i < n; i++) rows.push({ kind: "day", id: "d" + (i + 1), data: { date: addDays(start, i), title: `วันที่ ${i + 1}`, zone: "", hotel: "", hotelId: "", intro: "", alts: [], highlights: [], ord: i } });
    return rows;
  }

  // ---------- อัปเดตทริปที่สร้างจากแผนตั้งต้นรุ่นเก่า ----------
  // เติมเฉพาะช่องที่ยังไม่มี (รูป แผนที่ ชื่อสั้น ประเภท ฯลฯ) ไม่ทับสิ่งที่ผู้ใช้แก้ไว้ และไม่เพิ่มรายการที่ผู้ใช้ลบไปแล้ว
  async function migrateSeed() {
    const seed = window.TRIP_SEED;
    if (!seed || !seed.meta.seedId) return;
    const m = meta();
    const sameTrip = m.seedId === seed.meta.seedId ||
      (!m.seedId && st().get("day", "d1")?.date === seed.days[0]?.date && !!st().get("slot", "d1s1"));
    if (!sameTrip || (m.seedVersion || 0) >= seed.meta.seedVersion) return;
    const rows = [];
    const fill = (kind, list) => list.forEach((src) => {
      const cur = st().get(kind, src.id);
      if (!cur) return;
      const add = {};
      Object.keys(src).forEach((k) => { if (cur[k] === undefined || cur[k] === null) add[k] = src[k]; });
      if (Object.keys(add).length) rows.push({ kind, id: src.id, data: { ...cur, ...add } });
    });
    fill("day", seed.days);
    fill("slot", seed.slots);
    fill("place", seed.places);
    fill("zone", seed.zones.map((z, i) => ({ ...z, ord: i })));
    const mm = { ...m, seedId: seed.meta.seedId, seedVersion: seed.meta.seedVersion };
    if (!(m.flights || []).length || (m.flights || []).some((f) => !f.from)) mm.flights = seed.meta.flights;
    Object.keys(seed.meta).forEach((k) => { if (mm[k] === undefined) mm[k] = seed.meta[k]; });
    rows.push({ kind: "meta", id: "trip", data: mm });
    await st().bulk(rows);
    return rows.length;
  }

  // ---------- boot ----------
  async function boot() {
    const cfg = window.TRIP_CONFIG || {};
    const hasSb = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);
    const key = new URLSearchParams(location.hash.slice(1)).get("t");
    if (hasSb && !window.supabase) return fatal("โหลดระบบเชื่อมต่อข้อมูลไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองเปิดใหม่");
    if (hasSb && !key) return landing();
    await openTrip(hasSb ? key : "local");
  }
  async function openTrip(key, seedWith) {
    S.key = key;
    S.store = makeStore(key);
    S.store.onChange(render);
    try { await S.store.load(); } catch (e) { console.error(e); return fatal("เชื่อมต่อข้อมูลทริปไม่ได้ ตรวจการตั้งค่า Supabase หรืออินเทอร์เน็ต"); }
    if (S.store.isEmpty()) {
      try {
        if (S.store.mode === "local" || seedWith === "sh") await S.store.bulk(seedRows(window.TRIP_SEED));
        else if (seedWith && seedWith.title) await S.store.bulk(blankRows(seedWith));
        else return notFound();
      } catch (e) { console.error(e); return fatal("สร้างทริปไม่สำเร็จ ตรวจว่ารัน schema.sql ใน Supabase แล้ว"); }
    }
    try { const n = await migrateSeed(); if (n) console.info("updated trip data:", n, "items"); } catch (e) { console.warn("migrate failed", e); }
    if (S.store.mode === "supabase") { LS.set("trip-last", key); S.store.startSync(); }
    S.me = LS.get("trip-me:" + key);
    if (S.me && !member(S.me)) S.me = null;
    const n = nowIn(meta().tz || "Asia/Shanghai");
    const ds = days();
    S.dayId = (ds.find((d) => d.date === n.date) || ds[0] || {}).id;
    S.scrollNow = true;
    render();
  }
  function fatal(msg) {
    app.innerHTML = `<div class="landing"><h1>เปิดสมุดทริปไม่ได้</h1><p>${esc(msg)}</p><button class="btn solid" data-act="reload">ลองใหม่</button></div>`;
  }
  function notFound() {
    app.innerHTML = `<div class="landing"><h1>ไม่พบทริปนี้</h1><p>ลิงก์อาจคัดลอกมาไม่ครบ ลองขอลิงก์จากเพื่อนอีกครั้ง หรือสร้างทริปใหม่</p><button class="btn solid" data-act="goHome">ไปหน้าแรก</button></div>`;
  }
  function landing() {
    const last = LS.get("trip-last");
    app.innerHTML = `<div class="landing">
      <p class="scribble">ไปเที่ยวกันไหม</p>
      <h1>สมุดทริป<br>ที่ทั้งแก๊งเขียนด้วยกัน</h1>
      <p>ทุกคนเห็นแผนเดียวกัน ช่วยกันเสนอร้าน โหวต แบ่งกันจอง และหารค่าใช้จ่ายในลิงก์เดียว</p>
      <div class="stack" style="margin-top:24px">
        ${last ? `<button class="btn solid" data-act="openLast">เปิดทริปล่าสุด</button>` : ""}
        <button class="btn ${last ? "" : "red"}" data-act="newShanghai">สร้างทริปจากแผนเซี่ยงไฮ้</button>
        <button class="btn" data-act="newBlank">เริ่มทริปใหม่จากหน้าว่าง</button>
      </div>
      <p style="font-size:13.5px;margin-top:20px">เพื่อนส่งลิงก์ทริปมาแล้ว? เปิดลิงก์นั้นได้เลย</p>
    </div>`;
  }

  // ---------- render ----------
  function render() {
    if (!st() || st().isEmpty()) return;
    const a = document.activeElement;
    const keepQ = a && a.id === "q" ? a.selectionStart : null;
    const views = { plan: viewPlan, places: viewPlaces, prep: viewPrep, money: viewMoney };
    const fit = S.tab === "plan";
    document.body.classList.toggle("lock", fit);
    app.className = fit ? "wide" : "";
    app.innerHTML = header() + (views[S.tab] || viewPlan)() + nav();
    if (keepQ != null) { const q = $("#q"); q.focus(); q.setSelectionRange(keepQ, keepQ); }
    if (S.scrollNow) { S.scrollNow = false; const n = $(".stop.now"); if (n) n.scrollIntoView({ block: "nearest" }); }
    if (S.sheet && !sheetRoot.contains(document.activeElement) && !S.sheet.form) renderSheet();
    hydrate(app);
    if (S.tab === "plan") { layoutPins(); showPins(S.sel); }
  }
  function hydrate(root) {
    root.querySelectorAll("img[data-doc]").forEach((im) => {
      st().getImage(im.dataset.doc).then((src) => { if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(src)) im.src = src; }).catch(() => {});
    });
  }

  function header() {
    const m = meta();
    const local = st().mode === "local";
    const ms = st().all("member");
    const status = local ? "โหมดทดลอง ข้อมูลอยู่ในเครื่องนี้" : st().offline ? "ออฟไลน์ กำลังแสดงข้อมูลล่าสุด" : `ซิงก์กับเพื่อน ${ms.length} คน`;
    return `<header class="top">
      <div class="ttl"><h1>${esc(m.title)}</h1><div class="status"><i class="dot ${local || st().offline ? "off" : ""}"></i>${esc(status)}</div></div>
      ${S.me ? `<button class="faces" data-act="who" aria-label="สมาชิกในทริป">${ms.slice(0, 4).reverse().map((x) => avatar(x)).join("")}</button>` : `<button class="claim" data-act="who">ใส่ชื่อ</button>`}
      <button class="round" data-act="menu" aria-label="แชร์และตั้งค่า">${I.share}</button>
    </header>`;
  }
  function nav() {
    const b = (id, icon, label) => `<button class="${S.tab === id ? "on" : ""}" data-act="tab" data-tab="${id}" aria-current="${S.tab === id ? "page" : "false"}">${icon}<span>${label}</span></button>`;
    return `<nav class="nav"><div class="nav-in">${b("plan", I.plan, "แผน")}${b("places", I.pin, "สถานที่")}${b("prep", I.prep, "เตรียมตัว")}${b("money", I.money, "เงิน")}</div></nav>`;
  }

  // ----- แผน -----
  const KIND = { see: "เที่ยว", meal: "กิน", shop: "ช้อป", move: "เดินทาง", rest: "พัก" };
  const kindOf = (s) => (KIND[s.kind] ? s.kind : s.meal ? "meal" : "see");
  function endOf(s, next) {
    const a = startMin(s.time);
    const m = String(s.time || "").match(/\d{1,2}:\d{2}\s*[–-]\s*(\d{1,2}):(\d{2})/);
    if (m) return +m[1] * 60 + +m[2];
    const e = startMin(s.end);
    if (e < 9999 && e > a) return e;
    const nx = next ? startMin(next.time) : 9999;
    return Math.max(a + 20, Math.min(nx, a + 60));
  }
  const blockLabel = (s) => (s.chosen ? `${s.short || "ร้าน"} · ${s.chosen}` : s.short || showTitle(s));

  const seedDay = (id) => (meta().seedId && window.TRIP_SEED && meta().seedId === window.TRIP_SEED.meta.seedId ? window.TRIP_SEED.days.find((d) => d.id === id) : null);
  function mapCaption(day) {
    if (docRef(day.map)) return day.mapBy && member(day.mapBy) ? `${memberName(day.mapBy)} เพิ่มรูปนี้` : "รูปที่เพิ่มเอง";
    const sd = seedDay(day.id);
    if ((sd && sd.map && day.map === sd.map) || /^img\//.test(day.map || "")) return "แผนที่จากไฟล์แผนเที่ยว (ฐานแผนที่ Amap)";
    return "รูปจากลิงก์";
  }
  function selCard(day) {
    const s = S.sel && st().get("slot", S.sel);
    if (!s || s.dayId !== day.id) {
      const can = day.mapCal && day.mapCal.src === day.map;
      return `<p class="dmc">${esc(mapCaption(day))}${can ? " · ชี้หรือกดรายการทางซ้ายเพื่อดูหมุด" : ""}</p>`;
    }
    const pins = slotPins(day, s);
    return `<div class="selcard"><i class="sdot k-${kindOf(s)}"></i><span><b>${esc(slotLabel(s))}</b> <span class="num">${esc(String(s.time).replace(/^ราว\s*/, ""))}</span>${pins.length ? "" : ` · <em>ไม่มีหมุดในรูปนี้</em>`}</span>
      <button class="tool solid" data-act="slot" data-id="${esc(s.id)}">ดูรายละเอียด</button></div>`;
  }
  function mapButtons(day) {
    const has = hasImg(day.map);
    const sd = seedDay(day.id);
    const canRestore = sd && sd.map && day.map !== sd.map;
    return `<div class="mapctl">
      <button class="tool solid" data-act="mapUpload" data-id="${esc(day.id)}">${has ? "เปลี่ยนรูป" : "อัปโหลดรูป"}</button>
      <button class="tool" data-act="mapLink" data-id="${esc(day.id)}">ใช้ลิงก์รูป</button>
      ${canRestore ? `<button class="tool" data-act="mapRestore" data-id="${esc(day.id)}">ใช้รูปเดิมจากไฟล์</button>` : ""}
      ${has ? `<button class="tool quiet" data-act="mapRemove" data-id="${esc(day.id)}">${S.armed === "map:" + day.id ? "แตะอีกครั้งเพื่อลบ" : "ลบรูป"}</button>` : ""}
    </div>`;
  }

  // ---------- หมุดบนรูปแผนที่ (ใช้ได้เมื่อรูปยังเป็นแผนที่ที่ปรับเทียบตำแหน่งไว้) ----------
  function pinPos(day, placeId) {
    const c = day && day.mapCal;
    if (!c || !placeId || c.src !== day.map) return null;
    if (c.pins && c.pins[placeId]) return c.pins[placeId];
    const p = st().get("place", placeId);
    if (!hasXY(p)) return null;
    const x = c.ax * p.lng + c.bx, y = c.ay * p.lat + c.by;
    return x >= 0 && x <= 1 && y >= 0.03 && y <= c.maxY ? [x, y] : null;
  }
  function slotPins(day, s) {
    const ids = [...new Set([s.placeId, ...(s.also || [])].filter(Boolean))];
    return ids.map((pid) => ({ pid, pos: pinPos(day, pid) })).filter((x) => x.pos);
  }
  const slotLabel = (s) => (s.short ? (s.chosen ? `${s.short} · ${s.chosen}` : s.short) : showTitle(s));
  function hotspots(day, slots) {
    const byPlace = new Map();
    slots.forEach((s) => slotPins(day, s).forEach(({ pid, pos }) => {
      if (!byPlace.has(pid)) byPlace.set(pid, { pos, ids: [] });
      byPlace.get(pid).ids.push(s.id);
    }));
    return [...byPlace.entries()].map(([pid, h]) => {
      const p = st().get("place", pid);
      return `<span class="hot" data-act="pickPin" data-slots="${esc(h.ids.join(" "))}" data-place="${esc(pid)}" style="left:${(h.pos[0] * 100).toFixed(2)}%;top:${(h.pos[1] * 100).toFixed(2)}%"><i></i><b>${esc(p ? p.name.split(" (")[0] : "")}</b></span>`;
    }).join("");
  }
  const isWide = () => window.matchMedia("(min-width:720px)").matches;
  function layoutPins() {
    const im = $(".daymap .dmimg img"), layer = $(".daymap .pinlayer");
    if (!im || !layer) return;
    const place = () => { layer.style.left = im.offsetLeft + "px"; layer.style.top = im.offsetTop + "px"; layer.style.width = im.offsetWidth + "px"; layer.style.height = im.offsetHeight + "px"; };
    if (im.complete && im.naturalWidth) place(); else im.addEventListener("load", place, { once: true });
  }
  function showPins(slotId) {
    document.querySelectorAll(".daymap .hot").forEach((h) => h.classList.toggle("on", !!slotId && h.dataset.slots.split(" ").includes(slotId)));
  }

  function viewPlan() { return viewDay(); }

  function viewDay() {
    const ds = days();
    const day = st().get("day", S.dayId) || ds[0];
    if (!day) return `<div class="page"><p class="empty">ยังไม่มีวันในทริปนี้</p></div>`;
    const n = nowIn(meta().tz || "Asia/Shanghai");
    const idx = ds.findIndex((d) => d.id === day.id);
    const chips = ds.map((d) => `<button class="dchip ${d.id === day.id ? "on" : ""} ${d.date === n.date ? "today" : ""}" data-act="day" data-id="${esc(d.id)}" aria-pressed="${d.id === day.id}"><b>${+d.date.slice(8, 10)}</b> ${DOW[dow(d.date)]}</button>`).join("");
    const slots = slotsOf(day.id);
    const isToday = n.date === day.date;
    let curId = null;
    if (isToday) slots.forEach((s) => { if (startMin(s.time) <= n.min) curId = s.id; });
    const curStart = curId ? startMin(st().get("slot", curId).time) : -1;
    const toGo = ds[0] ? dayDiff(n.date, ds[0].date) : 0;
    const route = routeUrl(slots, day);
    const mapRef = hasImg(day.map) ? day.map : "";
    const cover = safeImg(day.cover);
    const stamp = S.stamped !== day.id;
    S.stamped = day.id;

    const rows = slots.map((s, i) => {
      const p = st().get("place", s.placeId);
      const transit = ["move", "rest"].includes(kindOf(s));
      const ph = transit ? null : photoOf(s);
      const w = warnings(s, day);
      // บรรทัดรองแสดงเรื่องที่สำคัญที่สุดเรื่องเดียว
      let sub = "", subCls = "";
      if (w.length) { sub = "⚠ " + w.join(" · "); subCls = "red"; }
      else if (s.pick && !s.chosen) { const c = sugsOf(s.id).length; sub = c ? `🍜 เสนอแล้ว ${c} ร้าน มาโหวตกัน` : "🍜 ยังไม่ได้เลือกร้าน"; subCls = "gold"; }
      else if (s.chosen) { sub = `ร้าน ${s.chosen}`; subCls = "jade"; }
      else {
        const bits = [];
        const m = String(s.time).match(/[–-]\s*(\d{1,2}:\d{2})/);
        if (m) bits.push(`ถึง ${m[1]}`);
        if (!transit && p && (p.tags || []).includes("booking")) bits.push("ต้องจอง");
        if (!transit && p && (p.tags || []).includes("indoor")) bits.push("ในร่ม");
        if (s.optional) bits.push("ไม่บังคับ");
        if (!bits.length && p && p.zh) bits.push(zhShort(p.zh));
        sub = bits.join(" · ");
      }
      const now = s.id === curId;
      const past = isToday && curId && startMin(s.time) < curStart;
      const t = String(s.time).replace(/^ราว\s*/, "").split(/[–-]/)[0].trim();
      return `<li><button class="stop ${now ? "now" : ""} ${past ? "past" : ""} ${S.sel === s.id ? "sel" : ""}" data-act="row" data-id="${esc(s.id)}">
        <span class="st num">${esc(t)}</span><i class="sbar k-${kindOf(s)}" aria-hidden="true"></i>
        <span class="sx"><span class="sn">${now ? `<em>ตอนนี้</em>` : ""}${esc(s.short ? (s.chosen ? `${s.short} · ${s.chosen}` : s.short) : showTitle(s))}</span>${sub ? `<span class="ss ${subCls}">${esc(sub)}</span>` : ""}</span>
        ${ph ? `<img class="sp" src="${esc(safeImg(ph.photo))}" alt="" loading="lazy">` : `<span class="sp none"></span>`}
      </button></li>`;
    }).join("");

    const mapPanel = `<aside class="daymap" aria-label="รูปแผนที่วันนี้">
        <div class="dmh"><h3>${mapRef ? "แผนที่" : ""}วันที่ ${idx + 1}</h3>
          <div class="dmb">${route ? `<a class="tool" href="${esc(route)}" target="_blank" rel="noopener">${I.route}Google Maps</a>` : ""}${mapRef ? `<button class="tool" data-act="dayMap" data-id="${esc(day.id)}">ขยาย</button>` : ""}</div></div>
        ${mapRef ? `<div class="dmimg" data-drop="${esc(day.id)}"><img ${imgAttr(mapRef)} alt="รูปแผนที่ของวันที่ ${idx + 1}" data-act="dayMap" data-id="${esc(day.id)}"><div class="pinlayer">${hotspots(day, slots)}</div></div>
          <div class="dmf">${selCard(day)}${mapButtons(day)}</div>`
          : `<div class="dmimg none" data-drop="${esc(day.id)}">${I.map}<b>เพิ่มรูปแผนที่ของวันนี้</b><p>ลากรูปมาวางตรงนี้ หรือเลือกจากปุ่มด้านล่าง</p>${mapButtons(day)}</div>`}
      </aside>`;
    return `<section class="dayfit"><div class="dayl">
      <div class="dchips">${chips}</div>
      <div class="dtop">
        <span class="seal tiny ${stamp ? "stamp-in" : ""}" aria-hidden="true">${idx < 10 ? `第${ZHN[idx]}天` : `D${idx + 1}`}</span>
        <div class="dtt"><h2 title="${esc(day.title)}">${esc(day.zone || day.title)}</h2>
          <p>${DOW_FULL[dow(day.date)]} ${dShort(day.date)}${day.hotel ? ` · พัก ${esc(day.hotel.replace(/^ย้ายไป\s*/, ""))}` : ""}${toGo > 1 && idx === 0 ? ` · <b class="hand">อีก ${toGo} วันได้ไป</b>` : ""}</p></div>
        <div class="dicons">
          <button class="ib mapbtn" data-act="dayMap" data-id="${esc(day.id)}" aria-label="รูปแผนที่วันนี้" title="รูปแผนที่วันนี้">${mapRef ? `<img ${imgAttr(mapRef)} alt="">` : I.map}</button>
          ${route ? `<a class="ib" href="${esc(route)}" target="_blank" rel="noopener" aria-label="เส้นทางใน Google Maps" title="เส้นทางใน Google Maps">${I.route}</a>` : ""}
          <button class="ib" data-act="dayInfo" data-id="${esc(day.id)}" aria-label="ข้อมูลวันนี้" title="ข้อมูลวันนี้">${I.info}</button>
          <button class="ib solid" data-act="newSlot" data-day="${esc(day.id)}" aria-label="เพิ่มช่วงเวลา" title="เพิ่มช่วงเวลา">${I.plus}</button>
        </div>
      </div>
      <ol class="stops" style="--rows:${Math.max(slots.length, 1)}">${rows || `<li class="empty">วันนี้ยังว่างอยู่ กด + เพิ่ม เพื่อเริ่มเติมแผน</li>`}</ol>
    </div>${mapPanel}</section>`;
  }

  // ----- สถานที่ -----
  function viewPlaces() {
    const q = S.q.trim().toLowerCase();
    const zs = zones();
    let ps = st().all("place");
    const wishOf = (list) => list.filter((p) => !usesOf(p.id).length && !isHotel(p));
    if (S.zone === "wish") ps = wishOf(ps);
    else if (S.zone !== "all") ps = ps.filter((p) => p.zone === S.zone);
    if (q) ps = ps.filter((p) => `${p.name} ${p.zh} ${p.note}`.toLowerCase().includes(q));
    const tile = (p) => {
      const z = zoneOf(p.zone);
      const used = [...new Set(usesOf(p.id).map((s) => dayNo(s.dayId)).filter((x) => x > 0))].sort((a, b) => a - b);
      const tags = [];
      if (used.length) tags.push(`<span class="tag">วันที่ ${used.join(", ")}</span>`);
      else if (!isHotel(p)) tags.push(`<span class="tag gold">ยังไม่ลงวัน</span>`);
      if ((p.tags || []).includes("indoor")) tags.push(`<span class="tag jade">ในร่ม</span>`);
      if ((p.tags || []).includes("booking")) tags.push(`<span class="tag blue">ต้องจอง</span>`);
      if ((p.closed || []).length) tags.push(`<span class="tag red">ปิด${p.closed.map((d) => DOW[d]).join(" ")}</span>`);
      return `<button class="pcard" data-act="place" data-id="${esc(p.id)}">
        <span class="znum">${z ? z.no : "·"}</span>
        <span class="pbody"><span class="nm">${esc(p.name)}</span>
          ${p.zh ? `<span class="zhs zh">${esc(p.zh)}</span>` : ""}
          ${p.hours ? `<span class="zhs">เวลา ${esc(p.hours)}</span>` : ""}
          ${tags.length ? `<span class="tags">${tags.join("")}</span>` : ""}</span>
      </button>`;
    };
    let body = "";
    if (S.zone === "all" && !q) {
      const wish = wishOf(ps);
      if (wish.length) body += `<div class="head"><h3>ปักหมุดไว้ แต่ยังไม่ลงวันไหน</h3><span>${wish.length} ที่</span></div><div class="plist">${wish.map(tile).join("")}</div>`;
      zs.forEach((z) => {
        const inz = ps.filter((p) => p.zone === z.id && !wish.includes(p));
        if (inz.length) body += `<div class="head"><h3>${z.no}. ${esc(z.name)}</h3><span>${esc(z.travel || "")}</span></div><div class="plist">${inz.map(tile).join("")}</div>`;
      });
      const nz = ps.filter((p) => !zoneOf(p.zone) && !wish.includes(p));
      if (nz.length) body += `<div class="head"><h3>ไม่ระบุโซน</h3></div><div class="plist">${nz.map(tile).join("")}</div>`;
    } else {
      body = ps.length ? `<div class="plist" style="margin-top:14px">${ps.map(tile).join("")}</div>` : `<p class="empty" style="margin-top:14px">ไม่เจอที่นี้ ลองค้นด้วยชื่ออื่น หรือเพิ่มเป็นสถานที่ใหม่</p>`;
    }
    const zc = (id, label) => `<button class="z ${S.zone === id ? "on" : ""}" data-act="zone" data-id="${esc(id)}">${esc(label)}</button>`;
    return `<div class="page">
      <input id="q" class="search" type="search" placeholder="ค้นชื่อไทย อังกฤษ หรือจีน" value="${esc(S.q)}" autocomplete="off" aria-label="ค้นหาสถานที่">
      <div class="zones">${zc("all", "ทั้งหมด")}${zc("wish", "ยังไม่ลงวัน")}${zs.map((z) => zc(z.id, `${z.no} ${z.name}`)).join("")}</div>
      ${body}
      <button class="addline" style="margin-top:20px" data-act="newPlace">+ เพิ่มสถานที่ที่อยากไป</button>
    </div>`;
  }

  // ----- เตรียมตัว -----
  function viewPrep() {
    const m = meta();
    const ts = st().all("task");
    const done = ts.filter((t) => t.done).length;
    const pct = ts.length ? done / ts.length : 0;
    const C = 2 * Math.PI * 30;
    const row = (t) => {
      const dn = days().findIndex((d) => d.date === t.date);
      const owner = member(t.assignee);
      return `<div class="todo ${t.done ? "done" : ""}">
        <button class="tick ${t.done ? "on" : ""}" data-act="toggleTask" data-id="${esc(t.id)}" aria-label="${t.done ? "ยกเลิกเสร็จแล้ว" : "ทำเสร็จแล้ว"}" aria-pressed="${!!t.done}">${t.done ? I.check : ""}</button>
        <div style="flex:1;min-width:0;cursor:pointer" data-act="editTask" data-id="${esc(t.id)}">
          <div class="tt">${esc(t.title)}</div>
          ${t.detail ? `<div class="td">${esc(t.detail)}</div>` : ""}
          ${t.date ? `<div class="td">ใช้${dn >= 0 ? `วันที่ ${dn + 1} ` : ""}(${fmtDate(t.date)})</div>` : ""}
        </div>
        ${owner ? `<button class="owner" data-act="assign" data-id="${esc(t.id)}">${avatar(owner, "sm")}${esc(owner.name)}</button>`
          : t.done ? "" : `<button class="claim" data-act="claim" data-id="${esc(t.id)}">รับเรื่องนี้</button>`}
      </div>`;
    };
    const book = ts.filter((t) => t.cat === "book");
    const prep = ts.filter((t) => t.cat !== "book");
    const nobody = ts.filter((t) => !t.done && !t.assignee).length;
    return `<div class="page">
      <div class="ring">
        <svg viewBox="0 0 76 76" aria-hidden="true"><circle cx="38" cy="38" r="30" fill="none" stroke="var(--paper2)" stroke-width="9"/>
          <circle cx="38" cy="38" r="30" fill="none" stroke="var(--jade)" stroke-width="9" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}" transform="rotate(-90 38 38)"/>
          <text x="38" y="44" text-anchor="middle" font-size="17" font-weight="700" fill="var(--ink)" font-family="Anuphan,sans-serif">${Math.round(pct * 100)}%</text></svg>
        <div><b>เตรียมไปแล้ว ${done} จาก ${ts.length}</b><span>${nobody ? `ยังมี ${nobody} เรื่องที่ไม่มีใครรับ` : "ทุกเรื่องมีคนดูแลแล้ว"}</span></div>
      </div>
      ${book.length ? `<div class="head"><h3>ต้องจองก่อนไป</h3><span>${book.filter((t) => t.done).length}/${book.length}</span></div><div>${book.map(row).join("")}</div>` : ""}
      ${prep.length ? `<div class="head"><h3>เตรียมตัว</h3><span>${prep.filter((t) => t.done).length}/${prep.length}</span></div><div>${prep.map(row).join("")}</div>` : ""}
      <button class="addline" data-act="newTask">+ เพิ่มเรื่องที่ต้องทำ</button>
      ${(m.flights || []).length ? `<div class="head"><h3>เที่ยวบิน</h3></div>${m.flights.map((f) => `<div class="pass">
          <div class="kicker">${esc(f.label)} · ${esc(f.date || f.when || "")}</div>
          <div class="route"><div><div class="code3">${esc(f.from || "")}</div><div class="num" style="font-weight:600">${esc(f.dep || "")}</div></div>
            <div class="mid"><b>${esc(f.code)}</b>✈</div>
            <div class="r"><div class="code3">${esc(f.to || "")}</div><div class="num" style="font-weight:600">${esc(f.arr || "")}</div></div></div>
          ${f.detail ? `<div class="foot"><span>${esc(f.detail)}</span></div>` : ""}</div>`).join("")}` : ""}
      ${m.luggage ? `<div class="note" style="margin-top:12px;font-size:14.5px"><b>กระเป๋า</b> ${esc(m.luggage)}</div>` : ""}
      ${(m.backup || []).length ? `<div class="head"><h3>แผนสำรองวันฝนตกหรือเหนื่อย</h3></div><div class="note"><ul>${m.backup.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
      ${(m.tips || []).length ? `<div class="head"><h3>เคล็ดลับ</h3></div><div class="note"><ul>${m.tips.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
      ${m.disclaimer ? `<p class="empty" style="font-size:13px;margin-top:12px">${esc(m.disclaimer)}</p>` : ""}
    </div>`;
  }

  // ----- เงิน -----
  function balances() {
    const byCur = {};
    st().all("exp").forEach((e) => {
      const among = (e.among || []).filter((id) => member(id));
      if (!among.length || !e.amount) return;
      const b = (byCur[e.cur] = byCur[e.cur] || { total: 0, net: {} });
      b.total += +e.amount;
      b.net[e.paidBy] = (b.net[e.paidBy] || 0) + +e.amount;
      const share = +e.amount / among.length;
      among.forEach((id) => (b.net[id] = (b.net[id] || 0) - share));
    });
    return byCur;
  }
  function settle(net) {
    const cred = [], debt = [];
    Object.entries(net).forEach(([id, v]) => { if (v > 0.009) cred.push([id, v]); else if (v < -0.009) debt.push([id, -v]); });
    cred.sort((a, b) => b[1] - a[1]); debt.sort((a, b) => b[1] - a[1]);
    const out = []; let i = 0, j = 0;
    while (i < debt.length && j < cred.length) {
      const x = Math.min(debt[i][1], cred[j][1]);
      out.push({ from: debt[i][0], to: cred[j][0], amt: x });
      debt[i][1] -= x; cred[j][1] -= x;
      if (debt[i][1] < 0.01) i++;
      if (cred[j][1] < 0.01) j++;
    }
    return out;
  }
  function viewMoney() {
    const exps = st().all("exp").sort((a, b) => (b.ord ?? 0) - (a.ord ?? 0));
    const bc = balances();
    const curs = Object.keys(bc);
    const main = curs[0];
    const mineTxt = !S.me ? "ใส่ชื่อก่อน จะได้เห็นยอดของตัวเอง" : curs.map((c) => {
      const v = bc[c].net[S.me] || 0;
      if (Math.abs(v) < 0.01) return `${c}: เคลียร์กันพอดี`;
      return v > 0 ? `<span class="pos">คุณได้คืน ${money(v)} ${esc(c)}</span>` : `<span class="neg">คุณต้องโอนคืน ${money(-v)} ${esc(c)}</span>`;
    }).join(" · ") || "ยังไม่มีค่าใช้จ่าย";
    const parts = curs.map((c) => {
      const s = settle(bc[c].net);
      return s.length ? `<div class="head"><h3>เคลียร์กันแบบนี้ก็จบ</h3><span>${esc(c)}</span></div><div class="note">${s.map((x) => `<div class="row"><span class="who-line">${avatar(member(x.from), "sm")} ${esc(memberName(x.from))} โอนให้ ${avatar(member(x.to), "sm")} ${esc(memberName(x.to))}</span><b class="num">${money(x.amt)}</b></div>`).join("")}</div>` : "";
    }).join("");
    const list = exps.map((e) => `<div class="row" data-act="exp" data-id="${esc(e.id)}" style="cursor:pointer">
        <span class="who-line">${avatar(member(e.paidBy), "sm")}<span style="min-width:0"><b style="font-weight:600">${esc(e.title)}</b><br><span style="font-size:12.5px;color:var(--ink2)">${esc(memberName(e.paidBy))} จ่าย หาร ${(e.among || []).length} คน${e.date ? ` · ${fmtDate(e.date)}` : ""}</span></span></span>
        <span class="num" style="white-space:nowrap;font-weight:600">${money(e.amount)} ${esc(e.cur)}</span></div>`).join("");
    return `<div class="page">
      <div class="big"><small>ทั้งแก๊งใช้ไปแล้ว</small><b class="num">${main ? `${money(bc[main].total)} ${esc(main)}` : "0"}</b>${curs.slice(1).map((c) => `<div class="num">+ ${money(bc[c].total)} ${esc(c)}</div>`).join("")}
        <div class="mine">${mineTxt}</div></div>
      <button class="cta" style="margin-top:14px" data-act="newExp">+ จดค่าใช้จ่าย</button>
      ${parts}
      <div class="head"><h3>รายการ</h3><span>${exps.length} รายการ</span></div>
      ${list ? `<div class="note">${list}</div>` : `<p class="empty">ใครออกเงินอะไรไปก่อน จดไว้ตรงนี้ จบทริปค่อยเคลียร์กัน</p>`}
      <div class="head"><h3>คนในทริป</h3><button class="more" data-act="addMember">+ เพิ่มเพื่อน</button></div>
      <div class="note">${st().all("member").map((x) => `<div class="member">${avatar(x)}<span>${esc(x.name)}${x.id === S.me ? ' <span class="tag">คุณ</span>' : ""}</span></div>`).join("") || `<p class="empty">ยังไม่มีใครในทริป</p>`}</div>
    </div>`;
  }

  // ---------- sheets ----------
  function openSheet(sh) { S.sheet = sh; S.armed = null; renderSheet(); }
  function closeSheet() { S.sheet = null; S.armed = null; sheetRoot.innerHTML = ""; }
  function renderSheet() {
    if (!S.sheet) { sheetRoot.innerHTML = ""; return; }
    const fn = SHEETS[S.sheet.type];
    const r = fn ? fn(S.sheet) : null;
    if (r == null) { closeSheet(); return; }
    const { cover, credit, html } = typeof r === "string" ? { html: r } : r;
    const scroll = $(".sheet", sheetRoot)?.scrollTop || 0;
    const top = cover ? `<div class="cover-wrap"><div class="grab"></div><div class="cover"><img src="${esc(cover)}" alt="">${credit ? `<div class="credit">ภาพ ${esc(credit)}</div>` : ""}</div></div>` : `<div class="grab"></div>`;
    sheetRoot.innerHTML = `<div class="scrim" data-scrim="1"><div class="sheet ${S.sheet.type === "dayMap" && hasImg(st().get("day", S.sheet.id)?.map) ? "sheet-wide" : ""}" role="dialog" aria-modal="true">${top}<div class="in">${html}</div></div></div>`;
    $(".sheet", sheetRoot).scrollTop = scroll;
    hydrate(sheetRoot);
  }
  const delBtn = (key, label = "ลบ") => `<button type="button" class="btn quiet" data-act="del" data-key="${esc(key)}">${S.armed === key ? "แตะอีกครั้งเพื่อยืนยัน" : label}</button>`;
  const opt = (v, label, sel) => `<option value="${esc(v)}" ${String(v) === String(sel) ? "selected" : ""}>${esc(label)}</option>`;
  const dayOptions = (sel, withNone) => (withNone ? opt("", "ไม่ระบุวัน", sel) : "") + days().map((d, i) => opt(d.id, `วันที่ ${i + 1} · ${fmtDate(d.date)}`, sel)).join("");
  const placeBlock = (p) => !p ? "" : `
      ${p.zh ? `<button class="taxi" data-act="taxi" data-id="${esc(p.id)}"><div><small>ยื่นให้คนขับแท็กซี่ดู</small><div class="zh">${esc(zhShort(p.zh) || p.zh)}</div></div><span class="go">ขยายเต็มจอ</span></button>` : ""}
      <div class="btns"><a class="btn" href="${esc(amapUrl(p))}" target="_blank" rel="noopener">เปิด Amap</a><a class="btn" href="${esc(gmapUrl(p))}" target="_blank" rel="noopener">Google Maps</a></div>
      ${p.approx ? `<p class="empty" style="font-size:12.5px">หมุดนี้เป็นตำแหน่งโดยประมาณ</p>` : ""}`;

  function miniMap(day, s) {
    if (!day || isWide()) return "";
    const pins = slotPins(day, s);
    if (!pins.length) return "";
    return `<div class="minimap"><img ${imgAttr(day.map)} alt="ตำแหน่งบนแผนที่วันที่ ${dayNo(day.id)}">${pins.map(({ pos }) => `<span class="mring" style="left:${(pos[0] * 100).toFixed(2)}%;top:${(pos[1] * 100).toFixed(2)}%"></span>`).join("")}</div>`;
  }

  const SHEETS = {
    who(sh) {
      const ms = st().all("member");
      if (sh.add) return `<h2>เพิ่มเพื่อนเข้าทริป</h2>
        <p class="kicker">ใส่ชื่อเพื่อนที่ยังไม่ได้เปิดลิงก์ไว้ก่อน จะได้หารเงินหรือฝากเรื่องจองได้</p>
        <form data-form="member" data-add="1"><input class="inp" name="name" maxlength="30" placeholder="ชื่อเล่นของเพื่อน" autocomplete="off" style="margin-top:12px">
        <div class="err" id="err"></div><button class="btn red" style="width:100%">เพิ่มเพื่อน</button></form>`;
      return `<h2>ใครกำลังเปิดสมุดทริปอยู่</h2>
        <p class="kicker">ใส่ชื่อเล่นไว้ เพื่อนจะได้รู้ว่าใครโหวต ใครรับจอง และใครออกเงิน ไม่ต้องสมัครสมาชิก</p>
        ${ms.length ? `<div class="stack" style="margin-top:12px">${ms.map((m) => `<button class="btn ${m.id === S.me ? "solid" : ""}" data-act="iam" data-id="${esc(m.id)}" style="justify-content:flex-start">${avatar(m, "sm")} ${esc(m.name)}</button>`).join("")}</div>
        <label class="f">ไม่มีชื่อเรา? เพิ่มใหม่ได้</label>` : `<label class="f">ชื่อเล่นของคุณ</label>`}
        <form data-form="member"><input class="inp" name="name" maxlength="30" placeholder="เช่น เบสท์" autocomplete="off">
        <div class="err" id="err"></div><button class="btn red" style="width:100%">เข้าทริป</button></form>`;
    },
    menu() {
      const local = st().mode === "local";
      const m = meta();
      return `<h2>ชวนเพื่อนเข้าทริป</h2>
        ${local ? `<p class="kicker">ตอนนี้เป็นโหมดทดลอง ข้อมูลอยู่ในเครื่องนี้เครื่องเดียว ถ้าอยากให้เพื่อนเห็นแผนเดียวกัน ให้ตั้งค่า Supabase ตามคู่มือใน README.md ก่อน</p>`
          : `<p class="kicker">ส่งลิงก์นี้ในกลุ่มแชตของแก๊ง ใครมีลิงก์ก็เปิดดูและแก้แผนได้ จึงไม่ควรโพสต์ในที่สาธารณะ</p>
          <input class="inp" id="shareurl" readonly value="${esc(location.href)}" style="margin-top:10px">
          <div class="btns" style="margin-top:8px"><button class="btn red" data-act="copyLink">คัดลอกลิงก์</button>${navigator.share ? `<button class="btn" data-act="nativeShare">แชร์ไปที่แอปอื่น</button>` : ""}</div>`}
        <form data-form="title"><label class="f">ชื่อทริป</label><input class="inp" name="title" maxlength="80" value="${esc(m.title)}"><button class="btn" style="width:100%;margin-top:8px">บันทึกชื่อทริป</button></form>
        <div class="stack" style="margin-top:14px">
          <button class="btn" data-act="who">เปลี่ยนว่าเราคือใคร</button>
          ${local ? delBtn("reset", "ล้างข้อมูลทดลองแล้วเริ่มใหม่") : `<button class="btn" data-act="goHome">สร้างหรือเปิดทริปอื่น</button>`}
        </div>`;
    },
    dayInfo(sh) {
      const d = st().get("day", sh.id);
      if (!d) return null;
      const hl = (d.highlights || []).filter((h) => safeImg(h.src));
      return { cover: hasImg(d.map) ? "" : safeImg(d.cover), credit: d.coverCredit, html: `<p class="kicker">วันที่ ${dayNo(d.id)} · ${fmtDate(d.date)}${d.zone ? ` · โซน${esc(d.zone)}` : ""}</p>
        <h2>${esc(d.title)}</h2>
        ${hasImg(d.map) ? `<button class="mapwrap" data-act="dayMap" data-id="${esc(d.id)}" aria-label="ขยายรูป"><img class="mapimg" ${imgAttr(d.map)} alt="รูปแผนที่วันที่ ${dayNo(d.id)}"></button>` : ""}
        ${d.intro ? `<p style="font-size:14.5px;color:var(--ink2)">${esc(d.intro)}</p>` : ""}
        ${(d.alts || []).length ? `<div class="head"><h3>ถ้าไม่ไหว ลองแบบนี้</h3></div><div class="note"><ul>${d.alts.map((a) => `<li>${esc(a)}</li>`).join("")}</ul></div>` : ""}
        ${hl.length ? `<div class="head"><h3>ภาพไฮไลต์ของวัน</h3></div><div class="reel">${hl.map((h) => `<figure class="shot"><img src="${esc(safeImg(h.src))}" alt="${esc(h.cap)}" loading="lazy"><figcaption>${esc(h.cap)}<small>ภาพ ${esc(h.credit || "")}</small></figcaption></figure>`).join("")}</div>` : ""}
        <div class="btns" style="margin-top:16px"><button class="btn" data-act="editDay" data-id="${esc(d.id)}">แก้ไขข้อมูลวันนี้</button></div>` };
    },
    dayMap(sh) {
      const d = st().get("day", sh.id);
      if (!d) return null;
      const route = routeUrl(slotsOf(d.id), d);
      return `<p class="kicker">วันที่ ${dayNo(d.id)} · ${fmtDate(d.date)}</p><h2>${hasImg(d.map) ? "แผนที่วันนี้" : "เพิ่มรูปแผนที่ของวันนี้"}</h2>
        ${hasImg(d.map) ? `<img class="mapimg" ${imgAttr(d.map)} alt="รูปแผนที่ของวันที่ ${dayNo(d.id)}"><p class="empty" style="font-size:12.5px">${esc(mapCaption(d))}</p>` : `<p class="kicker">ยังไม่มีรูปของวันนี้ เพิ่มจากเครื่องหรือวางลิงก์รูปได้</p>`}
        ${mapButtons(d)}
        ${route ? `<div class="btns" style="margin-top:12px"><a class="btn solid" href="${esc(route)}" target="_blank" rel="noopener">เปิดเส้นทางใน Google Maps</a></div>` : ""}`;
    },
    mapLink(sh) {
      const d = st().get("day", sh.id);
      if (!d) return null;
      return `<h2>ใช้รูปจากลิงก์</h2><p class="kicker">วางลิงก์รูปที่ขึ้นต้นด้วย https:// เช่น ลิงก์รูปจาก Google Photos หรือเว็บไซต์</p>
        <form data-form="mapLink" data-id="${esc(d.id)}"><input class="inp" name="url" maxlength="600" placeholder="https://…" autocomplete="off" style="margin-top:10px">
        <div class="err" id="err"></div><div class="btns"><button type="button" class="btn" data-act="closeSheet">ยกเลิก</button><button class="btn red">ใช้รูปนี้</button></div></form>`;
    },
    slot(sh) {
      const s = st().get("slot", sh.id);
      if (!s) return null;
      const day = st().get("day", s.dayId);
      const p = st().get("place", s.placeId);
      const w = warnings(s, day);
      let pick = "";
      if (s.pick || s.chosen) {
        const sugs = sugsOf(s.id).map((g) => ({ g, vs: votesOf(g.id) })).sort((a, b) => b.vs.length - a.vs.length);
        pick = `<div class="head"><h3>${s.chosen ? "ได้ร้านแล้ว" : "หิวแล้ว ช่วยกันเลือกร้านหน่อย"}</h3><span>${sugs.length} ร้านที่เสนอ</span></div>
          ${s.chosen ? `<div class="chosen"><span class="ok ${S.justChosen === s.id ? "stamp-in" : ""}">定</span><div class="kicker">ตกลงไปร้านนี้</div><div style="font-weight:700;font-size:17px">${esc(s.chosen)}</div><button class="pickit" data-act="unchoose" data-id="${esc(s.id)}">เปลี่ยนใจ เลือกใหม่</button></div>` : ""}
          <div>${sugs.map(({ g, vs }) => {
            const mine = vs.some((v) => v.member === S.me);
            const url = safeUrl(g.link);
            return `<div class="sug"><div class="top2"><div style="min-width:0"><div class="nm">${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(g.name)}</a>` : esc(g.name)}</div>
              ${g.note ? `<div class="why">${esc(g.note)}</div>` : ""}<div class="by">เสนอโดย ${esc(memberName(g.by))}</div></div>
              <button class="yum ${mine ? "on" : ""}" data-act="vote" data-id="${esc(g.id)}" aria-pressed="${mine}">😋 อยากกิน ${vs.length}</button></div>
              <div class="voters"><span class="faces">${vs.slice(0, 6).reverse().map((v) => avatar(member(v.member), "sm")).join("")}</span>
              ${s.chosen === g.name ? "" : `<button class="pickit" data-act="choose" data-id="${esc(g.id)}">ตกลงร้านนี้</button>`}</div></div>`;
          }).join("") || `<p class="empty">ยังไม่มีใครเสนอร้าน เสนอเป็นคนแรกเลย</p>`}</div>
          <form data-form="sug" data-slot="${esc(s.id)}" class="box" style="margin-top:10px">
            <input class="inp" name="name" maxlength="80" placeholder="ชื่อร้าน" autocomplete="off">
            <input class="inp" name="note" maxlength="120" placeholder="ทำไมน่าไป เช่น เสี่ยวหลงเปาดัง คิวไม่ยาว" style="margin-top:6px" autocomplete="off">
            <input class="inp" name="link" maxlength="300" placeholder="ลิงก์รีวิว (https://…) ไม่ใส่ก็ได้" style="margin-top:6px" autocomplete="off">
            <div class="err" id="err"></div><button class="btn red" style="width:100%">เสนอร้านนี้</button></form>`;
      }
      const also = (s.also || []).map((id) => st().get("place", id)).filter(Boolean);
      return {
        cover: p && safeImg(p.photo), credit: p && p.credit,
        html: `<p class="kicker num">${esc(s.time)} · วันที่ ${dayNo(s.dayId)} (${day ? fmtDate(day.date) : ""})</p>
        <h2>${esc(showTitle(s))}</h2>
        ${w.length ? `<div class="tags">${w.map((x) => `<span class="tag red">⚠ ${esc(x)}</span>`).join("")}</div>` : ""}
        ${s.note ? `<div class="kv"><b>ควรรู้</b>${esc(s.note)}</div>` : ""}
        ${s.todo ? `<div class="kv"><b>ไปถึงแล้วลองทำ</b>${esc(s.todo)}</div>` : ""}
        ${p ? `<div class="kv"><b>สถานที่</b><button class="more" data-act="place" data-id="${esc(p.id)}">${esc(p.name)}</button>${p.hours ? ` · เปิด ${esc(p.hours)}` : ""}</div>` : ""}
        ${also.length ? `<div class="kv"><b>แวะด้วย</b>${also.map((x) => `<button class="more" data-act="place" data-id="${esc(x.id)}">${esc(x.name)}</button>`).join(" · ")}</div>` : ""}
        ${miniMap(day, s)}
        ${placeBlock(p)}
        ${pick}
        <div class="btns" style="margin-top:18px"><button class="btn" data-act="editSlot" data-id="${esc(s.id)}">แก้ไข</button>${delBtn("slot:" + s.id)}</div>`,
      };
    },
    slotForm(sh) {
      const s = sh.id ? st().get("slot", sh.id) : { dayId: sh.dayId, time: "", title: sh.title || "", placeId: sh.placeId || "", note: "", todo: "", optional: false, pick: false };
      if (!s) return null;
      return `<h2>${sh.id ? "แก้ไขช่วงเวลา" : "เพิ่มช่วงเวลา"}</h2>
        <form data-form="slot" data-id="${esc(sh.id || "")}">
          <div class="two"><div><label class="f">วัน</label><select class="inp" name="dayId">${dayOptions(s.dayId)}</select></div>
          <div><label class="f">เวลา</label><input class="inp num" name="time" maxlength="40" placeholder="13:30–15:00" value="${esc(s.time)}"></div></div>
          <label class="f">ทำอะไร ไปไหน</label><input class="inp" name="title" maxlength="200" value="${esc(s.title)}" placeholder="เช่น มื้อกลางวันแถวอวี้หยวน">
          <label class="f">สถานที่ (ใช้กับปุ่มแผนที่ ชื่อจีน และรูป)</label>
          <select class="inp" name="placeId">${opt("", "ไม่ผูกกับสถานที่", s.placeId)}${st().all("place").map((p) => opt(p.id, p.name, s.placeId)).join("")}</select>
          <label class="f">ควรรู้</label><textarea class="inp" name="note" maxlength="600">${esc(s.note)}</textarea>
          <label class="f">ไปถึงแล้วลองทำ</label><input class="inp" name="todo" maxlength="300" value="${esc(s.todo)}">
          <div class="checks" style="margin-top:12px">
            <label><input type="checkbox" name="optional" ${s.optional ? "checked" : ""}> ไม่บังคับ</label>
            <label><input type="checkbox" name="pick" ${s.pick ? "checked" : ""}> ให้เพื่อนเสนอและโหวตร้าน</label>
          </div>
          <label class="f">ประเภท (ใช้ระบายสีในภาพรวม)</label><select class="inp" name="kind">${Object.entries(KIND).map(([k, v]) => opt(k, v, kindOf(s))).join("")}</select>
          <label class="f">ชื่อสั้นในภาพรวม</label><input class="inp" name="short" maxlength="40" value="${esc(s.short || "")}" placeholder="เว้นว่างได้ เช่น Yu Garden">
          <div class="err" id="err"></div>
          <div class="btns" style="margin-top:8px"><button type="button" class="btn" data-act="closeSheet">ยกเลิก</button><button class="btn red">บันทึก</button></div>
        </form>`;
    },
    dayForm(sh) {
      const d = st().get("day", sh.id);
      if (!d) return null;
      return `<h2>แก้ไขวันที่ ${dayNo(d.id)}</h2>
        <form data-form="day" data-id="${esc(d.id)}">
          <label class="f">ชื่อวัน</label><input class="inp" name="title" maxlength="120" value="${esc(d.title)}">
          <div class="two"><div><label class="f">โซน</label><input class="inp" name="zone" maxlength="60" value="${esc(d.zone)}"></div>
          <div><label class="f">ที่พักคืนนี้</label><input class="inp" name="hotel" maxlength="80" value="${esc(d.hotel)}"></div></div>
          <label class="f">ลิงก์รูปปก (https://…)</label><input class="inp" name="cover" maxlength="400" value="${esc(d.cover)}" placeholder="เว้นว่างได้">
          <label class="f">ภาพรวมของวัน</label><textarea class="inp" name="intro" maxlength="1200">${esc(d.intro)}</textarea>
          <label class="f">ทางเลือกถ้าไม่ไปตามแผน (บรรทัดละ 1 ทาง)</label><textarea class="inp" name="alts" style="min-height:120px" maxlength="3000">${esc((d.alts || []).join("\n"))}</textarea>
          <div class="err" id="err"></div>
          <div class="btns" style="margin-top:12px"><button type="button" class="btn" data-act="closeSheet">ยกเลิก</button><button class="btn red">บันทึก</button></div>
        </form>`;
    },
    place(sh) {
      const p = st().get("place", sh.id);
      if (!p) return null;
      const z = zoneOf(p.zone);
      const uses = usesOf(p.id).map((s) => ({ s, d: st().get("day", s.dayId) })).filter((x) => x.d).sort((a, b) => a.d.date.localeCompare(b.d.date) || startMin(a.s.time) - startMin(b.s.time));
      return {
        cover: safeImg(p.photo), credit: p.credit,
        html: `<p class="kicker">${z ? `โซน${esc(z.name)}` : "ไม่ระบุโซน"}</p>
        <h2>${esc(p.name)}</h2>
        ${p.hours || (p.closed || []).length ? `<div class="kv"><b>เวลาเปิด</b>${esc(p.hours || "ไม่ระบุ")}${(p.closed || []).length ? ` · ปิดวัน${p.closed.map((d) => DOW_FULL[d]).join(" ")}` : ""}</div>` : ""}
        ${p.note ? `<div class="kv"><b>ควรรู้</b>${esc(p.note)}</div>` : ""}
        ${placeBlock(p)}
        <div class="head"><h3>อยู่ในแผนวันไหน</h3></div>
        ${uses.length ? `<div class="stack">${uses.map(({ s, d }) => `<button class="btn" style="justify-content:flex-start;height:auto;min-height:46px;padding:8px 16px;text-align:left;font-weight:500" data-act="gotoSlot" data-id="${esc(s.id)}">วันที่ ${dayNo(d.id)} · ${esc(String(s.time).split(/[–-]/)[0])} · ${esc(showTitle(s).slice(0, 50))}</button>`).join("")}</div>` : `<p class="empty">ยังไม่ได้ลงวันไหน ถ้าอยากไป กดเพิ่มลงแผนได้เลย</p>`}
        <div class="btns" style="margin-top:12px"><button class="btn red" data-act="addToDay" data-id="${esc(p.id)}">+ เพิ่มลงแผน</button><button class="btn" data-act="editPlace" data-id="${esc(p.id)}">แก้ไข</button></div>
        ${uses.length ? "" : `<div style="margin-top:8px">${delBtn("place:" + p.id, "ลบสถานที่นี้")}</div>`}`,
      };
    },
    placeForm(sh) {
      const p = sh.id ? st().get("place", sh.id) : { name: "", zh: "", zone: "", hours: "", closed: [], tags: [], note: "", lat: "", lng: "", photo: "" };
      if (!p) return null;
      const t = p.tags || [];
      return `<h2>${sh.id ? "แก้ไขสถานที่" : "เพิ่มสถานที่ที่อยากไป"}</h2>
        <form data-form="place" data-id="${esc(sh.id || "")}">
          <label class="f">ชื่อ</label><input class="inp" name="name" maxlength="100" value="${esc(p.name)}" placeholder="เช่น Din Tai Fung">
          <label class="f">ชื่อจีน (ไว้ยื่นให้คนขับแท็กซี่)</label><input class="inp zh" name="zh" maxlength="120" value="${esc(p.zh)}" placeholder="鼎泰丰">
          <div class="two"><div><label class="f">โซน</label><select class="inp" name="zone">${opt("", "ไม่ระบุ", p.zone)}${zones().map((z) => opt(z.id, z.name, p.zone)).join("")}</select></div>
          <div><label class="f">เวลาเปิด</label><input class="inp num" name="hours" maxlength="40" value="${esc(p.hours)}" placeholder="09:00–17:00"></div></div>
          <label class="f">วันปิด</label><div class="checks">${DOW_FULL.map((d, i) => `<label><input type="checkbox" name="closed" value="${i}" ${(p.closed || []).includes(i) ? "checked" : ""}> ${d}</label>`).join("")}</div>
          <div class="checks" style="margin-top:10px"><label><input type="checkbox" name="indoor" ${t.includes("indoor") ? "checked" : ""}> ในร่ม</label><label><input type="checkbox" name="booking" ${t.includes("booking") ? "checked" : ""}> ต้องจอง</label><label><input type="checkbox" name="food" ${t.includes("food") ? "checked" : ""}> ร้านอาหาร</label></div>
          <label class="f">ลิงก์รูป (https://…)</label><input class="inp" name="photo" maxlength="400" value="${esc(p.photo || "")}" placeholder="เว้นว่างได้ แอปจะใช้ชื่อจีนแทนรูป">
          <label class="f">ควรรู้</label><textarea class="inp" name="note" maxlength="600">${esc(p.note)}</textarea>
          <div class="two"><div><label class="f">ละติจูด</label><input class="inp num" name="lat" inputmode="decimal" value="${esc(p.lat ?? "")}" placeholder="31.2272"></div>
          <div><label class="f">ลองจิจูด</label><input class="inp num" name="lng" inputmode="decimal" value="${esc(p.lng ?? "")}" placeholder="121.4921"></div></div>
          <p class="empty" style="font-size:12.5px">ไม่ใส่พิกัดก็ได้ ปุ่มแผนที่จะค้นด้วยชื่อจีนแทน</p>
          <div class="err" id="err"></div>
          <div class="btns" style="margin-top:8px"><button type="button" class="btn" data-act="closeSheet">ยกเลิก</button><button class="btn red">บันทึก</button></div>
        </form>`;
    },
    taskForm(sh) {
      const t = sh.id ? st().get("task", sh.id) : { title: "", detail: "", date: "", cat: "book" };
      if (!t) return null;
      const dSel = days().find((d) => d.date === t.date)?.id || "";
      return `<h2>${sh.id ? "แก้ไขเรื่องที่ต้องทำ" : "เพิ่มเรื่องที่ต้องทำ"}</h2>
        <form data-form="task" data-id="${esc(sh.id || "")}">
          <label class="f">ต้องทำอะไร</label><input class="inp" name="title" maxlength="140" value="${esc(t.title)}" placeholder="เช่น จองตั๋วรถไฟแม็กเลฟ">
          <label class="f">รายละเอียด</label><textarea class="inp" name="detail" maxlength="500">${esc(t.detail)}</textarea>
          <div class="two"><div><label class="f">ใช้วันไหน</label><select class="inp" name="dayId">${dayOptions(dSel, true)}</select></div>
          <div><label class="f">หมวด</label><select class="inp" name="cat">${opt("book", "ต้องจอง", t.cat)}${opt("prep", "เตรียมตัว", t.cat)}</select></div></div>
          <div class="err" id="err"></div>
          <div class="btns" style="margin-top:12px">${sh.id ? delBtn("task:" + sh.id) : `<button type="button" class="btn" data-act="closeSheet">ยกเลิก</button>`}<button class="btn red">บันทึก</button></div>
        </form>`;
    },
    assign(sh) {
      const t = st().get("task", sh.id);
      if (!t) return null;
      return `<h2>ใครดูแลเรื่องนี้</h2><p class="kicker">${esc(t.title)}</p>
        <div class="stack" style="margin-top:12px">${st().all("member").map((m) => `<button class="btn ${t.assignee === m.id ? "solid" : ""}" data-act="setAssignee" data-id="${esc(t.id)}" data-m="${esc(m.id)}" style="justify-content:flex-start">${avatar(m, "sm")} ${esc(m.name)}${m.id === S.me ? " (คุณ)" : ""}</button>`).join("")}
        <button class="btn" data-act="setAssignee" data-id="${esc(t.id)}" data-m="">ยังไม่มีคนรับ</button></div>`;
    },
    addToDay(sh) {
      const p = st().get("place", sh.id);
      return p ? SHEETS.slotForm({ dayId: S.dayId, title: p.name, placeId: p.id }) : null;
    },
    expForm(sh) {
      const ms = st().all("member");
      if (!ms.length) return `<h2>จดค่าใช้จ่าย</h2><p class="kicker">ต้องมีคนในทริปก่อน</p><button class="btn red" data-act="who">ใส่ชื่อของคุณ</button>`;
      const today = days().find((d) => d.date === nowIn(meta().tz || "Asia/Shanghai").date);
      const e = sh.id ? st().get("exp", sh.id) : { title: "", amount: "", cur: meta().currency || "CNY", paidBy: S.me, among: ms.map((m) => m.id), date: today ? today.date : "" };
      if (!e) return null;
      const dSel = days().find((d) => d.date === e.date)?.id || "";
      return `<h2>${sh.id ? "แก้ไขค่าใช้จ่าย" : "จดค่าใช้จ่าย"}</h2>
        <form data-form="exp" data-id="${esc(sh.id || "")}">
          <label class="f">ค่าอะไร</label><input class="inp" name="title" maxlength="100" value="${esc(e.title)}" placeholder="เช่น Didi ไปดิสนีย์">
          <div class="two"><div><label class="f">จำนวนเงิน</label><input class="inp num" name="amount" inputmode="decimal" value="${esc(e.amount)}" placeholder="0"></div>
          <div><label class="f">สกุลเงิน</label><select class="inp" name="cur">${["CNY", "THB", "USD", "JPY", "KRW", "EUR"].map((c) => opt(c, c, e.cur)).join("")}</select></div></div>
          <div class="two"><div><label class="f">ใครจ่าย</label><select class="inp" name="paidBy">${ms.map((m) => opt(m.id, m.name, e.paidBy)).join("")}</select></div>
          <div><label class="f">วัน</label><select class="inp" name="dayId">${dayOptions(dSel, true)}</select></div></div>
          <label class="f">หารกับใครบ้าง</label><div class="checks">${ms.map((m) => `<label><input type="checkbox" name="among" value="${esc(m.id)}" ${(e.among || []).includes(m.id) ? "checked" : ""}> ${esc(m.name)}</label>`).join("")}</div>
          <div class="err" id="err"></div>
          <div class="btns" style="margin-top:12px">${sh.id ? delBtn("exp:" + sh.id) : `<button type="button" class="btn" data-act="closeSheet">ยกเลิก</button>`}<button class="btn red">บันทึก</button></div>
        </form>`;
    },
    blank() {
      return `<h2>เริ่มทริปใหม่</h2>
        <form data-form="blank">
          <label class="f">ชื่อทริป</label><input class="inp" name="title" maxlength="80" placeholder="เช่น โตเกียวกับแก๊งมหาลัย">
          <div class="two"><div><label class="f">วันแรก</label><input class="inp" type="date" name="start"></div>
          <div><label class="f">กี่วัน</label><input class="inp" type="number" name="n" min="1" max="30" value="4"></div></div>
          <div class="err" id="err"></div>
          <button class="btn red" style="width:100%;margin-top:12px">สร้างสมุดทริป</button>
        </form>`;
    },
  };

  function taxiFull(p) {
    const el = document.createElement("div");
    el.className = "taxifull";
    el.setAttribute("role", "dialog");
    el.innerHTML = `<div class="ask">师傅，请带我去</div><div class="zh">${esc(zhShort(p.zh) || p.zh)}</div>${zhShort(p.zh) !== p.zh ? `<div class="zh" style="font-size:22px;font-weight:500">${esc(p.zh)}</div>` : ""}<div class="en">${esc(p.name)}</div><div class="hint">แตะที่ไหนก็ได้เพื่อปิด</div>`;
    el.addEventListener("click", () => el.remove());
    document.body.appendChild(el);
  }

  // ---------- actions ----------
  const err = (msg) => { const e = $("#err", sheetRoot); if (e) e.textContent = msg; };
  const needMe = () => { if (S.me) return false; openSheet({ type: "who", form: true }); return true; };
  const ACT = {
    reload: () => location.reload(),
    goHome: () => { history.replaceState(null, "", location.pathname + location.search); location.reload(); },
    openLast: () => { history.replaceState(null, "", "#t=" + LS.get("trip-last")); location.reload(); },
    newShanghai: async () => { const k = randomKey(); history.replaceState(null, "", "#t=" + k); await openTrip(k, "sh"); },
    newBlank: () => openSheet({ type: "blank", form: true }),
    tab: (d) => { S.tab = d.tab; closeSheet(); render(); window.scrollTo(0, 0); },
    day: (d) => { S.dayId = d.id; S.sel = null; S.introOpen = false; render(); window.scrollTo({ top: 0 }); },
    row: (d) => {
      if (!isWide()) return openSheet({ type: "slot", id: d.id });
      if (S.sel === d.id) return openSheet({ type: "slot", id: d.id });
      S.sel = d.id; render();
    },
    pickPin: (d, el) => {
      const ids = el.dataset.slots.split(" ");
      const i = ids.indexOf(S.sel);
      S.sel = ids[(i + 1) % ids.length];
      render();
      $(`.stop[data-id="${S.sel}"]`)?.scrollIntoView({ block: "nearest" });
    },
    nextPick: () => { const s = st().all("slot").filter((x) => x.pick && !x.chosen).sort((a, b) => (st().get("day", a.dayId)?.date || "").localeCompare(st().get("day", b.dayId)?.date || "") || startMin(a.time) - startMin(b.time))[0]; if (s) openSheet({ type: "slot", id: s.id }); },
    intro: () => { S.introOpen = !S.introOpen; render(); },
    zone: (d) => { S.zone = d.id; render(); },
    menu: () => openSheet({ type: "menu" }),
    who: () => openSheet({ type: "who", form: true }),
    addMember: () => openSheet({ type: "who", add: true, form: true }),
    iam: (d) => { S.me = d.id; LS.set("trip-me:" + S.key, d.id); closeSheet(); render(); },
    slot: (d) => openSheet({ type: "slot", id: d.id }),
    gotoSlot: (d) => { const s = st().get("slot", d.id); if (!s) return; S.tab = "plan"; S.dayId = s.dayId; render(); openSheet({ type: "slot", id: d.id }); },
    place: (d) => openSheet({ type: "place", id: d.id }),
    dayMap: (d) => openSheet({ type: "dayMap", id: d.id }),
    dayInfo: (d) => openSheet({ type: "dayInfo", id: d.id }),
    mapUpload: (d) => pickImage(d.id),
    mapLink: (d) => openSheet({ type: "mapLink", id: d.id, form: true }),
    mapRestore: async (d) => { const sd = seedDay(d.id); if (!sd) return; await setDayImage(d.id, sd.map, ""); toast("ใช้รูปเดิมจากไฟล์แผนเที่ยวแล้ว"); },
    mapRemove: async (d) => {
      const key = "map:" + d.id;
      if (S.armed !== key) { S.armed = key; render(); if (S.sheet) renderSheet(); setTimeout(() => { if (S.armed === key) { S.armed = null; render(); if (S.sheet) renderSheet(); } }, 4000); return; }
      S.armed = null;
      await setDayImage(d.id, "", "");
      toast("ลบรูปแล้ว");
    },
    editSlot: (d) => openSheet({ type: "slotForm", id: d.id, form: true }),
    newSlot: (d) => openSheet({ type: "slotForm", dayId: d.day, form: true }),
    editDay: (d) => openSheet({ type: "dayForm", id: d.id, form: true }),
    newPlace: () => openSheet({ type: "placeForm", form: true }),
    editPlace: (d) => openSheet({ type: "placeForm", id: d.id, form: true }),
    addToDay: (d) => openSheet({ type: "addToDay", id: d.id, form: true }),
    newTask: () => openSheet({ type: "taskForm", form: true }),
    editTask: (d) => openSheet({ type: "taskForm", id: d.id, form: true }),
    assign: (d) => openSheet({ type: "assign", id: d.id }),
    claim: async (d) => { if (needMe()) return; await save("task", d.id, { assignee: S.me }); toast("รับเรื่องนี้แล้ว ขอบคุณที่ช่วยนะ"); },
    setAssignee: async (d) => { closeSheet(); await save("task", d.id, { assignee: d.m }); },
    toggleTask: async (d) => { const t = st().get("task", d.id); if (t) await save("task", d.id, { done: !t.done, doneBy: S.me || "" }); },
    newExp: () => openSheet({ type: "expForm", form: true }),
    exp: (d) => openSheet({ type: "expForm", id: d.id, form: true }),
    closeSheet,
    taxi: (d) => { const p = st().get("place", d.id); if (p) taxiFull(p); },
    vote: async (d) => {
      if (needMe()) return;
      const id = d.id + "__" + S.me;
      if (st().get("vote", id)) await remove("vote", id); else await save("vote", id, { sugId: d.id, member: S.me });
    },
    choose: async (d) => { const g = st().get("sug", d.id); if (!g) return; S.justChosen = g.slotId; await save("slot", g.slotId, { chosen: g.name }); renderSheet(); S.justChosen = null; },
    unchoose: async (d) => save("slot", d.id, { chosen: "" }),
    copyLink: async () => {
      try { await navigator.clipboard.writeText(location.href); toast("คัดลอกลิงก์แล้ว ส่งในกลุ่มได้เลย"); }
      catch (e) { $("#shareurl")?.select(); toast("กดค้างที่ช่องลิงก์เพื่อคัดลอก"); }
    },
    nativeShare: () => navigator.share?.({ title: meta().title, url: location.href }).catch(() => {}),
    del: async (d) => {
      if (S.armed !== d.key) { S.armed = d.key; renderSheet(); return; }
      const [kind, id] = d.key.split(":");
      closeSheet();
      if (kind === "reset") { LS.del("tripdocs:local"); LS.del("trip-me:local"); location.reload(); return; }
      if (kind === "slot") for (const g of sugsOf(id)) { for (const v of votesOf(g.id)) await remove("vote", v.id); await remove("sug", g.id); }
      await remove(kind, id);
      toast("ลบแล้ว");
    },
  };

  // ---------- รูปแผนที่รายวัน ----------
  async function setDayImage(dayId, ref, by) {
    const day = st().get("day", dayId);
    if (!day) return;
    const old = docRef(day.map);
    await save("day", dayId, { map: ref, mapBy: by || "" });
    if (old && old !== docRef(ref)) await remove("img", old);
    if (S.sheet && S.sheet.type === "dayMap") renderSheet();
  }
  function pickImage(dayId) {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = "image/*";
    inp.addEventListener("change", () => { if (inp.files && inp.files[0]) uploadDayImage(dayId, inp.files[0]); });
    inp.click();
  }
  function shrinkImage(file) {
    return new Promise((resolve, reject) => {
      if (!/^image\//.test(file.type)) return reject(new Error("ไฟล์นี้ไม่ใช่รูป"));
      if (file.size > 25 * 1024 * 1024) return reject(new Error("รูปใหญ่เกิน 25 MB"));
      const url = URL.createObjectURL(file);
      const im = new Image();
      im.onload = () => {
        const max = 1600;
        const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
        const c = document.createElement("canvas");
        c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
        const g = c.getContext("2d");
        g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        let q = 0.86, out = c.toDataURL("image/jpeg", q);
        while (out.length > 680000 && q > 0.45) { q -= 0.08; out = c.toDataURL("image/jpeg", q); }
        resolve(out);
      };
      im.onerror = () => { URL.revokeObjectURL(url); reject(new Error("เปิดรูปนี้ไม่ได้")); };
      im.src = url;
    });
  }
  async function uploadDayImage(dayId, file) {
    try {
      toast("กำลังเพิ่มรูป…");
      const src = await shrinkImage(file);
      const id = "i" + uid();
      await st().put("img", id, { src, dayId, by: S.me || "" }, meName());
      (st().imgCache = st().imgCache || new Map()).set(id, src);
      await setDayImage(dayId, "doc:" + id, S.me || "");
      toast("เพิ่มรูปแล้ว");
    } catch (e) { console.error(e); toast(e.message && /รูป/.test(e.message) ? e.message : "เพิ่มรูปไม่สำเร็จ ลองใหม่อีกครั้ง"); }
  }

  const FORMS = {
    async mapLink(fd, f) {
      const url = String(fd.get("url") || "").trim();
      if (!safeUrl(url)) return err("ลิงก์ต้องขึ้นต้นด้วย https://");
      closeSheet();
      await setDayImage(f.dataset.id, url, S.me || "");
      toast("ใช้รูปจากลิงก์แล้ว");
    },
    async member(fd, f) {
      const name = String(fd.get("name") || "").trim();
      if (!name) return err("ใส่ชื่อก่อนนะ");
      if (st().all("member").some((m) => m.name === name)) return err(f.dataset.add ? "มีชื่อนี้ในทริปแล้ว" : "มีชื่อนี้แล้ว แตะชื่อด้านบนแทน");
      const id = "m" + uid();
      await save("member", id, { name, ord: Date.now() });
      if (f.dataset.add) { closeSheet(); toast(`เพิ่ม ${name} เข้าทริปแล้ว`); return; }
      S.me = id; LS.set("trip-me:" + S.key, id);
      closeSheet(); render(); toast(`ยินดีต้อนรับ ${name}`);
    },
    async title(fd) {
      const title = String(fd.get("title") || "").trim();
      if (!title) return;
      await save("meta", "trip", { title });
      closeSheet(); toast("บันทึกชื่อทริปแล้ว");
    },
    async slot(fd, f) {
      const title = String(fd.get("title") || "").trim();
      if (!title) return err("บอกหน่อยว่าจะทำอะไร ไปที่ไหน");
      const id = f.dataset.id || "s" + uid();
      const data = { dayId: fd.get("dayId"), time: String(fd.get("time") || "").trim(), title, placeId: fd.get("placeId") || "",
        note: String(fd.get("note") || "").trim(), todo: String(fd.get("todo") || "").trim(), optional: !!fd.get("optional"), pick: !!fd.get("pick"), kind: fd.get("kind") || "see", meal: fd.get("kind") === "meal", short: String(fd.get("short") || "").trim() };
      if (!f.dataset.id) data.ord = Date.now();
      else if (st().get("slot", id)?.time !== data.time) data.end = "";
      closeSheet();
      await save("slot", id, data);
      S.tab = "plan"; S.dayId = data.dayId; render();
      openSheet({ type: "slot", id });
    },
    async day(fd, f) {
      const cover = String(fd.get("cover") || "").trim();
      if (cover && !safeImg(cover)) return err("ลิงก์รูปต้องขึ้นต้นด้วย https://");
      await save("day", f.dataset.id, { title: String(fd.get("title") || "").trim(), zone: String(fd.get("zone") || "").trim(), hotel: String(fd.get("hotel") || "").trim(), cover,
        intro: String(fd.get("intro") || "").trim(), alts: String(fd.get("alts") || "").split("\n").map((x) => x.trim()).filter(Boolean) });
      closeSheet();
    },
    async place(fd, f) {
      const name = String(fd.get("name") || "").trim();
      if (!name) return err("ใส่ชื่อสถานที่ก่อน");
      const num = (v) => { const x = parseFloat(String(v || "").trim()); return isFinite(x) ? x : null; };
      const lat = num(fd.get("lat")), lng = num(fd.get("lng"));
      if ((lat == null) !== (lng == null)) return err("ใส่พิกัดให้ครบทั้งสองช่อง หรือเว้นว่างทั้งคู่");
      const photo = String(fd.get("photo") || "").trim();
      if (photo && !safeImg(photo)) return err("ลิงก์รูปต้องขึ้นต้นด้วย https://");
      const id = f.dataset.id || "p" + uid();
      const old = st().get("place", id) || {};
      const keep = (old.tags || []).filter((t) => !["indoor", "booking", "food"].includes(t));
      const data = { name, zh: String(fd.get("zh") || "").trim(), zone: fd.get("zone") || "", hours: String(fd.get("hours") || "").trim(),
        closed: fd.getAll("closed").map(Number), tags: keep.concat(["indoor", "booking", "food"].filter((t) => fd.get(t))), note: String(fd.get("note") || "").trim(),
        lat, lng, photo, credit: photo === old.photo ? old.credit || "" : "", approx: false };
      if (!f.dataset.id) data.ord = Date.now();
      closeSheet();
      await save("place", id, data);
      openSheet({ type: "place", id });
    },
    async task(fd, f) {
      const title = String(fd.get("title") || "").trim();
      if (!title) return err("ใส่ชื่อเรื่องก่อน");
      const d = st().get("day", fd.get("dayId"));
      const id = f.dataset.id || "t" + uid();
      const data = { title, detail: String(fd.get("detail") || "").trim(), date: d ? d.date : "", cat: fd.get("cat") };
      if (!f.dataset.id) Object.assign(data, { ord: Date.now(), done: false, assignee: "" });
      closeSheet();
      await save("task", id, data);
    },
    async sug(fd, f) {
      if (needMe()) return;
      const name = String(fd.get("name") || "").trim();
      if (!name) return err("ใส่ชื่อร้านก่อน");
      const link = String(fd.get("link") || "").trim();
      if (link && !safeUrl(link)) return err("ลิงก์ต้องขึ้นต้นด้วย https://");
      const id = "g" + uid();
      await save("sug", id, { slotId: f.dataset.slot, name, note: String(fd.get("note") || "").trim(), link, by: S.me, ord: Date.now() });
      await save("vote", id + "__" + S.me, { sugId: id, member: S.me });
      renderSheet();
      toast("เสนอร้านแล้ว รอเพื่อนมาโหวต");
    },
    async exp(fd, f) {
      const title = String(fd.get("title") || "").trim();
      const amount = parseFloat(String(fd.get("amount") || "").replace(/,/g, ""));
      const among = fd.getAll("among");
      if (!title) return err("ใส่ว่าเป็นค่าอะไร");
      if (!isFinite(amount) || amount <= 0) return err("ใส่จำนวนเงินมากกว่า 0");
      if (!among.length) return err("เลือกคนที่หารอย่างน้อย 1 คน");
      const d = st().get("day", fd.get("dayId"));
      const id = f.dataset.id || "e" + uid();
      const data = { title, amount: Math.round(amount * 100) / 100, cur: fd.get("cur"), paidBy: fd.get("paidBy"), among, date: d ? d.date : "", by: S.me };
      if (!f.dataset.id) data.ord = Date.now();
      closeSheet();
      await save("exp", id, data);
    },
    async blank(fd) {
      const title = String(fd.get("title") || "").trim();
      const start = String(fd.get("start") || "");
      const n = Math.max(1, Math.min(30, parseInt(fd.get("n"), 10) || 0));
      if (!title) return err("ตั้งชื่อทริปก่อน");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return err("เลือกวันแรกของทริป");
      closeSheet();
      const k = randomKey();
      history.replaceState(null, "", "#t=" + k);
      await openTrip(k, { title, start, n });
    },
  };

  // ---------- events ----------
  document.addEventListener("click", (e) => {
    if (e.target.dataset && e.target.dataset.scrim) { closeSheet(); return; }
    const el = e.target.closest("[data-act]");
    if (!el) return;
    const fn = ACT[el.dataset.act];
    if (!fn) return;
    e.preventDefault();
    e.stopPropagation();
    Promise.resolve(fn(el.dataset, el)).catch((x) => { console.error(x); toast("มีบางอย่างผิดพลาด ลองใหม่อีกครั้ง"); });
  });
  document.addEventListener("submit", (e) => {
    const f = e.target.closest("form[data-form]");
    if (!f) return;
    e.preventDefault();
    const fn = FORMS[f.dataset.form];
    if (fn) Promise.resolve(fn(new FormData(f), f)).catch((x) => { console.error(x); toast("บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง"); });
  });
  document.addEventListener("mouseover", (e) => {
    const r = e.target.closest && e.target.closest(".stop");
    if (r && isWide()) showPins(r.dataset.id);
  });
  document.addEventListener("mouseout", (e) => {
    const r = e.target.closest && e.target.closest(".stops");
    if (r && !(e.relatedTarget && r.contains(e.relatedTarget))) showPins(S.sel);
  });
  document.addEventListener("focusin", (e) => { const r = e.target.closest && e.target.closest(".stop"); if (r && isWide()) showPins(r.dataset.id); });
  window.addEventListener("resize", () => { if (S.tab === "plan") layoutPins(); });
  document.addEventListener("dragover", (e) => { const z = e.target.closest && e.target.closest("[data-drop]"); if (z) { e.preventDefault(); z.classList.add("drag"); } });
  document.addEventListener("dragleave", (e) => { const z = e.target.closest && e.target.closest("[data-drop]"); if (z) z.classList.remove("drag"); });
  document.addEventListener("drop", (e) => {
    const z = e.target.closest && e.target.closest("[data-drop]");
    if (!z) return;
    e.preventDefault(); z.classList.remove("drag");
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) uploadDayImage(z.dataset.drop, f);
  });
  document.addEventListener("input", (e) => { if (e.target.id === "q") { S.q = e.target.value; render(); } });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { document.querySelector(".taxifull")?.remove(); if (S.sheet) closeSheet(); else if (S.sel) { S.sel = null; render(); } } });
  window.addEventListener("hashchange", () => location.reload());
  setInterval(() => { if (S.store && S.tab === "plan" && !S.sheet) render(); }, 60000);

  boot();
})();
