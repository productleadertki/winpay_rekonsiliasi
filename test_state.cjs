/* Uji untuk state.js — jalankan: node test_state.cjs */
const vm = require('vm'), fs = require('fs'), assert = require('assert');
const store = {}; const ls = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
const ss = { _u: 'admin', getItem(k) { return k === 'rekon_user' ? this._u : null }, setItem() {}, removeItem() {} };
const ctx = vm.createContext({ console, localStorage: ls, sessionStorage: ss, setTimeout, Date, Math, Uint8Array, TextEncoder, TextDecoder, Map, Set, Promise, JSON, Number, String, Object, Array, Error, parseInt, isNaN, Infinity, crypto: require('crypto').webcrypto });
vm.runInContext(fs.readFileSync(__dirname + '/lib.js', 'utf8').replace(/\nif \(typeof module[\s\S]*$/, ''), ctx);
vm.runInContext(fs.readFileSync(__dirname + '/state.js', 'utf8').replace(/\nif \(typeof module[\s\S]*$/, ''), ctx);
const $ = code => vm.runInContext(code, ctx);
let n = 0, fail = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('ok  ', name); } catch (e) { fail++; console.error('FAIL', name, '\n    ', e.stack.split('\n').slice(0, 3).join('\n     ')); } };
(async () => {
  $('BankSim.delay = 0; initState();');
  const status = (iso, id) => $(`findDay('${iso}')._idx.get('${id}').kategori`);

  await t('seed: hasil mesin sesuai ID reff + nominal', () => {
    assert.strictEqual(status('2026-12-29', 'REF-2901'), 'MATCH');
    assert.strictEqual(status('2026-12-29', 'REF-2902'), 'NOMINAL_BEDA');
    assert.strictEqual(status('2026-12-29', 'REF-2903'), 'NOMINAL_BEDA');
    assert.strictEqual(status('2026-12-29', 'REF-2904'), 'PENDING_SETTLEMENT');
    assert.strictEqual(status('2026-12-27', 'REF-2703'), 'HANYA_PSP');
    assert.strictEqual(status('2026-12-27', 'REF-2799'), 'HANYA_PARTNER');
    assert.strictEqual(status('2026-12-25', 'REF-2501'), 'MENUNGGU_PARTNER');
  });
  await t('ringkasan 29 Des: PSP 131.100.000, Partner 133.750.000, selisih -2.650.000', () => {
    const s = $("getDaySummary(findDay('2026-12-29'))");
    assert.strictEqual(s.totalBank, 131100000); assert.strictEqual(s.totalSystem, 133750000); assert.strictEqual(s.diff, -2650000);
    assert.strictEqual(s.status, 'Tidak Match'); assert.strictEqual($("getDaySummary(findDay('2026-12-25'))").status, 'Menunggu Partner');
  });
  await t('penguncian: hari dengan pengecualian tidak bisa ditutup, hari bersih bisa', () => {
    assert.strictEqual($("closeDay('2026-12-29','admin')").ok, false);
    assert.strictEqual($("closeDay('2026-12-25','admin')").ok, false);
    assert.strictEqual($("closeDay('2026-12-26','admin')").ok, true);
    assert.strictEqual($("dayLocked(findDay('2026-12-26'))"), true);
  });
  await t('hari terkunci menolak upload/ganti file', () => {
    const r = $("applyPartnerFile('2026-12-26', {rows:[{reff:'REF-2601',nominal:1,line:2}], errors:[], total:1}, {name:'x.csv',size:1,hash:'h1'}, 'admin', 'alasan')");
    assert.strictEqual(r.ok, false); assert.ok(/dikunci/.test(r.reason));
  });
  await t('match manual tanpa ubah nominal: langsung berlaku, tanpa persetujuan kedua', () => {
    const r = $("submitAdjustment({isoDate:'2026-12-29',trxId:'REF-2904',mode:'match',final:27800000,cause:'Belum settlement / cut-off',note:'Settlement terkonfirmasi H+1',proofName:null,user:'admin'})");
    assert.ok(r.ok && !r.needsApproval);
    assert.strictEqual($("findDay('2026-12-29')._idx.get('REF-2904').status"), 'Match');
  });
  await t('koreksi nominal: menunggu approval; pengaju tidak bisa setuju; manager bisa; sumber tidak berubah', () => {
    const r = $("submitAdjustment({isoDate:'2026-12-29',trxId:'REF-2902',mode:'partner',final:25000000,cause:'Transaksi batch belum masuk mutasi',note:'Mutasi bank batch ke-2 tiba',proofName:'mutasi.pdf',user:'admin'})");
    assert.ok(r.ok && r.needsApproval);
    assert.strictEqual($("findDay('2026-12-29')._idx.get('REF-2902').status"), 'Tidak Match');
    assert.strictEqual($("findDay('2026-12-29')._idx.get('REF-2902').approval.id"), r.adj.id);
    assert.strictEqual($(`approveAdjustment('${r.adj.id}','admin')`).ok, false);
    assert.strictEqual($(`approveAdjustment('${r.adj.id}','manager')`).ok, true);
    const row = $("findDay('2026-12-29')._idx.get('REF-2902')");
    assert.strictEqual(row.status, 'Match'); assert.strictEqual(row.bank, 25000000);
    assert.strictEqual($("findDay('2026-12-29').psp.find(p=>p.id==='REF-2902').nominal"), 20500000, 'data sumber PSP harus tetap');
  });
  await t('penolakan butuh alasan; hasil ditolak mengembalikan status', () => {
    const r = $("submitAdjustment({isoDate:'2026-12-29',trxId:'REF-2903',mode:'psp',final:15850000,cause:'Pembayaran dobel',note:'Uji penolakan 1234',proofName:'a.pdf',user:'admin'})");
    assert.strictEqual($(`rejectAdjustment('${r.adj.id}','manager','')`).ok, false);
    assert.strictEqual($(`rejectAdjustment('${r.adj.id}','manager','Bukti kurang')`).ok, true);
    assert.strictEqual($("findDay('2026-12-29')._idx.get('REF-2903').status"), 'Tidak Match');
    assert.strictEqual($("findDay('2026-12-29')._idx.get('REF-2903').approval"), null);
  });
  await t('ganti file: alasan wajib, hash sama ditolak, penyesuaian lama kedaluwarsa bila sumber berubah', () => {
    const rows = [['id_reff', 'nominal'], ['REF-2901', '45.500.000'], ['REF-2902', '20.500.000'], ['REF-2903', '15.850.000'], ['REF-2904', '27.800.000'], ['REF-2905', '21.450.000']];
    ctx.__rows = rows;
    $("var __p = Lib.parsePartnerTable(__rows, '2026-12-29');");
    assert.strictEqual($("applyPartnerFile('2026-12-29', __p, {name:'koreksi.csv',size:10,hash:'H2'}, 'admin', '')").ok, false);
    const r = $("applyPartnerFile('2026-12-29', __p, {name:'koreksi.csv',size:10,hash:'H2'}, 'admin', 'Salah kolom nominal di file pertama')");
    assert.ok(r.ok); assert.strictEqual(r.version, 2);
    assert.strictEqual($("applyPartnerFile('2026-12-29', __p, {name:'koreksi.csv',size:10,hash:'H2'}, 'admin', 'x')").ok, false);   // identik
    const d = $("findDay('2026-12-29')");
    assert.strictEqual(d._idx.get('REF-2902').kategori, 'MATCH');      // sekarang cocok sendiri
    assert.strictEqual($("findAdj(STATE.adjustments.find(a=>a.trxId==='REF-2902').id).status"), 'Kedaluwarsa');
    assert.strictEqual(d.partnerFiles.length, 1);
  });
  await t('ledger: saldo awal tersedia; transaksi tidak match ditahan', () => {
    const rows = $("ledgerBySchool('feeva')");
    const semarang = rows.find(r => r.school === 'SMA Negeri 1 Semarang');
    assert.ok(semarang.avail > 7800000);
    const surabaya = rows.find(r => r.school === 'SMA Negeri 3 Surabaya');   // hanya transaksi; REF-2701 match, REF-2703 hanya PSP
    assert.ok(surabaya.held > 0 && surabaya.avail > 0);
    assert.strictEqual(rows.find(r => r.school === 'SMK Muhammadiyah 1').withdrawn, 1850000);
  });
  let wd;
  await t('penarikan: ajukan, cegah ganda, setujui oleh orang lain, bank, jurnal seimbang', async () => {
    const before = $("ledgerBySchool('feeva')").filter(r => ['SMA Negeri 1 Semarang', 'SMK Telkom Jakarta'].includes(r.school));
    const expected = before.reduce((s, r) => s + r.avail, 0);
    const r = $("createWithdrawal({kind:'feeva', schools:['SMA Negeri 1 Semarang','SMK Telkom Jakarta'], rek:'BCA', note:'uji', user:'admin'})");
    assert.ok(r.ok); wd = r.wd; assert.strictEqual(wd.total, expected);
    assert.strictEqual($("ledgerBySchool('feeva')").find(x => x.school === 'SMA Negeri 1 Semarang').avail, 0, 'saldo harus direservasi');
    assert.strictEqual($("createWithdrawal({kind:'feeva', schools:['SMA Negeri 1 Semarang'], rek:'BCA', user:'admin'})").ok, false);      // tidak ada saldo lagi
    assert.strictEqual($(`approveWithdrawal('${wd.id}','admin')`).ok, false);
    assert.strictEqual($(`approveWithdrawal('${wd.id}','manager')`).ok, true);
    const p = await $(`processWithdrawal('${wd.id}')`);
    assert.ok(p.ok); assert.strictEqual($(`findWd('${wd.id}').status`), 'Selesai');
    const j = p.journal; assert.strictEqual(j.lines.reduce((s, l) => s + l.d, 0), j.lines.reduce((s, l) => s + l.c, 0));
    assert.strictEqual($("ledgerBySchool('feeva')").find(x => x.school === 'SMA Negeri 1 Semarang').withdrawn >= 7800000, true);
    assert.strictEqual((await $(`processWithdrawal('${wd.id}')`)).ok, false);       // tidak bisa diproses dua kali
  });
  await t('penarikan gagal di bank: saldo kembali tersedia', async () => {
    const avail0 = $("ledgerBySchool('cashback')").find(x => x.school === 'SMK Telkom Jakarta').avail;
    const r = $("createWithdrawal({kind:'cashback', schools:['SMK Telkom Jakarta'], rek:'Mandiri', user:'admin'})");
    $(`approveWithdrawal('${r.wd.id}','manager')`); $('BankSim.failNext = true');
    const p = await $(`processWithdrawal('${r.wd.id}')`);
    assert.strictEqual(p.ok, false); assert.strictEqual($(`findWd('${r.wd.id}').status`), 'Gagal');
    assert.strictEqual($("ledgerBySchool('cashback')").find(x => x.school === 'SMK Telkom Jakarta').avail, avail0);
    assert.strictEqual($("STATE.journals.some(j => j.wdId === '" + r.wd.id + "')"), false, 'tidak boleh ada jurnal untuk penarikan gagal');
  });
  await t('permintaan identik ganda ditolak (idempotensi)', () => {
    const a = $("createWithdrawal({kind:'cashback', schools:['SMA Taruna Nusantara'], rek:'BCA', user:'admin'})");
    assert.ok(a.ok);
    const b = $("createWithdrawal({kind:'cashback', schools:['SMA Taruna Nusantara'], rek:'BCA', user:'admin'})");
    assert.strictEqual(b.ok, false);
    $(`cancelWithdrawal('${a.wd.id}','manager')`);   // bukan pengaju -> gagal
    assert.strictEqual($(`findWd('${a.wd.id}').status`), 'Menunggu Persetujuan');
    assert.strictEqual($(`cancelWithdrawal('${a.wd.id}','admin')`).ok, true);
    assert.ok($("createWithdrawal({kind:'cashback', schools:['SMA Taruna Nusantara'], rek:'BCA', user:'admin'})").ok);
  });
  await t('buka kembali periode: butuh alasan dan orang kedua; bulan terkunci menahan buka tanggal', () => {
    assert.strictEqual($("requestReopen('day','2026-12-26','','admin')").ok, false);
    const r = $("requestReopen('day','2026-12-26','Salah input nominal','admin')");
    assert.ok(r.ok); assert.strictEqual($(`approveReopen('${r.req.id}','admin')`).ok, false);
    assert.strictEqual($(`approveReopen('${r.req.id}','manager')`).ok, true);
    assert.strictEqual($("dayLocked(findDay('2026-12-26'))"), false);
  });
  await t('penguncian bulan', () => {
    assert.strictEqual($("closeMonth('2026-12','manager')").ok, false);
    assert.strictEqual($("isBatchProcessed(BATCH_DATA[2])"), true);        // Oktober seed
    assert.strictEqual($("closeMonth('2026-11','manager')").ok, false);
  });
  await t('persistensi: simpan lalu muat ulang memberi keadaan sama', () => {
    $('saveState()');
    const snap = $("JSON.stringify({a: STATE.adjustments.length, w: STATE.withdrawals.length, j: STATE.journals.length, au: STATE.audit.length, f: findDay('2026-12-29').partnerFile.version})");
    $('STATE.adjustments.length = 0; STATE.withdrawals.length = 0; STATE.journals.length = 0; STATE.audit.length = 0; loadState();');
    assert.strictEqual($("JSON.stringify({a: STATE.adjustments.length, w: STATE.withdrawals.length, j: STATE.journals.length, au: STATE.audit.length, f: findDay('2026-12-29').partnerFile.version})"), snap);
    assert.strictEqual($("findDay('2026-12-29')._idx.get('REF-2904').status"), 'Match');
  });
  await t('hari uji volume: 20.000 baris dicocokkan cepat dan tidak masuk ledger', () => {
    const r = $('loadVolumeDay(20000)'); console.log('      ' + r.rows + ' baris dalam ' + r.ms + ' ms');
    assert.ok(r.ms < 1500);
    const s = $("getDaySummary(findDay('2026-12-30'))"); assert.ok(s.nUnmatch > 100 && s.nMatch > 15000);
    assert.strictEqual($("getLedger().some(e => e.trxId && e.trxId.startsWith('VOL-'))"), false);
    $('removeVolumeDay()');
  });
  await t('laporan: aging, berita acara PDF, daftar CSV', () => {
    const ag = $("Reports.agingRows('2026-12-31')"); assert.ok(ag.rows.length >= 2);
    const blocks = $("Reports.beritaAcaraBlocks('2026-12-29','admin')");
    const pdf = $("(b => Lib.buildPdf(b, {title:'BA', footer:'x'}))(Reports.beritaAcaraBlocks('2026-12-29','admin'))");
    fs.writeFileSync((process.env.OUT_DIR || '.') + '/ba.pdf', Buffer.from(pdf));
    const pdf2 = $("Lib.buildPdf(Reports.beritaAcaraBulanBlocks('2026-12','admin'), {title:'BAB'})");
    fs.writeFileSync((process.env.OUT_DIR || '.') + '/bab.pdf', Buffer.from(pdf2));
    assert.ok(blocks.length > 5);
    ['dailyRows("","")', 'detailRows("","",true)', 'ledgerRows()', 'withdrawalRows()', 'journalRows()', 'auditRows()'].forEach(c => { const r = $('Reports.' + c); assert.ok(r.head.length && r.rows.length >= 1, c); r.rows.forEach(x => assert.strictEqual(x.length, r.head.length, c)); });
  });
  console.log(n + ' lulus, ' + fail + ' gagal'); process.exitCode = fail ? 1 : 0;
})();
