// Bygger de statiska sidorna:
//  - content/guider/*.html → public/guider/*.html (+ hubbsida) och public/sitemap.xml
//  - versionsnummer på styles.css och app.js i alla HTML-filer (?v=hash), så att de
//    kan cachas länge i webbläsaren men ändå uppdateras direkt vid nästa deploy.
// Körs automatiskt av "npm run build" (även på Vercel). Manuellt: node scripts/build.mjs

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://www.mamosta.se";
const today = new Date().toISOString().slice(0, 10);

const hash = (file) =>
  createHash("sha256").update(readFileSync(join(root, "public", file))).digest("hex").slice(0, 10);
const CSS = `/styles.css?v=${hash("styles.css")}`;
const JS = `/app.js?v=${hash("app.js")}`;

// Vercel Web Analytics (anonymt, utan cookies). Laddas först när sidan faktiskt visas,
// så att förhandsladdade sidor inte räknas som besök.
const ANALYTICS = `<script>
    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
    (function () {
      function load() {
        var s = document.createElement("script");
        s.defer = true;
        s.src = "/_vercel/insights/script.js";
        document.head.appendChild(s);
      }
      if (document.prerendering) document.addEventListener("prerenderingchange", load, { once: true });
      else load();
    })();
  </script>`;

// Förhandsladdar en intern sida när man håller musen över länken (Chrome/Edge),
// så att sidbyten känns direkta. Andra webbläsare ignorerar detta.
const SPECULATION = `<script type="speculationrules">
  {"prerender": [{"where": {"and": [{"href_matches": "/*"}, {"not": {"href_matches": "/api/*"}}]}, "eagerness": "moderate"}]}
  </script>`;

// Ordningen styr hubbsidan och "Fler guider"
const ORDER = [
  "de-eller-dem",
  "sarskrivning",
  "komma",
  "och-eller-att",
  "var-eller-vart",
  "hem-eller-hemma",
  "ligga-eller-lagga",
  "i-eller-pa",
  "fler-eller-mer",
  "nagon-nagot-nagra",
  "var-eller-varan",
  "sin-eller-hans",
  "stor-eller-liten-bokstav",
  "ihop-eller-isar",
  "enda-eller-anda",
  "an-eller-en",
  "sen-eller-sedan",
  "ska-eller-skall",
  "mig-eller-mej",
  "forkortningar",
  "siffror-och-datum",
  "apostrof",
  "en-eller-ett",
  "kolon-och-semikolon",
];

const esc = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const strip = (html) => html.replace(/<[^>]+>/g, "");

// Engelska guider för den som lär sig svenska (/en/<slug>), med koppling till svensk motsvarighet
const EN_ORDER = [
  "de-or-dem",
  "en-or-ett",
  "swedish-word-order",
  "var-or-vart",
  "hem-or-hemma",
  "ligga-or-lagga",
  "i-or-pa",
  "sen-or-sedan",
  "swedish-compound-words",
  "sin-or-hans",
  "nagon-nagot-nagra",
  "fler-or-mer",
  "swedish-capital-letters",
];
const enGuides = EN_ORDER.map((slug) => {
  const raw = readFileSync(join(root, "content/en-guides", `${slug}.html`), "utf8");
  const m = raw.match(/^<!--\s*([\s\S]*?)\s*-->\s*([\s\S]*)$/);
  if (!m) throw new Error(`Saknar metadata i en-guides/${slug}.html`);
  return { slug, ...JSON.parse(m[1]), body: m[2].trim() };
});
const enFor = (svSlug) => enGuides.find((g) => g.sv === svSlug);

// Arabiska guider (/ar/<slug>), med koppling till svensk och engelsk motsvarighet ("sv", "en")
const AR_ORDER = ["de-or-dem", "en-or-ett", "swedish-word-order", "var-or-vart", "i-or-pa", "ligga-or-lagga"];
const arGuides = AR_ORDER.map((slug) => {
  const raw = readFileSync(join(root, "content/ar-guides", `${slug}.html`), "utf8");
  const m = raw.match(/^<!--\s*([\s\S]*?)\s*-->\s*([\s\S]*)$/);
  if (!m) throw new Error(`Saknar metadata i ar-guides/${slug}.html`);
  return { slug, ...JSON.parse(m[1]), body: m[2].trim() };
});

