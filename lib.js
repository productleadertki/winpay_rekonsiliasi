/* ============================================================
   REKON APP — lib.js  (v002)
   Fungsi murni tanpa DOM: parsing file, mesin pencocokan,
   CSV / XLSX / PDF writer, paginasi, aging.
   Bisa diuji di Node:  node test_lib.cjs
   ============================================================ */
'use strict';

const Lib = (function () {

  /* ---------- format & parsing dasar ---------- */
  function rp(n) {
    const v = Math.abs(Math.trunc(n));
    return (n < 0 ? '-' : '') + 'Rp ' + String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  /* Nominal rupiah -> bilangan bulat, atau NaN bila tidak jelas. */
  function parseNominal(v) {
    if (typeof v === 'number') return Number.isInteger(v) ? v : NaN;
    if (v == null) return NaN;
    let s = String(v).replace(/rp/ig, '').replace(/[\s\u00a0]/g, '');
    if (s === '') return NaN;
    if (/^-?\d+$/.test(s)) return parseInt(s, 10);
    // 1.250.000  atau 1.250.000,00 (format Indonesia)
    let m = s.match(/^(-?\d{1,3}(?:\.\d{3})+)(?:,(\d+))?$/);
    if (m) return /^0*$/.test(m[2] || '') ? parseInt(m[1].replace(/\./g, ''), 10) : NaN;
    // 1,250,000 atau 1,250,000.00 (format Inggris) — satu kelompok saja ("1,250") ambigu -> ditolak
    m = s.match(/^(-?\d{1,3}(?:,\d{3}){2,}|-?\d{1,3}(?:,\d{3})+(?=\.))(?:\.(\d+))?$/);
    if (m) return /^0*$/.test(m[2] || '') ? parseInt(m[1].replace(/,/g, ''), 10) : NaN;
    // 1250000,00  atau 1250000.00
    m = s.match(/^(-?\d+)[.,](\d+)$/);
    if (m && /^0+$/.test(m[2]) && m[2].length === 2) return parseInt(m[1], 10);
    return NaN;   // ambigu (mis. "1,250") -> ditolak, bukan ditebak
  }

  function pad2(n) { return String(n).padStart(2, '0'); }
  function validIso(y, mo, d) {
    const dt = new Date(Date.UTC(y, mo - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
  }
  /* -> 'YYYY-MM-DD' atau null */
  function parseDate(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') {
      if (v < 20000 || v > 80000) return null;           // serial Excel
      const dt = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000);
      return dt.getUTCFullYear() + '-' + pad2(dt.getUTCMonth() + 1) + '-' + pad2(dt.getUTCDate());
    }
    const s = String(v).trim();
    let m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/);
    if (m && validIso(+m[1], +m[2], +m[3])) return `${m[1]}-${m[2]}-${m[3]}`;
    m = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
    if (m && validIso(+m[3], +m[2], +m[1])) return `${m[3]}-${pad2(+m[2])}-${pad2(+m[1])}`;
    return null;
  }

  /* ---------- CSV ---------- */
  function parseCSV(text) {
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    const first = text.split(/\r?\n/, 1)[0] || '';
    const counts = { ',': 0, ';': 0, '\t': 0 };
    let q0 = false;
    for (const ch of first) { if (ch === '"') q0 = !q0; else if (!q0 && counts[ch] !== undefined) counts[ch]++; }
    const delim = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === delim) { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cur); rows.push(row); row = []; cur = '';
      } else cur += c;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }

  function csvCell(v) {
    if (v == null) return '';
    let s = String(v);
    if (/^[=+\-@]/.test(s) && typeof v === 'string' && isNaN(Number(s))) s = "'" + s;   // cegah formula injection
    return /[",\r\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function toCSV(rows, withBom) {
    return (withBom === false ? '' : '\uFEFF') + rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
  }

  /* ---------- file partner -> baris tervalidasi ---------- */
  const ALIAS = {
    reff:       ['id_reff', 'id reff', 'idreff', 'id_referensi', 'id referensi', 'reff', 'ref', 'reference', 'ref_psp', 'id_reff_psp', 'id reff psp'],
    nominal:    ['nominal', 'amount', 'jumlah', 'nominal_transaksi', 'nominal transaksi'],
    tanggal:    ['tanggal', 'tgl', 'date', 'tanggal_transaksi', 'tanggal transaksi'],
    partnerRef: ['id_reff_partner', 'id reff partner', 'id_partner', 'partner_ref', 'id partner', 'no_transaksi_partner'],
    nama:       ['nama_akun', 'nama akun', 'nama', 'account_name', 'nama_siswa'],
  };
  function normHeader(h) { return String(h == null ? '' : h).trim().toLowerCase().replace(/\s+/g, ' '); }

  function parsePartnerTable(table, isoDay) {
    const out = { rows: [], errors: [], total: 0, headerError: null, lines: 0 };
    if (!table || !table.length) { out.headerError = 'File kosong.'; return out; }
    const head = table[0].map(normHeader);
    const col = {};
    Object.keys(ALIAS).forEach(k => { col[k] = head.findIndex(h => ALIAS[k].includes(h)); });
    const missing = [];
    if (col.reff < 0) missing.push('id_reff');
    if (col.nominal < 0) missing.push('nominal');
    if (missing.length) { out.headerError = 'Kolom wajib tidak ditemukan: ' + missing.join(', ') + '. Kolom terbaca: ' + (head.filter(Boolean).join(', ') || '(kosong)'); return out; }
    for (let i = 1; i < table.length; i++) {
      const r = table[i];
      if (!r || r.every(c => c == null || String(c).trim() === '')) continue;
      out.lines++;
      const line = i + 1;
      const reff = String(r[col.reff] == null ? '' : r[col.reff]).trim();
      const nominal = parseNominal(r[col.nominal]);
      const fail = reason => out.errors.push({ line, reason, raw: r.map(x => (x == null ? '' : String(x))).join(' | ') });
      if (!reff) { fail('ID reff kosong'); continue; }
      if (!Number.isFinite(nominal)) { fail('Nominal bukan angka bulat yang jelas: "' + r[col.nominal] + '"'); continue; }
      if (nominal <= 0) { fail('Nominal harus lebih dari 0'); continue; }
      if (col.tanggal >= 0 && r[col.tanggal] !== '' && r[col.tanggal] != null) {
        const d = parseDate(r[col.tanggal]);
        if (!d) { fail('Format tanggal tidak dikenali: "' + r[col.tanggal] + '"'); continue; }
        if (isoDay && d !== isoDay) { fail('Tanggal ' + d + ' bukan tanggal rekonsiliasi ' + isoDay); continue; }
      }
      out.rows.push({
        reff, nominal, line,
        partnerRef: col.partnerRef >= 0 ? String(r[col.partnerRef] == null ? '' : r[col.partnerRef]).trim() : '',
        accountName: col.nama >= 0 ? String(r[col.nama] == null ? '' : r[col.nama]).trim() : '',
      });
      out.total += nominal;
    }
    return out;
  }

  /* ---------- MESIN PENCOCOKAN: ID reff + nominal ---------- */
  const KATEGORI = {
    MATCH: 'Match', PENDING_SETTLEMENT: 'Belum settlement', NOMINAL_BEDA: 'Nominal beda',
    HANYA_PSP: 'Hanya di PSP', HANYA_PARTNER: 'Hanya di Partner',
    DOBEL_PSP: 'ID reff dobel (PSP)', DOBEL_PARTNER: 'ID reff dobel (Partner)',
    MENUNGGU_PARTNER: 'Menunggu file partner',
  };
  const STATUS_OF = {
    MATCH: 'Match', PENDING_SETTLEMENT: 'Pending', MENUNGGU_PARTNER: 'Pending',
    NOMINAL_BEDA: 'Tidak Match', HANYA_PSP: 'Tidak Match', HANYA_PARTNER: 'Tidak Match',
    DOBEL_PSP: 'Tidak Match', DOBEL_PARTNER: 'Tidak Match',
  };
  function normKey(s) { return String(s == null ? '' : s).trim().toUpperCase().replace(/\s+/g, ''); }

  function mkRow(s, p, kategori, note) {
    return {
      id: s ? s.id : p.reff,
      va: s ? s.va : '—', channel: s ? s.channel : '', school: s ? s.school : '(tidak ada di data PSP)',
      accountName: s ? s.accountName : '—',
      bank: s ? s.nominal : 0,
      partnerRef: p ? (p.partnerRef || '—') : '—',
      partnerAccount: p ? (p.accountName || '—') : '—',
      system: p ? p.nominal : 0,
      status: STATUS_OF[kategori], kategori, note,
      memo: (s && s.memo) || (p && p.memo) || '',
      srcBank: s ? s.nominal : 0, srcSystem: p ? p.nominal : 0,
      hasPsp: !!s, hasPartner: !!p, pspStatus: s ? (s.pspStatus || 'settled') : null,
      adjusted: false, approval: null,
    };
  }

  /*
   * Aturan tunggal: dua catatan sama bila ID reff sama DAN nominal sama.
   *  - reff sama, nominal beda      -> NOMINAL_BEDA
   *  - reff hanya ada di satu sisi  -> HANYA_PSP / HANYA_PARTNER
   *  - reff muncul dua kali         -> DOBEL_* (yang kedua tidak dicocokkan)
   * Indeks Map membuat waktu proses linear terhadap jumlah baris.
   */
  function matchDay(psp, partner, hasPartnerFile) {
    const rows = [];
    if (!hasPartnerFile) {
      psp.forEach(s => rows.push(mkRow(s, null, 'MENUNGGU_PARTNER', 'File partner belum diupload')));
      return rows;
    }
    const idx = new Map();
    partner.forEach((p, i) => { const k = normKey(p.reff); if (!k) return; let a = idx.get(k); if (!a) idx.set(k, a = []); a.push(i); });
    const used = new Uint8Array(partner.length);
    const seen = new Set();
    for (let n = 0; n < psp.length; n++) {
      const s = psp[n], k = normKey(s.id);
      if (seen.has(k)) { rows.push(mkRow(s, null, 'DOBEL_PSP', 'ID reff muncul lebih dari sekali di data PSP')); continue; }
      seen.add(k);
      const a = idx.get(k); let pi = -1;
      if (a) for (let j = 0; j < a.length; j++) if (!used[a[j]]) { pi = a[j]; break; }
      if (pi < 0) { rows.push(mkRow(s, null, 'HANYA_PSP', 'ID reff tidak ditemukan di file partner')); continue; }
      used[pi] = 1;
      const p = partner[pi];
      if (p.nominal === s.nominal) {
        if (s.pspStatus === 'pending') rows.push(mkRow(s, p, 'PENDING_SETTLEMENT', 'ID reff dan nominal sama; menunggu settlement bank'));
        else rows.push(mkRow(s, p, 'MATCH', 'ID reff dan nominal sama'));
      } else {
        rows.push(mkRow(s, p, 'NOMINAL_BEDA', `ID reff sama, nominal berbeda (PSP ${rp(s.nominal)} vs Partner ${rp(p.nominal)})`));
      }
    }
    for (let i = 0; i < partner.length; i++) {
      if (used[i]) continue;
      const p = partner[i], a = idx.get(normKey(p.reff));
      const dup = !!a && a.some(j => j !== i && used[j]);
      rows.push(mkRow(null, p, dup ? 'DOBEL_PARTNER' : 'HANYA_PARTNER',
        dup ? 'ID reff muncul lebih dari sekali di file partner' : 'ID reff tidak ditemukan di data PSP'));
    }
    return rows;
  }

  /* ---------- aging pengecualian ---------- */
  function daysBetween(isoFrom, isoTo) {
    const a = Date.UTC(+isoFrom.slice(0, 4), +isoFrom.slice(5, 7) - 1, +isoFrom.slice(8, 10));
    const b = Date.UTC(+isoTo.slice(0, 4), +isoTo.slice(5, 7) - 1, +isoTo.slice(8, 10));
    return Math.round((b - a) / 86400000);
  }
  const AGE_BUCKETS = [
    { key: 'b0', label: '0-1 hari', max: 1 }, { key: 'b1', label: '2-3 hari', max: 3 },
    { key: 'b2', label: '4-7 hari', max: 7 }, { key: 'b3', label: '> 7 hari', max: Infinity },
  ];
  /* items: [{dateIso, kategori, amount}] -> { rows:[{kategori,label,b0..b3,count,amount}], total } */
  function aging(items, asOfIso) {
    const by = new Map();
    items.forEach(it => {
      const age = Math.max(0, daysBetween(it.dateIso, asOfIso));
      const b = AGE_BUCKETS.find(x => age <= x.max);
      let r = by.get(it.kategori);
      if (!r) by.set(it.kategori, r = { kategori: it.kategori, label: KATEGORI[it.kategori] || it.kategori, b0: 0, b1: 0, b2: 0, b3: 0, count: 0, amount: 0 });
      r[b.key]++; r.count++; r.amount += Math.abs(it.amount || 0);
    });
    const rows = Array.from(by.values()).sort((a, b) => b.count - a.count);
    const total = { label: 'Total', b0: 0, b1: 0, b2: 0, b3: 0, count: 0, amount: 0 };
    rows.forEach(r => { ['b0', 'b1', 'b2', 'b3', 'count', 'amount'].forEach(k => total[k] += r[k]); });
    return { rows, total };
  }

  /* ---------- paginasi ---------- */
  function page(items, pageNo, size) {
    const total = items.length;
    const pages = Math.max(1, Math.ceil(total / size));
    const p = Math.min(Math.max(1, pageNo | 0 || 1), pages);
    const from = (p - 1) * size;
    return { items: items.slice(from, from + size), page: p, pages, total, size, from: total ? from + 1 : 0, to: Math.min(total, from + size) };
  }

  /* ---------- hash ---------- */
  async function sha256Hex(bytes) {
    try {
      const c = (typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.subtle) ? globalThis.crypto : null;
      if (c) {
        const d = await c.subtle.digest('SHA-256', bytes);
        return Array.from(new Uint8Array(d)).map(b => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (e) { /* jatuh ke FNV */ }
    let h = 0x811c9dc5; const u = new Uint8Array(bytes);
    for (let i = 0; i < u.length; i++) { h ^= u[i]; h = Math.imul(h, 0x01000193) >>> 0; }
    return 'fnv' + h.toString(16).padStart(8, '0');
  }

  /* ---------- ZIP (STORE) & XLSX ---------- */
  const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function utf8(s) { return new TextEncoder().encode(s); }

  function zipStore(files) {          // files: [{name, data:Uint8Array}]
    const chunks = [], central = []; let offset = 0;
    const u16 = n => [n & 255, (n >>> 8) & 255], u32 = n => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
    files.forEach(f => {
      const name = utf8(f.name), crc = crc32(f.data), size = f.data.length;
      const local = Uint8Array.from([0x50, 0x4b, 3, 4, ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(size), ...u32(size), ...u16(name.length), ...u16(0)]);
      chunks.push(local, name, f.data);
      central.push(Uint8Array.from([0x50, 0x4b, 1, 2, ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(size), ...u32(size), ...u16(name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset)]), name);
      offset += local.length + name.length + size;
    });
    let cdSize = 0; central.forEach(c => cdSize += c.length);
    const eocd = Uint8Array.from([0x50, 0x4b, 5, 6, ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(cdSize), ...u32(offset), ...u16(0)]);
    const all = chunks.concat(central, [eocd]); let len = 0; all.forEach(a => len += a.length);
    const out = new Uint8Array(len); let p = 0; all.forEach(a => { out.set(a, p); p += a.length; });
    return out;
  }

  async function inflateRaw(u8) {
    const ds = new DecompressionStream('deflate-raw');
    const stream = new Blob([u8]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  async function unzip(buf) {
    const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let e = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('Bukan file ZIP/XLSX yang valid.');
    const count = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
    const out = {};
    for (let n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('Direktori ZIP rusak.');
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
      const nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
      const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl));
      const lnl = dv.getUint16(lo + 26, true), lel = dv.getUint16(lo + 28, true);
      const data = u8.subarray(lo + 30 + lnl + lel, lo + 30 + lnl + lel + csize);
      out[name] = method === 0 ? data : (method === 8 ? await inflateRaw(data) : null);
      p += 46 + nl + el + cl;
    }
    return out;
  }

  function xmlEsc(s) { return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function colName(i) { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }

  /* sheets: [{name, rows:[[...]], widths?:[..]}] ; baris pertama = header */
  function xlsxBuild(sheets) {
    const sheetXml = sh => {
      const widths = sh.widths || (sh.rows[0] || []).map((_, c) => Math.min(48, Math.max(10, ...sh.rows.slice(0, 200).map(r => String(r[c] == null ? '' : r[c]).length + 2))));
      let x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
      x += '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>';
      x += '<cols>' + widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('') + '</cols><sheetData>';
      sh.rows.forEach((r, ri) => {
        x += `<row r="${ri + 1}">`;
        r.forEach((v, ci) => {
          const ref = colName(ci) + (ri + 1);
          if (v == null || v === '') return;
          if (ri === 0) x += `<c r="${ref}" s="1" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`;
          else if (typeof v === 'number' && Number.isFinite(v)) x += `<c r="${ref}" s="2"><v>${v}</v></c>`;
          else x += `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`;
        });
        x += '</row>';
      });
      x += '</sheetData>';
      if (sh.rows.length > 1) x += `<autoFilter ref="A1:${colName(Math.max(0, (sh.rows[0] || []).length - 1))}${sh.rows.length}"/>`;
      return x + '</worksheet>';
    };
    const safe = (n, i) => (String(n || 'Sheet' + (i + 1)).replace(/[\[\]:*?\/\\]/g, ' ').slice(0, 31)) || 'Sheet' + (i + 1);
    const files = [
      { name: '[Content_Types].xml', data: utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') + '</Types>') },
      { name: '_rels/.rels', data: utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>') },
      { name: 'xl/workbook.xml', data: utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + sheets.map((s, i) => `<sheet name="${xmlEsc(safe(s.name, i))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets></workbook>') },
      { name: 'xl/_rels/workbook.xml.rels', data: utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') + `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`) },
      { name: 'xl/styles.xml', data: utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>') },
    ];
    sheets.forEach((s, i) => files.push({ name: `xl/worksheets/sheet${i + 1}.xml`, data: utf8(sheetXml(s)) }));
    return zipStore(files);
  }

  /* Baca sheet pertama .xlsx -> array 2D.  Butuh DOMParser + DecompressionStream (browser). */
  async function xlsxRead(buf) {
    const z = await unzip(buf);
    const parse = u8 => new DOMParser().parseFromString(new TextDecoder().decode(u8), 'application/xml');
    const names = Object.keys(z).filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a, b) => parseInt(a.match(/\d+/)[0]) - parseInt(b.match(/\d+/)[0]));
    if (!names.length) throw new Error('Sheet tidak ditemukan di file Excel.');
    const shared = [];
    if (z['xl/sharedStrings.xml']) {
      const sd = parse(z['xl/sharedStrings.xml']);
      sd.querySelectorAll('si').forEach(si => shared.push(Array.from(si.querySelectorAll('t')).map(t => t.textContent).join('')));
    }
    const sheet = parse(z[names[0]]), rows = [];
    sheet.querySelectorAll('row').forEach(r => {
      const arr = [];
      r.querySelectorAll('c').forEach(c => {
        const ref = c.getAttribute('r') || ''; const letters = ref.replace(/\d+/g, '');
        let ci = 0; for (const ch of letters) ci = ci * 26 + (ch.charCodeAt(0) - 64); ci--;
        const t = c.getAttribute('t'); const v = c.querySelector('v'); let val = '';
        if (t === 's') val = v ? (shared[parseInt(v.textContent, 10)] || '') : '';
        else if (t === 'inlineStr') val = Array.from(c.querySelectorAll('t')).map(x => x.textContent).join('');
        else if (v) { val = (t === 'str' || t === 'e' || t === 'b') ? v.textContent : Number(v.textContent); }
        arr[ci >= 0 ? ci : arr.length] = val;
      });
      for (let i = 0; i < arr.length; i++) if (arr[i] === undefined) arr[i] = '';
      const rn = parseInt(r.getAttribute('r'), 10) - 1;
      if (Number.isFinite(rn)) { while (rows.length < rn) rows.push([]); rows[rn] = arr; } else rows.push(arr);
    });
    return rows;
  }

  /* ---------- PDF ---------- */
  function asciiSafe(s) {
    return String(s == null ? '' : s)
      .replace(/[\u2013\u2014\u2212]/g, '-').replace(/\u2192/g, '->').replace(/\u2190/g, '<-').replace(/[\u00b7\u2022]/g, '|')
      .replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u2026/g, '...')
      .replace(/[\r\t]/g, ' ').replace(/[^\x20-\x7e\n]/g, '?');
  }
  function pdfStr(s) { return '(' + asciiSafe(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)') + ')'; }
  function wrapText(text, max) {
    const out = [];
    asciiSafe(text).split('\n').forEach(par => {
      let line = '';
      par.split(' ').forEach(w => {
        while (w.length > max) { if (line) { out.push(line); line = ''; } out.push(w.slice(0, max)); w = w.slice(max); }
        if (!line) line = w; else if ((line + ' ' + w).length <= max) line += ' ' + w; else { out.push(line); line = w; }
      });
      out.push(line);
    });
    return out;
  }

  /* blocks: {k:'title'|'h'|'p'|'mono'|'gap'|'sig', ...}  -> Uint8Array PDF A4 */
  function buildPdf(blocks, opts) {
    opts = opts || {};
    const W = 595.28, H = 841.89, M = 40, TOP = H - 48, BOTTOM = 52;
    const MONO = 8.5, CW = MONO * 0.6, MAXC = Math.floor((W - 2 * M) / CW), LH = 11.5;
    const pages = []; let ops = [], y = TOP;
    const newPage = () => { pages.push(ops); ops = []; y = TOP; };
    const need = h => { if (y - h < BOTTOM) newPage(); };
    const text = (font, size, x, yy, s) => ops.push(`BT /${font} ${size} Tf ${x.toFixed(2)} ${yy.toFixed(2)} Td ${pdfStr(s)} Tj ET`);
    blocks.forEach(b => {
      if (b.k === 'title') { need(30); text('F2', 15, M, y - 14, b.t); y -= 22; ops.push(`0.5 w ${M} ${(y + 2).toFixed(2)} m ${W - M} ${(y + 2).toFixed(2)} l S`); y -= 8; }
      else if (b.k === 'h') { need(26); y -= 6; text('F2', 10.5, M, y - 10, b.t); y -= 17; }
      else if (b.k === 'gap') { y -= (b.n || 8); }
      else if (b.k === 'p' || b.k === 'mono') {
        const lines = b.k === 'p' ? wrapText(b.t, MAXC) : b.lines.map(asciiSafe);
        lines.forEach(l => { need(LH); text(b.bold ? 'F4' : 'F3', MONO, M, y - MONO, l.slice(0, MAXC)); y -= LH; });
      } else if (b.k === 'sig') {
        need(86); y -= 10;
        const n = b.labels.length, colW = (W - 2 * M) / n;
        b.labels.forEach((lab, i) => {
          const x = M + i * colW;
          text('F1', 9, x, y - 9, lab.title);
          ops.push(`0.5 w ${x.toFixed(2)} ${(y - 62).toFixed(2)} m ${(x + colW - 24).toFixed(2)} ${(y - 62).toFixed(2)} l S`);
          text('F1', 8.5, x, y - 74, lab.name || '');
        });
        y -= 86;
      }
    });
    pages.push(ops);
    const total = pages.length;
    const objs = [];                               // 1-based
    const add = s => { objs.push(s); return objs.length; };
    const catalog = add(''), pagesObj = add(''), f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'),
      f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'),
      f3 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>'),
      f4 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>');
    const kids = [];
    pages.forEach((pg, i) => {
      const footer = `BT /F1 8 Tf ${M} 28 Td ${pdfStr((opts.footer || '') + '   Halaman ' + (i + 1) + ' dari ' + total)} Tj ET`;
      const body = pg.join('\n') + '\n' + footer;
      const content = add(`<< /Length ${body.length} >>\nstream\n${body}\nendstream`);
      kids.push(add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R /F3 ${f3} 0 R /F4 ${f4} 0 R >> >> /Contents ${content} 0 R >>`));
    });
    objs[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`;
    objs[pagesObj - 1] = `<< /Type /Pages /Kids [${kids.map(k => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`;
    const info = add(`<< /Title ${pdfStr(opts.title || 'Laporan')} /Producer (EduPay VA v002) >>`);
    let out = '%PDF-1.4\n'; const offs = [];
    objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
    out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    const bytes = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
    return bytes;
  }

  /* tabel teks rata kolom untuk PDF */
  function textTable(headers, rows, widths, aligns) {
    const cell = (v, w, a) => { let s = asciiSafe(v); if (s.length > w) s = s.slice(0, Math.max(0, w - 1)) + '~'; return a === 'r' ? s.padStart(w) : s.padEnd(w); };
    const line = r => r.map((v, i) => cell(v, widths[i], (aligns || [])[i])).join(' ');
    return [line(headers), widths.map(w => '-'.repeat(w)).join(' ')].concat(rows.map(line));
  }

  return { rp, parseNominal, parseDate, parseCSV, toCSV, parsePartnerTable, matchDay, KATEGORI, STATUS_OF,
    aging, AGE_BUCKETS, daysBetween, page, sha256Hex, zipStore, unzip, xlsxBuild, xlsxRead, buildPdf, textTable, crc32, utf8 };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Lib;
