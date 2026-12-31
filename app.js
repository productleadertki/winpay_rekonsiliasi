/* ============================================================
   REKON APP — app.js  (v002; memakai lib.js + state.js)
   ============================================================ */

'use strict';

/* ---- Page metadata ---- */
const PAGE_META = {
  dashboard:    { title: 'Dashboard Ringkasan',    subtitle: 'Monitoring real-time saldo, transaksi, dan rekonsiliasi VA' },
  sekolah:      { title: 'Data Sekolah',           subtitle: 'Manajemen profil sekolah, rekening induk, dan status sinkronisasi VA' },
  transaksi:    { title: 'Data Transaksi',         subtitle: 'Riwayat lengkap mutasi pembayaran Virtual Account (Kredit & Debit)' },
  rekonsiliasi: { title: 'Rekonsiliasi',           subtitle: 'Pencocokan otomatis antara data sistem dan mutasi bank' },
  feeva:        { title: 'Data Fee VA',            subtitle: 'Akumulasi pendapatan dan rincian tarif fee per bank/channel' },
  audit:        { title: 'Audit',                  subtitle: 'Jejak perubahan data rekonsiliasi dan penarikan dana (fee VA & cashback)' },
  approval:     { title: 'Persetujuan',            subtitle: 'Setujui atau tolak penyesuaian rekon, penarikan dana, dan buka kembali periode — oleh pengguna lain' },
  laporan:      { title: 'Laporan',                subtitle: 'Berita acara PDF, rekap selisih per umur, serta export CSV dan Excel' },
  upload:       { title: 'Data Master Excel',    subtitle: 'Kelola data master: Sekolah, Virtual Account, Kode Biller, dan Konfigurasi Fee' },
};

/* ---- Switch tabs ---- */
function switchTab(tabId) {
  document.querySelectorAll('.tab-section').forEach(el => el.classList.remove('active'));
  const target = document.getElementById('tab-' + tabId);
  if (target) target.classList.add('active');

  const meta = PAGE_META[tabId] || {};
  document.getElementById('page-title').textContent    = meta.title    || '';
  document.getElementById('page-subtitle').textContent = meta.subtitle || '';

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });

  if (window.innerWidth < 1024) toggleSidebar(false);
  if (typeof onTabShown === 'function') onTabShown(tabId);
}

function onTabShown(t) {
  if (t === 'audit') renderAudit(); else if (t === 'approval') renderApproval(); else if (t === 'laporan') renderLaporan();
  else if (t === 'transaksi') renderTrx(); else if (t === 'feeva') { renderFeeTable('feeva'); renderFeeTable('cashback'); renderWdTab(); }
  else if (t === 'rekonsiliasi') filterBatchRecon();
  if (typeof relucide === 'function') relucide();
}

/* ---- Sidebar toggle (mobile + desktop) ---- */
function toggleSidebar(force) {
  const isDesktop = window.innerWidth >= 1024;
  if (isDesktop) {
    const app = document.querySelector('.app');
    const toCollapse = force !== undefined ? !force : !app.classList.contains('sb-collapsed');
    app.classList.toggle('sb-collapsed', toCollapse);
  } else {
    const sb  = document.getElementById('sidebar');
    const ovl = document.getElementById('sidebar-overlay');
    const open = force !== undefined ? force : !sb.classList.contains('open');
    sb.classList.toggle('open', open);
    ovl.classList.toggle('show', open);
  }
}

/* ---- Modal ---- */
function toggleModal(id, show) {
  const el = document.getElementById(id);
  el.classList.toggle('open', show);
}

/* ---- Toast ---- */
let _toastTimer;
function showToast(msg, color = 'slate') {
  const t = document.getElementById('toast');
  t.className = `toast show ${color}`;
  document.getElementById('toast-msg').textContent = msg;
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}

/* ---- Recon sub-tabs ---- */
function switchReconTab(tabId) {
  document.querySelectorAll('.recon-sub').forEach(el => el.classList.add('hidden'));
  document.querySelectorAll('#tab-rekonsiliasi .recon-tab').forEach(el => el.classList.remove('active'));
  const sub = document.getElementById('recon-sub-' + tabId);
  if (sub) sub.classList.remove('hidden');
  const btn = document.querySelector(`.recon-tab[data-tab="${tabId}"]`);
  if (btn) btn.classList.add('active');
}

/* ---- Fee VA sub-tabs ---- */
function switchFeeTab(tabId) {
  document.querySelectorAll('.fee-sub-tab').forEach(el => el.classList.add('hidden'));
  document.querySelectorAll('#tab-feeva .recon-tab').forEach(el => el.classList.remove('active'));
  const sub = document.getElementById('fee-tab-' + tabId);
  if (sub) sub.classList.remove('hidden');
  const btn = document.querySelector(`#tab-feeva .recon-tab[data-feetab="${tabId}"]`);
  if (btn) btn.classList.add('active');
}

/* ---- Channel VA fee toggle ---- */
function toggleChannelFee(ch) {
  const cb  = document.getElementById('ch-' + ch);
  const fee = document.getElementById('fee-' + ch);
  if (cb && fee) fee.style.display = cb.checked ? 'block' : 'none';
}

/* ============================================================
   UTIL
   ============================================================ */
