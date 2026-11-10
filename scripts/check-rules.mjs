import fs from "node:fs";
import { NCM_RULES } from "../src/lib/gs1-ncm.js";

const ncm = new Set(JSON.parse(fs.readFileSync("src/data/ncm.json", "utf8")).rows.map((r) => r[0]));
const trib = JSON.parse(fs.readFileSync("src/data/tributos.json", "utf8")).tributos;
const bad = [...new Set(NCM_RULES.map((r) => r.ncm))].filter((c) => !ncm.has(c));
console.log("regras:", NCM_RULES.length, "NCMs distintos:", new Set(NCM_RULES.map((r) => r.ncm)).size);
console.log("invalidos:", bad.length, bad);
const noRates = [...new Set(NCM_RULES.map((r) => r.ncm))].filter((c) => !trib[c]);
console.log("sem alíquota:", noRates);