// hreflang-länkar mellan språkversionerna av samma guide
function langAlternates({ sv, en, ar }) {
  const list = [sv && ["sv", `/guider/${sv}`], en && ["en", `/en/${en}`], ar && ["ar", `/ar/${ar}`]].filter(Boolean);
  return list.length > 1 ? list : [];
}

const guides = ORDER.map((slug) => {
  const raw = readFileSync(join(root, "content/guider", `${slug}.html`), "utf8");
  const m = raw.match(/^<!--\s*([\s\S]*?)\s*-->\s*([\s\S]*)$/);
  if (!m) throw new Error(`Saknar metadata i ${slug}.html`);
  return { slug, ...JSON.parse(m[1]), body: m[2].trim() };
});

function page({ title, description, path, ogType = "article", jsonLd, main, mainClass = "wrap prose", script = "", skipTo = "#content", alternates = [] }) {
  const url = SITE + path;
  return `<!doctype html>
<html lang="sv">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${url}">${alternates
    .map(([hl, href]) => `
  <link rel="alternate" hreflang="${hl}" href="${SITE}${href}">`)
    .join("")}
  <meta name="color-scheme" content="light dark">
  <meta name="theme-color" content="#f7f6f2" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#161716" media="(prefers-color-scheme: dark)">
  <meta property="og:type" content="${ogType}">
  <meta property="og:locale" content="sv_SE">
  <meta property="og:site_name" content="Mamosta">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${SITE}/og-image.png">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="stylesheet" href="${CSS}">
  ${SPECULATION}
  ${ANALYTICS}
  <script type="application/ld+json">
${JSON.stringify(jsonLd, null, 2)}
  </script>${script}
</head>
<body>
  <a class="skip-link" href="${skipTo}">${skipTo === "#text" ? "Hoppa till textfältet" : "Hoppa till innehållet"}</a>

  <header class="site-header">
    <div class="wrap">
      <a class="logo" href="/" aria-label="Mamosta, startsida">Mamosta</a>
      <nav aria-label="Huvudmeny">
        <a href="/">Rätta text</a>
        <a href="/guider"${path.startsWith("/guider") ? ' aria-current="page"' : ""}>Guider</a>
      </nav>
    </div>
  </header>

  <main id="content" class="${mainClass}">
${main}
  </main>

  <footer class="site-footer">
    <div class="wrap">
      <p>© Mamosta · <a href="/guider">Guider</a> · <a href="/integritet">Integritet</a> · Inga cookies</p>
    </div>
  </footer>
</body>
</html>
`;
}

const breadcrumb = (items) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, path], i) => ({
    "@type": "ListItem",
    position: i + 1,
    name,
    item: SITE + path,
  })),
});

const cta = `
    <aside class="cta">
      <p><strong>Osäker på din egen text?</strong> Klistra in den så rättar Mamosta stavning, grammatik och särskrivningar – och förklarar varför.</p>
      <a class="btn btn-primary" href="/">Rätta din text</a>
    </aside>`;

mkdirSync(join(root, "public/guider"), { recursive: true });

