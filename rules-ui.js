(() => {
  'use strict';
  const search = document.getElementById('ruleSearch');
  if (!search) return;
  const clear = document.getElementById('clearRuleSearch');
  const items = [...document.querySelectorAll('[data-rule-item]')];
  const sections = [...document.querySelectorAll('[data-rule-section]')];
  const count = document.getElementById('ruleSearchCount');
  const apply = () => {
    const query = search.value.trim().toLowerCase();
    let shown = 0;
    items.forEach(item => {
      const match = !query || item.textContent.toLowerCase().includes(query);
      item.hidden = !match;
      if (match) shown++;
    });
    sections.forEach(section => {
      const hasVisible = [...section.querySelectorAll('[data-rule-item]')].some(item => !item.hidden);
      section.hidden = !hasVisible;
    });
    if (count) count.textContent = query ? `${shown} matching rule${shown === 1 ? '' : 's'}` : `${items.length} published guidelines`;
  };
  search.addEventListener('input', apply);
  clear?.addEventListener('click', () => { search.value = ''; apply(); search.focus(); });
  apply();
})();
