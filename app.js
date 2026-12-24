const $ = id => document.getElementById(id);
const KEY = `ttd:${TTD.owner}/${TTD.repo}`;
const API = `https://api.github.com/repos/${TTD.owner}/${TTD.repo}`;
let settings = JSON.parse(localStorage.getItem(KEY) || 'null');

// ---------- GitHub ----------
async function github(path, options = {}, token = settings.token) {
  let res;
  try {
    res = await fetch(API + path, {
      ...options,
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new Error('Tidak bisa menghubungi GitHub. Periksa koneksi internet.');
  }
  if (res.ok) return res.json();
  const pesan = {
    401: 'Token salah atau sudah kedaluwarsa. Buat token baru di pengaturan.',
    403: 'Token tidak punya izin menulis. Pastikan izin "Contents" adalah "Read and write".',
    404: `Repo ${TTD.owner}/${TTD.repo} tidak bisa dibuka dengan token ini.`,
  }[res.status] || `GitHub menolak permintaan (kode ${res.status}).`;
  throw Object.assign(new Error(pesan), { status: res.status });
}

function base64(text) {
  let s = '';
  for (const b of new TextEncoder().encode(text)) s += String.fromCharCode(b);
  return btoa(s);
}

// Tanpa sha, GitHub menolak menimpa file yang sudah ada, jadi ID tidak mungkin terpakai dua kali.
async function saveRecord(record, sha) {
  const body = JSON.stringify({
    message: `${sha ? 'Ubah' : 'Tanda tangan'} ${record.id}: ${record.nama}`,
    content: base64(JSON.stringify(record, null, 2) + '\n'),
    ...(sha && { sha }),
  });
  for (let attempt = 0; ; attempt++) {
    try {
      const r = await github(`/contents/data/${record.id}.json`, { method: 'PUT', body });
      return r.content.sha;
    } catch (e) {
      // 409: ada commit lain di saat bersamaan
      if (e.status !== 409 || attempt === 3) throw e;
      await new Promise(r => setTimeout(r, 500 * (attempt + 1)));
    }
  }
}

// ---------- Barcode ----------
function newId() {
  const abc = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // tanpa I, L, O, U agar tidak salah baca
  const c = [...crypto.getRandomValues(new Uint8Array(12))].map(b => abc[b & 31]).join('');
  return `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}`;
}

async function toPdf(file) {
  const { PDFDocument } = PDFLib;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const head = String.fromCharCode(...bytes.slice(0, 1024));
  if (head.includes('%PDF-')) {
    try {
      return await PDFDocument.load(bytes);
    } catch (e) {
      throw new Error(/encrypt/i.test(e.message)
        ? 'PDF ini terkunci. Buka kuncinya dulu, lalu coba lagi.'
        : 'PDF ini rusak atau tidak bisa dibaca.');
    }
  }
  let bmp;
  try { bmp = await createImageBitmap(file); } catch {
    throw new Error('Format ini belum didukung. Simpan dokumen sebagai PDF dulu, lalu coba lagi.');
  }
  // Lewat canvas supaya arah foto dari HP ikut benar.
  const canvas = Object.assign(document.createElement('canvas'), { width: bmp.width, height: bmp.height });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, bmp.width, bmp.height);
  ctx.drawImage(bmp, 0, 0);
  const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.92));
  const doc = await PDFDocument.create();
  const img = await doc.embedJpg(await blob.arrayBuffer());
  const [w, h] = bmp.width > bmp.height ? [842, 595] : [595, 842];
  const k = Math.min(w / img.width, h / img.height);
  doc.addPage([w, h]).drawImage(img, {
    x: (w - img.width * k) / 2, y: (h - img.height * k) / 2, width: img.width * k, height: img.height * k,
  });
  return doc;
}

function fit(font, text, size, max) {
  // Huruf di luar Latin tidak ada di font bawaan PDF.
  let t = [...text].map(c => { try { font.encodeText(c); return c; } catch { return '?'; } }).join('');
  if (font.widthOfTextAtSize(t, size) <= max) return t;
  while (t && font.widthOfTextAtSize(t + '...', size) > max) t = t.slice(0, -1);
  return t + '...';
}