for (const g of guides) {
  const path = `/guider/${g.slug}`;
  const others = guides
    .filter((o) => o.slug !== g.slug)
    .map((o) => `        <li><a href="/guider/${o.slug}">${esc(o.h1)}</a></li>`)
    .join("\n");

  const main = `    <nav class="crumbs" aria-label="Brödsmulor"><a href="/">Mamosta</a> <span aria-hidden="true">/</span> <a href="/guider">Guider</a></nav>
    <article>
      <h1>${esc(g.h1)}</h1>
      <div class="answer">
        <p class="answer-label">Kort svar</p>
        <p>${g.short}</p>
      </div>
${g.body
  .split("\n")
  .map((l) => (l ? "      " + l : l))
  .join("\n")}
    </article>
${cta}
    <section class="more" aria-labelledby="more-title">
      <h2 id="more-title">Fler guider</h2>
      <ul>
${others}
      </ul>
    </section>`;

  const alternates = langAlternates({
    sv: g.slug,
    en: enFor(g.slug)?.slug,
    ar: arGuides.find((a) => a.sv === g.slug)?.slug,
  });
  const html = page({
    title: `${g.title} | Mamosta`,
    description: g.description,
    path,
    alternates,
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Article",
          headline: g.title,
          description: g.description,
          inLanguage: "sv",
          url: SITE + path,
          dateModified: today,
          author: { "@type": "Organization", name: "Mamosta", url: SITE + "/" },
          publisher: { "@type": "Organization", name: "Mamosta", url: SITE + "/" },
        },
        breadcrumb([["Mamosta", "/"], ["Guider", "/guider"], [g.h1, path]]),
      ],
    },
    main,
  });
  writeFileSync(join(root, "public/guider", `${g.slug}.html`), html);
}

// Hubbsida
const cards = guides
  .map(
    (g) => `      <li>
        <a href="/guider/${g.slug}">${esc(g.h1)}</a>
        <p>${esc(strip(g.short))}</p>
      </li>`
  )
  .join("\n");

writeFileSync(
  join(root, "public/guider/index.html"),
  page({
    title: "Språkguider – vanliga fel i svenska | Mamosta",
    description:
      "Korta guider om de vanligaste felen i svenska: de eller dem, särskrivning, komma, och eller att, var eller vart, i eller på, ligga eller lägga och mer. Med knep och övningar.",
    path: "/guider",
    ogType: "website",
    alternates: [["sv", "/guider"], ["en", "/en/guides"], ["ar", "/ar/guides"]],
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "CollectionPage",
          name: "Språkguider",
          inLanguage: "sv",
          url: SITE + "/guider",
          hasPart: guides.map((g) => ({ "@type": "Article", headline: g.title, url: `${SITE}/guider/${g.slug}` })),
        },
        breadcrumb([["Mamosta", "/"], ["Guider", "/guider"]]),
      ],
    },
    main: `    <h1>Språkguider</h1>
    <p class="lead">Korta svar på de vanligaste frågorna om svensk stavning och grammatik – med knep som gör det lätt att komma ihåg.</p>
    <ul class="guide-list">
${cards}
    </ul>
${cta}`,
  })
);

// Sidor för olika användningar (personligt brev, CV …) – med rättningsverktyget inbyggt
const USE_ORDER = ["personligt-brev", "cv", "uppsats", "mejl"];
const useCases = USE_ORDER.map((slug) => {
  const raw = readFileSync(join(root, "content/ratta", `${slug}.html`), "utf8");
  const m = raw.match(/^<!--\s*([\s\S]*?)\s*-->\s*([\s\S]*)$/);
  if (!m) throw new Error(`Saknar metadata i ratta/${slug}.html`);
  return { slug, ...JSON.parse(m[1]), body: m[2].trim() };
});

// Verktyget hämtas från startsidan, så att det alltid är samma formulär och resultatvy
const indexHtml = readFileSync(join(root, "public/index.html"), "utf8");
const toolStart = indexHtml.indexOf('    <form id="form"');
const toolEnd = indexHtml.indexOf("</p>", indexHtml.indexOf('<p id="status"')) + "</p>".length;
if (toolStart < 0 || toolEnd < toolStart) throw new Error("Hittar inte verktyget i public/index.html");
const tool = indexHtml.slice(toolStart, toolEnd);

