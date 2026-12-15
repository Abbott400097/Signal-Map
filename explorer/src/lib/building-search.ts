type Place = {id:string; name:string; aliases:string[]};

const clean = (s:string) => s.normalize("NFKD").replace(/\p{M}/gu, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// Single insertion, deletion, substitution or adjacent swap. No distance matrix.
function near(a:string, b:string): boolean {
  if (a.length > b.length) return near(b, a);
  if (b.length - a.length > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (i === a.length) return true;
  if (a.length !== b.length) return a.slice(i) === b.slice(i+1);
  return a.slice(i+1) === b.slice(i+1) ||
    (a[i] === b[i+1] && a[i+1] === b[i] && a.slice(i+2) === b.slice(i+2));
}

export function indexBuildings<T extends Place>(places:T[]) {
  const index = places.map(building => ({
    building,
    labels: [...new Set([building.name, ...building.aliases])].map(label => {
      const key = clean(label);
      return {label, key, words:key.split(" ")};
    }).filter(l => l.key)
  }));
  return (raw:string) => {
    const q = clean(raw);
    if (!q) return [];
    const typo = q.length >= 4 && !/\d/.test(q);
    const hits = [];
    for (const {building, labels} of index) {
      let rank = Infinity, via = "";
      for (const {key, label, words} of labels) {
        const score = key === q ? (label === building.name ? 0 : 1)
          : key.startsWith(q) ? 2 : key.includes(" "+q) ? 3 : key.includes(q) ? 4
          : typo && !/\d/.test(key) && (near(q,key) || words.some(w=>near(q,w))) ? 5 : Infinity;
        if (score < rank) { rank = score; via = label; }
      }
      if (Number.isFinite(rank)) hits.push({building, via, rank, suggestion:rank===5});
    }
    return hits.sort((a,b)=>a.rank-b.rank || a.building.name.localeCompare(b.building.name,"en")
      || a.building.id.localeCompare(b.building.id,"en")).slice(0,8);
  };
}
