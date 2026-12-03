"use strict";

const $ = (sel, root = document) => root.querySelector(sel);
const CATEGORIES = ["Social", "Gaming", "Streaming", "Ads", "Analytics", "Tracking", "News", "Cloud", "Outros"];
const COLORS = ["#22d3ee", "#3b82f6", "#8b5cf6", "#ec4899", "#f59e0b", "#22c55e", "#ef4444", "#6366f1", "#64748b"];
const NAV = {
  dashboard: ["Painel de Controle", "Visão geral da rede em tempo real"],
  usuarios: ["Usuários", "Perfis e aparelhos vinculados"],
  dominios: ["Domínios", "Lista de bloqueio por categoria"],
  atividade: ["Monitoramento", "Consultas e aparelhos na rede"],
  configuracoes: ["Configurações", "Ajustes do servidor e relatórios"]
};

const state = { data: null, search: "", lastBlocked: null, detailUser: null };
let csrfToken = null;

/* ------------------------------------------------------------------ util */

function esc(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function initials(name) {
  return String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

function fmt(value) {
  return new Intl.NumberFormat("pt-BR").format(Number(value) || 0);
}

function timeAgo(ts) {
  if (!ts) return "—";
  const diff = Math.max(0, Math.floor(Date.now() / 1000 - ts));
  if (diff < 60) return "agora";
  if (diff < 3600) return "há " + Math.floor(diff / 60) + " min";
  if (diff < 86400) return "há " + Math.floor(diff / 3600) + " h";
  return new Date(ts * 1000).toLocaleDateString("pt-BR");
}

function clock(ts) {
  return new Date(ts * 1000).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function toast(title, message, isError) {
  const box = document.createElement("div");
  box.className = "toast" + (isError ? " error" : "");
  box.innerHTML = "<strong>" + esc(title) + "</strong>" + (message ? "<small>" + esc(message) + "</small>" : "");
  $("#toasts").appendChild(box);
  setTimeout(() => box.remove(), 4200);
}

async function api(path, options) {
  const method = (options && options.method) || "GET";
  if (method !== "GET" && !csrfToken) {
    const sessionResponse = await fetch("/api/session");
    if (!sessionResponse.ok) { window.location.assign("/login"); throw new Error("Sessao expirada"); }
    csrfToken = (await sessionResponse.json()).csrf;
  }
  const res = await fetch(path, {
    ...(options || {}),
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(method !== "GET" ? { "X-CSRF-Token": csrfToken } : {}) }
  });
  if (res.status === 401) { window.location.assign("/login"); throw new Error("Sessao expirada"); }
  let payload = {};
  try { payload = await res.json(); } catch (err) { payload = {}; }
  if (!res.ok) throw new Error(payload.error || "Falha na operação");
  return payload;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (err) {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
  toast("Link copiado!", text);
}

/* ------------------------------------------------------------------ dados */

async function refresh(showError) {
  try {
    const data = await api("/api/overview");
    state.data = data;
    render();

    if (data.settings.notifications && state.lastBlocked !== null && data.today.blocked > state.lastBlocked) {
      const diff = data.today.blocked - state.lastBlocked;
      toast("Bloqueio ativo", diff + " consulta(s) bloqueada(s) agora");
    }
    state.lastBlocked = data.today.blocked;
  } catch (err) {
    $("#foot-dot").classList.add("off");
    $("#foot-label").textContent = "Painel desconectado";
    if (showError) toast("Sem conexão", err.message, true);
  }
}

function render() {
  const data = state.data;
  if (!data) return;
  $("#foot-dot").classList.remove("off");
  $("#foot-label").textContent = data.status.dns_running ? "DNS ativo · porta " + data.status.dns_port : "Painel ativo (DNS parado)";

  $("#kpi-users").textContent = fmt(data.active_users);
  $("#kpi-users-sub").textContent = data.users.length + " perfil(is) · " + data.device_count + " aparelho(s) na última hora";
  $("#kpi-traffic").textContent = fmt(data.today.total);
  $("#kpi-traffic-sub").textContent = fmt(data.today.blocked) + " bloqueadas hoje";
  $("#kpi-blocked").textContent = fmt(data.blocked_domains);
  $("#kpi-blocked-sub").textContent = "de " + data.domains.length + " domínios monitorados";
  $("#kpi-status").textContent = data.status.dns_running ? "Online" : "Painel";
  $("#kpi-status-sub").textContent = data.status.dns_running
    ? "DNS na porta " + data.status.dns_port
    : "DNS não iniciado";

  $("#chart-traffic").innerHTML = areaChart(data.traffic);
  $("#chart-categories").innerHTML = donut(data.categories);

  renderUsers(data);
  renderDomains(data);
  renderSchedules(data);
  renderActivity(data);
  renderDevices(data);
  renderSettings(data);
}

/* ------------------------------------------------------------------ gráficos */

function areaChart(traffic) {
  const totals = traffic.total || [];
  const blocked = traffic.blocked || [];
  const labels = traffic.labels || [];
  const width = 760;
  const height = 240;
  const pad = { l: 38, r: 14, t: 14, b: 26 };
  const max = Math.max(10, ...totals, ...blocked);
  const stepX = (width - pad.l - pad.r) / Math.max(1, totals.length - 1);
  const X = (i) => pad.l + i * stepX;
  const Y = (v) => pad.t + (height - pad.t - pad.b) * (1 - v / max);
  const line = (arr) => arr.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + "," + Y(v).toFixed(1)).join(" ");
  const area = line(totals) + " L" + X(totals.length - 1).toFixed(1) + "," + (height - pad.b) + " L" + pad.l + "," + (height - pad.b) + " Z";

  let grid = "";
  for (let i = 0; i <= 4; i += 1) {
    const value = Math.round((max / 4) * i);
    const y = Y(value);
    grid += '<line x1="' + pad.l + '" y1="' + y + '" x2="' + (width - pad.r) + '" y2="' + y + '" class="grid-line"/>';
    grid += '<text x="' + (pad.l - 8) + '" y="' + (y + 4) + '" class="axis" text-anchor="end">' + fmt(value) + "</text>";
  }

  let ticks = "";
  labels.forEach((label, i) => {
    if (i % 4 === 0) {
      ticks += '<text x="' + X(i) + '" y="' + (height - 8) + '" class="axis" text-anchor="middle">' + esc(label) + "</text>";
    }
  });

  return (
    '<svg viewBox="0 0 ' + width + " " + height + '">' +
      '<defs><linearGradient id="fill-total" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0%" stop-color="#22d3ee" stop-opacity="0.32"/>' +
        '<stop offset="100%" stop-color="#22d3ee" stop-opacity="0"/>' +
      "</linearGradient></defs>" +
      grid + ticks +
      '<path d="' + area + '" fill="url(#fill-total)"/>' +
      '<path d="' + line(totals) + '" fill="none" stroke="#22d3ee" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="' + line(blocked) + '" fill="none" stroke="#8b5cf6" stroke-width="1.7" stroke-dasharray="4 4"/>' +
    "</svg>" +
    '<div class="legend-inline"><span><i style="background:#22d3ee"></i>Consultas</span>' +
    '<span><i style="background:#8b5cf6"></i>Bloqueadas</span></div>'
  );
}

function donut(categories) {
  const items = (categories || []).slice(0, 6);
  const total = items.reduce((sum, item) => sum + item.value, 0);
  if (!total) {
    return '<div class="empty"><strong>Sem consultas hoje</strong>Aponte os aparelhos para este DNS para começar.</div>';
  }
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  const rings = items.map((item, index) => {
    const length = (item.value / total) * circumference;
    const ring = '<circle r="' + radius + '" cx="80" cy="80" fill="none" stroke="' + COLORS[index % COLORS.length] +
      '" stroke-width="20" stroke-dasharray="' + length + " " + (circumference - length) +
      '" stroke-dashoffset="' + (-offset) + '" transform="rotate(-90 80 80)"/>';
    offset += length;
    return ring;
  }).join("");
  const legend = items.map((item, index) =>
    '<li><span class="swatch" style="background:' + COLORS[index % COLORS.length] + '"></span>' +
    esc(item.name) + "<b>" + fmt(item.value) + "</b></li>"
  ).join("");
  return '<div class="donut-wrap"><svg viewBox="0 0 160 160">' + rings + '</svg><ul class="legend">' + legend + "</ul></div>";
}

/* ------------------------------------------------------------------ listas */

function renderUsers(data) {
  const query = state.search.trim().toLowerCase();
  const users = data.users.filter((user) =>
    !query || user.name.toLowerCase().includes(query) || (user.email || "").toLowerCase().includes(query)
  );
  $("#users-sub").textContent = data.users.length + " perfil(is) · " + data.active_users + " ativo(s)";
  if (!users.length) {
    $("#users-list").innerHTML = '<div class="empty"><strong>Nenhum usuário encontrado</strong>Adicione um perfil para acompanhar o tráfego por aparelho.</div>';
    return;
  }
  $("#users-list").innerHTML = users.map((user) =>
    '<div class="row">' +
      '<div class="avatar">' + esc(initials(user.name)) + "</div>" +
      '<div class="row-main">' +
        '<div class="row-title">' + esc(user.name) +
          ' <span class="badge ' + (user.active ? "ok" : "off") + '">' + (user.active ? "Online" : "Offline") + "</span></div>" +
        '<div class="row-sub">' + esc(user.email || "sem e-mail") + " · " + user.devices + " aparelho(s) · " +
          fmt(user.traffic) + " consultas · " + timeAgo(user.last_seen) + "</div>" +
      "</div>" +
      '<div class="row-actions">' +
        '<button class="icon-btn" data-copy="' + esc(user.link) + '" title="Copiar link de acesso">' + icon("copy") + "</button>" +
        '<button class="icon-btn" data-user="' + user.id + '" title="Detalhes">' + icon("eye") + "</button>" +
        '<button class="icon-btn" data-toggle="' + user.id + '" data-active="' + user.active + '" title="Ativar ou desativar">' + icon("power") + "</button>" +
        '<button class="icon-btn danger" data-del-user="' + user.id + '" title="Remover usuário">' + icon("trash") + "</button>" +
      "</div>" +
    "</div>"
  ).join("");
}

function renderDomains(data) {
  if (!data.domains.length) {
    $("#domains-list").innerHTML = '<div class="empty"><strong>Nenhum domínio cadastrado</strong>Adicione um domínio para bloquear.</div>';
    return;
  }
  $("#domains-list").innerHTML = data.domains.map((domain) => {
    const color = COLORS[CATEGORIES.indexOf(domain.category) % COLORS.length] || COLORS[8];
    return (
      '<div class="row">' +
        '<span class="badge" style="background:' + color + '22;color:' + color + '">' + esc(domain.category) + "</span>" +
        '<div class="row-main">' +
          '<div class="row-title mono">' + esc(domain.domain) + "</div>" +
          '<div class="row-sub">' + fmt(domain.requests) + " consultas hoje · " + (domain.blocked ? "bloqueado" : "liberado") + "</div>" +
        "</div>" +
        '<span class="badge ' + (domain.blocked ? "block" : "allow") + '">' + (domain.blocked ? "Bloqueado" : "Liberado") + "</span>" +
        '<label class="switch"><input type="checkbox" data-domain="' + domain.id + '"' + (domain.blocked ? " checked" : "") + '><span></span></label>' +
        '<button class="icon-btn danger" data-del-domain="' + domain.id + '" title="Remover domínio">' + icon("trash") + "</button>" +
      "</div>"
    );
  }).join("");
}

function renderActivity(data) {
  const detailed = data.settings.detailed_logs;
  const rows = detailed ? data.recent : data.recent.filter((row) => row.blocked);
  $("#activity-note").textContent = detailed ? "tempo real" : "somente bloqueios";
  if (!rows.length) {
    $("#activity-list").innerHTML = '<div class="empty"><strong>Nada por aqui ainda</strong>As consultas aparecem aqui conforme os aparelhos navegam.</div>';
    return;
  }
  $("#activity-list").innerHTML = rows.map((row) =>
    '<div class="row">' +
      '<span class="badge ' + (row.blocked ? "block" : "allow") + '">' + (row.blocked ? "bloqueado" : "permitido") + "</span>" +
      '<div class="row-main">' +
        '<div class="row-title mono">' + esc(row.domain) + "</div>" +
        '<div class="row-sub">' + esc(row.ip) + " · " + esc(row.category) + " · " + esc(row.qtype) + "</div>" +
      "</div>" +
      '<span class="row-sub">' + clock(row.ts) + "</span>" +
    "</div>"
  ).join("");
}

function renderDevices(data) {
  if (!data.devices.length) {
    $("#devices-list").innerHTML = '<div class="empty"><strong>Nenhum aparelho ainda</strong>Configure este PC como DNS na rede.</div>';
    return;
  }
  $("#devices-list").innerHTML = data.devices.slice(0, 10).map((device) => {
    const owner = data.users.find((user) => user.id === device.user_id);
    return (
      '<div class="row">' +
        '<span class="avatar">' + icon("monitor") + "</span>" +
        '<div class="row-main">' +
          '<div class="row-title mono">' + esc(device.name || device.ip) + "</div>" +
          '<div class="row-sub">' + esc(device.ip) + " · " + esc(owner ? owner.name : "sem usuário vinculado") + " · " + timeAgo(device.last_seen) + "</div>" +
        "</div>" +
        '<button class="btn" data-rename-device="' + esc(device.ip) + '">Renomear</button>' +
      "</div>"
    );
  }).join("");
}

function renderSettings(data) {
  document.querySelectorAll("[data-setting]").forEach((input) => {
    input.checked = Boolean(data.settings[input.dataset.setting]);
  });
  const status = data.status;
  $("#status-detail").textContent = status.dns_running
    ? "porta " + status.dns_port + " · upstream " + status.upstreams.join(", ")
    : "DNS não iniciado";
  const badge = $("#status-badge");
  badge.textContent = status.dns_running ? "Online" : "Parado";
  badge.className = "badge " + (status.dns_running ? "ok" : "block");
}

/* ------------------------------------------------------------------ ícones */

const ICONS = {
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
  power: '<path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>'
};

function icon(name) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    (ICONS[name] || "") + "</svg>";
}

/* ------------------------------------------------------------------ modais */

function openModal(id) {
  closeModals();
  const modal = document.getElementById(id);
  if (modal) modal.classList.remove("hidden");
}

function closeModals() {
  document.querySelectorAll(".overlay").forEach((overlay) => overlay.classList.add("hidden"));
}

function openDetail(userId) {
  const data = state.data;
  if (!data) return;
  const user = data.users.find((item) => item.id === userId);
  if (!user) return;
  state.detailUser = userId;
  const devices = data.devices.filter((device) => device.user_id === userId);
  const deviceItems = devices.length
    ? '<ul class="mini-list">' + devices.map((device) =>
        "<li><span class=\"mono\">" + esc(device.ip) + "</span><small>" + timeAgo(device.last_seen) + "</small>" +
        '<button class="icon-btn danger" data-unlink="' + esc(device.ip) + '" title="Desvincular">' + icon("x") + "</button></li>"
      ).join("") + "</ul>"
    : '<p class="muted small">Nenhum aparelho vinculado ainda.</p>';

  $("#detail-body").innerHTML =
    '<div class="detail-head">' +
      '<div class="avatar big">' + esc(initials(user.name)) + "</div>" +
      "<div><h4>" + esc(user.name) + "</h4><p>" + esc(user.email || "sem e-mail") + "</p></div>" +
      '<span class="badge ' + (user.active ? "ok" : "off") + '">' + (user.active ? "Online" : "Offline") + "</span>" +
    "</div>" +
    '<div class="detail-stats">' +
      "<div><strong>" + fmt(user.traffic) + "</strong><small>consultas</small></div>" +
      "<div><strong>" + user.devices + "</strong><small>aparelhos</small></div>" +
      "<div><strong>" + timeAgo(user.last_seen) + "</strong><small>último acesso</small></div>" +
    "</div>" +
    '<label class="field">Link de acesso' +
      '<div class="copy-row"><input readonly value="' + esc(user.link) + '">' +
      '<button class="btn" data-copy="' + esc(user.link) + '">' + icon("copy") + "</button></div>" +
    "</label>" +
    '<div class="field"><span>Aparelhos vinculados</span>' + deviceItems + "</div>" +
    '<label class="field">Vincular aparelho por IP' +
      '<div class="copy-row"><input id="assign-ip" list="device-ips" placeholder="192.168.0.101">' +
      '<button class="btn primary" id="btn-assign">Vincular</button></div>' +
      '<datalist id="device-ips">' + data.devices.map((device) => '<option value="' + esc(device.ip) + '">').join("") + "</datalist>" +
    "</label>";

  openModal("modal-detail");
}

/* ------------------------------------------------------------------ ações */

document.addEventListener("click", async (event) => {
  if (event.target.classList && event.target.classList.contains("overlay")) {
    closeModals();
    return;
  }

  const open = event.target.closest("[data-open]");
  if (open) {
    openModal(open.dataset.open);
    return;
  }

  if (event.target.closest("[data-close]")) {
    closeModals();
    return;
  }

  const nav = event.target.closest(".nav-item");
  if (nav) {
    document.querySelectorAll(".nav-item").forEach((item) => item.classList.remove("active"));
    nav.classList.add("active");
    const info = NAV[nav.dataset.target] || NAV.dashboard;
    $("#page-title").textContent = info[0];
    $("#page-sub").textContent = info[1];
    const section = document.getElementById(nav.dataset.target);
    if (section) section.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  const copy = event.target.closest("[data-copy]");
  if (copy) {
    copyText(copy.dataset.copy);
    return;
  }

  const detail = event.target.closest("[data-user]");
  if (detail) {
    openDetail(Number(detail.dataset.user));
    return;
  }

  const toggle = event.target.closest("[data-toggle]");
  if (toggle) {
    const active = toggle.dataset.active !== "true";
    try {
      await api("/api/users/" + toggle.dataset.toggle, { method: "PATCH", body: JSON.stringify({ active }) });
      toast(active ? "Acesso ativado" : "Acesso desativado", "Status atualizado.");
      await refresh();
    } catch (err) {
      toast("Não foi possível alterar", err.message, true);
    }
    return;
  }

  const removeUser = event.target.closest("[data-del-user]");
  if (removeUser) {
    if (!window.confirm("Remover este usuário? Os aparelhos voltam a ficar sem vínculo.")) return;
    try {
      await api("/api/users/" + removeUser.dataset.delUser, { method: "DELETE" });
      closeModals();
      toast("Usuário removido", "O perfil saiu do sistema.");
      await refresh();
    } catch (err) {
      toast("Não foi possível remover", err.message, true);
    }
    return;
  }

  const removeDomain = event.target.closest("[data-del-domain]");
  if (removeDomain) {
    if (!window.confirm("Remover este domínio da lista?")) return;
    try {
      await api("/api/domains/" + removeDomain.dataset.delDomain, { method: "DELETE" });
      toast("Domínio removido", "A regra de bloqueio foi apagada.");
      await refresh();
    } catch (err) {
      toast("Não foi possível remover", err.message, true);
    }
    return;
  }

  const unlink = event.target.closest("[data-unlink]");
  if (unlink && state.detailUser) {
    try {
      await api("/api/users/" + state.detailUser + "/devices/" + encodeURIComponent(unlink.dataset.unlink), { method: "DELETE" });
      await refresh();
      openDetail(state.detailUser);
    } catch (err) {
      toast("Não foi possível desvincular", err.message, true);
    }
    return;
  }

  if (event.target.closest("#btn-assign") && state.detailUser) {
    const input = $("#assign-ip");
    const ip = input ? input.value.trim() : "";
    if (!ip) {
      toast("Informe o IP", "Ex.: 192.168.0.101", true);
      return;
    }
    try {
      await api("/api/users/" + state.detailUser + "/devices", { method: "POST", body: JSON.stringify({ ip }) });
      toast("Aparelho vinculado", ip + " agora pertence a este usuário.");
      await refresh();
      openDetail(state.detailUser);
    } catch (err) {
      toast("Não foi possível vincular", err.message, true);
    }
    return;
  }

  if (event.target.closest("#btn-refresh")) {
    await refresh(true);
    toast("Painel atualizado");
  }
});

document.addEventListener("change", async (event) => {
  const setting = event.target.closest("[data-setting]");
  if (setting) {
    try {
      await api("/api/settings", { method: "PATCH", body: JSON.stringify({ [setting.dataset.setting]: setting.checked }) });
      await refresh();
    } catch (err) {
      toast("Não foi possível salvar", err.message, true);
    }
    return;
  }

  const domain = event.target.closest("[data-domain]");
  if (domain) {
    try {
      await api("/api/domains/" + domain.dataset.domain, { method: "PATCH", body: JSON.stringify({ blocked: domain.checked }) });
      toast(domain.checked ? "Domínio bloqueado" : "Domínio liberado");
      await refresh();
    } catch (err) {
      toast("Não foi possível alterar", err.message, true);
    }
  }
});

$("#form-user").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const name = form.elements.name.value.trim();
  const email = form.elements.email.value.trim();
  if (!name) {
    toast("Informe o nome", "O nome identifica o perfil no painel.", true);
    return;
  }
  try {
    await api("/api/users", { method: "POST", body: JSON.stringify({ name, email }) });
    form.reset();
    closeModals();
    toast("Usuário criado!", name + " entrou no painel.");
    await refresh();
  } catch (err) {
    toast("Não foi possível criar", err.message, true);
  }
});

