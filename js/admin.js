/* =====================================================
   HM TECH — JavaScript do Painel Administrativo
===================================================== */

const API = {
  banners:      '../tables/banners',
  config:       '../tables/site_config',
  services:     '../tables/services',
  quotes:       '../tables/quotes',
  clients:      '../tables/clients',
  testimonials: '../tables/testimonials',
};

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  checkAuth();
});

// ===== AUTH CHECK =====
async function checkAuth() {
  const logged = sessionStorage.getItem('hmtech_admin');
  const guard  = document.getElementById('authGuard');

  if (!logged) {
    guard.style.display = 'flex';
    return;
  }

  // Usuário autenticado
  guard.style.display = 'none';
  const user = sessionStorage.getItem('hmtech_user') || 'admin';
  document.getElementById('sidebarUsername').textContent = user;
  document.getElementById('topbarGreeting').innerHTML = `Olá, <strong>${user}</strong>`;

  initSidebar();
  initSidebarOverlay();
  await loadDashboard();
  loadBadges();
}

function logout() {
  sessionStorage.removeItem('hmtech_admin');
  sessionStorage.removeItem('hmtech_user');
  window.location.href = '../index.html';
}

// ===== SIDEBAR =====
function initSidebar() {
  const items = document.querySelectorAll('.nav-item');
  items.forEach(item => {
    item.addEventListener('click', e => {
      e.preventDefault();
      const section = item.dataset.section;
      switchSection(section);
      items.forEach(i => i.classList.remove('active'));
      item.classList.add('active');
      // Fechar sidebar no mobile
      if (window.innerWidth <= 768) closeSidebar();
    });
  });

  document.getElementById('sidebarToggle')?.addEventListener('click', openSidebar);
  document.getElementById('sidebarClose')?.addEventListener('click', closeSidebar);
}

function initSidebarOverlay() {
  const overlay = document.createElement('div');
  overlay.className = 'sidebar-overlay';
  overlay.id = 'sidebarOverlay';
  document.body.appendChild(overlay);
  overlay.addEventListener('click', closeSidebar);
}

function openSidebar() {
  document.getElementById('sidebar').classList.add('open');
  document.getElementById('sidebarOverlay')?.classList.add('show');
}
function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarOverlay')?.classList.remove('show');
}

const sectionTitles = {
  dashboard: 'Dashboard',
  banners: 'Gerenciar Carrossel',
  bio: 'Bio e Conteúdo',
  services: 'Gerenciar Serviços',
  quotes: 'Orçamentos',
  clients: 'Clientes',
  testimonials: 'Depoimentos',
  settings: 'Configurações',
};

function switchSection(name) {
  document.querySelectorAll('.admin-section').forEach(s => s.classList.remove('active'));
  const el = document.getElementById(`section-${name}`);
  if (el) el.classList.add('active');
  document.getElementById('topbarTitle').textContent = sectionTitles[name] || name;

  // Carregar dados ao trocar seção
  const loaders = {
    dashboard:    loadDashboard,
    banners:      loadBanners,
    bio:          loadBio,
    services:     loadServices,
    quotes:       loadQuotes,
    clients:      loadClients,
    testimonials: loadTestimonials,
    settings:     loadSettings,
  };
  loaders[name]?.();
}

// ===== BADGES =====
async function loadBadges() {
  try {
    const res = await fetch(`${API.quotes}?limit=200`);
    const data = await res.json();
    const pending = (data.data || []).filter(q => q.status === 'pendente').length;
    const badge = document.getElementById('quotesBadge');
    if (badge) badge.textContent = pending || '';
  } catch {}
}

// ===== DASHBOARD =====
async function loadDashboard() {
  try {
    const [b, s, q, c] = await Promise.all([
      fetch(`${API.banners}?limit=200`).then(r => r.json()),
      fetch(`${API.services}?limit=200`).then(r => r.json()),
      fetch(`${API.quotes}?limit=200`).then(r => r.json()),
      fetch(`${API.clients}?limit=200`).then(r => r.json()),
    ]);

    const banners  = b.data || [];
    const services = s.data || [];
    const quotes   = q.data || [];
    const clients  = c.data || [];

    setEl('dashBanners',  banners.filter(x => x.active !== false).length);
    setEl('dashServices', services.length);
    setEl('dashQuotes',   quotes.length);
    setEl('dashClients',  clients.length);
    setEl('dashPaid',     clients.filter(x => x.payment_status === 'pagou').length);
    setEl('dashUnpaid',   clients.filter(x => x.payment_status === 'nao_pagou' || x.payment_status === 'pendente').length);

    // Recentes
    const recent = quotes.slice(0, 6);
    const el = document.getElementById('dashRecentQuotes');
    if (!el) return;
    if (!recent.length) { el.innerHTML = '<div class="empty-state"><i class="fas fa-inbox"></i><p>Nenhum orçamento ainda</p></div>'; return; }
    el.innerHTML = recent.map(q => `
      <div class="recent-item">
        <div>
          <div class="ri-name">${esc(q.name)}</div>
          <div class="ri-device">${esc(q.device || '')} ${q.phone ? '· ' + esc(q.phone) : ''}</div>
        </div>
        <div style="display:flex;align-items:center;gap:10px">
          <span class="status-badge status-${q.status || 'pendente'}">${statusLabel(q.status)}</span>
          <span class="ri-date">${fmtDate(q.created_at)}</span>
        </div>
      </div>
    `).join('');
  } catch (err) {
    console.error('Dashboard error:', err);
  }
}

