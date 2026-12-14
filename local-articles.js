// Public metadata is fetched without query text. Personal imports stay in a separate database.
import {latestRelease, fetchIndex} from './pages-release.js?v=0651d236f215';

const publicIndex = {"path": "./titles-3fa7c8800a1ec588.idx", "hash": "3fa7c8800a1ec588535c863ed7becd5166d61bf10cd6cf7212ed124f703d54ec", "count": 263916, "first": "2023-12-13", "last": "2026-12-13"};
const release = publicIndex;
const base = "https://www.joongang.co.kr/article/";
const contact = /[@☎📞]|https?:\/\/|www\.|(?:[0-9][ .()/-]*){9}|1[568][0-9]{2}[- .][0-9]{4}|[\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/iu;
const invalid = "중앙일보 기사 제목 색인 파일을 확인해 주세요.";
const storageError = "브라우저의 저장 공간과 사이트 데이터 허용 여부를 확인해 주세요.";

function parseRow(line) {
  const row = JSON.parse(line);
  if (!row || typeof row.title !== "string" || !row.title.trim() || row.title.length > 300 ||
      contact.test(row.title.normalize("NFKC")) || Object.keys(row).length !== 3 ||
      typeof row.url !== "string" || !row.url.startsWith(base) || !/^\d{5,12}$/.test(row.url.slice(base.length)) ||
      typeof row.date !== "string" || !/^\d{4}-\d\d-\d\d$/.test(row.date) ||
      new Date(row.date).toISOString().slice(0,10) !== row.date) throw Error(invalid);
  return row;
}

async function readFile(file, progress, compact = false) {
  if (!file?.size || file.size > 64 * 1024 * 1024) throw Error(invalid);
  if (!self.DecompressionStream || !self.TextDecoderStream) throw Error("최신 브라우저에서 가져오기를 실행해 주세요.");
  const stream = file.stream().pipeThrough(new DecompressionStream("gzip"))
    .pipeThrough(new TextDecoderStream("utf-8", {fatal:true}));
  const reader = stream.getReader(), chunks = [], seen = new Set();
  let pending = "", lines = [], length = 0, first = "", last = "";
  let published;
  function add(line) {
    if (line.length > 2048) throw Error(invalid);
    let title, date, id;
    if (compact) {
      // The digest authenticates the build format before decoding.
      if (/^\d{4}-\d\d-\d\d$/.test(line)) { published = line; return; }
      [id,title] = line.split("\t");
      date = published;
      if (!date || !title || !/^\d{5,12}$/.test(id)) throw Error(invalid);
    } else {
      const row = parseRow(line);
      title = row.title;
      date = row.date;
      id = row.url.slice(base.length);
    }
    if (seen.has(id)) return;
    seen.add(id);
    if (seen.size > 500000) throw Error(invalid);
    if (!first || first > date) first = date;
    if (last < date) last = date;
    lines.push([title, date, id].join("\t"));
    if (lines.length === 1000) {
      chunks.push(lines.join("\n"));
      lines = [];
      if (chunks.length % 20 === 0) progress(seen.size);
    }
  }
  try {
    for (;;) {
      const {value, done} = await reader.read();
      if (done) break;
      length += value.length;
      if (length > 100 * 1024 * 1024) throw Error(invalid);
      const parts = (pending + value).split("\n");
      pending = parts.pop();
      if (pending.length > 2048) throw Error(invalid);
      for (const line of parts) add(line);
    }
    if (pending) add(pending);
    if (!seen.size) throw Error(invalid);
  } catch {
    await reader.cancel().catch(() => {});
    throw Error(invalid);
  }
  if (lines.length) chunks.push(lines.join("\n"));
  return {chunks, meta: {count:seen.size, first, last}};
}

function openIndex(published = false) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open((published ? "who-to-ask:public-titles:" : "who-to-ask:titles:") + new URL(".", import.meta.url).pathname, 1);
    req.onupgradeneeded = () => req.result.createObjectStore("titles");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
}

// Replace the prior file only after complete validation, in one transaction.
function replaceIndex(db, data) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("titles", "readwrite"), store = tx.objectStore("titles");
    tx.oncomplete = () => resolve(data?.meta || null);
    tx.onabort = () => reject(tx.error);
    try {
      store.clear();
      if (data) {
        store.put(data.meta, 0);
        data.chunks.forEach((text, i) => store.put(text, i + 1));
      }
    } catch (error) {
      tx.abort();
      reject(error);
    }
  });
}

