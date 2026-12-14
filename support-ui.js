/* Small support route helper; it only preselects existing backend-supported values. */
(() => {
  'use strict';
  const form = document.getElementById('supportTicketForm');
  if (!form) return;
  const type = form.elements.namedItem('type');
  const subject = form.elements.namedItem('subject');
  document.querySelectorAll('[data-support-prefill]').forEach(link => {
    link.addEventListener('click', event => {
      if (!type || !subject) return;
      const requested = link.getAttribute('data-support-prefill') || 'Other';
      const allowed = [...type.options].some(option => option.value === requested || option.textContent.trim() === requested);
      if (!allowed) return;
      event.preventDefault();
      type.value = requested;
      subject.value = link.getAttribute('data-support-subject') || '';
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
      subject.focus({ preventScroll: true });
    });
  });
})();