// ===== BANNERS =====
let allBanners = [];

async function loadBanners() {
  const el = document.getElementById('bannersGrid');
  if (!el) return;
  el.innerHTML = '<div class="empty-state"><i class="fas fa-spinner fa-spin"></i><p>Carregando...</p></div>';
  try {
    const res = await fetch(`${API.banners}?limit=50&sort=order`);
    const data = await res.json();
    allBanners = data.data || [];
    renderBannersGrid();
  } catch {
    el.innerHTML = '<div class="empty-state"><i class="fas fa-exclamation-circle"></i><p>Erro ao carregar banners</p></div>';
  }
}

function renderBannersGrid() {
  const el = document.getElementById('bannersGrid');
  if (!el) return;
  if (!allBanners.length) {
    el.innerHTML = '<div class="empty-state"><i class="fas fa-images"></i><p>Nenhum banner cadastrado</p></div>';
    return;
  }
  el.innerHTML = allBanners.map(b => `
    <div class="banner-card">
      <div class="banner-img-wrap">
        <img src="${esc(b.image_url || 'https://via.placeholder.com/400x200')}" alt="${esc(b.title || '')}" loading="lazy" />
        <div class="banner-card-status">
          <span class="status-badge ${b.active !== false ? 'status-ativo' : 'status-inativo'}">
            ${b.active !== false ? 'Ativo' : 'Inativo'}
          </span>
        </div>
      </div>
      <div class="banner-card-body">
        <div class="banner-card-title">${esc(b.title || '(sem título)')}</div>
        <div class="banner-card-sub">${esc(b.subtitle || '')}</div>
        <div class="banner-card-actions">
          <button class="btn-icon" onclick="editBanner('${b.id}')" title="Editar"><i class="fas fa-pen"></i></button>
          <button class="btn-icon" onclick="toggleBanner('${b.id}', ${b.active !== false})" title="${b.active !== false ? 'Desativar' : 'Ativar'}">
            <i class="fas ${b.active !== false ? 'fa-eye-slash' : 'fa-eye'}"></i>
          </button>
          <button class="btn-icon del" onclick="deleteBanner('${b.id}')" title="Excluir"><i class="fas fa-trash"></i></button>
        </div>
      </div>
    </div>
  `).join('');
}

function openBannerModal(id = null) {
  document.getElementById('bannerId').value = '';
  document.getElementById('bannerTitle').value = '';
  document.getElementById('bannerSubtitle').value = '';
  document.getElementById('bannerBtn').value = '';
  document.getElementById('bannerBtnLink').value = '#orcamento';
  document.getElementById('bannerImg').value = '';
  document.getElementById('bannerOrder').value = allBanners.length + 1;
  document.getElementById('bannerActive').value = 'true';
  document.getElementById('bannerImgPreview').classList.add('hidden');
  document.getElementById('bannerModalTitle').innerHTML = '<i class="fas fa-image"></i> Novo Banner';
  document.getElementById('bannerModal').classList.remove('hidden');
}

function closeBannerModal() { document.getElementById('bannerModal').classList.add('hidden'); }

function editBanner(id) {
  const b = allBanners.find(x => x.id === id);
  if (!b) return;
  document.getElementById('bannerId').value = b.id;
  document.getElementById('bannerTitle').value = b.title || '';
  document.getElementById('bannerSubtitle').value = b.subtitle || '';
  document.getElementById('bannerBtn').value = b.button_text || '';
  document.getElementById('bannerBtnLink').value = b.button_link || '';
  document.getElementById('bannerImg').value = b.image_url || '';
  document.getElementById('bannerOrder').value = b.order || 1;
  document.getElementById('bannerActive').value = String(b.active !== false);
  previewBannerImg();
  document.getElementById('bannerModalTitle').innerHTML = '<i class="fas fa-pen"></i> Editar Banner';
  document.getElementById('bannerModal').classList.remove('hidden');
}

function previewBannerImg() {
  const url = document.getElementById('bannerImg').value.trim();
  const wrap = document.getElementById('bannerImgPreview');
  const img  = document.getElementById('bannerPreviewImg');
  if (url) { img.src = url; wrap.classList.remove('hidden'); }
  else { wrap.classList.add('hidden'); }
}

