/** Before paint: lock document scroll on dashboard routes (shell has its own scroller). */
export const dashboardScrollLockBootScript = `(function(){try{if(/\\/(dashboard|all|p)(\\/|$)/.test(location.pathname))document.documentElement.classList.add("dashboard-scroll-lock")}catch(e){}})();`;