function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
}
function channelTag(ch) {
  const m = { 'BRIVA':'bri', 'BNI VA':'bni', 'BCA VA':'bca', 'Mandiri Bill':'mdr', 'BSI VA':'bsi' };
  return ch ? `<span class="channel-tag ${m[ch] || 'other'}">${esc(ch)}</span>` : '—';
}
function fmtWaktu(ts) {
  const d = new Date(ts);
  const bln = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  const p = n => String(n).padStart(2, '0');
  return `${p(d.getDate())} ${bln[d.getMonth()]} ${d.getFullYear()}, ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/* ---- Sekolah table filter ---- */
function filterSekolahTable() {
  const q  = (document.getElementById('filter-sekolah-q').value  || '').toLowerCase();
  const st = (document.getElementById('filter-sekolah-st').value || '').toLowerCase();
  document.querySelectorAll('#table-sekolah tbody tr').forEach(row => {
    const txt = row.innerText.toLowerCase();
    row.style.display = (txt.includes(q) && (!st || txt.includes(st))) ? '' : 'none';
  });
}

/* ---- Add Sekolah form ---- */
function submitTambahSekolah(e) {
  e.preventDefault();
  toggleModal('modal-tambah-sekolah', false);
  showToast('Data sekolah baru berhasil ditambahkan!', 'emerald');
  e.target.reset();
}

/* ---- Edit Sekolah ---- */
const _editSekolahData = {};

function openEditSekolah(d) {
  Object.assign(_editSekolahData, d);
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
  setVal('edit-kode-sekolah', d.kode);
  setVal('edit-nama-sekolah', d.nama);
  setVal('edit-kode-institusi', d.kodeInstitusi || '');
  setVal('edit-nama-pic', d.namaPIC || '');
  setVal('edit-email-pic', d.emailPIC || '');
  setVal('edit-nomor-pic', d.nomorPIC || '');
  setVal('edit-bank', d.bank);
  setVal('edit-rekening', d.rekening);
  setVal('edit-nama-rekening', d.namaRekening || '');
  setVal('edit-biaya-admin-tetap', d.biayaAdminTetap || '');
  // Reset all channel checkboxes + fee forms
  ['bri','bni','mandiri','bca','bsi'].forEach(ch => {
    const cb = document.getElementById('ch-' + ch);
    if (cb) { cb.checked = false; toggleChannelFee(ch); }
  });
  toggleModal('modal-edit-sekolah', true);
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function submitEditSekolah(e) {
  e.preventDefault();
  toggleModal('modal-edit-sekolah', false);
  showToast(`Data ${_editSekolahData.nama} berhasil diperbarui!`, 'emerald');
}

/* ---- View Sekolah (read-only) ---- */
function viewSekolah(d) {
  window._viewSekolahData = d;  // store for "Edit Data" button
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v || '—'; };
  set('vs-kode',     d.kode);
  set('vs-biller',   d.biller);
  set('vs-nama',     d.nama);
  set('vs-kota',     d.kota);
  set('vs-bank',     d.bank);
  set('vs-rekening', d.rekening);

  // Channel badges
  const chEl = document.getElementById('vs-channels');
  if (chEl) {
    const ch = d.channels || [d.bank || 'VA'].filter(Boolean);
    const map = { BRI:'bri', BNI:'bni', Mandiri:'mdr', BCA:'bca', BSI:'bsi' };
    chEl.innerHTML = ch.map(c => `<span class="channel-tag ${map[c]||'other'}" style="font-size:12px;padding:4px 10px">${c} VA</span>`).join('');
  }

  // Status disbursement
  set('vs-disbursement', 'Aktif');
  set('vs-biaya-admin', 'Rp 2.500 / trx');

  document.getElementById('vs-school-name').textContent = d.nama || '';
  document.getElementById('vs-school-code').textContent = `${d.kode} • ${d.biller || 'BLR-—'}`;

  toggleModal('modal-view-sekolah', true);
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

/* ============================================================
   CHART.JS — Pie Chart: Distribusi Fee VA per Channel
   ============================================================ */
function initChart() {
  const canvas = document.getElementById('tki-chart');
  if (!canvas || typeof Chart === 'undefined') return;
  const ctx = canvas.getContext('2d');

  const channelData = [
    { label:'BRIVA',        value:26050000, trx:10420, color:'#f59e0b' },
    { label:'BNI VA',       value:18450000, trx:6150,  color:'#3b82f6' },
    { label:'Mandiri Bill', value:18340000, trx:5240,  color:'#f97316' },
    { label:'BCA VA',       value:15580000, trx:4100,  color:'#ec4899' },
    { label:'BSI VA',       value:6100000,  trx:2500,  color:'#10b981' },
  ];
  const total = channelData.reduce((s, d) => s + d.value, 0);

  new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: channelData.map(d => d.label),
      datasets: [{
        data: channelData.map(d => d.value),
        backgroundColor: channelData.map(d => d.color),
        borderWidth: 3, borderColor: '#fff', hoverBorderWidth: 4,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '64%',
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: c => ' ' + c.label + ': Rp ' + c.parsed.toLocaleString('id-ID')
                        + ' (' + ((c.parsed/total)*100).toFixed(1) + '%)',
          },
        },
      },
    },
  });

  const container = document.getElementById('pie-legend-container');
  if (container) {
    container.innerHTML = channelData.map(d => {
      const pct = ((d.value / total) * 100).toFixed(1);
      return `
        <div class="pie-legend-item">
          <div class="pie-legend-left">
            <div class="pie-dot" style="background:${d.color}"></div>
            <div class="pie-legend-label">${d.label}</div>
          </div>
          <div class="pie-legend-right">
            <div class="pie-legend-value">Rp ${(d.value/1000000).toFixed(2)} Jt</div>
            <div class="pie-legend-pct">${d.trx.toLocaleString('id-ID')} trx &bull; ${pct}%</div>
          </div>
        </div>`;
    }).join('');
  }
}

/* ============================================================
   INIT
   ============================================================ */
/* ============================================================
   v002 — UI: paginasi, rekonsiliasi, upload/ganti file, match manual,
   persetujuan, penarikan & jurnal, laporan, audit, login
   ============================================================ */
const el = id => document.getElementById(id);
const auditLog = STATE.audit;
let _currentReconDate   = null;
let _detailStatusFilter = 'Semua';
let _currentBatch       = null;
let _batchProcFilter    = 'all';   // 'all' | 'belum' | 'sudah'
let _detailTab          = 'transaksi';

/* ---------- helper umum ---------- */
function fmt(num) { return Lib.rp(Math.abs(num)); }
function fmtDiff(num) { return rpDiff(num); }
function statusBadge(status) {
  if (status === 'Match') return `<span class="badge success">${status}</span>`;
  if (status === 'Tidak Match') return `<span class="badge danger">${status}</span>`;
  return `<span class="badge warning">${esc(status)}</span>`;
}
function icon(name, size) { return `<i data-lucide="${name}" style="width:${size || 13}px;height:${size || 13}px"></i>`; }
function relucide() { if (typeof lucide !== 'undefined') lucide.createIcons(); }
function setText(id, v) { const e = el(id); if (e) e.textContent = v; }
function userLabel(u) { return u === 'manager' ? 'Manager Keuangan' : (u === 'admin' ? 'Administrator' : u); }

function downloadBytes(name, data, mime) {
  const blob = new Blob([data], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
function exportRep(rep, fmtName) {
  const rows = [rep.head].concat(rep.rows);
  if (fmtName === 'xlsx') downloadBytes(rep.name + '.xlsx', Lib.xlsxBuild([{ name: rep.name.slice(0, 28), rows }]), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  else downloadBytes(rep.name + '.csv', Lib.utf8(Lib.toCSV(rows)), 'text/csv;charset=utf-8');
  showToast(`${rep.name}.${fmtName} diunduh (${rep.rows.length.toLocaleString('id-ID')} baris).`, 'emerald');
}
function rpRange() { return [(el('rp-from') || {}).value || '', (el('rp-to') || {}).value || '']; }
function exportReportKey(key, f) {
  const [from, to] = rpRange();
  const rep = {
    daily: () => Reports.dailyRows(from, to), detail: () => Reports.detailRows(from, to, false), exception: () => Reports.detailRows(from, to, true),
    aging: () => Reports.agingRows((el('rp-asof') || {}).value || AS_OF_DEFAULT), ledger: () => Reports.ledgerRows(), withdrawal: () => Reports.withdrawalRows(),
    journal: () => Reports.journalRows(), audit: () => Reports.auditRows(),
  }[key]();
  exportRep(rep, f);
}

/* ============================================================
   PAGINASI
   ============================================================ */
const PAGER = {}, PAGER_RENDER = {};
function pgState(id, size) { return PAGER[id] || (PAGER[id] = { page: 1, size: size || 25 }); }
function registerPager(id, fn, size) { pgState(id, size); PAGER_RENDER[id] = fn; }
function pagerGo(id, n) { PAGER[id].page = n; PAGER_RENDER[id](); }
function pagerSize(id, v) { PAGER[id].size = +v; PAGER[id].page = 1; PAGER_RENDER[id](); }
function drawPager(id, pg, tbodyId) {
  let host = el('pager-' + id);
  if (!host) {
    const wrap = el(tbodyId).closest('.table-wrap');
    host = document.createElement('div'); host.id = 'pager-' + id; host.className = 'pager';
    wrap.parentNode.insertBefore(host, wrap.nextSibling);
  }
  if (!pg.total) { host.style.display = 'none'; return; }
  host.style.display = 'flex';
  const nums = []; const lo = Math.max(1, pg.page - 2), hi = Math.min(pg.pages, pg.page + 2);
  for (let i = lo; i <= hi; i++) nums.push(`<button class="pg-btn ${i === pg.page ? 'active' : ''}" onclick="pagerGo('${id}',${i})">${i}</button>`);
  host.innerHTML = `
    <div class="pg-info">Menampilkan <b>${pg.from.toLocaleString('id-ID')}–${pg.to.toLocaleString('id-ID')}</b> dari <b>${pg.total.toLocaleString('id-ID')}</b></div>
    <div class="pg-ctrl">
      <label>Baris <select onchange="pagerSize('${id}',this.value)">${[10, 25, 50, 100].map(n => `<option ${n === pg.size ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <button class="pg-btn" ${pg.page === 1 ? 'disabled' : ''} onclick="pagerGo('${id}',1)" title="Pertama">«</button>
      <button class="pg-btn" ${pg.page === 1 ? 'disabled' : ''} onclick="pagerGo('${id}',${pg.page - 1})" title="Sebelumnya">‹</button>
      ${lo > 1 ? '<span class="pg-gap">…</span>' : ''}${nums.join('')}${hi < pg.pages ? '<span class="pg-gap">…</span>' : ''}
      <button class="pg-btn" ${pg.page === pg.pages ? 'disabled' : ''} onclick="pagerGo('${id}',${pg.page + 1})" title="Berikutnya">›</button>
      <button class="pg-btn" ${pg.page === pg.pages ? 'disabled' : ''} onclick="pagerGo('${id}',${pg.pages})" title="Terakhir">»</button>
    </div>`;
}

/* ---------- modal bantu: alasan & info ---------- */
let _reasonCb = null;
function askReason(title, label, cb, okLabel) {
  setText('rs-title', title); el('rs-label').innerHTML = label + ' <span class="req">*</span>';
  el('rs-text').value = ''; setText('rs-ok', okLabel || 'Kirim'); _reasonCb = cb;
  toggleModal('modal-reason', true); setTimeout(() => el('rs-text').focus(), 50);
}
function closeReason() { toggleModal('modal-reason', false); _reasonCb = null; }
function submitReason() {
  const v = el('rs-text').value.trim();
  if (!v) { showToast('Alasan wajib diisi.', 'rose'); return; }
  const cb = _reasonCb; closeReason(); if (cb) cb(v);
}
function showInfo(title, html) { setText('info-title', title); el('info-body').innerHTML = html; toggleModal('modal-info', true); relucide(); }
function closeInfo() { toggleModal('modal-info', false); }

/* ============================================================
   DATA TRANSAKSI (dari record PSP; berpaginasi)
   ============================================================ */
let _trxRows = [], _trxSig = '';
function buildTrxRows() {
  const sig = STATE.days.map(d => d.isoDate + ':' + d.psp.length).join('|');
  if (sig === _trxSig) return _trxRows;
  const out = [];
  STATE.days.forEach(d => d.psp.forEach((p, i) => {
    const f = CHANNEL_FEE[p.channel] || { winpay: 0, channel: 0 };
    const hh = String(7 + (i * 7) % 13).padStart(2, '0'), mm = String((i * 13) % 60).padStart(2, '0');
    out.push({ id: p.id, iso: d.isoDate, waktu: `${d.displayDate}, ${hh}:${mm}`, school: p.school, va: p.va, acc: p.accountName, channel: p.channel, nominal: p.nominal, fee: f.winpay + f.channel,
      status: p.pspStatus === 'pending' ? 'Pending' : 'Berhasil', _q: (p.school + ' ' + p.id + ' ' + p.va + ' ' + p.accountName).toLowerCase() });
  }));
  out.sort((a, b) => b.iso.localeCompare(a.iso) || a.id.localeCompare(b.id));
  _trxSig = sig; return (_trxRows = out);
}
function trxFiltered() {
  const date = (el('filter-trx-date') || {}).value || '', q = ((el('filter-trx-school') || {}).value || '').toLowerCase();
  const jenis = ((el('filter-trx-jenis') || {}).value || ''), st = ((el('filter-trx-status') || {}).value || '');
  return buildTrxRows().filter(r => (!date || r.iso === date) && (!q || r._q.includes(q)) && (!jenis || jenis === 'Kredit') && (!st || r.status === st));
}
function filterTransaksi() { pgState('trx').page = 1; renderTrx(); }
function renderTrx() {
  const tb = el('trx-tbody'); if (!tb) return;
  const pg = Lib.page(trxFiltered(), pgState('trx').page, pgState('trx').size); PAGER.trx.page = pg.page;
  tb.innerHTML = pg.items.length ? pg.items.map(r => `<tr>
    <td class="td-trx">${esc(r.id)}</td><td class="td-muted" style="white-space:nowrap">${esc(r.waktu)}</td><td class="td-bold">${esc(r.school)}</td>
    <td class="td-muted" style="font-family:var(--font-mono);font-size:11px">${esc(r.va)}</td><td class="td-muted">${esc(r.acc)}</td><td>${channelTag(r.channel)}</td>
    <td class="td-center"><span class="badge success">Kredit</span></td><td class="td-right td-bold">${fmt(r.nominal)}</td><td class="td-right td-muted">${fmt(r.fee)}</td>
    <td class="td-center">${r.status === 'Pending' ? '<span class="badge warning">Pending</span>' : '<span class="badge success">Berhasil</span>'}</td></tr>`).join('')
    : `<tr><td colspan="10" style="text-align:center;padding:28px;color:var(--slate-400)">Tidak ada transaksi yang sesuai filter.</td></tr>`;
  drawPager('trx', pg, 'trx-tbody'); relucide();
}
function exportTrx(f) {
  const rows = trxFiltered();
  exportRep({ name: 'data_transaksi', head: ['ID Transaksi', 'Tanggal', 'Nama Sekolah', 'Nomor VA', 'Nama Akun', 'Channel', 'Jenis', 'Nominal', 'Fee VA', 'Status'],
    rows: rows.map(r => [r.id, r.iso, r.school, r.va, r.acc, r.channel, 'Kredit', r.nominal, r.fee, r.status]) }, f);
}

/* ============================================================
   REKONSILIASI — ringkasan bulanan
   ============================================================ */
function computeBatchSummary(batch) {
  if (batch.computed) {
    const days = STATE.days.filter(d => d.isoDate.startsWith(batch.id) && !d.synthetic);
    let totalPspTrx = 0, totalPartnerTrx = 0, bankNominal = 0, systemNominal = 0, anyUn = false, anyCek = false;
    days.forEach(d => { const s = getDaySummary(d); totalPspTrx += d.pspTrx; totalPartnerTrx += d.partnerTrx; bankNominal += s.totalBank; systemNominal += s.totalSystem; if (s.status === 'Tidak Match') anyUn = true; else if (s.status !== 'Match') anyCek = true; });
    return { totalPspTrx, totalPartnerTrx, bankNominal, systemNominal, status: anyUn ? 'Tidak Match' : (anyCek ? 'Perlu Cek' : 'Match') };
  }
  return { totalPspTrx: batch.pspTrx, totalPartnerTrx: batch.partnerTrx, bankNominal: batch.bankNominal, systemNominal: batch.systemNominal, status: batch.status };
}
function setBatchProc(state) {
  _batchProcFilter = state;
  document.querySelectorAll('#batch-proc-tabs .proc-tab').forEach(btn => btn.classList.toggle('active', btn.dataset.proc === state));
  filterBatchRecon();
}
function filterBatchRecon() {
  const tbody = el('recon-batch-tbody'); if (!tbody) return;
  const yearFilt = (el('batch-filter-year') || {}).value || '', stFilt = (el('batch-filter-status') || {}).value || '';
  const rows = batchData.filter(b => {
    const procOk = _batchProcFilter === 'all' || (_batchProcFilter === 'belum' && !isBatchProcessed(b)) || (_batchProcFilter === 'sudah' && isBatchProcessed(b));
    return (!yearFilt || String(b.year) === yearFilt) && (!stFilt || computeBatchSummary(b).status === stFilt) && procOk;
  }).map(batch => {
    const sum = computeBatchSummary(batch), diff = sum.bankNominal - sum.systemNominal, done = isBatchProcessed(batch);
    const lk = STATE.batchLock[batch.id];
    return `<tr class="recon-row" onclick="openReconMonth('${batch.id}')">
      <td class="td-bold">${batch.year}</td><td class="td-bold">${batch.displayPeriod.replace(' ' + batch.year, '')}</td>
      <td class="td-center">${sum.totalPspTrx.toLocaleString('id-ID')}</td><td class="td-right td-bold">${fmt(sum.bankNominal)}</td>
      <td class="td-center">${sum.totalPartnerTrx.toLocaleString('id-ID')}</td><td class="td-right td-bold">${fmt(sum.systemNominal)}</td>
      <td class="td-center">${statusBadge(sum.status)}</td>
      <td class="td-center">${done ? `<span class="badge success" title="Ditutup oleh ${esc(lk.by)}">${icon('lock', 11)} Sudah Diproses</span>` : '<span class="badge warning">Belum Diproses</span>'}</td>
      <td class="td-right"><button onclick="event.stopPropagation();openReconMonth('${batch.id}')" class="btn btn-sm" style="background:var(--indigo-50);color:var(--indigo-700);">Lihat Detail</button></td></tr>`;
  });
  tbody.innerHTML = rows.length ? rows.join('') : `<tr><td colspan="9" style="text-align:center;padding:32px;color:var(--slate-400)">Tidak ada data.</td></tr>`;
  updateBatchPie();
  const counts = { Match: 0, 'Perlu Cek': 0, 'Tidak Match': 0 };
  batchData.forEach(b => { const s = computeBatchSummary(b).status; counts[s] = (counts[s] || 0) + 1; });
  setText('batch-count-match', counts['Match'] || 0); setText('batch-count-cek', counts['Perlu Cek'] || 0); setText('batch-count-unmatch', counts['Tidak Match'] || 0);
  const nBelum = batchData.filter(b => !isBatchProcessed(b)).length;
  setText('proc-count-all', batchData.length); setText('proc-count-belum', nBelum); setText('proc-count-sudah', batchData.length - nBelum);
  relucide();
}
function openReconMonth(batchId) {
  _currentBatch = batchId;
  const batch = batchData.find(b => b.id === batchId);
  el('recon-batch-view').style.display = 'none'; el('recon-daily-view').style.display = 'block'; el('recon-detail-view').style.display = 'none';
  el('recon-date-start').value = batch.dateStart; el('recon-date-end').value = batch.dateEnd;
  setText('daily-batch-label', batch.displayPeriod);
  filterDailyRecon(); relucide();
}
function backToBatchRecon() { el('recon-daily-view').style.display = 'none'; el('recon-batch-view').style.display = 'block'; filterBatchRecon(); }

/* ============================================================
   REKONSILIASI — pie
   ============================================================ */
function renderReconPie(canvasId, infoId, segments) {
  const canvas = el(canvasId);
  if (!canvas || typeof Chart === 'undefined') return;
  const existing = Chart.getChart(canvas); if (existing) existing.destroy();
  const total = segments.reduce((s, d) => s + d.value, 0);
  new Chart(canvas.getContext('2d'), { type: 'doughnut',
    data: { labels: segments.map(d => d.label), datasets: [{ data: segments.map(d => d.value), backgroundColor: segments.map(d => d.color), borderWidth: 3, borderColor: '#fff', hoverBorderWidth: 4 }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: '65%', plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ` ${c.label}: ${c.parsed} (${total > 0 ? ((c.parsed / total) * 100).toFixed(1) : 0}%)` } } } } });
  const infoEl = el(infoId); if (!infoEl) return;
  infoEl.innerHTML = segments.map(d => `<div class="pie-legend-item"><div class="pie-legend-left"><div class="pie-dot" style="background:${d.color}"></div><div class="pie-legend-label">${d.label}</div></div>
    <div class="pie-legend-right"><div class="pie-legend-value">${d.value.toLocaleString('id-ID')}</div><div class="pie-legend-pct">${total > 0 ? ((d.value / total) * 100).toFixed(1) : '0.0'}%</div></div></div>`).join('')
    + `<div class="pie-total-row"><span class="pie-total-label">Total</span><span class="pie-total-value">${total.toLocaleString('id-ID')}</span></div>`;
}
const PIE_COL = { ok: '#10b981', cek: '#f59e0b', bad: '#e11d48' };
function updateBatchPie() {
  const c = { Match: 0, 'Perlu Cek': 0, 'Tidak Match': 0 };
  batchData.forEach(b => { c[computeBatchSummary(b).status]++; });
  renderReconPie('recon-batch-pie', 'recon-batch-pie-info', [{ label: 'Match', value: c['Match'], color: PIE_COL.ok }, { label: 'Perlu Cek', value: c['Perlu Cek'], color: PIE_COL.cek }, { label: 'Tidak Match', value: c['Tidak Match'], color: PIE_COL.bad }]);
}
function updateDailyPie(days) {
  const c = { Match: 0, 'Perlu Cek': 0, 'Tidak Match': 0 };
  days.forEach(d => { const s = getDaySummary(d).status; c[s === 'Menunggu Partner' ? 'Perlu Cek' : s]++; });
  renderReconPie('recon-daily-pie', 'recon-daily-pie-info', [{ label: 'Match', value: c['Match'], color: PIE_COL.ok }, { label: 'Perlu Cek', value: c['Perlu Cek'], color: PIE_COL.cek }, { label: 'Tidak Match', value: c['Tidak Match'], color: PIE_COL.bad }]);
}
function updateDetailPie(rows) {
  const c = { Match: 0, Pending: 0, 'Tidak Match': 0 };
  for (let i = 0; i < rows.length; i++) c[rows[i].status]++;
  renderReconPie('recon-detail-pie', 'recon-detail-pie-info', [{ label: 'Match', value: c['Match'], color: PIE_COL.ok }, { label: 'Pending', value: c['Pending'], color: PIE_COL.cek }, { label: 'Tidak Match', value: c['Tidak Match'], color: PIE_COL.bad }]);
}
function _updateMatchModalStats(iso) {
  const day = findDay(iso); if (!day) return;
  const s = getDaySummary(day);
  setText('modal-stat-total', s.count); setText('modal-stat-match', s.nMatch); setText('modal-stat-pending', s.nPending); setText('modal-stat-unmatch', s.nUnmatch);
}