function words(query) {
  const ignore = /^(전문가|취재원|관련|기사|대해|찾아줘|찾아주세요|알려줘|알려주세요|설명할|있는|현업|실무자|누구|누구야|중앙일보|최근|간|에서|대한|어떤|싶어|말한|설명해|설명해줄)$/;
  const tokens = String(query).slice(0, 512).normalize("NFKC").toLowerCase().match(/[a-z0-9가-힣]{2,}/g) || [];
  return [...new Set(tokens.map(x => x.replace(/^(.{2,}?)(?:에서|으로|에게|에|을|를|은|는|의|이|가|과|와)$/, "$1"))
    .filter(x => !ignore.test(x)))].slice(0, 12);
}

function readIndex(db, query, limit, additions = []) {
  return new Promise((resolve, reject) => {
    const store = db.transaction("titles").objectStore("titles");
    const status = store.get(0);
    status.onerror = () => reject(status.error);
    status.onsuccess = () => {
      if (query === undefined) return resolve(status.result || null);
      const terms = words(query), best = [];
      if (!status.result || !terms.length) return resolve([]);
      function consider(chunk) {
        for (const line of chunk.split("\n")) {
          const title = line.slice(0, line.indexOf("\t"));
          const text = title.normalize("NFKC").toLowerCase();
          let score = 0;
          for (const term of terms) if (text.includes(term)) score += 1;
          if (!score) continue;
          const [, date, id] = line.split("\t");
          const end = best[limit - 1];
          if (end && (score < end.score || (score === end.score && date <= end.date))) continue;
          best.push({title,date,url:base + id,score});
          best.sort((a,b) => b.score - a.score || b.date.localeCompare(a.date));
          if (best.length > limit) best.pop();
        }
      }
      for (const chunk of additions) consider(chunk);
      const cursor = store.openCursor(IDBKeyRange.lowerBound(1));
      cursor.onerror = () => reject(cursor.error);
      cursor.onsuccess = () => {
        const page = cursor.result;
        if (!page) return resolve(best.map(({title,date,url}) => ({title,date,url})));
        consider(page.value);
        page.continue();
      };
    };
  });
}

let loading;
async function loadPublic(db) {
  const old = await readIndex(db);
  if (old?.hash === release.hash && old?.count === release.count) return old;
  const controller = new AbortController();
  const abort = setTimeout(() => controller.abort(), 55000);
  let bytes;
  try {
    const response = await fetch(new URL(release.path, import.meta.url), {
      signal:controller.signal, credentials:"omit", referrerPolicy:"no-referrer",
      headers:{Accept:"application/octet-stream"}
    });
    if (!response.ok) throw Error(invalid);
    bytes = await response.arrayBuffer();
  } finally {
    clearTimeout(abort);
  }
  const sum = new Uint8Array(await crypto.subtle.digest("SHA-256",bytes));
  if (Array.from(sum, n=>n.toString(16).padStart(2,"0")).join("") !== release.hash) throw Error(invalid);
  const data = await readFile(new Blob([bytes]), () => {}, true);
  if (data.meta.count !== release.count || data.meta.first !== release.first || data.meta.last !== release.last)
    throw Error(invalid);
  data.meta.hash = release.hash;
  return replaceIndex(db, data);
}

// The signed-off base stays in IndexedDB. Cache just the cumulative supplement in this worker.
let supplement, updating;
async function loadSupplement() {
  const info = await latestRelease();
  if (!info) return supplement;
  if (!info.added) return supplement = null;
  if (supplement?.hash === info.titles) return supplement;
  const bytes = await fetchIndex('title-updates.idx', info.titles);
  const data = await readFile(new Blob([bytes]), () => {});
  if (data.meta.count !== info.added) throw Error(invalid);
  return supplement = {...data, hash:info.titles};
}

async function searchTitles(local, query, limit) {
  const custom = await readIndex(local);
  if (custom) return {rows:await readIndex(local, query, limit), custom:true, count:custom.count};
  if (!release) return {rows:[]};
  const db = await openIndex(true);
  try {
    if (!loading) loading = loadPublic(db).finally(()=>{ loading = undefined; });
    if (!updating) updating = loadSupplement().catch(() => supplement).finally(() => { updating = undefined; });
    const [meta, extra] = await Promise.all([loading,updating]);
    return {rows:await readIndex(db, query, limit, extra?.chunks), custom:false,
            count:meta.count + (extra?.meta.count || 0)};
  } finally {
    db.close();
  }
}

