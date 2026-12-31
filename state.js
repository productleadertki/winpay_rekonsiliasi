/* ============================================================
   REKON APP — state.js  (v002)
   Keadaan aplikasi + aturan bisnis tanpa DOM:
   data sumber PSP/Partner, mesin rekon, penyesuaian & approval,
   penguncian periode, ledger fee, penarikan, jurnal, audit,
   builder laporan.  Dimuat setelah lib.js dan sebelum app.js.
   ============================================================ */
'use strict';

const APP_VERSION = '002';
const STORE_KEY   = 'rekon_state_v002';
const AS_OF_DEFAULT = '2026-12-31';
const DEMO_USERS  = { admin: 'admin', manager: 'manager' };   // demo; bukan pengamanan sungguhan

const CHANNEL_FEE = {   // fee per transaksi (contoh dari prototipe, belum diverifikasi ke kontrak bank)
  'BRIVA': { winpay: 500, channel: 2000 }, 'BNI VA': { winpay: 500, channel: 2500 },
  'Mandiri Bill': { winpay: 500, channel: 3000 }, 'BCA VA': { winpay: 500, channel: 3300 },
  'BSI VA': { winpay: 500, channel: 1940 },
};

/* Master sekolah untuk fee. opening = saldo awal yang dibawa dari periode sebelumnya. */
const SCHOOL_MASTER = [
  { id: 'SCH-001', name: 'SMA Negeri 1 Semarang', channel: 'BRIVA',        feeSek: 500, cashRate: 250, open: { trx: 3120, pers: 6240000, sek: 1560000 } },
  { id: 'SCH-055', name: 'SMK Telkom Jakarta',    channel: 'BNI VA',       feeSek: 500, cashRate: 250, open: { trx: 2210, pers: 4420000, sek: 1105000 } },
  { id: 'SCH-019', name: 'SMA Kristen Petra 1',   channel: 'BCA VA',       feeSek: 500, cashRate: 200, open: { trx: 1840, pers: 4600000, sek: 920000 } },
  { id: 'SCH-088', name: 'SMPN 1 Yogyakarta',     channel: 'BSI VA',       feeSek: 0,   cashRate: 200, open: { trx: 1320, pers: 2640000, sek: 0 } },
  { id: 'SCH-042', name: 'SMK Negeri 2 Bandung',  channel: 'BNI VA',       feeSek: 500, cashRate: 250, open: { trx: 1985, pers: 3970000, sek: 992500 } },
  { id: 'SCH-061', name: 'SMA Taruna Nusantara',  channel: 'BRIVA',        feeSek: 500, cashRate: 300, open: { trx: 2480, pers: 4960000, sek: 1240000 } },
  { id: 'SCH-073', name: 'MAN Insan Cendekia',    channel: 'BSI VA',       feeSek: 0,   cashRate: 200, open: { trx: 1105, pers: 2210000, sek: 0 } },
  { id: 'SCH-090', name: 'SMP Al-Azhar 14',       channel: 'Mandiri Bill', feeSek: 0,   cashRate: 200, open: { trx: 960,  pers: 2880000, sek: 0 } },
  { id: 'SCH-027', name: 'SMK Muhammadiyah 1',    channel: 'BRIVA',        feeSek: 500, cashRate: 200, open: { trx: 740,  pers: 1480000, sek: 370000 } },
  { id: 'SCH-100', name: 'SDN Menteng 01 Pagi',   channel: 'BNI VA',       feeSek: 0,   cashRate: 200, open: null },
  { id: 'SCH-101', name: 'SMA Negeri 3 Surabaya', channel: 'BCA VA',       feeSek: 0,   cashRate: 200, open: null },
];
const SCHOOL_BY_NAME = new Map(SCHOOL_MASTER.map(s => [s.name, s]));
const FEE_LABEL = { feeva: 'Fee VA', cashback: 'Cashback' };

/* ---------- data awal (kompak). Dikonversi menjadi record PSP + file partner ---------- */
const LEGACY_SEED = [
  { isoDate: '2026-12-29', pspTrx: 1240, partnerTrx: 1238, file: 'partner_29des2026.xlsx', by: 'arief.rahman', tx: [
    ['REF-2901','8801202600192','BRIVA','SMA Negeri 1 Semarang','VA SPP SMAN 1 SMG',45500000,'PTR-882901','SMAN 1 SEMARANG',45500000,'ok',''],
    ['REF-2902','8801202600411','BNI VA','SMK Negeri 2 Bandung','VA SPP SMKN 2 BDG',20500000,'PTR-882902','SMKN 2 BANDUNG',25000000,'ok','Transfer batch ke-2 belum masuk mutasi bank'],
    ['REF-2903','8801202600884','BCA VA','SMA Kristen Petra 1','VA DSP PETRA 1',15850000,'PTR-882903','SMAK PETRA 1 SBY',14000000,'ok','Dugaan pembayaran dobel di channel BCA VA'],
    ['REF-2904','8801202600329','Mandiri Bill','SMP Al-Azhar 14','VA Uang Pangkal AL-14',27800000,'PTR-882904','SMP AL AZHAR 14',27800000,'pending','Menunggu konfirmasi settlement bank'],
    ['REF-2905','8801202600705','BSI VA','MAN Insan Cendekia','VA Asrama MAN IC',21450000,'PTR-882905','MAN INSAN CENDEKIA',21450000,'ok',''],
  ] },
  { isoDate: '2026-12-28', pspTrx: 1185, partnerTrx: 1184, file: 'partner_28des2026.xlsx', by: 'arief.rahman', tx: [
    ['REF-2801','8801202600501','BRIVA','SMK Telkom Jakarta','VA SPP TELKOM JKT',38250000,'PTR-882801','SMK TELKOM JKT',38250000,'ok',''],
    ['REF-2802','8801202600502','BNI VA','SDN Menteng 01 Pagi','VA Komite MENTENG 01',12050000,'PTR-882802','SDN MENTENG 01',13000000,'ok','Dugaan potongan biaya admin bank (belum terbukti)'],
    ['REF-2803','8801202600503','Mandiri Bill','SMA Taruna Nusantara','VA SPP TARUNA',32000000,'PTR-882803','SMA TARUNA NST',32000000,'ok',''],
  ] },
  { isoDate: '2026-12-27', pspTrx: 940, partnerTrx: 940, file: 'partner_27des2026.csv', by: 'admin', tx: [
    ['REF-2701','8801202600611','BCA VA','SMA Negeri 3 Surabaya','VA SPP SMAN 3 SBY',29400000,'PTR-882701','SMAN 3 SURABAYA',29400000,'ok',''],
    ['REF-2702','8801202600612','BSI VA','SMPN 1 Yogyakarta','VA SPP SMPN 1 YK',18500000,'PTR-882702','SMPN 1 YOGYA',18500000,'pending','Cut-off transaksi malam hari'],
    ['REF-2703','8801202600613','BCA VA','SMA Negeri 3 Surabaya','VA SPP SMAN 3 SBY',8750000,null,null,null,'ok','Belum muncul di file partner'],
    [null,null,null,null,null,null,'PTR-882799','SMKN 7 SEMARANG',3250000,null,'Tidak dikenal di data PSP','REF-2799'],
  ] },
  { isoDate: '2026-12-26', pspTrx: 1090, partnerTrx: 1090, file: 'partner_26des2026.xlsx', by: 'admin', tx: [
    ['REF-2601','8801202600721','BRIVA','SMA Negeri 1 Semarang','VA SPP SMAN 1 SMG',41000000,'PTR-882601','SMAN 1 SEMARANG',41000000,'ok',''],
    ['REF-2602','8801202600722','BNI VA','SMK Muhammadiyah 1','VA SPP SMK MUH 1',15200000,'PTR-882602','SMK MUH 1',15200000,'ok',''],
  ] },
  { isoDate: '2026-12-25', pspTrx: 612, partnerTrx: 0, file: null, by: null, tx: [
    ['REF-2501','8801202600811','Mandiri Bill','SMP Al-Azhar 14','VA Uang Pangkal AL-14',19800000,'PTR-882501','SMP AL AZHAR 14',19800000,'ok',''],
    ['REF-2502','8801202600812','BSI VA','MAN Insan Cendekia','VA Asrama MAN IC',11400000,'PTR-882502','MAN INSAN CENDEKIA',11400000,'ok',''],
  ] },
];