/* ============================================================
   REKONSILIASI — harian
   ============================================================ */
function filterDailyRecon() {
  const start = el('recon-date-start').value, end = el('recon-date-end').value, stFilt = el('recon-daily-status').value;
  const q = (el('recon-daily-search').value || '').toLowerCase(), tbody = el('recon-daily-tbody'); if (!tbody) return;
  let total = 0, match = 0, unmatch = 0; const rows = [], shown = [];
  STATE.days.forEach(day => {
    const sum = getDaySummary(day);
    if (!((!start || day.isoDate >= start) && (!end || day.isoDate <= end)) || (stFilt && sum.status !== stFilt) || (q && !(day.displayDate.toLowerCase().includes(q) || day.isoDate.includes(q)))) return;
    total++; if (sum.status === 'Match') match++; else unmatch++; shown.push(day);
    const locked = dayLocked(day), f = day.partnerFile;
    const upCell = locked ? `<span class="badge muted" title="Tanggal terkunci">${icon('lock', 11)} Terkunci</span>`
      : `<button class="row-upload-btn ${f ? 'done' : ''}" onclick="event.stopPropagation();openUpload('${day.isoDate}')" title="${f ? 'Ganti file partner' : 'Upload data partner'}">${icon(f ? 'refresh-cw' : 'upload-cloud', 12)} ${f ? 'Ganti file' : 'Upload'}</button>`
        + (f ? `<div class="td-subtext" title="${esc(f.name)}">${esc(f.name.length > 22 ? f.name.slice(0, 20) + '…' : f.name)} · v${f.version}</div>` : '');
    const diffTxt = sum.waiting ? '<span class="td-muted">—</span>' : `<span class="${sum.diff === 0 ? 'td-success' : 'td-danger'}">${sum.diff === 0 ? 'Rp 0' : fmtDiff(sum.diff)}</span>`;
    rows.push(`<tr class="recon-row" onclick="openReconDetail('${day.isoDate}')">
      <td class="td-bold">${locked ? icon('lock', 12) + ' ' : ''}${day.displayDate}${day.synthetic ? ' <span class="badge muted">uji</span>' : ''}</td>
      <td class="td-center">${day.pspTrx.toLocaleString('id-ID')}</td><td class="td-right td-bold">${fmt(sum.totalBank)}</td>
      <td class="td-center">${day.partnerFile ? day.partnerTrx.toLocaleString('id-ID') : '—'}</td><td class="td-right td-bold">${sum.waiting ? '—' : fmt(sum.totalSystem)}</td>
      <td class="td-right">${diffTxt}</td><td class="td-center">${statusBadge(sum.status)}</td><td class="td-center">${upCell}</td>
      <td class="td-right"><button onclick="event.stopPropagation();openReconDetail('${day.isoDate}')" class="btn btn-sm" style="background:var(--indigo-50);color:var(--indigo-700);">Lihat Detail</button></td></tr>`);
  });
  setText('recon-total-days', total); setText('recon-match-days', match); setText('recon-unmatch-days', unmatch);
  tbody.innerHTML = rows.length ? rows.join('') : `<tr><td colspan="9" class="empty-row" style="text-align:center;padding:32px;color:var(--slate-400)">Tidak ada data rekonsiliasi yang sesuai filter.</td></tr>`;
  updateDailyPie(shown); updateMonthButtons(); relucide();
}
function updateMonthButtons() {
  const b = batchData.find(x => x.id === _currentBatch); if (!b) return;
  const locked = !!STATE.batchLock[b.id];
  const btn = el('btn-close-month'); if (btn) btn.querySelector('span').textContent = locked ? 'Ajukan Buka Bulan' : 'Tutup Bulan';
  const vb = el('btn-volume'); if (vb) vb.querySelector('span').textContent = STATE.days.some(d => d.synthetic) ? 'Hapus data uji' : 'Uji volume 20.000';
}
function toggleCloseMonth() {
  const b = batchData.find(x => x.id === _currentBatch); if (!b) return;
  if (STATE.batchLock[b.id]) {
    askReason('Ajukan buka kembali bulan', 'Alasan membuka ' + b.displayPeriod, reason => {
      const r = requestReopen('month', b.id, reason, currentUser());
      showToast(r.ok ? `Permintaan ${r.req.id} dikirim. Menunggu persetujuan di menu Persetujuan.` : r.reason, r.ok ? 'indigo' : 'rose'); refreshAll();
    }, 'Ajukan');
    return;
  }
  const r = closeMonth(b.id, currentUser());
  if (r.ok) { showToast(`${b.displayPeriod} ditutup. Data terkunci.`, 'emerald'); refreshAll(); }
  else showInfo('Bulan belum dapat ditutup', `<div class="info-list">${r.reason.split('. ').filter(Boolean).map(x => `<div>${icon('alert-triangle', 14)} <span>${esc(x.replace(/\.$/, ''))}.</span></div>`).join('')}</div>`);
}
function toggleVolumeDay() {
  if (STATE.days.some(d => d.synthetic)) { removeVolumeDay(); showToast('Data uji volume dihapus.', 'slate'); }
  else { const r = loadVolumeDay(20000); showToast(`${r.rows.toLocaleString('id-ID')} baris PSP dicocokkan dengan file partner dalam ${r.ms} ms (data sintetis, tidak disimpan).`, 'emerald'); }
  refreshAll();
}
function exportDaily(f) { const [from, to] = [el('recon-date-start').value, el('recon-date-end').value]; exportRep(Reports.dailyRows(from, to), f); }
function downloadBeritaAcara(iso) {
  if (!iso) { showToast('Pilih tanggal terlebih dahulu.', 'rose'); return; }
  const blocks = Reports.beritaAcaraBlocks(iso, currentUser()); if (!blocks) { showToast('Tanggal tidak ditemukan.', 'rose'); return; }
  downloadBytes(`Berita_Acara_Rekonsiliasi_${iso}.pdf`, Lib.buildPdf(blocks, { title: 'Berita Acara Rekonsiliasi ' + iso, footer: 'EduPay VA v' + APP_VERSION + ' | BA/REK/' + iso }), 'application/pdf');
  addAudit({ kat: 'Akses', aksi: 'Unduh Berita Acara', objek: 'Tanggal ' + displayDate(iso), before: '-', after: 'PDF dibuat', ket: `Diunduh oleh ${currentUser()}.` });
  showToast(`Berita acara ${iso} diunduh (PDF).`, 'emerald'); renderAudit();
}
function downloadBeritaAcaraBulan(id) {
  const batchId = (typeof id === 'string' && id) ? id : _currentBatch; if (!batchId) return;
  const blocks = Reports.beritaAcaraBulanBlocks(batchId, currentUser()); if (!blocks) return;
  downloadBytes(`Berita_Acara_Rekonsiliasi_${batchId}.pdf`, Lib.buildPdf(blocks, { title: 'Berita Acara Rekonsiliasi Bulanan ' + batchId, footer: 'EduPay VA v' + APP_VERSION + ' | BA/REK/' + batchId }), 'application/pdf');
  addAudit({ kat: 'Akses', aksi: 'Unduh Berita Acara Bulanan', objek: batchId, before: '-', after: 'PDF dibuat', ket: `Diunduh oleh ${currentUser()}.` });
  showToast(`Berita acara ${batchId} diunduh (PDF).`, 'emerald'); renderAudit();
}

/* ============================================================
   UPLOAD / GANTI FILE PARTNER
   ============================================================ */