async function saveBanner() {
  const id       = document.getElementById('bannerId').value;
  const payload  = {
    title:       document.getElementById('bannerTitle').value.trim(),
    subtitle:    document.getElementById('bannerSubtitle').value.trim(),
    button_text: document.getElementById('bannerBtn').value.trim(),
    button_link: document.getElementById('bannerBtnLink').value.trim(),
    image_url:   document.getElementById('bannerImg').value.trim(),
    order:       parseInt(document.getElementById('bannerOrder').value) || 1,
    active:      document.getElementById('bannerActive').value === 'true',
  };
  try {
    let res;
    if (id) {
      res = await fetch(`${API.banners}/${id}`, { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) });
    } else {
      res = await fetch(API.banners, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) });
    }
    if (res.ok || res.status === 201) {
      toast('Banner salvo com sucesso!', 'ok');
      closeBannerModal();
      loadBanners();
    } else { toast('Erro ao salvar banner', 'err'); }
  } catch { toast('Erro de conexão', 'err'); }
}

async function toggleBanner(id, currentActive) {
  try {
    await fetch(`${API.banners}/${id}`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ active: !currentActive }) });
    toast(`Banner ${!currentActive ? 'ativado' : 'desativado'}!`, 'ok');
    loadBanners();
  } catch { toast('Erro ao atualizar', 'err'); }
}

function deleteBanner(id) {
  confirm('Deseja excluir este banner?', async () => {
    try {
      await fetch(`${API.banners}/${id}`, { method: 'DELETE' });
      toast('Banner excluído!', 'ok');
      loadBanners();
    } catch { toast('Erro ao excluir', 'err'); }
  });
}

// ===== BIO / CONFIG =====
let configCache = [];

async function loadBio() {
  try {
    const res = await fetch(`${API.config}?limit=50`);
    const data = await res.json();
    configCache = data.data || [];
    document.getElementById('bioLine1').value = cfg('bio_line1') || '📱 Seu celular quebrou? Nós resolvemos!';
    document.getElementById('bioLine2').value = cfg('bio_line2') || '⚡ Atendimento ágil com peças de qualidade';
    document.getElementById('bioLine3').value = cfg('bio_line3') || '👇🏼 Chame agora ou solicite orçamento online!';
    document.getElementById('cfgWhatsapp').value = cfg('whatsapp') || '5518996241953';
  } catch {}
}

function cfg(key) { return (configCache.find(r => r.key === key) || {}).value || ''; }

async function saveBio() {
  const lines = [
    { key: 'bio_line1', val: document.getElementById('bioLine1').value },
    { key: 'bio_line2', val: document.getElementById('bioLine2').value },
    { key: 'bio_line3', val: document.getElementById('bioLine3').value },
  ];
  try {
    for (const l of lines) {
      const existing = configCache.find(r => r.key === l.key);
      if (existing) {
        await fetch(`${API.config}/${existing.id}`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ value: l.val }) });
      } else {
        await fetch(API.config, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ key: l.key, value: l.val }) });
      }
    }
    toast('Bio atualizada com sucesso!', 'ok');
    loadBio();
  } catch { toast('Erro ao salvar', 'err'); }
}

async function saveWhatsapp() {
  const val = document.getElementById('cfgWhatsapp').value.trim();
  try {
    const existing = configCache.find(r => r.key === 'whatsapp');
    if (existing) {
      await fetch(`${API.config}/${existing.id}`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ value: val }) });
    } else {
      await fetch(API.config, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ key: 'whatsapp', value: val }) });
    }
    toast('WhatsApp atualizado!', 'ok');
  } catch { toast('Erro ao salvar', 'err'); }
}

// ===== SERVIÇOS =====
let allServices = [];

async function loadServices() {
  const el = document.getElementById('servicesTable');
  if (!el) return;
  el.innerHTML = '<div class="empty-state"><i class="fas fa-spinner fa-spin"></i><p>Carregando...</p></div>';
  try {
    const res = await fetch(`${API.services}?limit=50&sort=order`);
    const data = await res.json();
    allServices = data.data || [];
    renderServicesTable();
  } catch { el.innerHTML = '<div class="empty-state"><i class="fas fa-exclamation-circle"></i><p>Erro ao carregar</p></div>'; }
}

function renderServicesTable() {
  const el = document.getElementById('servicesTable');
  if (!el) return;
  if (!allServices.length) { el.innerHTML = '<div class="empty-state"><i class="fas fa-wrench"></i><p>Nenhum serviço cadastrado</p></div>'; return; }
  el.innerHTML = `
    <table class="admin-table">
      <thead><tr>
        <th>#</th><th>Serviço</th><th>Preço</th><th>Status</th><th>Ações</th>
      </tr></thead>
      <tbody>
        ${allServices.map(s => `
          <tr>
            <td>${s.order || '—'}</td>
            <td>
              <div style="display:flex;align-items:center;gap:12px">
                ${s.image_url ? `<img src="${esc(s.image_url)}" style="width:42px;height:42px;object-fit:cover;border-radius:8px;flex-shrink:0" />` : ''}
                <div>
                  <div style="font-weight:600;color:white">${esc(s.title)}</div>
                  <div style="font-size:0.78rem;color:var(--text-muted)">${esc((s.description||'').slice(0,60))}${(s.description||'').length>60?'…':''}</div>
                </div>
              </div>
            </td>
            <td>${s.price_from ? esc(s.price_from) : '—'}</td>
            <td><span class="status-badge ${s.active !== false ? 'status-ativo' : 'status-inativo'}">${s.active !== false ? 'Ativo' : 'Inativo'}</span></td>
            <td><div class="td-actions">
              <button class="btn-icon" onclick="editService('${s.id}')" title="Editar"><i class="fas fa-pen"></i></button>
              <button class="btn-icon" onclick="toggleService('${s.id}', ${s.active !== false})" title="${s.active !== false ? 'Desativar' : 'Ativar'}">
                <i class="fas ${s.active !== false ? 'fa-eye-slash' : 'fa-eye'}"></i>
              </button>
              <button class="btn-icon del" onclick="deleteService('${s.id}')" title="Excluir"><i class="fas fa-trash"></i></button>
            </div></td>
          </tr>
        `).join('')}
      </tbody>
    </table>`;
}

