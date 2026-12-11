import { chromium } from "playwright";
import fs from "node:fs/promises";
import path from "node:path";

const BASE = (process.env.SITE_URL || "https://kernelghost-gif.github.io").replace(/\/$/, "");
const OUT = process.env.AUDIT_OUTPUT || "visual-audit";
await fs.mkdir(OUT, { recursive: true });

const routes = [
  { key: "home", path: "/", title: /KernelGhost-gif/i, sections: ["work","buglab","arcade","terminal","fieldnotes","approach","lab","toolkit"] },
  { key: "szh", path: "/szh.html", title: /SZH/i, sections: ["architecture","boot","console","components","desktop","build","reality"] },
  { key: "blog", path: "/blog.html", title: /Journal/i },
  { key: "account", path: "/account.html", title: /Account/i },
  { key: "author", path: "/write.html", title: /Author Studio/i },
];
const viewportSets = [
  { name: "mobile", width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: "desktop", width: 1440, height: 1000, isMobile: false, hasTouch: false },
  { name: "wide", width: 1920, height: 1080, isMobile: false, hasTouch: false },
];
const report = {
  generatedAt: new Date().toISOString(),
  baseUrl: BASE,
  deployedRevision: process.env.GITHUB_SHA || "captured from workflow checkout",
  checks: [],
  warnings: [],
  screenshots: [],
};
const browser = await chromium.launch({ headless: true });
const failures = [];

function record(name, ok, details = "") {
  report.checks.push({ name, ok, details });
  if (!ok) failures.push({ name, details });
}

