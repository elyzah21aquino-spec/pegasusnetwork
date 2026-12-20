/* FAQ page: client-side search filter over the question groups. */
(() => {
  'use strict';

  const input = document.getElementById('faqSearch');
  const countEl = document.getElementById('faqCount');
  const emptyEl = document.getElementById('faqEmpty');
  const groups = [...document.querySelectorAll('[data-faq-group]')];
  const items = [...document.querySelectorAll('[data-faq-item]')];
  if (!input || !items.length) return;

  const entries = items.map(item => ({
    item,
    group: item.closest('[data-faq-group]'),
    text: (item.textContent || '').toLowerCase()
  }));
  const total = entries.length;

  function apply() {
    const q = input.value.trim().toLowerCase();
    let visible = 0;
    entries.forEach(entry => {
      const match = !q || entry.text.includes(q);
      entry.item.hidden = !match;
      if (match) {
        visible += 1;
        if (q && q.length >= 2) entry.item.open = true;
      } else {
        entry.item.open = false;
      }
    });
    groups.forEach(group => {
      const any = entries.some(entry => entry.group === group && !entry.item.hidden);
      group.hidden = !any;
    });
    if (emptyEl) emptyEl.hidden = visible !== 0;
    if (countEl) {
      countEl.textContent = q
        ? (visible === 0 ? 'No questions match “' + input.value.trim() + '”' : 'Showing ' + visible + ' of ' + total + ' questions')
        : total + ' questions answered';
    }
  }

  input.addEventListener('input', apply);
  apply();
})();
