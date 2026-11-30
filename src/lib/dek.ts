// Post summaries in lists show two lines. When a summary runs longer, its "more" button
// shows the rest. Lists rendered in the browser dispatch "posts:rendered" to be checked.

function check() {
  for (const dek of document.querySelectorAll<HTMLElement>('[data-dek]')) {
    const toggle = document.querySelector<HTMLElement>(`[data-dek-toggle][aria-controls="${dek.id}"]`);
    if (!toggle || dek.classList.contains('is-open')) continue;
    toggle.hidden = dek.scrollHeight <= dek.clientHeight + 1;
  }
}

document.addEventListener('click', (event) => {
  const toggle = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-dek-toggle]');
  const dek = toggle && document.getElementById(toggle.getAttribute('aria-controls') ?? '');
  if (!toggle || !dek) return;
  const open = dek.classList.toggle('is-open');
  toggle.setAttribute('aria-expanded', String(open));
  toggle.querySelector('[data-dek-sign]')!.textContent = open ? '−' : '+';
  toggle.querySelector('[data-dek-label]')!.textContent = open ? 'less' : 'more';
});

let frame = 0;
const soon = () => {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(check);
};
addEventListener('resize', soon);
document.addEventListener('posts:rendered', soon);
document.addEventListener('modechange', soon);
document.fonts?.ready.then(soon);
soon();