if (typeof document === "undefined") {
  self.onmessage = async ({data:{id, op, file, query, limit}}) => {
    let db;
    try {
      const data = op === "import" ? await readFile(file, count => self.postMessage({id,count})) : null;
      db = await openIndex();
      const result = op === "search" ? await searchTitles(db, query, limit) :
        op === "import" || op === "remove" ? await replaceIndex(db, data) : await readIndex(db);
      self.postMessage({id,result});
    } catch (e) {
      self.postMessage({id,error:e.name === "Error" ? e.message : storageError});
    } finally {
      db?.close();
    }
  };
}

let worker, seq = 0;
const requests = new Map();
function request(message, progress) {
  return new Promise((resolve, reject) => {
    if (!worker) {
      worker = new Worker(new URL("./local-articles.js?v=0651d236f215", import.meta.url), {type:"module"});
      worker.onmessage = ({data:{id, count, result, error}}) => {
        const task = requests.get(id);
        if (count) return task.progress?.(count);
        requests.delete(id);
        if (error) task.reject(Error(error));
        else task.resolve(result);
      };
      worker.onerror = () => {
        worker.terminate();
        worker = null;
        for (const task of requests.values()) task.reject(Error(storageError));
        requests.clear();
      };
    }
    const id = ++seq;
    requests.set(id, {resolve, reject, progress});
    worker.postMessage({id,...message});
  });
}

export async function search(query, limit = 8) {
  if (!query || !Number.isInteger(limit) || limit < 1) return {rows:[]};
  return request({op:"search", query, limit:Math.min(limit, 50)});
}

export function mount(element) {
  element.innerHTML = `<h2>중앙일보 기사 제목</h2>
    ${release?`<p data-release>공개 색인 ${release.count.toLocaleString("ko-KR")}건 · ${release.first} ~ ${release.last}</p>
    <p>첫 기사 검색 때 약 11MB를 내려받습니다. 별도 파일을 선택하면 이 브라우저에서는 해당 파일을 우선 사용합니다.</p>`:'<p>이 브라우저에 저장할 파일을 선택하세요.</p>'}
    <p role="status" aria-live="polite"></p>
    <div class="toolbar">
      <input type="file" accept=".jsonl.gz,.gz,application/gzip" hidden>
      <button type="button" class="btn small" disabled>제목 색인 파일 선택 (.jsonl.gz)</button>
      <span hidden><button type="button" class="btn small danger">선택한 파일 삭제 후 공개 색인 사용</button></span>
    </div>`;
  const status = element.querySelector('[role="status"]'), input = element.querySelector("input");
  const summary = element.querySelector('[data-release]');
  if (summary) latestRelease().then(info => {
    if (!info?.added) return;
    const first = info.first < release.first ? info.first : release.first;
    const last = info.last > release.last ? info.last : release.last;
    summary.textContent = `공개 색인 ${(release.count+info.added).toLocaleString("ko-KR")}건 · ${first} ~ ${last} · 추가 ${info.added.toLocaleString("ko-KR")}건 포함`;
  }).catch(() => {});
  const [choose, remove] = element.querySelectorAll("button");
  async function update(op, file) {
    choose.disabled = remove.disabled = true;
    status.textContent = op === "import" ? "파일 확인 중…" : "";
    try {
      const meta = await request({op, file}, count => {
        status.textContent = `${count.toLocaleString("ko-KR")}건 확인 중…`;
      });
      remove.parentElement.hidden = !meta;
      status.textContent = meta ? `${meta.count.toLocaleString("ko-KR")}건 · ${meta.first} ~ ${meta.last}` : (release?"공개 색인 사용 중":"저장된 제목이 없습니다.");
    } catch (error) {
      status.textContent = error.message;
    } finally {
      choose.disabled = remove.disabled = false;
    }
  }
  choose.onclick = () => input.click();
  input.onchange = () => {
    const [file] = input.files;
    input.value = "";
    if (file) update("import", file);
  };
  remove.onclick = () => update("remove");
  return update("status");
}