const BATCH_DATA = [
  { id: '2026-12', year: 2026, month: 12, displayPeriod: 'Desember 2026', dateStart: '2026-12-01', dateEnd: '2026-12-31', computed: true },
  { id: '2026-11', year: 2026, month: 11, displayPeriod: 'November 2026', dateStart: '2026-11-01', dateEnd: '2026-11-30', computed: false,
    pspTrx: 24180, partnerTrx: 24165, bankNominal: 8420000000, systemNominal: 8418500000, status: 'Perlu Cek' },
  { id: '2026-10', year: 2026, month: 10, displayPeriod: 'Oktober 2026', dateStart: '2026-10-01', dateEnd: '2026-10-31', computed: false,
    pspTrx: 22350, partnerTrx: 22350, bankNominal: 7850000000, systemNominal: 7850000000, status: 'Match' },
];

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
function displayDate(iso) { return `${iso.slice(8, 10)} ${BULAN[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`; }
function ymd(ts) { const d = new Date(ts || Date.now()); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; }
function fmtTs(ts) { const d = new Date(ts), p = n => String(n).padStart(2, '0'); return `${p(d.getDate())} ${BULAN[d.getMonth()]} ${d.getFullYear()}, ${p(d.getHours())}:${p(d.getMinutes())}`; }
function rpf(n) { return Lib.rp(n); }
function rpDiff(n) { return n === 0 ? 'Rp 0' : (n < 0 ? '-' : '+') + Lib.rp(Math.abs(n)); }

/* ============================================================
   STATE
   ============================================================ */
const STATE = {
  v: 2, days: [], adjustments: [], withdrawals: [], journals: [], reopen: [], audit: [],
  batchLock: {}, assign: {}, seq: { wd: 0, adj: 0, jr: 0, ro: 0 },
};
let reconData = STATE.days;       // alias: selalu dimutasi di tempat, jangan diganti
const batchData = BATCH_DATA;

function currentUser() {
  try { return sessionStorage.getItem('rekon_user') || 'admin'; } catch (e) { return 'admin'; }
}

function seedDays() {
  return LEGACY_SEED.map(d => {
    const psp = [], partner = [];
    d.tx.forEach(t => {
      const [id, va, channel, school, acc, nomPsp, pRef, pAcc, nomPar, st, memo, reffOverride] = t;
      if (id) psp.push({ id, va, channel, school, accountName: acc, nominal: nomPsp, pspStatus: st === 'pending' ? 'pending' : 'settled', memo: memo || '' });
      if (nomPar != null) partner.push({ reff: id || reffOverride, partnerRef: pRef, accountName: pAcc, nominal: nomPar, line: partner.length + 2, memo: id ? '' : (memo || '') });
    });
    const total = partner.reduce((s, p) => s + p.nominal, 0);
    return {
      isoDate: d.isoDate, displayDate: displayDate(d.isoDate), pspTrx: d.pspTrx, partnerTrx: d.partnerTrx,
      psp, partner: d.file ? partner : [], sample: partner, lock: null, partnerFiles: [],
      partnerFile: d.file ? { name: d.file, hash: 'seed' + d.isoDate.replace(/-/g, ''), size: 0, version: 1, uploadedAt: Date.parse(d.isoDate + 'T17:30:00'), uploadedBy: d.by, rows: partner.length, errors: 0, total, seeded: true } : null,
    };
  });
}

function seedAuditAndWd() {
  const H = 3600e3, D = 24 * H, now = Date.now();
  const A = (off, user, kat, aksi, objek, before, after, ket, amount) => STATE.audit.push({ ts: now - off, user, kat, aksi, objek, before, after, ket, amount });
  A(2 * H, 'arief.rahman', 'Perubahan Data Rekon', 'Upload Data Partner', 'Tanggal 29 Des 2026', 'Belum upload', 'partner_29des2026.xlsx (5 baris)', 'Upload per tanggal dari halaman Rekonsiliasi Harian.');
  A(1 * D + 2 * H, 'admin', 'Penarikan Dana', 'Tarik Fee VA (Per sekolah)', 'SMK Muhammadiyah 1', 'Rp 1.850.000 tersedia', 'Rp 0 (ditarik)', 'WD-20261230-001 disetujui manager. BCA 8830-1122-33 - Operasional Perusahaan.', 1850000);
  A(2 * D + 1 * H, 'admin', 'Penarikan Dana', 'Tarik Cashback (Per sekolah)', 'SMK Muhammadiyah 1', 'Rp 148.000 tersedia', 'Rp 0 (ditarik)', 'WD-20261229-002 disetujui manager. Mandiri 1370-0099-8877 - Pendapatan Fee.', 148000);
  A(2 * D + 4 * H, 'admin', 'Akses', 'Login', 'Sesi aplikasi', '-', 'Berhasil', 'Login dengan username admin.');
  A(3 * D, 'manager', 'Perubahan Data Rekon', 'Tutup Bulan', 'Oktober 2026', 'Belum diproses', 'Terkunci', 'Semua tanggal Oktober 2026 sudah Match.');
  const wd = (id, kind, off, school, amount, trx, entryId, rek) => {
    STATE.assign[entryId] = id;
    STATE.withdrawals.push({ id, kind, ts: now - off, requester: 'admin', approver: 'manager', approvedAt: now - off + 20 * 60e3, status: 'Selesai', entryIds: [entryId], total: amount, bySchool: { [school]: { amount, count: trx } },
      rek, note: 'Data seed', idem: 'seed-' + id, bankRef: 'BNK' + id.slice(3).replace(/-/g, ''), history: [{ ts: now - off, user: 'admin', aksi: 'Diajukan' }, { ts: now - off + 20 * 60e3, user: 'manager', aksi: 'Disetujui' }, { ts: now - off + 22 * 60e3, user: 'sistem', aksi: 'Selesai (bank)' }] });
    STATE.seq.wd++;
    postJournal(STATE.withdrawals[STATE.withdrawals.length - 1], now - off + 22 * 60e3);
  };
  wd('WD-20261230-001', 'feeva', 1 * D + 2 * H, 'SMK Muhammadiyah 1', 1850000, 740, 'OPEN:SCH-027:feeva', 'BCA • 8830-1122-33 — Operasional Perusahaan');
  wd('WD-20261229-002', 'cashback', 2 * D + 1 * H, 'SMK Muhammadiyah 1', 148000, 740, 'OPEN:SCH-027:cashback', 'Mandiri • 1370-0099-8877 — Pendapatan Fee');
  STATE.batchLock['2026-10'] = { by: 'manager', at: now - 3 * D };
}

function resetState() {
  STATE.days.length = 0; STATE.days.push(...seedDays());
  STATE.adjustments.length = 0; STATE.withdrawals.length = 0; STATE.journals.length = 0; STATE.reopen.length = 0; STATE.audit.length = 0;
  STATE.batchLock = {}; STATE.assign = {}; STATE.seq = { wd: 0, adj: 0, jr: 0, ro: 0 };
  seedAuditAndWd();
  recomputeAll();
}

