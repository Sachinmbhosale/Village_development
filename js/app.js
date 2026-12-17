/* Gram Panchayat portal: front-end only. State lives in localStorage (key gp_store_v1).
   Admin login is a client-side demo and is NOT secure. A real deployment needs a server. */
(function () {
  const KEY = "gp_store_v1";
  const ADMIN = { user: "admin", pass: "admin123" };
  let S = load();
  let session = sessionStorage.getItem("gp_admin") === "1";

  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) return s; } catch (e) {}
    return JSON.parse(JSON.stringify(SEED));
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { alert("Browser storage is full. Export a backup and remove large photos."); } }
  function log(a) { S.audit.unshift({ t: new Date().toLocaleString(), a }); S.audit = S.audit.slice(0, 200); }
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = n => n ? "₹" + Number(n).toLocaleString("en-IN") : "—";
  const nextId = a => a.reduce((m, x) => Math.max(m, x.id || 0), 0) + 1;
  const $ = id => document.getElementById(id);
  const val = id => ($(id) ? $(id).value.trim() : "");
  const grads = ["#1b5e3b,#4c9a6a", "#8a4b08,#e0a030", "#1f4e79,#5b9bd5", "#6a1b4d,#c25a9a", "#3d5a1b,#9ac24c", "#7a2e2e,#d17a5a"];
  const grad = i => `background:linear-gradient(135deg,${grads[i % grads.length]})`;
  // ---------- video / audio storage ----------
  // localStorage only holds ~5 MB, so MP4/MP3 files are kept in IndexedDB (much larger quota).
  // Events store only a reference: e.media = [{ key, kind: "video" | "audio", name }].
  const MAX_MEDIA_MB = 300;
  const MDB = {
    db: null,
    open() {
      return this.db ? Promise.resolve(this.db) : new Promise((ok, no) => {
        const r = indexedDB.open("gp_media", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("files", { autoIncrement: true });
        r.onsuccess = () => ok(this.db = r.result);
        r.onerror = () => no(r.error);
      });
    },
    run(mode, fn) {
      return this.open().then(db => new Promise((ok, no) => {
        const tx = db.transaction("files", mode), req = fn(tx.objectStore("files"));
        tx.oncomplete = () => ok(req.result); tx.onerror = () => no(tx.error); tx.onabort = () => no(tx.error);
      }));
    },
    put(blob) { return this.run("readwrite", s => s.add(blob)); },
    get(k) { return this.run("readonly", s => s.get(k)); },
    del(k) { return this.run("readwrite", s => s.delete(k)); },
    clear() { return this.run("readwrite", s => s.clear()); }
  };
  const mediaKind = f => {
    if (/^video\//.test(f.type) || /\.(mp4|m4v|webm|mov)$/i.test(f.name)) return "video";
    if (/^audio\//.test(f.type) || /\.(mp3|m4a|wav|ogg|aac)$/i.test(f.name)) return "audio";
    return null;
  };
  let mediaUrls = [];
  const mediaSlots = e => (e.media || []).map(m => `<div class="mb-2" data-media="${m.key}" data-kind="${m.kind}"><small class="text-muted">Loading ${esc(m.name)}…</small></div>`).join("");
  function fillMedia(root) {
    root.querySelectorAll("[data-media]").forEach(el => {
      MDB.get(+el.dataset.media).then(blob => {
        if (!blob) { el.innerHTML = "<small class='text-danger'>This file is not stored in this browser.</small>"; return; }
        const url = URL.createObjectURL(blob); mediaUrls.push(url);
        el.innerHTML = el.dataset.kind === "audio" ? `<audio controls class="w-100" src="${url}"></audio>` : `<video controls class="w-100 rounded" src="${url}"></video>`;
      }).catch(() => { el.innerHTML = "<small class='text-danger'>Could not load this file.</small>"; });
    });
  }
  // Resize an uploaded image so it fits in browser storage; returns a JPEG data URL.
  function resizeImage(file, maxW, cb) {
    const fr = new FileReader(), img = new Image();
    fr.onload = () => { img.onload = () => { const r = Math.min(1, maxW / img.width), c = document.createElement("canvas"); c.width = img.width * r; c.height = img.height * r; c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); cb(c.toDataURL("image/jpeg", 0.7)); }; img.src = fr.result; };
    fr.readAsDataURL(file);
  }
  const badge = s => {
    const m = { Completed: "success", "In Progress": "primary", Approved: "info", Proposed: "secondary", "Under Review": "warning", "On Hold": "dark", Rejected: "danger" };
    return `<span class="badge text-bg-${m[s] || "secondary"}">${esc(s)}</span>`;
  };

  // ---------- navigation ----------
  const NAV = [["home", "Home"], ["about", "About"], ["plan", "Development"], ["events", "Events"], ["gallery", "Gallery"],
    ["suggestions", "Suggestions"], ["complaints", "Complaints"], ["volunteers", "Volunteers"], ["chat", "Chat"], ["polls", "Polls"],
    ["schemes", "Schemes"], ["assistant", "Ask AI"], ["admin", "Admin"]];

  function route() {
    const r = (location.hash.replace("#/", "") || "home").split("?")[0];
    const fn = VIEWS[r] || VIEWS.home;
    $("navLinks").innerHTML = NAV.map(([k, l]) => `<li class="nav-item"><a class="nav-link ${k === r ? "active" : ""}" href="#/${k}">${l}</a></li>`).join("");
    $("brandName").textContent = S.village.name;
    $("app").innerHTML = fn();
    window.scrollTo(0, 0);
    if (AFTER[r]) AFTER[r]();
  }
  const AFTER = {};

  // ---------- views ----------
  const VIEWS = {};
  const pubEvents = () => S.events.filter(e => e.status === "approved" && e.visibility === "public");
  const today = () => new Date().toISOString().slice(0, 10);

  VIEWS.home = () => {
    const up = pubEvents().filter(e => e.date >= today()).sort((a, b) => a.date.localeCompare(b.date));
    const past = pubEvents().filter(e => e.date < today()).sort((a, b) => b.date.localeCompare(a.date));
    const slides = [S.village.name, S.village.gp, "Transparent Development", "Active Public Participation"];
    const done = S.projects.filter(p => p.status === "Completed").length;
    const banners = S.banners || [];
    // Admin-uploaded banner photos (Admin > Homepage) are shown without text.
    // With no photos, the original coloured slides with text are shown.
    const heroSlides = banners.length
      ? banners.map(b => `<div class="slide" style="background:url('${b}') center/cover no-repeat"></div>`)
      : slides.map((t, i) => `<div class="slide" style="${grad(i)}"><div><h2>${esc(t)}</h2><p class="lead mb-0">One Digital Platform • One Village • Better Planning</p></div></div>`);
    const many = heroSlides.length > 1;
    return `
    <div id="hero" class="carousel slide mb-4"><div class="carousel-inner">
      ${heroSlides.map((s, i) => `<div class="carousel-item ${i ? "" : "active"}">${s}</div>`).join("")}
    </div>
    ${many ? `<button class="carousel-control-prev" type="button" data-bs-target="#hero" data-bs-slide="prev"><span class="carousel-control-prev-icon"></span><span class="visually-hidden">Previous</span></button>
    <button class="carousel-control-next" type="button" data-bs-target="#hero" data-bs-slide="next"><span class="carousel-control-next-icon"></span><span class="visually-hidden">Next</span></button>
    <div class="carousel-indicators">${heroSlides.map((_, i) => `<button type="button" data-bs-target="#hero" data-bs-slide-to="${i}" class="${i ? "" : "active"}" aria-label="Slide ${i + 1}"></button>`).join("")}</div>` : ""}
    </div>
    <div class="row g-3 mb-4">
      ${[["Events recorded", pubEvents().length], ["Projects", S.projects.length], ["Completed", done], ["Open suggestions", S.suggestions.filter(s => !["Completed", "Not Accepted"].includes(s.status)).length]]
        .map(([l, n]) => `<div class="col-6 col-md-3"><div class="stat"><b>${n}</b>${l}</div></div>`).join("")}
    </div>
    <div class="row g-4">
      <div class="col-lg-8">
        <h2 class="sec">About the village</h2><p>${esc(S.village.intro)}</p>
        <h2 class="sec mt-4">Latest announcements</h2>
        ${S.announcements.slice(0, 4).map(a => `<div class="card card-gp mb-2"><div class="card-body py-2">
          ${a.important ? '<span class="badge text-bg-danger me-1">Important</span>' : ""}<b>${esc(a.title)}</b>
          <div class="small text-muted">${esc(a.date)} • ${esc(a.authority)}</div><div>${esc(a.body)}</div></div></div>`).join("")}
        <h2 class="sec mt-4">Recent events</h2>
        <div class="row g-2">${past.slice(0, 3).map(eventCard).join("") || "<p>No events yet.</p>"}</div>
      </div>
      <div class="col-lg-4">
        <h2 class="sec">Upcoming events</h2>
        ${up.map(e => `<div class="card card-gp mb-2"><div class="card-body py-2">${e.icon} <b>${esc(e.name)}</b><div class="small text-muted">${esc(e.date)} ${esc(e.time)} • ${esc(e.location)}</div></div></div>`).join("") || "<p>No upcoming events.</p>"}
        <h2 class="sec mt-4">Quick links</h2>
        <div class="d-grid gap-2">
          <a class="btn btn-success" href="#/suggestions">Submit a suggestion</a>
          <a class="btn btn-outline-success" href="#/complaints">Register a complaint</a>
          <a class="btn btn-outline-success" href="#/assistant">Ask Village AI</a>
          <a class="btn btn-outline-success" href="#/gallery">Open gallery</a>
        </div>
        <p class="small text-muted mt-3">${esc(S.village.contact)}</p>
      </div>
    </div>`;
  };

  VIEWS.about = () => `
    <h2 class="sec">About ${esc(S.village.name)}</h2>
    <p>${esc(S.village.intro)}</p><h5>History</h5><p>${esc(S.village.history)}</p>
    <div class="row g-3 mb-3">${S.village.stats.map(([l, v]) => `<div class="col-6 col-md-3"><div class="stat"><b>${esc(v)}</b>${esc(l)}</div></div>`).join("")}</div>
    <h5>Public places and facilities</h5>
    <ul class="list-inline">${S.village.places.map(p => `<li class="list-inline-item badge text-bg-light border p-2 mb-1"><i class="bi bi-geo-alt-fill text-success"></i> ${esc(p)}</li>`).join("")}</ul>
    <div class="ratio ratio-16x9 mt-3"><iframe loading="lazy" title="Village map" src="https://www.openstreetmap.org/export/embed.html?bbox=73.7,18.4,74.0,18.6&layer=mapnik"></iframe></div>
    <p class="small text-muted mt-1">Placeholder map area. Replace the bbox in app.js with the village's coordinates.</p>
    <h5 class="mt-3">Contact</h5><p>${esc(S.village.contact)}</p>`;

  VIEWS.plan = () => {
    const years = [...new Set(S.projects.map(p => p.year))].sort().reverse();
    const y = window._planYear || years[0];
    const list = S.projects.filter(p => p.year === y);
    return `<h2 class="sec">Year-wise Development Plan</h2>
    <div class="d-flex gap-2 mb-3 flex-wrap">${years.map(a => `<button class="btn btn-sm ${a === y ? "btn-success" : "btn-outline-success"}" onclick="GP.year('${a}')">${a}</button>`).join("")}</div>
    <div class="alert alert-info py-2 small">Proposed or under-review work is not formally approved. Budget figures are shown only where verified and authorised.</div>
    <div class="table-responsive"><table class="table table-sm bg-white align-middle"><thead class="table-success"><tr>
      <th>Project</th><th>Category</th><th>Location</th><th>Department</th><th>Status</th><th>Start</th><th>Expected end</th><th>Actual end</th><th>Proposed</th><th>Approved</th><th>Spent</th></tr></thead>
      <tbody>${list.map(p => `<tr><td><b>${esc(p.title)}</b><div class="small text-muted">${esc(p.desc)}</div></td><td>${esc(p.category)}</td><td>${esc(p.location)}</td><td>${esc(p.dept)}</td>
        <td>${badge(p.status)}</td><td>${esc(p.start || "—")}</td><td>${esc(p.end || "—")}</td><td>${esc(p.actual || "—")}</td><td>${money(p.proposed)}</td><td>${money(p.approved)}</td><td>${money(p.spent)}</td></tr>`).join("")}</tbody></table></div>
    <p><b>Totals ${esc(y)}:</b> Approved ${money(list.reduce((s, p) => s + +p.approved, 0))} • Spent ${money(list.reduce((s, p) => s + +p.spent, 0))}</p>
    <p class="small text-muted">Before / progress / completion photographs are added by admin from the Admin page (attached to the related event).</p>`;
  };

  function eventCard(e) {
    return `<div class="col-md-6 col-lg-4"><div class="card card-gp h-100"><div class="card-body">
      <div class="fs-3">${e.icon || "📅"}</div><h6 class="mb-0">${esc(e.name)}</h6>
      <span class="badge text-bg-success">${esc(e.category)}</span>
      <div class="small text-muted">${esc(e.date)} ${esc(e.time)} • ${esc(e.location)}</div>
      <div class="small">${esc(e.desc)}</div>
      <button class="btn btn-sm btn-link p-0" onclick="GP.event(${e.id})">Details</button></div></div></div>`;
  }
  const CATS = ["Gram Panchayat", "Festival & Culture", "Sports", "Education", "Social Activity", "Tree Plantation & Cleanliness", "National Day", "Private / Family"];
  VIEWS.events = () => {
    const q = (window._evQ || "").toLowerCase(), c = window._evCat || "";
    const list = pubEvents().filter(e => (!c || e.category === c) && (!q || (e.name + e.desc + e.organizer + e.date).toLowerCase().includes(q))).sort((a, b) => b.date.localeCompare(a.date));
    return `<h2 class="sec">Village &amp; Gram Panchayat Events</h2>
    <div class="row g-2 mb-3"><div class="col-md-5"><input id="evq" class="form-control" placeholder="Search events" value="${esc(window._evQ || "")}" oninput="GP.evFilter()"></div>
    <div class="col-md-4"><select id="evc" class="form-select" onchange="GP.evFilter()"><option value="">All categories</option>${CATS.map(x => `<option ${x === c ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></div></div>
    <div class="row g-3" id="evlist">${list.map(eventCard).join("") || "<p>No events match.</p>"}</div>
    <p class="small text-muted mt-3">Private and family events appear only after admin approval and with organiser permission.</p>`;
  };

  VIEWS.gallery = () => {
    const q = (window._gq || "").toLowerCase();
    const items = [];
    pubEvents().forEach((e, i) => {
      const hit = (e.name + e.category + e.desc + e.date).toLowerCase().includes(q);
      if (!hit) return;
      (e.photos || []).forEach(ph => items.push({ e, ph, i }));
      (e.media || []).forEach(m => items.push({ e, m, i }));
      if (!(e.photos || []).length && !(e.media || []).length) items.push({ e, ph: null, i });
    });
    return `<h2 class="sec">Photo &amp; Video Gallery</h2>
    <input id="gq" class="form-control mb-3" placeholder="Search by event, year (e.g. 2025) or keyword" value="${esc(window._gq || "")}" oninput="GP.gFilter()">
    <div class="row g-3" id="glist">${items.map((it, k) => `<div class="col-6 col-md-3"><div class="tile" style="${it.ph ? `background:url('${it.ph}') center/cover` : grad(it.i)}" onclick="GP.photo(${it.e.id},${k})">
      ${it.ph ? "" : it.m ? (it.m.kind === "audio" ? '<i class="bi bi-music-note-beamed"></i>' : '<i class="bi bi-play-circle-fill"></i>') : it.e.icon}<small class="mt-1 bg-dark bg-opacity-50 rounded">${esc(it.e.name)} (${esc(it.e.date.slice(0, 4))})</small></div></div>`).join("") || "<p>Nothing found.</p>"}</div>
    <p class="small text-muted mt-2">Only authorised admins upload media. Private-event media is never shown here.</p>`;
  };

  VIEWS.suggestions = () => {
    const list = S.suggestions.filter(s => s.visibility === "public" && s.status !== "Rejected");
    return `<h2 class="sec">Suggestions &amp; Public Participation</h2>
    <div class="row g-4"><div class="col-lg-5"><div class="card card-gp"><div class="card-body">
      <h5>Submit a suggestion</h5>
      <input id="s_by" class="form-control mb-2" placeholder="Your name (optional)">
      <input id="s_title" class="form-control mb-2" placeholder="Title">
      <select id="s_cat" class="form-select mb-2">${["Roads and transport", "Water supply", "Drainage and sanitation", "Street lighting", "Education", "Healthcare", "Environment", "Employment", "Sports and recreation", "Other"].map(c => `<option>${c}</option>`).join("")}</select>
      <textarea id="s_desc" class="form-control mb-2" rows="3" placeholder="Describe your idea"></textarea>
      <select id="s_vis" class="form-select mb-2"><option value="public">Public (needs admin approval to show)</option><option value="private">Private to administration</option></select>
      <button class="btn btn-success" onclick="GP.addSuggestion()">Submit</button>
      <p class="small text-muted mt-2">Flow: Submitted → Under Review → Accepted for Consideration / Not Accepted → Planned → In Progress → Completed. Acceptance for consideration is not formal approval or funding.</p>
    </div></div></div>
    <div class="col-lg-7">${list.map(s => `<div class="card card-gp mb-2"><div class="card-body">
      <div class="d-flex justify-content-between"><b>${esc(s.title)}</b>${badge(s.status)}</div>
      <div class="small text-muted">${esc(s.category)} • by ${esc(s.by || "Anonymous")}</div><div>${esc(s.desc)}</div>
      ${s.response ? `<div class="alert alert-success py-1 my-1 small"><b>Official response:</b> ${esc(s.response)}</div>` : ""}
      <button class="btn btn-sm btn-outline-success" onclick="GP.like(${s.id})"><i class="bi bi-hand-thumbs-up"></i> Support (${s.likes})</button>
      <div class="mt-2">${s.comments.map(c => `<div class="small border-start ps-2 mb-1"><b>${esc(c.by)}:</b> ${esc(c.text)}</div>`).join("")}</div>
      <div class="input-group input-group-sm mt-1"><input id="c_${s.id}" class="form-control" placeholder="Add a comment"><button class="btn btn-outline-secondary" onclick="GP.comment(${s.id})">Post</button></div>
    </div></div>`).join("") || "<p>No public suggestions yet.</p>"}</div></div>`;
  };

  VIEWS.complaints = () => `<h2 class="sec">Complaints</h2>
    <div class="row g-4"><div class="col-lg-5"><div class="card card-gp"><div class="card-body">
      <h5>Register a complaint</h5>
      <input id="c_by" class="form-control mb-2" placeholder="Your name">
      <select id="c_cat" class="form-select mb-2">${["Roads", "Water supply", "Drainage", "Garbage", "Streetlight", "Public facility", "Other"].map(c => `<option>${c}</option>`).join("")}</select>
      <input id="c_loc" class="form-control mb-2" placeholder="Location (ward / landmark)">
      <textarea id="c_desc" class="form-control mb-2" rows="3" placeholder="Describe the problem"></textarea>
      <button class="btn btn-success" onclick="GP.addComplaint()">Submit</button>
      <div class="alert alert-warning py-1 mt-3 small mb-0">For emergencies call the official emergency numbers. This portal does not replace statutory grievance channels.</div>
    </div></div></div>
    <div class="col-lg-7"><div class="card card-gp"><div class="card-body"><h5>Track a complaint</h5>
      <div class="input-group mb-2"><input id="c_ref" class="form-control" placeholder="Reference number e.g. C-1"><button class="btn btn-outline-success" onclick="GP.track()">Track</button></div>
      <div id="c_result"></div></div></div></div></div>`;

  VIEWS.volunteers = () => `<h2 class="sec">Volunteers &amp; Contributions</h2>
    <div class="row g-4"><div class="col-lg-5"><div class="card card-gp"><div class="card-body"><h5>Volunteer for an event</h5>
      <input id="v_name" class="form-control mb-2" placeholder="Your name">
      <select id="v_ev" class="form-select mb-2">${S.events.filter(e => e.status === "approved").map(e => `<option value="${e.id}">${esc(e.name)} (${esc(e.date)})</option>`).join("")}</select>
      <input id="v_how" class="form-control mb-2" placeholder="How can you help? (time, materials, skills)">
      <div class="form-check mb-2"><input class="form-check-input" type="checkbox" id="v_consent"><label class="form-check-label small" for="v_consent">I agree to my name being shown as a volunteer.</label></div>
      <button class="btn btn-success" onclick="GP.addVolunteer()">Register</button></div></div></div>
    <div class="col-lg-7"><h5>Event-wise contributions</h5>
      ${S.events.filter(e => e.status === "approved" && e.visibility === "public").map(e => {
        const vs = S.volunteers.filter(v => v.ev == e.id && v.consent);
        return `<div class="card card-gp mb-2"><div class="card-body py-2"><b>${esc(e.name)}</b><div class="small">Organiser: ${esc(e.organizer)} • Supporters: ${esc(e.supporters || "—")}</div>
        ${(e.contrib || []).map(c => `<div class="small">• ${esc(c.who)} — ${esc(c.type)}: ${esc(c.detail)}</div>`).join("")}
        ${vs.length ? `<div class="small">Volunteers: ${vs.map(v => esc(v.name)).join(", ")}</div>` : ""}</div></div>`;
      }).join("")}</div></div>`;

  VIEWS.chat = () => {
    const ch = window._ch || "general";
    const msgs = S.messages[ch] || [];
    return `<h2 class="sec">Chat &amp; Discussion</h2>
    <div class="row g-3"><div class="col-md-3"><div class="list-group">
      <button class="list-group-item list-group-item-action ${ch === "general" ? "active" : ""}" onclick="GP.channel('general')">Public forum</button>
      ${pubEvents().map(e => `<button class="list-group-item list-group-item-action ${ch === "e" + e.id ? "active" : ""}" onclick="GP.channel('e${e.id}')">${e.icon} ${esc(e.name)}</button>`).join("")}
      <button class="list-group-item list-group-item-action ${ch === "admin" ? "active" : ""}" onclick="GP.channel('admin')">✉️ Message the admin</button></div></div>
    <div class="col-md-9">
      ${ch === "admin" ? `<div class="alert alert-secondary py-1 small">Messages here go to administrators only. They are not shown to other visitors.</div>` : ""}
      <div class="chat-box" id="chatbox">${ch === "admin" ? (S.inbox || []).filter(m => m.mine).map(msgHtml(ch)).join("") : msgs.map(msgHtml(ch)).join("") || "<small class='text-muted'>No messages yet.</small>"}</div>
      <div class="input-group mt-2"><input id="ch_name" class="form-control" style="max-width:150px" placeholder="Name"><input id="ch_text" class="form-control" placeholder="Write a message" onkeydown="if(event.key==='Enter')GP.send()"><button class="btn btn-success" onclick="GP.send()">Send</button></div>
      <p class="small text-muted mt-2">Community rules: be respectful, no abuse, no personal data. Use Report to flag content for moderators.</p></div></div>`;
  };
  const msgHtml = ch => (m, i) => `<div class="msg ${m.me ? "me" : ""}"><b>${esc(m.by)}</b> <span class="small text-muted">${esc(m.t)}</span><br>${esc(m.text)}
    ${ch !== "admin" && !m.admin ? `<a href="#" class="small text-danger ms-2" onclick="GP.report('${ch}',${i});return false">Report</a>` : ""}${m.reported ? ' <span class="badge text-bg-warning">reported</span>' : ""}</div>`;

  VIEWS.polls = () => `<h2 class="sec">Polls &amp; Surveys</h2>
    <div class="alert alert-info py-2 small">Polls collect feedback only. They do not replace Gram Sabha procedures or official resolutions.</div>
    ${S.polls.map(p => {
      const tot = p.votes.reduce((a, b) => a + b, 0), voted = localStorage.getItem("gp_voted_" + p.id);
      return `<div class="card card-gp mb-3"><div class="card-body"><h5>${esc(p.q)} ${p.open ? "" : '<span class="badge text-bg-secondary">Closed</span>'}</h5>
      ${p.options.map((o, i) => `<div class="mb-2">${p.open && !voted ? `<button class="btn btn-outline-success btn-sm" onclick="GP.vote(${p.id},${i})">${esc(o)}</button>` : esc(o)}
        ${!p.open || voted ? `<div class="d-flex align-items-center gap-2"><div class="bar" style="width:${tot ? p.votes[i] / tot * 100 : 0}%;min-width:2px"></div><small>${p.votes[i]} (${tot ? Math.round(p.votes[i] / tot * 100) : 0}%)</small></div>` : ""}</div>`).join("")}
      ${voted ? '<small class="text-muted">Thanks for voting.</small>' : ""}</div></div>`;
    }).join("") || "<p>No polls.</p>"}`;

  VIEWS.schemes = () => `<h2 class="sec">Government Schemes &amp; Useful Information</h2>
    ${S.schemes.map(s => `<div class="card card-gp mb-2"><div class="card-body"><h5>${esc(s.name)}</h5><p class="mb-1">${esc(s.desc)}</p>
      <div class="small"><b>Eligibility:</b> ${esc(s.eligibility)}<br><b>Documents:</b> ${esc(s.docs)}<br><b>Last updated:</b> ${esc(s.updated)}</div>
      <a href="${/^https:\/\//.test(s.url) ? esc(s.url) : "#"}" target="_blank" rel="noopener noreferrer">Official website</a></div></div>`).join("")}
    <p class="small text-muted">The portal does not guarantee eligibility, approval or benefits.</p>`;

  VIEWS.assistant = () => `<h2 class="sec">Ask My Village AI</h2>
    <div class="alert alert-secondary py-2 small">This assistant searches only the information published on this site. It does not invent decisions, budgets or statuses.</div>
    <div class="chat-box" id="aibox"><div class="msg">Namaste! Try: “completed projects”, “next event”, “events last year”, “how to submit a suggestion”, “tree plantation photos”.</div></div>
    <div class="input-group mt-2"><input id="ai_q" class="form-control" placeholder="Ask a question" onkeydown="if(event.key==='Enter')GP.ask()"><button class="btn btn-success" onclick="GP.ask()">Ask</button></div>`;

  // ---------- admin ----------
  VIEWS.admin = () => {
    if (!session) return `<h2 class="sec">Admin Login</h2><div class="card card-gp" style="max-width:360px"><div class="card-body">
      <input id="a_u" class="form-control mb-2" placeholder="Username"><input id="a_p" type="password" class="form-control mb-2" placeholder="Password" onkeydown="if(event.key==='Enter')GP.login()">
      <button class="btn btn-success" onclick="GP.login()">Login</button>
      <p class="small text-muted mt-2 mb-0">Demo: admin / admin123. Client-side only, not secure.</p></div></div>`;
    const tab = window._tab || "dash";
    const tabs = [["dash", "Dashboard"], ["sug", "Suggestions"], ["cmp", "Complaints"], ["ev", "Events"], ["prj", "Projects"], ["ann", "Announcements"], ["poll", "Polls"], ["mod", "Moderation"], ["rep", "Reports"], ["home", "Homepage"], ["sys", "Backup & Audit"]];
    return `<div class="d-flex justify-content-between"><h2 class="sec">Administration</h2><button class="btn btn-sm btn-outline-danger align-self-start" onclick="GP.logout()">Logout</button></div>
    <ul class="nav nav-pills mb-3 flex-wrap">${tabs.map(([k, l]) => `<li class="nav-item"><a class="nav-link ${k === tab ? "active bg-success" : "text-success"}" href="#" onclick="GP.tab('${k}');return false">${l}</a></li>`).join("")}</ul>
    ${ADM[tab]()}`;
  };
  const stOpts = (arr, cur) => arr.map(x => `<option ${x === cur ? "selected" : ""}>${x}</option>`).join("");
  const SUG_ST = ["Submitted", "Under Review", "Accepted for Consideration", "Not Accepted", "Planned", "In Progress", "Completed", "Rejected"];
  const CMP_ST = ["Submitted", "Under Review", "Assigned", "Action in Progress", "Resolved", "Closed", "Referred", "Not Accepted"];
  const PRJ_ST = ["Proposed", "Under Review", "Approved", "In Progress", "Completed", "On Hold", "Rejected"];
  const ADM = {
    dash: () => `<div class="row g-3">${[
      ["Total events", S.events.length], ["Upcoming", S.events.filter(e => e.date >= today()).length], ["Events awaiting approval", S.events.filter(e => e.status !== "approved").length],
      ["Projects in progress", S.projects.filter(p => p.status === "In Progress").length], ["Suggestions to review", S.suggestions.filter(s => ["Submitted", "Under Review"].includes(s.status)).length],
      ["Complaints to review", S.complaints.filter(c => ["Submitted", "Under Review"].includes(c.status)).length], ["Volunteers", S.volunteers.length], ["Reported messages", reported().length]]
      .map(([l, n]) => `<div class="col-6 col-md-3"><div class="stat"><b>${n}</b>${l}</div></div>`).join("")}</div>
      <h5 class="mt-4">Messages from citizens</h5>${(S.inbox || []).map(m => `<div class="small border-bottom py-1"><b>${esc(m.by)}</b> ${esc(m.t)}: ${esc(m.text)}</div>`).join("") || "<small>None</small>"}`,
    sug: () => S.suggestions.map(s => `<div class="card card-gp mb-2"><div class="card-body py-2"><b>${esc(s.title)}</b> <span class="small text-muted">(${esc(s.visibility)}, by ${esc(s.by || "Anonymous")})</span><div class="small">${esc(s.desc)}</div>
      <div class="row g-2 mt-1"><div class="col-md-4"><select class="form-select form-select-sm" onchange="GP.setSug(${s.id},this.value)">${stOpts(SUG_ST, s.status)}</select></div>
      <div class="col-md-8"><input class="form-control form-control-sm" placeholder="Official response (press Enter)" value="${esc(s.response)}" onkeydown="if(event.key==='Enter')GP.respond(${s.id},this.value)"></div></div></div></div>`).join("") || "<p>None</p>",
    cmp: () => S.complaints.map(c => `<div class="card card-gp mb-2"><div class="card-body py-2"><b>${esc(c.ref)}</b> ${esc(c.category)} • ${esc(c.location)} • ${esc(c.by)}<div class="small">${esc(c.desc)}</div>
      <div class="row g-2 mt-1"><div class="col-md-3"><select class="form-select form-select-sm" onchange="GP.setCmp('${c.ref}',this.value)">${stOpts(CMP_ST, c.status)}</select></div>
      <div class="col-md-9"><input class="form-control form-control-sm" placeholder="Add update / action taken (Enter)" onkeydown="if(event.key==='Enter'){GP.noteCmp('${c.ref}',this.value);this.value=''}"></div></div></div></div>`).join("") || "<p>None</p>",
    ev: () => `<div class="card card-gp mb-3"><div class="card-body"><h5>Add event</h5><div class="row g-2">
      <div class="col-md-4"><input id="n_name" class="form-control" placeholder="Name"></div>
      <div class="col-md-4"><select id="n_cat" class="form-select">${CATS.map(c => `<option>${c}</option>`).join("")}</select></div>
      <div class="col-md-2"><input id="n_date" type="date" class="form-control"></div><div class="col-md-2"><input id="n_time" type="time" class="form-control"></div>
      <div class="col-md-4"><input id="n_loc" class="form-control" placeholder="Location"></div><div class="col-md-4"><input id="n_org" class="form-control" placeholder="Organiser"></div>
      <div class="col-md-4"><input id="n_sup" class="form-control" placeholder="Supporters (with consent)"></div>
      <div class="col-md-8"><input id="n_desc" class="form-control" placeholder="Description"></div>
      <div class="col-md-2"><select id="n_vis" class="form-select"><option value="public">Public</option><option value="restricted">Restricted</option></select></div>
      <div class="col-md-2"><input id="n_ico" class="form-control" placeholder="Emoji" value="📅"></div>
      <div class="col-12"><button class="btn btn-success" onclick="GP.addEvent()">Add</button></div></div></div></div>
      ${S.events.map(e => `<div class="card card-gp mb-2"><div class="card-body py-2 d-flex flex-wrap justify-content-between align-items-center gap-2"><span>${e.icon} <b>${esc(e.name)}</b> ${esc(e.date)} <span class="badge text-bg-${e.status === "approved" ? "success" : "warning"}">${esc(e.status)}</span> <span class="badge text-bg-light border">${esc(e.visibility)}</span></span>
      <span><label class="btn btn-sm btn-outline-secondary mb-0">Add photo<input type="file" accept="image/*" hidden onchange="GP.photoUpload(${e.id},this)"></label>
      <label class="btn btn-sm btn-outline-secondary mb-0">Add video / audio<input type="file" accept="video/*,audio/*,.mp4,.mp3,.m4a,.mov,.webm,.wav" hidden onchange="GP.mediaUpload(${e.id},this)"></label>
      <button class="btn btn-sm btn-outline-success" onclick="GP.toggleEv(${e.id})">${e.status === "approved" ? "Unpublish" : "Approve"}</button>
      <button class="btn btn-sm btn-outline-danger" onclick="GP.delEv(${e.id})">Delete</button></span>
      ${(e.photos || []).length || (e.media || []).length ? `<div class="w-100 small text-muted">${(e.photos || []).length} photo(s)${(e.media || []).map((m, i) => ` • ${m.kind === "audio" ? "🎵" : "🎬"} ${esc(m.name)} <a href="#" class="text-danger" onclick="GP.delMedia(${e.id},${i});return false">remove</a>`).join("")}</div>` : ""}</div></div>`).join("")}`,
    home: () => `<div class="card card-gp mb-3"><div class="card-body"><h5>Homepage banner photos</h5>
      <p class="small text-muted mb-2">These photos rotate in the large banner at the top of the Home page (every 3.5 seconds). Add at least 2 photos for the slideshow to change. With no photos, the coloured slides are shown. Wide (landscape) photos look best.</p>
      <label class="btn btn-success mb-0">Upload banner photos<input type="file" accept="image/*" multiple hidden onchange="GP.bannerUpload(this)"></label></div></div>
      <div class="row g-3">${(S.banners || []).map((b, i) => `<div class="col-6 col-md-3"><div class="tile" style="background:url('${b}') center/cover"></div>
        <button class="btn btn-sm btn-outline-danger mt-1 w-100" onclick="GP.delBanner(${i})">Remove</button></div>`).join("") || "<p>No banner photos yet.</p>"}</div>`,
    prj: () => `<div class="card card-gp mb-3"><div class="card-body"><h5>Add project</h5><div class="row g-2">
      <div class="col-md-4"><input id="p_title" class="form-control" placeholder="Title"></div><div class="col-md-2"><input id="p_year" class="form-control" placeholder="2026-27"></div>
      <div class="col-md-3"><input id="p_cat" class="form-control" placeholder="Category"></div><div class="col-md-3"><input id="p_loc" class="form-control" placeholder="Location"></div>
      <div class="col-md-3"><input id="p_dept" class="form-control" placeholder="Department / committee"></div>
      <div class="col-md-3"><input id="p_prop" type="number" class="form-control" placeholder="Proposed budget"></div><div class="col-md-3"><input id="p_appr" type="number" class="form-control" placeholder="Approved budget"></div>
      <div class="col-md-3"><input id="p_spent" type="number" class="form-control" placeholder="Spent"></div>
      <div class="col-md-4"><input id="p_start" type="date" class="form-control"></div><div class="col-md-4"><input id="p_end" type="date" class="form-control"></div>
      <div class="col-md-4"><input id="p_desc" class="form-control" placeholder="Description"></div>
      <div class="col-12"><button class="btn btn-success" onclick="GP.addProject()">Add</button></div></div></div></div>
      ${S.projects.map(p => `<div class="card card-gp mb-2"><div class="card-body py-2 d-flex flex-wrap justify-content-between gap-2"><span><b>${esc(p.title)}</b> (${esc(p.year)})</span>
      <span class="d-flex gap-2"><select class="form-select form-select-sm" onchange="GP.setPrj(${p.id},this.value)">${stOpts(PRJ_ST, p.status)}</select><button class="btn btn-sm btn-outline-danger" onclick="GP.delPrj(${p.id})">Delete</button></span></div></div>`).join("")}`,
    ann: () => `<div class="card card-gp mb-3"><div class="card-body"><h5>Publish announcement</h5>
      <input id="a_title" class="form-control mb-2" placeholder="Title"><textarea id="a_body" class="form-control mb-2" placeholder="Details"></textarea>
      <input id="a_auth" class="form-control mb-2" placeholder="Issuing authority" value="Gram Panchayat">
      <div class="form-check mb-2"><input type="checkbox" class="form-check-input" id="a_imp"><label class="form-check-label" for="a_imp">Important</label></div>
      <button class="btn btn-success" onclick="GP.addAnn()">Publish</button></div></div>
      ${S.announcements.map(a => `<div class="small border-bottom py-1">${esc(a.date)} <b>${esc(a.title)}</b> <a href="#" class="text-danger" onclick="GP.delAnn(${a.id});return false">delete</a></div>`).join("")}`,
    poll: () => `<div class="card card-gp mb-3"><div class="card-body"><h5>Create poll</h5>
      <input id="pl_q" class="form-control mb-2" placeholder="Question"><input id="pl_o" class="form-control mb-2" placeholder="Options separated by commas">
      <button class="btn btn-success" onclick="GP.addPoll()">Create</button></div></div>
      ${S.polls.map(p => `<div class="small border-bottom py-1">${esc(p.q)} — ${p.open ? "open" : "closed"} <a href="#" onclick="GP.togglePoll(${p.id});return false">${p.open ? "close" : "reopen"}</a></div>`).join("")}`,
    mod: () => `<h5>Reported messages</h5>${reported().map(r => `<div class="small border-bottom py-1">[${esc(r.ch)}] <b>${esc(r.m.by)}</b>: ${esc(r.m.text)}
      <a href="#" onclick="GP.delMsg('${r.ch}',${r.i});return false" class="text-danger">remove</a> <a href="#" onclick="GP.clearReport('${r.ch}',${r.i});return false">dismiss</a></div>`).join("") || "<p>None</p>"}`,
    rep: () => `<p class="small text-muted">Reports show data held in this browser. Generated ${new Date().toLocaleString()}.</p>
      <div class="d-flex flex-wrap gap-2 mb-3">${[["events", "Year-wise events"], ["projects", "Project status and budget"], ["suggestions", "Suggestions"], ["complaints", "Complaints"], ["volunteers", "Volunteers"]]
        .map(([k, l]) => `<button class="btn btn-outline-success btn-sm" onclick="GP.csv('${k}')">Download CSV: ${l}</button>`).join("")}
      <button class="btn btn-success btn-sm" onclick="window.print()">Print / Save as PDF</button></div>
      <h5>Project summary</h5><table class="table table-sm bg-white"><thead><tr><th>Year</th><th>Projects</th><th>Completed</th><th>Pending</th><th>Approved</th><th>Spent</th></tr></thead><tbody>
      ${[...new Set(S.projects.map(p => p.year))].sort().map(y => { const l = S.projects.filter(p => p.year === y); return `<tr><td>${y}</td><td>${l.length}</td><td>${l.filter(p => p.status === "Completed").length}</td><td>${l.filter(p => !["Completed", "Rejected"].includes(p.status)).length}</td><td>${money(l.reduce((s, p) => s + +p.approved, 0))}</td><td>${money(l.reduce((s, p) => s + +p.spent, 0))}</td></tr>`; }).join("")}</tbody></table>`,
    sys: () => `<div class="d-flex flex-wrap gap-2 mb-3"><button class="btn btn-outline-success btn-sm" onclick="GP.backup()">Download backup (JSON)</button>
      <label class="btn btn-outline-secondary btn-sm mb-0">Restore backup<input type="file" accept=".json" hidden onchange="GP.restore(this)"></label>
      <button class="btn btn-outline-danger btn-sm" onclick="GP.reset()">Reset to sample data</button></div>
      <h5>Audit history</h5>${S.audit.map(a => `<div class="small border-bottom py-1">${esc(a.t)} — ${esc(a.a)}</div>`).join("") || "<small>No entries</small>"}`
  };
  function reported() { const out = []; Object.keys(S.messages).forEach(ch => S.messages[ch].forEach((m, i) => m.reported && out.push({ ch, m, i }))); return out; }

  // ---------- actions ----------
  const GP = window.GP = {
    year(y) { window._planYear = y; route(); },
    evFilter() { window._evQ = val("evq"); window._evCat = val("evc"); const f = $("evq"); route(); const n = $("evq"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); },
    gFilter() { window._gq = val("gq"); route(); const n = $("gq"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); },
    event(id) {
      const e = S.events.find(x => x.id === id);
      $("viewerTitle").textContent = e.name;
      $("viewerBody").innerHTML = `<p><span class="badge text-bg-success">${esc(e.category)}</span> ${esc(e.date)} ${esc(e.time)} • ${esc(e.location)}</p><p>${esc(e.desc)}</p>
        <p><b>Organiser:</b> ${esc(e.organizer)}<br><b>Supporters:</b> ${esc(e.supporters || "—")}</p>
        ${(e.photos || []).map(p => `<img src="${p}" class="img-fluid mb-2 rounded">`).join("")}
        ${mediaSlots(e)}
        <a href="#/chat" data-bs-dismiss="modal" onclick="window._ch='e${e.id}'">Join event discussion</a>`;
      fillMedia($("viewerBody"));
      bootstrap.Modal.getOrCreateInstance($("viewer")).show();
    },
    photo(id, k) {
      const e = S.events.find(x => x.id === id);
      const hasAny = (e.photos || []).length || (e.media || []).length;
      $("viewerTitle").textContent = e.name + " (" + e.date + ")";
      $("viewerBody").innerHTML = (hasAny ? (e.photos || []).map(p => `<img src="${p}" class="img-fluid mb-2 rounded">`).join("") + mediaSlots(e) : `<div class="tile" style="${grad(id)};height:260px;font-size:5rem">${e.icon}</div>`) + `<p class="mt-2">${esc(e.desc)}</p>`;
      fillMedia($("viewerBody"));
      bootstrap.Modal.getOrCreateInstance($("viewer")).show();
    },
    addSuggestion() {
      if (!val("s_title") || !val("s_desc")) return alert("Title and description are required.");
      const pub = val("s_vis") === "public";
      S.suggestions.push({ id: nextId(S.suggestions), title: val("s_title"), category: val("s_cat"), desc: val("s_desc"), by: val("s_by"), visibility: val("s_vis"), status: "Submitted", likes: 0, comments: [], response: "" });
      log("Suggestion submitted"); save(); alert("Submitted. " + (pub ? "It will appear publicly after review." : "")); route();
    },
    like(id) { if (localStorage.getItem("gp_like_" + id)) return alert("You already supported this."); S.suggestions.find(s => s.id === id).likes++; localStorage.setItem("gp_like_" + id, 1); save(); route(); },
    comment(id) { const t = val("c_" + id); if (!t) return; S.suggestions.find(s => s.id === id).comments.push({ by: "Citizen", text: t }); save(); route(); },
    addComplaint() {
      if (!val("c_desc") || !val("c_loc")) return alert("Location and description are required.");
      const ref = "C-" + (S.complaints.length + 1);
      S.complaints.push({ ref, by: val("c_by") || "Anonymous", category: val("c_cat"), location: val("c_loc"), desc: val("c_desc"), status: "Submitted", history: [{ t: new Date().toLocaleString(), s: "Submitted", n: "Complaint registered" }] });
      log("Complaint " + ref); save(); alert("Your reference number is " + ref); route();
    },
    track() {
      const c = S.complaints.find(x => x.ref.toLowerCase() === val("c_ref").toLowerCase());
      $("c_result").innerHTML = c ? `<b>${esc(c.ref)}</b> ${badge(c.status)}<div class="small">${esc(c.category)} • ${esc(c.location)}</div>${c.history.map(h => `<div class="small border-start ps-2 my-1">${esc(h.t)} — <b>${esc(h.s)}</b> ${esc(h.n)}</div>`).join("")}` : "<span class='text-danger'>Not found.</span>";
    },
    addVolunteer() {
      if (!val("v_name")) return alert("Name is required.");
      S.volunteers.push({ name: val("v_name"), ev: +val("v_ev"), how: val("v_how"), consent: $("v_consent").checked, t: new Date().toLocaleString() });
      log("Volunteer registered"); save(); alert("Thank you for volunteering!"); route();
    },
    channel(c) { window._ch = c; route(); },
    send() {
      const t = val("ch_text"); if (!t) return;
      const ch = window._ch || "general", m = { by: val("ch_name") || "Citizen", text: t.slice(0, 500), t: new Date().toLocaleString(), me: true };
      if (ch === "admin") { (S.inbox = S.inbox || []).push({ ...m, mine: true }); } else { (S.messages[ch] = S.messages[ch] || []).push(m); }
      save(); route(); const b = $("chatbox"); b.scrollTop = b.scrollHeight;
    },
    report(ch, i) { S.messages[ch][i].reported = true; save(); route(); },
    vote(id, i) { S.polls.find(p => p.id === id).votes[i]++; localStorage.setItem("gp_voted_" + id, 1); save(); route(); },
    // AI assistant: keyword search over published data only
    ask() {
      const q = val("ai_q"); if (!q) return; const ql = q.toLowerCase();
      let a = "";
      const link = (h, t) => `<a href="#/${h}">${t}</a>`;
      if (/submit.*suggest|suggest.*how|how.*suggest/.test(ql)) a = `Go to ${link("suggestions", "Suggestions")}, fill title, category and description, then submit. Status updates appear on the same page.`;
      else if (/complain/.test(ql)) a = `Use ${link("complaints", "Complaints")} to register and note your reference number (e.g. C-1). Enter it under Track to see updates.`;
      else if (/complet/.test(ql)) { const l = S.projects.filter(p => p.status === "Completed"); a = l.length ? "Completed projects:<br>" + l.map(p => `• ${esc(p.title)} (${esc(p.year)}) — spent ${money(p.spent)}`).join("<br>") + `<br>${link("plan", "See development plan")}` : "No projects are marked completed."; }
      else if (/pending|ongoing|progress|planned/.test(ql)) { const l = S.projects.filter(p => !["Completed", "Rejected"].includes(p.status)); a = "Pending / ongoing projects:<br>" + l.map(p => `• ${esc(p.title)} — ${esc(p.status)} (${esc(p.year)})`).join("<br>"); }
      else if (/next|upcoming/.test(ql)) { const e = pubEvents().filter(x => x.date >= today()).sort((x, y) => x.date.localeCompare(y.date))[0]; a = e ? `Next published event: <b>${esc(e.name)}</b> on ${esc(e.date)} at ${esc(e.time)}, ${esc(e.location)}.` : "No upcoming published event."; }
      else if (/last year/.test(ql)) { const y = String(new Date().getFullYear() - 1); const l = pubEvents().filter(e => e.date.startsWith(y)); a = l.length ? `Events in ${y}:<br>` + l.map(e => `• ${esc(e.name)} (${esc(e.date)})`).join("<br>") : `No published events found for ${y}.`; }
      else if (/scheme|yojana|mgnrega|awas/.test(ql)) a = "Published schemes:<br>" + S.schemes.map(s => `• ${esc(s.name)}`).join("<br>") + `<br>${link("schemes", "Open schemes")}`;
      else {
        const words = ql.split(/\W+/).filter(w => w.length > 2);
        const hits = [];
        pubEvents().forEach(e => { const s = words.filter(w => (e.name + e.category + e.desc + e.date).toLowerCase().includes(w)).length; if (s) hits.push([s, `Event: ${esc(e.name)} (${esc(e.date)}) — ${link("events", "events")} / ${link("gallery", "photos")}`]); });
        S.projects.forEach(p => { const s = words.filter(w => (p.title + p.category + p.desc + p.location).toLowerCase().includes(w)).length; if (s) hits.push([s, `Project: ${esc(p.title)} — ${esc(p.status)} (${esc(p.year)})`]); });
        S.announcements.forEach(n => { const s = words.filter(w => (n.title + n.body).toLowerCase().includes(w)).length; if (s) hits.push([s, `Notice: ${esc(n.title)} (${esc(n.date)})`]); });
        hits.sort((x, y) => y[0] - x[0]);
        a = hits.length ? "I found:<br>" + hits.slice(0, 6).map(h => "• " + h[1]).join("<br>") : "I could not find this in the published information. Please contact the Gram Panchayat office.";
      }
      const b = $("aibox"); b.innerHTML += `<div class="msg me">${esc(q)}</div><div class="msg">${a}</div>`; $("ai_q").value = ""; b.scrollTop = b.scrollHeight;
    },
    // admin
    login() { if (val("a_u") === ADMIN.user && val("a_p") === ADMIN.pass) { session = true; sessionStorage.setItem("gp_admin", "1"); log("Admin login"); save(); route(); } else alert("Wrong credentials."); },
    logout() { session = false; sessionStorage.removeItem("gp_admin"); route(); },
    tab(t) { window._tab = t; route(); },
    setSug(id, s) { S.suggestions.find(x => x.id === id).status = s; log(`Suggestion ${id} → ${s}`); save(); },
    respond(id, t) { S.suggestions.find(x => x.id === id).response = t; log("Response on suggestion " + id); save(); alert("Saved"); },
    setCmp(ref, s) { const c = S.complaints.find(x => x.ref === ref); c.status = s; c.history.push({ t: new Date().toLocaleString(), s, n: "" }); log(`Complaint ${ref} → ${s}`); save(); },
    noteCmp(ref, n) { if (!n) return; const c = S.complaints.find(x => x.ref === ref); c.history.push({ t: new Date().toLocaleString(), s: c.status, n }); save(); alert("Update added"); },
    addEvent() {
      if (!val("n_name") || !val("n_date")) return alert("Name and date are required.");
      S.events.push({ id: nextId(S.events), name: val("n_name"), category: val("n_cat"), date: val("n_date"), time: val("n_time"), location: val("n_loc"), organizer: val("n_org"), supporters: val("n_sup"), desc: val("n_desc"), visibility: val("n_vis"), status: "approved", icon: val("n_ico") || "📅", contrib: [] });
      log("Event added: " + val("n_name")); save(); route();
    },
    toggleEv(id) { const e = S.events.find(x => x.id === id); e.status = e.status === "approved" ? "pending" : "approved"; log(`Event ${id} ${e.status}`); save(); route(); },
    mediaUpload(id, inp) {
      const f = inp.files[0]; inp.value = ""; if (!f) return;
      const kind = mediaKind(f);
      if (!kind) return alert("Please choose a video (MP4, MOV, WEBM) or audio (MP3, M4A, WAV) file.");
      if (f.size > MAX_MEDIA_MB * 1024 * 1024) return alert(`This file is ${(f.size / 1048576).toFixed(0)} MB. The limit is ${MAX_MEDIA_MB} MB. Please compress or trim it.`);
      MDB.put(f).then(key => {
        const e = S.events.find(x => x.id === id);
        (e.media = e.media || []).push({ key, kind, name: f.name });
        log(`${kind === "audio" ? "Audio" : "Video"} added to event ${id}: ${f.name}`); save(); route();
        alert((kind === "audio" ? "Audio" : "Video") + " added.");
      }).catch(err => alert("Could not save the file. The browser may be out of storage space.\n" + ((err && err.message) || "")));
    },
    delMedia(id, i) {
      if (!confirm("Remove this file?")) return;
      const e = S.events.find(x => x.id === id), m = e.media.splice(i, 1)[0];
      MDB.del(m.key).catch(() => {}); log("Media removed from event " + id); save(); route();
    },
    bannerUpload(inp) {
      const files = [...inp.files].filter(f => /^image\//.test(f.type)); inp.value = ""; if (!files.length) return;
      let left = files.length;
      files.forEach(f => resizeImage(f, 1400, url => {
        (S.banners = S.banners || []).push(url);
        if (--left === 0) { log(`Homepage banner: ${files.length} photo(s) added`); save(); route(); alert("Banner photo(s) added. Open Home to see them."); }
      }));
    },
    delBanner(i) { if (!confirm("Remove this banner photo?")) return; S.banners.splice(i, 1); log("Homepage banner removed"); save(); route(); },
    delEv(id) { if (!confirm("Delete this event?")) return; (S.events.find(x => x.id === id).media || []).forEach(m => MDB.del(m.key).catch(() => {})); S.events = S.events.filter(x => x.id !== id); log("Event deleted " + id); save(); route(); },
    photoUpload(id, inp) {
      const f = inp.files[0]; if (!f) return;
      const img = new Image(), fr = new FileReader();
      fr.onload = () => { img.onload = () => { const r = Math.min(1, 800 / img.width), c = document.createElement("canvas"); c.width = img.width * r; c.height = img.height * r; c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        const e = S.events.find(x => x.id === id); (e.photos = e.photos || []).push(c.toDataURL("image/jpeg", 0.7)); log("Photo added to event " + id); save(); alert("Photo added"); }; img.src = fr.result; };
      fr.readAsDataURL(f);
    },
    addProject() {
      if (!val("p_title") || !val("p_year")) return alert("Title and year are required.");
      S.projects.push({ id: nextId(S.projects), year: val("p_year"), title: val("p_title"), category: val("p_cat"), location: val("p_loc"), dept: val("p_dept"), status: "Proposed", start: val("p_start"), end: val("p_end"), actual: "", proposed: +val("p_prop") || 0, approved: +val("p_appr") || 0, spent: +val("p_spent") || 0, desc: val("p_desc") });
      log("Project added: " + val("p_title")); save(); route();
    },
    setPrj(id, s) { const p = S.projects.find(x => x.id === id); p.status = s; if (s === "Completed" && !p.actual) p.actual = today(); log(`Project ${id} → ${s}`); save(); },
    delPrj(id) { if (!confirm("Delete this project?")) return; S.projects = S.projects.filter(x => x.id !== id); log("Project deleted " + id); save(); route(); },
    addAnn() { if (!val("a_title")) return; S.announcements.unshift({ id: nextId(S.announcements), date: today(), title: val("a_title"), body: val("a_body"), authority: val("a_auth"), important: $("a_imp").checked }); log("Announcement published"); save(); route(); },
    delAnn(id) { S.announcements = S.announcements.filter(a => a.id !== id); save(); route(); },
    addPoll() { const o = val("pl_o").split(",").map(x => x.trim()).filter(Boolean); if (!val("pl_q") || o.length < 2) return alert("Question and 2+ options needed."); S.polls.push({ id: nextId(S.polls), q: val("pl_q"), options: o, votes: o.map(() => 0), open: true }); log("Poll created"); save(); route(); },
    togglePoll(id) { const p = S.polls.find(x => x.id === id); p.open = !p.open; save(); route(); },
    delMsg(ch, i) { S.messages[ch].splice(i, 1); log("Message removed"); save(); route(); },
    clearReport(ch, i) { delete S.messages[ch][i].reported; save(); route(); },
    csv(k) {
      const rows = S[k]; if (!rows.length) return alert("No data.");
      const cols = Object.keys(rows[0]).filter(c => typeof rows[0][c] !== "object");
      const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const txt = [cols.join(","), ...rows.map(r => cols.map(c => q(r[c])).join(","))].join("\n");
      dl(k + "_report.csv", txt, "text/csv");
    },
    backup() { dl("gram_panchayat_backup.json", JSON.stringify(S), "application/json"); log("Backup downloaded"); save(); },
    restore(inp) { const f = inp.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { const d = JSON.parse(r.result); if (!d.village || !d.events) throw 0; S = d; log("Backup restored"); save(); route(); } catch (e) { alert("Invalid backup file."); } }; r.readAsText(f); },
    reset() { if (!confirm("Erase all local data and restore sample data?")) return; localStorage.clear(); MDB.clear().catch(() => {}); S = JSON.parse(JSON.stringify(SEED)); route(); }
  };
  function dl(name, text, type) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }

  // Stop playback and free memory when the viewer closes.
  $("viewer").addEventListener("hidden.bs.modal", () => { $("viewerBody").innerHTML = ""; mediaUrls.forEach(u => URL.revokeObjectURL(u)); mediaUrls = []; });
  // Start the banner slideshow every time Home is shown. Bootstrap's data-bs-ride only
  // auto-starts on the first page load, not when the router re-renders the page.
  AFTER.home = () => {
    const h = $("hero"); if (!h || h.querySelectorAll(".carousel-item").length < 2) return;
    new bootstrap.Carousel(h, { interval: 3500, ride: "carousel", pause: false, wrap: true }).cycle();
  };

  window.addEventListener("hashchange", route);
  route();
})();
