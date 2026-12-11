import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs/promises";
import path from "node:path";
const BASE=(process.env.SITE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const OUT=process.env.AUDIT_OUTPUT||"liquid-glass-report";
await fs.mkdir(OUT,{recursive:true});
const checks=[],failures=[],warnings=[],screenshots=[];
function check(name,ok,details){const x={name,passed:Boolean(ok),details:details||""};checks.push(x);if(!x.passed)failures.push(x)}
const homeIds=["top","menuBtn","navLinks","themeToggle","work","buglab","bugCounter","bugEmoji","bugType","bugTitle","bugText","bugSeverity","bugCause","bugButton","catQuote","catButton","arcade","gameRound","gameTitle","gameDesc","gameMeter","gameScore","gameStatus","gameLog","gameOptions","gameFeedback","gameNext","terminal","shellOutput","shellForm","shellInput","fieldnotes","approach","lab","toolkit","year"];
const postsRes=await fetch(BASE+"/posts/index.json");
if(!postsRes.ok)throw new Error("posts/index.json HTTP "+postsRes.status);
const posts=await postsRes.json();if(!Array.isArray(posts)||!posts.length)throw new Error("Empty journal index");
const routes=[
{key:"home",path:"/",title:"KernelGhost",ids:homeIds},
{key:"szh",path:"/szh.html",title:"SZH",ids:["archGrid","bootNext","bootReset","consoleForm","consoleInput","bootTimeline"]},
{key:"blog",path:"/blog.html",title:"Journal",ids:["postSearch","postGrid","resultCount"]},
{key:"article",path:"/post.html?slug="+encodeURIComponent(posts[0].slug),title:"KernelGhost",ids:["postTitle","articleContent"]},
{key:"account",path:"/account.html",title:"Account",ids:["githubSignIn","googleSignIn","authStatus","accountNav"]},
{key:"author",path:"/write.html",title:"Author Studio",ids:["title","excerpt","category","tags","body","preview","copyBody","openPublisher"]}
];
const viewports=[{name:"mobile",width:390,height:844,isMobile:true,hasTouch:true},{name:"desktop",width:1440,height:900,isMobile:false,hasTouch:false},{name:"wide",width:1920,height:1080,isMobile:false,hasTouch:false}];
const themes=["light","dark"],browser=await chromium.launch({headless:true});
async function openRoute(context,route,viewport,theme){
 const page=await context.newPage(),consoleErrors=[],pageErrors=[],badAssets=[],failed=[];
 page.on("console",m=>{if(m.type()==="error")consoleErrors.push(m.text())});
 page.on("pageerror",e=>pageErrors.push(String(e)));
 page.on("requestfailed",r=>failed.push({url:r.url(),error:r.failure()?.errorText||"unknown"}));
 page.on("response",r=>{if(r.status()>=400&&["document","script","stylesheet","image","font"].includes(r.request().resourceType()))badAssets.push({url:r.url(),status:r.status()})});
 await page.addInitScript(t=>{try{localStorage.setItem("kg-theme",t)}catch(_){}},theme);
 const response=await page.goto(BASE+route.path,{waitUntil:"domcontentloaded",timeout:60000});
 await page.waitForLoadState("networkidle",{timeout:20000}).catch(()=>{});
 await page.waitForTimeout(220);
 check(route.key+" HTTP",Boolean(response&&response.ok()),response?String(response.status()):"no response");
 const title=await page.title();check(route.key+" title",title.toLowerCase().includes(route.title.toLowerCase()),title);
 const actualTheme=await page.locator("html").getAttribute("data-theme");check(route.key+" "+theme+" theme",actualTheme===theme,"data-theme="+actualTheme);
 const missing=await page.evaluate(ids=>ids.filter(x=>!document.getElementById(x)),route.ids);
 check(route.key+" original DOM IDs",missing.length===0,missing.length?"missing "+missing.join(", "):route.ids.length+" present");
 await page.waitForFunction(()=>window.KGMotionRuntime&&window.KGMotionRuntime.status!=="loading",{timeout:20000}).catch(()=>{});
 const engine=await page.evaluate(()=>({api:!!window.KGLiquidGlass,canvas:!!document.querySelector("#kg-liquid-lightfield"),filter:!!document.querySelector("#kg-liquid-svg-defs feDisplacementMap"),surfaces:document.querySelectorAll(".lg-surface").length,aurora:window.KGLiquidGlass?.aurora?.()}));
 check(route.key+" CSS aurora without full-page canvas",engine.api&&!engine.canvas&&engine.filter&&engine.surfaces>0&&engine.aurora==="css",JSON.stringify(engine));
 const motionRuntime=await page.evaluate(()=>({status:window.KGMotionRuntime?.status,motionVersion:window.KGMotionRuntime?.motionVersion,lenisVersion:window.KGMotionRuntime?.lenisVersion}));
 check(route.key+" pinned Motion and Lenis imports",motionRuntime.status==="ready"&&motionRuntime.motionVersion==="15.0.2"&&motionRuntime.lenisVersion==="1.3.30",JSON.stringify(motionRuntime));
 const assets=await page.evaluate(()=>({css:[...document.querySelectorAll('link[rel="stylesheet"]')].find(e=>e.href.includes("glass.css"))?.href||"",glass:[...document.scripts].find(e=>e.src.includes("liquid-glass.js"))?.src||"",motion:[...document.scripts].find(e=>e.src.includes("liquid-motion.js"))?.src||"",icon:document.querySelector('link[rel="icon"]')?.href||""}));
 check(route.key+" cache-busted visual assets",assets.css.includes("lg-2026-12-11-05")&&assets.glass.includes("lg-2026-12-11-03")&&assets.motion.includes("motion-2026-12-11-02")&&assets.icon.includes("lg-2026-12-11-02"),JSON.stringify(assets));
 if(route.key==="home"){
  const heading=await page.evaluate(()=>{
   const el=document.querySelector(".hero h1 .line2");if(!el)return null;
   const style=getComputedStyle(el),r=el.getBoundingClientRect();
   return {text:el.textContent.trim(),display:style.display,width:Math.round(r.width),height:Math.round(r.height),
    backgroundImage:style.backgroundImage,backgroundClip:style.backgroundClip,
    webkitBackgroundClip:style.webkitBackgroundClip,filter:style.filter};
  });
  check(route.key+" hero gradient headline paints as text",
   Boolean(heading&&heading.text==="the surface."&&heading.width>100&&heading.height>30&&
    heading.display==="inline-block"&&heading.backgroundImage.includes("gradient")&&
    (heading.webkitBackgroundClip==="text"||heading.backgroundClip==="text")&&heading.filter==="none"),
   JSON.stringify(heading));
  const art=await page.evaluate(()=>{
   const photo=document.querySelector(".hero-photo.profile-photo"),caption=document.querySelector(".hero-caption"),chip=document.querySelector(".orbit-chip");
   if(!photo||!caption||!chip)return null;
   const box=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom}};
   const p=box(photo),c=box(caption),o=box(chip);
   const overlaps=(a,b)=>a.right>b.left+3&&b.right>a.left+3&&a.bottom>b.top+3&&b.bottom>a.top+3;
   return {photoCaption:overlaps(p,c),photoChip:overlaps(p,o),captionChip:overlaps(c,o)};
  });
  check(route.key+" hero labels do not overlap",Boolean(art&&!art.photoCaption&&!art.photoChip&&!art.captionChip),JSON.stringify(art));
 }
 if(route.key==="szh"){
  const atmosphere=await page.evaluate(()=>getComputedStyle(document.body,"::before").backgroundImage);
  check("SZH ambient backdrop has layered gradients",atmosphere.includes("radial-gradient")&&atmosphere.includes("linear-gradient"),atmosphere.slice(0,260));

  const toolbar=await page.evaluate(()=>{
   const header=document.querySelector("header.topbar"),inner=document.querySelector(".topbar-inner"),nav=document.querySelector(".top-links");
   const box=e=>{if(!e)return null;const r=e.getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),width:Math.round(r.width),height:Math.round(r.height)}};
   return {header:box(header),inner:box(inner),nav:box(nav),height:header?Math.round(header.getBoundingClientRect().height):0,
    links:nav?.querySelectorAll(":scope > a[data-lg-primary]").length||0,
    inlineCta:!!nav?.querySelector(":scope > a.lg-nav-inline-cta"),more:!!nav?.querySelector(".lg-nav-more"),
    indicator:!!nav?.querySelector(".lg-nav-indicator")};
  });
  check("SZH toolbar stays compact and single-layer",toolbar.height>=60&&toolbar.height<=92&&!toolbar.indicator,JSON.stringify(toolbar));
  if(!viewport.isMobile&&viewport.width>=1120)check("SZH desktop shows full nav without More",toolbar.links===7&&toolbar.inlineCta&&!toolbar.more,JSON.stringify(toolbar));
 }
 if(route.key==="account"){
  const accountLayout=await page.evaluate(()=>{
   const grid=document.querySelector(".account-grid"),footerLink=document.querySelector(".blog-footer a");
   return {tracks:grid?getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length:0,
    footerLinkWhiteSpace:footerLink?getComputedStyle(footerLink).whiteSpace:null,
    footerDisplay:document.querySelector(".blog-footer .wrap")?getComputedStyle(document.querySelector(".blog-footer .wrap")).display:null};
  });
  check("Account uses one content column",accountLayout.tracks===1,JSON.stringify(accountLayout));
  check("Account footer link does not wrap",accountLayout.footerLinkWhiteSpace==="nowrap"&&accountLayout.footerDisplay==="flex",JSON.stringify(accountLayout));
 }
 if(!viewport.isMobile){
  const subtitle=await page.locator(".brand small").evaluate(el=>getComputedStyle(el).display).catch(()=>null);
  if(subtitle!==null)check(route.key+" brand subtitle is stacked",subtitle==="block","display="+subtitle);
 }
 if(route.key==="home"&&viewport.name==="desktop"&&theme==="dark"){
  const perf=await frameBudgetTest(page);
  check("Home idle animation scheduler sleeps",perf.idleFrameRequests<=4,JSON.stringify(perf));
  check("Home scroll/hover p95 frame budget",perf.frameSamples>=80&&perf.p95FrameMs<=50,JSON.stringify(perf));
 }
 const box=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,header:document.querySelector("header.nav,header.topbar")?.getBoundingClientRect().height||0,brand:document.querySelector(".brand-mark")?.getBoundingClientRect().toJSON()||null,avatar:!!(document.querySelector(".brand-mark img")?.complete&&document.querySelector(".brand-mark img")?.naturalWidth>0),links:document.querySelectorAll("nav a").length}));
 check(route.key+" no horizontal overflow",box.scroll<=box.width+1,"viewport="+box.width+", scroll="+box.scroll);
 check(route.key+" logo remains bounded",!!box.brand&&box.brand.width>=32&&box.brand.width<=44&&box.brand.height>=32&&box.brand.height<=44,box.brand?Math.round(box.brand.width)+"x"+Math.round(box.brand.height):"missing");
 check(route.key+" avatar decoded",box.avatar,"brand image");
 check(route.key+" links retained",box.links>=3,"anchor count="+box.links);
 if(viewport.isMobile)check(route.key+" compact phone header",box.header>=48&&box.header<=100,"height="+box.header);
 const broken=await page.evaluate(async()=>{const imgs=[...document.images];imgs.forEach(i=>i.loading="eager");await Promise.race([Promise.all(imgs.map(i=>i.decode().catch(()=>null))),new Promise(r=>setTimeout(r,9000))]);return imgs.filter(i=>i.getAttribute("src")&&(!i.complete||i.naturalWidth===0)).map(i=>i.getAttribute("src"))});
 check(route.key+" images decoded",broken.length===0,broken.join(" | ")||"all images decoded");
 const axe=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]).analyze();
 const axeDetails=axe.violations.map(v=>({id:v.id,impact:v.impact,help:v.help,nodes:v.nodes.slice(0,6).map(n=>({target:n.target,summary:(n.failureSummary||"").slice(0,220)}))}));
 check(route.key+" WCAG 2.2 AA",axe.violations.length===0,axe.violations.map(v=>v.id+" ("+v.impact+") "+v.help).join(" | ")||"zero axe violations");
 if(axeDetails.length)warnings.push({kind:"axe",route:route.key,viewport:viewport.name,theme,violations:axeDetails});
 const revealDiagnostic=await page.evaluate(async()=>{
  const scroller=document.scrollingElement||document.documentElement;
  const doc=document.documentElement,oldBehavior=doc.style.scrollBehavior;
  doc.style.setProperty("scroll-behavior","auto","important");
  const step=Math.max(320,Math.floor(innerHeight*.65));
  let y=0,visited=0,maxScrollObserved=0;
  // Use the actual root scrolling element. body.scrollHeight may include the
  // fixed pseudo-element paint area and exceed the scrollable range by pixels.
  const maxRootScroll=()=>Math.max(0,scroller.scrollHeight-innerHeight);
  while(y<maxRootScroll()){
    scroller.scrollTop=y;
    window.scrollTo({top:y,left:0,behavior:"instant"});
    await new Promise(resolve=>setTimeout(resolve,70));
    maxScrollObserved=Math.max(maxScrollObserved,window.scrollY,scroller.scrollTop);
    y+=step;visited++;
  }
  let maxExpected=maxRootScroll();
  // Settle exactly at the root scroll maximum and re-read it after layout.
  for(let settle=0;settle<5;settle++){
    maxExpected=maxRootScroll();
    scroller.scrollTop=maxExpected;
    window.scrollTo({top:maxExpected,left:0,behavior:"instant"});
    await new Promise(resolve=>setTimeout(resolve,70));
    maxScrollObserved=Math.max(maxScrollObserved,window.scrollY,scroller.scrollTop);
  }
  maxExpected=maxRootScroll();
  maxScrollObserved=Math.max(maxScrollObserved,window.scrollY,scroller.scrollTop);
  const reachedBottom=maxScrollObserved>=maxExpected-3;
  scroller.scrollTop=0;document.body.scrollTop=0;window.scrollTo({top:0,left:0,behavior:"instant"});
  doc.style.scrollBehavior=oldBehavior;
  await new Promise(resolve=>setTimeout(resolve,950));
  const nodes=[...document.querySelectorAll(".reveal")];
  const hidden=nodes.filter(el=>Number.parseFloat(getComputedStyle(el).opacity)<.92);
  return {
    total:nodes.length,
    revealed:nodes.filter(el=>el.classList.contains("lg-revealed")&&el.classList.contains("visible")).length,
    scrollPositionsVisited:visited,
    maxScrollObserved,maxExpected,reachedBottom,
    finalScrollTop:window.scrollY,
    hidden:hidden.slice(0,8).map(el=>({className:typeof el.className==="string"?el.className:"",opacity:getComputedStyle(el).opacity,top:Math.round(el.getBoundingClientRect().top)}))
  };
 });
 check(route.key+" scroll reveals resolve",revealDiagnostic.hidden.length===0,JSON.stringify(revealDiagnostic));
 check(route.key+" screenshot scroll reaches bottom",revealDiagnostic.reachedBottom,JSON.stringify({maxScrollObserved:revealDiagnostic.maxScrollObserved,maxExpected:revealDiagnostic.maxExpected,visited:revealDiagnostic.scrollPositionsVisited}));
 const shot=route.key+"-"+viewport.name+"-"+theme+".png";
 await page.screenshot({path:path.join(OUT,shot),fullPage:true,animations:"disabled",timeout:60000});screenshots.push(shot);
 return {page,consoleErrors,pageErrors,badAssets,failed};
}
async function frameBudgetTest(page){
 return page.evaluate(async()=>{
  const previousRaf=window.requestAnimationFrame,nativeRaf=previousRaf.bind(window);
  let appFrameRequests=0;
  window.requestAnimationFrame=callback=>{appFrameRequests++;return nativeRaf(callback)};
  const doc=document.documentElement,scroller=document.scrollingElement||doc;
  const oldScrollBehavior=doc.style.scrollBehavior;
  doc.style.setProperty("scroll-behavior","auto","important");
  await new Promise(resolve=>setTimeout(resolve,650));
  const idleFrameRequests=appFrameRequests;
  const intervals=[];
  let sampling=true,last=0;
  const sample=now=>{
    if(!sampling)return;
    if(last)intervals.push(now-last);
    last=now;
    nativeRaf(sample);
  };
  nativeRaf(sample);
  const maxScroll=Math.max(0,scroller.scrollHeight-innerHeight);
  // Scroll phase: update at a fixed input cadence while measuring actual
  // display-frame intervals independently.
  const scrollStart=performance.now();
  while(performance.now()-scrollStart<1800){
    const progress=Math.min(1,(performance.now()-scrollStart)/1800);
    window.scrollTo(0,maxScroll*(progress<.5?progress*2:2-progress*2));
    await new Promise(resolve=>setTimeout(resolve,35));
  }
  // Hover phase: move over real glass cards without changing scroll position.
  const targets=[...document.querySelectorAll(".project,.gallery-tile,.cap,.stack-card,.arch-card,.component,.build-step")].slice(0,4);
  const hoverStart=performance.now();
  let hoverIndex=0;
  while(performance.now()-hoverStart<1800&&targets.length){
    const target=targets[hoverIndex++%targets.length],rect=target.getBoundingClientRect();
    target.dispatchEvent(new PointerEvent("pointermove",{
      bubbles:true,cancelable:true,clientX:rect.left+rect.width*.55,
      clientY:rect.top+rect.height*.48,pointerType:"mouse",isPrimary:true
    }));
    await new Promise(resolve=>setTimeout(resolve,35));
  }
  targets.forEach(target=>target.dispatchEvent(new PointerEvent("pointerleave",{bubbles:false,pointerType:"mouse"})));
  window.scrollTo(0,0);
  doc.style.scrollBehavior=oldScrollBehavior;
  await new Promise(resolve=>setTimeout(resolve,250));
  sampling=false;
  window.requestAnimationFrame=previousRaf;
  const sorted=intervals.slice().sort((a,b)=>a-b);
  const p95=sorted.length?sorted[Math.min(sorted.length-1,Math.floor((sorted.length-1)*.95))]:Infinity;
  return {
    idleFrameRequests,frameSamples:intervals.length,
    p95FrameMs:Number(p95.toFixed(2)),
    maxFrameMs:Number((sorted.at(-1)||0).toFixed(2)),
    framesOver50ms:intervals.filter(x=>x>50).length
  };
 });
}
async function homeTests(page,viewport){
 const bug=await page.locator("#bugType").innerText();await page.locator("#bugButton").click();
 check("Bug Lab updates",await page.locator("#bugType").innerText().then(v=>v!==bug),"incident refreshed");
 const quote=await page.locator("#catQuote").innerText();await page.locator("#catButton").click();
 check("Chief Debugging Officer responds",await page.locator("#catQuote").innerText().then(v=>v!==quote),"cat quote updated");
 await page.locator("#gameOptions button").first().click();
 check("Debugging Dojo diagnosis",!(await page.locator("#gameNext").isDisabled()),"next enabled");
 const roundBefore=await page.locator("#gameRound").innerText();await page.locator("#gameNext").click();
 check("Debugging Dojo advances",await page.locator("#gameRound").innerText().then(v=>v!==roundBefore),"next round rendered");
 await page.locator("#shellInput").fill("help");await page.locator("#shellForm").evaluate(f=>f.requestSubmit());
 check("Interactive Terminal help",await page.locator("#shellOutput").innerText().then(v=>v.toLowerCase().includes("available commands")),"help result shown");
 const before=await page.locator("html").getAttribute("data-theme");await page.locator("#themeToggle").click();await page.waitForTimeout(850);
 const after=await page.locator("html").getAttribute("data-theme");check("Theme toggle",before!==after,before+" → "+after);
 const nav=page.locator("#navLinks");
 if(viewport.isMobile){await page.locator("#menuBtn").click();check("Mobile navigation drawer",await nav.evaluate(e=>e.classList.contains("open")),"drawer opened");await page.waitForTimeout(650);
  check("Mobile drawer spring settled",await nav.evaluate(e=>Number.parseFloat(getComputedStyle(e).getPropertyValue("--lg-drawer-scale"))>=.995),"spring scale="+await nav.evaluate(e=>getComputedStyle(e).getPropertyValue("--lg-drawer-scale")))}
 const more=page.locator("#navLinks .lg-nav-more-button");if(await more.getAttribute("aria-expanded")!=="true")await more.click();
 check("More popover opens",await page.locator("#navLinks .lg-nav-more-panel").evaluate(e=>!e.hidden),"secondary links visible");
 await page.waitForTimeout(650);
 check("More popover spring settled",await page.locator("#navLinks .lg-nav-more-panel").evaluate(e=>Number.parseFloat(getComputedStyle(e).getPropertyValue("--lg-panel-scale"))>=.995),"spring scale="+await page.locator("#navLinks .lg-nav-more-panel").evaluate(e=>getComputedStyle(e).getPropertyValue("--lg-panel-scale")));
 check("More preserves secondary links",await page.locator("#navLinks [data-lg-secondary]").count()>=4,"secondary anchor count");
 if(await more.getAttribute("aria-expanded")==="true")await more.click();if(viewport.isMobile)await page.locator("#menuBtn").click();
 await page.emulateMedia({reducedMotion:"reduce"});await page.waitForTimeout(350);
 const reduced=await page.evaluate(()=>({enabled:window.KGLiquidGlass?.reducedMotion?.(),lenisActive:!!window.KGMotionRuntime?.lenis,scrollBehavior:getComputedStyle(document.documentElement).scrollBehavior}));
 check("Reduced motion disables Lenis and smooth scrolling",reduced.enabled&&!reduced.lenisActive&&reduced.scrollBehavior!=="smooth",JSON.stringify(reduced));
 const beforeReducedTheme=await page.locator("html").getAttribute("data-theme");await page.locator("#themeToggle").click();await page.waitForTimeout(180);
 const afterReducedTheme=await page.locator("html").getAttribute("data-theme");
 check("Theme toggle remains functional with reduced motion",beforeReducedTheme!==afterReducedTheme&&!await page.locator("html").evaluate(e=>e.classList.contains("kg-view-transition")),"theme changed without view-transition animation");
}
async function szhTests(page){
 const second=page.locator("#archGrid .arch-card").nth(1);await second.click();
 check("SZH architecture selection",await second.evaluate(e=>e.classList.contains("active")),"second layer selected");
 const prior=await page.locator("#bootCount").innerText();await page.locator("#bootNext").click();
 check("SZH boot trace",await page.locator("#bootCount").innerText().then(v=>v!==prior),"step advanced");
 await page.locator("#consoleInput").fill("help");await page.locator("#consoleForm").evaluate(f=>f.requestSubmit());
 check("SZH source console",await page.locator("#consoleOutput").innerText().then(v=>v.toLowerCase().includes("help")),"command handled");
}
async function blogTests(page){
 const total=await page.locator(".glass-post").count();await page.locator('.blog-filter[data-filter="systems"]').click();
 const filtered=await page.locator(".glass-post").count();check("Blog category filter",filtered>0&&filtered<=total,"systems posts="+filtered);
 await page.locator('.blog-filter[data-filter="all"]').click();await page.locator("#postSearch").fill("Ubuntu");
 check("Blog search",await page.locator(".glass-post").count()>0,"Ubuntu posts found");
}
async function authorTests(page){
 await page.locator("#title").fill("Liquid Glass preview test");await page.locator("#excerpt").fill("Draft preview only.");
 await page.locator("#body").fill("## Spring preview\n\nThis is a **local draft**.");
 check("Author Studio live preview",await page.locator("#preview").innerText().then(v=>v.includes("Spring preview")&&v.includes("local draft")),"Markdown rendered");
}
async function accountTests(page){
 check("GitHub sign-in button",await page.locator("#githubSignIn").count()===1,"present");
 check("Google sign-in button",await page.locator("#googleSignIn").count()===1,"present");
 const text=await page.locator("#authStatus").innerText();
 check("Account configuration disclosed",text.includes("Setup required")||text.includes("Not signed in"),text);
}
for(const viewport of viewports){
 for(const theme of themes){
  const context=await browser.newContext({viewport:{width:viewport.width,height:viewport.height},deviceScaleFactor:1,isMobile:viewport.isMobile,hasTouch:viewport.hasTouch,colorScheme:theme,reducedMotion:"no-preference",serviceWorkers:"block"});
  for(const route of routes){
   const state=await openRoute(context,route,viewport,theme);
   if(viewport.name==="mobile"&&theme==="light"){
    if(route.key==="home")await homeTests(state.page,viewport);
    if(route.key==="szh")await szhTests(state.page);
    if(route.key==="blog")await blogTests(state.page);
    if(route.key==="author")await authorTests(state.page);
    if(route.key==="account")await accountTests(state.page);
    if(route.key==="article")check("Article body rendered",await state.page.locator("#articleContent").innerText().then(v=>v.length>80),"article body present");
   }
   check(route.key+" no console errors",state.consoleErrors.length===0,state.consoleErrors.slice(0,6).join(" | ")||"none");
   check(route.key+" no uncaught exceptions",state.pageErrors.length===0,state.pageErrors.join(" | ")||"none");
   check(route.key+" no failed asset responses",state.badAssets.length===0,JSON.stringify(state.badAssets.slice(0,8)));
   if(state.failed.length)warnings.push({kind:"request-failed",route:route.key,viewport:viewport.name,theme,items:state.failed.slice(0,12)});
   await state.page.close();
  }
  await context.close();
 }
}
await browser.close();
const summary={generatedAt:new Date().toISOString(),baseUrl:BASE,totalChecks:checks.length,passed:checks.filter(x=>x.passed).length,failed:failures.length,screenshots:screenshots.length,checks,warnings,failures};
await fs.writeFile(path.join(OUT,"liquid-glass-report.json"),JSON.stringify(summary,null,2),"utf8");
await fs.writeFile(path.join(OUT,"liquid-glass-summary.md"),
"# Liquid Glass verification\n\n- Checks: "+summary.totalChecks+"\n- Passed: "+summary.passed+"\n- Failed: "+summary.failed+"\n- Screenshots: "+screenshots.length+
"\n- axe-core WCAG 2.2 AA: 6 routes × 2 viewports × 2 themes\n\n## Failures\n\n"+
(failures.length?failures.map(x=>"- **"+x.name+"** — "+x.details).join("\n"):"None")+"\n\n## Warnings\n\n"+
(warnings.length?warnings.map(x=>"- "+JSON.stringify(x)).join("\n"):"None")+"\n","utf8");
console.log(JSON.stringify({checks:summary.totalChecks,passed:summary.passed,failed:summary.failed,screenshots:screenshots.length,warnings:warnings.length},null,2));
if(failures.length)process.exitCode=1;