/* ---------- persistensi (localStorage), tanpa hari uji volume ---------- */
function saveState() {
  try {
    const copy = {
      v: STATE.v, adjustments: STATE.adjustments, withdrawals: STATE.withdrawals, journals: STATE.journals, reopen: STATE.reopen,
      audit: STATE.audit.slice(-2000), batchLock: STATE.batchLock, assign: STATE.assign, seq: STATE.seq,
      days: STATE.days.filter(d => !d.synthetic).map(d => ({ isoDate: d.isoDate, displayDate: d.displayDate, pspTrx: d.pspTrx, partnerTrx: d.partnerTrx, psp: d.psp, partner: d.partner, sample: d.sample, lock: d.lock, partnerFile: d.partnerFile, partnerFiles: d.partnerFiles })),
    };
    localStorage.setItem(STORE_KEY, JSON.stringify(copy));
  } catch (e) { /* kuota penuh / tidak tersedia: lanjut tanpa persist */ }
}
function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return false;
    const s = JSON.parse(raw);
    if (!s || s.v !== 2) return false;
    STATE.days.length = 0; STATE.days.push(...s.days);
    ['adjustments', 'withdrawals', 'journals', 'reopen', 'audit'].forEach(k => { STATE[k].length = 0; STATE[k].push(...(s[k] || [])); });
    STATE.batchLock = s.batchLock || {}; STATE.assign = s.assign || {}; STATE.seq = s.seq || STATE.seq;
    recomputeAll();
    return true;
  } catch (e) { return false; }
}
function initState() { if (!loadState()) { resetState(); saveState(); } }
function clearSavedState() { try { localStorage.removeItem(STORE_KEY); } catch (e) { /* abaikan */ } }

/* ============================================================
   AUDIT
   ============================================================ */
function addAudit(e) {
  STATE.audit.push(Object.assign({ ts: Date.now(), user: currentUser() }, e));
  saveState();
}

/* ============================================================
   REKON: hitung ulang satu hari
   ============================================================ */
const MODE_LABEL = { psp: 'ikut PSP', partner: 'ikut Partner', custom: 'koreksi manual', match: 'nominal sudah sama' };

function recomputeDay(day) {
  const rows = Lib.matchDay(day.psp, day.partner || [], !!day.partnerFile);
  const byId = new Map(rows.map(r => [r.id, r]));
  STATE.adjustments.filter(a => a.isoDate === day.isoDate && (a.status === 'Disetujui' || a.status === 'Menunggu')).forEach(a => {
    const r = byId.get(a.trxId);
    const sameSource = r && r.srcBank === a.before.bank && r.srcSystem === a.before.system && r.status !== 'Match';
    if (!sameSource) {
      a.status = 'Kedaluwarsa';
      a.decisionNote = r && r.status === 'Match' ? 'Data sumber sudah cocok sendiri setelah file diganti.' : 'Data sumber berubah (file diganti) sehingga penyesuaian tidak berlaku lagi.';
      STATE.audit.push({ ts: Date.now(), user: 'sistem', kat: 'Perubahan Data Rekon', aksi: 'Penyesuaian Kedaluwarsa', objek: `${a.trxId} (${day.displayDate})`, before: a.id + ' ' + (a.needsApproval ? 'menunggu / disetujui' : 'aktif'), after: 'Kedaluwarsa', ket: a.decisionNote });
      return;
    }
    if (a.status === 'Menunggu') { r.approval = { id: a.id, requester: a.requester }; return; }
    r.bank = a.final; r.system = a.final; r.status = 'Match'; r.adjusted = true; r.adjId = a.id;
    r.note = `Match manual (${MODE_LABEL[a.mode] || a.mode}) — ${a.cause}: ${a.note}`;
  });
  day.transactions = rows; day._idx = byId; invalidateLedger();
  return rows;
}
function recomputeAll() { STATE.days.forEach(recomputeDay); }
function findDay(iso) { return STATE.days.find(d => d.isoDate === iso); }
function monthOf(iso) { return iso.slice(0, 7); }

function getDaySummary(day) {
  const rows = day.transactions;
  let totalBank = 0, totalSystem = 0, nMatch = 0, nPending = 0, nUnmatch = 0, nWait = 0;
  for (let i = 0; i < rows.length; i++) {
    const t = rows[i]; totalBank += t.bank; totalSystem += t.system;
    if (t.status === 'Match') nMatch++; else if (t.status === 'Pending') nPending++; else nUnmatch++;
    if (t.kategori === 'MENUNGGU_PARTNER') nWait++;
  }
  const waiting = !day.partnerFile;
  let status = 'Match';
  if (waiting) status = 'Menunggu Partner';
  else if (nUnmatch) status = 'Tidak Match';
  else if (nPending) status = 'Perlu Cek';
  return { totalBank, totalSystem, diff: waiting ? 0 : totalBank - totalSystem, status, waiting, nMatch, nPending, nUnmatch, count: rows.length };
}

/* ============================================================
   UPLOAD / GANTI FILE PARTNER
   ============================================================ */
function dayLocked(day) { return !!(day.lock || STATE.batchLock[monthOf(day.isoDate)]); }

/* parsed = hasil Lib.parsePartnerTable ; meta = {name,size,hash} */
function applyPartnerFile(isoDate, parsed, meta, user, reason) {
  const day = findDay(isoDate);
  if (!day) return { ok: false, reason: 'Tanggal tidak ditemukan.' };
  if (dayLocked(day)) return { ok: false, reason: 'Tanggal sudah dikunci. Ajukan buka kembali periode lebih dulu.' };
  if (parsed.headerError) return { ok: false, reason: parsed.headerError };
  if (!parsed.rows.length) return { ok: false, reason: 'Tidak ada baris valid di file.' };
  const prev = day.partnerFile;
  if (prev && prev.hash === meta.hash) return { ok: false, reason: 'File identik dengan file yang sedang dipakai (hash sama).' };
  if (prev && !(reason || '').trim()) return { ok: false, reason: 'Alasan penggantian file wajib diisi.' };
  const before = getDaySummary(day);
  if (prev) day.partnerFiles.push(Object.assign({}, prev, { replacedAt: Date.now(), replacedBy: user, replaceReason: reason }));
  day.partner = parsed.rows.map(r => Object.assign({}, r));
  day.partnerFile = { name: meta.name, hash: meta.hash, size: meta.size, version: prev ? prev.version + 1 : 1, uploadedAt: Date.now(), uploadedBy: user, rows: parsed.rows.length, errors: parsed.errors.length, total: parsed.total, replaceReason: prev ? reason : '' };
  day.partnerTrx = parsed.rows.length;
  recomputeDay(day);
  const after = getDaySummary(day);
  addAudit({
    kat: 'Perubahan Data Rekon', aksi: prev ? 'Ganti File Partner' : 'Upload Data Partner', objek: `Tanggal ${day.displayDate}`,
    before: prev ? `${prev.name} (v${prev.version}) — ${before.nMatch} match, ${before.nUnmatch} tidak match` : 'Belum upload',
    after: `${meta.name} (v${day.partnerFile.version}, ${parsed.rows.length} baris) — ${after.nMatch} match, ${after.nUnmatch} tidak match`,
    ket: (prev ? `Alasan: ${reason}. ` : '') + `Hash ${meta.hash.slice(0, 12)}; ${parsed.errors.length} baris error ditolak.`,
  });
  saveState();
  return { ok: true, day, before, after, version: day.partnerFile.version };
}

/* ============================================================
   PENYESUAIAN (match manual) + APPROVAL
   ============================================================ */
function findAdj(id) { return STATE.adjustments.find(a => a.id === id); }
function adjForTrx(isoDate, trxId, statuses) { return STATE.adjustments.filter(a => a.isoDate === isoDate && a.trxId === trxId && (!statuses || statuses.includes(a.status))); }