function openServiceModal() {
  document.getElementById('serviceId').value = '';
  document.getElementById('serviceTitle').value = '';
  document.getElementById('serviceIcon').value = 'fa-wrench';
  document.getElementById('serviceDesc').value = '';
  document.getElementById('serviceImg').value = '';
  document.getElementById('servicePrice').value = '';
  document.getElementById('serviceOrder').value = allServices.length + 1;
  document.getElementById('serviceActive').value = 'true';
  document.getElementById('serviceImgPreview').classList.add('hidden');
  document.getElementById('serviceModalTitle').innerHTML = '<i class="fas fa-plus"></i> Novo Serviço';
  document.getElementById('serviceModal').classList.remove('hidden');
}

function closeServiceModal() { document.getElementById('serviceModal').classList.add('hidden'); }

function editService(id) {
  const s = allServices.find(x => x.id === id);
  if (!s) return;
  document.getElementById('serviceId').value = s.id;
  document.getElementById('serviceTitle').value = s.title || '';
  document.getElementById('serviceIcon').value = s.icon || 'fa-wrench';
  document.getElementById('serviceDesc').value = s.description || '';
  document.getElementById('serviceImg').value = s.image_url || '';
  document.getElementById('servicePrice').value = s.price_from || '';
  document.getElementById('serviceOrder').value = s.order || 1;
  document.getElementById('serviceActive').value = String(s.active !== false);
  previewServiceImg();
  document.getElementById('serviceModalTitle').innerHTML = '<i class="fas fa-pen"></i> Editar Serviço';
  document.getElementById('serviceModal').classList.remove('hidden');
}

function previewServiceImg() {
  const url = document.getElementById('serviceImg').value.trim();
  const wrap = document.getElementById('serviceImgPreview');
  const img  = document.getElementById('servicePreviewImg');
  if (url) { img.src = url; wrap.classList.remove('hidden'); }
  else { wrap.classList.add('hidden'); }
}

async function saveService() {
  const id = document.getElementById('serviceId').value;
  const payload = {
    title:       document.getElementById('serviceTitle').value.trim(),
    icon:        document.getElementById('serviceIcon').value.trim(),
    description: document.getElementById('serviceDesc').value.trim(),
    image_url:   document.getElementById('serviceImg').value.trim(),
    price_from:  document.getElementById('servicePrice').value.trim(),
    order:       parseInt(document.getElementById('serviceOrder').value) || 1,
    active:      document.getElementById('serviceActive').value === 'true',
  };
  if (!payload.title) { toast('O título é obrigatório!', 'err'); return; }
  try {
    let res;
    if (id) {
      res = await fetch(`${API.services}/${id}`, { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) });
    } else {
      res = await fetch(API.services, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) });
    }
    if (res.ok || res.status === 201) { toast('Serviço salvo!', 'ok'); closeServiceModal(); loadServices(); }
    else { toast('Erro ao salvar', 'err'); }
  } catch { toast('Erro de conexão', 'err'); }
}

async function toggleService(id, cur) {
  try {
    await fetch(`${API.services}/${id}`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ active: !cur }) });
    toast(`Serviço ${!cur ? 'ativado' : 'desativado'}!`, 'ok');
    loadServices();
  } catch { toast('Erro', 'err'); }
}

function deleteService(id) {
  confirm('Deseja excluir este serviço?', async () => {
    try {
      await fetch(`${API.services}/${id}`, { method: 'DELETE' });
      toast('Serviço excluído!', 'ok');
      loadServices();
    } catch { toast('Erro ao excluir', 'err'); }
  });
}

// ===== ORÇAMENTOS =====
let allQuotes = [];
let currentQuoteId = null;

