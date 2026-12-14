// The publisher changes only a small manifest and two data files, never the application.
const digest = /^[0-9a-f]{64}$/;
let last, pending, checkAfter = 0;
const options = {credentials:'omit',referrerPolicy:'no-referrer'};

export async function latestRelease() {
  if (Date.now() < checkAfter) return last || null;
  if (!pending) pending = (async () => {
    try {
      const url = new URL('./pages-release.json',import.meta.url);
      url.searchParams.set('t',String(Math.floor(Date.now()/300000)));
      const response = await fetch(url,{...options,cache:'no-store',signal:AbortSignal.timeout(10000)});
      if (!response.ok) throw Error('No release');
      const data = await response.json();
      if (data.version!==1 || !digest.test(data.sample) || !digest.test(data.titles) ||
          !Number.isSafeInteger(data.added) || data.added<0 ||
          ![data.first,data.last].every(d=>/^\d{4}-\d{2}-\d{2}$/.test(d))) throw Error('Invalid release');
      last = data;
      checkAfter = Date.now()+300000;
    } catch {
      checkAfter = Date.now()+60000;
    } finally { pending=null; }
    return last || null;
  })();
  return pending;
}

export async function fetchIndex(name,hash) {
  if (!['title-updates.idx','expert-sample.idx'].includes(name) || !digest.test(hash)) throw Error('Invalid index');
  const url = new URL('./'+name,import.meta.url);
  url.searchParams.set('v',hash.slice(0,16));
  const response = await fetch(url,{...options,signal:AbortSignal.timeout(45000)});
  if (!response.ok) throw Error('Index unavailable');
  const bytes = await response.arrayBuffer();
  const sum = new Uint8Array(await crypto.subtle.digest("SHA-256",bytes));
  if (Array.from(sum, n=>n.toString(16).padStart(2,"0")).join("") !== hash) throw Error('Index version mismatch');
  return bytes;
}