function submitAdjustment(p) {
  const day = findDay(p.isoDate); const row = day && day._idx.get(p.trxId);
  if (!row) return { ok: false, reason: 'Transaksi tidak ditemukan.' };
  if (row.status === 'Match') return { ok: false, reason: 'Transaksi sudah Match.' };
  if (row.approval) return { ok: false, reason: `Sudah ada pengajuan ${row.approval.id} yang menunggu persetujuan.` };
  if (!Number.isInteger(p.final) || p.final < 0) return { ok: false, reason: 'Nominal akhir tidak valid.' };
  const changed = p.final !== row.srcBank || p.final !== row.srcSystem;
  const locked = dayLocked(day);
  const needsApproval = locked || changed;
  const a = {
    id: 'ADJ-' + String(++STATE.seq.adj).padStart(4, '0'), isoDate: p.isoDate, trxId: p.trxId, school: row.school, ts: Date.now(), requester: p.user,
    mode: p.mode, final: p.final, cause: p.cause, note: p.note, proof: p.proofName || null, changed, needsApproval, locked,
    before: { bank: row.srcBank, system: row.srcSystem, status: row.status, kategori: row.kategori },
    status: needsApproval ? 'Menunggu' : 'Disetujui', approver: needsApproval ? null : p.user, decidedAt: needsApproval ? null : Date.now(), decisionNote: needsApproval ? '' : 'Nominal sudah sama — tanpa persetujuan kedua.',
  };
  STATE.adjustments.push(a);
  recomputeDay(day);
  addAudit({
    kat: 'Perubahan Data Rekon', aksi: needsApproval ? (changed ? 'Ajukan Koreksi Nominal' : 'Ajukan Penyesuaian (periode terkunci)') : 'Match Manual (nominal tetap)',
    objek: `${row.id} · ${row.school} (${day.displayDate})`,
    before: `PSP ${rpf(a.before.bank)} · Partner ${rpf(a.before.system)} · ${a.before.status}`,
    after: needsApproval ? `Menunggu persetujuan ${a.id}: akhir ${rpf(a.final)}` : `PSP ${rpf(a.final)} · Partner ${rpf(a.final)} · Match`,
    ket: `${a.cause}. ${a.note}` + (a.proof ? ` Bukti: ${a.proof}` : '') + ` [${a.id}]`,
  });
  saveState();
  return { ok: true, adj: a, needsApproval };
}

function approveAdjustment(id, user) {
  const a = findAdj(id);
  if (!a || a.status !== 'Menunggu') return { ok: false, reason: 'Pengajuan tidak ditemukan atau sudah diputuskan.' };
  if (a.requester === user) return { ok: false, reason: 'Pengaju tidak boleh menyetujui pengajuannya sendiri.' };
  const day = findDay(a.isoDate); const row = day && day._idx.get(a.trxId);
  if (!row || row.srcBank !== a.before.bank || row.srcSystem !== a.before.system) { a.status = 'Kedaluwarsa'; a.decisionNote = 'Data sumber berubah.'; recomputeDay(day); saveState(); return { ok: false, reason: 'Data sumber sudah berubah; pengajuan kedaluwarsa.' }; }
  a.status = 'Disetujui'; a.approver = user; a.decidedAt = Date.now();
  recomputeDay(day);
  addAudit({ kat: 'Perubahan Data Rekon', aksi: 'Setujui Penyesuaian', objek: `${a.trxId} · ${a.school} (${day.displayDate})`, before: `Menunggu ${a.id}`, after: `PSP ${rpf(a.final)} · Partner ${rpf(a.final)} · Match`, ket: `Diajukan ${a.requester}, disetujui ${user}. ${a.cause}.` });
  saveState();
  return { ok: true, adj: a };
}
function rejectAdjustment(id, user, reason) {
  const a = findAdj(id);
  if (!a || a.status !== 'Menunggu') return { ok: false, reason: 'Pengajuan tidak ditemukan atau sudah diputuskan.' };
  if (!(reason || '').trim()) return { ok: false, reason: 'Alasan penolakan wajib diisi.' };
  if (a.requester === user) return { ok: false, reason: 'Pengaju tidak boleh memutuskan pengajuannya sendiri. Gunakan Batalkan.' };
  a.status = 'Ditolak'; a.approver = user; a.decidedAt = Date.now(); a.decisionNote = reason;
  const day = findDay(a.isoDate); recomputeDay(day);
  addAudit({ kat: 'Perubahan Data Rekon', aksi: 'Tolak Penyesuaian', objek: `${a.trxId} · ${a.school} (${day.displayDate})`, before: `Menunggu ${a.id}`, after: 'Ditolak', ket: `Alasan: ${reason}` });
  saveState();
  return { ok: true, adj: a };
}
function cancelAdjustment(id, user) {
  const a = findAdj(id);
  if (!a || a.status !== 'Menunggu') return { ok: false, reason: 'Hanya pengajuan yang menunggu yang bisa dibatalkan.' };
  if (a.requester !== user) return { ok: false, reason: 'Hanya pengaju yang dapat membatalkan.' };
  a.status = 'Dibatalkan'; a.decidedAt = Date.now();
  const day = findDay(a.isoDate); recomputeDay(day);
  addAudit({ kat: 'Perubahan Data Rekon', aksi: 'Batalkan Pengajuan', objek: `${a.trxId} (${day.displayDate})`, before: `Menunggu ${a.id}`, after: 'Dibatalkan', ket: `Dibatalkan oleh pengaju ${user}.` });
  saveState();
  return { ok: true };
}

/* ============================================================
   PENGUNCIAN PERIODE
   ============================================================ */
function canCloseDay(day) {
  const reasons = [];
  if (day.synthetic) reasons.push('Hari uji volume tidak dapat ditutup.');
  if (!day.partnerFile) reasons.push('File partner belum diupload.');
  const s = getDaySummary(day);
  if (day.partnerFile && s.nUnmatch + s.nPending > 0) reasons.push(`${s.nUnmatch + s.nPending} transaksi belum Match (${s.nUnmatch} tidak match, ${s.nPending} pending).`);
  const pend = STATE.adjustments.filter(a => a.isoDate === day.isoDate && a.status === 'Menunggu').length;
  if (pend) reasons.push(`${pend} penyesuaian masih menunggu persetujuan.`);
  if (day.lock) reasons.push('Tanggal sudah ditutup.');
  return { ok: reasons.length === 0, reasons };
}
function closeDay(iso, user) {
  const day = findDay(iso); const c = canCloseDay(day);
  if (!c.ok) return { ok: false, reason: c.reasons.join(' ') };
  day.lock = { by: user, at: Date.now() };
  addAudit({ kat: 'Perubahan Data Rekon', aksi: 'Tutup Tanggal', objek: `Tanggal ${day.displayDate}`, before: 'Terbuka', after: 'Terkunci', ket: `Semua ${day.transactions.length} transaksi Match. File partner ${day.partnerFile.name} v${day.partnerFile.version}.` });
  saveState();
  return { ok: true };
}
function canCloseMonth(batch) {
  const reasons = [];
  if (STATE.batchLock[batch.id]) reasons.push('Bulan sudah ditutup.');
  if (batch.computed) {
    const days = STATE.days.filter(d => d.isoDate.startsWith(batch.id) && !d.synthetic);
    const open = days.filter(d => !d.lock);
    if (open.length) reasons.push(`${open.length} tanggal belum ditutup: ${open.map(d => d.isoDate.slice(8)).join(', ')}.`);
    if (!days.length) reasons.push('Belum ada data rekonsiliasi harian.');
  } else if (batch.status !== 'Match') reasons.push(`Status bulan ${batch.status}; selesaikan selisih dahulu.`);
  return { ok: reasons.length === 0, reasons };
}
function closeMonth(batchId, user) {
  const b = BATCH_DATA.find(x => x.id === batchId); const c = canCloseMonth(b);
  if (!c.ok) return { ok: false, reason: c.reasons.join(' ') };
  STATE.batchLock[batchId] = { by: user, at: Date.now() };
  addAudit({ kat: 'Perubahan Data Rekon', aksi: 'Tutup Bulan', objek: b.displayPeriod, before: 'Belum diproses', after: 'Terkunci', ket: 'Semua tanggal pada bulan ini sudah ditutup.' });
  saveState();
  return { ok: true };
}
function isBatchProcessed(batch) { return !!STATE.batchLock[batch.id]; }