async function loadQuotes() {
  const el = document.getElementById('quotesTable');
  if (!el) return;
  el.innerHTML = '<div class="empty-state"><i class="fas fa-spinner fa-spin"></i><p>Carregando...</p></div>';
  const statusFilter = document.getElementById('quoteStatusFilter')?.value || '';
  const search = (document.getElementById('quoteSearch')?.value || '').toLowerCase();
  try {
    const res = await fetch(`${API.quotes}?limit=200`);
    const data = await res.json();
    allQuotes = data.data || [];
    let list = allQuotes;
    if (statusFilter) list = list.filter(q => q.status === statusFilter);
    if (search) list = list.filter(q =>
      (q.name||'').toLowerCase().includes(search) ||
      (q.device||'').toLowerCase().includes(search) ||
      (q.phone||'').toLowerCase().includes(search)
    );
    renderQuotesTable(list);
  } catch { el.innerHTML = '<div class="empty-state"><i class="fas fa-exclamation-circle"></i><p>Erro ao carregar</p></div>'; }
}

function renderQuotesTable(list) {
  const el = document.getElementById('quotesTable');
  if (!el) return;
  if (!list.length) { el.innerHTML = '<div class="empty-state"><i class="fas fa-file-invoice"></i><p>Nenhum orçamento encontrado</p></div>'; return; }
  el.innerHTML = `
    <table class="admin-table">
      <thead><tr>
        <th>Cliente</th><th>Telefone</th><th>Aparelho</th><th>Data</th><th>Status</th><th>Ações</th>
      </tr></thead>
      <tbody>
        ${list.map(q => `
          <tr>
            <td style="font-weight:600;color:white">${esc(q.name)}</td>
            <td>${esc(q.phone||'—')}</td>
            <td>${esc(q.device||'—')}</td>
            <td style="white-space:nowrap">${fmtDate(q.created_at)}</td>
            <td><span class="status-badge status-${q.status||'pendente'}">${statusLabel(q.status)}</span></td>
            <td><div class="td-actions">
              <button class="btn-icon" onclick="openQuoteModal('${q.id}')" title="Ver detalhes"><i class="fas fa-eye"></i></button>
              <button class="btn-icon del" onclick="deleteQuote('${q.id}')" title="Excluir"><i class="fas fa-trash"></i></button>
            </div></td>
          </tr>
        `).join('')}
      </tbody>
    </table>`;
}

function openQuoteModal(id) {
  const q = allQuotes.find(x => x.id === id);
  if (!q) return;
  currentQuoteId = id;
  document.getElementById('quoteDetail').innerHTML = `
    <div class="quote-detail-grid">
      <div class="qd-item"><label>Nome</label><p>${esc(q.name)}</p></div>
      <div class="qd-item"><label>Telefone</label><p>${esc(q.phone||'—')}</p></div>
      <div class="qd-item"><label>Aparelho</label><p>${esc(q.device||'—')}</p></div>
      <div class="qd-item"><label>Data</label><p>${fmtDate(q.created_at)}</p></div>
      <div class="qd-item qd-full"><label>Problema Relatado</label><p>${esc(q.problem||'—')}</p></div>
    </div>
  `;
  document.getElementById('quoteStatus').value = q.status || 'pendente';
  document.getElementById('quoteNotes').value = q.notes || '';
  document.getElementById('quoteModal').classList.remove('hidden');
}
function closeQuoteModal() { document.getElementById('quoteModal').classList.add('hidden'); currentQuoteId = null; }

async function saveQuote() {
  if (!currentQuoteId) return;
  const status = document.getElementById('quoteStatus').value;
  const notes  = document.getElementById('quoteNotes').value;
  try {
    await fetch(`${API.quotes}/${currentQuoteId}`, {
      method: 'PATCH', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({ status, notes })
    });
    toast('Orçamento atualizado!', 'ok');
    closeQuoteModal();
    loadQuotes();
    loadBadges();
  } catch { toast('Erro ao atualizar', 'err'); }
}

function deleteQuote(id) {
  confirm('Deseja excluir este orçamento?', async () => {
    try {
      await fetch(`${API.quotes}/${id}`, { method: 'DELETE' });
      toast('Orçamento excluído!', 'ok');
      loadQuotes();
    } catch { toast('Erro ao excluir', 'err'); }
  });
}

// ===== CLIENTES =====
let allClients = [];
let editingClientId = null;

async function loadClients() {
  const el = document.getElementById('clientsTable');
  if (!el) return;
  el.innerHTML = '<div class="empty-state"><i class="fas fa-spinner fa-spin"></i><p>Carregando...</p></div>';
  const statusF = document.getElementById('clientStatusFilter')?.value || '';
  const search  = (document.getElementById('clientSearch')?.value || '').toLowerCase();
  try {
    const res = await fetch(`${API.clients}?limit=200`);
    const data = await res.json();
    allClients = data.data || [];
    let list = allClients;
    if (statusF) list = list.filter(c => c.payment_status === statusF);
    if (search) list = list.filter(c =>
      (c.name||'').toLowerCase().includes(search) ||
      (c.phone||'').toLowerCase().includes(search) ||
      (c.device||'').toLowerCase().includes(search)
    );
    renderPaymentSummary();
    renderClientsTable(list);
  } catch { el.innerHTML = '<div class="empty-state"><i class="fas fa-exclamation-circle"></i><p>Erro ao carregar</p></div>'; }
}

