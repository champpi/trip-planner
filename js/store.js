// ชั้นเก็บข้อมูล: ใช้ Supabase เมื่อมีการตั้งค่า ถ้าไม่มีจะเก็บในเครื่อง (localStorage)
// ข้อมูลทุกชิ้นเป็น "เอกสาร" ที่มี kind + id + data (ทริป วัน ช่วงเวลา สถานที่ งาน โหวต ค่าใช้จ่าย ฯลฯ)
(function () {
  const mem = {};
  const LS = {
    get(k) { try { const v = localStorage.getItem(k); return v === null ? (mem[k] ?? null) : v; } catch (e) { return mem[k] ?? null; } },
    set(k, v) { mem[k] = v; try { localStorage.setItem(k, v); } catch (e) { /* ใช้หน่วยความจำแทน */ } },
    del(k) { delete mem[k]; try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
  };

  function randomKey(len = 24) {
    const abc = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const buf = new Uint32Array(len);
    crypto.getRandomValues(buf);
    return Array.from(buf, (n) => abc[n % abc.length]).join("");
  }

  class Store {
    constructor(mode, key) {
      this.mode = mode; // "local" | "supabase"
      this.key = key;
      this.docs = {};
      this.listeners = new Set();
      this.status = "idle";
    }

    onChange(cb) { this.listeners.add(cb); return () => this.listeners.delete(cb); }
    emit() { this.listeners.forEach((cb) => { try { cb(); } catch (e) { console.error(e); } }); }

    all(kind) {
      const m = this.docs[kind];
      if (!m) return [];
      return Array.from(m.values()).sort((a, b) => (a.ord ?? 0) - (b.ord ?? 0));
    }
    get(kind, id) { return this.docs[kind]?.get(id) || null; }
    isEmpty() { return !this.get("meta", "trip"); }

    _set(kind, id, data) {
      if (!this.docs[kind]) this.docs[kind] = new Map();
      this.docs[kind].set(id, { ...data, id });
    }
    _del(kind, id) { this.docs[kind]?.delete(id); }

    _replaceAll(rows) {
      this.docs = {};
      rows.forEach((r) => this._set(r.kind, r.id, r.data || {}));
    }

    // ---------- โหลด ----------
    async load() {
      if (this.mode === "local") {
        const raw = LS.get("tripdocs:" + this.key);
        const rows = raw ? JSON.parse(raw) : [];
        this._replaceAll(rows);
        this.emit();
        return;
      }
      let data, error;
      try {
        ({ data, error } = await this.sb
          .from("trip_docs")
          .select("kind,id,data")
          .eq("trip_key", this.key)
          .neq("kind", "img")
          .range(0, 4999));
      } catch (e) { error = e; }
      if (error) {
        // เน็ตหลุด: ใช้ข้อมูลล่าสุดที่เคยโหลดไว้ในเครื่อง (ดูได้ แต่แก้ไขไม่ได้จนกว่าจะออนไลน์)
        const cached = LS.get("tripcache:" + this.key);
        if (!cached) throw error;
        this._replaceAll(JSON.parse(cached));
        this.offline = true;
        this.emit();
        return;
      }
      this.offline = false;
      this._replaceAll(data);
      LS.set("tripcache:" + this.key, JSON.stringify(data));
      this.emit();
    }

    _saveLocal(prefix = "tripdocs:") {
      const rows = [];
      Object.entries(this.docs).forEach(([kind, m]) => m.forEach((data, id) => rows.push({ kind, id, data })));
      LS.set(prefix + this.key, JSON.stringify(rows));
    }

    // ---------- เขียน (อัปเดตหน้าจอก่อน แล้วค่อยบันทึก) ----------
    async put(kind, id, data, who) {
      const prev = this.get(kind, id);
      const next = { ...(prev || {}), ...data, id };
      this._set(kind, id, next);
      this.emit();
      if (this.mode === "local") { this._saveLocal(); return next; }
      const { error } = await this.sb.from("trip_docs").upsert({
        trip_key: this.key, kind, id, data: next, updated_by: who || null, updated_at: new Date().toISOString(),
      });
      if (error) {
        if (prev) this._set(kind, id, prev); else this._del(kind, id);
        this.emit();
        throw error;
      }
      this.ping();
      this._saveLocal("tripcache:");
      return next;
    }

    async del(kind, id) {
      const prev = this.get(kind, id);
      this._del(kind, id);
      this.emit();
      if (this.mode === "local") { this._saveLocal(); return; }
      const { error } = await this.sb.from("trip_docs").delete().match({ trip_key: this.key, kind, id });
      if (error) {
        if (prev) this._set(kind, id, prev);
        this.emit();
        throw error;
      }
      this.ping();
      this._saveLocal("tripcache:");
    }

    async bulk(rows) {
      rows.forEach((r) => this._set(r.kind, r.id, r.data));
      this.emit();
      if (this.mode === "local") { this._saveLocal(); return; }
      const payload = rows.map((r) => ({ trip_key: this.key, kind: r.kind, id: r.id, data: { ...r.data, id: r.id } }));
      for (let i = 0; i < payload.length; i += 200) {
        const { error } = await this.sb.from("trip_docs").upsert(payload.slice(i, i + 200));
        if (error) throw error;
      }
      this.ping();
    }

    // ---------- รูปที่อัปโหลด (โหลดแยกเฉพาะตอนต้องแสดง เพื่อไม่ให้การซิงก์หนัก) ----------
    async getImage(id) {
      this.imgCache = this.imgCache || new Map();
      if (this.imgCache.has(id)) return this.imgCache.get(id);
      const local = this.get("img", id);
      if (local) { this.imgCache.set(id, local.src); return local.src; }
      if (this.mode !== "supabase") return "";
      const { data, error } = await this.sb.from("trip_docs").select("data").eq("trip_key", this.key).eq("kind", "img").eq("id", id).maybeSingle();
      if (error || !data) return "";
      this.imgCache.set(id, data.data.src);
      return data.data.src;
    }

    // ---------- ซิงก์กับเพื่อน ----------
    // RLS กรองข้อมูลด้วย header x-trip-key ทำให้ realtime แบบ postgres_changes ใช้ไม่ได้
    // จึงส่งสัญญาณ "มีการเปลี่ยนแปลง" ผ่าน broadcast แล้วให้ทุกเครื่องโหลดใหม่ + โหลดซ้ำทุก 30 วินาที
    startSync() {
      if (this.mode !== "supabase") return;
      let timer = null;
      const refresh = () => {
        clearTimeout(timer);
        timer = setTimeout(() => this.load().catch((e) => console.warn("reload failed", e)), 400);
      };
      this.channel = this.sb.channel("trip-" + this.key, { config: { broadcast: { self: false } } });
      this.channel.on("broadcast", { event: "chg" }, refresh).subscribe();
      setInterval(() => { if (!document.hidden) refresh(); }, 30000);
      document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
    }
    ping() {
      try { this.channel?.send({ type: "broadcast", event: "chg", payload: { t: Date.now() } }); } catch (e) { /* ignore */ }
    }
  }

  function makeStore(key) {
    const cfg = window.TRIP_CONFIG || {};
    const hasSb = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && window.supabase?.createClient;
    if (!hasSb) return new Store("local", key || "local");
    const s = new Store("supabase", key);
    // รับได้ทั้ง https://xxx.supabase.co และแบบที่คัดลอกมาพร้อม /rest/v1/
    const url = String(cfg.SUPABASE_URL).trim().replace(/\/rest\/v1\/?$/, "").replace(/\/+$/, "");
    s.sb = window.supabase.createClient(url, String(cfg.SUPABASE_ANON_KEY).trim(), {
      global: { headers: { "x-trip-key": key } },
      auth: { persistSession: false },
    });
    return s;
  }

  window.TripStore = { makeStore, randomKey, LS };
})();
