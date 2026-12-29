/* gauss-shared.js · Ingreso con Supabase, menú lateral, avisos de ingreso y sincronización de datos.
   Lo usan prioridades.html, jalisco.html y matriz.html. Usa la misma sesión que index.html. */
(function () {
  const cfg = window.APP_CONFIG || {};
  const ownerEmail = String(cfg.ownerEmail || "").toLowerCase();
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  const J = v => JSON.stringify(v);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  function toast(m) { const t = $("toast"); if (!t) return; t.textContent = m; t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 3200); }
  function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

  const NAV = [
    ["index.html", "▦", "Compromisos del equipo", "compromisos"],
    ["prioridades.html", "▤", "Prioridades Gestión Gauss", "prioridades"],
    ["jalisco.html", "▥", "Seguimiento Jalisco", "jalisco"],
    ["matriz.html", "◩", "Matriz de riesgos", "matriz"]
  ];
  const NAMES = { alejandracorredor: "Alejandra Corredor", acorredor: "Alejandra Corredor", fberto: "Fabrizio Berto", fabriziobert: "Fabrizio Berto", enasrala: "Estefania Nasrala", estefanianasrala: "Estefania Nasrala" };
  const displayName = email => { const k = String(email || "").split("@")[0].toLowerCase().replace(/[^a-z]/g, ""); return NAMES[k] || email || "Equipo"; };

  let client = null, session = null, activeToken = null, justLoggedIn = false, ctx = null, noticeChannel = null;

  function shellHtml(active) {
    $("gate").innerHTML = `<form class="gatebox" id="loginForm"><div class="brand" style="color:#20242b">GAUSS <span>SISTEMAS</span></div><h1>Ingresá con tu cuenta</h1><p>Usá el mismo correo y contraseña del tablero de Compromisos.</p><label class="f">Correo<input id="loginEmail" type="email" autocomplete="username" required></label><label class="f">Contraseña<input id="loginPassword" type="password" autocomplete="current-password" required></label><div class="err" id="loginError" role="alert"></div><button class="btn primary">Ingresar</button><a href="index.html" style="font-size:13px">Crear o recuperar mi contraseña</a></form>`;
    $("side").innerHTML = `<div class="brand">GAUSS <span>SISTEMAS</span></div><div class="subbrand">Equipo de soporte</div><div class="menu-label">EQUIPO</div><nav aria-label="Secciones">${NAV.map(n => `<a class="menu-item" href="${n[0]}"${n[3] === active ? ' aria-current="page"' : ""}><span class="icon">${n[1]}</span><span>${n[2]}</span></a>`).join("")}</nav><div class="userbox"><div class="avatar" id="userAvatar">EQ</div><div><strong id="userEmail">Equipo</strong><small id="modo">Tablero compartido</small></div><button class="btn small" id="signOutBtn" type="button">Salir</button></div>`;
  }
  function showGate(msg) { $("app").hidden = true; $("gate").hidden = false; const e = $("loginError"); if (e) e.textContent = msg || ""; }

  async function recordLoginNotice(user) {
    const email = String(user && user.email || "").toLowerCase();
    if (!email || email === ownerEmail) return;
    const { error } = await client.from("login_events").insert({ user_id: user.id, email });
    if (error) console.warn("No se pudo registrar el ingreso.", error.message);
  }

  /* Avisos para el administrador: quién ingresó (igual que en index.html) */
  function noticeBox() {
    let box = $("accessNotice");
    if (!box) { box = document.createElement("div"); box.id = "accessNotice"; box.className = "footnote"; box.hidden = true; const w = document.querySelector(".wrap"); w.insertBefore(box, w.firstChild); }
    return box;
  }
  function addNotice(table, row, text) {
    const box = noticeBox(); box.hidden = false;
    const line = document.createElement("div"); line.className = "access-notice-row";
    const msg = document.createElement("span"); msg.textContent = text;
    const b = document.createElement("button"); b.type = "button"; b.className = "btn small"; b.textContent = "Entendido";
    b.onclick = async () => {
      const q = table === "account_setup_events" ? client.from(table).update({ read_at: new Date().toISOString() }).eq("user_id", row.user_id) : client.from(table).update({ read_at: new Date().toISOString() }).eq("id", row.id);
      const { error } = await q; if (error) { toast("No se pudo cerrar el aviso: " + error.message); return; }
      line.remove(); if (!box.children.length) box.hidden = true;
    };
    line.append(msg, b); box.append(line);
  }
  const loginText = r => `${displayName(r.email)} ingresó a la plataforma · ${new Date(r.created_at).toLocaleString("es-AR")}.`;
  const setupText = r => `${displayName(r.email)} creó su contraseña · ${new Date(r.created_at).toLocaleString("es-AR")}.`;
  async function startOwnerNotices() {
    try {
      const [s, l] = await Promise.all([
        client.from("account_setup_events").select("user_id,email,created_at").is("read_at", null).order("created_at", { ascending: false }),
        client.from("login_events").select("id,email,created_at").is("read_at", null).order("created_at", { ascending: false })
      ]);
      noticeBox().replaceChildren();
      (s.data || []).forEach(r => addNotice("account_setup_events", r, setupText(r)));
      (l.data || []).forEach(r => addNotice("login_events", r, loginText(r)));
      if (noticeChannel) await client.removeChannel(noticeChannel);
      noticeChannel = client.channel("gauss-notices-" + uid())
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "login_events" }, p => { if (String(p.new.email).toLowerCase() !== ownerEmail) addNotice("login_events", p.new, loginText(p.new)); })
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "account_setup_events" }, p => { if (String(p.new.email).toLowerCase() !== ownerEmail) addNotice("account_setup_events", p.new, setupText(p.new)); })
        .subscribe();
    } catch (e) { console.warn("Avisos de ingreso no disponibles", e); }
  }

  async function enter(user) {
    $("gate").hidden = true; $("app").hidden = false;
    $("userEmail").textContent = displayName(user.email); $("userAvatar").textContent = String(user.email || "EQ").slice(0, 2).toUpperCase();
    if (String(user.email || "").toLowerCase() === ownerEmail) startOwnerNotices();
    try { await ctx.onReady(user); } catch (e) { toast("No se pudo cargar: " + (e.message || e)); console.error(e); }
  }

  async function boot(opts) {
    ctx = opts; shellHtml(opts.active);
    if (!window.supabase || !cfg.supabaseUrl || !cfg.supabasePublishableKey || /PEGAR_/.test(cfg.supabaseUrl + cfg.supabasePublishableKey)) { showGate("Falta la configuración de Supabase (config.js)."); $("loginForm").querySelector("button").disabled = true; return; }
    client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabasePublishableKey);
    $("loginForm").onsubmit = async e => {
      e.preventDefault(); const b = e.currentTarget.querySelector("button"); b.disabled = true; $("loginError").textContent = ""; justLoggedIn = true;
      const { error } = await client.auth.signInWithPassword({ email: $("loginEmail").value.trim(), password: $("loginPassword").value });
      b.disabled = false;
      if (error) { justLoggedIn = false; $("loginError").textContent = "No se pudo ingresar. Revisá el correo y la contraseña, o usá “Crear o recuperar mi contraseña”."; }
    };
    $("signOutBtn").onclick = () => client.auth.signOut();
    client.auth.onAuthStateChange(async (event, s) => {
      session = s;
      if (!s) { activeToken = null; showGate(); if (ctx.onLogout) ctx.onLogout(); return; }
      if (activeToken === s.access_token) return;
      activeToken = s.access_token;
      if (event === "SIGNED_IN" && justLoggedIn) { justLoggedIn = false; await recordLoginNotice(s.user); }
      await enter(s.user);
    });
    const { data: { session: ex } } = await client.auth.getSession();
    if (ex) { if (activeToken !== ex.access_token) { session = ex; activeToken = ex.access_token; await enter(ex.user); } } else showGate();
  }

  /* Suscripción en vivo a cambios de tablas (con espera para agrupar eventos) */
  function live(name, tables, cb) {
    const run = debounce(cb, 400);
    let ch = client.channel(name + "-" + uid());
    tables.forEach(t => { ch = ch.on("postgres_changes", { event: "*", schema: "public", table: t }, run); });
    ch.subscribe();
    return ch;
  }

  /* Tabla ↔ lista en memoria: carga todo y envía solo las diferencias (altas, cambios y bajas) */
  function Store(table, o) {
    const pk = o.pk || "id", chunk = o.chunk || 200;
    let last = new Map();
    return {
      table,
      async load() {
        const out = []; let from = 0;
        for (;;) {
          let q = client.from(table).select("*");
          if (o.order) q = q.order(o.order, { ascending: true });
          q = q.order(pk, { ascending: true }).range(from, from + 999);
          const { data, error } = await q;
          if (error) throw new Error(`${table}: ${error.message}`);
          out.push(...(data || []));
          if (o.onProgress) o.onProgress(out.length);
          if (!data || data.length < 1000) break;
          from += 1000;
        }
        const objs = out.map(o.fromRow), key = o.objPk || pk;
        last = new Map(objs.map((x, i) => [String(x[key]), J(o.toRow(x, i))]));
        return objs;
      },
      reset(objs) { last = new Map(objs.map((x, i) => [String(x[o.objPk || pk]), J(o.toRow(x, i))])); },
      async push(objs) {
        const key = o.objPk || pk, cur = new Map(); objs.forEach((x, i) => cur.set(String(x[key]), o.toRow(x, i)));
        const up = [], del = [];
        cur.forEach((r, k) => { if (last.get(k) !== J(r)) up.push([k, r]); });
        last.forEach((_, k) => { if (!cur.has(k)) del.push(k); });
        for (let i = 0; i < up.length; i += chunk) {
          const part = up.slice(i, i + chunk);
          const { error } = await client.from(table).upsert(part.map(p => p[1]), { onConflict: pk });
          if (error) throw new Error(`${table}: ${error.message}`);
          part.forEach(([k, r]) => last.set(k, J(r)));
          if (o.onPush) o.onPush(Math.min(i + chunk, up.length), up.length);
        }
        for (let i = 0; i < del.length; i += chunk) {
          const part = del.slice(i, i + chunk);
          const { error } = await client.from(table).delete().in(pk, part);
          if (error) throw new Error(`${table}: ${error.message}`);
          part.forEach(k => last.delete(k));
        }
        return up.length + del.length;
      }
    };
  }
  async function getMeta(key) { const { data, error } = await client.from("risk_meta").select("value").eq("key", key).maybeSingle(); if (error) throw new Error(error.message); return data ? data.value : null; }
  async function setMeta(key, value) { const { error } = await client.from("risk_meta").upsert({ key, value }, { onConflict: "key" }); if (error) throw new Error(error.message); }

  window.Gauss = { cfg, $, esc, uid, toast, debounce, wait, boot, live, Store, getMeta, setMeta, displayName, get client() { return client; }, get user() { return session && session.user; } };
})();