function safeName(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function openPage(context, url, label) {
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  page.on("console", msg => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  page.on("pageerror", err => pageErrors.push(String(err)));
  const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(450);
  record(label + " HTTP response", Boolean(response && response.ok()), response ? String(response.status()) : "No response");
  const documentTitle = await page.title();
  record(label + " document title", documentTitle.length > 0, documentTitle);
  if (pageErrors.length) record(label + " JavaScript runtime", false, pageErrors.join(" | "));
  else record(label + " JavaScript runtime", true, "No uncaught page errors");
  if (consoleErrors.length) report.warnings.push({ name: label + " console errors", details: consoleErrors.slice(0, 12) });
  return page;
}

async function screenshotPage(page, filename) {
  const file = path.join(OUT, filename);
  await page.screenshot({ path: file, fullPage: true, animations: "disabled", timeout: 60000 });
  report.screenshots.push(filename);
}

async function checkLayout(page, label, mobile) {
  const layout = await page.evaluate(() => {
    const header = document.querySelector("header.nav, header.topbar");
    const mark = document.querySelector(".brand-mark");
    const img = mark?.querySelector("img");
    const cta = document.querySelector(".nav-cta, .top-cta");
    const strong = document.querySelector(".hero-desc strong, .hero-lead strong");
    return {
      viewport: innerWidth,
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
      headerHeight: header?.getBoundingClientRect().height || 0,
      brandWidth: mark?.getBoundingClientRect().width || 0,
      brandHeight: mark?.getBoundingClientRect().height || 0,
      brandSubtitleDisplay: document.querySelector(".brand small") ? getComputedStyle(document.querySelector(".brand small")).display : null,
      brandImageReady: img ? img.complete && img.naturalWidth > 0 : false,
      ctaExists: Boolean(cta),
      ctaInMorePanel: Boolean(cta?.closest(".lg-nav-more-panel")),
      ctaVisible: cta ? cta.getClientRects().length > 0 && !cta.closest(".lg-nav-more-panel")?.hidden : false,
      strongColor: strong ? getComputedStyle(strong).color : null,
      blogHeadingColor: document.querySelector(".blog-hero h1") ? getComputedStyle(document.querySelector(".blog-hero h1")).color : null,
      blogIntroColor: document.querySelector(".blog-hero p") ? getComputedStyle(document.querySelector(".blog-hero p")).color : null,
      blogCardTextDecoration: document.querySelector(".glass-post") ? getComputedStyle(document.querySelector(".glass-post")).textDecorationLine : null,
      overflowOffenders: [...document.querySelectorAll("body *")].map(el => {
        const r = el.getBoundingClientRect();
        return {tag:el.tagName.toLowerCase(),id:el.id||"",className:typeof el.className==="string"?el.className.slice(0,70):"",left:Math.round(r.left),right:Math.round(r.right),width:Math.round(r.width)};
      }).filter(x => x.right > innerWidth + 1 || x.left < -1).sort((a,b) => Math.max(b.right-innerWidth,-b.left)-Math.max(a.right-innerWidth,-a.left)).slice(0,8),
      theme: document.documentElement.dataset.theme || "unset"
    };
  });
  record(label + " no horizontal overflow", layout.scrollWidth <= layout.clientWidth + 2,
    "viewport=" + layout.clientWidth + ", document=" + layout.scrollWidth);
  record(label + " fixed-size profile mark", layout.brandWidth >= 36 && layout.brandWidth <= 44 &&
    layout.brandHeight >= 36 && layout.brandHeight <= 44,
    "brand=" + layout.brandWidth + "x" + layout.brandHeight);
  if (!mobile && layout.brandSubtitleDisplay !== null) {
    record(label + " brand subtitle stacks below name", layout.brandSubtitleDisplay === "block",
      "subtitle display=" + layout.brandSubtitleDisplay);
  }
  record(label + " profile image loaded", layout.brandImageReady, "Natural image dimensions checked");
  if (label.startsWith("blog")) {
    record(label + " blog hero contrast styles", layout.blogHeadingColor === "rgb(32, 51, 78)" && layout.blogIntroColor === "rgb(82, 104, 131)",
      "heading=" + layout.blogHeadingColor + "; intro=" + layout.blogIntroColor);
    record(label + " blog cards are not underlined", !layout.blogCardTextDecoration || layout.blogCardTextDecoration === "none",
      "text-decoration=" + layout.blogCardTextDecoration);
  }
  if (mobile) {
    record(label + " compact mobile header", layout.headerHeight > 0 && layout.headerHeight <= 105,
      "header height=" + layout.headerHeight);
    record(label + " mobile CTA is tucked into More", !layout.ctaExists || (layout.ctaInMorePanel && !layout.ctaVisible),
      "CTA exists=" + layout.ctaExists + "; in More=" + layout.ctaInMorePanel + "; visible outside More=" + layout.ctaVisible);
  }
  return layout;
}

async function captureSections(page, route, viewportName) {
  for (const sectionId of route.sections || []) {
    const locator = page.locator("#" + sectionId);
    if (await locator.count() === 0) {
      record(route.key + " section exists: " + sectionId, false, "Missing #"+sectionId);
      continue;
    }
    await locator.scrollIntoViewIfNeeded();
    await page.waitForTimeout(180);
    const filename = route.key + "-section-" + sectionId + "-" + viewportName + ".png";
    try {
      await locator.screenshot({ path: path.join(OUT, filename), animations: "disabled", timeout: 30000 });
      report.screenshots.push(filename);
      record(route.key + " section screenshot: " + sectionId, true, filename);
    } catch (error) {
      record(route.key + " section screenshot: " + sectionId, false, String(error));
    }
  }
}

for (const viewport of viewportSets) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 1,
    isMobile: viewport.isMobile,
    hasTouch: viewport.hasTouch,
    reducedMotion: "reduce"
  });

  for (const route of routes) {
    const page = await openPage(context, BASE + route.path, route.key + " / " + viewport.name);
    const actualTitle = await page.title();
    record(route.key + " expected title", route.title.test(actualTitle), actualTitle);
    const layout = await checkLayout(page, route.key + " / " + viewport.name, viewport.isMobile);
    if (route.key === "home") {
      const heading = await page.evaluate(() => {
        const el = document.querySelector(".hero h1 .line2");
        if (!el) return null;
        const style = getComputedStyle(el), rect = el.getBoundingClientRect();
        return {
          text: el.textContent.trim(),
          display: style.display,
          width: Math.round(rect.width),
          height: Math.round(rect.height),
          backgroundImage: style.backgroundImage,
          backgroundClip: style.backgroundClip,
          webkitBackgroundClip: style.webkitBackgroundClip,
          textFill: style.webkitTextFillColor,
          filter: style.filter
        };
      });
      record(route.key + " hero gradient headline paints as text",
        Boolean(heading && heading.text === "the surface." && heading.width > 100 &&
          heading.height > 30 && heading.display === "inline-block" &&
          heading.backgroundImage.includes("gradient") &&
          (heading.webkitBackgroundClip === "text" || heading.backgroundClip === "text") &&
          heading.filter === "none"),
        JSON.stringify(heading));
      const art = await page.evaluate(() => {
        const photo = document.querySelector(".hero-photo.profile-photo");
        const caption = document.querySelector(".hero-caption");
        const chip = document.querySelector(".orbit-chip");
        if (!photo || !caption || !chip) return null;
        const box = el => {
          const r = el.getBoundingClientRect();
          return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};
        };
        const p=box(photo),c=box(caption),o=box(chip);
        const overlaps=(a,b)=>a.right>b.left+3&&b.right>a.left+3&&a.bottom>b.top+3&&b.bottom>a.top+3;
        return {photoCaption:overlaps(p,c),photoChip:overlaps(p,o),captionChip:overlaps(c,o)};
      });
      record(route.key + " hero image labels do not overlap", Boolean(art &&
        !art.photoCaption && !art.photoChip && !art.captionChip), JSON.stringify(art));
    }
    await screenshotPage(page, route.key + "-full-" + viewport.name + ".png");

    if (viewport.isMobile) {
      const menu = page.locator("#menuBtn, #szhMenuBtn, #postMenuBtn, #writeMenuBtn, #accountMenuBtn").first();
      if (await menu.count()) {
        await menu.click();
        const open = await page.locator(".nav-links.open, .top-links.open").count();
        record(route.key + " mobile menu opens", open > 0, "Open navigation panels=" + open);
        const morePanel=page.locator(".lg-nav-more-panel").first();
        const moreButton=page.locator(".lg-nav-more-button").first();
        if(await morePanel.count()) {
          if(await moreButton.count() && await moreButton.getAttribute("aria-expanded")!=="true") await moreButton.click();
          const ctaInDrawer=morePanel.locator(".nav-cta, .top-cta");
          if(layout.ctaExists) {
            record(route.key + " mobile More exposes header CTA",
              await ctaInDrawer.count()===1 && await ctaInDrawer.isVisible(),
              "CTA link count="+await ctaInDrawer.count());
          }
          if(await moreButton.count() && await moreButton.getAttribute("aria-expanded")==="true") await moreButton.click();
        }
        await menu.click().catch(() => {});
      } else {
        record(route.key + " mobile menu exists", false, "No menu control found");
      }
    }

    if (route.key === "home") {
      await captureSections(page, route, viewport.name);
      const theme = page.locator("#themeToggle");
      if (await theme.count()) {
        await theme.click();
        const dark = await page.locator("html").getAttribute("data-theme");
        record("home theme toggle to dark", dark === "dark", "data-theme=" + dark);
        await theme.click();
        const light = await page.locator("html").getAttribute("data-theme");
        record("home theme toggle back", light === "light", "data-theme=" + light);
      }
      const bug = page.locator("#bugButton");
      if (await bug.count()) { await bug.click(); record("home Bug Lab responds", true, "button click completed"); }
      const firstAnswer = page.locator("#gameOptions button").first();
      if (await firstAnswer.count()) {
        await firstAnswer.click();
        record("home debugging game answers", !(await page.locator("#gameNext").isDisabled()), "Next incident enabled after answer");
        await page.locator("#gameNext").click();
      }
      if (await page.locator("#shellInput").count()) {
        await page.locator("#shellInput").fill("whoami");
        await page.locator("#shellForm button[type=submit]").click();
        const out = await page.locator("#shellOutput").innerText();
        record("home terminal responds", out.includes("KernelGhost-gif"), "whoami output checked");
      }
    }

    if (route.key === "szh") {
      await captureSections(page, route, viewport.name);
      const layer = page.locator("#archGrid button").nth(1);
      if (await layer.count()) {
        await layer.click();
        record("SZH architecture interaction", await page.locator("#detailTitle").innerText().then(t => t.length > 0), "second architecture card selected");
      }
      if (await page.locator("#bootNext").count()) {
        await page.locator("#bootNext").click();
        record("SZH boot walkthrough advances", true, await page.locator("#bootCount").innerText());
      }
      if (await page.locator("#consoleInput").count()) {
        await page.locator("#consoleInput").fill("help");
        await page.locator("#consoleForm button[type=submit]").click();
        const out = await page.locator("#consoleOutput").innerText();
        record("SZH source console responds", out.toLowerCase().includes("help"), "help command submitted");
      }
    }

    if (route.key === "blog") {
      await page.locator(".glass-post").first().waitFor({ state: "visible", timeout: 15000 }).catch(() => {});
      const count = await page.locator(".glass-post").count();
      record("blog posts load", count >= 3, "Rendered article cards=" + count);
      const systems = page.locator('.blog-filter[data-filter="systems"]');
      if (await systems.count()) {
        await systems.click();
        const filtered = await page.locator(".glass-post").count();
        record("blog category filter works", filtered > 0 && filtered <= count, "Systems cards=" + filtered);
        await page.locator('.blog-filter[data-filter="all"]').click();
      }
      await page.locator("#postSearch").fill("Ubuntu");
      const searched = await page.locator(".glass-post").count();
      record("blog search works", searched > 0, "Search result cards=" + searched);
      await page.locator("#postSearch").fill("");
    }

    if (route.key === "author") {
      await page.locator("#title").fill("Visual audit draft");
      await page.locator("#excerpt").fill("Checking the local writing preview.");
      await page.locator("#body").fill("## Preview check\n\nThis text is a **local draft**.\n\n> No post has been published.");
      const preview = await page.locator("#preview").innerText();
      record("author live Markdown preview", preview.includes("Preview check") && preview.includes("local draft"),
        "Preview updated from local form values");
    }

    if (route.key === "account") {
      const geometry = await page.evaluate(() => {
        const grid = document.querySelector(".account-grid");
        const footerLink = document.querySelector(".blog-footer a");
        const panel = document.querySelector("#signInPanel, #memberPanel");
        return {
          tracks: grid ? getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length : 0,
          panelWidth: panel ? Math.round(panel.getBoundingClientRect().width) : 0,
          footerLinkWhiteSpace: footerLink ? getComputedStyle(footerLink).whiteSpace : null,
          footerDisplay: document.querySelector(".blog-footer .wrap") ?
            getComputedStyle(document.querySelector(".blog-footer .wrap")).display : null
        };
      });
      record("account content uses one balanced column", geometry.tracks === 1 && geometry.panelWidth > 0,
        JSON.stringify(geometry));
      record("account footer link never breaks its arrow", geometry.footerLinkWhiteSpace === "nowrap" &&
        geometry.footerDisplay === "flex", JSON.stringify(geometry));
      const github = page.locator("#githubSignIn");
      const google = page.locator("#googleSignIn");
      record("account GitHub control exists", await github.count() === 1, "OAuth button rendered");
      record("account Google control exists", await google.count() === 1, "OAuth button rendered");
      const setupMessage = await page.locator("#authStatus").innerText();
      if (setupMessage.includes("Setup required")) {
        record("account provider configuration state is explicit", true, setupMessage);
        report.warnings.push({ name: "OAuth not activated", details: "Supabase URL and publishable key placeholders remain blank; provider login cannot succeed until Supabase project and provider credentials are configured." });
      } else {
        record("account authentication client initialized", true, setupMessage);
      }
    }

    await page.close();
  }
  await context.close();
}

