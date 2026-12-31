/* ============================================================
   REKON APP — app.js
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

/* ============================================================
   TARIK FEE VA & CASHBACK  (per sekolah / tarik semua)
   ============================================================ */
const feeData = {
  feeva: [
    { id:'SCH-001', sekolah:'SMA Negeri 1 Semarang', channel:'BRIVA',        trx:3120, feePers:6240000, feeSek:1560000, ditarik:false },
    { id:'SCH-055', sekolah:'SMK Telkom Jakarta',    channel:'BNI VA',       trx:2210, feePers:4420000, feeSek:1105000, ditarik:false },
    { id:'SCH-019', sekolah:'SMA Kristen Petra 1',   channel:'BCA VA',       trx:1840, feePers:4600000, feeSek:920000,  ditarik:false },
    { id:'SCH-088', sekolah:'SMPN 1 Yogyakarta',     channel:'BSI VA',       trx:1320, feePers:2640000, feeSek:0,       ditarik:false },
    { id:'SCH-042', sekolah:'SMK Negeri 2 Bandung',  channel:'BNI VA',       trx:1985, feePers:3970000, feeSek:992500,  ditarik:false },
    { id:'SCH-061', sekolah:'SMA Taruna Nusantara',  channel:'BRIVA',        trx:2480, feePers:4960000, feeSek:1240000, ditarik:false },
    { id:'SCH-073', sekolah:'MAN Insan Cendekia',    channel:'BSI VA',       trx:1105, feePers:2210000, feeSek:0,       ditarik:false },
    { id:'SCH-090', sekolah:'SMP Al-Azhar 14',       channel:'Mandiri Bill', trx:960,  feePers:2880000, feeSek:0,       ditarik:false },
    { id:'SCH-027', sekolah:'SMK Muhammadiyah 1',    channel:'BRIVA',        trx:740,  feePers:1480000, feeSek:370000,  ditarik:true  },
  ],
  cashback: [
    { id:'SCH-001', sekolah:'SMA Negeri 1 Semarang', trx:3120, rate:250, ditarik:false },
    { id:'SCH-055', sekolah:'SMK Telkom Jakarta',    trx:2210, rate:250, ditarik:false },
    { id:'SCH-019', sekolah:'SMA Kristen Petra 1',   trx:1840, rate:200, ditarik:false },
    { id:'SCH-088', sekolah:'SMPN 1 Yogyakarta',     trx:1320, rate:200, ditarik:false },
    { id:'SCH-042', sekolah:'SMK Negeri 2 Bandung',  trx:1985, rate:250, ditarik:false },
    { id:'SCH-061', sekolah:'SMA Taruna Nusantara',  trx:2480, rate:300, ditarik:false },
    { id:'SCH-073', sekolah:'MAN Insan Cendekia',    trx:1105, rate:200, ditarik:false },
    { id:'SCH-027', sekolah:'SMK Muhammadiyah 1',    trx:740,  rate:200, ditarik:true  },
  ],
};
const FEE_LABEL = { feeva: 'Fee VA', cashback: 'Cashback' };
const _feeSel = { feeva: new Set(), cashback: new Set() };
let _wdSeq = 0;

function feeAvail(kind, r) {
  if (r.ditarik) return 0;
  return kind === 'feeva' ? r.feePers + r.feeSek : r.trx * r.rate;
}
function _feeSelectAllAvailable() {
  ['feeva', 'cashback'].forEach(k => {
    _feeSel[k].clear();
    feeData[k].forEach(r => { if (feeAvail(k, r) > 0) _feeSel[k].add(r.id); });
  });
}

