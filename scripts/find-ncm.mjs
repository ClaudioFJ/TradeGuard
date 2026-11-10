import fs from "node:fs";

const ncm = JSON.parse(fs.readFileSync("src/data/ncm.json", "utf8")).rows;
const trib = JSON.parse(fs.readFileSync("src/data/tributos.json", "utf8")).tributos;
const leaves = ncm.filter(([c]) => /^\d{4}\.\d{2}\.\d{2}$/.test(c));
const norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

for (const q of process.argv.slice(2)) {
  const isCode = /^\d/.test(q);
  const hits = isCode
    ? leaves.filter(([c]) => c.startsWith(q))
    : leaves.filter(([, d]) => norm(d).includes(norm(q)));
  console.log(`\n### ${q} (${hits.length})`);
  for (const [c, d] of hits.slice(0, 30)) {
    const t = trib[c] ?? {};
    console.log(`${c} | II ${t.ii} IPI ${t.ipi} | ${d.slice(0, 100)}`);
  }
}