let _up = null;
function openUpload(iso) {
  const day = findDay(iso); if (!day) return;
  if (dayLocked(day)) { showToast('Tanggal terkunci. Ajukan buka kembali periode untuk mengganti file.', 'amber'); return; }
  _up = { iso, parsed: null, meta: null };
  const f = day.partnerFile;
  setText('up-title', (f ? 'Ganti File Partner — ' : 'Upload Data Partner — ') + day.displayDate);
  const cur = el('up-current');
  if (f) {
    cur.style.display = 'block';
    cur.innerHTML = `<b>File saat ini:</b> ${esc(f.name)} (versi ${f.version}, ${f.rows.toLocaleString('id-ID')} baris, total ${fmt(f.total)}), diupload ${esc(fmtTs(f.uploadedAt))} oleh ${esc(f.uploadedBy)}.<br>File baru <b>menggantikan</b> file ini; versi lama diarsipkan dan rekonsiliasi dihitung ulang.`;
  } else cur.style.display = 'none';
  el('up-reason-wrap').style.display = f ? 'block' : 'none'; el('up-reason').value = '';
  el('up-file').value = ''; setText('up-file-name', 'Pilih file CSV atau Excel (.xlsx)'); el('up-drop').classList.remove('has');
  el('up-preview').innerHTML = ''; setText('up-confirm-label', f ? 'Ganti File' : 'Upload'); el('up-confirm').disabled = true;
  toggleModal('modal-upload', true); relucide();
}
function closeUpload() { toggleModal('modal-upload', false); _up = null; }
async function onUploadFileChosen(input) {
  const file = input.files && input.files[0]; if (!file || !_up) return;
  setText('up-file-name', `${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`); el('up-drop').classList.add('has');
  const box = el('up-preview'); box.innerHTML = '<div class="up-note">Membaca file…</div>'; el('up-confirm').disabled = true;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const hash = await Lib.sha256Hex(bytes);
    const table = /\.xlsx$/i.test(file.name) ? await Lib.xlsxRead(bytes) : Lib.parseCSV(new TextDecoder('utf-8').decode(bytes));
    const parsed = Lib.parsePartnerTable(table, _up.iso);
    _up.parsed = parsed; _up.meta = { name: file.name, size: file.size, hash };
    const day = findDay(_up.iso);
    if (parsed.headerError) { box.innerHTML = `<div class="up-note bad">${icon('x-circle', 14)} ${esc(parsed.headerError)}</div>`; updateUploadBtn(); return; }
    const dry = Lib.matchDay(day.psp, parsed.rows, true), c = { Match: 0, Pending: 0, 'Tidak Match': 0 };
    dry.forEach(r => c[r.status]++);
    const cur = getDaySummary(day);
    const same = day.partnerFile && day.partnerFile.hash === hash;
    box.innerHTML = `
      <div class="up-grid">
        <div><span>Baris valid</span><b>${parsed.rows.length.toLocaleString('id-ID')}</b></div>
        <div><span>Baris ditolak</span><b class="${parsed.errors.length ? 'bad' : ''}">${parsed.errors.length}</b></div>
        <div><span>Total nominal</span><b>${fmt(parsed.total)}</b></div>
        <div><span>Hash</span><b style="font-family:var(--font-mono);font-size:11px">${hash.slice(0, 12)}</b></div>
      </div>
      ${same ? `<div class="up-note bad">${icon('alert-triangle', 14)} File identik dengan file yang sedang dipakai (hash sama).</div>` : ''}
      <div class="up-note">${icon('git-compare', 14)} <span>Hasil pencocokan bila dipasang: <b class="ok">${c.Match} Match</b> · <b class="warn">${c.Pending} Pending</b> · <b class="bad">${c['Tidak Match']} Tidak Match</b>${day.partnerFile ? ` &nbsp;(sekarang: ${cur.nMatch} / ${cur.nPending} / ${cur.nUnmatch})` : ''}</span></div>
      ${parsed.errors.length ? `<div class="up-errs"><b>${parsed.errors.length} baris ditolak</b> <a href="#" onclick="downloadUploadErrors();return false">unduh daftar</a>${parsed.errors.slice(0, 5).map(e => `<div>Baris ${e.line}: ${esc(e.reason)}</div>`).join('')}${parsed.errors.length > 5 ? `<div class="td-muted">… dan ${parsed.errors.length - 5} lainnya</div>` : ''}</div>` : ''}`;
    updateUploadBtn(); relucide();
  } catch (e) {
    _up.parsed = null; box.innerHTML = `<div class="up-note bad">${icon('x-circle', 14)} Gagal membaca file: ${esc(e.message || e)}</div>`; updateUploadBtn();
  }
}
function updateUploadBtn() {
  if (!_up) return;
  const day = findDay(_up.iso), p = _up.parsed;
  const ok = !!p && !p.headerError && p.rows.length > 0 && !(day.partnerFile && _up.meta && day.partnerFile.hash === _up.meta.hash) && (!day.partnerFile || el('up-reason').value.trim().length > 0);
  el('up-confirm').disabled = !ok;
}
function downloadUploadErrors() {
  if (!_up || !_up.parsed) return;
  exportRep({ name: 'baris_ditolak_' + _up.iso, head: ['Baris', 'Alasan', 'Isi baris'], rows: _up.parsed.errors.map(e => [e.line, e.reason, e.raw]) }, 'csv');
}
function confirmUpload() {
  if (!_up || !_up.parsed) return;
  const r = applyPartnerFile(_up.iso, _up.parsed, _up.meta, currentUser(), el('up-reason').value.trim());
  if (!r.ok) { showToast(r.reason, 'rose'); return; }
  closeUpload();
  showToast(`File dipasang (versi ${r.version}): ${r.after.nMatch} Match, ${r.after.nPending} Pending, ${r.after.nUnmatch} Tidak Match.`, 'emerald'); refreshAll();
}
function downloadPartnerTemplate() {
  const iso = _up ? _up.iso : '2026-12-29';
  exportRep({ name: 'template_file_partner', head: ['tanggal', 'id_reff', 'id_reff_partner', 'nama_akun', 'nominal'], rows: [[iso, 'REF-0001', 'PTR-0001', 'NAMA AKUN', 1000000]] }, 'csv');
}
function downloadPartnerSample() {
  if (!_up) return; const day = findDay(_up.iso);
  const src = day.partner.length ? day.partner : (day.sample || []);
  if (!src.length) { showToast('Tidak ada data contoh untuk tanggal ini.', 'amber'); return; }
  exportRep({ name: 'contoh_file_partner_' + _up.iso, head: ['tanggal', 'id_reff', 'id_reff_partner', 'nama_akun', 'nominal'], rows: src.slice(0, 5000).map(p => [_up.iso, p.reff, p.partnerRef, p.accountName, p.nominal]) }, 'csv');
}

/* ============================================================
   REKONSILIASI — detail harian
   ============================================================ */
function switchDetailTab(tab) {
  _detailTab = tab;
  document.querySelectorAll('.detail-tab').forEach(b => b.classList.toggle('active', b.dataset.dtab === tab));
  el('detail-tab-transaksi').style.display = tab === 'transaksi' ? '' : 'none';
  el('detail-tab-perbedaan').style.display = tab === 'perbedaan' ? '' : 'none';
  if (tab === 'perbedaan') renderDiffTable(); else renderDetailTable();
  relucide();
}
function openReconDetail(iso) {
  _currentReconDate = iso; _detailStatusFilter = 'Semua'; _detailTab = 'transaksi';
  PAGER.detail && (PAGER.detail.page = 1); PAGER.diff && (PAGER.diff.page = 1);
  el('detail-search').value = '';
  el('recon-daily-view').style.display = 'none'; el('recon-detail-view').style.display = 'block';
  setText('recon-detail-title', `Detail Transaksi Rekonsiliasi — ${findDay(iso).displayDate}`);
  document.querySelectorAll('.detail-tab').forEach(b => b.classList.toggle('active', b.dataset.dtab === 'transaksi'));
  el('detail-tab-transaksi').style.display = ''; el('detail-tab-perbedaan').style.display = 'none';
  _syncDetailPills(); renderDetailTable(); relucide();
}
function backToDailyRecon() { el('recon-detail-view').style.display = 'none'; el('recon-daily-view').style.display = 'block'; filterDailyRecon(); }
function filterDetail(status) { _detailStatusFilter = status; PAGER.detail.page = 1; _syncDetailPills(); renderDetailTable(); }
function _syncDetailPills() {
  document.querySelectorAll('.detail-pill').forEach(btn => {
    const f = btn.dataset.filter;
    btn.className = 'detail-pill pill ' + (f === _detailStatusFilter ? 'all' : f === 'Match' ? 'match' : f === 'Tidak Match' ? 'unmatch' : 'pending');
  });
}
function updateDetailHeader(day) {
  const b = el('detail-lock-banner'), locked = dayLocked(day);
  if (locked) {
    b.style.display = 'flex'; b.className = 'lock-banner locked';
    b.innerHTML = `${icon('lock', 16)}<span>Tanggal <b>terkunci</b>${day.lock ? ' oleh ' + esc(day.lock.by) + ' pada ' + esc(fmtTs(day.lock.at)) : ' (bulan ditutup)'}. Upload file dikunci; perubahan hanya lewat <b>penyesuaian yang disetujui</b> pengguna lain.</span>`;
  } else if (!day.partnerFile) {
    b.style.display = 'flex'; b.className = 'lock-banner warn';
    b.innerHTML = `${icon('upload-cloud', 16)}<span>File partner belum diupload &mdash; transaksi belum dapat dicocokkan.</span><button class="btn btn-sm btn-primary" onclick="openUpload('${day.isoDate}')">Upload file partner</button>`;
  } else b.style.display = 'none';
  const btn = el('btn-close-day');
  if (btn) btn.querySelector('span').textContent = locked ? (STATE.batchLock[monthOf(day.isoDate)] ? 'Bulan terkunci' : 'Ajukan Buka Kembali') : 'Tutup Tanggal';
}
function toggleCloseDay() {
  const day = findDay(_currentReconDate); if (!day) return;
  if (dayLocked(day)) {
    if (STATE.batchLock[monthOf(day.isoDate)]) { showToast('Bulan masih terkunci. Ajukan buka kembali bulan dari ringkasan harian.', 'amber'); return; }
    askReason('Ajukan buka kembali tanggal', 'Alasan membuka ' + day.displayDate, reason => {
      const r = requestReopen('day', day.isoDate, reason, currentUser());
      showToast(r.ok ? `Permintaan ${r.req.id} dikirim. Menunggu persetujuan di menu Persetujuan.` : r.reason, r.ok ? 'indigo' : 'rose'); refreshAll();
    }, 'Ajukan');
    return;
  }
  const c = canCloseDay(day);
  if (!c.ok) { showInfo('Tanggal belum dapat ditutup', `<div class="info-list">${c.reasons.map(x => `<div>${icon('alert-triangle', 14)} <span>${esc(x)}</span></div>`).join('')}</div>`); return; }
  closeDay(day.isoDate, currentUser()); showToast(`${day.displayDate} ditutup dan dikunci.`, 'emerald'); refreshAll();
}
function exportDetail(f) { exportRep(Reports.detailRows(_currentReconDate, _currentReconDate, false), f); }