function renderFeeTable(kind) {
  const tbody = document.getElementById(kind + '-table-body');
  if (!tbody) return;
  const q  = (document.getElementById('search-' + kind).value || '').toLowerCase();
  const st = document.getElementById('status-' + kind).value;
  const all = feeData[kind];

  const rows = all.filter(r => {
    const avail = feeAvail(kind, r) > 0;
    const status = avail ? 'Tersedia' : 'Sudah Ditarik';
    const text = (r.sekolah + ' ' + r.id + ' ' + (r.channel || '')).toLowerCase();
    return (!st || st === status) && (!q || text.includes(q));
  });

  tbody.innerHTML = rows.length ? rows.map(r => {
    const avail = feeAvail(kind, r);
    const ok = avail > 0;
    const checked = ok && _feeSel[kind].has(r.id);
    const badge = ok ? '<span class="badge success">Tersedia</span>' : '<span class="badge muted">Sudah Ditarik</span>';
    const act = ok
      ? `<button class="btn btn-sm btn-primary" onclick="openTarik('${kind}',['${r.id}'])">Tarik</button>`
      : '<span class="td-muted">—</span>';
    const chk = `<td class="center"><input type="checkbox" ${checked ? 'checked' : ''} ${ok ? '' : 'disabled'} onchange="toggleFeeRow('${kind}','${r.id}',this.checked)"></td>`;
    const name = `<td class="td-bold">${esc(r.sekolah)}<div class="td-subtext">${esc(r.id)}</div></td>`;
    if (kind === 'feeva') {
      return `<tr class="${checked ? 'row-sel' : ''}">${chk}${name}<td>${channelTag(r.channel)}</td>
        <td class="td-right">${r.trx.toLocaleString('id-ID')}</td>
        <td class="td-right">${ok ? fmt(r.feePers) : 'Rp 0'}</td>
        <td class="td-right">${ok ? fmt(r.feeSek) : 'Rp 0'}</td>
        <td class="td-right td-bold">${fmt(avail)}</td>
        <td class="td-center">${badge}</td><td class="td-right">${act}</td></tr>`;
    }
    return `<tr class="${checked ? 'row-sel' : ''}">${chk}${name}
        <td class="td-right">${r.trx.toLocaleString('id-ID')}</td>
        <td class="td-right">${fmt(r.rate)}</td>
        <td class="td-right td-bold">${fmt(avail)}</td>
        <td class="td-center">${badge}</td><td class="td-right">${act}</td></tr>`;
  }).join('') : `<tr><td colspan="9" style="text-align:center;padding:28px;color:var(--slate-400)">Tidak ada sekolah yang sesuai filter.</td></tr>`;

  _syncFeeControls(kind, rows);
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function _syncFeeControls(kind, visibleRows) {
  const availAll = feeData[kind].filter(r => feeAvail(kind, r) > 0);
  const selRows  = availAll.filter(r => _feeSel[kind].has(r.id));
  const total    = selRows.reduce((s, r) => s + feeAvail(kind, r), 0);

  const info = document.getElementById('sel-info-' + kind);
  if (info) info.innerHTML = `<b>${selRows.length}</b> dari ${availAll.length} sekolah dipilih &middot; <b>${fmt(total)}</b>`;

  const btn = document.getElementById('tarik-btn-' + kind);
  if (btn) {
    const allSel = availAll.length > 0 && selRows.length === availAll.length;
    btn.querySelector('span').textContent = allSel ? 'Tarik Semua' : `Tarik Terpilih (${selRows.length})`;
    btn.disabled = selRows.length === 0;
  }

  const head = document.getElementById('select-all-' + kind);
  if (head) {
    const vis = (visibleRows || []).filter(r => feeAvail(kind, r) > 0);
    const n = vis.filter(r => _feeSel[kind].has(r.id)).length;
    head.checked = vis.length > 0 && n === vis.length;
    head.indeterminate = n > 0 && n < vis.length;
    head.disabled = vis.length === 0;
  }
}

function toggleFeeRow(kind, id, checked) {
  if (checked) _feeSel[kind].add(id); else _feeSel[kind].delete(id);
  renderFeeTable(kind);
}
function toggleSelectAllFee(kind, checked) {
  // hanya baris yang tampil (mengikuti pencarian / filter status)
  const q  = (document.getElementById('search-' + kind).value || '').toLowerCase();
  const st = document.getElementById('status-' + kind).value;
  feeData[kind].forEach(r => {
    const avail = feeAvail(kind, r) > 0;
    const status = avail ? 'Tersedia' : 'Sudah Ditarik';
    const text = (r.sekolah + ' ' + r.id + ' ' + (r.channel || '')).toLowerCase();
    if (avail && (!st || st === status) && (!q || text.includes(q))) {
      if (checked) _feeSel[kind].add(r.id); else _feeSel[kind].delete(r.id);
    }
  });
  renderFeeTable(kind);
}

/* ---- Alur tarik: popup jumlah -> overlay konfirmasi -> hasil ---- */
let _tarik = null;

function openTarik(kind, ids) {
  const useIds = ids || Array.from(_feeSel[kind]);
  const rows = feeData[kind].filter(r => useIds.includes(r.id) && feeAvail(kind, r) > 0);
  if (!rows.length) { showToast('Pilih minimal satu sekolah yang masih tersedia.', 'rose'); return; }
  const total = rows.reduce((s, r) => s + feeAvail(kind, r), 0);
  _tarik = { kind, rows, total, scope: ids ? 'Per sekolah' : 'Tarik semua / terpilih' };

  document.getElementById('tarik-title').textContent       = 'Tarik ' + FEE_LABEL[kind];
  document.getElementById('tarik-total-label').textContent = `Total ${FEE_LABEL[kind]} yang akan ditarik`;
  document.getElementById('tarik-total-value').textContent = fmt(total);
  document.getElementById('tarik-total-sub').textContent   = `${rows.length} sekolah · ${rows.reduce((s, r) => s + r.trx, 0).toLocaleString('id-ID')} transaksi`;
  document.getElementById('tarik-list-body').innerHTML = rows.map(r =>
    `<tr><td class="td-bold">${esc(r.sekolah)}<div class="td-subtext">${esc(r.id)}${r.channel ? ' · ' + esc(r.channel) : ''}</div></td><td class="td-right td-bold">${fmt(feeAvail(kind, r))}</td></tr>`
  ).join('');
  toggleModal('overlay-tarik', false);
  toggleModal('modal-tarik', true);
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function tarikNext() {
  if (!_tarik) return;
  document.getElementById('tc-jenis').textContent = FEE_LABEL[_tarik.kind];
  document.getElementById('tc-count').textContent = _tarik.rows.length + ' sekolah';
  document.getElementById('tc-total').textContent = fmt(_tarik.total);
  document.getElementById('tc-pass').value = '';
  document.getElementById('tc-note').value = '';
  document.getElementById('tarik-confirm').style.display = 'block';
  document.getElementById('tarik-done').style.display    = 'none';
  toggleModal('modal-tarik', false);
  toggleModal('overlay-tarik', true);
  setTimeout(() => document.getElementById('tc-pass').focus(), 50);
}
function tarikBack() {
  toggleModal('overlay-tarik', false);
  toggleModal('modal-tarik', true);
}
function closeTarik() {
  toggleModal('modal-tarik', false);
  toggleModal('overlay-tarik', false);
}

function tarikConfirm() {
  if (!_tarik) return;
  const pass = document.getElementById('tc-pass').value;
  if (!pass) { showToast('Masukkan password untuk konfirmasi.', 'rose'); return; }
  if (pass !== DEMO_PASS) { showToast('Password salah. Penarikan dibatalkan.', 'rose'); return; }

  const { kind, rows, total } = _tarik;
  const rek  = document.getElementById('tc-rek').value;
  const note = document.getElementById('tc-note').value.trim();
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const ref = `WD-${ymd}-${String(++_wdSeq).padStart(3, '0')}`;

  const names = rows.map(r => r.sekolah);
  rows.forEach(r => { r.ditarik = true; _feeSel[kind].delete(r.id); });

  addAudit({
    kat: 'Penarikan Dana',
    aksi: `Tarik ${FEE_LABEL[kind]} (${_tarik.scope})`,
    objek: rows.length === 1 ? names[0] : `${rows.length} sekolah`,
    before: fmt(total) + ' tersedia',
    after: 'Rp 0 (ditarik)',
    ket: `${ref} → ${rek}.` + (note ? ' ' + note + '.' : '') + (rows.length > 1 ? ' Sekolah: ' + names.join(', ') + '.' : ''),
    amount: total,
  });

  document.getElementById('td-ref').textContent   = ref;
  document.getElementById('td-jenis').textContent = FEE_LABEL[kind];
  document.getElementById('td-count').textContent = rows.length + ' sekolah';
  document.getElementById('td-rek').textContent   = rek;
  document.getElementById('td-total').textContent = fmt(total);
  document.getElementById('tarik-confirm').style.display = 'none';
  document.getElementById('tarik-done').style.display    = 'block';

  renderFeeTable('feeva');
  renderFeeTable('cashback');
  showToast(`${FEE_LABEL[kind]} ${fmt(total)} berhasil ditarik (${ref}).`, 'emerald');
  _tarik = null;
  if (typeof lucide !== 'undefined') lucide.createIcons();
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

/* ---- Filter Transaksi table ---- */
function filterTransaksi() {
  const q      = (document.getElementById('filter-trx-school')?.value  || '').toLowerCase();
  const jenis  = (document.getElementById('filter-trx-jenis')?.value   || '').toLowerCase();
  const status = (document.getElementById('filter-trx-status')?.value  || '').toLowerCase();
  document.querySelectorAll('#table-transaksi tbody tr').forEach(row => {
    const txt = row.innerText.toLowerCase();
    const show = (!q || txt.includes(q))
              && (!jenis  || txt.includes(jenis))
              && (!status || txt.includes(status));
    row.style.display = show ? '' : 'none';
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

/* ---- Auto rekonsiliasi ---- */
function runAutoRecon() {
  showToast('Proses rekonsiliasi otomatis sedang berjalan...', 'indigo');
  setTimeout(() => {
    showToast('Rekonsiliasi harian selesai! Periksa tanggal dengan status Tidak Match / Perlu Cek.', 'amber');
  }, 1200);
}

/* ============================================================
   REKONSILIASI DATA
   ============================================================ */
const reconData = [
  {
    isoDate: '2026-12-29', displayDate: '29 Des 2026',
    pspTrx: 1240, partnerTrx: 1238,
    transactions: [
      { id:'REF-2901', va:'8801202600192', channel:'BRIVA',        school:'SMA Negeri 1 Semarang',  accountName:'VA SPP SMAN 1 SMG',    bank:45500000, partnerRef:'PTR-882901', partnerAccount:'SMAN 1 SEMARANG',    system:45500000, status:'Match',       note:'Sesuai mutasi BRIVA' },
      { id:'REF-2902', va:'8801202600411', channel:'BNI VA',       school:'SMK Negeri 2 Bandung',   accountName:'VA SPP SMKN 2 BDG',    bank:20500000, partnerRef:'PTR-882902', partnerAccount:'SMKN 2 BANDUNG',     system:25000000, status:'Tidak Match', note:'Transfer batch ke-2 belum masuk mutasi bank' },
      { id:'REF-2903', va:'8801202600884', channel:'BCA VA',       school:'SMA Kristen Petra 1',    accountName:'VA DSP PETRA 1',       bank:15850000, partnerRef:'PTR-882903', partnerAccount:'SMAK PETRA 1 SBY',   system:14000000, status:'Tidak Match', note:'Pembayaran dobel di channel BCA VA' },
      { id:'REF-2904', va:'8801202600329', channel:'Mandiri Bill', school:'SMP Al-Azhar 14',        accountName:'VA Uang Pangkal AL-14', bank:27800000, partnerRef:'PTR-882904', partnerAccount:'SMP AL AZHAR 14',    system:27800000, status:'Pending',     note:'Menunggu konfirmasi settlement bank' },
      { id:'REF-2905', va:'8801202600705', channel:'BSI VA',       school:'MAN Insan Cendekia',     accountName:'VA Asrama MAN IC',     bank:21450000, partnerRef:'PTR-882905', partnerAccount:'MAN INSAN CENDEKIA', system:21450000, status:'Match',       note:'Sesuai mutasi Mandiri' },
    ],
  },
  {
    isoDate: '2026-12-28', displayDate: '28 Des 2026',
    pspTrx: 1185, partnerTrx: 1184,
    transactions: [
      { id:'REF-2801', va:'8801202600501', channel:'BRIVA',        school:'SMK Telkom Jakarta',  accountName:'VA SPP TELKOM JKT',    bank:38250000, partnerRef:'PTR-882801', partnerAccount:'SMK TELKOM JKT', system:38250000, status:'Match',       note:'Sesuai mutasi' },
      { id:'REF-2802', va:'8801202600502', channel:'BNI VA',       school:'SDN Menteng 01 Pagi', accountName:'VA Komite MENTENG 01', bank:12050000, partnerRef:'PTR-882802', partnerAccount:'SDN MENTENG 01', system:13000000, status:'Tidak Match', note:'Selisih potongan biaya admin bank' },
      { id:'REF-2803', va:'8801202600503', channel:'Mandiri Bill', school:'SMA Taruna Nusantara',accountName:'VA SPP TARUNA',        bank:32000000, partnerRef:'PTR-882803', partnerAccount:'SMA TARUNA NST', system:32000000, status:'Match',       note:'Sesuai mutasi' },
    ],
  },
  {
    isoDate: '2026-12-27', displayDate: '27 Des 2026',
    pspTrx: 940, partnerTrx: 940,
    transactions: [
      { id:'REF-2701', va:'8801202600611', channel:'BCA VA', school:'SMA Negeri 3 Surabaya', accountName:'VA SPP SMAN 3 SBY', bank:29400000, partnerRef:'PTR-882701', partnerAccount:'SMAN 3 SURABAYA', system:29400000, status:'Match',   note:'Sesuai mutasi' },
      { id:'REF-2702', va:'8801202600612', channel:'BSI VA', school:'SMPN 1 Yogyakarta',     accountName:'VA SPP SMPN 1 YK',  bank:18500000, partnerRef:'PTR-882702', partnerAccount:'SMPN 1 YOGYA',    system:18500000, status:'Pending', note:'Cutoff transaksi malam hari' },
    ],
  },
  {
    isoDate: '2026-12-26', displayDate: '26 Des 2026',
    pspTrx: 1090, partnerTrx: 1090,
    transactions: [
      { id:'REF-2601', va:'8801202600721', channel:'BRIVA',  school:'SMA Negeri 1 Semarang', accountName:'VA SPP SMAN 1 SMG', bank:41000000, partnerRef:'PTR-882601', partnerAccount:'SMAN 1 SEMARANG', system:41000000, status:'Match', note:'Sesuai mutasi' },
      { id:'REF-2602', va:'8801202600722', channel:'BNI VA', school:'SMK Muhammadiyah 1',    accountName:'VA SPP SMK MUH 1',  bank:15200000, partnerRef:'PTR-882602', partnerAccount:'SMK MUH 1',        system:15200000, status:'Match', note:'Sesuai mutasi' },
    ],
  },
  {
    isoDate: '2026-12-25', displayDate: '25 Des 2026',
    pspTrx: 612, partnerTrx: 612, partnerUploaded: false,
    transactions: [
      { id:'REF-2501', va:'8801202600811', channel:'Mandiri Bill', school:'SMP Al-Azhar 14',    accountName:'VA Uang Pangkal AL-14', bank:19800000, partnerRef:'PTR-882501', partnerAccount:'SMP AL AZHAR 14',    system:19800000, status:'Match', note:'Sesuai mutasi' },
      { id:'REF-2502', va:'8801202600812', channel:'BSI VA',       school:'MAN Insan Cendekia', accountName:'VA Asrama MAN IC',      bank:11400000, partnerRef:'PTR-882502', partnerAccount:'MAN INSAN CENDEKIA', system:11400000, status:'Match', note:'Sesuai mutasi' },
    ],
  },
];

/* ---- Batch data (monthly) ---- */
const batchData = [
  { id:'2026-12', year:2026, month:12, displayPeriod:'Desember 2026', dateStart:'2026-12-01', dateEnd:'2026-12-31', computed:true },
  { id:'2026-11', year:2026, month:11, displayPeriod:'November 2026', dateStart:'2026-11-01', dateEnd:'2026-11-30', computed:false,
    pspTrx:24180, partnerTrx:24165, bankNominal:8420000000, systemNominal:8418500000, status:'Perlu Cek' },
  { id:'2026-10', year:2026, month:10, displayPeriod:'Oktober 2026',  dateStart:'2026-10-01', dateEnd:'2026-10-31', computed:false,
    pspTrx:22350, partnerTrx:22350, bankNominal:7850000000, systemNominal:7850000000, status:'Match' },
];

let _currentReconDate   = null;
let _detailStatusFilter = 'Semua';
let _currentBatch       = null;
let _batchProcFilter    = 'all';   // 'all' | 'belum' | 'sudah'
let _detailTab          = 'transaksi';

/* ---- Process state helpers ---- */
function isBatchProcessed(batch) {
  // A period is "sudah diproses" when its reconciliation is finished:
  // no unmatch/pending transactions left and partner data has been uploaded.
  const sum = computeBatchSummary(batch);
  if (batch.processed === false) return false;
  if (batch.processed === true)  return true;
  return sum.status === 'Match';
}

function setBatchProc(state) {
  _batchProcFilter = state;
  document.querySelectorAll('#batch-proc-tabs .proc-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.proc === state);
  });
  filterBatchRecon();
}

/* ---- Batch summary ---- */
function computeBatchSummary(batch) {
  if (batch.computed) {
    const days = reconData.filter(d => d.isoDate.startsWith(batch.id));
    const totalPspTrx    = days.reduce((s, d) => s + d.pspTrx, 0);
    const totalPartnerTrx = days.reduce((s, d) => s + d.partnerTrx, 0);
    const allTrx         = days.flatMap(d => d.transactions);
    const bankNominal    = allTrx.reduce((s, t) => s + t.bank,   0);
    const systemNominal  = allTrx.reduce((s, t) => s + t.system, 0);
    const hasUnmatch = allTrx.some(t => t.status === 'Tidak Match');
    const hasPending = allTrx.some(t => t.status === 'Pending');
    let status = 'Match';
    if (hasUnmatch) status = 'Tidak Match';
    else if (hasPending) status = 'Perlu Cek';
    return { totalPspTrx, totalPartnerTrx, bankNominal, systemNominal, status };
  }
  return { totalPspTrx: batch.pspTrx, totalPartnerTrx: batch.partnerTrx,
           bankNominal: batch.bankNominal, systemNominal: batch.systemNominal, status: batch.status };
}

/* ---- Batch table ---- */
function filterBatchRecon() {
  const tbody = document.getElementById('recon-batch-tbody');
  if (!tbody) return;
  const yearFilt = (document.getElementById('batch-filter-year')?.value || '');
  const stFilt   = (document.getElementById('batch-filter-status')?.value || '');

  const rows = batchData.filter(b => {
    const procOk = _batchProcFilter === 'all'
      || (_batchProcFilter === 'belum' && !isBatchProcessed(b))
      || (_batchProcFilter === 'sudah' &&  isBatchProcessed(b));
    return (!yearFilt || String(b.year) === yearFilt)
        && (!stFilt || computeBatchSummary(b).status === stFilt)
        && procOk;
  }).map(batch => {
    const sum  = computeBatchSummary(batch);
    const diff = sum.bankNominal - sum.systemNominal;
    const dc   = diff === 0 ? 'td-success' : 'td-danger';
    const done = isBatchProcessed(batch);
    const procBadge = done
      ? `<span class="badge success">Sudah Diproses</span>`
      : `<span class="badge warning">Belum Diproses</span>`;
    return `
      <tr class="recon-row" onclick="openReconMonth('${batch.id}')">
        <td class="td-bold">${batch.year}</td>
        <td class="td-bold">${batch.displayPeriod.replace(' ' + batch.year, '')}</td>
        <td class="td-center">${sum.totalPspTrx.toLocaleString('id-ID')}</td>
        <td class="td-right td-bold">${fmt(sum.bankNominal)}</td>
        <td class="td-center">${sum.totalPartnerTrx.toLocaleString('id-ID')}</td>
        <td class="td-right td-bold">${fmt(sum.systemNominal)}</td>
        <td class="td-center">${statusBadge(sum.status)}</td>
        <td class="td-center">${procBadge}</td>
        <td class="td-right">
          <button onclick="event.stopPropagation();openReconMonth('${batch.id}')"
            class="btn btn-sm" style="background:var(--indigo-50);color:var(--indigo-700);">
            Lihat Detail
          </button>
        </td>
      </tr>`;
  });
  tbody.innerHTML = rows.length ? rows.join('') :
    `<tr><td colspan="9" style="text-align:center;padding:32px;color:var(--slate-400)">Tidak ada data.</td></tr>`;
  updateBatchPie();
  // Update inline status strip
  const counts = { Match:0, 'Perlu Cek':0, 'Tidak Match':0 };
  batchData.forEach(b => { const s = computeBatchSummary(b).status; counts[s] = (counts[s]||0)+1; });
  const setEl = (id, v) => { const el = document.getElementById(id); if(el) el.textContent = v; };
  setEl('batch-count-match',   counts['Match']       || 0);
  setEl('batch-count-cek',     counts['Perlu Cek']   || 0);
  setEl('batch-count-unmatch', counts['Tidak Match'] || 0);
  // Update process tab counters
  const nBelum = batchData.filter(b => !isBatchProcessed(b)).length;
  const nSudah = batchData.length - nBelum;
  setEl('proc-count-all',   batchData.length);
  setEl('proc-count-belum', nBelum);
  setEl('proc-count-sudah', nSudah);
}

function openReconMonth(batchId) {
  _currentBatch = batchId;
  const batch = batchData.find(b => b.id === batchId);
  document.getElementById('recon-batch-view').style.display  = 'none';
  document.getElementById('recon-daily-view').style.display  = 'block';
  document.getElementById('recon-date-start').value = batch.dateStart;
  document.getElementById('recon-date-end').value   = batch.dateEnd;
  const tl = document.getElementById('daily-batch-label');
  if (tl) tl.textContent = batch.displayPeriod;
  filterDailyRecon();
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function backToBatchRecon() {
  document.getElementById('recon-daily-view').style.display  = 'none';
  document.getElementById('recon-batch-view').style.display  = 'block';
}

/* ---- Upload partner file (mock) ---- */
function onUploadPartner(input) {
  const file = input.files[0];
  if (!file) return;
  showToast(`File "${file.name}" sedang diproses... Data partner akan diperbarui.`, 'indigo');
  setTimeout(() => showToast(`Upload "${file.name}" berhasil. Data partner telah dimuat.`, 'emerald'), 1800);
  input.value = '';
}

/* ============================================================
   RECON PIE CHARTS
   ============================================================ */
function renderReconPie(canvasId, infoId, segments) {
  const canvas = document.getElementById(canvasId);
  if (!canvas || typeof Chart === 'undefined') return;
  const existing = Chart.getChart(canvas);
  if (existing) existing.destroy();
  const ctx   = canvas.getContext('2d');
  const total = segments.reduce((s, d) => s + d.value, 0);

  new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: segments.map(d => d.label),
      datasets: [{
        data: segments.map(d => d.value),
        backgroundColor: segments.map(d => d.color),
        borderWidth: 3, borderColor: '#fff', hoverBorderWidth: 4,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '65%',
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: c => ` ${c.label}: ${c.parsed} (${total>0?((c.parsed/total)*100).toFixed(1):0}%)` } },
      },
    },
  });

  const infoEl = document.getElementById(infoId);
  if (!infoEl) return;
  infoEl.innerHTML = segments.map(d => {
    const pct = total > 0 ? ((d.value / total) * 100).toFixed(1) : '0.0';
    return `
      <div class="pie-legend-item">
        <div class="pie-legend-left">
          <div class="pie-dot" style="background:${d.color}"></div>
          <div class="pie-legend-label">${d.label}</div>
        </div>
        <div class="pie-legend-right">
          <div class="pie-legend-value">${d.value}</div>
          <div class="pie-legend-pct">${pct}%</div>
        </div>
      </div>`;
  }).join('') + `
    <div class="pie-total-row">
      <span class="pie-total-label">Total</span>
      <span class="pie-total-value">${total}</span>
    </div>`;
}

function updateBatchPie() {
  const counts = { 'Match': 0, 'Perlu Cek': 0, 'Tidak Match': 0 };
  batchData.forEach(b => {
    const s = computeBatchSummary(b).status;
    counts[s] = (counts[s] || 0) + 1;
  });
  renderReconPie('recon-batch-pie', 'recon-batch-pie-info', [
    { label:'Match',       value: counts['Match']       || 0, color:'#10b981' },
    { label:'Perlu Cek',   value: counts['Perlu Cek']   || 0, color:'#f59e0b' },
    { label:'Tidak Match', value: counts['Tidak Match'] || 0, color:'#e11d48' },
  ]);
}

function updateDailyPie(filteredDays) {
  const counts = { 'Match': 0, 'Perlu Cek': 0, 'Tidak Match': 0 };
  filteredDays.forEach(day => {
    const s = getDaySummary(day).status;
    counts[s] = (counts[s] || 0) + 1;
  });
  renderReconPie('recon-daily-pie', 'recon-daily-pie-info', [
    { label:'Match',       value: counts['Match']       || 0, color:'#10b981' },
    { label:'Perlu Cek',   value: counts['Perlu Cek']   || 0, color:'#f59e0b' },
    { label:'Tidak Match', value: counts['Tidak Match'] || 0, color:'#e11d48' },
  ]);
}

function updateDetailPie(transactions) {
  const counts = { 'Match': 0, 'Pending': 0, 'Tidak Match': 0 };
  transactions.forEach(t => { counts[t.status] = (counts[t.status] || 0) + 1; });
  renderReconPie('recon-detail-pie', 'recon-detail-pie-info', [
    { label:'Match',       value: counts['Match']       || 0, color:'#10b981' },
    { label:'Pending',     value: counts['Pending']     || 0, color:'#f59e0b' },
    { label:'Tidak Match', value: counts['Tidak Match'] || 0, color:'#e11d48' },
  ]);
}

/* ---- Match modal stats ---- */
function _updateMatchModalStats(isoDate) {
  const day = reconData.find(d => d.isoDate === isoDate);
  if (!day) return;
  const counts = { Match:0, Pending:0, 'Tidak Match':0 };
  day.transactions.forEach(t => { counts[t.status] = (counts[t.status] || 0) + 1; });
  const total = day.transactions.length;
  const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setEl('modal-stat-total',   total);
  setEl('modal-stat-match',   counts['Match']       || 0);
  setEl('modal-stat-pending', counts['Pending']     || 0);
  setEl('modal-stat-unmatch', counts['Tidak Match'] || 0);
}

/* ---- Helpers ---- */
function fmt(num) {
  return 'Rp ' + Math.abs(num).toLocaleString('id-ID');
}
function fmtDiff(num) {
  if (num === 0) return 'Rp 0';
  return (num < 0 ? '-' : '+') + 'Rp ' + Math.abs(num).toLocaleString('id-ID');
}

function getDaySummary(day) {
  const totalBank   = day.transactions.reduce((s, t) => s + t.bank,   0);
  const totalSystem = day.transactions.reduce((s, t) => s + t.system, 0);
  const diff = totalBank - totalSystem;
  const hasUnmatch = day.transactions.some(t => t.status === 'Tidak Match');
  const hasPending = day.transactions.some(t => t.status === 'Pending');
  let status = 'Match';
  if (hasUnmatch) status = 'Tidak Match';
  else if (hasPending) status = 'Perlu Cek';
  return { totalBank, totalSystem, diff, status };
}

function statusBadge(status) {
  if (status === 'Match')     return `<span class="badge success">${status}</span>`;
  if (status === 'Tidak Match') return `<span class="badge danger">${status}</span>`;
  return `<span class="badge warning">${status}</span>`;
}

/* ---- Daily recon table ---- */
function filterDailyRecon() {
  const start  = document.getElementById('recon-date-start').value;
  const end    = document.getElementById('recon-date-end').value;
  const stFilt = document.getElementById('recon-daily-status').value;
  const q      = (document.getElementById('recon-daily-search').value || '').toLowerCase();
  const tbody  = document.getElementById('recon-daily-tbody');
  if (!tbody) return;

  let total = 0, match = 0, unmatch = 0;
  const rows = [];
  const filteredDays = [];

  reconData.forEach(day => {
    const sum     = getDaySummary(day);
    const inRange = (!start || day.isoDate >= start) && (!end || day.isoDate <= end);
    const inStatus = !stFilt || sum.status === stFilt;
    const inSearch = !q || day.displayDate.toLowerCase().includes(q) || day.isoDate.includes(q);
    if (!inRange || !inStatus || !inSearch) return;

    total++;
    if (sum.status === 'Match') match++;
    else unmatch++;
    filteredDays.push(day);

    const diffColor = sum.diff === 0 ? 'td-success' : 'td-danger';
    const uploaded = day.partnerUploaded !== false;
    const uploadBtn = uploaded
      ? `<button class="row-upload-btn done" onclick="event.stopPropagation();document.getElementById('upload-day-${day.isoDate}').click()" title="Upload ulang data partner">
           <i data-lucide="check-circle-2" style="width:12px;height:12px"></i> Uploaded
           <input type="file" id="upload-day-${day.isoDate}" accept=".xlsx,.csv,.xls" onchange="uploadPartnerForDay('${day.isoDate}', this)">
         </button>`
      : `<button class="row-upload-btn" onclick="event.stopPropagation();document.getElementById('upload-day-${day.isoDate}').click()" title="Upload data partner">
           <i data-lucide="upload-cloud" style="width:12px;height:12px"></i> Upload
           <input type="file" id="upload-day-${day.isoDate}" accept=".xlsx,.csv,.xls" onchange="uploadPartnerForDay('${day.isoDate}', this)">
         </button>`;
    const procBadge = uploaded
      ? `<span class="badge success">Sudah</span>`
      : `<span class="badge warning">Belum</span>`;

    rows.push(`
      <tr class="recon-row" onclick="openReconDetail('${day.isoDate}')">
        <td class="td-bold">${day.displayDate}</td>
        <td class="td-center">${day.pspTrx.toLocaleString('id-ID')}</td>
        <td class="td-right td-bold">${fmt(sum.totalBank)}</td>
        <td class="td-center">${day.partnerTrx.toLocaleString('id-ID')}</td>
        <td class="td-right td-bold">${fmt(sum.totalSystem)}</td>
        <td class="td-right ${diffColor}">${sum.diff === 0 ? 'Rp 0' : fmtDiff(sum.diff)}</td>
        <td class="td-center">${statusBadge(sum.status)}</td>
        <td class="td-center">${uploadBtn}</td>
        <td class="td-right">
          <button onclick="event.stopPropagation();openReconDetail('${day.isoDate}')"
            class="btn btn-sm" style="background:var(--indigo-50);color:var(--indigo-700);">
            Lihat Detail
          </button>
        </td>
      </tr>`);
  });

  document.getElementById('recon-total-days').textContent   = total;
  document.getElementById('recon-match-days').textContent   = match;
  document.getElementById('recon-unmatch-days').textContent = unmatch;

  tbody.innerHTML = rows.length
    ? rows.join('')
    : `<tr><td colspan="9" class="empty-row" style="text-align:center;padding:32px;color:var(--slate-400)">Tidak ada data rekonsiliasi yang sesuai filter.</td></tr>`;
  updateDailyPie(filteredDays);
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

/* ---- Upload partner data untuk satu tanggal ---- */
function uploadPartnerForDay(isoDate, input) {
  const file = input.files[0];
  if (!file) return;
  const day = reconData.find(d => d.isoDate === isoDate);
  const wasUploaded = !!(day && day.partnerUploaded);
  if (day) day.partnerUploaded = true;
  addAudit({
    kat: 'Perubahan Data Rekon', aksi: wasUploaded ? 'Upload Ulang Data Partner' : 'Upload Data Partner',
    objek: `Tanggal ${day ? day.displayDate : isoDate}`,
    before: wasUploaded ? 'Sudah upload (versi lama)' : 'Belum upload', after: file.name,
    ket: 'Upload per tanggal dari halaman Rekonsiliasi Harian.',
  });
  showToast(`File "${file.name}" untuk ${day ? day.displayDate : isoDate} sedang diproses...`, 'indigo');
  setTimeout(() => {
    showToast(`Upload "${file.name}" (${day ? day.displayDate : isoDate}) berhasil. Data partner dimuat.`, 'emerald');
    filterDailyRecon();
  }, 1200);
  input.value = '';
}

/* ---- Detail view tabs: Transaksi | Detail Perbedaan ---- */
function switchDetailTab(tab) {
  _detailTab = tab;
  document.querySelectorAll('.detail-tab').forEach(b => {
    b.classList.toggle('active', b.dataset.dtab === tab);
  });
  const tTx = document.getElementById('detail-tab-transaksi');
  const tDf = document.getElementById('detail-tab-perbedaan');
  if (tTx) tTx.style.display = tab === 'transaksi' ? '' : 'none';
  if (tDf) tDf.style.display = tab === 'perbedaan' ? '' : 'none';
  if (tab === 'perbedaan') renderDiffTable();
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

/* ---- Render Detail Perbedaan ---- */
function renderDiffTable() {
  const day = reconData.find(d => d.isoDate === _currentReconDate);
  if (!day) return;
  // Transactions with a difference (Tidak Match or Pending)
  const diffs = day.transactions.filter(t => t.status !== 'Match');

  // Summary
  const sumEl = document.getElementById('diff-summary');
  if (sumEl) {
    const totalSelisih = diffs.reduce((s, t) => s + Math.abs(t.bank - t.system), 0);
    sumEl.innerHTML = `
      <div class="diff-summary-item">
        <div class="diff-summary-label">Transaksi Berbeda</div>
        <div class="diff-summary-value" style="color:#991b1b">${diffs.length}</div>
      </div>
      <div class="diff-summary-item">
        <div class="diff-summary-label">Total Selisih</div>
        <div class="diff-summary-value" style="color:#991b1b">${totalSelisih ? fmt(totalSelisih) : 'Rp 0'}</div>
      </div>
      <div class="diff-summary-item">
        <div class="diff-summary-label">Tidak Match</div>
        <div class="diff-summary-value">${diffs.filter(t => t.status === 'Tidak Match').length}</div>
      </div>
      <div class="diff-summary-item">
        <div class="diff-summary-label">Pending</div>
        <div class="diff-summary-value" style="color:#92400e">${diffs.filter(t => t.status === 'Pending').length}</div>
      </div>`;
  }

  const tbody = document.getElementById('recon-diff-tbody');
  if (!tbody) return;

  if (!diffs.length) {
    tbody.innerHTML = `<tr><td colspan="11" style="text-align:center;padding:32px;font-size:13px;color:var(--slate-400)">Tidak ada perbedaan — semua transaksi match.</td></tr>`;
    return;
  }

  const chMap = { 'BRIVA':'bri','BNI VA':'bni','BCA VA':'bca','Mandiri Bill':'mdr','BSI VA':'bsi' };
  tbody.innerHTML = diffs.map((t, i) => {
    const diff = t.bank - t.system;
    const jenis = diff !== 0 ? 'Selisih Nominal' : (t.status === 'Pending' ? 'Belum Settlement' : 'Lainnya');
    const chCls = chMap[t.channel] || 'other';
    const action = t.status === 'Match'
      ? `<span class="td-muted" style="font-size:11px">Selesai</span>`
      : `<button onclick="manualMatch('${day.isoDate}','${t.id}')" class="btn btn-sm btn-primary">Match Manual</button>`;
    return `
      <tr class="row-danger">
        <td class="td-center td-muted">${i+1}</td>
        <td><div class="td-trx">${t.id}</div><div class="td-subtext">${t.va}</div></td>
        <td class="td-bold">${t.school}</td>
        <td><span class="channel-tag ${chCls}">${t.channel || '—'}</span></td>
        <td class="td-right td-bold">${fmt(t.bank)}</td>
        <td class="td-right td-bold">${fmt(t.system)}</td>
        <td class="td-right td-danger">${diff === 0 ? 'Rp 0' : fmtDiff(diff)}</td>
        <td style="font-size:12px;color:var(--slate-600)">${jenis}</td>
        <td style="font-size:12px;color:var(--slate-500);min-width:180px">${t.note || '—'}</td>
        <td class="td-center">${statusBadge(t.status)}</td>
        <td class="td-right">${action}</td>
      </tr>`;
  }).join('');
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

/* ---- Open drill-down ---- */
function openReconDetail(isoDate) {
  _currentReconDate   = isoDate;
  _detailStatusFilter = 'Semua';
  _detailTab          = 'transaksi';
  document.getElementById('detail-search').value = '';
  document.getElementById('recon-daily-view').style.display  = 'none';
  document.getElementById('recon-detail-view').style.display = 'block';

  const day = reconData.find(d => d.isoDate === isoDate);
  document.getElementById('recon-detail-title').textContent = `Detail Transaksi Rekonsiliasi — ${day.displayDate}`;
  // reset to transaksi tab
  document.querySelectorAll('.detail-tab').forEach(b => b.classList.toggle('active', b.dataset.dtab === 'transaksi'));
  const tTx = document.getElementById('detail-tab-transaksi');
  const tDf = document.getElementById('detail-tab-perbedaan');
  if (tTx) tTx.style.display = '';
  if (tDf) tDf.style.display = 'none';
  _syncDetailPills();
  renderDetailTable();
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function backToDailyRecon() {
  document.getElementById('recon-detail-view').style.display = 'none';
  document.getElementById('recon-daily-view').style.display  = 'block';
  filterDailyRecon();
}

/* ---- Detail filter pills ---- */
function filterDetail(status) {
  _detailStatusFilter = status;
  _syncDetailPills();
  renderDetailTable();
}

function _syncDetailPills() {
  document.querySelectorAll('.detail-pill').forEach(btn => {
    const f = btn.dataset.filter;
    btn.className = 'detail-pill pill ' + (f === _detailStatusFilter ? 'all' :
      f === 'Match' ? 'match' : f === 'Tidak Match' ? 'unmatch' : 'pending');
  });
}

/* ---- Render detail table ---- */
function renderDetailTable() {
  const day = reconData.find(d => d.isoDate === _currentReconDate);
  if (!day) return;

  const sum = getDaySummary(day);
  document.getElementById('detail-sum-bank').textContent   = fmt(sum.totalBank);
  document.getElementById('detail-sum-system').textContent = fmt(sum.totalSystem);
  const diffEl = document.getElementById('detail-sum-diff');
  diffEl.textContent  = sum.diff === 0 ? 'Rp 0' : fmtDiff(sum.diff);
  diffEl.className    = 'detail-stat-value ' + (sum.diff === 0 ? 'emerald' : 'rose');

  const q = (document.getElementById('detail-search').value || '').toLowerCase();
  const tbody = document.getElementById('recon-detail-tbody');

  const filtered = day.transactions.filter(t => {
    const inStatus = _detailStatusFilter === 'Semua' || t.status === _detailStatusFilter;
    const inSearch = !q || t.school.toLowerCase().includes(q)
      || t.va.includes(q) || t.id.toLowerCase().includes(q)
      || (t.partnerRef && t.partnerRef.toLowerCase().includes(q));
    return inStatus && inSearch;
  });

  tbody.innerHTML = filtered.length ? filtered.map((t, i) => {
    const diff   = t.bank - t.system;
    const rowCls = t.status === 'Tidak Match' ? 'row-danger' : '';
    const chMap  = { 'BRIVA':'bri','BNI VA':'bni','BCA VA':'bca','Mandiri Bill':'mdr','BSI VA':'bsi' };
    const chCls  = chMap[t.channel] || 'other';
    const channelBadge = t.channel
      ? `<span class="channel-tag ${chCls}">${t.channel}</span>` : '—';
    const action = t.status === 'Match'
      ? `<button onclick="viewMatchDetail('${day.isoDate}','${t.id}')" class="btn btn-sm" style="background:var(--slate-100);color:var(--slate-700);gap:4px"><i data-lucide="eye" style="width:13px;height:13px"></i>View</button>`
      : `<button onclick="manualMatch('${day.isoDate}','${t.id}')" class="btn btn-sm btn-primary">Match Manual</button>`;
    return `
      <tr class="${rowCls}">
        <td class="td-center td-muted">${i+1}</td>
        <td><div class="td-trx">${t.id}</div><div class="td-subtext">${t.va}</div></td>
        <td class="td-bold">${t.school}</td>
        <td class="td-muted" style="white-space:nowrap">${t.accountName}</td>
        <td style="white-space:nowrap">${channelBadge}</td>
        <td class="td-right td-bold" style="white-space:nowrap">${fmt(t.bank)}</td>
        <td style="white-space:nowrap"><span style="font-family:var(--font-mono);font-size:11px;color:var(--indigo-600)">${t.partnerRef}</span></td>
        <td class="td-muted" style="white-space:nowrap">${t.partnerAccount}</td>
        <td class="td-right td-bold" style="white-space:nowrap">${fmt(t.system)}</td>
        <td class="td-right" style="white-space:nowrap"><span class="${diff===0?'td-success':'td-danger'} td-bold">${diff===0?'Rp 0':fmtDiff(diff)}</span></td>
        <td class="td-center" style="white-space:nowrap">${statusBadge(t.status)}</td>
        <td style="font-size:12px;color:var(--slate-500);min-width:180px">${t.note}</td>
        <td class="td-right" style="white-space:nowrap">${action}</td>
      </tr>`;
  }).join('') : `<tr><td colspan="13" style="text-align:center;padding:32px;font-size:13px;color:var(--slate-400)">Tidak ada transaksi yang sesuai filter.</td></tr>`;
  updateDetailPie(day.transactions);
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

/* ============================================================
   MANUAL MATCH — pembanding detail + penyesuaian nominal + bukti
   ============================================================ */
let _pendingMatchDate  = null;
let _pendingMatchTrxId = null;

function _findTrx(isoDate, trxId) {
  const day = reconData.find(d => d.isoDate === isoDate);
  const trx = day && day.transactions.find(t => t.id === trxId);
  return { day, trx };
}

function _fillCompareTable(day, trx, withOriginal) {
  const diff = trx.bank - trx.system;
  const sameNom = diff === 0;
  const rows = [];
  const add = (f, a, b, res, cls) => rows.push(`<tr class="${cls || ''}"><td class="f">${f}</td><td>${a}</td><td>${b}</td><td class="r">${res}</td></tr>`);
  add('ID Referensi', `<span class="mono">${esc(trx.id)}</span>`, `<span class="mono">${esc(trx.partnerRef)}</span>`, '—');
  add('No. VA', `<span class="mono">${esc(trx.va)}</span>`, '—', '—');
  add('Sekolah', esc(trx.school), '—', '—');
  add('Nama Akun', esc(trx.accountName), esc(trx.partnerAccount), '—');
  add('Channel', channelTag(trx.channel), '—', '—');
  add('Tanggal Transaksi', esc(day.displayDate), esc(day.displayDate), '<span class="badge success">Sama</span>');
  if (withOriginal && trx.history && trx.history.length) {
    const h0 = trx.history[0];
    add('Nominal awal (sebelum koreksi)', fmt(h0.before.bank), fmt(h0.before.system),
      h0.before.bank === h0.before.system ? '<span class="badge success">Sama</span>' : `<span class="badge danger">${fmtDiff(h0.before.bank - h0.before.system)}</span>`, 'orig');
  }
  add('<b>Nominal Transaksi</b>', `<b>${fmt(trx.bank)}</b>`, `<b>${fmt(trx.system)}</b>`,
    sameNom ? '<span class="badge success">Sama</span>' : '<span class="badge danger">Berbeda</span>', 'nom');
  add('<b>Selisih</b>', '', '', `<b class="${sameNom ? 'td-success' : 'td-danger'}">${sameNom ? 'Rp 0' : fmtDiff(diff)}</b>`, 'nom');
  document.getElementById('cmp-tbody').innerHTML = rows.join('');
  document.getElementById('mm-trx-label').textContent = '— ' + trx.id;
}

function _resetMatchForm(trx) {
  document.querySelector('input[name="adj-mode"][value="psp"]').checked = true;
  document.getElementById('adj-custom').value = '';
  document.getElementById('adj-psp-val').textContent     = fmt(trx.bank);
  document.getElementById('adj-partner-val').textContent = fmt(trx.system);
  document.getElementById('mm-cause').value = '';
  document.getElementById('mm-proof').value = '';
  document.getElementById('mm-proof-name').textContent = 'Pilih file (PDF / gambar / Excel)';
  document.getElementById('mm-proof-drop').classList.remove('has');
  document.getElementById('match-approval-note').value = '';
  document.getElementById('mm-verified').checked = false;
}

function _matchFinal(trx) {
  const mode = document.querySelector('input[name="adj-mode"]:checked').value;
  let final;
  if (mode === 'psp') final = trx.bank;
  else if (mode === 'partner') final = trx.system;
  else { const v = document.getElementById('adj-custom').value; final = v === '' ? NaN : Number(v); }
  return { mode, final };
}

function updateMatchImpact() {
  const { day, trx } = _findTrx(_pendingMatchDate, _pendingMatchTrxId);
  if (!trx) return;
  const { mode, final } = _matchFinal(trx);
  const box  = document.getElementById('mm-impact');
  const warn = document.getElementById('mm-warn');
  document.getElementById('adj-custom').disabled = mode !== 'custom';

  if (!Number.isFinite(final) || final < 0) {
    box.innerHTML = '';
    warn.className = 'mm-warn show';
    warn.textContent = 'Isi nominal koreksi manual terlebih dahulu.';
    return;
  }
  const sum = getDaySummary(day);
  const afterBank = sum.totalBank   - trx.bank   + final;
  const afterSys  = sum.totalSystem - trx.system + final;
  const chg = (a, b) => a === b ? `${fmt(a)} <i>tidak berubah</i>` : `${fmt(a)} <span class="arr">→</span> <b>${fmt(b)}</b>`;
  box.innerHTML = `
    <div class="impact-title">Dampak ke rekonsiliasi ${esc(day.displayDate)}</div>
    <div class="impact-row"><span>Nominal PSP (transaksi ini)</span><span>${chg(trx.bank, final)}</span></div>
    <div class="impact-row"><span>Nominal Partner (transaksi ini)</span><span>${chg(trx.system, final)}</span></div>
    <div class="impact-row"><span>Selisih transaksi</span><span>${fmtDiff(trx.bank - trx.system)} <span class="arr">→</span> <b>Rp 0</b></span></div>
    <div class="impact-row"><span>Total PSP tanggal ini</span><span>${chg(sum.totalBank, afterBank)}</span></div>
    <div class="impact-row"><span>Total Partner tanggal ini</span><span>${chg(sum.totalSystem, afterSys)}</span></div>
    <div class="impact-row total"><span>Selisih total tanggal ini</span><span>${fmtDiff(sum.diff)} <span class="arr">→</span> <b>${fmtDiff(afterBank - afterSys)}</b></span></div>`;

  const bankChanged = final !== trx.bank;
  const sysChanged  = final !== trx.system;
  const msgs = [];
  if (bankChanged) msgs.push(`Nominal <b>PSP/Bank</b> diubah ${fmt(trx.bank)} → ${fmt(final)} (${fmtDiff(final - trx.bank)}). Ini mengoreksi data mutasi bank.`);
  if (sysChanged)  msgs.push(`Nominal <b>Partner</b> diubah ${fmt(trx.system)} → ${fmt(final)} (${fmtDiff(final - trx.system)}).`);
  if (msgs.length) { warn.className = 'mm-warn show'; warn.innerHTML = msgs.join('<br>') + '<br>Bukti pendukung <b>wajib</b> dilampirkan.'; }
  else { warn.className = 'mm-warn'; warn.innerHTML = ''; }
  document.getElementById('mm-proof-req').style.display = msgs.length ? '' : 'none';
}

function onProofSelected(input) {
  const f = input.files && input.files[0];
  document.getElementById('mm-proof-name').textContent = f ? `${f.name} (${Math.max(1, Math.round(f.size / 1024))} KB)` : 'Pilih file (PDF / gambar / Excel)';
  document.getElementById('mm-proof-drop').classList.toggle('has', !!f);
}

function manualMatch(isoDate, trxId) {
  const { day, trx } = _findTrx(isoDate, trxId);
  if (!trx) return;
  _pendingMatchDate  = isoDate;
  _pendingMatchTrxId = trxId;
  _fillCompareTable(day, trx, false);
  _resetMatchForm(trx);
  _updateMatchModalStats(isoDate);
  document.getElementById('match-compare-footer').style.display = 'block';
  document.getElementById('match-view-footer').style.display    = 'none';
  document.getElementById('modal-match-compare-title').textContent = 'Verifikasi Match Manual';
  updateMatchImpact();
  toggleModal('modal-match-compare', true);
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function approveManualMatch() {
  const { day, trx } = _findTrx(_pendingMatchDate, _pendingMatchTrxId);
  if (!trx) return;
  const { mode, final } = _matchFinal(trx);
  const cause = document.getElementById('mm-cause').value;
  const note  = (document.getElementById('match-approval-note').value || '').trim();
  const file  = document.getElementById('mm-proof').files[0];
  const bankChanged = final !== trx.bank;
  const sysChanged  = final !== trx.system;
  const changed = bankChanged || sysChanged;

  if (!Number.isFinite(final) || final < 0) { showToast('Isi nominal koreksi manual dengan benar.', 'rose'); return; }
  if (!cause)             { showToast('Pilih penyebab selisih terlebih dahulu.', 'rose'); return; }
  if (changed && !file)   { showToast('Nominal berubah — lampirkan bukti pendukung.', 'rose'); return; }
  if (note.length < 10)   { showToast('Keterangan approval minimal 10 karakter.', 'rose'); return; }
  if (!document.getElementById('mm-verified').checked) { showToast('Centang pernyataan verifikasi terlebih dahulu.', 'rose'); return; }

  const before = { bank: trx.bank, system: trx.system, status: trx.status };
  const modeLabel = { psp: 'ikut PSP', partner: 'ikut Partner', custom: 'koreksi manual' }[mode];
  trx.history = trx.history || [];
  trx.history.push({
    ts: Date.now(), user: currentUser(), mode: modeLabel, cause, note,
    proof: file ? file.name : null, before, after: { bank: final, system: final },
  });
  trx.bank = final; trx.system = final; trx.status = 'Match';
  trx.note = `Match Manual (${modeLabel}) — ${cause}: ${note}`;

  addAudit({
    kat: 'Perubahan Data Rekon',
    aksi: changed ? 'Match Manual + Koreksi Nominal' : 'Match Manual (nominal tetap)',
    objek: `${trx.id} · ${trx.school} (${day.displayDate})`,
    before: `PSP ${fmt(before.bank)} · Partner ${fmt(before.system)} · ${before.status}`,
    after:  `PSP ${fmt(final)} · Partner ${fmt(final)} · Match`,
    ket: `${cause}. ${note}` + (file ? ` Bukti: ${file.name}` : ''),
  });

  closeMatchModal();
  renderDetailTable();
  if (_detailTab === 'perbedaan') renderDiffTable();
  showToast(`${trx.id} (${trx.school}) di-approve & Match${changed ? ' — nominal dikoreksi' : ''}. Tercatat di Audit.`, 'emerald');
}

function viewMatchDetail(isoDate, trxId) {
  const { day, trx } = _findTrx(isoDate, trxId);
  if (!trx) return;
  _fillCompareTable(day, trx, true);
  _updateMatchModalStats(isoDate);
  const hist = trx.history || [];
  document.getElementById('mm-history').innerHTML = hist.length ? hist.map(h => {
    const nomChg = h.before.bank !== h.after.bank || h.before.system !== h.after.system;
    return `<div class="hist-item">
      <div class="hist-head"><b>${esc(fmtWaktu(h.ts))}</b><span>oleh ${esc(h.user)} · ${esc(h.mode)}</span></div>
      <div class="hist-row"><span>PSP</span><span>${fmt(h.before.bank)} <i class="arr">→</i> <b>${fmt(h.after.bank)}</b></span></div>
      <div class="hist-row"><span>Partner</span><span>${fmt(h.before.system)} <i class="arr">→</i> <b>${fmt(h.after.system)}</b></span></div>
      <div class="hist-row"><span>Status</span><span>${esc(h.before.status)} <i class="arr">→</i> <b>Match</b></span></div>
      <div class="hist-row"><span>Penyebab</span><span>${esc(h.cause)}</span></div>
      <div class="hist-row"><span>Bukti</span><span>${h.proof ? esc(h.proof) : '<i>tidak dilampirkan</i>'}</span></div>
      ${nomChg ? '<div class="hist-flag">Nominal dikoreksi manual</div>' : ''}
    </div>`;
  }).join('') : '<div class="hist-empty">Tidak ada perubahan manual — transaksi cocok otomatis oleh sistem.</div>';
  document.getElementById('match-approval-note-view').value = trx.note || '';
  document.getElementById('match-compare-footer').style.display = 'none';
  document.getElementById('match-view-footer').style.display    = 'block';
  document.getElementById('modal-match-compare-title').textContent = 'Detail Transaksi — ' + trx.id;
  toggleModal('modal-match-compare', true);
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function closeMatchModal() {
  toggleModal('modal-match-compare', false);
}

/* ============================================================
   AUDIT LOG
   ============================================================ */
const auditLog = [];
let _auditCat = '';

function addAudit(e) {
  auditLog.push(Object.assign({ ts: Date.now(), user: currentUser() }, e));
  renderAudit();
}

function seedAudit() {
  const H = 3600e3, D = 24 * H, now = Date.now();
  const seed = [
    { off: 2*H,       user:'arief.rahman', kat:'Perubahan Data Rekon', aksi:'Match Manual + Koreksi Nominal', objek:'REF-2802 · SDN Menteng 01 Pagi (28 Des 2026)', before:'PSP Rp 12.050.000 · Partner Rp 13.000.000 · Tidak Match', after:'PSP Rp 13.000.000 · Partner Rp 13.000.000 · Match', ket:'Salah input data partner. Mutasi bank diperbarui setelah rekening koran. Bukti: rekening_koran_28des.pdf' },
    { off: 5*H,       user:'admin',        kat:'Perubahan Data Rekon', aksi:'Upload Data Partner', objek:'Tanggal 29 Des 2026', before:'Belum upload', after:'1.238 baris (partner_29des.xlsx)', ket:'Upload per tanggal dari halaman Rekonsiliasi Harian.' },
    { off: 1*D+2*H,   user:'admin',        kat:'Penarikan Dana',       aksi:'Tarik Fee VA (Tarik semua / terpilih)', objek:'4 sekolah', before:'Rp 14.320.000 tersedia', after:'Rp 0 (ditarik)', ket:'WD-20261230-001 → BCA • 8830-1122-33 — Operasional Perusahaan.', amount:14320000 },
    { off: 1*D+6*H,   user:'arief.rahman', kat:'Perubahan Data Rekon', aksi:'Match Manual (nominal tetap)', objek:'REF-2904 · SMP Al-Azhar 14 (29 Des 2026)', before:'PSP Rp 27.800.000 · Partner Rp 27.800.000 · Pending', after:'PSP Rp 27.800.000 · Partner Rp 27.800.000 · Match', ket:'Belum settlement / cut-off. Settlement bank dikonfirmasi H+1.' },
    { off: 2*D+1*H,   user:'admin',        kat:'Penarikan Dana',       aksi:'Tarik Cashback (Per sekolah)', objek:'SMK Muhammadiyah 1', before:'Rp 148.000 tersedia', after:'Rp 0 (ditarik)', ket:'WD-20261229-002 → Mandiri • 1370-0099-8877 — Pendapatan Fee.', amount:148000 },
    { off: 2*D+4*H,   user:'admin',        kat:'Akses',                aksi:'Login', objek:'Sesi aplikasi', before:'—', after:'Berhasil', ket:'Login dengan username admin.' },
  ];
  seed.forEach(x => { const { off, ...rest } = x; auditLog.push(Object.assign({ ts: now - off }, rest)); });
}

function setAuditCat(cat) {
  _auditCat = cat;
  document.querySelectorAll('#audit-pills .audit-pill').forEach(b => b.classList.toggle('active', b.dataset.cat === cat));
  renderAudit();
}

function renderAudit() {
  const tbody = document.getElementById('audit-tbody');
  if (!tbody) return;

  // metrics (seluruh log)
  const recon = auditLog.filter(e => e.kat === 'Perubahan Data Rekon');
  const wd    = auditLog.filter(e => e.kat === 'Penarikan Dana');
  document.getElementById('audit-m-total').textContent = auditLog.length.toLocaleString('id-ID');
  document.getElementById('audit-m-recon').textContent = recon.length.toLocaleString('id-ID');
  document.getElementById('audit-m-wd').textContent    = fmt(wd.reduce((s, e) => s + (e.amount || 0), 0));
  document.getElementById('audit-m-wd-sub').textContent = `${wd.length} penarikan fee VA & cashback`;
  const koreksi = recon.filter(e => /Koreksi/.test(e.aksi)).length;
  document.getElementById('audit-m-recon-sub').textContent = `${koreksi} koreksi nominal · ${recon.length - koreksi} lainnya`;

  // user filter options
  const sel = document.getElementById('audit-user');
  const users = Array.from(new Set(auditLog.map(e => e.user))).sort();
  if (sel.options.length - 1 !== users.length) {
    const cur = sel.value;
    sel.innerHTML = '<option value="">Semua User</option>' + users.map(u => `<option>${esc(u)}</option>`).join('');
    sel.value = cur;
  }

  const q = (document.getElementById('audit-search').value || '').toLowerCase();
  const u = sel.value;
  const rows = auditLog.filter(e =>
    (!_auditCat || e.kat === _auditCat) && (!u || e.user === u) &&
    (!q || [e.user, e.kat, e.aksi, e.objek, e.before, e.after, e.ket].join(' ').toLowerCase().includes(q))
  ).sort((a, b) => b.ts - a.ts);

  const katCls = { 'Perubahan Data Rekon': 'info', 'Penarikan Dana': 'warning', 'Akses': 'muted' };
  tbody.innerHTML = rows.length ? rows.map(e => `
    <tr>
      <td class="td-muted" style="white-space:nowrap">${esc(fmtWaktu(e.ts))}</td>
      <td class="td-bold">${esc(e.user)}</td>
      <td><span class="badge ${katCls[e.kat] || 'muted'}">${esc(e.kat)}</span></td>
      <td style="min-width:150px;font-weight:600">${esc(e.aksi)}</td>
      <td style="min-width:170px">${esc(e.objek)}</td>
      <td class="aud-before">${esc(e.before)}</td>
      <td class="aud-after">${esc(e.after)}</td>
      <td class="td-muted" style="min-width:240px;font-size:12px">${esc(e.ket)}</td>
    </tr>`).join('')
    : `<tr><td colspan="8" style="text-align:center;padding:28px;color:var(--slate-400)">Tidak ada log yang sesuai filter.</td></tr>`;
  document.getElementById('audit-count').textContent = `Menampilkan ${rows.length} dari ${auditLog.length} log`;
}

/* ============================================================
   LOGIN (demo, sisi klien — bukan pengamanan sungguhan)
   ============================================================ */
const DEMO_USER = 'admin';
const DEMO_PASS = 'admin';

function currentUser() { return sessionStorage.getItem('rekon_user') || DEMO_USER; }

function toggleLoginPass() {
  const i = document.getElementById('login-pass');
  i.type = i.type === 'password' ? 'text' : 'password';
}

function _applyUserToTopbar() {
  const n = document.querySelector('.admin-name');
  if (n) n.textContent = currentUser();
}

function submitLogin(ev) {
  ev.preventDefault();
  const u = document.getElementById('login-user').value.trim();
  const p = document.getElementById('login-pass').value;
  const err = document.getElementById('login-error');
  if (u !== DEMO_USER || p !== DEMO_PASS) {
    err.textContent = 'Username atau password salah.';
    document.getElementById('login-pass').value = '';
    return;
  }
  err.textContent = '';
  sessionStorage.setItem('rekon_auth', '1');
  sessionStorage.setItem('rekon_user', u);
  document.documentElement.classList.remove('locked');
  _applyUserToTopbar();
  addAudit({ kat: 'Akses', aksi: 'Login', objek: 'Sesi aplikasi', before: '—', after: 'Berhasil', ket: `Login dengan username ${u}.` });
  switchTab('dashboard');
  if (typeof Chart !== 'undefined' && Chart.instances) Object.values(Chart.instances).forEach(c => c.resize());
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function logout() {
  if (sessionStorage.getItem('rekon_auth') === '1') {
    addAudit({ kat: 'Akses', aksi: 'Logout', objek: 'Sesi aplikasi', before: 'Aktif', after: 'Selesai', ket: `Logout oleh ${currentUser()}.` });
  }
  sessionStorage.removeItem('rekon_auth');
  document.documentElement.classList.add('locked');
  document.getElementById('login-pass').value = '';
  document.getElementById('login-error').textContent = '';
  document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open'));
  setTimeout(() => document.getElementById('login-user').focus(), 50);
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
document.addEventListener('DOMContentLoaded', () => {
  if (typeof lucide !== 'undefined') lucide.createIcons();
  switchTab('dashboard');
  filterBatchRecon();
  filterDailyRecon();
  initChart();
  _feeSelectAllAvailable();
  renderFeeTable('feeva');
  renderFeeTable('cashback');
  seedAudit();
  renderAudit();
  _applyUserToTopbar();
  if (document.documentElement.classList.contains('locked')) document.getElementById('login-user').focus();
});
