// Pyodide and the public-only engine are served from this project, including on a subpath.
const assets = new URL('../runtime/pyodide/', self.location.href);
const storageName = 'who-to-ask:' + new URL('../', self.location.href).pathname;
const file = '/tmp/browser.sqlite3';
const pending = new Map();
let runtimePromise;
let storagePromise;
let initialized = false;
let lastRevision = -1;
let queue = Promise.resolve();

async function loadRuntime(id) {
  const step = bootStep => self.postMessage({id, bootStep});
  step(1);
  importScripts(new URL('pyodide.js', assets).href, new URL('./academic.js?v=e64eb99660e0', self.location.href).href);
  step(2);
  // Count completed runtime resources, including cached loads. No timer or second fetch.
  const files = new Set(['pyodide.asm.js','pyodide.asm.wasm','pyodide-lock.json','python_stdlib.zip']
    .map(name => new URL(name, assets).href));
  let observer;
  if (self.PerformanceObserver?.supportedEntryTypes?.includes('resource')) {
    observer = new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        if (files.delete(entry.name)) step(6 - files.size);
      }
    });
    observer.observe({entryTypes:['resource']});
  }
  let py;
  try { py = await loadPyodide({indexURL: assets.href}); }
  finally { observer?.disconnect(); }
  step(7);
  const bundle = await fetch(new URL('./engine.zip?v=e64eb99660e0', self.location.href));
  if (!bundle.ok) throw new Error('engine.zip');
  py.FS.writeFile('/tmp/engine.zip', new Uint8Array(await bundle.arrayBuffer()));
  py.runPython("from zipfile import ZipFile\nwith ZipFile('/tmp/engine.zip') as bundle: bundle.extractall('/home/pyodide/site')");
  py.FS.unlink('/tmp/engine.zip');
  step(8);
  await py.loadPackage('sqlite3');
  step(9);
  await py.runPythonAsync("import sys\nsys.path.insert(0, '/home/pyodide/site')\nimport pages_engine");
  step(10);
  return {py, engine: py.globals.get('pages_engine')};
}

function openStorage() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(storageName, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('guest');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function read(store) {
  return new Promise((resolve, reject) => {
    const req = store.transaction('guest').objectStore('guest').get('database');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function save(store, previous, data) {
  // The revision check also protects browsers without the Web Locks API.
  return new Promise((resolve, reject) => {
    const tx = store.transaction('guest', 'readwrite');
    const records = tx.objectStore('guest');
    const current = records.get('database');
    current.onsuccess = () => {
      if ((current.result?.revision || 0) !== previous) {
        tx.abort();
        return;
      }
      records.put({revision: previous + 1, data}, 'database');
    };
    tx.oncomplete = () => resolve(previous + 1);
    tx.onabort = tx.onerror = () => reject(new Error('브라우저 저장 공간이 변경되었거나 사용할 수 없습니다. 다시 시도해 주세요.'));
  });
}

const equal = (a, b) => a && a.length === b.length && a.every((value, i) => value === b[i]);

async function execute(msg) {
  const [{py, engine}, store] = await Promise.all([
    runtimePromise ||= loadRuntime(msg.id).catch(error => { runtimePromise = undefined; throw error; }),
    storagePromise ||= openStorage().catch(error => { storagePromise = undefined; throw error; }),
  ]);
  const snapshot = await read(store);
  const revision = snapshot?.revision || 0;
  if (revision !== lastRevision) {
    if (snapshot) py.FS.writeFile(file, snapshot.data);
    else if (py.FS.analyzePath(file).exists) py.FS.unlink(file);
    if (!initialized || lastRevision < 0) engine.initialize(file);
    initialized = true;
    lastRevision = revision;
  }
  if (msg.cancelled) return;
  let sources = {};
  if (msg.method === 'POST' && msg.path === 'search') {
    let plan;
    try { plan = JSON.parse(engine.public_plan(msg.body)); }
    catch { /* dispatch returns the local validation error */ }
    const progress = plan ? '공개 학술자료와 중앙일보 기사 색인을 확인하고 있습니다.' : '이 브라우저의 공개 자료와 기사 색인을 대조하고 있습니다.';
    self.postMessage({id: msg.id, progress});
    if (plan) sources = await self.fetchPublicAcademic(plan).catch(() => ({}));
    if (msg.cancelled) return;
  }
  const result = JSON.parse(engine.dispatch(msg.path, msg.method, msg.body, JSON.stringify(sources)));
  const bytes = py.FS.readFile(file);
  if (!equal(snapshot?.data, bytes)) {
    try {
      lastRevision = await save(store, revision, bytes);
    } catch (error) {
      lastRevision = -1;
      throw error;
    }
  }
  if (!msg.cancelled) self.postMessage({id: msg.id, ...result});
}

self.onmessage = ({data}) => {
  if (data.cancel) {
    const msg = pending.get(data.id);
    if (msg) msg.cancelled = true;
    return;
  }
  pending.set(data.id, data);
  const run = async () => {
    try {
      if (data.cancelled) return;
      if (self.navigator.locks) {
        await self.navigator.locks.request(storageName, () => execute(data));
      } else {
        await execute(data);
      }
    } catch (error) {
      if (!data.cancelled) self.postMessage({id: data.id, status: 503, contentType: 'application/json',
        body: JSON.stringify({error: '브라우저 엔진이나 저장 공간을 열 수 없습니다. 페이지를 새로고침해 주세요.'})});
      // Only report a category; search questions and personal workspace data stay local.
      console.error('WHO TO ASK browser engine:', error.name);
    } finally {
      pending.delete(data.id);
    }
  };
  queue = queue.then(run, run);
};