function trxActionBtn(day, t) {
  if (t.kategori && t.kategori.startsWith('DOBEL')) return `<span class="td-muted" style="font-size:11px" title="ID reff dobel tidak boleh di-match. Tangani lewat refund/alokasi.">Perlu penanganan dobel</span>`;
  if (t.status === 'Match') return `<button onclick="viewMatchDetail('${day.isoDate}','${esc(t.id)}')" class="btn btn-sm" style="background:var(--slate-100);color:var(--slate-700);gap:4px">${icon('eye')}View</button>`;
  if (t.approval) return `<button onclick="viewMatchDetail('${day.isoDate}','${esc(t.id)}')" class="btn btn-sm" style="background:var(--amber-50);color:var(--amber-700);gap:4px">${icon('clock')}Menunggu approval</button>`;
  if (!day.partnerFile) return `<span class="td-muted" style="font-size:11px">Upload partner dulu</span>`;
  return `<button onclick="manualMatch('${day.isoDate}','${esc(t.id)}')" class="btn btn-sm btn-primary">${dayLocked(day) ? 'Ajukan Penyesuaian' : 'Match Manual'}</button>`;
}
function detailFiltered(day) {
  const q = (el('detail-search').value || '').toLowerCase();
  return day.transactions.filter(t => (_detailStatusFilter === 'Semua' || t.status === _detailStatusFilter) &&
    (!q || t.school.toLowerCase().includes(q) || t.va.includes(q) || t.id.toLowerCase().includes(q) || (t.partnerRef && t.partnerRef.toLowerCase().includes(q))));
}
function renderDetailTable() {
  const day = findDay(_currentReconDate); if (!day) return;
  const sum = getDaySummary(day);
  setText('detail-sum-bank', fmt(sum.totalBank)); setText('detail-sum-system', sum.waiting ? '—' : fmt(sum.totalSystem));
  const diffEl = el('detail-sum-diff'); diffEl.textContent = sum.waiting ? '—' : (sum.diff === 0 ? 'Rp 0' : fmtDiff(sum.diff)); diffEl.className = 'ent-metric-value'; diffEl.style.color = sum.diff === 0 && !sum.waiting ? '#166534' : '#991b1b';
  updateDetailHeader(day);
  const pg = Lib.page(detailFiltered(day), pgState('detail').page, pgState('detail').size); PAGER.detail.page = pg.page;
  el('recon-detail-tbody').innerHTML = pg.items.length ? pg.items.map((t, i) => {
    const diff = t.bank - t.system;
    return `<tr class="${t.status === 'Tidak Match' ? 'row-danger' : ''}">
      <td class="td-center td-muted">${pg.from + i}</td>
      <td><div class="td-trx">${esc(t.id)}</div><div class="td-subtext">${esc(t.va)}</div></td><td class="td-bold">${esc(t.school)}</td>
      <td class="td-muted" style="white-space:nowrap">${esc(t.accountName)}</td><td style="white-space:nowrap">${channelTag(t.channel)}</td>
      <td class="td-right td-bold" style="white-space:nowrap">${t.hasPsp ? fmt(t.bank) : '—'}</td>
      <td style="white-space:nowrap"><span style="font-family:var(--font-mono);font-size:11px;color:var(--indigo-600)">${esc(t.partnerRef)}</span></td>
      <td class="td-muted" style="white-space:nowrap">${esc(t.partnerAccount)}</td>
      <td class="td-right td-bold" style="white-space:nowrap">${t.hasPartner || t.adjusted ? fmt(t.system) : '—'}</td>
      <td class="td-right" style="white-space:nowrap"><span class="${diff === 0 ? 'td-success' : 'td-danger'} td-bold">${diff === 0 ? 'Rp 0' : fmtDiff(diff)}</span></td>
      <td class="td-center" style="white-space:nowrap">${statusBadge(t.status)}${t.adjusted ? '<div class="td-subtext">disesuaikan</div>' : ''}</td>
      <td style="font-size:12px;color:var(--slate-500);min-width:200px">${esc(t.note)}${t.memo ? `<div class="td-subtext">Catatan: ${esc(t.memo)}</div>` : ''}</td>
      <td class="td-right" style="white-space:nowrap">${trxActionBtn(day, t)}</td></tr>`;
  }).join('') : `<tr><td colspan="13" style="text-align:center;padding:32px;font-size:13px;color:var(--slate-400)">Tidak ada transaksi yang sesuai filter.</td></tr>`;
  drawPager('detail', pg, 'recon-detail-tbody'); updateDetailPie(day.transactions); relucide();
  if (_detailTab === 'perbedaan') renderDiffTable();
}
function renderDiffTable() {
  const day = findDay(_currentReconDate); if (!day) return;
  const diffs = day.transactions.filter(t => t.status !== 'Match');
  let totalSelisih = 0, nUn = 0, nPe = 0; diffs.forEach(t => { totalSelisih += Math.abs(t.bank - t.system); if (t.status === 'Tidak Match') nUn++; else nPe++; });
  el('diff-summary').innerHTML = `
    <div class="diff-summary-item"><div class="diff-summary-label">Transaksi Berbeda</div><div class="diff-summary-value" style="color:#991b1b">${diffs.length.toLocaleString('id-ID')}</div></div>
    <div class="diff-summary-item"><div class="diff-summary-label">Total Selisih (mutlak)</div><div class="diff-summary-value" style="color:#991b1b">${totalSelisih ? fmt(totalSelisih) : 'Rp 0'}</div></div>
    <div class="diff-summary-item"><div class="diff-summary-label">Tidak Match</div><div class="diff-summary-value">${nUn.toLocaleString('id-ID')}</div></div>
    <div class="diff-summary-item"><div class="diff-summary-label">Pending</div><div class="diff-summary-value" style="color:#92400e">${nPe.toLocaleString('id-ID')}</div></div>`;
  const pg = Lib.page(diffs, pgState('diff').page, pgState('diff').size); PAGER.diff.page = pg.page;
  el('recon-diff-tbody').innerHTML = pg.items.length ? pg.items.map((t, i) => {
    const diff = t.bank - t.system;
    return `<tr class="row-danger"><td class="td-center td-muted">${pg.from + i}</td>
      <td><div class="td-trx">${esc(t.id)}</div><div class="td-subtext">${esc(t.va)}</div></td><td class="td-bold">${esc(t.school)}</td><td>${channelTag(t.channel)}</td>
      <td class="td-right td-bold">${t.hasPsp ? fmt(t.bank) : '—'}</td><td class="td-right td-bold">${t.hasPartner ? fmt(t.system) : '—'}</td>
      <td class="td-right td-danger">${diff === 0 ? 'Rp 0' : fmtDiff(diff)}</td>
      <td style="font-size:12px;color:var(--slate-600)">${esc(Lib.KATEGORI[t.kategori] || t.kategori)}</td>
      <td style="font-size:12px;color:var(--slate-500);min-width:180px">${esc(t.note)}${t.memo ? `<div class="td-subtext">Catatan: ${esc(t.memo)}</div>` : ''}</td>
      <td class="td-center">${statusBadge(t.status)}</td><td class="td-right">${trxActionBtn(day, t)}</td></tr>`;
  }).join('') : `<tr><td colspan="11" style="text-align:center;padding:32px;font-size:13px;color:var(--slate-400)">Tidak ada perbedaan — semua transaksi match.</td></tr>`;
  drawPager('diff', pg, 'recon-diff-tbody'); relucide();
}

/* ============================================================
   MATCH MANUAL — pembanding, penyesuaian nominal, bukti, approval
   ============================================================ */
let _pendingMatchDate = null, _pendingMatchTrxId = null;
function _findTrx(iso, id) { const day = findDay(iso); return { day, trx: day && day._idx.get(id) }; }

function _fillCompareTable(day, trx, withOriginal) {
  const sd = trx.srcBank - trx.srcSystem, same = sd === 0;
  const rows = [];
  const add = (f, a, b, res, cls) => rows.push(`<tr class="${cls || ''}"><td class="f">${f}</td><td>${a}</td><td>${b}</td><td class="r">${res}</td></tr>`);
  add('ID Reff', `<span class="mono">${esc(trx.id)}</span>`, `<span class="mono">${trx.hasPartner ? esc(trx.id) : '—'}</span>`, trx.hasPsp && trx.hasPartner ? '<span class="badge success">Sama</span>' : '<span class="badge danger">Tidak ada pasangan</span>');
  add('ID Reff Partner', '—', `<span class="mono">${esc(trx.partnerRef)}</span>`, '—');
  add('No. VA', `<span class="mono">${esc(trx.va)}</span>`, '—', '—');
  add('Sekolah', esc(trx.school), '—', '—');
  add('Nama Akun', esc(trx.accountName), esc(trx.partnerAccount), '—');
  add('Channel', channelTag(trx.channel), '—', '—');
  add('Tanggal', esc(day.displayDate), esc(day.displayDate), '<span class="badge success">Sama</span>');
  add('<b>Nominal (sumber)</b>', `<b>${trx.hasPsp ? fmt(trx.srcBank) : '—'}</b>`, `<b>${trx.hasPartner ? fmt(trx.srcSystem) : '—'}</b>`, same && trx.hasPsp && trx.hasPartner ? '<span class="badge success">Sama</span>' : '<span class="badge danger">Berbeda</span>', 'nom');
  add('<b>Selisih (sumber)</b>', '', '', `<b class="${same ? 'td-success' : 'td-danger'}">${same ? 'Rp 0' : fmtDiff(sd)}</b>`, 'nom');
  if (trx.adjusted) add('Nominal efektif (penyesuaian)', fmt(trx.bank), fmt(trx.system), '<span class="badge info">disesuaikan</span>', 'orig');
  setHtml('cmp-tbody', rows.join('')); setText('mm-trx-label', '— ' + trx.id + ' · ' + (Lib.KATEGORI[trx.kategori] || ''));
}
function setHtml(id, h) { const e = el(id); if (e) e.innerHTML = h; }

function _resetMatchForm(trx) {
  const set = (v, dis) => { const r = document.querySelector(`input[name="adj-mode"][value="${v}"]`); r.disabled = !!dis; r.checked = false; return r; };
  const rPsp = set('psp', !trx.hasPsp || trx.srcBank <= 0), rPar = set('partner', !trx.hasPartner || trx.srcSystem <= 0), rCus = set('custom', false);
  (!rPsp.disabled ? rPsp : (!rPar.disabled ? rPar : rCus)).checked = true;
  el('adj-custom').value = '';
  setText('adj-psp-val', trx.hasPsp ? fmt(trx.srcBank) : '(tidak ada)'); setText('adj-partner-val', trx.hasPartner ? fmt(trx.srcSystem) : '(tidak ada)');
  el('mm-cause').value = ''; el('mm-proof').value = ''; setText('mm-proof-name', 'Pilih file (PDF / gambar / Excel)'); el('mm-proof-drop').classList.remove('has');
  el('match-approval-note').value = ''; el('mm-verified').checked = false;
}
function _matchFinal(trx) {
  const mode = document.querySelector('input[name="adj-mode"]:checked').value;
  let final;
  if (mode === 'psp') final = trx.srcBank; else if (mode === 'partner') final = trx.srcSystem;
  else { const v = el('adj-custom').value; final = v === '' ? NaN : Number(v); }
  return { mode, final };
}
function updateMatchImpact() {
  const { day, trx } = _findTrx(_pendingMatchDate, _pendingMatchTrxId); if (!trx) return;
  const { mode, final } = _matchFinal(trx);
  const box = el('mm-impact'), warn = el('mm-warn');
  el('adj-custom').disabled = mode !== 'custom';
  if (!Number.isInteger(final) || final < 0) { box.innerHTML = ''; warn.className = 'mm-warn show'; warn.textContent = 'Isi nominal koreksi manual (bilangan bulat rupiah) terlebih dahulu.'; el('mm-approval-info').innerHTML = ''; return; }
  const sum = getDaySummary(day);
  const afterBank = sum.totalBank - trx.bank + final, afterSys = sum.totalSystem - trx.system + final;
  const chg = (a, b) => a === b ? `${fmt(a)} <i>tidak berubah</i>` : `${fmt(a)} <span class="arr">→</span> <b>${fmt(b)}</b>`;
  box.innerHTML = `<div class="impact-title">Dampak ke rekonsiliasi ${esc(day.displayDate)} (data sumber tidak diubah; dicatat sebagai penyesuaian)</div>
    <div class="impact-row"><span>Nominal PSP efektif (transaksi ini)</span><span>${chg(trx.bank, final)}</span></div>
    <div class="impact-row"><span>Nominal Partner efektif (transaksi ini)</span><span>${chg(trx.system, final)}</span></div>
    <div class="impact-row"><span>Selisih transaksi</span><span>${fmtDiff(trx.bank - trx.system)} <span class="arr">→</span> <b>Rp 0</b></span></div>
    <div class="impact-row"><span>Total PSP tanggal ini</span><span>${chg(sum.totalBank, afterBank)}</span></div>
    <div class="impact-row"><span>Total Partner tanggal ini</span><span>${chg(sum.totalSystem, afterSys)}</span></div>
    <div class="impact-row total"><span>Selisih total tanggal ini</span><span>${fmtDiff(sum.diff)} <span class="arr">→</span> <b>${fmtDiff(afterBank - afterSys)}</b></span></div>`;
  const bankCh = final !== trx.srcBank, sysCh = final !== trx.srcSystem, msgs = [];
  if (bankCh) msgs.push(`Nominal <b>PSP</b> dikoreksi ${trx.hasPsp ? fmt(trx.srcBank) : 'Rp 0'} → ${fmt(final)}.`);
  if (sysCh) msgs.push(`Nominal <b>Partner</b> dikoreksi ${trx.hasPartner ? fmt(trx.srcSystem) : 'Rp 0'} → ${fmt(final)}.`);
  if (msgs.length) { warn.className = 'mm-warn show'; warn.innerHTML = msgs.join('<br>') + '<br>Bukti pendukung <b>wajib</b> dilampirkan.'; } else { warn.className = 'mm-warn'; warn.innerHTML = ''; }
  el('mm-proof-req').style.display = msgs.length ? '' : 'none';
  const needs = dayLocked(day) || msgs.length > 0;
  el('mm-approval-info').innerHTML = needs
    ? `<div class="mm-warn show" style="background:#eef2ff;color:#3730a3;border-color:#c7d2fe">${dayLocked(day) ? 'Tanggal terkunci' : 'Nominal berubah'} — pengajuan ini <b>menunggu persetujuan pengguna lain</b> di menu Persetujuan sebelum berlaku.</div>`
    : `<div class="mm-warn show" style="background:#ecfdf5;color:#047857;border-color:#a7f3d0">Nominal tidak berubah dan periode terbuka — berlaku langsung, tercatat di Audit.</div>`;
  setText('mm-submit-label', needs ? 'Ajukan untuk Persetujuan' : 'Match Manual');
}
function onProofSelected(input) {
  const f = input.files && input.files[0];
  setText('mm-proof-name', f ? `${f.name} (${Math.max(1, Math.round(f.size / 1024))} KB)` : 'Pilih file (PDF / gambar / Excel)');
  el('mm-proof-drop').classList.toggle('has', !!f);
}
function manualMatch(iso, id) {
  const { day, trx } = _findTrx(iso, id); if (!trx) return;
  _pendingMatchDate = iso; _pendingMatchTrxId = id;
  _fillCompareTable(day, trx, false); _resetMatchForm(trx); _updateMatchModalStats(iso);
  el('match-compare-footer').style.display = 'block'; el('match-view-footer').style.display = 'none';
  setText('modal-match-compare-title', dayLocked(day) ? 'Ajukan Penyesuaian (periode terkunci)' : 'Verifikasi Match Manual');
  updateMatchImpact(); toggleModal('modal-match-compare', true); relucide();
}
function approveManualMatch() {
  const { day, trx } = _findTrx(_pendingMatchDate, _pendingMatchTrxId); if (!trx) return;
  const { mode, final } = _matchFinal(trx);
  const cause = el('mm-cause').value, note = (el('match-approval-note').value || '').trim(), file = el('mm-proof').files[0];
  const changed = final !== trx.srcBank || final !== trx.srcSystem;
  if (!Number.isInteger(final) || final < 0) { showToast('Isi nominal koreksi manual dengan benar.', 'rose'); return; }
  if (!cause) { showToast('Pilih penyebab selisih terlebih dahulu.', 'rose'); return; }
  if (changed && !file) { showToast('Nominal berubah — lampirkan bukti pendukung.', 'rose'); return; }
  if (note.length < 10) { showToast('Keterangan minimal 10 karakter.', 'rose'); return; }
  if (!el('mm-verified').checked) { showToast('Centang pernyataan verifikasi terlebih dahulu.', 'rose'); return; }
  const r = submitAdjustment({ isoDate: day.isoDate, trxId: trx.id, mode: changed ? mode : 'match', final, cause, note, proofName: file ? file.name : null, user: currentUser() });
  if (!r.ok) { showToast(r.reason, 'rose'); return; }
  closeMatchModal();
  showToast(r.needsApproval ? `Pengajuan ${r.adj.id} dikirim — menunggu persetujuan pengguna lain di menu Persetujuan.` : `${trx.id} (${trx.school}) di-match manual. Tercatat di Audit.`, r.needsApproval ? 'indigo' : 'emerald');
  refreshAll();
}
function viewMatchDetail(iso, id) {
  const { day, trx } = _findTrx(iso, id); if (!trx) return;
  _fillCompareTable(day, trx, true); _updateMatchModalStats(iso);
  const hist = adjForTrx(iso, id);
  const stCls = { Disetujui: 'success', Menunggu: 'warning', Ditolak: 'danger', Kedaluwarsa: 'muted', Dibatalkan: 'muted' };
  setHtml('mm-history', hist.length ? hist.map(h => `<div class="hist-item">
      <div class="hist-head"><b>${esc(h.id)} · ${esc(fmtTs(h.ts))}</b><span><span class="badge ${stCls[h.status] || 'muted'}">${esc(h.status)}</span> oleh ${esc(h.requester)}${h.approver && h.approver !== h.requester ? ' · disetujui ' + esc(h.approver) : ''}</span></div>
      <div class="hist-row"><span>PSP sumber</span><span>${fmt(h.before.bank)} <i class="arr">→</i> <b>${fmt(h.final)}</b></span></div>
      <div class="hist-row"><span>Partner sumber</span><span>${fmt(h.before.system)} <i class="arr">→</i> <b>${fmt(h.final)}</b></span></div>
      <div class="hist-row"><span>Status</span><span>${esc(h.before.status)} <i class="arr">→</i> <b>Match</b></span></div>
      <div class="hist-row"><span>Penyebab</span><span>${esc(h.cause)}</span></div>
      <div class="hist-row"><span>Bukti</span><span>${h.proof ? esc(h.proof) : '<i>tidak dilampirkan</i>'}</span></div>
      <div class="hist-row"><span>Keterangan</span><span style="max-width:60%;text-align:right">${esc(h.note)}</span></div>
      ${h.decisionNote ? `<div class="hist-row"><span>Catatan keputusan</span><span style="max-width:60%;text-align:right">${esc(h.decisionNote)}</span></div>` : ''}
      ${h.changed ? '<div class="hist-flag">Nominal dikoreksi lewat penyesuaian — data sumber tetap utuh</div>' : ''}</div>`).join('')
    : '<div class="hist-empty">Tidak ada penyesuaian — transaksi cocok otomatis (ID reff dan nominal sama).</div>');
  el('match-approval-note-view').value = trx.note || '';
  el('match-compare-footer').style.display = 'none'; el('match-view-footer').style.display = 'block';
  setText('modal-match-compare-title', 'Detail Transaksi — ' + trx.id);
  toggleModal('modal-match-compare', true); relucide();
}
function closeMatchModal() { toggleModal('modal-match-compare', false); }