function renderPaymentSummary() {
  const el = document.getElementById('paymentSummary');
  if (!el) return;
  const total   = allClients.length;
  const paid    = allClients.filter(c => c.payment_status === 'pagou').length;
  const unpaid  = allClients.filter(c => c.payment_status === 'nao_pagou').length;
  const pending = allClients.filter(c => c.payment_status === 'pendente').length;
  const totalVal = allClients.filter(c => c.payment_status === 'pagou').reduce((s, c) => s + (parseFloat(c.value) || 0), 0);
  el.innerHTML = `
    <div class="pay-sum"><span class="ps-val" style="color:var(--primary)">${total}</span><span class="ps-label">Total</span></div>
    <div class="pay-sum"><span class="ps-val" style="color:var(--success)">${paid}</span><span class="ps-label">Pagaram</span></div>
    <div class="pay-sum"><span class="ps-val" style="color:var(--error)">${unpaid}</span><span class="ps-label">Não pagaram</span></div>
    <div class="pay-sum"><span class="ps-val" style="color:var(--warning)">${pending}</span><span class="ps-label">Pendentes</span></div>
    <div class="pay-sum"><span class="ps-val" style="color:var(--success);font-size:1.2rem">R$ ${totalVal.toLocaleString('pt-BR',{minimumFractionDigits:2})}</span><span class="ps-label">Total Recebido</span></div>
  `;
}

function renderClientsTable(list) {
  const el = document.getElementById('clientsTable');
  if (!el) return;
  if (!list.length) { el.innerHTML = '<div class="empty-state"><i class="fas fa-users"></i><p>Nenhum cliente encontrado</p></div>'; return; }
  el.innerHTML = `
    <table class="admin-table">
      <thead><tr>
        <th>Nome</th><th>Telefone</th><th>Aparelho</th><th>Serviço</th><th>Valor</th><th>Data</th><th>Pagamento</th><th>Ações</th>
      </tr></thead>
      <tbody>
        ${list.map(c => `
          <tr>
            <td style="font-weight:600;color:white">${esc(c.name||'—')}</td>
            <td>${esc(c.phone||'—')}</td>
            <td>${esc(c.device||'—')}</td>
            <td>${esc(c.service||'—')}</td>
            <td>${c.value ? 'R$ ' + parseFloat(c.value).toLocaleString('pt-BR',{minimumFractionDigits:2}) : '—'}</td>
            <td style="white-space:nowrap">${c.date || '—'}</td>
            <td><span class="status-badge status-${c.payment_status||'pendente'}">${payLabel(c.payment_status)}</span></td>
            <td><div class="td-actions">
              <button class="btn-icon" onclick="editClient('${c.id}')" title="Editar"><i class="fas fa-pen"></i></button>
              <button class="btn-icon del" onclick="deleteClient('${c.id}')" title="Excluir"><i class="fas fa-trash"></i></button>
            </div></td>
          </tr>
        `).join('')}
      </tbody>
    </table>`;
}

function openClientModal() {
  editingClientId = null;
  document.getElementById('clientId').value = '';
  document.getElementById('clientName').value = '';
  document.getElementById('clientPhone').value = '';
  document.getElementById('clientDevice').value = '';
  document.getElementById('clientService').value = '';
  document.getElementById('clientValue').value = '';
  document.getElementById('clientDate').value = new Date().toISOString().split('T')[0];
  document.getElementById('clientNotes').value = '';
  document.getElementById('clientPayStatus').value = 'pendente';
  document.getElementById('clientModalTitle').innerHTML = '<i class="fas fa-user-plus"></i> Novo Cliente';
  document.getElementById('clientModal').classList.remove('hidden');
}

function closeClientModal() { document.getElementById('clientModal').classList.add('hidden'); editingClientId = null; }

function editClient(id) {
  const c = allClients.find(x => x.id === id);
  if (!c) return;
  editingClientId = id;
  document.getElementById('clientId').value = c.id;
  document.getElementById('clientName').value = c.name || '';
  document.getElementById('clientPhone').value = c.phone || '';
  document.getElementById('clientDevice').value = c.device || '';
  document.getElementById('clientService').value = c.service || '';
  document.getElementById('clientValue').value = c.value || '';
  document.getElementById('clientDate').value = c.date || '';
  document.getElementById('clientNotes').value = c.notes || '';
  document.getElementById('clientPayStatus').value = c.payment_status || 'pendente';
  document.getElementById('clientModalTitle').innerHTML = '<i class="fas fa-user-pen"></i> Editar Cliente';
  document.getElementById('clientModal').classList.remove('hidden');
}