mkdirSync(join(root, "public/ratta"), { recursive: true });
for (const u of useCases) {
  const path = `/ratta/${u.slug}`;
  const others = useCases
    .filter((o) => o.slug !== u.slug)
    .map((o) => `        <li><a href="/ratta/${o.slug}">${esc(o.name)}</a></li>`)
    .join("\n");
  const exampleBtn = '<button id="example" type="button" class="link-btn">';
  if (!tool.includes(exampleBtn)) throw new Error("Hittar inte exempelknappen i verktyget");
  const localTool = u.example
    ? tool.replace(exampleBtn, `<button id="example" type="button" class="link-btn" data-example="${esc(u.example)}">`)
    : tool;
  const main = `    <section class="intro">
      <h1>${esc(u.h1)}</h1>
      <p class="lead">${esc(u.lead)}</p>
    </section>

${localTool}

    <article class="prose usecase">
${u.body
  .split("\n")
  .map((l) => (l ? "      " + l : l))
  .join("\n")}

      <section class="more" aria-labelledby="more-title">
        <h2 id="more-title">Rätta andra texter</h2>
        <ul>
${others}
        </ul>
      </section>
    </article>`;

  writeFileSync(
    join(root, "public/ratta", `${u.slug}.html`),
    page({
      title: u.title,
      description: u.description,
      path,
      ogType: "website",
      mainClass: "wrap",
      skipTo: "#text",
      script: `\n  <script src="${JS}" defer></script>`,
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "WebPage",
            name: u.title,
            url: SITE + path,
            inLanguage: "sv",
            description: u.description,
            isPartOf: { "@id": `${SITE}/#site` },
          },
          breadcrumb([["Mamosta", "/"], [u.name, path]]),
        ],
      },
      main,
    })
  );
}

// Engelska och arabiska sidor (/en, /ar) med verktyget inbyggt och översatt gränssnitt
const TOOL_TEXTS = {
  en: [
    ["Text att korrigera", "Swedish text to check"],
    ["Klistra in din text här…", "Paste your Swedish text here…"],
    ["Prova med en exempeltext", "Try an example text"],
    ["för att korrigera</span>", "to check</span>"],
    ["0 ord · 0 / 5 000 tecken", "0 words · 0 / 5,000 characters"],
    ['<span class="label">Korrigera</span>', '<span class="label">Check text</span>'],
    [">Rensa</button>", ">Clear</button>"],
    ["Din text sparas inte.", "Your text is not stored."],
    [">Resultat</h2>", ">Result</h2>"],
    ['aria-label="Visa"', 'aria-label="View"'],
    [">Korrigerad text</button>", ">Corrected text</button>"],
    [">Ändringar</button>", ">Changes</button>"],
    [">Kopiera</button>", ">Copy</button>"],
    ["<del>Överstruket</del> är borttaget, <ins>markerat</ins> är tillagt. Klicka på en ändring för att ångra den.",
     "<del>Struck through</del> is removed, <ins>highlighted</ins> is added. Click a change to undo it."],
    [">Vad ändrades?</h3>", ">What changed?</h3>"],
    ["<span>Förklaringar på</span>", "<span>Explanations in</span>"],
    ['<option value="sv">Svenska</option>', '<option value="sv">Swedish</option>'],
    ['<option value="sv-enkel">Enkel svenska</option>', '<option value="sv-enkel">Simple Swedish</option>'],
  ],
  ar: [
    ["Text att korrigera", "النص السويدي المراد تصحيحه"],
    ["Klistra in din text här…", "الصق نصك السويدي هنا…"],
    ["Prova med en exempeltext", "جرّب نصاً تجريبياً"],
    ["för att korrigera</span>", "للتصحيح</span>"],
    ["0 ord · 0 / 5 000 tecken", "0 كلمة · 0 / 5000 حرف"],
    ['<span class="label">Korrigera</span>', '<span class="label">صحّح النص</span>'],
    [">Rensa</button>", ">مسح</button>"],
    ["Din text sparas inte.", "نصك لا يُحفظ."],
    [">Resultat</h2>", ">النتيجة</h2>"],
    ['aria-label="Visa"', 'aria-label="عرض"'],
    [">Korrigerad text</button>", ">النص المصحّح</button>"],
    [">Ändringar</button>", ">التغييرات</button>"],
    [">Kopiera</button>", ">نسخ</button>"],
    ["<del>Överstruket</del> är borttaget, <ins>markerat</ins> är tillagt. Klicka på en ändring för att ångra den.",
     "<del>المشطوب</del> محذوف، و<ins>المظلّل</ins> مُضاف. اضغط على أي تغيير للتراجع عنه."],
    [">Vad ändrades?</h3>", ">ماذا تغيّر؟</h3>"],
    ["<span>Förklaringar på</span>", "<span>الشرح بـ</span>"],
    ['<option value="sv">Svenska</option>', '<option value="sv">السويدية</option>'],
    ['<option value="sv-enkel">Enkel svenska</option>', '<option value="sv-enkel">سويدية مبسّطة</option>'],
  ],
};