$("#form-domain").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const domain = form.elements.domain.value.trim();
  const category = form.elements.category.value;
  try {
    await api("/api/domains", { method: "POST", body: JSON.stringify({ domain, category }) });
    form.reset();
    closeModals();
    toast("Domínio bloqueado", domain + " já está na lista.");
    await refresh();
  } catch (err) {
    toast("Domínio inválido", err.message, true);
  }
});

$("#search-users").addEventListener("input", (event) => {
  state.search = event.target.value;
  if (state.data) renderUsers(state.data);
});

/* ------------------------------------------------------------------ início */

$("#domain-category").innerHTML = CATEGORIES.map((category) => '<option value="' + category + '">' + category + "</option>").join("");

refresh(true);
setInterval(() => { if (!document.hidden) refresh(false); }, 3000);

document.getElementById("btn-logout")?.addEventListener("click", async () => {
  await api("/api/logout", { method: "POST", body: "{}" });
  window.location.assign("/login");
});

document.getElementById("form-diagnostic")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const output = document.getElementById("diag-result");
  output.textContent = "Testando...";
  try {
    const result = await api("/api/diagnostics/ping", {
      method: "POST",
      body: JSON.stringify({
        target: document.getElementById("diag-ip").value.trim(),
        authorized: document.getElementById("diag-authorized").checked
      })
    });
    output.textContent = (result.reachable ? "Acessivel: " : "Sem resposta: ") + result.target + "\n" +
      (result.output || result.message || "");
  } catch (error) { output.textContent = error.message; }
});

