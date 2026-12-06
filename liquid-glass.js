(() => {
  "use strict";
  const root=document.documentElement, body=document.body;
  if(!body||window.__KG_LIQUID_GLASS__) return;
  window.__KG_LIQUID_GLASS__=true;
  const reducedMotion=window.matchMedia("(prefers-reduced-motion: reduce)");
  const coarsePointer=window.matchMedia("(pointer: coarse)").matches;
  const canHover=window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const smoothstep=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
  const activeSprings=new Set();
  let frameHandle=0,previousFrame=0,fieldRenderer=null,pageVisible=!document.hidden;
  let ambientMotion=!reducedMotion.matches,currentTheme=root.dataset.theme==="dark"?"dark":"light";

  class Spring {
    constructor(value,options={}) {
      this.value=value;this.target=value;this.velocity=options.velocity||0;
      this.stiffness=options.stiffness??250;this.damping=options.damping??25;
      this.mass=options.mass??1;this.epsilon=options.epsilon??.001;
      this.velocityEpsilon=options.velocityEpsilon??.008;
      this.onUpdate=options.onUpdate||(()=>{});this.active=false;
    }
    set(target,initialVelocity) {
      this.target=target;
      if(initialVelocity!==undefined)this.velocity=initialVelocity;
      if(Math.abs(this.value-this.target)<this.epsilon&&Math.abs(this.velocity)<this.velocityEpsilon){
        this.value=this.target;this.velocity=0;this.active=false;activeSprings.delete(this);this.onUpdate(this.value,this.velocity);return;
      }
      this.active=true;activeSprings.add(this);requestFrame();
    }
    step(dt) {
      const displacement=this.value-this.target;
      const acceleration=(-this.stiffness*displacement-this.damping*this.velocity)/this.mass;
      this.velocity+=acceleration*dt;this.value+=this.velocity*dt;
      if(Math.abs(this.value-this.target)<this.epsilon&&Math.abs(this.velocity)<this.velocityEpsilon){
        this.value=this.target;this.velocity=0;this.active=false;activeSprings.delete(this);
      }
      this.onUpdate(this.value,this.velocity);
    }
  }
  function requestFrame(){if(!frameHandle&&pageVisible)frameHandle=requestAnimationFrame(tick)}
  function tick(timestamp){
    frameHandle=0;
    const dt=previousFrame?clamp((timestamp-previousFrame)/1000,.001,.032):1/60;
    previousFrame=timestamp;
    for(const spring of [...activeSprings])spring.step(dt);
    if(fieldRenderer&&pageVisible&&ambientMotion)fieldRenderer.draw(timestamp/1000);
    if(activeSprings.size||(fieldRenderer&&pageVisible&&ambientMotion))requestFrame();
  }
  function setAmbientMotion(enabled){
    ambientMotion=enabled&&!reducedMotion.matches;
    if(fieldRenderer&&pageVisible){if(ambientMotion)requestFrame();else fieldRenderer.draw(0)}
  }
  document.addEventListener("visibilitychange",()=>{
    pageVisible=!document.hidden;
    if(pageVisible){previousFrame=0;if(activeSprings.size||(fieldRenderer&&ambientMotion))requestFrame();else if(fieldRenderer)fieldRenderer.draw(0)}
    else if(frameHandle){cancelAnimationFrame(frameHandle);frameHandle=0;previousFrame=0}
  });
  reducedMotion.addEventListener?.("change",event=>{
    setAmbientMotion(!event.matches);
    if(event.matches){
      for(const spring of [...activeSprings]){spring.value=spring.target;spring.velocity=0;spring.active=false;activeSprings.delete(spring);spring.onUpdate(spring.value,0)}
      document.querySelectorAll(".lg-tilt").forEach(el=>{el.style.setProperty("--lg-rx","0deg");el.style.setProperty("--lg-ry","0deg");el.style.setProperty("--lg-lift","0px")});
    }
  });

  function createLightfield(){
    if(document.getElementById("kg-liquid-lightfield"))return null;
    let canvas=document.createElement("canvas");canvas.id="kg-liquid-lightfield";
    canvas.setAttribute("aria-hidden","true");canvas.setAttribute("role","presentation");body.prepend(canvas);
    let width=1,height=1,dpr=1;
    const pointerX=new Spring(.48,{stiffness:32,damping:14}),pointerY=new Spring(.34,{stiffness:32,damping:14});
    const themeValue=new Spring(currentTheme==="dark"?1:0,{stiffness:18,damping:12});
    const renderer={gl:null,draw(){}};
    function resize(){
      dpr=Math.min(window.devicePixelRatio||1,1.5);width=Math.max(1,innerWidth);height=Math.max(1,innerHeight);
      canvas.width=Math.floor(width*dpr);canvas.height=Math.floor(height*dpr);
      if(renderer.gl)renderer.gl.viewport(0,0,canvas.width,canvas.height);
      if(!ambientMotion)renderer.draw(0);
    }
    window.addEventListener("resize",resize,{passive:true});
    window.addEventListener("pointermove",event=>{
      if(coarsePointer||reducedMotion.matches)return;
      pointerX.set(event.clientX/Math.max(1,innerWidth));pointerY.set(event.clientY/Math.max(1,innerHeight));
    },{passive:true});
    new MutationObserver(()=>{
      const value=root.dataset.theme==="dark"?1:0;
      if(reducedMotion.matches){themeValue.value=value;themeValue.target=value;themeValue.velocity=0;activeSprings.delete(themeValue);renderer.draw(0)}
      else themeValue.set(value);
    }).observe(root,{attributes:true,attributeFilter:["data-theme"]});

    const gl=canvas.getContext("webgl2",{alpha:true,antialias:false,depth:false,stencil:false,powerPreference:"low-power"});
    renderer.gl=gl;
    if(gl){
      const vertex="#version 300 es\n"+
        "in vec2 a_position;\n"+
        "out vec2 v_uv;\n"+
        "void main(){v_uv=a_position*0.5+0.5;gl_Position=vec4(a_position,0.0,1.0);}";
      const fragment="#version 300 es\n"+
        "precision highp float;\n"+
        "in vec2 v_uv;out vec4 outColor;\n"+
        "uniform vec2 u_resolution;uniform vec2 u_pointer;\n"+
        "uniform float u_time;uniform float u_dark;uniform float u_motion;\n"+
        "float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}\n"+
        "float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x),mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),f.x),f.y);}\n"+
        "void main(){vec2 uv=v_uv;vec2 a=vec2(uv.x*u_resolution.x/max(1.0,u_resolution.y),uv.y);float t=u_time*.035*u_motion;float n1=noise(a*vec2(2.1,3.0)+vec2(t,-t*.62));float n2=noise(a*vec2(4.5,2.2)+vec2(-t*.7,t*.35));float ra=exp(-pow((uv.y-(.27+.12*sin(uv.x*5.1+t)+(n1-.5)*.12))*5.0,2.0));float rb=exp(-pow((uv.y-(.72+.10*cos(uv.x*4.2-t*.8)+(n2-.5)*.10))*6.0,2.0));float pg=exp(-distance(uv,u_pointer)*3.1);float c=clamp(ra*.45+rb*.32+pow(n1*n2,2.0)*.28,0.0,1.0);vec3 db=vec3(.014,.028,.060);vec3 dc=db+vec3(.11,.25,.52)*(ra*.55)+vec3(.08,.38,.30)*(rb*.55)+vec3(.30,.22,.54)*(c*.28);vec3 lc=vec3(.83,.88,.94)+vec3(.98,.97,.94)*.44+vec3(.37,.59,.80)*(ra*.24)+vec3(.77,.59,.72)*(rb*.18);vec3 col=mix(lc,dc,u_dark);col+=mix(vec3(.26,.34,.44),vec3(.22,.68,.60),u_dark)*pg*.17;col+=c*mix(.035,.075,u_dark);float vig=1.0-smoothstep(.20,1.18,distance(uv,vec2(.5,.53)));float alpha=mix(.62,.86,u_dark)*(.42+.58*vig);outColor=vec4(col,alpha);}";
      function compile(type,source){
        const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){const log=gl.getShaderInfoLog(shader);gl.deleteShader(shader);throw new Error(log||"Shader compilation failed")}
        return shader;
      }
      try{
        const program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);
        if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program)||"Program link failed");
        gl.useProgram(program);const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
        gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
        const position=gl.getAttribLocation(program,"a_position");gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
        const u={resolution:gl.getUniformLocation(program,"u_resolution"),pointer:gl.getUniformLocation(program,"u_pointer"),time:gl.getUniformLocation(program,"u_time"),dark:gl.getUniformLocation(program,"u_dark"),motion:gl.getUniformLocation(program,"u_motion")};
        renderer.draw=seconds=>{
          gl.viewport(0,0,canvas.width,canvas.height);gl.useProgram(program);
          gl.uniform2f(u.resolution,canvas.width,canvas.height);gl.uniform2f(u.pointer,pointerX.value,1-pointerY.value);
          gl.uniform1f(u.time,seconds);gl.uniform1f(u.dark,themeValue.value);gl.uniform1f(u.motion,ambientMotion?1:0);
          gl.drawArrays(gl.TRIANGLES,0,3);
        };
      }catch(error){console.warn("[Liquid Glass] WebGL2 fallback:",error);renderer.gl=null;const fallback=document.createElement("canvas");fallback.id="kg-liquid-lightfield";fallback.setAttribute("aria-hidden","true");fallback.setAttribute("role","presentation");canvas.replaceWith(fallback);canvas=fallback}
    }
    if(!renderer.gl){
      const context=canvas.getContext("2d",{alpha:true});
      renderer.draw=seconds=>{
        if(!context)return;
        context.setTransform(dpr,0,0,dpr,0,0);context.clearRect(0,0,width,height);
        const t=seconds*(ambientMotion ? 0.022 : 0),dark=themeValue.value;
        const base=context.createLinearGradient(0,0,width,height);
        base.addColorStop(0,dark>.5?"#07172b":"#dfe8f1");base.addColorStop(.52,dark>.5?"#111a32":"#eef0f2");base.addColorStop(1,dark>.5?"#071d22":"#e9e2ec");
        context.fillStyle=base;context.fillRect(0,0,width,height);
        const lights=[
          {x:width*(.17+.06*Math.sin(t)),y:height*(.18+.04*Math.cos(t*.8)),r:width*.64,c:dark>.5?"rgba(46,104,177,.32)":"rgba(130,171,211,.55)"},
          {x:width*(.81+.04*Math.cos(t*.7)),y:height*(.32+.07*Math.sin(t*.8)),r:width*.58,c:dark>.5?"rgba(42,133,111,.25)":"rgba(209,173,200,.40)"},
          {x:width*(.56+.05*Math.sin(t*.5)),y:height*(.86+.03*Math.cos(t)),r:width*.66,c:dark>.5?"rgba(100,76,175,.28)":"rgba(158,191,221,.45)"}
        ];
        lights.forEach(light=>{const g=context.createRadialGradient(light.x,light.y,0,light.x,light.y,light.r);g.addColorStop(0,light.c);g.addColorStop(1,"rgba(0,0,0,0)");context.fillStyle=g;context.fillRect(0,0,width,height)});
      };
    }
    resize();
    return {draw:renderer.draw,themeSpring:themeValue,pointerX,pointerY,resize,get webgl(){return Boolean(renderer.gl)}};
  }

  function createDisplacementFilter(){
    if(document.getElementById("kg-liquid-svg-defs"))return;
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.id="kg-liquid-svg-defs";
    svg.setAttribute("aria-hidden","true");svg.setAttribute("focusable","false");
    svg.style.cssText="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
    const c=document.createElement("canvas");c.width=256;c.height=160;const ctx=c.getContext("2d",{willReadFrequently:true});
    const data=ctx.createImageData(c.width,c.height),w=c.width,h=c.height,r=24,hw=w/2-r,hh=h/2-r;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const px=Math.abs(x-w/2)-hw,py=Math.abs(y-h/2)-hh;
      const d=Math.hypot(Math.max(px,0),Math.max(py,0))+Math.min(Math.max(px,py),0)-r;
      const edge=1-smoothstep(-18,18,Math.abs(d)),nx=(x-w/2)/(w/2),ny=(y-h/2)/(h/2),i=(y*w+x)*4;
      data.data[i]=clamp(128+nx*35*edge,0,255);data.data[i+1]=clamp(128+ny*35*edge,0,255);data.data[i+2]=128;data.data[i+3]=255;
    }
    ctx.putImageData(data,0,0);const url=c.toDataURL("image/png");
    const defs=document.createElementNS("http://www.w3.org/2000/svg","defs");
    const filter=document.createElementNS("http://www.w3.org/2000/svg","filter");filter.id="kg-liquid-refraction";
    filter.setAttribute("x","-12%");filter.setAttribute("y","-12%");filter.setAttribute("width","124%");filter.setAttribute("height","124%");filter.setAttribute("color-interpolation-filters","sRGB");
    const image=document.createElementNS("http://www.w3.org/2000/svg","feImage");
    image.setAttribute("href",url);image.setAttributeNS("http://www.w3.org/1999/xlink","xlink:href",url);
    image.setAttribute("x","0");image.setAttribute("y","0");image.setAttribute("width","1");image.setAttribute("height","1");image.setAttribute("preserveAspectRatio","none");image.setAttribute("result","edge-map");
    const displacement=document.createElementNS("http://www.w3.org/2000/svg","feDisplacementMap");
    displacement.setAttribute("in","SourceGraphic");displacement.setAttribute("in2","edge-map");displacement.setAttribute("scale","8");
    displacement.setAttribute("xChannelSelector","R");displacement.setAttribute("yChannelSelector","G");displacement.setAttribute("result","bent-light");
    const color=document.createElementNS("http://www.w3.org/2000/svg","feColorMatrix");
    color.setAttribute("in","bent-light");color.setAttribute("type","matrix");
    color.setAttribute("values","1.025 0 0 0 0.006  0 1 0 0 0  0 0 1.035 0 0.009  0 0 0 1 0");color.setAttribute("result","prismatic-light");
    const blend=document.createElementNS("http://www.w3.org/2000/svg","feBlend");blend.setAttribute("in","SourceGraphic");blend.setAttribute("in2","prismatic-light");blend.setAttribute("mode","screen");
    filter.append(image,displacement,color,blend);defs.append(filter);svg.append(defs);body.append(svg);
  }

  function addOpticalSurface(element,tier){
    if(element.dataset.liquidGlassReady==="true")return;
    element.dataset.liquidGlassReady="true";element.dataset.liquidTier=tier;
    element.classList.add("lg-surface","lg-surface--"+tier);
    const optics=document.createElement("span");optics.className="lg-optics";optics.setAttribute("aria-hidden","true");
    const wash=document.createElement("span");wash.className="lg-optics-wash";optics.append(wash);element.prepend(optics);
    if(getComputedStyle(element).position==="static")element.style.position="relative";
    element.querySelectorAll(":scope > *:not(.lg-optics)").forEach(child=>{
      if(getComputedStyle(child).position==="static")child.style.position="relative";
      if(!child.style.zIndex)child.style.zIndex="1";
    });
    element.style.setProperty("--mx","50%");element.style.setProperty("--my","20%");
  }

  function setupNavIndicator(nav,indicator){
    const links=[...nav.querySelectorAll("[data-lg-primary]")];if(!links.length)return;
    const x=new Spring(0,{stiffness:320,damping:28,mass:.75}),y=new Spring(0,{stiffness:320,damping:28,mass:.75});
    const width=new Spring(0,{stiffness:300,damping:25,mass:.8}),height=new Spring(0,{stiffness:300,damping:25,mass:.8});
    function update(){indicator.style.transform="translate3d("+x.value+"px,"+y.value+"px,0)";indicator.style.width=Math.max(0,width.value)+"px";indicator.style.height=Math.max(0,height.value)+"px";indicator.style.setProperty("--lg-indicator-speed",String(Math.abs(x.velocity)/800))}
    [x,y,width,height].forEach(s=>{const prior=s.onUpdate;s.onUpdate=(v,vel)=>{prior(v,vel);update()}});
    function moveTo(link,instant=false){
      if(!link||!nav.isConnected)return;
      const nr=nav.getBoundingClientRect(),r=link.getBoundingClientRect(),nx=r.left-nr.left-5,ny=r.top-nr.top-4,nw=r.width+10,nh=r.height+8;
      if(instant||reducedMotion.matches){[[x,nx],[y,ny],[width,nw],[height,nh]].forEach(([s,v])=>{s.value=v;s.target=v;s.velocity=0;activeSprings.delete(s)});update()}
      else{x.set(nx,clamp(x.velocity,-900,900));y.set(ny,clamp(y.velocity,-900,900));width.set(nw+Math.min(8,Math.hypot(x.velocity,y.velocity)*.004));height.set(nh)}
      links.forEach(a=>a.classList.toggle("is-current",a===link));
    }
    const current=()=>nav.querySelector(".is-current")||links.find(a=>a.getAttribute("aria-current")==="page")||links[0];
    const path=location.pathname.split("/").filter(Boolean).pop()||"index.html";
    const pageLink=links.find(a=>a.getAttribute("href")===path||a.getAttribute("href")==="/"+path);
    moveTo(pageLink||current(),true);
    if(path==="index.html"||path==="szh.html"){
      const sections=links.map(a=>({a,id:(a.getAttribute("href")||"").replace(/^#/,"")})).filter(x=>x.id&&document.getElementById(x.id));
      if(sections.length){
        const observer=new IntersectionObserver(entries=>{
          const visible=entries.filter(e=>e.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];
          const link=visible&&sections.find(s=>s.id===visible.target.id)?.a;if(link)moveTo(link);
        },{rootMargin:"-22% 0px -58% 0px",threshold:[0,.15,.35,.55]});
        sections.forEach(s=>observer.observe(document.getElementById(s.id)));
      }
    }
    links.forEach(a=>{a.addEventListener("mouseenter",()=>moveTo(a));a.addEventListener("focus",()=>moveTo(a))});
    window.addEventListener("resize",()=>moveTo(current(),true),{passive:true});
    nav.addEventListener("mouseleave",()=>moveTo(current()));
  }

  function enhanceNavigation(nav){
    if(nav.dataset.liquidNav==="true")return;
    const anchors=[...nav.querySelectorAll(":scope > a")];if(!anchors.length)return;
    nav.dataset.liquidNav="true";const path=location.pathname.split("/").filter(Boolean).pop()||"index.html";
    let primary=[];
    if(nav.classList.contains("top-links")){
      primary=anchors.filter(a=>["#architecture","#boot","#console","#components","#desktop","#build"].includes(a.getAttribute("href")));
    }else if(path==="index.html"){
      primary=["#work","szh.html","#buglab","#arcade","#terminal","blog.html"].map(h=>anchors.find(a=>a.getAttribute("href")===h)).filter(Boolean);
    }else if(path==="blog.html"){
      primary=anchors.filter(a=>["index.html","szh.html","#journal"].includes(a.getAttribute("href")));
    }else if(path==="post.html"||path==="write.html"){
      primary=anchors.filter(a=>["blog.html","index.html","szh.html"].includes(a.getAttribute("href")));
    }else primary=anchors.filter(a=>["index.html","blog.html","szh.html"].includes(a.getAttribute("href")));
    if(!primary.length)primary=anchors.slice(0,Math.min(4,anchors.length));
    const primarySet=new Set(primary),secondary=anchors.filter(a=>!primarySet.has(a));
    const cta=nav.parentElement?.querySelector(":scope > .nav-cta, :scope > .top-cta");
    nav.replaceChildren();nav.classList.add("lg-navigation");
    const indicator=document.createElement("span");indicator.className="lg-nav-indicator";indicator.setAttribute("aria-hidden","true");nav.append(indicator);
    primary.forEach(anchor=>{anchor.classList.add("lg-nav-link");anchor.dataset.lgPrimary="true";nav.append(anchor)});
    if(!secondary.length&&!cta){addOpticalSurface(nav,"elevated");setupNavIndicator(nav,indicator);return;}
    const more=document.createElement("div");more.className="lg-nav-more";
    const button=document.createElement("button");button.type="button";button.className="lg-nav-more-button";button.textContent="More";
    button.setAttribute("aria-haspopup","true");button.setAttribute("aria-expanded","false");button.setAttribute("aria-label","More navigation links");
    const panel=document.createElement("div");panel.className="lg-nav-more-panel";panel.hidden=true;panel.setAttribute("aria-label","More links");
    secondary.forEach(a=>{a.classList.add("lg-nav-more-link");a.dataset.lgSecondary="true";panel.append(a)});
    if(cta){cta.classList.add("lg-nav-more-link","lg-nav-more-cta");panel.append(cta)}
    more.append(button,panel);nav.append(more);
    const isMobile=()=>matchMedia("(max-width:800px)").matches;
    let moreOpen=false;
    const renderMoreProgress=value=>{
      const p=clamp(value,0,1);
      panel.style.setProperty("--lg-panel-opacity",p.toFixed(3));
      panel.style.setProperty("--lg-panel-y",((1-p)*-10).toFixed(2)+"px");
      panel.style.setProperty("--lg-panel-scale",(.965+.035*p).toFixed(3));
      if(!moreOpen&&p<=.001)panel.hidden=true;
    };
    const moreSpring=new Spring(0,{stiffness:270,damping:25,mass:.72,onUpdate:renderMoreProgress});
    renderMoreProgress(0);
    const setOpen=open=>{
      moreOpen=open;
      button.setAttribute("aria-expanded",String(open));
      panel.classList.toggle("is-drawer",isMobile()&&nav.classList.contains("open"));
      more.classList.toggle("is-open",open);
      if(open)panel.hidden=false;
      if(reducedMotion.matches){
        moreSpring.value=open?1:0;moreSpring.target=open?1:0;moreSpring.velocity=0;activeSprings.delete(moreSpring);
        renderMoreProgress(open?1:0);
      }else moreSpring.set(open?1:0);
    };
    button.addEventListener("click",e=>{e.preventDefault();setOpen(button.getAttribute("aria-expanded")!=="true")});
    panel.querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>setOpen(false)));
    nav.querySelectorAll("a[data-lg-primary]").forEach(a=>a.addEventListener("click",()=>setOpen(false)));
    const menu=nav.parentElement?.querySelector(".menu-btn");
    let drawerOpen=nav.classList.contains("open");
    const renderDrawerProgress=value=>{
      const p=clamp(value,0,1);
      nav.style.setProperty("--lg-drawer-opacity",p.toFixed(3));
      nav.style.setProperty("--lg-drawer-y",((1-p)*-13).toFixed(2)+"px");
      nav.style.setProperty("--lg-drawer-scale",(.98+.02*p).toFixed(3));
      if(!drawerOpen&&p<=.001)nav.classList.remove("open");
    };
    const drawerSpring=new Spring(drawerOpen?1:0,{stiffness:255,damping:24,mass:.78,onUpdate:renderDrawerProgress});
    renderDrawerProgress(drawerOpen?1:0);
    const animateDrawer=open=>{
      drawerOpen=open;
      if(open)nav.classList.add("open");
      else nav.classList.add("open");
      if(reducedMotion.matches){
        drawerSpring.value=open?1:0;drawerSpring.target=open?1:0;drawerSpring.velocity=0;activeSprings.delete(drawerSpring);
        renderDrawerProgress(open?1:0);
        if(!open)nav.classList.remove("open");
      }else drawerSpring.set(open?1:0);
    };
    if(menu)menu.addEventListener("click",()=>{
      const opened=nav.classList.contains("open");
      animateDrawer(opened);
      more.classList.toggle("mobile-drawer-more",opened);
      if(opened)setOpen(secondary.length>0);else setOpen(false);
    });
    document.addEventListener("pointerdown",e=>{if(!more.contains(e.target))setOpen(false)});
    nav.addEventListener("keydown",e=>{if(e.key==="Escape"){setOpen(false);button.focus()}});
    addOpticalSurface(button,"clear");addOpticalSurface(panel,"elevated");
    nav.querySelectorAll("[data-lg-primary]").forEach(a=>addOpticalSurface(a,"clear"));
    addOpticalSurface(nav,"elevated");setupNavIndicator(nav,indicator);
  }
  function installNavigation(){
    document.querySelectorAll("nav.nav-links,nav.top-links").forEach(enhanceNavigation);
    const headers=document.querySelectorAll("header.nav,header.topbar");
    const update=()=>headers.forEach(h=>h.classList.toggle("is-scrolled",scrollY>24));
    update();window.addEventListener("scroll",update,{passive:true});
  }

  function installThemeTransition(){
    const toggle=document.getElementById("themeToggle");if(!toggle)return;
    function updateTheme(theme){
      currentTheme=theme;root.dataset.theme=theme;
      try{localStorage.setItem("kg-theme",theme)}catch(_){}
      const dark=theme==="dark";
      toggle.innerHTML=dark?'<span aria-hidden="true">☼</span> <span class="theme-toggle-label">LIGHT</span>':'<span aria-hidden="true">◐</span> <span class="theme-toggle-label">DARK</span>';
      toggle.setAttribute("aria-label",dark?"Switch to light theme":"Switch to dark theme");toggle.setAttribute("aria-pressed",String(dark));
      const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.setAttribute("content",dark?"#081521":"#e7edf3");
    }
    toggle.addEventListener("click",event=>{
      event.preventDefault();event.stopImmediatePropagation();
      const next=root.dataset.theme==="dark"?"light":"dark",r=toggle.getBoundingClientRect();
      const x=r.left+r.width/2,y=r.top+r.height/2,rad=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
      root.style.setProperty("--kg-theme-x",x+"px");root.style.setProperty("--kg-theme-y",y+"px");root.style.setProperty("--kg-theme-radius",rad+"px");
      if(!reducedMotion.matches&&typeof document.startViewTransition==="function"){
        root.classList.add("kg-view-transition");
        const transition=document.startViewTransition(()=>updateTheme(next));
        transition.finished.finally(()=>root.classList.remove("kg-view-transition"));
      }else updateTheme(next);
    },true);
  }

  function installSurfaceTracking(){
    document.querySelectorAll(".lg-surface,.btn,.theme-toggle,.chip,.marquee-item,.orbit-chip,.image-sticker,.shell-shortcuts button,.console-shortcuts button").forEach(el=>{
      el.addEventListener("pointermove",e=>{
        const r=el.getBoundingClientRect();el.style.setProperty("--mx",((e.clientX-r.left)/Math.max(1,r.width))*100+"%");
        el.style.setProperty("--my",((e.clientY-r.top)/Math.max(1,r.height))*100+"%");el.style.setProperty("--active","1");
      },{passive:true});
      el.addEventListener("pointerleave",()=>el.style.setProperty("--active","0"),{passive:true});el.classList.add("lg-pressable");
    });
  }
  function springProperty(el,property,initial,options){
    return new Spring(initial,{...options,onUpdate:value=>el.style.setProperty(property,value.toFixed(3))});
  }

  function installCardPhysics(){
    document.querySelectorAll(".project,.gallery-tile,.note-card,.cap,.stack-card,.arch-card,.component,.build-step,.glass-post,.account-panel,.cat-card").forEach(el=>{
      el.classList.add("lg-tilt");
      const rx=springProperty(el,"--lg-rx",0,{stiffness:170,damping:19,mass:.75});
      const ry=springProperty(el,"--lg-ry",0,{stiffness:170,damping:19,mass:.75});
      const lift=springProperty(el,"--lg-lift",0,{stiffness:210,damping:22,mass:.8});
      if(!canHover||reducedMotion.matches)return;
      el.addEventListener("pointermove",e=>{
        const r=el.getBoundingClientRect(),dx=(e.clientX-r.left)/Math.max(1,r.width)-.5,dy=(e.clientY-r.top)/Math.max(1,r.height)-.5;
        rx.set(clamp(dx*5.2,-4.5,4.5));ry.set(clamp(-dy*5.2,-4.5,4.5));lift.set(2.4);
      },{passive:true});
      el.addEventListener("pointerleave",()=>{rx.set(0);ry.set(0);lift.set(0)},{passive:true});
    });
  }

  function installPressAndMagnetics(){
    document.querySelectorAll(".btn.primary,.nav-cta,.top-cta,.orbit-chip,.image-sticker,.project-go,.lg-nav-more-button").forEach(el=>{
      el.classList.add("lg-magnetic","lg-pressable");
      const mx=springProperty(el,"--lg-mx",0,{stiffness:190,damping:20,mass:.75}),my=springProperty(el,"--lg-my",0,{stiffness:190,damping:20,mass:.75});
      if(canHover&&!reducedMotion.matches){
        el.addEventListener("pointermove",e=>{const r=el.getBoundingClientRect();mx.set(clamp((e.clientX-r.left-r.width/2)/Math.max(1,r.width)*8,-7,7));my.set(clamp((e.clientY-r.top-r.height/2)/Math.max(1,r.height)*7,-6,6))},{passive:true});
        el.addEventListener("pointerleave",()=>{mx.set(0);my.set(0)},{passive:true});
      }
    });
    document.addEventListener("pointerdown",event=>{
      const target=event.target.closest(".btn,.nav-cta,.top-cta,#themeToggle,#bugButton,#catButton,.game-options button,.shell-shortcuts button,.lg-nav-more-button");
      if(!target||target.disabled||reducedMotion.matches)return;
      target.classList.add("lg-pressed");
      const r=target.getBoundingClientRect(),ripple=document.createElement("span");
      ripple.className="lg-ripple";ripple.style.left=(event.clientX-r.left)+"px";ripple.style.top=(event.clientY-r.top)+"px";target.append(ripple);
      const radius=Math.max(r.width,r.height)*1.25;
      const wave=new Spring(0,{stiffness:250,damping:25,mass:.45,onUpdate:value=>{
        ripple.style.width=radius*2+"px";ripple.style.height=radius*2+"px";ripple.style.opacity=String(clamp(1-value,0,1));
        ripple.style.transform="translate(-50%,-50%) scale("+value+")";
        if(value>=1&&!ripple.dataset.finished){ripple.dataset.finished="true";ripple.remove()}
      }});
      wave.set(1);
      const press=target.__kgPress||(target.__kgPress=springProperty(target,"--lg-press-scale",1,{stiffness:360,damping:22,mass:.5}));
      press.set(.965);requestAnimationFrame(()=>press.set(1));
      target.addEventListener("pointerup",()=>target.classList.remove("lg-pressed"),{once:true});
      target.addEventListener("pointercancel",()=>target.classList.remove("lg-pressed"),{once:true});
    },{passive:true});
  }

  function installRevealChoreography(){
    const elements=[...document.querySelectorAll(".reveal")];if(!elements.length)return;
    if(reducedMotion.matches||!("IntersectionObserver"in window)){elements.forEach(el=>el.classList.add("visible","lg-revealed"));return}
    elements.forEach(el=>{
      el.classList.add("lg-reveal-ready");el.style.setProperty("--lg-enter-y","10px");el.style.setProperty("--lg-enter-blur","1.2px");el.style.setProperty("--lg-enter-scale",".995");el.style.setProperty("--lg-enter-opacity","1");
      el.__kgReveal={y:springProperty(el,"--lg-enter-y",10,{stiffness:145,damping:19,mass:.75}),blur:springProperty(el,"--lg-enter-blur",1.2,{stiffness:180,damping:23,mass:.8}),scale:springProperty(el,"--lg-enter-scale",.995,{stiffness:165,damping:21,mass:.7}),opacity:springProperty(el,"--lg-enter-opacity",1,{stiffness:195,damping:24,mass:.65})};
    });
    const revealElement=(el,ratio=1)=>{
      if(el.classList.contains("lg-revealed"))return;
      const springs=el.__kgReveal;
      el.classList.add("visible","lg-revealed");
      if(springs){const strength=clamp(ratio,0,1);springs.y.set(0,-strength*5);springs.blur.set(0);springs.scale.set(1);springs.opacity.set(1)}
    };
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
      if(!entry.isIntersecting)return;
      revealElement(entry.target,entry.intersectionRatio);
      observer.unobserve(entry.target);
    }),{threshold:[0,.01,.12],rootMargin:"24px 0px 24px 0px"});
    elements.forEach(el=>observer.observe(el));
    // Scroll geometry fallback covers fast wheel jumps, browser zoom and
    // full-page captures where observer delivery can be delayed.
    const revealVisible=()=>{
      for(const el of elements){
        if(el.classList.contains("lg-revealed"))continue;
        const rect=el.getBoundingClientRect();
        if(rect.bottom>=-12&&rect.top<=innerHeight+12)revealElement(el,1);
      }
    };
    window.addEventListener("scroll",revealVisible,{passive:true});
    document.addEventListener("scroll",revealVisible,{passive:true,capture:true});
    window.addEventListener("resize",revealVisible,{passive:true});
    revealVisible();
  }

  function installMarquee(){
    const track=document.querySelector(".marquee-inner");if(!track||track.dataset.liquidMarquee==="true")return;
    const original=[...track.children];if(original.length<2)return;
    track.dataset.liquidMarquee="true";const clone=document.createElement("div");clone.className="lg-marquee-clone";clone.setAttribute("aria-hidden","true");
    original.forEach(item=>clone.append(item.cloneNode(true)));track.append(clone);
  }

  function installGlassTiers(){
    const regular=[".project",".bug-console",".cat-card",".arcade-board",".shell-window",".note-card",".stack-card",".cap",".cta-box",".arch-card",".component",".build-step",".story-list > div",".bug-badges > div",".gallery-tile",".system-art-card",".boot-side",".console-window",".truth-row",".glass-post",".post-hero",".article-content",".account-panel",".writer-shell",".editor-panel",".editor-preview"];
    const clear=[".btn",".chip",".marquee-item",".orbit-chip",".image-sticker",".art-sticker",".shell-shortcuts button",".console-shortcuts button",".project-go",".project-image-label",".status-pill",".proof",".game-options button",".game-next",".theme-toggle",".nav-cta",".top-cta"];
    regular.forEach(s=>document.querySelectorAll(s).forEach(el=>addOpticalSurface(el,"regular")));
    clear.forEach(s=>document.querySelectorAll(s).forEach(el=>addOpticalSurface(el,"clear")));
    document.querySelectorAll("header.nav,header.topbar,.nav-more-panel").forEach(el=>addOpticalSurface(el,"elevated"));
    const hero=document.querySelector(".hero");if(hero)hero.classList.add("lg-hero-stage");
    const proof=document.querySelector(".hero-proof");if(proof)proof.classList.add("lg-segmented");
    const badges=document.querySelector(".bug-badges");if(badges)badges.classList.add("lg-telemetry");
    const arcade=document.querySelector(".arcade-board");if(arcade)arcade.classList.add("lg-arcade-board");
    const terminal=document.querySelector(".shell-window");if(terminal)terminal.classList.add("lg-terminal-shell");
    document.querySelectorAll(".pixel-device,.neural-art,.road-art").forEach(el=>el.classList.add("lg-living-art"));
  }

  function installInitialTheme(){
    try{const t=localStorage.getItem("kg-theme");if(t==="dark"||t==="light")root.dataset.theme=t}catch(_){}
    currentTheme=root.dataset.theme==="dark"?"dark":"light";
  }

  installInitialTheme();
  createDisplacementFilter();
  fieldRenderer=createLightfield();
  installNavigation();
  installGlassTiers();
  installThemeTransition();
  installSurfaceTracking();
  installCardPhysics();
  installPressAndMagnetics();
  installRevealChoreography();
  installMarquee();
  if(fieldRenderer){fieldRenderer.draw(0);if(ambientMotion)requestFrame()}
  window.KGLiquidGlass=Object.freeze({
    springCount:()=>activeSprings.size,
    webgl:()=>Boolean(fieldRenderer?.webgl),
    reducedMotion:()=>reducedMotion.matches,
    tiers:Object.freeze(["regular","clear","elevated"])
  });
})();