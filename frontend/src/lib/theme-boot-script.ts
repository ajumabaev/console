/**
 * Blocking boot: must run before first paint to avoid light→dark flash.
 * Keep in sync with resolveTheme/applyThemeClass in theme.ts.
 * React must NOT own html.className (fonts live on <body>) or hydration wipes `dark`.
 */
export const themeBootScript = `(function(){try{var p=location.pathname||"";if(p.indexOf("/s/")===0)return;var d=document.documentElement;var k='storebox-theme';var s=null;try{s=localStorage.getItem(k)}catch(e){}var systemDark=false;try{systemDark=!!(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches)}catch(e){}var dark=s==='dark'||(s!=='light'&&systemDark);d.classList.toggle('dark',dark);d.style.colorScheme=dark?'dark':'light';d.dataset.theme=dark?'dark':'light';d.dataset.themeBoot='1'}catch(e){}})();`;