function requestReopen(scope, key, reason, user) {
  if (!(reason || '').trim()) return { ok: false, reason: 'Alasan wajib diisi.' };
  if (scope === 'day') {
    const day = findDay(key);
    if (!day || !day.lock) return { ok: false, reason: 'Tanggal tidak dalam keadaan terkunci.' };
    if (STATE.batchLock[monthOf(key)]) return { ok: false, reason: 'Bulan masih terkunci. Buka kembali bulan lebih dulu.' };
  } else if (!STATE.batchLock[key]) return { ok: false, reason: 'Bulan tidak dalam keadaan terkunci.' };
  if (STATE.reopen.some(r => r.status === 'Menunggu' && r.scope === scope && r.key === key)) return { ok: false, reason: 'Sudah ada permintaan buka kembali yang menunggu.' };
  const r = { id: 'RO-' + String(++STATE.seq.ro).padStart(3, '0'), scope, key, reason, requester: user, ts: Date.now(), status: 'Menunggu' };
  STATE.reopen.push(r);
  addAudit({ kat: 'Perubahan Data Rekon', aksi: 'Ajukan Buka Kembali', objek: scope === 'day' ? 'Tanggal ' + displayDate(key) : 'Bulan ' + key, before: 'Terkunci', after: 'Menunggu persetujuan ' + r.id, ket: 'Alasan: ' + reason });
  saveState();
  return { ok: true, req: r };
}
function approveReopen(id, user) {
  const r = STATE.reopen.find(x => x.id === id);
  if (!r || r.status !== 'Menunggu') return { ok: false, reason: 'Permintaan tidak ditemukan atau sudah diputuskan.' };
  if (r.requester === user) return { ok: false, reason: 'Pengaju tidak boleh menyetujui permintaannya sendiri.' };
  if (r.scope === 'day') { const d = findDay(r.key); d.lock = null; } else delete STATE.batchLock[r.key];
  r.status = 'Disetujui'; r.approver = user; r.decidedAt = Date.now();
  addAudit({ kat: 'Perubahan Data Rekon', aksi: 'Buka Kembali Periode', objek: r.scope === 'day' ? 'Tanggal ' + displayDate(r.key) : 'Bulan ' + r.key, before: 'Terkunci', after: 'Terbuka', ket: `Diajukan ${r.requester}, disetujui ${user}. Alasan: ${r.reason}` });
  saveState();
  return { ok: true };
}
function rejectReopen(id, user, reason) {
  const r = STATE.reopen.find(x => x.id === id);
  if (!r || r.status !== 'Menunggu') return { ok: false, reason: 'Permintaan tidak ditemukan atau sudah diputuskan.' };
  if (!(reason || '').trim()) return { ok: false, reason: 'Alasan penolakan wajib diisi.' };
  if (r.requester === user) return { ok: false, reason: 'Pengaju tidak boleh memutuskan permintaannya sendiri.' };
  r.status = 'Ditolak'; r.approver = user; r.decidedAt = Date.now(); r.decisionNote = reason;
  addAudit({ kat: 'Perubahan Data Rekon', aksi: 'Tolak Buka Kembali', objek: r.scope === 'day' ? 'Tanggal ' + displayDate(r.key) : 'Bulan ' + r.key, before: 'Menunggu ' + r.id, after: 'Tetap terkunci', ket: 'Alasan: ' + reason });
  saveState();
  return { ok: true };
}

/* ============================================================
   LEDGER FEE & CASHBACK (diturunkan dari data rekon + saldo awal)
   ============================================================ */
let _ledger = null;
function invalidateLedger() { _ledger = null; }

function buildLedger() {
  const out = [];
  SCHOOL_MASTER.forEach(s => {
    if (!s.open) return;
    out.push({ id: `OPEN:${s.id}:feeva`, kind: 'feeva', school: s.name, schoolId: s.id, channel: s.channel, src: 'Saldo awal', trxId: '—', date: '2026-12-01', trx: s.open.trx, feePers: s.open.pers, feeSek: s.open.sek, amount: s.open.pers + s.open.sek, eligible: true });
    out.push({ id: `OPEN:${s.id}:cashback`, kind: 'cashback', school: s.name, schoolId: s.id, channel: s.channel, src: 'Saldo awal', trxId: '—', date: '2026-12-01', trx: s.open.trx, feePers: 0, feeSek: 0, amount: s.open.trx * s.cashRate, eligible: true });
  });
  STATE.days.forEach(day => {
    if (day.synthetic) return;
    day.transactions.forEach(r => {
      if (!r.hasPsp || r.kategori === 'DOBEL_PSP') return;
      const m = SCHOOL_BY_NAME.get(r.school) || { id: '—', feeSek: 0, cashRate: 200 };
      const ch = CHANNEL_FEE[r.channel] || { channel: 0 };
      const eligible = r.status === 'Match';
      out.push({ id: `${r.id}:feeva`, kind: 'feeva', school: r.school, schoolId: m.id, channel: r.channel, src: 'Transaksi', trxId: r.id, date: day.isoDate, trx: 1, feePers: ch.channel, feeSek: m.feeSek, amount: ch.channel + m.feeSek, eligible });
      out.push({ id: `${r.id}:cashback`, kind: 'cashback', school: r.school, schoolId: m.id, channel: r.channel, src: 'Transaksi', trxId: r.id, date: day.isoDate, trx: 1, feePers: 0, feeSek: 0, amount: m.cashRate, eligible });
    });
  });
  out.forEach(e => {
    const wdId = STATE.assign[e.id];
    if (wdId) { const w = STATE.withdrawals.find(x => x.id === wdId); e.wdId = wdId; e.status = w && w.status === 'Selesai' ? 'Ditarik' : 'Direservasi'; }
    else e.status = e.eligible ? 'Tersedia' : 'Ditahan';
  });
  return out;
}
function getLedger() { return _ledger || (_ledger = buildLedger()); }

/* ringkasan per sekolah untuk satu jenis */
function ledgerBySchool(kind) {
  const by = new Map();
  getLedger().filter(e => e.kind === kind).forEach(e => {
    let r = by.get(e.school);
    if (!r) { const m = SCHOOL_BY_NAME.get(e.school); by.set(e.school, r = { school: e.school, schoolId: m ? m.id : '—', channel: e.channel, rate: m ? m.cashRate : 0, trx: 0, availPers: 0, availSek: 0, avail: 0, held: 0, reserved: 0, withdrawn: 0, entryCount: 0 }); }
    r.entryCount++;
    if (e.status === 'Tersedia') { r.avail += e.amount; r.availPers += e.feePers; r.availSek += e.feeSek; r.trx += e.trx; }
    else if (e.status === 'Ditahan') r.held += e.amount;
    else if (e.status === 'Direservasi') r.reserved += e.amount;
    else if (e.status === 'Ditarik') r.withdrawn += e.amount;
  });
  return Array.from(by.values()).map(r => {
    r.status = r.avail > 0 ? 'Tersedia' : (r.reserved > 0 ? 'Diproses' : (r.held > 0 ? 'Ditahan' : 'Sudah Ditarik'));
    return r;
  }).sort((a, b) => b.avail - a.avail || a.school.localeCompare(b.school));
}

/* ============================================================
   PENARIKAN: ajukan -> setujui (orang lain) -> bank -> jurnal
   ============================================================ */
function hashStr(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); }
function findWd(id) { return STATE.withdrawals.find(w => w.id === id); }
const WD_FINAL_FAIL = ['Ditolak', 'Gagal', 'Dibatalkan'];

function releaseWd(wd) { wd.entryIds.forEach(id => { if (STATE.assign[id] === wd.id) delete STATE.assign[id]; }); invalidateLedger(); }