for (const lang of ["en", "ar"]) {
  const raw = readFileSync(join(root, "content/lang", `${lang}.html`), "utf8");
  const m = raw.match(/^<!--\s*([\s\S]*?)\s*-->\s*([\s\S]*)$/);
  if (!m) throw new Error(`Saknar metadata i lang/${lang}.html`);
  const L = JSON.parse(m[1]);
  const body = m[2].trim();
  const path = `/${lang}`;

  let localTool = tool;
  for (const [from, to] of TOOL_TEXTS[lang]) {
    if (!localTool.includes(from)) throw new Error(`Hittar inte "${from}" i verktyget (${lang})`);
    localTool = localTool.split(from).join(to);
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        name: L.h1,
        url: SITE + path,
        inLanguage: lang,
        description: L.description,
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "All",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "SEK" },
        isPartOf: { "@id": `${SITE}/#site` },
      },
      {
        "@type": "FAQPage",
        inLanguage: lang,
        mainEntity: L.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
      },
    ],
  };

  const faq = L.faq
    .map(([q, a]) => `      <details>\n        <summary>${esc(q)}</summary>\n        <p>${esc(a)}</p>\n      </details>`)
    .join("\n");
  const nav = L.navLinks
    .map(([href, label, hl]) => `        <a href="${href}" hreflang="${hl}" lang="${hl}">${label}</a>`)
    .join("\n");

  const html = `<!doctype html>
<html lang="${lang}" dir="${L.dir}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(L.title)}</title>
  <meta name="description" content="${esc(L.description)}">
  <link rel="canonical" href="${SITE}${path}">
  <link rel="alternate" hreflang="sv" href="${SITE}/">
  <link rel="alternate" hreflang="en" href="${SITE}/en">
  <link rel="alternate" hreflang="ar" href="${SITE}/ar">
  <link rel="alternate" hreflang="x-default" href="${SITE}/">
  <meta name="color-scheme" content="light dark">
  <meta name="theme-color" content="#f7f6f2" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#161716" media="(prefers-color-scheme: dark)">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="${L.ogLocale}">
  <meta property="og:site_name" content="Mamosta">
  <meta property="og:title" content="${esc(L.title)}">
  <meta property="og:description" content="${esc(L.description)}">
  <meta property="og:url" content="${SITE}${path}">
  <meta property="og:image" content="${SITE}/og-image.png">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="stylesheet" href="${CSS}">
  ${SPECULATION}
  ${ANALYTICS}
  <script type="application/ld+json">
${JSON.stringify(jsonLd, null, 2)}
  </script>
  <script src="${JS}" defer></script>
</head>
<body>
  <a class="skip-link" href="#text">${esc(L.skip)}</a>

  <header class="site-header">
    <div class="wrap">
      <a class="logo" href="${path}" aria-label="Mamosta">Mamosta</a>
      <nav aria-label="${esc(L.nav)}">
${nav}
      </nav>
    </div>
  </header>

  <main class="wrap">
    <section class="intro">
      <h1>${esc(L.h1)}</h1>
      <p class="lead">${esc(L.lead)}</p>
    </section>

${localTool}

    <section class="about">
${body
  .split("\n")
  .map((l) => (l ? "      " + l : l))
  .join("\n")}
    </section>

    <section class="faq" aria-labelledby="faq-title">
      <h2 id="faq-title">${esc(L.faqTitle)}</h2>
${faq}
    </section>
  </main>

  <footer class="site-footer">
    <div class="wrap">
      <p>${L.footer}</p>
    </div>
  </footer>
</body>
</html>
`;
  writeFileSync(join(root, "public", `${lang}.html`), html);
}