async function stamp(doc, { url, id, date, signer, pos, pages }) {
  const { StandardFonts, rgb, pushGraphicsState, popGraphicsState, concatTransformationMatrix } = PDFLib;
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  const n = qr.getModuleCount();
  const ink = rgb(0, 0, 0);

  const all = doc.getPages();
  const target = pages === 'all' ? all : [pages === 'first' ? all[0] : all[all.length - 1]];
  for (const page of target) {
    const box = page.getCropBox();
    const rot = ((page.getRotation().angle % 360) + 360) % 360;
    const [W, H] = rot % 180 ? [box.height, box.width] : [box.width, box.height];
    // Sumbu (0,0) selalu di kiri bawah halaman seperti yang terlihat pembaca.
    const m = {
      0: [1, 0, 0, 1, box.x, box.y],
      90: [0, 1, -1, 0, box.x + box.width, box.y],
      180: [-1, 0, 0, -1, box.x + box.width, box.y + box.height],
      270: [0, -1, 1, 0, box.x, box.y + box.height],
    }[rot];

    const s = Math.min(1, W / 300, H / 200);
    const w = 200 * s, h = 76 * s, gap = 24 * s;
    // Selain pojok, posisi bisa berupa titik '@x,y' (satuan pt dari kiri bawah halaman).
    const [atX, atY] = pos[0] === '@' ? pos.slice(1).split(',').map(Number) : [];
    const x = atX ?? (pos[1] === 'l' ? gap : pos[1] === 'r' ? W - w - gap : (W - w) / 2);
    const y = atY ?? (pos[0] === 'b' ? gap : H - h - gap);

    page.pushOperators(pushGraphicsState(), concatTransformationMatrix(...m));
    page.drawRectangle({ x, y, width: w, height: h, color: rgb(1, 1, 1), borderColor: rgb(.6, .64, .7), borderWidth: .6 * s });
    const cell = 60 * s / n, qx = x + 8 * s, qy = y + 8 * s;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (!qr.isDark(r, c)) continue;
        let run = 1;
        while (c + run < n && qr.isDark(r, c + run)) run++;
        page.drawRectangle({ x: qx + c * cell, y: qy + (n - 1 - r) * cell, width: run * cell, height: cell * 1.02, color: ink });
        c += run;
      }
    }
    const tx = x + 78 * s, max = 114 * s;
    const line = (text, size, up, f = font) =>
      page.drawText(fit(f, text, size * s, max), { x: tx, y: y + up * s, size: size * s, font: f, color: ink });
    line('Ditandatangani oleh', 7, 58);
    line(signer, 9.5, 45, bold);
    line(TTD.tanggal(date), 8, 32);
    line(id, 8, 20);
    line('Pindai untuk memeriksa', 6.5, 9);
    page.pushOperators(popGraphicsState());
  }
}

// ---------- Tampilan ----------
function el(tag, props = {}, ...kids) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
}

async function processFile(file, opts, card) {
  const status = el('p', { className: 'muted', textContent: 'Memasang barcode...' });
  card.append(el('h2', { textContent: file.name }), status);
  try {
    const id = newId();
    const url = `${TTD.base}v/?id=${id}`;
    const doc = await toPdf(file);
    await stamp(doc, { ...opts, id, url });
    const out = await doc.save();
    const nama = file.name.replace(/\.[^.]+$/, '');
    const record = {
      id, nama, tanggal: opts.date, penandatangan: opts.signer,
      dibuat: new Date().toISOString(), sha256: await TTD.sha256(out),
    };
    status.textContent = 'Menyimpan catatan ke GitHub...';
    let sha = await saveRecord(record);

    // File baru diberikan setelah catatannya tersimpan, supaya tidak ada barcode yang kosong.
    const href = URL.createObjectURL(new Blob([out], { type: 'application/pdf' }));
    const link = el('a', { className: 'btn', href, download: `${nama} (ttd).pdf`, textContent: 'Unduh dokumen' });
    status.className = 'ok';
    status.textContent = `Barcode ${id} sudah terpasang.`;
    const name = el('input', { value: nama, maxLength: 200, required: true });
    const save = el('button', { type: 'submit', textContent: 'Simpan nama' });
    const form = el('form', { className: 'row' }, el('label', {}, 'Nama dokumen yang tampil saat dipindai', name), save);
    form.onsubmit = async ev => {
      ev.preventDefault();
      save.disabled = true;
      try {
        const next = { ...record, nama: name.value.trim() || record.nama };
        sha = await saveRecord(next, sha);
        Object.assign(record, next);
        status.className = 'ok';
        status.textContent = 'Nama dokumen tersimpan.';
      } catch (e) {
        status.className = 'bad';
        status.textContent = e.message;
      }
      save.disabled = false;
    };
    card.append(el('div', { className: 'row' }, link,
      el('a', { className: 'btn', href: url, target: '_blank', rel: 'noopener', textContent: 'Lihat halaman barcode' })), form);
  } catch (e) {
    status.className = 'bad';
    status.textContent = e.message;
  }
}

let queue = Promise.resolve();
function addFiles(files) {
  if (!$('date').reportValidity()) return;
  const opts = { date: $('date').value, pos: $('pos').value, pages: $('pages').value, signer: settings.signer };
  for (const file of files) {
    const card = el('section', { className: 'card' });
    $('results').prepend(card);
    queue = queue.then(() => processFile(file, opts, card));
  }
}

function show() {
  $('setup').hidden = !!settings;
  $('app').hidden = !settings;
}

$('repoName').textContent = `${TTD.owner}/${TTD.repo}`;
const now = new Date();
$('date').value = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(v => String(v).padStart(2, '0')).join('-');

$('setup').onsubmit = async ev => {
  ev.preventDefault();
  $('setupMsg').textContent = '';
  const next = { signer: $('signer').value.trim(), token: $('token').value.trim() };
  try {
    await github('', {}, next.token);
    settings = next;
    localStorage.setItem(KEY, JSON.stringify(settings));
    show();
  } catch (e) { $('setupMsg').textContent = e.message; }
};
$('openSetup').onclick = () => {
  $('signer').value = settings.signer;
  $('token').value = settings.token;
  $('setup').hidden = false;
  $('signer').focus();
};
$('files').onchange = ev => { addFiles([...ev.target.files]); ev.target.value = ''; };
const drop = $('drop');
drop.ondragover = ev => { ev.preventDefault(); drop.classList.add('over'); };
drop.ondragleave = () => drop.classList.remove('over');
drop.ondrop = ev => { ev.preventDefault(); drop.classList.remove('over'); addFiles([...ev.dataTransfer.files]); };
show();