function createWithdrawal(p) {      // p: {kind, schools:[], rek, note, user}
  if (!p.rek) return { ok: false, reason: 'Rekening tujuan wajib dipilih.' };
  const sel = new Set(p.schools);
  const entries = getLedger().filter(e => e.kind === p.kind && sel.has(e.school) && e.status === 'Tersedia');
  if (!entries.length) return { ok: false, reason: 'Tidak ada saldo tersedia untuk sekolah yang dipilih.' };
  const idem = hashStr(p.kind + '|' + entries.map(e => e.id).sort().join(','));
  const dup = STATE.withdrawals.find(w => w.idem === idem && !WD_FINAL_FAIL.includes(w.status));
  if (dup) return { ok: false, duplicate: true, wd: dup, reason: `Permintaan yang sama sudah diajukan (${dup.id}, ${dup.status}).` };
  const total = entries.reduce((s, e) => s + e.amount, 0);
  const bySchool = {};
  entries.forEach(e => { const b = bySchool[e.school] || (bySchool[e.school] = { amount: 0, count: 0 }); b.amount += e.amount; b.count += e.trx; });
  const wd = { id: `WD-${ymd()}-${String(++STATE.seq.wd).padStart(3, '0')}`, kind: p.kind, ts: Date.now(), requester: p.user, status: 'Menunggu Persetujuan', entryIds: entries.map(e => e.id), total, bySchool, rek: p.rek, note: p.note || '', idem, history: [{ ts: Date.now(), user: p.user, aksi: 'Diajukan' }] };
  STATE.withdrawals.push(wd);
  entries.forEach(e => { STATE.assign[e.id] = wd.id; });
  invalidateLedger();
  const names = Object.keys(bySchool);
  addAudit({ kat: 'Penarikan Dana', aksi: `Ajukan Tarik ${FEE_LABEL[p.kind]} (${names.length === 1 ? 'Per sekolah' : 'Tarik semua / terpilih'})`, objek: names.length === 1 ? names[0] : `${names.length} sekolah`, before: rpf(total) + ' tersedia', after: 'Direservasi — menunggu persetujuan', ket: `${wd.id} → ${p.rek}.` + (wd.note ? ' ' + wd.note + '.' : '') + (names.length > 1 ? ' Sekolah: ' + names.join(', ') + '.' : ''), amount: 0 });
  saveState();
  return { ok: true, wd };
}

function approveWithdrawal(id, user) {
  const wd = findWd(id);
  if (!wd || wd.status !== 'Menunggu Persetujuan') return { ok: false, reason: 'Penarikan tidak ditemukan atau sudah diputuskan.' };
  if (wd.requester === user) return { ok: false, reason: 'Pengaju tidak boleh menyetujui penarikannya sendiri.' };
  const led = new Map(getLedger().map(e => [e.id, e]));
  const bad = wd.entryIds.filter(i => { const e = led.get(i); return !e || !e.eligible; });
  if (bad.length) return { ok: false, reason: `${bad.length} entri tidak lagi memenuhi syarat (transaksi sumber berubah). Tolak dan ajukan ulang.` };
  wd.status = 'Disetujui'; wd.approver = user; wd.approvedAt = Date.now(); wd.history.push({ ts: Date.now(), user, aksi: 'Disetujui' });
  addAudit({ kat: 'Penarikan Dana', aksi: 'Setujui Penarikan', objek: wd.id, before: 'Menunggu persetujuan', after: 'Disetujui — dikirim ke bank', ket: `Diajukan ${wd.requester}, disetujui ${user}. Total ${rpf(wd.total)}.` });
  saveState();
  return { ok: true, wd };
}
function rejectWithdrawal(id, user, reason) {
  const wd = findWd(id);
  if (!wd || wd.status !== 'Menunggu Persetujuan') return { ok: false, reason: 'Penarikan tidak ditemukan atau sudah diputuskan.' };
  if (!(reason || '').trim()) return { ok: false, reason: 'Alasan penolakan wajib diisi.' };
  if (wd.requester === user) return { ok: false, reason: 'Pengaju tidak boleh memutuskan penarikannya sendiri. Gunakan Batalkan.' };
  wd.status = 'Ditolak'; wd.approver = user; wd.failReason = reason; wd.history.push({ ts: Date.now(), user, aksi: 'Ditolak: ' + reason });
  releaseWd(wd);
  addAudit({ kat: 'Penarikan Dana', aksi: 'Tolak Penarikan', objek: wd.id, before: 'Menunggu persetujuan', after: 'Ditolak — saldo dikembalikan', ket: `Alasan: ${reason}` });
  saveState();
  return { ok: true };
}
function cancelWithdrawal(id, user) {
  const wd = findWd(id);
  if (!wd || wd.status !== 'Menunggu Persetujuan') return { ok: false, reason: 'Hanya penarikan yang menunggu yang bisa dibatalkan.' };
  if (wd.requester !== user) return { ok: false, reason: 'Hanya pengaju yang dapat membatalkan.' };
  wd.status = 'Dibatalkan'; wd.history.push({ ts: Date.now(), user, aksi: 'Dibatalkan' });
  releaseWd(wd);
  addAudit({ kat: 'Penarikan Dana', aksi: 'Batalkan Penarikan', objek: wd.id, before: 'Menunggu persetujuan', after: 'Dibatalkan — saldo dikembalikan', ket: `Dibatalkan oleh pengaju ${user}.` });
  saveState();
  return { ok: true };
}

/* Simulasi integrasi disbursement bank. Bukan koneksi sungguhan. */
const BankSim = {
  failNext: false, delay: 900,
  disburse(wd) {
    return new Promise(resolve => setTimeout(() => {
      if (BankSim.failNext) { BankSim.failNext = false; resolve({ ok: false, message: 'Bank menolak: rekening tujuan tidak dapat menerima transfer (simulasi).' }); }
      else resolve({ ok: true, ref: 'BNK' + ymd() + String(Math.floor(Math.random() * 1e6)).padStart(6, '0') });
    }, BankSim.delay));
  },
};

async function processWithdrawal(id) {
  const wd = findWd(id);
  if (!wd || wd.status !== 'Disetujui') return { ok: false, reason: 'Penarikan belum disetujui atau sudah diproses.' };
  wd.status = 'Diproses'; wd.history.push({ ts: Date.now(), user: 'sistem', aksi: 'Dikirim ke bank' }); saveState();
  const res = await BankSim.disburse(wd);
  if (res.ok) {
    wd.status = 'Selesai'; wd.bankRef = res.ref; wd.history.push({ ts: Date.now(), user: 'sistem', aksi: 'Selesai (konfirmasi bank ' + res.ref + ')' });
    invalidateLedger();
    const jr = postJournal(wd, Date.now());
    addAudit({ kat: 'Penarikan Dana', aksi: `Tarik ${FEE_LABEL[wd.kind]} Selesai`, objek: wd.id, before: rpf(wd.total) + ' direservasi', after: 'Rp 0 (ditarik)', ket: `Konfirmasi bank ${res.ref}; jurnal ${jr.id}. ${wd.rek}.`, amount: wd.total });
    saveState();
    return { ok: true, wd, journal: jr };
  }
  wd.status = 'Gagal'; wd.failReason = res.message; wd.history.push({ ts: Date.now(), user: 'sistem', aksi: 'Gagal: ' + res.message });
  releaseWd(wd);
  addAudit({ kat: 'Penarikan Dana', aksi: 'Penarikan Gagal', objek: wd.id, before: rpf(wd.total) + ' direservasi', after: 'Saldo dikembalikan', ket: res.message });
  saveState();
  return { ok: false, wd, reason: res.message };
}

/* Jurnal (akun adalah contoh, menunggu COA perusahaan & keputusan D-08) */
function postJournal(wd, ts) {
  const lines = wd.kind === 'feeva'
    ? [{ acc: '1-1100', name: 'Bank Operasional Perusahaan', d: wd.total, c: 0 }, { acc: '1-1200', name: 'Rekening Pooling VA', d: 0, c: wd.total }]
    : [{ acc: '2-1300', name: 'Utang Cashback Sekolah', d: wd.total, c: 0 }, { acc: '1-1200', name: 'Rekening Pooling VA', d: 0, c: wd.total }];
  const sd = lines.reduce((s, l) => s + l.d, 0), sc = lines.reduce((s, l) => s + l.c, 0);
  if (sd !== sc) throw new Error('Jurnal tidak seimbang');
  const jr = { id: `JR-${ymd(ts)}-${String(++STATE.seq.jr).padStart(3, '0')}`, ts: ts || Date.now(), wdId: wd.id, memo: `Penarikan ${FEE_LABEL[wd.kind]} ${wd.id} (${Object.keys(wd.bySchool).length} sekolah)`, lines };
  STATE.journals.push(jr);
  return jr;
}
function pendingApprovals() {
  return {
    adjustments: STATE.adjustments.filter(a => a.status === 'Menunggu'),
    withdrawals: STATE.withdrawals.filter(w => w.status === 'Menunggu Persetujuan'),
    reopen: STATE.reopen.filter(r => r.status === 'Menunggu'),
  };
}
function pendingCount() { const p = pendingApprovals(); return p.adjustments.length + p.withdrawals.length + p.reopen.length; }

