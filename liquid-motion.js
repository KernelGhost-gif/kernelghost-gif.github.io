/* Pinned motion dependencies for the static GitHub Pages portfolio.
 * Lenis 1.3.30 uses autoRaf; its scheduler idles when no scroll animation is active.
 * Motion 15.0.2 is used for lightweight interface feedback. The existing spring
 * engine remains the no-CDN fallback so the site stays interactive offline.
 */
(() => {
  "use strict";
  const reducedMotion=window.matchMedia("(prefers-reduced-motion: reduce)");
  let status="loading",animate=null,lenis=null,LenisConstructor=null;
  const api={
    motionVersion:"15.0.2",
    lenisVersion:"1.3.30",
    get status(){return status},
    get animate(){return animate},
    get lenis(){return lenis}
  };
  window.KGMotionRuntime=Object.freeze(api);
  const publish=next=>{
    status=next;
    window.dispatchEvent(new Event("kg:motion-ready"));
  };
  const syncMotionPreference=()=>{
    if(!LenisConstructor)return;
    if(reducedMotion.matches){
      if(lenis){lenis.destroy();lenis=null}
      return;
    }
    if(!lenis){
      lenis=new LenisConstructor({
        autoRaf:true,
        anchors:true,
        smoothWheel:true,
        syncTouch:false
      });
    }
  };
  (async()=>{
    try{
      const [motionModule,lenisModule]=await Promise.all([
        import("https://cdn.jsdelivr.net/npm/motion@15.0.2/+esm"),
        import("https://cdn.jsdelivr.net/npm/lenis@1.3.30/+esm")
      ]);
      const Lenis= lenisModule.default || lenisModule.Lenis;
      if(typeof motionModule.animate!=="function"||typeof Lenis!=="function"){
        throw new Error("Pinned Motion/Lenis entry points did not expose the expected APIs");
      }
      animate=motionModule.animate;
      LenisConstructor=Lenis;
      syncMotionPreference();
      reducedMotion.addEventListener?.("change",syncMotionPreference);
      publish("ready");
    }catch(error){
      console.warn("[Liquid Glass] Motion/Lenis unavailable; native scroll and local springs remain active.",error);
      publish("fallback");
    }
  })();
})();