document.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-rename-device]");
  if (!button) return;
  const name = prompt("Novo nome do aparelho (ate 80 caracteres):");
  if (name === null) return;
  try {
    await api("/api/devices/rename", {
      method: "POST",
      body: JSON.stringify({ ip: button.dataset.renameDevice, name: name.trim() })
    });
    await refresh();
    toast("Aparelho renomeado");
  } catch (error) { toast("Erro", error.message, true); }
});

document.getElementById("form-password")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const current = form.elements.current.value;
  const next = form.elements.new.value;
  if (next !== form.elements.confirm.value) {
    toast("As novas senhas nao coincidem", "", true);
    return;
  }
  try {
    await api("/api/password", { method: "POST", body: JSON.stringify({ current, new: next }) });
    form.reset();
    window.location.assign("/login");
  } catch (error) { toast("Nao foi possivel trocar a senha", error.message, true); }
});
document.getElementById("btn-audit")?.addEventListener("click", async () => {
  const list = document.getElementById("audit-list");
  try {
    const result = await api("/api/audit");
    list.textContent = "";
    for (const item of result.rows) {
      const row = document.createElement("div");
      row.className = "row";
      row.textContent = new Date(item.ts * 1000).toLocaleString("pt-BR") +
        " · " + item.action + " · " + item.ip + " · " + (item.detail || "");
      list.appendChild(row);
    }
    if (!result.rows.length) list.textContent = "Nenhuma ação registrada.";
  } catch (error) { list.textContent = error.message; }
});

