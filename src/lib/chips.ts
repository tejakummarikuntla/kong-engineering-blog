// A topic list cut short shows "+N"; the button shows the hidden topics and becomes "−".
document.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-chips-more]');
  const list = button?.closest('[data-chips]');
  if (!button || !list) return;
  const open = button.getAttribute('aria-expanded') !== 'true';
  const extra = [...list.querySelectorAll<HTMLElement>('[data-chip-extra]')];
  for (const item of extra) item.hidden = !open;
  button.setAttribute('aria-expanded', String(open));
  button.textContent = open ? '−' : `+${extra.length}`;
  button.setAttribute('aria-label', open ? 'Show fewer topics' : `Show ${extra.length} more ${extra.length === 1 ? 'topic' : 'topics'}`);
});