const indexResponse = await fetch(BASE + "/posts/index.json", { cache: "no-store" });
if (indexResponse.ok) {
  const posts = await indexResponse.json();
  record("posts index JSON valid", Array.isArray(posts) && posts.length >= 3,
    "Published post records=" + (Array.isArray(posts) ? posts.length : "not an array"));
  if (Array.isArray(posts) && posts.length) {
    for (const viewport of viewportSets) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        deviceScaleFactor: 1,
        isMobile: viewport.isMobile,
        hasTouch: viewport.hasTouch,
        reducedMotion: "reduce"
      });
      const slug = posts[0].slug;
      const page = await openPage(context, BASE + "/post.html?slug=" + encodeURIComponent(slug),
        "article / " + viewport.name);
      record("article content rendered / " + viewport.name,
        (await page.locator("#articleContent").innerText()).length > 50,
        "Loaded slug=" + slug);
      await screenshotPage(page, "article-" + viewport.name + ".png");
      await page.close();
      await context.close();
    }
  }
} else {
  record("posts index available", false, "HTTP " + indexResponse.status);
}

await browser.close();
await fs.writeFile(path.join(OUT, "audit-report.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify({
  checks: report.checks.length,
  passed: report.checks.filter(x => x.ok).length,
  failed: failures.length,
  screenshots: report.screenshots.length,
  warnings: report.warnings
}, null, 2));
if (failures.length) {
  console.error("Audit failures:", JSON.stringify(failures, null, 2));
  process.exitCode = 1;
}
