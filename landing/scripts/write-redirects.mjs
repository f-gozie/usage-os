// Writes dist/_redirects so /download always points at the DMG of the version on main.
// Cloudflare Pages reads this file; Astro's static build can't emit a real 302 itself.
import { readFileSync, writeFileSync } from "node:fs";

const conf = JSON.parse(readFileSync(new URL("../../src-tauri/tauri.conf.json", import.meta.url), "utf8"));
const v = conf.version;
const dmg = `https://github.com/f-gozie/usage-os/releases/download/v${v}/UsageOS-${v}-universal.dmg`;
writeFileSync(new URL("../dist/_redirects", import.meta.url), `/download ${dmg} 302\n`);
console.log(`_redirects: /download → ${dmg}`);
