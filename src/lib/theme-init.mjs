// Runs in <head> before first paint and applies a theme the reader picked earlier, so a
// reader who chose dark never sees a white flash. Astro doesn't hash hand-written inline
// scripts for the Content-Security-Policy, so astro.config.mjs hashes this exact string.
export const THEME_INIT =
  "try{var t=localStorage.getItem('theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}";
