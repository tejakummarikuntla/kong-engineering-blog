// Runs in <head> before first paint. It applies the theme and the view (human or agent) the
// reader picked earlier, so neither flashes the wrong way on load; ?mode=agent opens one
// page in the agent view. It also marks <html> with "js" so styles can wait for scripts. Astro doesn't hash hand-written inline scripts for the
// Content-Security-Policy, so astro.config.mjs hashes this exact string.
export const THEME_INIT =
  "var d=document.documentElement,s=null;d.classList.add('js');try{s=localStorage}catch(e){}" +
  "try{var t=s&&s.getItem('theme');if(t==='light'||t==='dark')d.dataset.theme=t}catch(e){}" +
  "try{var m=new URLSearchParams(location.search).get('mode')||(s&&s.getItem('mode'));if(m==='agent')d.dataset.mode='agent'}catch(e){}";
