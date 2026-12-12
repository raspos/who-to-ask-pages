/* Public academic metadata for the Pages worker. Only predefined research subjects leave the browser. */
(() => {
  const subjects = [
    "semiconductor exports domestic demand Korea", "household debt housing Korea",
    "artificial intelligence", "labor market employment", "Korea college scholastic ability test",
    "interest rates small business Korea", "population aging potential growth Korea",
    "quantum computing cryptography", "baseball decision making analytics",
    "AI generated text detection student writing assessment",
    "rural physician workforce recruitment retention medical education",
    "youth social withdrawal hikikomori risk factors",
    "university tuition fees higher education quality teaching spending",
    "university tuition fees quality of instruction spending student outcomes",
    "redistricting", "heat exposure", "urban heat island", "public library",
    "ocean acidification", "emergency department", "young carers", "power grid",
    "platform workers", "school consolidation", "potential growth", "sabermetrics",
    "post quantum cryptography financial services banking", "reading literacy inequality",
    "overcrowding wait times", "renewable energy storage", "population aging"
  ];
  const cache = new Map();
  const ttl = 15 * 60 * 1000;
  const budget = 2 * 1024 * 1024;
  function publicQuery(input) {
    if (typeof input !== "string") return "";
    const terms = new Set(input.toLowerCase().split(/\s+/).filter(Boolean));
    const matched = subjects.filter(subject => subject.toLowerCase().split(" ").every(w => terms.has(w)));
    const canonical = [...new Set(matched.join(" ").toLowerCase().split(" ").filter(Boolean))];
    return canonical.length && canonical.length === terms.size ? canonical.join(" ") : "";
  }
  async function readJson(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    try {
      const response = await fetch(url, {signal: controller.signal, credentials: "omit", referrerPolicy: "no-referrer", redirect: "error"});
      if (!response.ok) return {status:"error",detail:"HTTP " + response.status};
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let bytes = 0;
      let json = "";
      while (true) {
        const {done,value} = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > budget) {
          await reader.cancel();
          return {status:"error",detail:"응답 크기 한도 초과"};
        }
        json += decoder.decode(value,{stream:true});
      }
      return {status:"ok",payload:JSON.parse(json + decoder.decode())};
    } catch {
      return {status:"error",detail:"브라우저에서 응답을 확인하지 못했습니다."};
    } finally {
      clearTimeout(timer);
    }
  }
  self.fetchPublicAcademic = async ({academicQuery,domestic = true,since}) => {
    const topic = publicQuery(academicQuery);
    if (!topic) return {};
    const year = Number.isInteger(since) && since >= 1900 && since <= new Date().getFullYear() ? since : null;
    const key = JSON.stringify([topic,Boolean(domestic),year]);
    const last = cache.get(key);
    if (last && Date.now() - last.at < ttl) {
      return Object.fromEntries(Object.entries(last.data).map(([name, row]) => [name,{...row,status:"cached"}]));
    }
    const alex = new URL("https://api.openalex.org/works");
    const filters = ["type:article"];
    if (domestic) filters.push("institutions.country_code:kr");
    if (year) filters.push("from_publication_date:" + year + "-01-01");
    alex.search = new URLSearchParams({search:topic, per_page:"14", filter:filters.join(","),
      select:"id,doi,display_name,publication_date,authorships,primary_location,is_retracted"});
    const cross = new URL("https://api.crossref.org/works");
    cross.search = new URLSearchParams({"query.bibliographic":topic, rows:"16",
      select:"title,DOI,author,container-title,published,publisher,type"});
    if (domestic) cross.searchParams.set("query.affiliation", "Republic of Korea");
    if (year) cross.searchParams.set("filter","from-pub-date:" + year + "-01-01");
    const [OpenAlex, Crossref] = await Promise.all([readJson(alex),readJson(cross)]);
    const data = {OpenAlex,Crossref};
    if (OpenAlex.status === "ok" && Crossref.status === "ok") {
      if (cache.size >= 16) cache.delete(cache.keys().next().value);
      cache.set(key,{at:Date.now(),data});
    }
    return data;
  };
})();