/* ============================================================
   DATA UJI VOLUME (sintetis, tidak disimpan)
   ============================================================ */
function loadVolumeDay(n) {
  const iso = '2026-12-30';
  const old = STATE.days.findIndex(d => d.isoDate === iso); if (old >= 0) STATE.days.splice(old, 1);
  let seed = 12345; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const schools = SCHOOL_MASTER; const chans = Object.keys(CHANNEL_FEE);
  const psp = [], partner = [];
  for (let i = 0; i < n; i++) {
    const s = schools[i % schools.length], id = 'VOL-' + String(i + 1).padStart(6, '0');
    const nominal = (Math.floor(rnd() * 900) + 100) * 1000;
    psp.push({ id, va: '88012026' + String(100000 + i), channel: chans[i % chans.length], school: s.name, accountName: 'VA ' + s.name.slice(0, 18).toUpperCase(), nominal, pspStatus: rnd() < 0.01 ? 'pending' : 'settled', memo: '' });
    const r = rnd();
    if (r < 0.005) continue;                                                       // hanya di PSP
    partner.push({ reff: id, partnerRef: 'PV-' + (i + 1), accountName: s.name.slice(0, 16).toUpperCase(), nominal: r < 0.02 ? nominal - 2500 : nominal, line: partner.length + 2 });  // nominal beda 1.5%
    if (r > 0.9995) partner.push({ reff: id, partnerRef: 'PV-D' + i, accountName: 'DOBEL', nominal, line: partner.length + 2 });
    if (r > 0.998 && r <= 0.9995) partner.push({ reff: 'X-' + id, partnerRef: 'PV-X' + i, accountName: 'ASING', nominal: 50000, line: partner.length + 2 });
  }
  const day = { isoDate: iso, displayDate: displayDate(iso), pspTrx: psp.length, partnerTrx: partner.length, psp, partner, lock: null, partnerFiles: [], synthetic: true,
    partnerFile: { name: 'volume_uji_30des2026.csv', hash: 'synthetic', size: 0, version: 1, uploadedAt: Date.now(), uploadedBy: 'sistem', rows: partner.length, errors: 0, total: partner.reduce((s, p) => s + p.nominal, 0), seeded: true } };
  STATE.days.push(day); STATE.days.sort((a, b) => b.isoDate.localeCompare(a.isoDate));
  const t0 = Date.now(); recomputeDay(day); const ms = Date.now() - t0;
  return { day, ms, rows: psp.length };
}
function removeVolumeDay() {
  const i = STATE.days.findIndex(d => d.synthetic); if (i >= 0) STATE.days.splice(i, 1); invalidateLedger();
}

/* ============================================================
   BUILDER LAPORAN (data murni; unduhan dilakukan di app.js)
   ============================================================ */
