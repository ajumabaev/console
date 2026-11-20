/**
 * Blocking boot: apply stored sidebar width + desktop open preference before first paint.
 * Keys must stay in sync with `SIDEBAR_*_STORAGE_KEY` in `sidebar.ts`.
 */
export const sidebarBootScript = `(function(){try{var d=document.documentElement;var kw='storebox-sidebar-width';var ko='storebox-sidebar-open';var raw=null;try{raw=localStorage.getItem(kw)}catch(e){}var w=240;if(raw){var n=Number(raw);if(Number.isFinite(n))w=Math.min(280,Math.max(56,Math.round(n)))}d.style.setProperty('--sidebar-boot-width',w+'px');d.dataset.sidebarWidth=String(w);var openRaw=null;try{openRaw=localStorage.getItem(ko)}catch(e){}var preferOpen=openRaw==null||openRaw==='1'||openRaw==='true';var desktop=false;try{desktop=window.matchMedia('(min-width: 1024px)').matches}catch(e){}var open=desktop&&preferOpen;d.dataset.sidebarOpen=open?'1':'0';d.style.setProperty('--sidebar-boot-offset',open?(w+'px'):'0px');d.dataset.sidebarBoot='1'}catch(e){}})();`;