// Guider på engelska och arabiska (för den som lär sig svenska) och deras hubbsidor
const GUIDE_LANGS = {
  en: {
    guides: enGuides,
    dir: "ltr",
    ogLocale: "en_GB",
    skip: "Skip to content",
    logoLabel: "Mamosta, Swedish grammar checker",
    navLabel: "Main menu",
    navCheck: "Check text",
    navGuides: "Guides",
    crumbsLabel: "Breadcrumbs",
    shortLabel: "Short answer",
    moreTitle: "More guides",
    footer: `© Mamosta · <a href="/en">Swedish grammar checker</a> · <a href="/en/guides">Guides</a> · No cookies`,
    cta: `
    <aside class="cta">
      <p><strong>Check your own Swedish text.</strong> Paste it into Mamosta and get spelling and grammar corrected – with every change explained in English. Free, no sign-up.</p>
      <a class="btn btn-primary" href="/en">Check your Swedish text</a>
    </aside>`,
    hub: {
      title: "Common Swedish grammar mistakes – guides for learners | Mamosta",
      description:
        "Short English guides to the most common Swedish grammar mistakes: de or dem, en or ett, word order, var or vart, i or på, ligga or lägga and more. With tricks, examples and exercises.",
      h1: "Common Swedish grammar mistakes",
      lead: "Short guides in English for people learning Swedish – with simple rules, tricks that are easy to remember, and exercises.",
      extra: `<p>More guides: <a href="/guider" hreflang="sv" lang="sv">Språkguider</a> (in Swedish) · <a href="/ar/guides" hreflang="ar" lang="ar" dir="rtl">أدلة بالعربية</a> (in Arabic)</p>`,
    },
  },
  ar: {
    guides: arGuides,
    dir: "rtl",
    ogLocale: "ar_AR",
    skip: "انتقل إلى المحتوى",
    logoLabel: "Mamosta، مدقق اللغة السويدية",
    navLabel: "القائمة الرئيسية",
    navCheck: "تصحيح النص",
    navGuides: "الأدلة",
    crumbsLabel: "مسار التنقل",
    shortLabel: "الجواب المختصر",
    moreTitle: "أدلة أخرى",
    footer: `© Mamosta · <a href="/ar">مدقق اللغة السويدية</a> · <a href="/ar/guides">الأدلة</a> · بدون cookies`,
    cta: `
    <aside class="cta">
      <p><strong>صحّح نصك السويدي.</strong> الصق نصك في Mamosta واحصل على تصحيح الإملاء والقواعد، مع شرح بالعربية لكل تغيير. مجاني وبدون تسجيل.</p>
      <a class="btn btn-primary" href="/ar">صحّح نصك السويدي</a>
    </aside>`,
    hub: {
      title: "أخطاء شائعة في اللغة السويدية – أدلة بالعربية | Mamosta",
      description:
        "أدلة قصيرة بالعربية عن أكثر الأخطاء شيوعاً في اللغة السويدية: de أو dem، وen أو ett، وترتيب الكلمات، وvar أو vart، وi أو på، وligga أو lägga. مع أمثلة وتمارين.",
      h1: "أخطاء شائعة في اللغة السويدية",
      lead: "أدلة قصيرة بالعربية لمن يتعلّم السويدية، فيها القاعدة ونصائح سهلة التذكّر وتمارين.",
      extra: `<p>أدلة أخرى: <a href="/en/guides" hreflang="en" lang="en" dir="ltr">Guides in English</a> (بالإنجليزية) · <a href="/guider" hreflang="sv" lang="sv" dir="ltr">Språkguider</a> (بالسويدية)</p>`,
    },
  },
};