async function saveClient() {
  const id = document.getElementById('clientId').value;
  const payload = {
    name:           document.getElementById('clientName').value.trim(),
    phone:          document.getElementById('clientPhone').value.trim(),
    device:         document.getElementById('clientDevice').value.trim(),
    service:        document.getElementById('clientService').value.trim(),
    value:          parseFloat(document.getElementById('clientValue').value) || 0,
    date:           document.getElementById('clientDate').value,
    notes:          document.getElementById('clientNotes').value.trim(),
    payment_status: document.getElementById('clientPayStatus').value,
  };
  if (!payload.name) { toast('O nome é obrigatório!', 'err'); return; }
  try {
    let res;
    if (id) {
      res = await fetch(`${API.clients}/${id}`, { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) });
    } else {
      res = await fetch(API.clients, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) });
    }
    if (res.ok || res.status === 201) { toast('Cliente salvo!', 'ok'); closeClientModal(); loadClients(); }
    else { toast('Erro ao salvar', 'err'); }
  } catch { toast('Erro de conexão', 'err'); }
}

function deleteClient(id) {
  confirm('Deseja excluir este cliente?', async () => {
    try {
      await fetch(`${API.clients}/${id}`, { method: 'DELETE' });
      toast('Cliente excluído!', 'ok');
      loadClients();
    } catch { toast('Erro ao excluir', 'err'); }
  });
}

// ===== DEPOIMENTOS =====
let allTestimonials = [];
let editingTestimonialId = null;

async function loadTestimonials() {
  const el = document.getElementById('testimonialsTable');
  if (!el) return;
  el.innerHTML = '<div class="empty-state"><i class="fas fa-spinner fa-spin"></i><p>Carregando...</p></div>';
  try {
    const res = await fetch(`${API.testimonials}?limit=100`);
    const data = await res.json();
    allTestimonials = data.data || [];
    renderTestimonialsTable();
  } catch { el.innerHTML = '<div class="empty-state"><i class="fas fa-exclamation-circle"></i><p>Erro ao carregar</p></div>'; }
}

function renderTestimonialsTable() {
  const el = document.getElementById('testimonialsTable');
  if (!el) return;
  if (!allTestimonials.length) { el.innerHTML = '<div class="empty-state"><i class="fas fa-star"></i><p>Nenhum depoimento</p></div>'; return; }
  el.innerHTML = `
    <table class="admin-table">
      <thead><tr>
        <th>Cliente</th><th>Aparelho</th><th>Avaliação</th><th>Depoimento</th><th>Status</th><th>Ações</th>
      </tr></thead>
      <tbody>
        ${allTestimonials.map(t => `
          <tr>
            <td style="font-weight:600;color:white">${esc(t.name||'—')}</td>
            <td>${esc(t.device||'—')}</td>
            <td style="color:var(--warning)">${'★'.repeat(t.rating||5)}</td>
            <td style="max-width:300px">${esc((t.text||'').slice(0,80))}${(t.text||'').length>80?'…':''}</td>
            <td><span class="status-badge ${t.active !== false ? 'status-ativo' : 'status-inativo'}">${t.active !== false ? 'Visível' : 'Oculto'}</span></td>
            <td><div class="td-actions">
              <button class="btn-icon" onclick="editTestimonial('${t.id}')" title="Editar"><i class="fas fa-pen"></i></button>
              <button class="btn-icon" onclick="toggleTestimonial('${t.id}', ${t.active !== false})" title="${t.active !== false ? 'Ocultar' : 'Mostrar'}">
                <i class="fas ${t.active !== false ? 'fa-eye-slash' : 'fa-eye'}"></i>
              </button>
              <button class="btn-icon del" onclick="deleteTestimonial('${t.id}')" title="Excluir"><i class="fas fa-trash"></i></button>
            </div></td>
          </tr>
        `).join('')}
      </tbody>
    </table>`;
}

function openTestimonialModal() {
  editingTestimonialId = null;
  document.getElementById('testimonialId').value = '';
  document.getElementById('testimonialName').value = '';
  document.getElementById('testimonialDevice').value = '';
  document.getElementById('testimonialText').value = '';
  document.getElementById('testimonialRating').value = 5;
  document.getElementById('testimonialActive').value = 'true';
  document.getElementById('testimonialModalTitle').innerHTML = '<i class="fas fa-star"></i> Novo Depoimento';
  document.getElementById('testimonialModal').classList.remove('hidden');
}

function closeTestimonialModal() { document.getElementById('testimonialModal').classList.add('hidden'); }

function editTestimonial(id) {
  const t = allTestimonials.find(x => x.id === id);
  if (!t) return;
  editingTestimonialId = id;
  document.getElementById('testimonialId').value = t.id;
  document.getElementById('testimonialName').value = t.name || '';
  document.getElementById('testimonialDevice').value = t.device || '';
  document.getElementById('testimonialText').value = t.text || '';
  document.getElementById('testimonialRating').value = t.rating || 5;
  document.getElementById('testimonialActive').value = String(t.active !== false);
  document.getElementById('testimonialModalTitle').innerHTML = '<i class="fas fa-pen"></i> Editar Depoimento';
  document.getElementById('testimonialModal').classList.remove('hidden');
}

