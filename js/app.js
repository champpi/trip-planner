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
    // ไล่สีตามลำดับคนในทริป เพื่อไม่ให้สองคนแรก ๆ ได้สีซ้ำกัน
    let h = st() ? st().all("member").findIndex((x) => x.id === m.id) : -1;
    if (h < 0) { h = 0; for (const c of String(m.id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; }
    const ini = String(m.name).replace(/^[เแโใไ]/, "").slice(0, 1) || String(m.name).slice(0, 1);
    return `<span class="av ${cls}" style="background:${AVC[h % AVC.length]}" title="${esc(m.name)}">${esc(ini)}</span>`;
  }

  // ---------- state ----------
  const S = { sel: null, moneyView: "overview", moneyFilter: "all", person: null, draft: null, store: null, key: null, tab: "plan", dayId: null, me: null, q: "", zone: "all", sheet: null, introOpen: false, armed: null, stamped: null, scrollNow: false, justChosen: null };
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
  // toast ที่มีปุ่ม เช่น "เลิกทำ"
  function toastAction(msg, label, fn) {
    document.querySelectorAll(".toast").forEach((t) => t.remove());
    const t = document.createElement("div");
    t.className = "toast act";
    t.setAttribute("role", "status");
    const span = document.createElement("span"); span.textContent = msg;
    const b = document.createElement("button"); b.type = "button"; b.textContent = label;
    b.addEventListener("click", (e) => { e.stopPropagation(); t.remove(); fn(); });
    t.append(span, b);
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 6000);
  }
  // สลับช่วงเวลาของสองการ์ดในแผน: การ์ดย้ายไปอยู่เวลาของอีกใบ (เวลาเริ่ม เวลาจบ และลำดับ)
  const stopById = (id) => document.querySelector(`.stops .stop[data-id="${CSS.escape(id)}"]`);
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hhmm = (t) => String(t).replace(/^ราว\s*/, "").split(/[–-]/)[0].trim();
  // การ์ดเลื่อนจากตำแหน่งเดิมไปที่ใหม่ ใบที่ถูกย้ายเรืองเบา ๆ หนึ่งครั้ง
  function flipStops(first, moved, lifted) {
    if (calm()) return;
    Object.entries(first).forEach(([id, r]) => {
      const el = stopById(id);
      if (!el || !r) return;
      const dy = r.top - el.getBoundingClientRect().top;
      const up = id === lifted;
      el.classList.add("settling");
      if (up) el.classList.add("on-top");
      const anim = el.animate([
        { transform: `translateY(${dy}px) scale(${up ? 1.03 : 1})`, boxShadow: up ? "0 12px 28px rgba(36,26,19,.22)" : "0 0 0 rgba(36,26,19,0)" },
        { transform: "translateY(0) scale(1)", boxShadow: "0 0 0 rgba(36,26,19,0)" },
      ], { duration: up ? 300 : 320, easing: "cubic-bezier(.2,.8,.25,1)" });
      anim.onfinish = anim.oncancel = () => el.classList.remove("settling", "on-top");
      if (id === moved) {
        const bg = getComputedStyle(el).backgroundColor;
        const soft = getComputedStyle(document.documentElement).getPropertyValue("--red-soft").trim() || "#F3D8CC";
        el.animate([{ backgroundColor: bg }, { backgroundColor: soft, offset: 0.3 }, { backgroundColor: bg }], { duration: 900, delay: 180, easing: "ease-out" });
      }
    });
  }
  const rectsOf = (ids) => Object.fromEntries(ids.map((id) => [id, stopById(id)?.getBoundingClientRect()]));
  // ย้ายการ์ดไปช่องที่ to ของวันนั้น: เวลาอยู่กับช่องเหมือนตารางเวลา การ์ดที่อยู่ระหว่างทางเลื่อนไปหนึ่งช่อง
  async function moveSlot(id, to, first, lifted) {
    const s = st().get("slot", id);
    if (!s) return;
    const list = slotsOf(s.dayId), from = list.findIndex((x) => x.id === id);
    to = Math.max(0, Math.min(list.length - 1, to));
    if (from < 0 || from === to) return;
    const blocks = list.map((x) => ({ time: x.time, end: x.end ?? "", ord: x.ord ?? 0 }));
    const order = list.filter((x) => x.id !== id); order.splice(to, 0, s);
    const lo = Math.min(from, to), hi = Math.max(from, to);
    const changed = order.slice(lo, hi + 1);
    const before = changed.map((x) => ({ kind: "slot", id: x.id, data: { ...x } }));
    const rows = changed.map((x, k) => ({ kind: "slot", id: x.id, data: { ...x, ...blocks[lo + k] } }));
    await applySlots(rows, first || rectsOf(changed.map((x) => x.id)), id, lifted);
    toastAction(`ย้าย "${s.short || showTitle(s)}" ไป ${hhmm(blocks[to].time)} แล้ว`, "เลิกทำ", () => applySlots(before, rectsOf(before.map((r) => r.id)), id));
  }
  async function applySlots(rows, first, moved, lifted) {
    // bulk วาดหน้าจอใหม่ทันทีก่อนส่งข้อมูลออกไป เลยเล่นแอนิเมชันต่อได้เลย
    const saving = st().bulk(rows);
    flipStops(first, moved, lifted);
    try { await saving; } catch (e) { console.error(e); toast("ย้ายไม่สำเร็จ ลองใหม่อีกครั้ง"); }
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
    const out = new Map(), dels = [];
    const cur = (kind, id) => out.get(kind + ":" + id)?.data || st().get(kind, id);
    const put = (kind, id, data) => out.set(kind + ":" + id, { kind, id, data });
    // รุ่น 6: แผนใหม่จากไฟล์ Shanghai-Itinerary-Travel-Times.pdf แทนแผนเดิมของแต่ละวัน
    // ช่วงที่เป็นกิจกรรมเดิมใช้ id เดิม ร้านที่โหวต/เลือกไว้และค่าใช้จ่ายที่ผูกไว้จึงยังอยู่ · ช่วงที่คนในแก๊งเพิ่มเองไม่ถูกแตะ
    const U = seed.upgrade6;
    if ((m.seedVersion || 0) < 6 && U) {
      seed.days.forEach((d) => {
        const c = cur("day", d.id);
        if (!c) return;
        const u = { ...c };
        U.dayFields.forEach((k) => { if (d[k] !== undefined) u[k] = d[k]; });
        put("day", d.id, u);
      });
      seed.slots.forEach((x) => { const c = st().get("slot", x.id); put("slot", x.id, { ...x, chosen: (c && c.chosen) || x.chosen || "" }); });
      U.removeSlots.forEach((id) => { if (st().get("slot", id)) dels.push(["slot", id]); });
      seed.places.filter((p) => U.addPlaces.includes(p.id) && !st().get("place", p.id)).forEach((p) => put("place", p.id, p));
      seed.tasks.filter((t) => U.addTasks.includes(t.id) && !st().get("task", t.id)).forEach((t) => put("task", t.id, t));
      U.removeTasks.forEach((id) => { const t = st().get("task", id); if (t && !t.done) dels.push(["task", id]); });
      Object.entries(U.taskDetail).forEach(([id, detail]) => { const t = st().get("task", id); if (t) put("task", id, { ...t, detail }); });
      Object.entries(U.placePatch || {}).forEach(([id, pp]) => {
        const c = cur("place", id);
        if (!c) return;
        const u = { ...c };
        if (pp.unbook) u.tags = (c.tags || []).filter((t) => t !== "booking");
        if (pp.note !== undefined) u.note = pp.note;
        put("place", id, u);
      });
    }
    const fill = (kind, list) => list.forEach((src) => {
      const c = cur(kind, src.id);
      if (!c) return;
      const add = {};
      Object.keys(src).forEach((k) => { if (c[k] === undefined || c[k] === null) add[k] = src[k]; });
      if (Object.keys(add).length) put(kind, src.id, { ...c, ...add });
    });
    fill("day", seed.days);
    fill("slot", seed.slots);
    fill("place", seed.places);
    fill("zone", seed.zones.map((z, i) => ({ ...z, ord: i })));
    const mm = { ...m, seedId: seed.meta.seedId, seedVersion: seed.meta.seedVersion };
    if (!(m.flights || []).length || (m.flights || []).some((f) => !f.from)) mm.flights = seed.meta.flights;
    if ((m.seedVersion || 0) < 6 && U) Object.assign(mm, U.meta);
    Object.keys(seed.meta).forEach((k) => { if (mm[k] === undefined) mm[k] = seed.meta[k]; });
    put("meta", "trip", mm);
    await st().bulk([...out.values()]);
    for (const [kind, id] of dels) await st().del(kind, id);
    return out.size + dels.length;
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
    if (S.drag) { S.drag.pending = true; return; } // อย่าวาดใหม่ระหว่างลากการ์ด เดี๋ยวการ์ดหลุดมือ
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
  // ประเภทสถานที่: [id, ไอคอน, ชื่อ]
  const PTYPES = [
    ["food", "🥟", "ของกิน"], ["oldtown", "🏮", "เมืองเก่า"], ["temple", "🏯", "วัด"], ["view", "🌃", "จุดชมวิว"],
    ["theme", "🏰", "สวนสนุก"], ["zoo", "🐼", "สวนสัตว์"], ["aqua", "🐠", "อควาเรียม"], ["museum", "🦕", "พิพิธภัณฑ์"],
    ["mall", "🛍️", "ห้าง"], ["toy", "🧸", "ร้านของเล่น"], ["xmas", "🎄", "ตลาดคริสต์มาส"], ["walk", "🚶", "ถนนเดินเล่น"],
    ["photo", "📸", "จุดถ่ายรูป"], ["nature", "🌳", "สวน ต้นไม้"], ["hotel", "🏨", "ที่พัก"], ["airport", "✈️", "สนามบิน"], ["other", "📍", "อื่น ๆ"],
  ];
  const ptypeOf = (id) => PTYPES.find((t) => t[0] === id) || PTYPES[PTYPES.length - 1];
  // สถานที่ที่ยังไม่มีประเภท เดาจากแท็กเดิม
  const placeType = (p) => {
    if (!p) return "other";
    if (PTYPES.some((t) => t[0] === p.type)) return p.type;
    const t = p.tags || [];
    return t.includes("hotel") ? "hotel" : t.includes("food") ? "food" : t.includes("mall") ? "mall" : t.includes("shop") ? "toy" : "other";
  };
  // ไอคอนของแต่ละช่วงในแผน: เดินทางดูจากวิธีไป, มื้ออาหารใช้ชามก๋วยเตี๋ยว เว้นแต่จัดที่ตลาด/ร้านอาหาร
  function slotIcon(s) {
    const k = kindOf(s), p = st().get("place", s.placeId), txt = `${s.short || ""} ${s.title || ""}`;
    const pt = p ? ptypeOf(placeType(p)) : null;
    if (k === "move") {
      // ดูชื่อสั้นก่อน เพราะชื่อเต็มมักเล่าหลายขั้น เช่น "ลงเครื่อง… แล้วนั่งแท็กซี่…"
      for (const t of [s.short, s.title]) {
        if (!t) continue;
        if (/didi|แท็กซี่|taxi/i.test(t)) return ["🚕", "นั่งรถ"];
        if (/รถตู้|รถขนกระเป๋า|van/i.test(t)) return ["🚐", "รถตู้"];
        if (/mrt|metro|รถไฟใต้ดิน|รถไฟ/i.test(t)) return ["🚇", "รถไฟใต้ดิน"];
        if (/บิน|เครื่อง|สนามบิน|pvg|สุวรรณภูมิ/i.test(t)) return ["✈️", "เครื่องบิน"];
        if (/เดิน/.test(t)) return ["🚶", "เดิน"];
      }
      return ["🚕", "เดินทาง"];
    }
    if (k === "meal") {
      if (pt && ["food", "xmas", "oldtown"].includes(pt[0])) return [pt[1], pt[2]];
      return /เช้า/.test(txt) ? ["🥢", "อาหารเช้า"] : ["🍜", "มื้ออาหาร"];
    }
    if (k === "rest") {
      if (/กระเป๋า/.test(txt)) return ["🧳", "จัดกระเป๋า"];
      if (pt && pt[0] === "hotel") return ["🏨", "พักที่โรงแรม"];
      return ["🍵", "พัก"];
    }
    if (pt && pt[0] !== "other") return [pt[1], pt[2]];
    return k === "shop" ? ["🛍️", "ช้อป"] : ["📍", "เที่ยว"];
  }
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

    const booked = new Set(); // บอก "ต้องจอง" แค่แถวแรกของที่นั้นในวัน
    const rows = slots.map((s, i) => {
      const p = st().get("place", s.placeId);
      const transit = ["move", "rest"].includes(kindOf(s));
      const ph = transit ? null : photoOf(s);
      const w = warnings(s, day);
      // บรรทัดรองแสดงเรื่องที่สำคัญที่สุดเรื่องเดียว
      let sub = "", subCls = "";
      if (w.length) { sub = "⚠ " + w.join(" · "); subCls = "red"; }
      else if (s.pick && !s.chosen) { const c = sugsOf(s.id).length; sub = c ? `เสนอแล้ว ${c} ร้าน มาโหวตกัน` : "ยังไม่ได้เลือกร้าน"; subCls = "gold"; }
      else if (s.chosen) { sub = `ร้าน ${s.chosen}`; subCls = "jade"; }
      else {
        const bits = [];
        const m = String(s.time).match(/[–-]\s*(\d{1,2}:\d{2})/);
        if (m) bits.push(`ถึง ${m[1]}`);
        else if (/^\d{1,2}:\d{2}$/.test(String(s.end || "").trim())) bits.push(`ถึง ${String(s.end).trim()}`);
        if (!transit && p && (p.tags || []).includes("booking") && !booked.has(p.id)) { bits.push("ต้องจอง"); booked.add(p.id); }
        if (!transit && p && (p.tags || []).includes("indoor")) bits.push("ในร่ม");
        if (s.optional) bits.push("ไม่บังคับ");
        if (!bits.length && p && p.zh) bits.push(zhShort(p.zh));
        sub = bits.join(" · ");
      }
      const now = s.id === curId;
      const past = isToday && curId && startMin(s.time) < curStart;
      const t = String(s.time).replace(/^ราว\s*/, "").split(/[–-]/)[0].trim();
      return `<li><button class="stop ${now ? "now" : ""} ${past ? "past" : ""} ${S.sel === s.id ? "sel" : ""}" data-act="row" data-id="${esc(s.id)}">
        <span class="st num">${esc(t)}</span><span class="sic k-${kindOf(s)}" title="${esc(slotIcon(s)[1])}" aria-hidden="true">${slotIcon(s)[0]}</span>
        <span class="sx"><span class="sn">${now ? `<em>ตอนนี้</em>` : ""}${esc(s.short ? (s.chosen ? `${s.short} · ${s.chosen}` : s.short) : showTitle(s))}</span>${sub ? `<span class="ss ${subCls}">${esc(sub)}</span>` : ""}</span>
        ${ph ? `<img class="sp" src="${esc(safeImg(ph.photo))}" alt="" loading="lazy" draggable="false">` : `<span class="sp none"></span>`}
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
        <span class="seal tiny" aria-hidden="true">${idx < 10 ? `第${ZHN[idx]}天` : `D${idx + 1}`}</span>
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
      const ty = ptypeOf(placeType(p));
      return `<button class="pcard" data-act="place" data-id="${esc(p.id)}">
        <span class="znum">${z ? z.no : "·"}</span>
        <span class="pbody"><span class="nm">${esc(p.name)}</span>
          ${p.zh ? `<span class="zhs zh">${esc(p.zh)}</span>` : ""}
          ${p.hours ? `<span class="zhs">เวลา ${esc(p.hours)}</span>` : ""}
          ${tags.length ? `<span class="tags">${tags.join("")}</span>` : ""}</span>
        <span class="psticker t-${ty[0]}" title="${esc(ty[2])}"><b aria-hidden="true">${ty[1]}</b><small>${esc(ty[2])}</small></span>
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
  // ทุกยอดคิดเป็นสกุลเงินบ้าน (บาท) ด้วยเรตเดียวที่แก๊งตกลงกัน ถ้ายังไม่ตั้งเรตจะแยกคิดตามสกุลเงิน
  const CATS = [["food", "🍜", "กิน"], ["travel", "🚕", "เดินทาง"], ["ticket", "🎟", "ตั๋ว/ค่าเข้า"], ["shop", "🛍", "ช้อป"], ["stay", "🏨", "ที่พัก"], ["other", "💳", "อื่น ๆ"]];
  const catOf = (id) => CATS.find((c) => c[0] === id) || CATS[5];
  const HOME = "THB";
  const tripCur = () => meta().currency || "CNY";
  const rate = () => { const r = +meta().rate; return isFinite(r) && r > 0 ? r : 0; };
  const curSym = (c) => ({ CNY: "¥", THB: "฿" }[c] || c + " ");
  const fmtMoney = (n, c) => `${n < 0 ? "-" : ""}${curSym(c)}${Math.abs(Math.round(n * 100) / 100).toLocaleString("th-TH", { maximumFractionDigits: c === HOME ? 0 : 2 })}`;
  // หน่วยที่ใช้รวมยอด: บาทเมื่อมีเรต ไม่งั้นใช้สกุลเงินของแต่ละรายการ
  const unitOf = (cur) => (rate() ? HOME : cur);
  const toUnit = (amt, cur) => (rate() && cur !== HOME ? amt * rate() : amt);
  const expenses = () => st().all("exp").filter((e) => e.kind !== "transfer");
  const transfers = () => st().all("exp").filter((e) => e.kind === "transfer");

  const num = (v) => parseFloat(String(v ?? "").replace(/,/g, "")) || 0;
  const r2 = (x) => Math.round(x * 100) / 100;
  // ใครออกเงินตอนจ่ายจริงเท่าไร: รายการเก่ามีแค่ paidBy, รายการใหม่ที่หลายคนช่วยจ่ายมี paid {id: ยอด}
  function paidOf(e) {
    const out = {};
    if (e.paid && typeof e.paid === "object" && Object.keys(e.paid).length) Object.entries(e.paid).forEach(([id, v]) => { if (+v > 0) out[id] = +v; });
    else if (e.paidBy) out[e.paidBy] = +e.amount;
    return out;
  }
  const payerIds = (e) => Object.keys(paidOf(e)).filter((id) => member(id));
  const payerNames = (e) => payerIds(e).map(memberName).join(" + ") || "ไม่ระบุ";

  // ส่วนที่แต่ละคนต้องรับผิดชอบของรายการหนึ่ง (หน่วยเดียวกับ amount ของรายการ)
  function sharesOf(e) {
    const ok = (id) => !!member(id);
    if (e.split === "none") { const out = {}; Object.entries(paidOf(e)).forEach(([id, v]) => { if (ok(id)) out[id] = v; }); return out; }
    if (e.split === "group") {
      // แบ่งเป็นกลุ่ม: แต่ละกลุ่มมีจำนวนคน (หรือยอดเงิน) และคนที่ออกส่วนนั้น ซึ่งหารกันเท่า ๆ
      const gs = Array.isArray(e.groups) ? e.groups : [];
      const heads = gs.reduce((s, g) => s + (+g.n || 0), 0);
      const out = {};
      gs.forEach((g) => {
        const by = (g.by || []).filter(ok);
        const cost = e.groupBy === "amount" ? +g.amt || 0 : heads ? (+e.amount * (+g.n || 0)) / heads : 0;
        if (!by.length || !(cost > 0)) return;
        by.forEach((id) => { out[id] = (out[id] || 0) + cost / by.length; });
      });
      return out;
    }
    if (e.split === "custom") {
      const out = {};
      Object.entries(e.shares || {}).forEach(([id, v]) => { if (ok(id) && +v > 0) out[id] = +v; });
      return out;
    }
    const among = (e.among || []).filter(ok);
    if (!among.length) return {};
    const each = +e.amount / among.length;
    return Object.fromEntries(among.map((id) => [id, each]));
  }

  // สรุปต่อหน่วยเงิน: จ่ายไป ส่วนของแต่ละคน ยอดสุทธิ (บวก = ได้คืน)
  function ledger() {
    const L = {};
    const get = (u) => (L[u] = L[u] || { total: 0, paid: {}, share: {}, net: {}, byCat: {} });
    expenses().forEach((e) => {
      if (!(+e.amount > 0)) return;
      const u = unitOf(e.cur), b = get(u), amt = toUnit(+e.amount, e.cur);
      b.total += amt;
      Object.entries(paidOf(e)).forEach(([id, v]) => {
        const x = toUnit(v, e.cur);
        b.paid[id] = (b.paid[id] || 0) + x;
        b.net[id] = (b.net[id] || 0) + x;
      });
      Object.entries(sharesOf(e)).forEach(([id, v]) => {
        const x = toUnit(v, e.cur);
        b.share[id] = (b.share[id] || 0) + x;
        b.net[id] = (b.net[id] || 0) - x;
        const c = (b.byCat[id] = b.byCat[id] || {});
        c[e.cat || "other"] = (c[e.cat || "other"] || 0) + x;
      });
    });
    transfers().forEach((t) => {
      const b = get(unitOf(t.cur)), x = toUnit(+t.amount, t.cur);
      b.net[t.from] = (b.net[t.from] || 0) + x;
      b.net[t.to] = (b.net[t.to] || 0) - x;
    });
    return L;
  }
  function settle(net, unit) {
    const eps = unit === HOME ? 0.5 : 0.01;
    const cred = [], debt = [];
    Object.entries(net).forEach(([id, v]) => { if (!member(id)) return; if (v > eps) cred.push([id, v]); else if (v < -eps) debt.push([id, -v]); });
    cred.sort((a, b) => b[1] - a[1]); debt.sort((a, b) => b[1] - a[1]);
    const out = []; let i = 0, j = 0;
    while (i < debt.length && j < cred.length) {
      const x = Math.min(debt[i][1], cred[j][1]);
      if (x > eps) out.push({ from: debt[i][0], to: cred[j][0], amt: x });
      debt[i][1] -= x; cred[j][1] -= x;
      if (debt[i][1] <= eps) i++;
      if (cred[j][1] <= eps) j++;
    }
    return out;
  }

  function viewMoney() {
    const seg = `<div class="seg wide" role="tablist">${[["overview", "ภาพรวม"], ["list", "รายการ"], ["people", "รายคน"]].map(([v, l]) => `<button role="tab" class="${S.moneyView === v ? "on" : ""}" aria-selected="${S.moneyView === v}" data-act="moneyView" data-v="${v}">${l}</button>`).join("")}</div>`;
    const ms = st().all("member");
    const body = !ms.length ? `<div class="note" style="margin-top:14px"><b>ยังไม่มีใครในทริป</b><p class="empty">ใส่ชื่อของคุณก่อน แล้วเพิ่มเพื่อนที่จะหารเงินด้วย</p><button class="cta" data-act="who">ใส่ชื่อของคุณ</button></div>`
      : S.moneyView === "list" ? moneyList() : S.moneyView === "people" ? moneyPeople() : moneyOverview();
    return `<div class="page money">${seg}${body}</div>
      ${ms.length ? `<button class="fab" data-act="newExp">+ จดค่าใช้จ่าย</button>` : ""}`;
  }

  function moneyOverview() {
    const L = ledger();
    const units = Object.keys(L);
    const r = rate();
    const rateLine = `<button class="ratechip" data-act="rate">${r ? `เรตของแก๊ง 1 หยวน = ${r} บาท · แก้ไข` : "ยังไม่ได้ตั้งเรตหยวนเป็นบาท · ตั้งเรต"}</button>`;
    let mine = "";
    if (!S.me) mine = `<div class="mycard"><small>ยอดของฉัน</small><b>ใส่ชื่อก่อน จะได้เห็นยอดของตัวเอง</b><button class="tool" data-act="who">ใส่ชื่อ</button></div>`;
    else {
      const parts = units.map((u) => {
        const b = L[u], n = b.net[S.me] || 0, eps = u === HOME ? 0.5 : 0.01;
        const st2 = Math.abs(n) <= eps ? `<b class="even">เคลียร์กันพอดี</b>` : n > 0 ? `<b class="pos">ได้คืน ${fmtMoney(n, u)}</b>` : `<b class="neg">ต้องโอนเพิ่ม ${fmtMoney(-n, u)}</b>`;
        return `${st2}<span class="sub">จ่ายไป ${fmtMoney(b.paid[S.me] || 0, u)} · ส่วนของฉัน ${fmtMoney(b.share[S.me] || 0, u)}</span>`;
      }).join("");
      mine = `<div class="mycard"><small>ยอดของฉัน (${esc(meName())})</small>${parts || `<b class="even">ยังไม่มีค่าใช้จ่าย</b>`}</div>`;
    }
    const totals = units.map((u) => {
      const cnyTotal = expenses().filter((e) => e.cur === tripCur()).reduce((s, e) => s + (+e.amount || 0), 0);
      return `<div class="tot"><small>ทั้งแก๊งใช้ไป</small><b class="num">${fmtMoney(L[u].total, u)}</b>${u === HOME && r && cnyTotal ? `<span class="sub">ในนี้จ่ายเป็นหยวน ${fmtMoney(cnyTotal, tripCur())}</span>` : ""}</div>`;
    }).join("") || `<div class="tot"><small>ทั้งแก๊งใช้ไป</small><b>0</b></div>`;
    const plans = units.map((u) => {
      const s = settle(L[u].net, u);
      if (!s.length) return expenses().length ? `<div class="head"><h3>เคลียร์ครบแล้ว</h3><span>${esc(u)}</span></div><p class="empty">ไม่มีใครติดเงินใครแล้ว 🎉</p>` : "";
      return `<div class="head"><h3>เคลียร์กันแบบนี้ก็จบ</h3><span>${s.length} ครั้ง · ${esc(u)}</span></div>
        <div class="note">${s.map((x) => `<div class="xfer"><span class="who-line">${avatar(member(x.from), "sm")} ${esc(memberName(x.from))} <span class="arrow">โอนให้</span> ${avatar(member(x.to), "sm")} ${esc(memberName(x.to))}</span>
          <b class="num">${fmtMoney(x.amt, u)}</b><button class="tool" data-act="settleDone" data-from="${esc(x.from)}" data-to="${esc(x.to)}" data-amt="${x.amt}" data-u="${esc(u)}">โอนแล้ว</button></div>`).join("")}</div>
        ${u !== HOME && !r ? `<p class="empty" style="font-size:12.5px">ตั้งเรตก่อน แอปจะแปลงยอดที่ต้องโอนเป็นบาทให้</p>` : ""}`;
    }).join("");
    const done = transfers().sort((a, b) => (b.ord ?? 0) - (a.ord ?? 0));
    return `${mine}<div class="tots">${totals}</div>${rateLine}${plans}
      ${done.length ? `<div class="head"><h3>โอนคืนแล้ว</h3><span>${done.length} ครั้ง</span></div><div class="note">${done.map((t) => `<div class="row" data-act="exp" data-id="${esc(t.id)}" style="cursor:pointer"><span class="who-line">✓ ${esc(memberName(t.from))} โอนให้ ${esc(memberName(t.to))}</span><span class="num">${fmtMoney(+t.amount, t.cur)}</span></div>`).join("")}</div>` : ""}
      ${!expenses().length ? `<p class="empty" style="margin-top:16px">ใครออกเงินอะไรไปก่อน กด "จดค่าใช้จ่าย" ไว้ จบทริปแอปจะบอกว่าใครต้องโอนให้ใครเท่าไร</p>` : ""}`;
  }

  function expRow(e) {
    const c = catOf(e.cat);
    const myShare = S.me ? sharesOf(e)[S.me] || 0 : 0;
    const how = e.split === "none" ? "ของส่วนตัว" : e.split === "custom" ? "แบ่งตามยอดที่ใส่" : e.split === "group" ? `แบ่ง ${(e.groups || []).length} กลุ่ม` : `หาร ${(e.among || []).filter((id) => member(id)).length} คน`;
    const pids = payerIds(e);
    return `<div class="erow" data-act="exp" data-id="${esc(e.id)}"><span class="ecat" aria-hidden="true">${c[1]}</span>
      <span class="emid"><b>${esc(e.title || c[2])}</b><span class="sub">${pids.map((id) => avatar(member(id), "sm")).join("")} ${esc(payerNames(e))} จ่าย · ${how}</span></span>
      <span class="eamt"><b class="num">${fmtMoney(+e.amount, e.cur)}</b>${S.me && myShare ? `<span class="sub">ส่วนของฉัน ${fmtMoney(myShare, e.cur)}</span>` : ""}</span></div>`;
  }
  function moneyList() {
    const f = S.moneyFilter || "all";
    let list = expenses();
    if (f === "mine") list = list.filter((e) => paidOf(e)[S.me] || sharesOf(e)[S.me]);
    else if (f !== "all") list = list.filter((e) => (e.cat || "other") === f);
    const groups = new Map();
    list.sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.ord ?? 0) - (a.ord ?? 0)).forEach((e) => {
      const k = e.date || "";
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(e);
    });
    const chips = [["all", "ทั้งหมด"], ["mine", "ที่ฉันเกี่ยว"], ...CATS.map((c) => [c[0], `${c[1]} ${c[2]}`])].map(([v, l]) => `<button class="z ${f === v ? "on" : ""}" data-act="moneyFilter" data-v="${esc(v)}">${esc(l)}</button>`).join("");
    const body = [...groups.entries()].map(([d, arr]) => {
      const u = unitOf(arr[0].cur);
      const sum = arr.reduce((s, e) => s + toUnit(+e.amount, e.cur), 0);
      const sameUnit = arr.every((e) => unitOf(e.cur) === u);
      return `<div class="head"><h3>${d ? `${fmtDate(d)}${dayNo(days().find((x) => x.date === d)?.id) ? ` · วันที่ ${dayNo(days().find((x) => x.date === d).id)}` : ""}` : "ไม่ระบุวัน"}</h3><span class="num">${sameUnit ? fmtMoney(sum, u) : ""}</span></div><div class="note">${arr.map(expRow).join("")}</div>`;
    }).join("");
    return `<div class="zones" style="padding-top:12px">${chips}</div>${body || `<p class="empty" style="margin-top:14px">ยังไม่มีรายการ${f === "all" ? "" : "ในหมวดนี้"}</p>`}`;
  }

  function moneyPeople() {
    const L = ledger();
    const units = Object.keys(L);
    const ms = st().all("member");
    const sel = member(S.person) ? S.person : S.me && member(S.me) ? S.me : ms[0]?.id;
    const cards = ms.map((m) => {
      const lines = units.map((u) => {
        const n = L[u].net[m.id] || 0, eps = u === HOME ? 0.5 : 0.01;
        return `<span class="sub">ใช้ไป ${fmtMoney(L[u].share[m.id] || 0, u)}</span><span class="${Math.abs(n) <= eps ? "even" : n > 0 ? "pos" : "neg"} sub" style="font-weight:600">${Math.abs(n) <= eps ? "เคลียร์แล้ว" : n > 0 ? `ได้คืน ${fmtMoney(n, u)}` : `โอนเพิ่ม ${fmtMoney(-n, u)}`}</span>`;
      }).join("");
      return `<button class="pcard2 ${m.id === sel ? "on" : ""}" data-act="person" data-id="${esc(m.id)}">${avatar(m)}<span class="pname">${esc(m.name)}${m.id === S.me ? " (คุณ)" : ""}</span>${lines || `<span class="sub">ยังไม่มีรายการ</span>`}</button>`;
    }).join("");
    let detail = "";
    const m = member(sel);
    if (m) {
      detail = units.map((u) => {
        const b = L[u], share = b.share[m.id] || 0, cats = b.byCat[m.id] || {};
        const max = Math.max(1, ...Object.values(cats));
        const items = expenses().filter((e) => unitOf(e.cur) === u && (paidOf(e)[m.id] || sharesOf(e)[m.id])).sort((a, c) => (a.date || "").localeCompare(c.date || ""));
        return `<div class="pgrid"><div class="tot"><small>จ่ายไป</small><b class="num">${fmtMoney(b.paid[m.id] || 0, u)}</b></div><div class="tot"><small>ส่วนของ${esc(m.name)} (ใช้ไปจริง)</small><b class="num">${fmtMoney(share, u)}</b></div></div>
          <div class="head"><h3>ใช้ไปตามหมวด</h3><span>${esc(u)}</span></div>
          <div class="note">${CATS.filter((c) => cats[c[0]]).map((c) => `<div class="cbar"><span>${c[1]} ${c[2]}</span><b class="num">${fmtMoney(cats[c[0]], u)}</b><i><em style="width:${Math.round((cats[c[0]] / max) * 100)}%"></em></i></div>`).join("") || `<p class="empty">ยังไม่มี</p>`}</div>
          <div class="head"><h3>รายการที่${esc(m.name)}เกี่ยวข้อง</h3><span>${items.length} รายการ</span></div>
          <div class="note">${items.map((e) => { const sh = sharesOf(e)[m.id] || 0; return `<div class="row" data-act="exp" data-id="${esc(e.id)}" style="cursor:pointer"><span style="min-width:0">${catOf(e.cat)[1]} ${esc(e.title || catOf(e.cat)[2])}<br><span class="sub">${e.date ? fmtDate(e.date) + " · " : ""}${paidOf(e)[m.id] ? "จ่ายเอง " + fmtMoney(paidOf(e)[m.id], e.cur) : `${esc(payerNames(e))} จ่าย`}</span></span><span class="num">${sh ? fmtMoney(sh, e.cur) : "–"}</span></div>`; }).join("") || `<p class="empty">ยังไม่มี</p>`}</div>`;
      }).join("") || `<p class="empty" style="margin-top:12px">ยังไม่มีค่าใช้จ่าย</p>`;
    }
    return `<div class="pcards">${cards}</div>
      <div style="display:flex;justify-content:flex-end;margin-top:6px"><button class="more" data-act="addMember">+ เพิ่มเพื่อนในทริป</button></div>
      ${detail}`;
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
        ${slotsOf(s.dayId).length > 1 ? `<label class="f" for="move-${esc(s.id)}">ย้ายไปช่วงเวลาอื่น</label>
        <select class="inp" id="move-${esc(s.id)}" data-move="${esc(s.id)}">${slotsOf(s.dayId).map((x, i) => `<option value="${i}" ${x.id === s.id ? "selected" : ""}>${esc(hhmm(x.time))} · ${x.id === s.id ? "ช่วงนี้ (อยู่ตรงนี้)" : esc(x.short || showTitle(x))}</option>`).join("")}</select>
        <p class="hint">การ์ดที่อยู่ระหว่างทางเลื่อนไปหนึ่งช่องให้เอง เวลายังเรียงเหมือนเดิม · หรือกดค้างที่การ์ดในหน้าแผนแล้วลาก</p>` : ""}
        <div class="btns" style="margin-top:18px"><button class="btn" data-act="expFromSlot" data-id="${esc(s.id)}">💸 จดค่าใช้จ่าย</button><button class="btn" data-act="editSlot" data-id="${esc(s.id)}">แก้ไข</button>${delBtn("slot:" + s.id)}</div>`,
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
        html: `<p class="kicker">${(([, i, l]) => `${i} ${esc(l)}`)(ptypeOf(placeType(p)))} · ${z ? `โซน${esc(z.name)}` : "ไม่ระบุโซน"}</p>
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
          <label class="f">เป็นที่แบบไหน</label>
          <div class="checks ptypes">${PTYPES.map(([id, ic, l]) => `<label class="${placeType(p) === id ? "on" : ""}"><input type="radio" name="type" value="${id}" ${placeType(p) === id ? "checked" : ""}> ${ic} ${l}</label>`).join("")}</div>
          <label class="f">ชื่อจีน (ไว้ยื่นให้คนขับแท็กซี่)</label><input class="inp zh" name="zh" maxlength="120" value="${esc(p.zh)}" placeholder="鼎泰丰">
          <div class="two"><div><label class="f">โซน</label><select class="inp" name="zone">${opt("", "ไม่ระบุ", p.zone)}${zones().map((z) => opt(z.id, z.name, p.zone)).join("")}</select></div>
          <div><label class="f">เวลาเปิด</label><input class="inp num" name="hours" maxlength="40" value="${esc(p.hours)}" placeholder="09:00–17:00"></div></div>
          <label class="f">วันปิด</label><div class="checks">${DOW_FULL.map((d, i) => `<label><input type="checkbox" name="closed" value="${i}" ${(p.closed || []).includes(i) ? "checked" : ""}> ${d}</label>`).join("")}</div>
          <div class="checks" style="margin-top:10px"><label><input type="checkbox" name="indoor" ${t.includes("indoor") ? "checked" : ""}> ในร่ม</label><label><input type="checkbox" name="booking" ${t.includes("booking") ? "checked" : ""}> ต้องจอง</label></div>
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
      const old = sh.id ? st().get("exp", sh.id) : null;
      if (sh.id && !old) return null;
      if (old && old.kind === "transfer") {
        return `<h2>โอนคืนแล้ว</h2><p class="kicker">${esc(memberName(old.from))} โอนให้ ${esc(memberName(old.to))} ${fmtMoney(+old.amount, old.cur)}</p>
          <p class="empty">ถ้ายังไม่ได้โอนจริง ลบรายการนี้ได้ ยอดจะกลับไปเป็นยอดค้าง</p><div class="btns">${delBtn("exp:" + old.id, "ลบรายการโอนนี้")}</div>`;
      }
      const today = days().find((d) => d.date === nowIn(meta().tz || "Asia/Shanghai").date);
      const slot = sh.slotId ? st().get("slot", sh.slotId) : null;
      const d = S.draft || (S.draft = old ? draftFrom(old) : {
        title: sh.title || "", amount: "", cur: tripCur(), cat: sh.cat || "food", payers: [S.me && member(S.me) ? S.me : ms[0].id], multiPay: false, payMode: "equal", payAmt: {},
        split: "equal", among: ms.map((m) => m.id), shares: {}, groupBy: "heads", groups: null, date: slot ? st().get("day", slot.dayId)?.date || "" : today ? today.date : "", slotId: sh.slotId || "",
      });
      const dayId = days().find((x) => x.date === d.date)?.id || "";
      const daySlots = dayId ? slotsOf(dayId) : [];
      const T = expTexts(d);
      const info = (id) => `<p class="conv ${T[id]?.[1] || ""}" id="${id}">${esc(T[id]?.[0] || "")}</p>`;
      const pick = (name, ids, type = "checkbox") => ms.map((m) => `<label class="${ids.includes(m.id) ? "on" : ""}"><input type="${type}" name="${name}" value="${esc(m.id)}" ${ids.includes(m.id) ? "checked" : ""}> ${esc(m.name)}</label>`).join("");
      const payers = (d.payers || []).filter((id) => member(id));
      const payBlock = !d.multiPay
        ? `<div class="payers">${ms.map((m) => `<label class="${payers[0] === m.id ? "on" : ""}"><input type="radio" name="paidBy" value="${esc(m.id)}" ${payers[0] === m.id ? "checked" : ""}>${avatar(m, "sm")} ${esc(m.name)}</label>`).join("")}</div>`
        : `<div class="payers">${ms.map((m) => `<label class="${payers.includes(m.id) ? "on" : ""}"><input type="checkbox" name="payers" value="${esc(m.id)}" ${payers.includes(m.id) ? "checked" : ""}>${avatar(m, "sm")} ${esc(m.name)}</label>`).join("")}</div>
          <div class="seg wide sm">${[["equal", "ออกเท่า ๆ กัน"], ["custom", "ใส่ยอดที่แต่ละคนออก"]].map(([v, l]) => `<button type="button" class="${d.payMode === v ? "on" : ""}" data-act="expPayMode" data-v="${v}">${l}</button>`).join("")}</div>
          ${d.payMode === "custom" ? `<div class="custom">${ms.filter((m) => payers.includes(m.id)).map((m) => `<label>${avatar(m, "sm")} <span>${esc(m.name)}</span><input class="inp num" inputmode="decimal" name="pay_${esc(m.id)}" value="${esc((d.payAmt || {})[m.id] ?? "")}" placeholder="0" data-p="${esc(m.id)}"></label>`).join("")}</div>` : ""}
          ${info("payInfo")}`;
      const gs = d.groups || [];
      const groupBlock = `<div class="gmode"><span>แบ่งตาม</span><div class="seg sm">${[["heads", "จำนวนคน"], ["amount", "ยอดเงิน"]].map(([v, l]) => `<button type="button" class="${(d.groupBy || "heads") === v ? "on" : ""}" data-act="expGrpBy" data-v="${v}">${l}</button>`).join("")}</div></div>
        ${gs.map((g, i) => `<div class="grp"><div class="grp-h"><b>กลุ่ม ${i + 1}</b>
            ${d.groupBy === "amount"
              ? `<input class="inp num" inputmode="decimal" name="ga${i}" value="${esc(g.amt ?? "")}" placeholder="ยอดของกลุ่มนี้" aria-label="ยอดของกลุ่ม ${i + 1}">`
              : `<span class="step"><button type="button" data-act="expGrpN" data-i="${i}" data-d="-1" aria-label="ลดจำนวนคน">−</button><input class="inp num" inputmode="numeric" name="gn${i}" value="${esc(g.n ?? 1)}" aria-label="จำนวนคนในกลุ่ม ${i + 1}"><button type="button" data-act="expGrpN" data-i="${i}" data-d="1" aria-label="เพิ่มจำนวนคน">+</button><span>คน</span></span>`}
            ${gs.length > 1 ? `<button type="button" class="tool" data-act="expGrpDel" data-i="${i}">ลบกลุ่ม</button>` : ""}</div>
          <small>ใครออกส่วนนี้ (หารกันเท่า ๆ)</small>
          <div class="checks">${pick("gb" + i, g.by || [])}</div>${info("gi" + i)}</div>`).join("")}
        <button type="button" class="more" data-act="expGrpAdd">+ เพิ่มกลุ่ม</button>${info("grpInfo")}`;
      return `<h2>${old ? "แก้ไขค่าใช้จ่าย" : "จดค่าใช้จ่าย"}</h2>
        <form data-form="exp" data-id="${esc(sh.id || "")}" autocomplete="off">
          <div class="amtbox"><button type="button" class="curbtn" data-act="expCur">${curSym(d.cur).trim()}</button>
            <input class="amt num" name="amount" inputmode="decimal" value="${esc(d.amount)}" placeholder="0" aria-label="จำนวนเงิน"></div>
          ${info("convAmt")}
          <label class="f">ค่าอะไร</label>
          <div class="checks">${CATS.map((c) => `<label class="${d.cat === c[0] ? "on" : ""}"><input type="radio" name="cat" value="${c[0]}" ${d.cat === c[0] ? "checked" : ""}> ${c[1]} ${c[2]}</label>`).join("")}</div>
          <input class="inp" name="title" maxlength="100" value="${esc(d.title)}" placeholder="รายละเอียด (ไม่ใส่ก็ได้) เช่น Didi ไปดิสนีย์" style="margin-top:8px">
          <div class="frow"><label class="f">ใครจ่าย</label><button type="button" class="linkbtn" data-act="expMulti">${d.multiPay ? "จ่ายคนเดียว" : "+ หลายคนช่วยกันจ่าย"}</button></div>
          ${payBlock}
          <label class="f">หารยังไง</label>
          <div class="seg wide split4">${[["equal", "หารเท่ากัน"], ["group", "แบ่งเป็นกลุ่ม"], ["custom", "ใส่ยอดเอง"], ["none", "ของส่วนตัว"]].map(([v, l]) => `<button type="button" class="${d.split === v ? "on" : ""}" data-act="expSplit" data-v="${v}">${l}</button>`).join("")}</div>
          ${d.split === "equal" ? `<div class="checks" style="margin-top:8px">${pick("among", d.among || [])}</div>${info("splitInfo")}`
          : d.split === "custom" ? `<div class="custom">${ms.map((m) => `<label>${avatar(m, "sm")} <span>${esc(m.name)}</span><input class="inp num" inputmode="decimal" name="share_${esc(m.id)}" value="${esc((d.shares || {})[m.id] ?? "")}" placeholder="0" data-m="${esc(m.id)}"></label>`).join("")}</div>${info("splitInfo")}`
          : d.split === "group" ? groupBlock
          : info("splitInfo")}
          <div class="two"><div><label class="f">วัน</label><select class="inp" name="dayId" data-draft="day">${dayOptions(dayId, true)}</select></div>
          <div><label class="f">ผูกกับแผน (ไม่บังคับ)</label><select class="inp" name="slotId" data-draft="slotId">${opt("", "ไม่ผูก", d.slotId)}${daySlots.map((s) => opt(s.id, `${String(s.time).split(/[–-]/)[0].replace(/^ราว\s*/, "")} ${slotLabel(s)}`, d.slotId)).join("")}</select></div></div>
          <div class="err" id="err"></div>
          <div class="btns" style="margin-top:12px">${old ? delBtn("exp:" + old.id) : `<button type="button" class="btn" data-act="closeSheet">ยกเลิก</button>`}<button class="btn red">บันทึก</button></div>
        </form>`;
    },
    rate() {
      const r = rate();
      return `<h2>เรตของแก๊ง</h2><p class="kicker">ตกลงกันในแก๊งแล้วใส่ค่าเดียว ใช้แปลงหยวนเป็นบาททั้งทริป ทั้งตอนสรุปและตอนเคลียร์เงิน</p>
        <form data-form="rate"><div class="ratebox"><span>1 หยวน =</span><input class="inp num" name="rate" inputmode="decimal" value="${r || ""}" placeholder="เช่น 4.75" style="max-width:140px"><span>บาท</span></div>
        <div class="err" id="err"></div><div class="btns">${r ? `<button type="button" class="btn quiet" data-act="rateClear">ไม่ใช้เรต</button>` : `<button type="button" class="btn" data-act="closeSheet">ยกเลิก</button>`}<button class="btn red">บันทึกเรต</button></div></form>`;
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
    newExp: () => { S.draft = null; openSheet({ type: "expForm", form: true }); },
    expFromSlot: (d) => { const s = st().get("slot", d.id); if (!s) return; S.draft = null; openSheet({ type: "expForm", form: true, slotId: s.id, title: slotLabel(s), cat: { meal: "food", move: "travel", shop: "shop", rest: "stay" }[kindOf(s)] || "ticket" }); },
    exp: (d) => { S.draft = null; openSheet({ type: "expForm", id: d.id, form: true }); },
    moneyView: (d) => { S.moneyView = d.v; render(); window.scrollTo(0, 0); },
    moneyFilter: (d) => { S.moneyFilter = d.v; render(); },
    person: (d) => { S.person = d.id; render(); },
    rate: () => openSheet({ type: "rate", form: true }),
    rateClear: async () => { closeSheet(); await save("meta", "trip", { rate: 0 }); toast("เลิกใช้เรตแล้ว ยอดจะแยกตามสกุลเงิน"); },
    expCur: () => { const f = $("form[data-form=exp]", sheetRoot); readDraft(f); S.draft.cur = S.draft.cur === HOME ? tripCur() : HOME; renderSheet(); },
    expSplit: (d) => editDraft((x) => {
      x.split = d.v;
      if (d.v === "group" && !(x.groups || []).length) x.groups = [{ n: Math.max(1, st().all("member").length), amt: "", by: [] }];
    }),
    expMulti: () => editDraft((x) => { x.multiPay = !x.multiPay; if (!x.multiPay) x.payers = (x.payers || []).slice(0, 1); }),
    expPayMode: (d) => editDraft((x) => { x.payMode = d.v; }),
    expGrpBy: (d) => editDraft((x) => { x.groupBy = d.v; }),
    expGrpAdd: () => editDraft((x) => { (x.groups = x.groups || []).push({ n: 1, amt: "", by: [] }); }),
    expGrpDel: (d) => editDraft((x) => { x.groups.splice(+d.i, 1); }),
    expGrpN: (d) => editDraft((x) => { const g = x.groups[+d.i]; if (g) g.n = Math.max(1, Math.round(num(g.n)) + +d.d); }),
    settleDone: async (d) => {
      const amt = Math.round(parseFloat(d.amt) * 100) / 100;
      await save("exp", "x" + uid(), { kind: "transfer", from: d.from, to: d.to, amount: amt, cur: d.u, date: nowIn(meta().tz || "Asia/Shanghai").date, by: S.me || "", ord: Date.now() });
      toast(`บันทึกแล้ว ${memberName(d.from)} โอนให้ ${memberName(d.to)} ${fmtMoney(amt, d.u)}`);
    },
    closeSheet: () => { S.draft = null; closeSheet(); },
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

  // ---------- ฟอร์มค่าใช้จ่าย: เก็บค่าที่กรอกไว้ระหว่างสลับตัวเลือก ----------
  function readDraft(f) {
    if (!f || !S.draft) return;
    const d = S.draft, fd = new FormData(f);
    d.amount = fd.get("amount") ?? d.amount;
    d.title = fd.get("title") ?? d.title;
    d.cat = fd.get("cat") || d.cat;
    if (f.querySelector("[name=paidBy]")) { const v = fd.get("paidBy"); if (v) d.payers = [v]; }
    if (f.querySelector("[name=payers]")) d.payers = fd.getAll("payers");
    if (d.multiPay && d.payMode === "custom" && f.querySelector("[data-p]")) { d.payAmt = {}; f.querySelectorAll("[data-p]").forEach((i) => { if (i.value !== "") d.payAmt[i.dataset.p] = i.value; }); }
    if (d.split === "equal" && f.querySelector("[name=among]")) d.among = fd.getAll("among");
    if (d.split === "custom") { d.shares = {}; f.querySelectorAll("[data-m]").forEach((i) => { if (i.value !== "") d.shares[i.dataset.m] = i.value; }); }
    if (d.split === "group" && Array.isArray(d.groups)) {
      d.groups = d.groups.map((g, i) => ({
        n: f.querySelector(`[name=gn${i}]`) ? fd.get(`gn${i}`) : g.n,
        amt: f.querySelector(`[name=ga${i}]`) ? fd.get(`ga${i}`) : g.amt,
        by: f.querySelector(`[name=gb${i}]`) ? fd.getAll(`gb${i}`) : g.by || [],
      }));
    }
    const day = st().get("day", fd.get("dayId"));
    const nd = day ? day.date : "";
    if (nd !== d.date) { d.date = nd; d.slotId = ""; } else d.slotId = fd.get("slotId") || "";
  }

  function editDraft(fn) {
    const f = $("form[data-form=exp]", sheetRoot);
    readDraft(f);
    if (S.draft) fn(S.draft);
    renderSheet();
  }

  // รายการที่บันทึกแล้ว → ค่าในฟอร์ม
  function draftFrom(old) {
    const d = JSON.parse(JSON.stringify(old));
    const p = paidOf(old), ids = Object.keys(p);
    d.payers = ids.length ? ids : [old.paidBy];
    d.multiPay = ids.length > 1;
    const vals = Object.values(p);
    d.payMode = vals.every((v) => Math.abs(v - vals[0]) < 0.01) ? "equal" : "custom";
    d.payAmt = d.payMode === "custom" ? Object.fromEntries(Object.entries(p).map(([k, v]) => [k, String(r2(v))])) : {};
    d.groupBy = old.groupBy || "heads";
    d.groups = Array.isArray(old.groups) ? old.groups.map((g) => ({ n: g.n ?? 1, amt: g.amt ? String(g.amt) : "", by: [...(g.by || [])] })) : null;
    return d;
  }

  // ค่าในฟอร์ม → รายการที่จะบันทึก พร้อมข้อความเตือนถ้ายังกรอกไม่ครบ
  function buildExp(d) {
    const amount = r2(num(d.amount));
    const data = { kind: "expense", title: String(d.title || "").trim(), amount, cur: d.cur, cat: d.cat || "other", paidBy: "", paid: {},
      split: d.split || "equal", among: [], shares: {}, date: d.date || "", slotId: d.slotId || "", by: S.me || "" };
    const bad = (msg) => ({ data, err: msg });
    if (!(amount > 0)) return bad("ใส่จำนวนเงินมากกว่า 0");
    const ps = (d.multiPay ? d.payers || [] : (d.payers || []).slice(0, 1)).filter((id) => member(id));
    if (!ps.length) return bad("เลือกว่าใครจ่าย");
    data.paidBy = ps[0];
    if (ps.length > 1) {
      if (d.payMode === "custom") {
        ps.forEach((id) => { const x = r2(num((d.payAmt || {})[id])); if (x > 0) data.paid[id] = x; });
        const sum = Object.values(data.paid).reduce((s, v) => s + v, 0);
        if (Math.abs(sum - amount) >= 0.01) return bad(sum < amount ? `ยอดที่จ่ายยังไม่ครบ ขาดอีก ${fmtMoney(amount - sum, d.cur)}` : `ยอดที่จ่ายเกินมา ${fmtMoney(sum - amount, d.cur)}`);
        data.paidBy = Object.keys(data.paid)[0];
      } else ps.forEach((id) => { data.paid[id] = amount / ps.length; });
    }
    if (data.split === "equal") {
      data.among = (d.among || []).filter((id) => member(id));
      if (!data.among.length) return bad("เลือกคนที่หารอย่างน้อย 1 คน");
    } else if (data.split === "custom") {
      Object.entries(d.shares || {}).forEach(([id, v]) => { const x = r2(num(v)); if (member(id) && x > 0) data.shares[id] = x; });
      const sum = Object.values(data.shares).reduce((s, v) => s + v, 0);
      if (Math.abs(sum - amount) >= 0.01) return bad(sum < amount ? `ยังแบ่งไม่ครบ เหลืออีก ${fmtMoney(amount - sum, d.cur)}` : `แบ่งเกินมา ${fmtMoney(sum - amount, d.cur)}`);
      data.among = Object.keys(data.shares);
    } else if (data.split === "group") {
      data.groupBy = d.groupBy === "amount" ? "amount" : "heads";
      data.groups = (d.groups || []).map((g) => ({ n: Math.max(0, Math.round(num(g.n))), amt: r2(num(g.amt)), by: (g.by || []).filter((id) => member(id)) }));
      if (!data.groups.length) return bad("เพิ่มอย่างน้อย 1 กลุ่ม");
      for (let i = 0; i < data.groups.length; i++) {
        const g = data.groups[i];
        if (data.groupBy === "heads" && g.n < 1) return bad(`กลุ่ม ${i + 1}: ใส่จำนวนคนอย่างน้อย 1`);
        if (data.groupBy === "amount" && !(g.amt > 0)) return bad(`กลุ่ม ${i + 1}: ใส่ยอดของกลุ่ม`);
        if (!g.by.length) return bad(`กลุ่ม ${i + 1}: เลือกคนที่ออกส่วนนี้`);
      }
      if (data.groupBy === "amount") {
        const sum = data.groups.reduce((s, g) => s + g.amt, 0);
        if (Math.abs(sum - amount) >= 0.01) return bad(sum < amount ? `ยอดของทุกกลุ่มรวมกันยังขาดอีก ${fmtMoney(amount - sum, d.cur)}` : `ยอดของทุกกลุ่มรวมกันเกินมา ${fmtMoney(sum - amount, d.cur)}`);
      }
      data.among = Object.keys(sharesOf(data));
    } else data.among = ps;
    return { data, err: "" };
  }

  // ข้อความสรุปใต้แต่ละส่วนของฟอร์ม: [ข้อความ, class]
  function expTexts(d) {
    const amt = num(d.amount), c = d.cur, T = {};
    const left = (x, okMsg, lessMsg, moreMsg) => (Math.abs(x) < 0.01 ? [okMsg, "pos"] : x > 0 ? [lessMsg(fmtMoney(x, c)), "neg"] : [moreMsg(fmtMoney(-x, c)), "neg"]);
    T.convAmt = [rate() && c !== HOME && amt ? `≈ ${fmtMoney(amt * rate(), HOME)}` : `${c} · แตะ ${curSym(c).trim()} เพื่อสลับเป็น${c === HOME ? "หยวน" : "บาท"}`, ""];
    const ps = (d.payers || []).filter((id) => member(id));
    if (d.multiPay) {
      if (d.payMode === "custom") T.payInfo = left(r2(amt - ps.reduce((s, id) => s + num((d.payAmt || {})[id]), 0)), "ยอดที่จ่ายครบพอดี", (x) => `ยอดที่จ่ายยังขาดอีก ${x}`, (x) => `ยอดที่จ่ายเกินมา ${x}`);
      else T.payInfo = ps.length ? [`${ps.length} คน · ออกคนละ ${fmtMoney(amt / ps.length, c)}`, ""] : ["เลือกคนจ่ายอย่างน้อย 1 คน", "neg"];
    }
    if (d.split === "equal") { const n = (d.among || []).filter((id) => member(id)).length; T.splitInfo = n ? [`${n} คน · คนละ ${fmtMoney(amt / n, c)}`, ""] : ["เลือกคนที่หารอย่างน้อย 1 คน", "neg"]; }
    if (d.split === "custom") T.splitInfo = left(r2(amt - Object.values(d.shares || {}).reduce((s, v) => s + num(v), 0)), "ยอดครบพอดี", (x) => `เหลืออีก ${x} ที่ยังไม่ได้แบ่ง`, (x) => `เกินมา ${x}`);
    if (d.split === "none") T.splitInfo = [ps.length > 1 && d.multiPay ? "ใครออกเท่าไรก็นับเป็นของคนนั้น ไม่ต้องเคลียร์กับใคร" : `นับเป็นค่าใช้จ่ายของ${ps[0] ? memberName(ps[0]) : ""}คนเดียว ไม่ต้องเคลียร์กับใคร แต่จะรวมในสรุปรายคน`, ""];
    if (d.split === "group") {
      const gs = d.groups || [], byAmt = d.groupBy === "amount";
      const heads = gs.reduce((s, g) => s + Math.max(0, Math.round(num(g.n))), 0);
      gs.forEach((g, i) => {
        const order = st().all("member").map((m) => m.id);
        const by = (g.by || []).filter((id) => member(id)).sort((a, b) => order.indexOf(a) - order.indexOf(b));
        const n = Math.max(0, Math.round(num(g.n)));
        const cost = byAmt ? num(g.amt) : heads ? (amt * n) / heads : 0;
        const head = byAmt ? "" : `${n} คน = ${fmtMoney(cost, c)} · `;
        T["gi" + i] = by.length ? [`${head}${by.length > 1 ? `${by.map(memberName).join(" กับ ")} ออกคนละ ${fmtMoney(cost / by.length, c)}` : `${memberName(by[0])} ออก ${fmtMoney(cost, c)}`}`, ""] : [`${head}ยังไม่ได้เลือกคนออก`, "neg"];
      });
      if (byAmt && gs.length) {
        const rest = r2(amt - gs.reduce((s, g) => s + num(g.amt), 0));
        if (Math.abs(rest) >= 0.01) { T.grpInfo = left(rest, "", (x) => `ยอดของทุกกลุ่มรวมกันยังขาดอีก ${x}`, (x) => `ยอดของทุกกลุ่มรวมกันเกินมา ${x}`); return T; }
      }
      const sh = sharesOf({ split: "group", groupBy: d.groupBy, amount: amt, groups: gs.map((g) => ({ n: Math.max(0, Math.round(num(g.n))), amt: num(g.amt), by: g.by })) });
      const parts = st().all("member").filter((m) => sh[m.id]).map((m) => `${m.name} ${fmtMoney(sh[m.id], c)}`);
      T.grpInfo = parts.length ? [`รวมแล้ว: ${parts.join(" · ")}`, "pos"] : ["", ""];
    }
    return T;
  }
  function refreshExpTexts(f) {
    const T = expTexts(S.draft);
    Object.entries(T).forEach(([id, [txt, cls]]) => { const el = f.querySelector("#" + id); if (el) { el.textContent = txt; el.className = "conv " + (cls || ""); } });
  }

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
        closed: fd.getAll("closed").map(Number), tags: keep.concat(["indoor", "booking"].filter((t) => fd.get(t)), fd.get("type") === "food" ? ["food"] : []), note: String(fd.get("note") || "").trim(),
        lat, lng, photo, credit: photo === old.photo ? old.credit || "" : "", approx: false, type: PTYPES.some((t) => t[0] === fd.get("type")) ? fd.get("type") : "other" };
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
      const d = S.draft || {};
      readDraft(f);
      const { data, err: msg } = buildExp(d);
      if (msg) return err(msg);
      const id = f.dataset.id || "e" + uid();
      if (!f.dataset.id) data.ord = Date.now();
      S.draft = null;
      closeSheet();
      await save("exp", id, data);
      toast(f.dataset.id ? "แก้ไขแล้ว" : `จดแล้ว ${fmtMoney(data.amount, data.cur)}`);
    },
    async rate(fd) {
      const r = parseFloat(String(fd.get("rate") || "").replace(/,/g, ""));
      if (!isFinite(r) || r <= 0 || r > 1000) return err("ใส่เรตเป็นตัวเลข เช่น 4.75");
      closeSheet();
      await save("meta", "trip", { rate: Math.round(r * 10000) / 10000, homeCur: HOME });
      toast(`ตั้งเรตแล้ว 1 หยวน = ${r} บาท`);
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
  // ฟอร์มค่าใช้จ่าย: อัปเดตยอดต่อคน/ยอดที่เหลือทันทีโดยไม่เสียตำแหน่งเคอร์เซอร์
  document.addEventListener("change", (e) => {
    const f = e.target.closest && e.target.closest("form[data-form=exp]");
    if (!f || !S.draft) return;
    const n = e.target.name || "";
    if (["cat", "paidBy", "payers", "among", "dayId", "slotId"].includes(n) || /^gb\d+$/.test(n)) { readDraft(f); renderSheet(); }
  });
  document.addEventListener("input", (e) => {
    const f = e.target.closest && e.target.closest("form[data-form=exp]");
    const n = e.target.name || "";
    if (!f || !S.draft || !(n === "amount" || e.target.dataset.m || e.target.dataset.p || /^g[na]\d+$/.test(n))) return;
    readDraft(f);
    refreshExpTexts(f);
    const er = f.querySelector("#err"); if (er) er.textContent = "";
  });
  // จัดลำดับในแผน: กดค้างที่การ์ดแล้วลากขึ้นลง การ์ดที่ลากผ่านเลื่อนหลบไปทีละช่อง
  document.addEventListener("change", (e) => {
    const sel = e.target.closest && e.target.closest("select[data-move]");
    if (!sel) return;
    const id = sel.dataset.move, to = +sel.value;
    closeSheet();
    moveSlot(id, to);
  });
  (() => {
    const HOLD = 380, SLOP = 8;
    let p = null, suppress = false;
    const timeOf = (el) => el.querySelector(".st");
    // วาดตัวอย่างตามช่องที่จะวาง: การ์ดระหว่างทางเลื่อนหนึ่งช่อง และทุกใบแสดงเวลาของช่องใหม่
    const preview = (to) => {
      const d = S.drag;
      if (to === d.to) return;
      d.to = to;
      d.spots.forEach((sp, k) => {
        if (k === d.from) return;
        let dest = k;
        if (d.from < to && k > d.from && k <= to) dest = k - 1;
        else if (to < d.from && k >= to && k < d.from) dest = k + 1;
        sp.el.style.translate = dest === k ? "" : `0 ${d.spots[dest].r.top - sp.r.top}px`;
        sp.el.classList.toggle("shifted", dest !== k);
        timeOf(sp.el).textContent = d.spots[dest].t0;
      });
      timeOf(d.el).textContent = d.spots[to].t0;
      d.el.classList.toggle("moved", to !== d.from);
      if (to !== d.from) navigator.vibrate?.(6);
    };
    const start = (el) => {
      el.classList.remove("holding");
      const list = el.closest(".stops");
      // จำตำแหน่งเดิมของทุกช่อง (การ์ดเลื่อนไปมาระหว่างลาก แต่ช่องไม่ย้าย)
      const spots = [...list.querySelectorAll(".stop")].map((x) => ({ el: x, r: x.getBoundingClientRect(), t0: timeOf(x).textContent }));
      const from = spots.findIndex((sp) => sp.el === el);
      el.classList.add("lifted");
      document.body.classList.add("dragging");
      S.drag = { el, id: el.dataset.id, y0: p ? p.y : 0, from, to: from, list: list.getBoundingClientRect(), spots, pending: false };
      navigator.vibrate?.(12);
    };
    const move = (x, y) => {
      const d = S.drag;
      if (!d.el.isConnected) return cancel();
      d.el.style.translate = `0 ${y - d.y0}px`;
      const inList = x > d.list.left - 40 && x < d.list.right + 40;
      let to = d.from;
      if (inList) {
        const last = d.spots.length - 1;
        if (y < d.spots[0].r.top) to = 0;
        else if (y > d.spots[last].r.bottom) to = last;
        else { const k = d.spots.findIndex((sp) => y >= sp.r.top && y <= sp.r.bottom + 4); if (k >= 0) to = k; else to = d.to; }
      }
      preview(to);
    };
    const reset = (d) => {
      d.spots.forEach((sp) => { sp.el.style.translate = ""; sp.el.classList.remove("shifted", "moved"); timeOf(sp.el).textContent = sp.t0; });
      d.el.classList.remove("lifted");
      document.body.classList.remove("dragging");
    };
    const finish = () => {
      const d = S.drag;
      if (!d) return;
      suppress = true; setTimeout(() => { suppress = false; }, 400);
      if (d.to !== d.from) {
        const first = {};
        const lo = Math.min(d.from, d.to), hi = Math.max(d.from, d.to);
        for (let k = lo; k <= hi; k++) first[d.spots[k].el.dataset.id] = d.spots[k].el.getBoundingClientRect();
        S.drag = null;
        document.body.classList.remove("dragging");
        moveSlot(d.id, d.to, first, d.id);
        return;
      }
      // ไม่ได้ย้าย: การ์ดลอยกลับที่เดิม
      reset(d);
      S.drag = null;
      if (d.pending) setTimeout(render, 260);
    };
    function cancel() { const d = S.drag; if (d) { d.to = d.from; finish(); } }
    const arm = (el, x, y) => {
      disarm();
      el.classList.add("holding");
      const q = { el, x, y };
      q.timer = setTimeout(() => { if (p === q && el.isConnected) start(el); p = null; }, HOLD);
      p = q;
    };
    const disarm = () => { if (p) { clearTimeout(p.timer); p.el.classList.remove("holding"); p = null; } };
    const stopEl = (t) => t.closest && t.closest(".stops .stop");

    // นิ้ว
    document.addEventListener("touchstart", (e) => {
      const el = stopEl(e.target);
      if (!el || e.touches.length !== 1) return disarm();
      arm(el, e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    document.addEventListener("touchmove", (e) => {
      const t = e.touches[0];
      if (S.drag) { if (e.cancelable) e.preventDefault(); move(t.clientX, t.clientY); return; }
      if (p && Math.hypot(t.clientX - p.x, t.clientY - p.y) > SLOP) disarm();
    }, { passive: false });
    document.addEventListener("touchend", () => { disarm(); finish(); });
    document.addEventListener("touchcancel", () => { disarm(); cancel(); });
    // เมาส์
    document.addEventListener("mousedown", (e) => {
      if (e.button !== 0 || e.sourceCapabilities?.firesTouchEvents) return;
      const el = stopEl(e.target);
      if (el) arm(el, e.clientX, e.clientY);
    });
    document.addEventListener("mousemove", (e) => {
      if (S.drag) { e.preventDefault(); move(e.clientX, e.clientY); return; }
      if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > SLOP) disarm();
    });
    document.addEventListener("mouseup", () => { disarm(); finish(); });
    // หลังกดค้าง ไม่ต้องเปิดรายละเอียด และไม่ต้องขึ้นเมนูของเบราว์เซอร์
    document.addEventListener("click", (e) => { if (suppress && stopEl(e.target)) { e.stopPropagation(); e.preventDefault(); suppress = false; } }, true);
    document.addEventListener("contextmenu", (e) => { if (stopEl(e.target) && (p || S.drag)) e.preventDefault(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && S.drag) cancel(); });
  })();

  // ลากหน้าต่างลงเพื่อปิด: เลื่อนจนถึงบนสุดแล้วลากต่อ หน้าต่างจะตามนิ้ว ปล่อยไกลพอหรือปัดเร็วจะปิด ไม่งั้นเด้งกลับ
  (() => {
    let g = null;
    const reset = (sheet, scrim) => { sheet.style.transition = "transform .2s ease"; sheet.style.transform = ""; scrim.style.transition = "background-color .2s ease"; scrim.style.backgroundColor = ""; };
    sheetRoot.addEventListener("touchstart", (e) => {
      const sheet = e.target.closest && e.target.closest(".sheet");
      if (!sheet || e.touches.length !== 1 || e.target.closest("textarea, select, input[type=range]")) { g = null; return; }
      const t = e.touches[0];
      g = { sheet, scrim: sheet.parentElement, x0: t.clientX, y0: t.clientY, lastY: t.clientY, base: null, dir: null, pts: [] };
    }, { passive: true });
    sheetRoot.addEventListener("touchmove", (e) => {
      if (!g) return;
      const t = e.touches[0], y = t.clientY;
      if (!g.dir) {
        const dx = Math.abs(t.clientX - g.x0), dy = Math.abs(y - g.y0);
        if (dx < 6 && dy < 6) return;
        g.dir = dx > dy ? "x" : "y";
      }
      if (g.dir !== "y") return;
      // เริ่มดึงหน้าต่างเมื่อเนื้อหาอยู่บนสุดแล้วและนิ้วยังลากลง (รวมกรณีเลื่อนขึ้นจนสุดแล้วลากต่อในจังหวะเดียวกัน)
      if (g.base == null && g.sheet.scrollTop <= 0 && y > g.lastY) { g.base = y; g.sheet.style.transition = "none"; g.scrim.style.transition = "none"; }
      g.lastY = y;
      if (g.base == null) return;
      const d = Math.max(0, y - g.base);
      if (e.cancelable) e.preventDefault();
      g.sheet.style.transform = d ? `translateY(${d}px)` : "";
      g.scrim.style.backgroundColor = `rgba(36,26,19,${(0.45 * Math.max(0, 1 - d / (g.sheet.offsetHeight || 1))).toFixed(3)})`;
      g.pts.push([e.timeStamp, y]); if (g.pts.length > 5) g.pts.shift();
    }, { passive: false });
    const end = () => {
      if (!g || g.base == null) { g = null; return; }
      const { sheet, scrim, pts } = g;
      const d = Math.max(0, g.lastY - g.base);
      const v = pts.length > 1 ? (pts[pts.length - 1][1] - pts[0][1]) / Math.max(1, pts[pts.length - 1][0] - pts[0][0]) : 0;
      g = null;
      if (d > Math.min(140, sheet.offsetHeight * 0.3) || (v > 0.4 && d > 30)) {
        sheet.style.transition = "transform .18s ease-in"; sheet.style.transform = "translateY(110%)";
        scrim.style.transition = "background-color .18s ease-in"; scrim.style.backgroundColor = "rgba(36,26,19,0)";
        setTimeout(() => { if (sheet.isConnected) closeSheet(); }, 170);
      } else reset(sheet, scrim);
    };
    sheetRoot.addEventListener("touchend", end);
    sheetRoot.addEventListener("touchcancel", end);
  })();
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { document.querySelector(".taxifull")?.remove(); if (S.sheet) closeSheet(); else if (S.sel) { S.sel = null; render(); } } });
  window.addEventListener("hashchange", () => location.reload());
  setInterval(() => { if (S.store && S.tab === "plan" && !S.sheet) render(); }, 60000);

  boot();
})();