const Reports = {
  dailyRows(from, to) {
    const head = ['Tanggal', 'Transaksi PSP', 'Nominal PSP', 'Transaksi Partner', 'Nominal Partner', 'Selisih', 'Status', 'Match', 'Pending', 'Tidak Match', 'File Partner', 'Versi', 'Terkunci'];
    const rows = STATE.days.filter(d => (!from || d.isoDate >= from) && (!to || d.isoDate <= to)).sort((a, b) => a.isoDate.localeCompare(b.isoDate)).map(d => {
      const s = getDaySummary(d);
      return [d.isoDate, d.pspTrx, s.totalBank, d.partnerTrx, s.totalSystem, s.diff, s.status, s.nMatch, s.nPending, s.nUnmatch, d.partnerFile ? d.partnerFile.name : '-', d.partnerFile ? d.partnerFile.version : '', dayLocked(d) ? 'Ya' : 'Tidak'];
    });
    return { name: 'rekap_rekonsiliasi_harian', head, rows };
  },
  detailRows(from, to, onlyException) {
    const head = ['Tanggal', 'ID Reff', 'No. VA', 'Sekolah', 'Channel', 'Nominal PSP', 'ID Reff Partner', 'Nominal Partner', 'Selisih', 'Status', 'Kategori', 'Penyesuaian', 'Keterangan'];
    const rows = [];
    STATE.days.filter(d => (!from || d.isoDate >= from) && (!to || d.isoDate <= to)).sort((a, b) => a.isoDate.localeCompare(b.isoDate)).forEach(d => {
      d.transactions.forEach(t => {
        if (onlyException && t.status === 'Match') return;
        rows.push([d.isoDate, t.id, t.va, t.school, t.channel, t.bank, t.partnerRef, t.system, t.bank - t.system, t.status, Lib.KATEGORI[t.kategori] || t.kategori, t.adjId || (t.approval ? t.approval.id + ' (menunggu)' : ''), t.note]);
      });
    });
    return { name: onlyException ? 'detail_pengecualian' : 'detail_transaksi_rekon', head, rows };
  },
  agingItems(includeSynthetic) {
    const items = [];
    STATE.days.forEach(d => {
      if (d.synthetic && !includeSynthetic) return;
      d.transactions.forEach(t => { if (t.status !== 'Match') items.push({ dateIso: d.isoDate, kategori: t.kategori, amount: t.kategori === 'MENUNGGU_PARTNER' ? t.bank : Math.abs(t.bank - t.system), id: t.id, school: t.school, status: t.status }); });
    });
    return items;
  },
  agingRows(asOf) {
    const a = Lib.aging(Reports.agingItems(), asOf || AS_OF_DEFAULT);
    const head = ['Kategori', ...Lib.AGE_BUCKETS.map(b => b.label), 'Jumlah', 'Nominal Selisih'];
    const rows = a.rows.map(r => [r.label, r.b0, r.b1, r.b2, r.b3, r.count, r.amount]);
    rows.push(['TOTAL', a.total.b0, a.total.b1, a.total.b2, a.total.b3, a.total.count, a.total.amount]);
    return { name: 'rekap_selisih_per_umur_' + (asOf || AS_OF_DEFAULT), head, rows, aging: a };
  },
  ledgerRows() {
    const head = ['Tanggal', 'ID Entri', 'Sekolah', 'Jenis', 'Sumber', 'ID Transaksi', 'Fee Perusahaan', 'Fee Sekolah', 'Nominal', 'Status', 'No. Penarikan'];
    const rows = getLedger().map(e => [e.date, e.id, e.school, FEE_LABEL[e.kind], e.src, e.trxId, e.feePers, e.feeSek, e.amount, e.status, e.wdId || '']);
    return { name: 'ledger_fee_cashback', head, rows };
  },
  withdrawalRows() {
    const head = ['No. Penarikan', 'Waktu', 'Jenis', 'Jumlah Sekolah', 'Total', 'Status', 'Pengaju', 'Penyetuju', 'Rekening Tujuan', 'Ref Bank', 'Catatan'];
    const rows = STATE.withdrawals.map(w => [w.id, fmtTs(w.ts), FEE_LABEL[w.kind], Object.keys(w.bySchool).length, w.total, w.status, w.requester, w.approver || '', w.rek, w.bankRef || '', w.failReason || w.note || '']);
    return { name: 'daftar_penarikan', head, rows };
  },
  journalRows() {
    const head = ['ID Jurnal', 'Tanggal', 'No. Penarikan', 'Akun', 'Nama Akun', 'Debit', 'Kredit', 'Keterangan'];
    const rows = [];
    STATE.journals.forEach(j => j.lines.forEach(l => rows.push([j.id, fmtTs(j.ts), j.wdId, l.acc, l.name, l.d, l.c, j.memo])));
    return { name: 'jurnal_penarikan', head, rows };
  },
  auditRows(filtered) {
    const head = ['Waktu', 'User', 'Kategori', 'Aksi', 'Objek', 'Sebelum', 'Sesudah', 'Keterangan / Bukti'];
    const rows = (filtered || STATE.audit.slice().sort((a, b) => b.ts - a.ts)).map(e => [fmtTs(e.ts), e.user, e.kat, e.aksi, e.objek, e.before, e.after, e.ket]);
    return { name: 'log_audit', head, rows };
  },

  /* Berita acara satu tanggal -> blok untuk Lib.buildPdf */
  beritaAcaraBlocks(iso, printedBy) {
    const day = findDay(iso); if (!day) return null;
    const s = getDaySummary(day), f = day.partnerFile;
    const ex = day.transactions.filter(t => t.status !== 'Match');
    const adjs = STATE.adjustments.filter(a => a.isoDate === iso);
    const L = [];
    L.push({ k: 'title', t: 'BERITA ACARA REKONSILIASI' });
    L.push({ k: 'mono', lines: [`Nomor        : BA/REK/${iso}`, `Tanggal rekon: ${day.displayDate}`, `Dicetak      : ${fmtTs(Date.now())} oleh ${printedBy}`, `Aplikasi     : EduPay VA v${APP_VERSION}`] });
    L.push({ k: 'h', t: '1. Sumber Data dan Status Periode' });
    L.push({ k: 'mono', lines: [
      `Aturan pencocokan : ID reff dan nominal harus sama`,
      f ? `File partner      : ${f.name} (versi ${f.version}, ${f.rows} baris, ${f.errors} baris ditolak)` : 'File partner      : BELUM DIUPLOAD',
      f ? `Hash file         : ${String(f.hash).slice(0, 32)}` : '',
      f ? `Diupload          : ${fmtTs(f.uploadedAt)} oleh ${f.uploadedBy}` : '',
      `Status penguncian : ${day.lock ? 'TERKUNCI oleh ' + day.lock.by + ' pada ' + fmtTs(day.lock.at) : (STATE.batchLock[monthOf(iso)] ? 'Terkunci (bulan ditutup)' : 'Belum dikunci')}`,
    ].filter(Boolean) });
    L.push({ k: 'h', t: '2. Ringkasan' });
    L.push({ k: 'mono', lines: Lib.textTable(['Item', 'PSP', 'Partner', 'Selisih'], [
      ['Jumlah baris', String(day.psp.length), String((day.partner || []).length), ''],
      ['Total nominal (efektif)', rpf(s.totalBank), rpf(s.totalSystem), rpDiff(s.diff)],
    ], [26, 20, 20, 20], ['l', 'r', 'r', 'r']) });
    L.push({ k: 'mono', lines: [`Status hari: ${s.status}   | Match: ${s.nMatch}   Pending: ${s.nPending}   Tidak match: ${s.nUnmatch}   Total: ${s.count}`] });
    L.push({ k: 'h', t: `3. Daftar Pengecualian (${ex.length})` });
    if (!ex.length) L.push({ k: 'p', t: 'Tidak ada pengecualian; seluruh transaksi Match.' });
    else {
      const cap = 200, sh = ex.slice(0, cap);
      L.push({ k: 'mono', lines: Lib.textTable(['ID Reff', 'Sekolah', 'PSP', 'Partner', 'Selisih', 'Kategori'],
        sh.map(t => [t.id, t.school, rpf(t.bank), rpf(t.system), rpDiff(t.bank - t.system), (Lib.KATEGORI[t.kategori] || t.kategori) + (t.approval ? ' *' : '')]),
        [12, 21, 14, 14, 14, 20], ['l', 'l', 'r', 'r', 'r', 'l']) });
      if (ex.length > cap) L.push({ k: 'p', t: `... dan ${ex.length - cap} pengecualian lain. Lihat export CSV/Excel untuk daftar lengkap.` });
      if (ex.some(t => t.approval)) L.push({ k: 'p', t: '* menunggu persetujuan penyesuaian.' });
    }
    L.push({ k: 'h', t: `4. Penyesuaian (${adjs.length})` });
    if (!adjs.length) L.push({ k: 'p', t: 'Tidak ada penyesuaian pada tanggal ini.' });
    adjs.forEach(a => L.push({ k: 'mono', lines: [
      `${a.id} | ${a.trxId} | ${a.school} | ${a.status}`,
      `  Sebelum: PSP ${rpf(a.before.bank)}, Partner ${rpf(a.before.system)}  ->  Sesudah: ${rpf(a.final)} (${MODE_LABEL[a.mode] || a.mode})`,
      `  Penyebab: ${a.cause}. Bukti: ${a.proof || '-'}. Pengaju: ${a.requester}${a.approver ? ', penyetuju: ' + a.approver : ''}`,
      `  Keterangan: ${a.note}`,
    ] }));
    L.push({ k: 'h', t: '5. Pernyataan' });
    L.push({ k: 'p', t: `Berita acara ini dibuat dari data pada sistem per waktu cetak. Data sumber PSP dan partner tidak diubah oleh penyesuaian; setiap penyesuaian tercatat terpisah beserta pengaju, penyetuju, dan bukti. Selisih netto ${rpDiff(s.diff)} ${s.nUnmatch ? 'belum mencerminkan seluruh pengecualian yang masih terbuka.' : 'dan tidak ada pengecualian terbuka.'}` });
    L.push({ k: 'sig', labels: [{ title: 'Dibuat oleh (Operator)', name: printedBy }, { title: 'Disetujui oleh (Approver)', name: day.lock ? day.lock.by : '' }] });
    return L;
  },

  /* Berita acara bulanan: ringkasan per hari */
  beritaAcaraBulanBlocks(batchId, printedBy) {
    const b = BATCH_DATA.find(x => x.id === batchId); if (!b) return null;
    const days = STATE.days.filter(d => d.isoDate.startsWith(batchId) && !d.synthetic).sort((a, c) => a.isoDate.localeCompare(c.isoDate));
    const L = [{ k: 'title', t: 'BERITA ACARA REKONSILIASI BULANAN' }];
    L.push({ k: 'mono', lines: [`Nomor   : BA/REK/${batchId}`, `Periode : ${b.displayPeriod}`, `Dicetak : ${fmtTs(Date.now())} oleh ${printedBy}`, `Status  : ${STATE.batchLock[batchId] ? 'TERKUNCI oleh ' + STATE.batchLock[batchId].by + ' pada ' + fmtTs(STATE.batchLock[batchId].at) : 'Belum ditutup'}`] });
    L.push({ k: 'h', t: '1. Ringkasan per Tanggal' });
    if (!days.length) L.push({ k: 'p', t: 'Tidak ada data rekonsiliasi harian untuk periode ini (ringkasan bulanan dari sumber luar).' });
    else {
      let tb = 0, ts2 = 0, ex = 0;
      const rows = days.map(d => { const s = getDaySummary(d); tb += s.totalBank; ts2 += s.totalSystem; ex += s.nUnmatch + s.nPending; return [d.isoDate, rpf(s.totalBank), rpf(s.totalSystem), rpDiff(s.diff), s.status, dayLocked(d) ? 'Ya' : 'Tidak']; });
      rows.push(['TOTAL', rpf(tb), rpf(ts2), rpDiff(tb - ts2), `${ex} pengecualian`, '']);
      L.push({ k: 'mono', lines: Lib.textTable(['Tanggal', 'Nominal PSP', 'Nominal Partner', 'Selisih', 'Status', 'Kunci'], rows, [10, 16, 16, 16, 18, 6], ['l', 'r', 'r', 'r', 'l', 'l']) });
    }
    L.push({ k: 'h', t: '2. Rekap Selisih per Umur' });
    const ag = Reports.agingRows(AS_OF_DEFAULT);
    L.push({ k: 'mono', lines: Lib.textTable(ag.head, ag.rows.map(r => r.map((v, i) => i === 6 ? rpf(v) : String(v))), [24, 9, 9, 9, 9, 7, 16], ['l', 'r', 'r', 'r', 'r', 'r', 'r']) });
    L.push({ k: 'p', t: `Umur dihitung per ${AS_OF_DEFAULT}.` });
    L.push({ k: 'sig', labels: [{ title: 'Dibuat oleh (Operator)', name: printedBy }, { title: 'Disetujui oleh (Approver)', name: STATE.batchLock[batchId] ? STATE.batchLock[batchId].by : '' }] });
    return L;
  },
};

if (typeof module !== 'undefined' && module.exports) module.exports = { STATE };