function langPage(lang, { title, description, path, jsonLd, main, alternates = [] }) {
  const L = GUIDE_LANGS[lang];
  return `<!doctype html>
<html lang="${lang}" dir="${L.dir}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${SITE}${path}">${alternates
    .map(([hl, href]) => `\n  <link rel="alternate" hreflang="${hl}" href="${SITE}${href}">`)
    .join("")}
  <meta name="color-scheme" content="light dark">
  <meta name="theme-color" content="#f7f6f2" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#161716" media="(prefers-color-scheme: dark)">
  <meta property="og:type" content="article">
  <meta property="og:locale" content="${L.ogLocale}">
  <meta property="og:site_name" content="Mamosta">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${SITE}${path}">
  <meta property="og:image" content="${SITE}/og-image.png">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="stylesheet" href="${CSS}">
  ${SPECULATION}
  ${ANALYTICS}
  <script type="application/ld+json">
${JSON.stringify(jsonLd, null, 2)}
  </script>
</head>
<body>
  <a class="skip-link" href="#content">${esc(L.skip)}</a>

  <header class="site-header">
    <div class="wrap">
      <a class="logo" href="/${lang}" aria-label="${esc(L.logoLabel)}">Mamosta</a>
      <nav aria-label="${esc(L.navLabel)}">
        <a href="/${lang}">${L.navCheck}</a>
        <a href="/${lang}/guides"${path.startsWith(`/${lang}/guides`) ? ' aria-current="page"' : ""}>${L.navGuides}</a>
        <a href="/" hreflang="sv" lang="sv">Svenska</a>
      </nav>
    </div>
  </header>

  <main id="content" class="wrap prose">
${main}
  </main>

  <footer class="site-footer">
    <div class="wrap">
      <p>${L.footer}</p>
    </div>
  </footer>
</body>
</html>
`;
}

for (const [lang, L] of Object.entries(GUIDE_LANGS)) {
  mkdirSync(join(root, "public", lang), { recursive: true });

  for (const g of L.guides) {
    const path = `/${lang}/${g.slug}`;
    const others = L.guides
      .filter((o) => o.slug !== g.slug)
      .map((o) => `        <li><a href="/${lang}/${o.slug}">${esc(o.h1)}</a></li>`)
      .join("\n");
    const main = `    <nav class="crumbs" aria-label="${esc(L.crumbsLabel)}"><a href="/${lang}">Mamosta</a> <span aria-hidden="true">/</span> <a href="/${lang}/guides">${L.navGuides}</a></nav>
    <article>
      <h1>${esc(g.h1)}</h1>
      <div class="answer">
        <p class="answer-label">${L.shortLabel}</p>
        <p>${g.short}</p>
      </div>
${g.body
  .split("\n")
  .map((l) => (l ? "      " + l : l))
  .join("\n")}
    </article>
${L.cta}
    <section class="more" aria-labelledby="more-title">
      <h2 id="more-title">${L.moreTitle}</h2>
      <ul>
${others}
      </ul>
    </section>`;
    const alternates =
      lang === "en"
        ? langAlternates({ en: g.slug, sv: g.sv, ar: arGuides.find((a) => a.en === g.slug)?.slug })
        : langAlternates({ ar: g.slug, sv: g.sv, en: g.en });
    writeFileSync(
      join(root, "public", lang, `${g.slug}.html`),
      langPage(lang, {
        title: `${g.title} | Mamosta`,
        description: g.description,
        path,
        alternates,
        jsonLd: {
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Article",
              headline: g.title,
              description: g.description,
              inLanguage: lang,
              url: SITE + path,
              dateModified: today,
              author: { "@type": "Organization", name: "Mamosta", url: `${SITE}/${lang}` },
              publisher: { "@type": "Organization", name: "Mamosta", url: SITE + "/" },
            },
            breadcrumb([["Mamosta", `/${lang}`], [L.navGuides, `/${lang}/guides`], [g.h1, path]]),
          ],
        },
        main,
      })
    );
  }

  const cards = L.guides
    // Arabiska behåller markeringen, annars hamnar svensk text i fel ordning i höger-till-vänster-text
    .map((g) => `      <li>\n        <a href="/${lang}/${g.slug}">${esc(g.h1)}</a>\n        <p>${L.dir === "rtl" ? g.short : esc(strip(g.short))}</p>\n      </li>`)
    .join("\n");
  writeFileSync(
    join(root, "public", lang, "guides.html"),
    langPage(lang, {
      title: L.hub.title,
      description: L.hub.description,
      path: `/${lang}/guides`,
      alternates: [["sv", "/guider"], ["en", "/en/guides"], ["ar", "/ar/guides"]],
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "CollectionPage",
            name: L.hub.h1,
            inLanguage: lang,
            url: `${SITE}/${lang}/guides`,
            hasPart: L.guides.map((g) => ({ "@type": "Article", headline: g.title, url: `${SITE}/${lang}/${g.slug}` })),
          },
          breadcrumb([["Mamosta", `/${lang}`], [L.navGuides, `/${lang}/guides`]]),
        ],
      },
      main: `    <h1>${esc(L.hub.h1)}</h1>
    <p class="lead">${esc(L.hub.lead)}</p>
    <ul class="guide-list">
${cards}
    </ul>
    ${L.hub.extra}
${L.cta}`,
    })
  );
}

