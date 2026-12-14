(() => {
  'use strict';
  const form = document.getElementById('pgIntakeForm');
  if (!form) return;
  const status = document.getElementById('pgIntakeStatus');
  const submit = form.querySelector('[type="submit"]');
  const tell = (message, error = false) => {
    if (!status) return;
    status.textContent = message;
    status.style.color = error ? '#f18a95' : '';
  };
  const field = name => String(form.elements.namedItem(name)?.value || '').trim();
  const pageType = form.dataset.intakeType || 'Other';
  const isUrl = value => { try { const u = new URL(value); return ['http:','https:'].includes(u.protocol); } catch (_) { return false; } };
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    if (!window.PEGASUS_SUPPORT?.createTicket) {
      tell('Private support submission is unavailable until the existing account client and support service are configured.', true);
      return;
    }
    const evidence = field('evidence');
    if (evidence && !isUrl(evidence)) { tell('Enter a complete http:// or https:// evidence link.', true); form.elements.evidence.focus(); return; }
    const subject = form.dataset.subjectPrefix + field('minecraft_username');
    const detailParts = [];
    [...form.elements].forEach(input => {
      if (!input.name || ['submit','evidence','confirm'].includes(input.name) || input.type === 'hidden' || input.type === 'checkbox') return;
      const value = String(input.value || '').trim();
      if (value) detailParts.push(`${input.dataset.label || input.name}: ${value}`);
    });
    if (evidence) detailParts.push(`Evidence link: ${evidence}`);
    detailParts.push('Submitted using the PEGASUSPVP private support intake. This request is classified as Other by the existing support schema.');
    const details = detailParts.join('\n\n');
    if (details.length > 6000) { tell('The combined information is too long. Shorten your answers and try again.', true); return; }
    submit.disabled = true;
    tell('Submitting your private request…');
    try {
      const result = await window.PEGASUS_SUPPORT.createTicket({ type: pageType, subject, details });
      const id = result?.id;
      tell('Your request has been submitted. You can review its status in Support.' + (id ? ` Reference: ${id.slice(0,8)}.` : ''));
      form.reset();
      if (id) {
        const link = document.getElementById('pgTicketFollowup');
        if (link) { link.href = `ticket.html?id=${encodeURIComponent(id)}`; link.hidden = false; }
      }
    } catch (error) { tell(error?.message || 'Your request could not be submitted. Please try again.', true); }
    finally { submit.disabled = false; }
  });
})();
