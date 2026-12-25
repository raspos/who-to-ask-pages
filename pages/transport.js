// Same contract as fetch() for guest API calls. All requests stay in this site's worker.
let worker;
let nextId = 0;
const pending = new Map();
const encoder = new TextEncoder();
const streamHeaders = {'Content-Type': 'application/x-ndjson; charset=utf-8'};

function finish(id, entry) {
  pending.delete(id);
  entry.signal?.removeEventListener('abort', entry.abort);
}

function fail(id, entry, reason) {
  finish(id, entry);
  if (entry.stream) entry.stream.error(reason);
  else entry.reject(reason);
}

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('./worker.js?v=3cdba3290ec1', import.meta.url));
  worker.onmessage = ({data}) => {
    const entry = pending.get(data.id);
    if (!entry) return;
    if (Number.isInteger(data.bootStep)) {
      entry.onBootStep?.(data.bootStep);
      return;
    }
    if (data.progress) {
      if (!entry.stream) {
        entry.resolve(new Response(new ReadableStream({
          start(controller) { entry.stream = controller; },
          cancel() { entry.abort(); },
        }), {headers: streamHeaders}));
      }
      entry.stream.enqueue(encoder.encode(JSON.stringify({type: 'progress', message: data.progress}) + '\n'));
      return;
    }
    finish(data.id, entry);
    if (entry.stream) {
      const body = data.status < 400 ? data.body :
        JSON.stringify({type: 'error', message: JSON.parse(data.body).error}) + '\n';
      entry.stream.enqueue(encoder.encode(body));
      entry.stream.close();
    } else {
      entry.resolve(new Response(data.body, {status: data.status, headers: {'Content-Type': data.contentType}}));
    }
  };
  worker.onerror = () => {
    worker.terminate();
    worker = undefined;
    for (const [id, entry] of pending) {
      fail(id, entry, new Error('브라우저 검색 엔진을 열 수 없습니다. 새로고침 후 다시 시도해 주세요.'));
    }
  };
  return worker;
}

export async function request(path, options = {}) {
  const {method = 'GET', body = '{}', signal} = options;
  if (signal?.aborted) throw signal.reason || new DOMException('중단됨', 'AbortError');
  const target = getWorker();
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    const entry = {resolve, reject, signal, onBootStep:options.onBootStep};
    entry.abort = () => {
      if (!pending.has(id)) return;
      target.postMessage({id, cancel: true});
      fail(id, entry, signal?.reason || new DOMException('중단됨', 'AbortError'));
    };
    pending.set(id, entry);
    signal?.addEventListener('abort', entry.abort, {once: true});
    target.postMessage({id, path, method: method.toUpperCase(), body: body || '{}'});
  });
}