/* ============================================================
   FEE VA & CASHBACK — tabel per sekolah, tarik
   ============================================================ */
const _feeSel = { feeva: new Set(), cashback: new Set() };
function _feeSelectAllAvailable() { ['feeva', 'cashback'].forEach(k => { _feeSel[k].clear(); ledgerBySchool(k).forEach(r => { if (r.avail > 0) _feeSel[k].add(r.school); }); }); }
function feeFiltered(kind) {
  const q = ((el('search-' + kind) || {}).value || '').toLowerCase(), st = (el('status-' + kind) || {}).value || '';
  return ledgerBySchool(kind).filter(r => (!st || r.status === st) && (!q || (r.school + ' ' + r.schoolId + ' ' + r.channel).toLowerCase().includes(q)));
}
function renderFeeTable(kind, resetPage) {
  const tbody = el(kind + '-table-body'); if (!tbody) return;
  if (resetPage) pgState(kind).page = 1;
  const all = ledgerBySchool(kind);
  const names = new Set(all.filter(r => r.avail > 0).map(r => r.school));
  Array.from(_feeSel[kind]).forEach(n => { if (!names.has(n)) _feeSel[kind].delete(n); });
  const rows = feeFiltered(kind), pg = Lib.page(rows, pgState(kind).page, pgState(kind).size); PAGER[kind].page = pg.page;
  const stCls = { Tersedia: 'success', Ditahan: 'warning', Diproses: 'info', 'Sudah Ditarik': 'muted' };
  tbody.innerHTML = pg.items.length ? pg.items.map(r => {
    const ok = r.avail > 0, checked = ok && _feeSel[kind].has(r.school), nm = esc(r.school);
    const chk = `<td class="center"><input type="checkbox" ${checked ? 'checked' : ''} ${ok ? '' : 'disabled'} onchange="toggleFeeRow('${kind}','${nm}',this.checked)"></td>`;
    const name = `<td class="td-bold">${nm}<div class="td-subtext">${esc(r.schoolId)}</div></td>`;
    const held = `<td class="td-right ${r.held ? 'td-warn' : 'td-muted'}">${fmt(r.held)}</td>`;
    const badge = `<td class="td-center"><span class="badge ${stCls[r.status]}">${r.status}</span></td>`;
    const act = `<td class="td-right">${ok ? `<button class="btn btn-sm btn-primary" onclick="openTarik('${kind}',['${nm}'])">Tarik</button>` : '<span class="td-muted">—</span>'}</td>`;
    return kind === 'feeva'
      ? `<tr class="${checked ? 'row-sel' : ''}">${chk}${name}<td>${channelTag(r.channel)}</td><td class="td-right">${r.trx.toLocaleString('id-ID')}</td><td class="td-right">${fmt(r.availPers)}</td><td class="td-right">${fmt(r.availSek)}</td><td class="td-right td-bold">${fmt(r.avail)}</td>${held}${badge}${act}</tr>`
      : `<tr class="${checked ? 'row-sel' : ''}">${chk}${name}<td class="td-right">${r.trx.toLocaleString('id-ID')}</td><td class="td-right">${fmt(r.rate)}</td><td class="td-right td-bold">${fmt(r.avail)}</td>${held}${badge}${act}</tr>`;
  }).join('') : `<tr><td colspan="10" style="text-align:center;padding:28px;color:var(--slate-400)">Tidak ada sekolah yang sesuai filter.</td></tr>`;
  drawPager(kind, pg, kind + '-table-body'); _syncFeeControls(kind, rows); relucide();
}
function _syncFeeControls(kind, visible) {
  const availAll = ledgerBySchool(kind).filter(r => r.avail > 0), sel = availAll.filter(r => _feeSel[kind].has(r.school));
  const total = sel.reduce((s, r) => s + r.avail, 0), held = ledgerBySchool(kind).reduce((s, r) => s + r.held, 0);
  setHtml('sel-info-' + kind, `<b>${sel.length}</b> dari ${availAll.length} sekolah dipilih &middot; <b>${fmt(total)}</b>${held ? ` &middot; <span class="td-warn">${fmt(held)} ditahan (transaksi belum Match)</span>` : ''}`);
  const btn = el('tarik-btn-' + kind);
  if (btn) { const allSel = availAll.length > 0 && sel.length === availAll.length; btn.querySelector('span').textContent = allSel ? 'Tarik Semua' : `Tarik Terpilih (${sel.length})`; btn.disabled = sel.length === 0; }
  const head = el('select-all-' + kind);
  if (head) { const vis = visible.filter(r => r.avail > 0), n = vis.filter(r => _feeSel[kind].has(r.school)).length; head.checked = vis.length > 0 && n === vis.length; head.indeterminate = n > 0 && n < vis.length; head.disabled = vis.length === 0; }
}
function toggleFeeRow(kind, name, checked) { const n = name.replace(/&amp;/g, '&'); if (checked) _feeSel[kind].add(n); else _feeSel[kind].delete(n); renderFeeTable(kind); }
function toggleSelectAllFee(kind, checked) {
  feeFiltered(kind).forEach(r => { if (r.avail > 0) { if (checked) _feeSel[kind].add(r.school); else _feeSel[kind].delete(r.school); } });
  renderFeeTable(kind);
}

/* ---- alur tarik: popup jumlah -> overlay ajukan -> hasil ---- */
let _tarik = null, _tarikBusy = false;
function openTarik(kind, schools) {
  const names = (schools || Array.from(_feeSel[kind])).map(n => n.replace(/&amp;/g, '&'));
  const rows = ledgerBySchool(kind).filter(r => names.includes(r.school) && r.avail > 0);
  if (!rows.length) { showToast('Pilih minimal satu sekolah yang masih memiliki saldo tersedia.', 'rose'); return; }
  const total = rows.reduce((s, r) => s + r.avail, 0), held = rows.reduce((s, r) => s + r.held, 0);
  _tarik = { kind, rows, total, schools: rows.map(r => r.school), scope: schools ? 'Per sekolah' : 'Tarik semua / terpilih' };
  setText('tarik-title', 'Tarik ' + FEE_LABEL[kind]);
  setText('tarik-total-label', `Total ${FEE_LABEL[kind]} yang akan ditarik`); setText('tarik-total-value', fmt(total));
  setText('tarik-total-sub', `${rows.length} sekolah · ${rows.reduce((s, r) => s + r.trx, 0).toLocaleString('id-ID')} transaksi${held ? ' · ' + fmt(held) + ' ditahan (tidak ikut)' : ''}`);
  setHtml('tarik-list-body', rows.map(r => `<tr><td class="td-bold">${esc(r.school)}<div class="td-subtext">${esc(r.schoolId)}${r.channel ? ' · ' + esc(r.channel) : ''}</div></td><td class="td-right td-bold">${fmt(r.avail)}</td></tr>`).join(''));
  toggleModal('overlay-tarik', false); toggleModal('modal-tarik', true); relucide();
}
function tarikNext() {
  if (!_tarik) return;
  setText('tc-jenis', FEE_LABEL[_tarik.kind]); setText('tc-count', _tarik.rows.length + ' sekolah'); setText('tc-total', fmt(_tarik.total));
  el('tc-pass').value = ''; el('tc-note').value = '';
  el('tarik-confirm').style.display = 'block'; el('tarik-done').style.display = 'none';
  toggleModal('modal-tarik', false); toggleModal('overlay-tarik', true); setTimeout(() => el('tc-pass').focus(), 50);
}
function tarikBack() { toggleModal('overlay-tarik', false); toggleModal('modal-tarik', true); }
function closeTarik() { toggleModal('modal-tarik', false); toggleModal('overlay-tarik', false); _tarikBusy = false; }
function tarikConfirm() {
  if (!_tarik || _tarikBusy) return;
  const pass = el('tc-pass').value;
  if (!pass) { showToast('Masukkan password untuk konfirmasi.', 'rose'); return; }
  if (pass !== DEMO_USERS[currentUser()]) { showToast('Password salah. Pengajuan dibatalkan.', 'rose'); return; }
  _tarikBusy = true;
  const rek = el('tc-rek').value, note = el('tc-note').value.trim();
  const r = createWithdrawal({ kind: _tarik.kind, schools: _tarik.schools, rek, note, user: currentUser() });
  _tarikBusy = false;
  if (!r.ok) { showToast(r.reason, 'rose'); if (r.duplicate) closeTarik(); refreshAll(); return; }
  setText('td-ref', r.wd.id); setText('td-jenis', FEE_LABEL[r.wd.kind]); setText('td-count', Object.keys(r.wd.bySchool).length + ' sekolah'); setText('td-rek', rek); setText('td-total', fmt(r.wd.total));
  el('tarik-confirm').style.display = 'none'; el('tarik-done').style.display = 'block';
  showToast(`${r.wd.id} diajukan (${fmt(r.wd.total)}). Menunggu persetujuan pengguna lain.`, 'indigo');
  _tarik = null; refreshAll();
}

