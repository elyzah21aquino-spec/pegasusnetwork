(() => {
  'use strict';
  const input = document.getElementById('discordRuleSearch');
  const sections = [...document.querySelectorAll('[data-discord-section]')];
  const count = document.getElementById('discordRuleCount');
  if (!input || !sections.length) return;
  const apply = () => {
    const query = input.value.trim().toLocaleLowerCase();
    let visible = 0;
    sections.forEach(section => {
      const match = !query || section.textContent.toLocaleLowerCase().includes(query);
      section.hidden = !match;
      if (match) visible++;
    });
    if (count) count.textContent = query ? `${visible} matching section${visible === 1 ? '' : 's'}` : `${sections.length} sections · official wording pending`;
  };
  input.addEventListener('input', apply);
  apply();
})();