// Sitemap
const urls = [
  "/",
  ...useCases.map((u) => `/ratta/${u.slug}`),
  "/en",
  "/en/guides",
  ...enGuides.map((g) => `/en/${g.slug}`),
  "/ar",
  "/ar/guides",
  ...arGuides.map((g) => `/ar/${g.slug}`),
  "/guider",
  ...guides.map((g) => `/guider/${g.slug}`),
  "/integritet",
];
writeFileSync(
  join(root, "public/sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url>\n    <loc>${SITE}${u}</loc>\n    <lastmod>${today}</lastmod>\n  </url>`).join("\n")}
</urlset>
`
);

// Versionsnummer i de handskrivna sidorna
for (const file of ["index.html", "integritet.html"]) {
  const path = join(root, "public", file);
  const html = readFileSync(path, "utf8")
    .replace(/href="\/styles\.css(\?v=\w+)?"/g, `href="${CSS}"`)
    .replace(/src="\/app\.js(\?v=\w+)?"/g, `src="${JS}"`);
  writeFileSync(path, html);
}

// llms.txt – kort beskrivning av sajten för AI-assistenter och AI-sök
writeFileSync(
  join(root, "public/llms.txt"),
  `# Mamosta

> Mamosta (www.mamosta.se) är en gratis stavningskontroll och grammatikkontroll för svensk text. Användaren klistrar in en text (max 5 000 tecken) och får den rättad – stavfel, särskrivningar, grammatik som de/dem, kommatering och stor/liten bokstav – med en kort förklaring till varje ändring. Förklaringarna finns på svenska, enkel svenska, engelska, arabiska och kurdiska (sorani och kurmanji). Inget konto, inga cookies, och texten sparas inte.

## Verktyg

- [Rätta svensk text](${SITE}/): stavnings- och grammatikkontroll med förklaringar
- [Swedish grammar checker (English)](${SITE}/en): samma verktyg, beskrivet på engelska
- [مدقق اللغة السويدية (العربية)](${SITE}/ar): samma verktyg, beskrivet på arabiska

## Rätta en viss sorts text

${useCases.map((u) => `- [${u.name}](${SITE}/ratta/${u.slug}): ${u.description}`).join("\n")}

## Guides in English (for learners of Swedish)

${enGuides.map((g) => `- [${g.h1}](${SITE}/en/${g.slug}): ${g.description}`).join("\n")}

## أدلة بالعربية (guider på arabiska)

${arGuides.map((g) => `- [${g.h1}](${SITE}/ar/${g.slug}): ${g.description}`).join("\n")}

## Språkguider

${guides.map((g) => `- [${g.h1}](${SITE}/guider/${g.slug}): ${g.description}`).join("\n")}

## Övrigt

- [Integritet](${SITE}/integritet): hur texten hanteras (sparas inte, inga cookies)
`
);

// Samma versionsnummer till 404-sidan (pages/404.tsx)
writeFileSync(join(root, "lib/assets.json"), JSON.stringify({ css: CSS, js: JS }, null, 2) + "\n");

console.log(`Byggde ${guides.length} guider, hubbsida och sitemap.xml (${CSS}, ${JS})`);
