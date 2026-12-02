// Skapar Facebook-bilder (1080×1350) från innehållet nedan.
// Kör: node marknadsforing/facebook/bygg.mjs
// Tre stilar: "quiz" (fråga med svarsalternativ), "lista" (fel → rätt) och "en" (förklaring på engelska).
// Ordningen i BILDER är postordningen – stilarna växlar.

import { writeFileSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const dir = dirname(fileURLToPath(import.meta.url));
const src = join(dir, "kalla");
const out = join(dir, "bilder");
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";

const BILDER = [
  { fil: "01-quiz-igar-kvall", stil: "quiz", rubrik: ["Vilket är ", "rätt?"],
    alternativ: ["igårkväll", "i går kväll", "igår kväll"] },
  { fil: "02-lista-vanliga-fel", stil: "lista", rubrik: ["5 vanliga ", "fel"], url: "mamosta.se/guider",
    par: [["Vi ses på Måndag", "Vi ses på måndag"], ["Erik och sin fru", "Erik och hans fru"],
          ["Har du någon förslag?", "Har du något förslag?"], ["Det kom mer människor", "Det kom fler människor"],
          ["Jag ser framemot det", "Jag ser fram emot det"]] },
  { fil: "03-en-sin-or-hans", stil: "en", rubrik: ["Sin or ", "hans?"], url: "mamosta.se/en/sin-or-hans",
    ingress: "English says “his bike” in both cases. Swedish doesn’t.",
    exempel: [["Erik tog <b>sin</b> cykel.", "Erik took his own bike."], ["Erik tog <b>hans</b> cykel.", "Erik took someone else’s bike."]],
    regel: ["<b>sin</b> = it belongs to the subject of the sentence.", "<b>hans / hennes</b> = it belongs to someone else."] },

  { fil: "04-quiz-de-dem", stil: "quiz", rubrik: ["De eller ", "dem?"], fraga: "___ kommer i morgon.",
    alternativ: ["De", "Dem"] },
  { fil: "05-lista-sarskrivning", stil: "lista", rubrik: ["Skriv ", "ihop!"], url: "mamosta.se/guider/sarskrivning",
    par: [["sjuk sköterska", "sjuksköterska"], ["rök fritt", "rökfritt"], ["lamm kotletter", "lammkotletter"],
          ["brun hårig", "brunhårig"], ["barn vakt", "barnvakt"]] },
  { fil: "06-en-var-or-vart", stil: "en", rubrik: ["Var or ", "vart?"], url: "mamosta.se/en/var-or-vart",
    ingress: "Both mean “where” in English – but they ask different questions.",
    exempel: [["<b>Var</b> bor du?", "Where do you live? (a place)"], ["<b>Vart</b> ska du?", "Where are you going? (a direction)"]],
    regel: ["Can you answer <b>här / där</b>? → write <b>var</b>.", "Can you answer <b>hit / dit</b>? → write <b>vart</b>."] },

  { fil: "07-quiz-pa-grund", stil: "quiz", rubrik: ["Vilket är ", "rätt?"],
    alternativ: ["pågrund av", "på grund av", "pga. av"] },
  { fil: "08-lista-alltid-isar", stil: "lista", rubrik: ["Skrivs alltid ", "isär"], url: "mamosta.se/guider/ihop-eller-isar",
    par: [["iallafall", "i alla fall"], ["tillexempel", "till exempel"], ["pågrund av", "på grund av"],
          ["iår", "i år"], ["se framemot", "se fram emot"]] },
  { fil: "09-en-nagon-nagot-nagra", stil: "en", rubrik: ["Någon, något or ", "några?"], url: "mamosta.se/en/nagon-nagot-nagra",
    ingress: "English has one word. Swedish has three.",
    exempel: [["<b>någon</b> bil · <b>något</b> hus", "en-word · ett-word"], ["<b>några</b> bilar", "plural"]],
    regel: ["Same with <b>ingen · inget · inga</b> (no / none)."] },
];

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const rubrik = ([a, b]) => `<h1>${esc(a)}<span class="accent">${esc(b)}</span></h1>`;
const fot = (url, knapp) => `<div class="foot">
    <div><div class="logo">Mamosta</div><div class="url">${url}</div></div>${knapp ? `\n    <span class="cta">${knapp}</span>` : ""}
  </div>`;
const sida = (lang, css, body) => `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><link rel="stylesheet" href="bas.css">
<style>${css}</style></head>
<body>
${body}
</body></html>
`;

const STILAR = {
  quiz: (b) => sida("sv", `
  .q { font-size: 56px; font-weight: 600; margin-top: 36px; color: #5c5b57; }
  .opts { margin-top: ${b.fraga ? 48 : 64}px; display: grid; gap: 28px; }
  .opt { display: flex; align-items: center; gap: 36px; font-size: 64px; font-weight: 700; }
  .opt .letter { flex: none; width: 104px; height: 104px; border-radius: 24px; background: #2f5b66; color: #fff;
    display: grid; place-items: center; font-size: 56px; }
  .ask { margin-top: 56px; font-size: 44px; font-weight: 600; color: #2f5b66; }`,
    `  <span class="tag">Svenska-quiz</span>
  ${rubrik(b.rubrik)}${b.fraga ? `\n  <p class="q">${esc(b.fraga)}</p>` : ""}
  <div class="opts">
${b.alternativ.map((t, i) => `    <div class="opt card"><span class="letter">${"ABC"[i]}</span>${esc(t)}</div>`).join("\n")}
  </div>
  <p class="ask">Svara ${b.alternativ.map((_, i) => "ABC"[i]).join(", ").replace(/, (\w)$/, " eller $1")} i kommentarerna 👇</p>
  ${fot("mamosta.se/guider")}`),

  lista: (b) => sida("sv", `
  h1 { font-size: 96px; margin-top: 0; }
  .list { margin-top: 44px; display: grid; gap: 16px; }
  .pair { padding: 22px 36px; }
  .pair .row { font-size: 42px; gap: 24px; }
  .pair .row + .row { margin-top: 10px; }
  .mark { width: 52px; height: 52px; font-size: 30px; }
  .foot { padding-top: 28px; }`,
    `  ${rubrik(b.rubrik)}
  <div class="list">
${b.par.map(([fel, ratt]) => `    <div class="card pair">
      <div class="row bad"><span class="mark">✗</span><span class="word">${esc(fel)}</span></div>
      <div class="row ok"><span class="mark">✓</span><span class="word">${esc(ratt)}</span></div>
    </div>`).join("\n")}
  </div>
  ${fot(b.url, "Gratis guider →")}`),

  en: (b) => sida("en", `
  .ex { margin-top: 56px; display: grid; gap: 30px; }
  .ex .card { padding: 40px 48px; }
  .sv { font-size: 60px; font-weight: 700; }
  .sv b { color: #2f5b66; }
  .en { font-size: 38px; color: #5c5b57; margin-top: 12px; }
  .rule { margin-top: 44px; font-size: 42px; line-height: 1.4; }
  .rule b { color: #2f5b66; }`,
    `  <span class="tag">Learning Swedish?</span>
  ${rubrik(b.rubrik)}
  <p class="lead">${esc(b.ingress)}</p>
  <div class="ex">
${b.exempel.map(([sv, en]) => `    <div class="card"><div class="sv" lang="sv">${sv}</div><div class="en">${esc(en)}</div></div>`).join("\n")}
  </div>
  <p class="rule">${b.regel.join("<br>")}</p>
  ${fot(b.url, "Free guides →")}`),
};

mkdirSync(out, { recursive: true });
// Ta bort gamla genererade sidor och bilder (bas.css behålls)
for (const f of readdirSync(src)) if (f.endsWith(".html")) rmSync(join(src, f));
for (const f of readdirSync(out)) if (f.endsWith(".png")) rmSync(join(out, f));

for (const b of BILDER) {
  const html = join(src, `${b.fil}.html`);
  writeFileSync(html, STILAR[b.stil](b));
  execFileSync(EDGE, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
    "--window-size=1080,1350", `--screenshot=${join(out, `${b.fil}.png`)}`, "file:///" + html.replace(/\\/g, "/")],
    { stdio: "ignore" });
  console.log(`✓ ${b.fil}.png`);
}