/* ---- tab Penarikan & Jurnal ---- */
function wdBadge(s) {
  const c = { 'Menunggu Persetujuan': 'warning', Disetujui: 'info', Diproses: 'info', Selesai: 'success', Ditolak: 'danger', Gagal: 'danger', Dibatalkan: 'muted' }[s] || 'muted';
  return `<span class="badge ${c}">${esc(s)}</span>`;
}
function renderWdTab() {
  if (!el('wd-tbody')) return;
  const w = STATE.withdrawals, pend = w.filter(x => x.status === 'Menunggu Persetujuan'), done = w.filter(x => x.status === 'Selesai');
  const avail = ['feeva', 'cashback'].reduce((s, k) => s + ledgerBySchool(k).reduce((a, r) => a + r.avail, 0), 0);
  setHtml('wd-metrics', `
    <div class="ent-metric"><div class="ent-metric-label">Saldo Tersedia (Fee VA + Cashback)</div><div class="ent-metric-value">${fmt(avail)}</div><div class="ent-metric-delta">hanya dari transaksi Match + saldo awal</div></div>
    <div class="ent-metric"><div class="ent-metric-label">Menunggu Persetujuan</div><div class="ent-metric-value" style="color:#92400e">${fmt(pend.reduce((s, x) => s + x.total, 0))}</div><div class="ent-metric-delta">${pend.length} penarikan</div></div>
    <div class="ent-metric"><div class="ent-metric-label">Sudah Ditarik &amp; Dijurnal</div><div class="ent-metric-value" style="color:#166534">${fmt(done.reduce((s, x) => s + x.total, 0))}</div><div class="ent-metric-delta">${done.length} penarikan selesai</div></div>`);
  const rows = w.slice().sort((a, b) => b.ts - a.ts); const pg = Lib.page(rows, pgState('wd').page, pgState('wd').size); PAGER.wd.page = pg.page;
  el('wd-tbody').innerHTML = pg.items.length ? pg.items.map(x => `<tr>
    <td class="td-trx">${esc(x.id)}</td><td class="td-muted" style="white-space:nowrap">${esc(fmtTs(x.ts))}</td><td>${FEE_LABEL[x.kind]}</td>
    <td class="td-right">${Object.keys(x.bySchool).length}</td><td class="td-right td-bold">${fmt(x.total)}</td><td class="td-center">${wdBadge(x.status)}</td>
    <td class="td-muted">${esc(x.requester)} → ${x.approver ? esc(x.approver) : '—'}</td><td class="td-muted" style="font-family:var(--font-mono);font-size:11px">${esc(x.bankRef || '—')}</td>
    <td class="td-right"><button class="btn btn-sm" style="background:var(--slate-100);color:var(--slate-700)" onclick="showWdDetail('${x.id}')">Detail</button></td></tr>`).join('')
    : `<tr><td colspan="9" style="text-align:center;padding:28px;color:var(--slate-400)">Belum ada penarikan.</td></tr>`;
  drawPager('wd', pg, 'wd-tbody');
  const jr = STATE.journals.slice().sort((a, b) => b.ts - a.ts);
  el('jr-tbody').innerHTML = jr.length ? jr.map(j => j.lines.map((l, i) => `<tr class="${i === 0 ? 'jr-first' : ''}">
    <td class="td-trx">${i === 0 ? esc(j.id) : ''}</td><td class="td-muted" style="white-space:nowrap">${i === 0 ? esc(fmtTs(j.ts)) : ''}</td><td class="td-muted">${i === 0 ? esc(j.wdId) : ''}</td>
    <td style="font-family:var(--font-mono);font-size:12px">${esc(l.acc)}</td><td style="${l.c ? 'padding-left:28px' : ''}">${esc(l.name)}</td>
    <td class="td-right td-bold">${l.d ? fmt(l.d) : ''}</td><td class="td-right td-bold">${l.c ? fmt(l.c) : ''}</td></tr>`).join('')).join('')
    : `<tr><td colspan="7" style="text-align:center;padding:28px;color:var(--slate-400)">Belum ada jurnal.</td></tr>`;
  renderLedger(false);
}
function ledgerFiltered() {
  const q = ((el('ledger-search') || {}).value || '').toLowerCase(), k = (el('ledger-kind') || {}).value || '', st = (el('ledger-status') || {}).value || '';
  return getLedger().filter(e => (!k || e.kind === k) && (!st || e.status === st) && (!q || (e.school + ' ' + e.trxId + ' ' + (e.wdId || '') + ' ' + e.id).toLowerCase().includes(q)));
}
function renderLedger(resetPage) {
  if (!el('ledger-tbody')) return; if (resetPage) pgState('ledger').page = 1;
  const pg = Lib.page(ledgerFiltered(), pgState('ledger').page, pgState('ledger').size); PAGER.ledger.page = pg.page;
  const stCls = { Tersedia: 'success', Ditahan: 'warning', Direservasi: 'info', Ditarik: 'muted' };
  el('ledger-tbody').innerHTML = pg.items.length ? pg.items.map(e => `<tr><td class="td-muted" style="white-space:nowrap">${esc(e.date)}</td><td class="td-trx">${esc(e.id)}</td><td class="td-bold">${esc(e.school)}</td><td>${FEE_LABEL[e.kind]}</td>
    <td class="td-right">${e.kind === 'feeva' ? fmt(e.feePers) : '—'}</td><td class="td-right">${e.kind === 'feeva' ? fmt(e.feeSek) : '—'}</td><td class="td-right td-bold">${fmt(e.amount)}</td>
    <td class="td-center"><span class="badge ${stCls[e.status]}">${e.status}</span></td><td class="td-muted">${esc(e.wdId || '')}</td></tr>`).join('')
    : `<tr><td colspan="9" style="text-align:center;padding:28px;color:var(--slate-400)">Tidak ada entri.</td></tr>`;
  drawPager('ledger', pg, 'ledger-tbody');
}
function showWdDetail(id) {
  const w = findWd(id); if (!w) return;
  const jr = STATE.journals.filter(j => j.wdId === id);
  showInfo('Penarikan ' + w.id, `
    <div class="tarik-sum">
      <div><span>Jenis</span><b>${FEE_LABEL[w.kind]}</b></div><div><span>Status</span><b>${esc(w.status)}</b></div>
      <div><span>Pengaju / Penyetuju</span><b>${esc(w.requester)} / ${esc(w.approver || '—')}</b></div><div><span>Rekening tujuan</span><b style="font-weight:600">${esc(w.rek)}</b></div>
      <div><span>Ref. bank</span><b>${esc(w.bankRef || '—')}</b></div>${w.failReason ? `<div><span>Alasan gagal / ditolak</span><b style="font-weight:600">${esc(w.failReason)}</b></div>` : ''}
      <div class="grand"><span>Total</span><b>${fmt(w.total)}</b></div></div>
    <div class="mm-title">Per sekolah</div>
    <table class="cmp-table"><tbody>${Object.entries(w.bySchool).map(([n, v]) => `<tr><td>${esc(n)}</td><td class="r">${fmt(v.amount)}</td></tr>`).join('')}</tbody></table>
    <div class="mm-title">Riwayat</div>
    <table class="cmp-table"><tbody>${w.history.map(h => `<tr><td class="f">${esc(fmtTs(h.ts))}</td><td>${esc(h.user)}</td><td>${esc(h.aksi)}</td></tr>`).join('')}</tbody></table>
    ${jr.length ? `<div class="mm-title">Jurnal ${esc(jr[0].id)}</div><table class="cmp-table"><tbody>${jr[0].lines.map(l => `<tr><td class="f">${esc(l.acc)}</td><td>${esc(l.name)}</td><td class="r">${l.d ? 'D ' + fmt(l.d) : 'K ' + fmt(l.c)}</td></tr>`).join('')}</tbody></table>` : ''}`);
}

/* ============================================================
   PERSETUJUAN
   ============================================================ */
function updateNavBadges() {
  const n = pendingCount(), b = el('nav-approval-count');
  if (b) { b.textContent = n; b.style.display = n ? '' : 'none'; }
}
function renderApproval() {
  if (!el('ap-adj-tbody')) return;
  const me = currentUser(), p = pendingApprovals();
  setText('ap-user', `${me} (${userLabel(me)})`);
  setText('ap-adj-count', p.adjustments.length); setText('ap-wd-count', p.withdrawals.length); setText('ap-ro-count', p.reopen.length);
  const btns = (own, okFn, noFn, cancelFn, id) => own
    ? `<button class="btn btn-sm" style="background:var(--slate-100);color:var(--slate-700)" onclick="${cancelFn}('${id}')">Batalkan</button>`
    : `<div class="btn-row"><button class="btn btn-sm btn-primary" onclick="${okFn}('${id}')">Setujui</button><button class="btn btn-sm" style="background:var(--rose-50);color:var(--rose-700)" onclick="${noFn}('${id}')">Tolak</button></div>`;
  const empty = (cols, t) => `<tr><td colspan="${cols}" style="text-align:center;padding:22px;color:var(--slate-400)">${t}</td></tr>`;
  el('ap-adj-tbody').innerHTML = p.adjustments.length ? p.adjustments.map(a => `<tr>
    <td class="td-trx">${esc(a.id)}</td><td class="td-muted" style="white-space:nowrap">${esc(fmtTs(a.ts))}</td>
    <td class="td-bold">${esc(a.trxId)}<div class="td-subtext">${esc(a.school)} · ${esc(displayDate(a.isoDate))}${a.locked ? ' · periode terkunci' : ''}</div></td>
    <td class="td-right">${fmt(a.before.bank)} / ${fmt(a.before.system)}</td><td class="td-right td-bold">${fmt(a.final)}</td>
    <td style="font-size:12px;min-width:200px">${esc(a.cause)}<div class="td-subtext">${esc(a.note)}</div><div class="td-subtext">Bukti: ${a.proof ? esc(a.proof) : '—'}</div></td>
    <td class="td-muted">${esc(a.requester)}</td><td class="td-right">${btns(a.requester === me, 'apApproveAdj', 'apRejectAdj', 'apCancelAdj', a.id)}</td></tr>`).join('') : empty(8, 'Tidak ada penyesuaian yang menunggu.');
  el('ap-wd-tbody').innerHTML = p.withdrawals.length ? p.withdrawals.map(w => `<tr>
    <td class="td-trx">${esc(w.id)}</td><td class="td-muted" style="white-space:nowrap">${esc(fmtTs(w.ts))}</td><td>${FEE_LABEL[w.kind]}</td><td class="td-right">${Object.keys(w.bySchool).length}</td>
    <td class="td-right td-bold">${fmt(w.total)}</td><td style="font-size:12px">${esc(w.rek)}${w.note ? `<div class="td-subtext">${esc(w.note)}</div>` : ''}</td><td class="td-muted">${esc(w.requester)}</td>
    <td class="td-right"><div class="btn-row"><button class="btn btn-sm" style="background:var(--slate-100);color:var(--slate-700)" onclick="showWdDetail('${w.id}')">Detail</button>${btns(w.requester === me, 'apApproveWd', 'apRejectWd', 'apCancelWd', w.id)}</div></td></tr>`).join('') : empty(8, 'Tidak ada penarikan yang menunggu.');
  el('ap-ro-tbody').innerHTML = p.reopen.length ? p.reopen.map(r => `<tr>
    <td class="td-trx">${esc(r.id)}</td><td class="td-muted" style="white-space:nowrap">${esc(fmtTs(r.ts))}</td><td class="td-bold">${r.scope === 'day' ? 'Tanggal ' + esc(displayDate(r.key)) : 'Bulan ' + esc(r.key)}</td>
    <td style="font-size:12px">${esc(r.reason)}</td><td class="td-muted">${esc(r.requester)}</td>
    <td class="td-right">${r.requester === me ? '<span class="td-muted" style="font-size:11px">menunggu pengguna lain</span>' : `<div class="btn-row"><button class="btn btn-sm btn-primary" onclick="apApproveRo('${r.id}')">Setujui</button><button class="btn btn-sm" style="background:var(--rose-50);color:var(--rose-700)" onclick="apRejectRo('${r.id}')">Tolak</button></div>`}</td></tr>`).join('') : empty(6, 'Tidak ada permintaan buka kembali.');
  const hist = [];
  STATE.adjustments.filter(a => a.needsApproval && a.status !== 'Menunggu').forEach(a => hist.push({ ts: a.decidedAt || a.ts, jenis: 'Penyesuaian', id: a.id, obj: `${a.trxId} · ${a.school}`, res: a.status, req: a.requester, by: a.approver || '—', note: a.decisionNote || a.cause }));
  STATE.withdrawals.filter(w => !['Menunggu Persetujuan'].includes(w.status) && w.approver).forEach(w => hist.push({ ts: (w.history[w.history.length - 1] || {}).ts || w.ts, jenis: 'Penarikan', id: w.id, obj: `${FEE_LABEL[w.kind]} ${fmt(w.total)}`, res: w.status, req: w.requester, by: w.approver, note: w.failReason || w.bankRef || '' }));
  STATE.reopen.filter(r => r.status !== 'Menunggu').forEach(r => hist.push({ ts: r.decidedAt, jenis: 'Buka periode', id: r.id, obj: r.scope === 'day' ? displayDate(r.key) : r.key, res: r.status, req: r.requester, by: r.approver || '—', note: r.decisionNote || r.reason }));
  hist.sort((a, b) => b.ts - a.ts);
  el('ap-hist-tbody').innerHTML = hist.length ? hist.slice(0, 10).map(h => `<tr><td class="td-muted" style="white-space:nowrap">${esc(fmtTs(h.ts))}</td><td>${h.jenis}</td><td class="td-trx">${esc(h.id)}</td><td>${esc(h.obj)}</td>
    <td class="td-center">${wdBadge(h.res)}</td><td class="td-muted">${esc(h.req)}</td><td class="td-muted">${esc(h.by)}</td><td class="td-muted" style="font-size:12px">${esc(h.note)}</td></tr>`).join('') : empty(8, 'Belum ada keputusan.');
  el('ap-failbank').checked = BankSim.failNext; relucide();
}
function _apResult(r, okMsg) { showToast(r.ok ? okMsg : r.reason, r.ok ? 'emerald' : 'rose'); refreshAll(); return r.ok; }
function apApproveAdj(id) { _apResult(approveAdjustment(id, currentUser()), `Penyesuaian ${id} disetujui dan berlaku.`); }
function apRejectAdj(id) { askReason('Tolak penyesuaian ' + id, 'Alasan penolakan', v => _apResult(rejectAdjustment(id, currentUser(), v), `Penyesuaian ${id} ditolak.`), 'Tolak'); }
function apCancelAdj(id) { _apResult(cancelAdjustment(id, currentUser()), `Pengajuan ${id} dibatalkan.`); }
function apApproveRo(id) { _apResult(approveReopen(id, currentUser()), `Permintaan ${id} disetujui — periode dibuka kembali.`); }
function apRejectRo(id) { askReason('Tolak buka kembali ' + id, 'Alasan penolakan', v => _apResult(rejectReopen(id, currentUser(), v), `Permintaan ${id} ditolak.`), 'Tolak'); }
function apRejectWd(id) { askReason('Tolak penarikan ' + id, 'Alasan penolakan', v => _apResult(rejectWithdrawal(id, currentUser(), v), `Penarikan ${id} ditolak — saldo dikembalikan.`), 'Tolak'); }
function apCancelWd(id) { _apResult(cancelWithdrawal(id, currentUser()), `Penarikan ${id} dibatalkan — saldo dikembalikan.`); }
async function apApproveWd(id) {
  const a = approveWithdrawal(id, currentUser());
  if (!a.ok) { showToast(a.reason, 'rose'); refreshAll(); return; }
  showToast(`${id} disetujui. Mengirim ke bank (simulasi)…`, 'indigo'); refreshAll();
  const p = await processWithdrawal(id);
  showToast(p.ok ? `${id} selesai: bank ${p.wd.bankRef}, jurnal ${p.journal.id} dibuat.` : `${id} gagal: ${p.reason} Saldo dikembalikan.`, p.ok ? 'emerald' : 'rose');
  BankSim.failNext = false; refreshAll();
}