async function saveTestimonial() {
  const id = document.getElementById('testimonialId').value;
  const payload = {
    name:    document.getElementById('testimonialName').value.trim(),
    device:  document.getElementById('testimonialDevice').value.trim(),
    text:    document.getElementById('testimonialText').value.trim(),
    rating:  parseInt(document.getElementById('testimonialRating').value) || 5,
    active:  document.getElementById('testimonialActive').value === 'true',
  };
  if (!payload.name) { toast('O nome é obrigatório!', 'err'); return; }
  try {
    let res;
    if (id) {
      res = await fetch(`${API.testimonials}/${id}`, { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) });
    } else {
      res = await fetch(API.testimonials, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) });
    }
    if (res.ok || res.status === 201) { toast('Depoimento salvo!', 'ok'); closeTestimonialModal(); loadTestimonials(); }
    else { toast('Erro ao salvar', 'err'); }
  } catch { toast('Erro de conexão', 'err'); }
}

async function toggleTestimonial(id, cur) {
  try {
    await fetch(`${API.testimonials}/${id}`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ active: !cur }) });
    toast(`Depoimento ${!cur ? 'visível' : 'oculto'}!`, 'ok');
    loadTestimonials();
  } catch { toast('Erro', 'err'); }
}

function deleteTestimonial(id) {
  confirm('Deseja excluir este depoimento?', async () => {
    try {
      await fetch(`${API.testimonials}/${id}`, { method: 'DELETE' });
      toast('Depoimento excluído!', 'ok');
      loadTestimonials();
    } catch { toast('Erro ao excluir', 'err'); }
  });
}

// ===== CONFIGURAÇÕES =====
async function loadSettings() {
  try {
    const res = await fetch(`${API.config}?limit=50`);
    const data = await res.json();
    configCache = data.data || [];
    document.getElementById('newUser').value = cfg('admin_user') || 'admin';
  } catch {}
}

async function saveCredentials() {
  const user    = document.getElementById('newUser').value.trim();
  const pass    = document.getElementById('newPass').value;
  const confirm2 = document.getElementById('newPassConfirm').value;
  const msgEl   = document.getElementById('settingsMsg');

  msgEl.className = 'settings-msg hidden';

  if (!user) { showSettingsMsg('O usuário não pode ser vazio!', 'err'); return; }
  if (pass && pass !== confirm2) { showSettingsMsg('As senhas não coincidem!', 'err'); return; }

  try {
    await upsertConfig('admin_user', user);
    if (pass) await upsertConfig('admin_pass', pass);
    sessionStorage.setItem('hmtech_user', user);
    document.getElementById('sidebarUsername').textContent = user;
    document.getElementById('topbarGreeting').innerHTML = `Olá, <strong>${user}</strong>`;
    showSettingsMsg('Credenciais salvas com sucesso!', 'ok');
    document.getElementById('newPass').value = '';
    document.getElementById('newPassConfirm').value = '';
  } catch { showSettingsMsg('Erro ao salvar!', 'err'); }
}

async function upsertConfig(key, val) {
  const existing = configCache.find(r => r.key === key);
  if (existing) {
    await fetch(`${API.config}/${existing.id}`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ value: val }) });
  } else {
    await fetch(API.config, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ key, value: val }) });
  }
  await loadBio(); // refresh cache
}

function showSettingsMsg(msg, type) {
  const el = document.getElementById('settingsMsg');
  el.className = `settings-msg ${type}`;
  el.textContent = msg;
}

// ===== CONFIRM MODAL =====
let confirmCallback = null;
function confirm(msg, cb) {
  confirmCallback = cb;
  document.getElementById('confirmMsg').textContent = msg;
  document.getElementById('confirmOkBtn').onclick = () => { closeConfirm(); cb?.(); };
  document.getElementById('confirmModal').classList.remove('hidden');
}
function closeConfirm() { document.getElementById('confirmModal').classList.add('hidden'); confirmCallback = null; }

// ===== TOAST =====
function toast(msg, type = 'ok') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.innerHTML = `<i class="fas ${type === 'ok' ? 'fa-circle-check' : 'fa-circle-exclamation'}"></i> ${esc(msg)}`;
  container.appendChild(t);
  setTimeout(() => t.style.opacity = '0', 3500);
  setTimeout(() => t.remove(), 4000);
}

// ===== UTILS =====
function esc(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function setEl(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

function fmtDate(ts) {
  if (!ts) return '—';
  const d = new Date(Number(ts));
  if (isNaN(d)) return '—';
  return d.toLocaleDateString('pt-BR');
}

function statusLabel(s) {
  const map = { pendente: 'Pendente', em_analise: 'Em análise', respondido: 'Respondido', finalizado: 'Finalizado' };
  return map[s] || s || 'Pendente';
}

function payLabel(s) {
  const map = { pagou: 'Pagou', nao_pagou: 'Não pagou', pendente: 'Pendente' };
  return map[s] || s || 'Pendente';
}

// Fechar modais clicando fora
document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', e => {
    if (e.target === overlay) {
      overlay.classList.add('hidden');
      currentQuoteId = null;
      editingClientId = null;
      editingTestimonialId = null;
    }
  });
});