function renderSchedules(data) {
  const select = document.getElementById("schedule-domain");
  if (!select || !data.domains) return;
  const old = select.value;
  select.innerHTML = data.domains.map((d) => '<option value="' + d.id + '">' + esc(d.domain) + '</option>').join("");
  if ([...select.options].some((o) => o.value === old)) select.value = old;
  const list = document.getElementById("schedules-list");
  list.innerHTML = (data.schedules || []).map((s) => {
    const days = s.days.map((day) => day + 1).join(",");
    return '<div class="row"><div class="row-main"><strong>' + esc(s.domain) + '</strong>' +
      '<div class="row-sub">Dias ' + esc(days) + ' · ' + esc(s.start) + '–' + esc(s.end) +
      '</div></div><button class="btn" data-schedule-remove="' + s.domain_id + '">Remover horário</button></div>';
  }).join("") || '<div class="empty">Sem horários especiais. O bloqueio segue a configuração normal.</div>';
}
document.getElementById("form-schedule")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const days = document.getElementById("schedule-days").value.split(",").map((x) => Number(x.trim()) - 1);
  try {
    await api("/api/schedules", {method:"POST", body:JSON.stringify({
      domain_id:Number(document.getElementById("schedule-domain").value),
      days, start:document.getElementById("schedule-start").value,
      end:document.getElementById("schedule-end").value
    })});
    toast("Horário salvo", "O servidor DNS aplicará a regra.");
    await refresh();
  } catch (error) { toast("Erro no horário",error.message,true); }
});
document.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-schedule-remove]");
  if (!button) return;
  try {
    await api("/api/schedules/remove", {method:"POST",
      body:JSON.stringify({domain_id:Number(button.dataset.scheduleRemove)})});
    toast("Horário removido");
    await refresh();
  } catch (error) { toast("Erro ao remover",error.message,true); }
});

async function diagnosticRequest(path, payload) {
  const output = document.getElementById("diag-result");
  output.textContent = "Executando diagnóstico...";
  try {
    const result = await api(path, { method:"POST", body: JSON.stringify(payload) });
    output.textContent = result.output || (result.ips || []).join("\n") || result.error || result.message || "Concluído.";
  } catch (error) { output.textContent = error.message; }
}
document.getElementById("btn-trace")?.addEventListener("click", () => diagnosticRequest(
  "/api/diagnostics/traceroute", {
    target:document.getElementById("diag-ip").value.trim(),
    authorized:document.getElementById("diag-authorized").checked
  }));
document.getElementById("btn-netstat")?.addEventListener("click", () => diagnosticRequest(
  "/api/diagnostics/connections", {}));
document.getElementById("btn-lookup")?.addEventListener("click", () => diagnosticRequest(
  "/api/diagnostics/lookup", {domain:document.getElementById("diag-domain").value.trim()}));

document.getElementById("btn-neighbors")?.addEventListener("click", () => diagnosticRequest(
  "/api/diagnostics/neighbors", {}));