/* ============================================================
   LAPORAN
   ============================================================ */
function renderLaporan() {
  if (!el('rp-aging-tbody')) return;
  const dsel = el('rp-ba-day'), cur = dsel.value;
  dsel.innerHTML = STATE.days.filter(d => !d.synthetic).map(d => `<option value="${d.isoDate}">${d.displayDate}</option>`).join(''); if (cur) dsel.value = cur;
  const msel = el('rp-ba-month'), mc = msel.value;
  msel.innerHTML = batchData.filter(b => b.computed).map(b => `<option value="${b.id}">${b.displayPeriod}</option>`).join(''); if (mc) msel.value = mc;
  const asOf = el('rp-asof').value || AS_OF_DEFAULT, rep = Reports.agingRows(asOf);
  setText('rp-aging-sub', `Pengecualian terbuka (belum Match) menurut umur per ${asOf}. Hari uji volume tidak ikut dihitung.`);
  el('rp-aging-head').innerHTML = `<tr>${rep.head.map((h, i) => `<th class="${i ? 'right' : ''}">${esc(h)}</th>`).join('')}</tr>`;
  el('rp-aging-tbody').innerHTML = rep.rows.length > 1 ? rep.rows.map((r, ri) => `<tr class="${ri === rep.rows.length - 1 ? 'row-total' : ''}">${r.map((v, i) => `<td class="${i ? 'td-right' : 'td-bold'}">${i === 6 ? fmt(v) : (i ? Number(v).toLocaleString('id-ID') : esc(v))}</td>`).join('')}</tr>`).join('')
    : `<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--slate-400)">Tidak ada pengecualian terbuka.</td></tr>`;
}

/* ============================================================
   AUDIT
   ============================================================ */
let _auditCat = '';
function setAuditCat(cat) { _auditCat = cat; pgState('audit').page = 1; document.querySelectorAll('#audit-pills .audit-pill').forEach(b => b.classList.toggle('active', b.dataset.cat === cat)); renderAudit(); }
function auditFiltered() {
  const q = ((el('audit-search') || {}).value || '').toLowerCase(), u = (el('audit-user') || {}).value || '';
  return STATE.audit.filter(e => (!_auditCat || e.kat === _auditCat) && (!u || e.user === u) && (!q || [e.user, e.kat, e.aksi, e.objek, e.before, e.after, e.ket].join(' ').toLowerCase().includes(q))).sort((a, b) => b.ts - a.ts);
}
function renderAudit(resetPage) {
  const tbody = el('audit-tbody'); if (!tbody) return;
  if (resetPage) pgState('audit').page = 1;
  const recon = STATE.audit.filter(e => e.kat === 'Perubahan Data Rekon'), wd = STATE.audit.filter(e => e.kat === 'Penarikan Dana');
  setText('audit-m-total', STATE.audit.length.toLocaleString('id-ID')); setText('audit-m-recon', recon.length.toLocaleString('id-ID'));
  setText('audit-m-wd', fmt(wd.reduce((s, e) => s + (e.amount || 0), 0))); setText('audit-m-wd-sub', `${wd.filter(e => e.amount).length} penarikan selesai · ${wd.length} peristiwa`);
  const koreksi = recon.filter(e => /Koreksi|Penyesuaian|Ganti File/.test(e.aksi)).length;
  setText('audit-m-recon-sub', `${koreksi} koreksi/penyesuaian/ganti file · ${recon.length - koreksi} lainnya`);
  const sel = el('audit-user'), users = Array.from(new Set(STATE.audit.map(e => e.user))).sort();
  if (sel.options.length - 1 !== users.length) { const cur = sel.value; sel.innerHTML = '<option value="">Semua User</option>' + users.map(u => `<option>${esc(u)}</option>`).join(''); sel.value = cur; }
  const rows = auditFiltered(), pg = Lib.page(rows, pgState('audit').page, pgState('audit').size); PAGER.audit.page = pg.page;
  const katCls = { 'Perubahan Data Rekon': 'info', 'Penarikan Dana': 'warning', 'Akses': 'muted' };
  tbody.innerHTML = pg.items.length ? pg.items.map(e => `<tr><td class="td-muted" style="white-space:nowrap">${esc(fmtTs(e.ts))}</td><td class="td-bold">${esc(e.user)}</td>
    <td><span class="badge ${katCls[e.kat] || 'muted'}">${esc(e.kat)}</span></td><td style="min-width:150px;font-weight:600">${esc(e.aksi)}</td><td style="min-width:170px">${esc(e.objek)}</td>
    <td class="aud-before">${esc(e.before)}</td><td class="aud-after">${esc(e.after)}</td><td class="td-muted" style="min-width:240px;font-size:12px">${esc(e.ket)}</td></tr>`).join('')
    : `<tr><td colspan="8" style="text-align:center;padding:28px;color:var(--slate-400)">Tidak ada log yang sesuai filter.</td></tr>`;
  drawPager('audit', pg, 'audit-tbody'); setText('audit-count', `Total ${STATE.audit.length.toLocaleString('id-ID')} log tersimpan; ${rows.length.toLocaleString('id-ID')} sesuai filter.`);
}
function exportAudit(f) { exportRep(Reports.auditRows(auditFiltered()), f); }

/* ============================================================
   LOGIN (demo, sisi klien — bukan pengamanan sungguhan)
   ============================================================ */
function toggleLoginPass() { const i = el('login-pass'); i.type = i.type === 'password' ? 'text' : 'password'; }
function _applyUserToTopbar() { setText('admin-role', userLabel(currentUser())); const n = document.querySelector('.admin-name'); if (n) n.textContent = currentUser(); }
function submitLogin(ev) {
  ev.preventDefault();
  const u = el('login-user').value.trim(), p = el('login-pass').value, err = el('login-error');
  if (!Object.prototype.hasOwnProperty.call(DEMO_USERS, u) || DEMO_USERS[u] !== p) { err.textContent = 'Username atau password salah.'; el('login-pass').value = ''; return; }
  err.textContent = ''; sessionStorage.setItem('rekon_auth', '1'); sessionStorage.setItem('rekon_user', u);
  document.documentElement.classList.remove('locked'); _applyUserToTopbar();
  addAudit({ kat: 'Akses', aksi: 'Login', objek: 'Sesi aplikasi', before: '-', after: 'Berhasil', ket: `Login dengan username ${u}.` });
  switchTab('dashboard'); refreshAll();
  if (typeof Chart !== 'undefined' && Chart.instances) Object.values(Chart.instances).forEach(c => c.resize());
  relucide();
}
function logout() {
  if (sessionStorage.getItem('rekon_auth') === '1') addAudit({ kat: 'Akses', aksi: 'Logout', objek: 'Sesi aplikasi', before: 'Aktif', after: 'Selesai', ket: `Logout oleh ${currentUser()}.` });
  sessionStorage.removeItem('rekon_auth'); document.documentElement.classList.add('locked');
  el('login-pass').value = ''; el('login-user').value = ''; el('login-error').textContent = '';
  document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open'));
  setTimeout(() => el('login-user').focus(), 50);
}

/* ============================================================
   REFRESH & INISIALISASI
   ============================================================ */
function refreshAll() {
  updateNavBadges(); filterBatchRecon();
  if (el('recon-daily-view') && el('recon-daily-view').style.display !== 'none') filterDailyRecon();
  if (el('recon-detail-view') && el('recon-detail-view').style.display !== 'none' && _currentReconDate && findDay(_currentReconDate)) renderDetailTable();
  renderFeeTable('feeva'); renderFeeTable('cashback'); renderWdTab(); renderApproval(); renderAudit(); renderLaporan(); renderTrx();
  saveState();
}
function resetDemoData() {
  if (!confirm('Kembalikan semua data demo ke keadaan awal? Upload, penyesuaian, penarikan, jurnal, dan log audit yang Anda buat akan hilang.')) return;
  clearSavedState(); resetState(); saveState(); _feeSelectAllAvailable();
  addAudit({ kat: 'Akses', aksi: 'Reset Data Demo', objek: 'Seluruh data', before: '-', after: 'Keadaan awal', ket: `Oleh ${currentUser()}.` });
  refreshAll(); showToast('Data demo dikembalikan ke keadaan awal.', 'slate');
}

document.addEventListener('DOMContentLoaded', () => {
  initState();
  registerPager('trx', renderTrx, 25); registerPager('detail', renderDetailTable, 25); registerPager('diff', renderDiffTable, 25);
  registerPager('feeva', () => renderFeeTable('feeva'), 10); registerPager('cashback', () => renderFeeTable('cashback'), 10);
  registerPager('wd', renderWdTab, 10); registerPager('ledger', () => renderLedger(false), 10); registerPager('audit', () => renderAudit(), 25);
  if (typeof lucide !== 'undefined') lucide.createIcons();
  switchTab('dashboard');
  _feeSelectAllAvailable();
  initChart();
  _applyUserToTopbar();
  refreshAll();
  if (document.documentElement.classList.contains('locked')) el('login-user').focus();
});
