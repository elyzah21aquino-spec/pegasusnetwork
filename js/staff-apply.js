/*
 * PegasusPvP staff applications.
 * Requires the existing site's validated window.PEGASUS_AUTH session object and
 * a server-backed window.PEGASUS_STAFF adapter. Never stores applications locally.
 */
(() => {
  'use strict';

  const dialog = document.getElementById('staffApplyDialog');
  const form = document.getElementById('staffApplicationForm');
  if (!dialog || !form) return;

  const message = document.getElementById('staffApplicationFormMessage');
  const submitButton = document.getElementById('submitStaffApplication');
  const positionSelect = document.getElementById('staffApplyPosition');
  const closeButton = document.getElementById('closeStaffApplication');
  const cancelButton = document.getElementById('cancelStaffApplication');
  const backendMessage = document.getElementById('staffApplyBackendMessage');
  const allowedPositions = new Set(['Helper', 'Moderator', 'Administrator', 'Media']);
  let submitting = false;
  let onSubmitted = () => {};

  function authUser() {
    const value = window.PEGASUS_AUTH || {};
    const username = value.username || value.displayName ||
      (value.user && value.user.user_metadata && value.user.user_metadata.username) ||
      (value.user_metadata && value.user_metadata.username);
    return value.authenticated === true && typeof username === 'string' && username.trim()
      ? { ...value, username: username.trim() } : null;
  }

  function staffApi() { return window.PEGASUS_STAFF || null; }

  function showMessage(text, kind = 'info') {
    if (!message) return;
    message.textContent = text;
    message.dataset.kind = kind;
    message.classList.add('is-visible');
  }

  function toast(text) {
    const node = document.getElementById('toast');
    if (!node) return;
    node.textContent = text;
    node.classList.add('show');
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(() => node.classList.remove('show'), 2600);
  }

  function closeDialog() {
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }

  function openDialog(position) {
    const user = authUser();
    if (!user) {
      window.location.href = 'login.html?redirect=staff-applications.html&apply=' + encodeURIComponent(position);
      return;
    }
    if (!allowedPositions.has(position)) {
      toast('That staff position is not accepting applications.');
      return;
    }
    form.reset();
    positionSelect.value = position;
    message.classList.remove('is-visible');
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    positionSelect.focus();
    if (backendMessage) {
      backendMessage.textContent = staffApi() && typeof staffApi().submitApplication === 'function'
        ? 'Applications are submitted securely to your PegasusPvP account.'
        : 'Application service is not connected yet. Nothing will be saved until the secure staff service is configured.';
    }
    if (!staffApi() || typeof staffApi().submitApplication !== 'function') {
      showMessage('The application backend is not connected. Your answers cannot be submitted yet.', 'error');
    }
  }

  function boolField(value) {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return null;
  }

  function buildPayload(data) {
    return {
      minecraft_username: String(data.get('minecraft_username') || '').trim(),
      discord_username: String(data.get('discord_username') || '').trim(),
      position: String(data.get('position') || '').trim(),
      age_range: String(data.get('age_range') || '').trim(),
      time_zone: String(data.get('time_zone') || '').trim(),
      weekly_availability: String(data.get('weekly_availability') || '').trim(),
      has_microphone: boolField(data.get('has_microphone')),
      can_capture_proof: boolField(data.get('can_capture_proof')),
      has_punishment_history: boolField(data.get('has_punishment_history')),
      punishment_history: String(data.get('punishment_history') || '').trim(),
      answers: {
        question_1: String(data.get('answer_1') || '').trim(),
        question_2: String(data.get('answer_2') || '').trim(),
        question_3: String(data.get('answer_3') || '').trim(),
        question_4: String(data.get('answer_4') || '').trim(),
        question_5: String(data.get('answer_5') || '').trim(),
        question_6: String(data.get('answer_6') || '').trim()
      },
      confirmation: data.get('confirmation') === 'on'
    };
  }

  function validatePayload(payload) {
    if (!allowedPositions.has(payload.position)) return 'Choose one of the listed application positions.';
    if (!/^[A-Za-z0-9_]{3,16}$/.test(payload.minecraft_username)) return 'Enter a valid Minecraft username (3–16 letters, numbers, or underscores).';
    if (!payload.discord_username || payload.discord_username.length > 80) return 'Enter your Discord username.';
    if (!payload.age_range || !payload.time_zone || !payload.weekly_availability) return 'Complete the age range, time zone, and weekly availability fields.';
    if (payload.has_microphone === null || payload.can_capture_proof === null || payload.has_punishment_history === null) return 'Answer all background and availability selections.';
    if (payload.has_punishment_history && !payload.punishment_history) return 'Please explain your punishment history, or enter N/A if there are no details to add.';
    for (let i = 1; i <= 6; i++) {
      if (!payload.answers['question_' + i]) return 'Answer all six application questions.';
    }
    if (!payload.confirmation) return 'Confirm that your answers are truthful before submitting.';
    return '';
  }

  document.querySelectorAll('[data-apply-role]').forEach(button => {
    button.addEventListener('click', () => openDialog(button.dataset.applyRole));
  });
  closeButton?.addEventListener('click', closeDialog);
  cancelButton?.addEventListener('click', closeDialog);
  dialog.addEventListener('click', event => {
    if (event.target === dialog) closeDialog();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && dialog.open) closeDialog();
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submitting) return;
    if (!authUser()) {
      showMessage('Your session is not signed in. Log in again before submitting.', 'error');
      return;
    }
    const api = staffApi();
    if (!api || typeof api.submitApplication !== 'function') {
      showMessage('Application service is not connected. No application has been submitted.', 'error');
      return;
    }
    if (!form.reportValidity()) return;

    const payload = buildPayload(new FormData(form));
    const validationError = validatePayload(payload);
    if (validationError) {
      showMessage(validationError, 'error');
      return;
    }

    submitting = true;
    submitButton.disabled = true;
    submitButton.setAttribute('aria-busy', 'true');
    showMessage('Submitting your application securely…');
    try {
      const result = await api.submitApplication(payload);
      if (!result || result.error) throw new Error((result && result.error && result.error.message) || 'The server did not confirm the submission.');
      showMessage('Your application was submitted successfully. You can follow its status in My applications.', 'success');
      toast('Application submitted.');
      form.reset();
      await Promise.resolve(onSubmitted());
      window.setTimeout(closeDialog, 1100);
    } catch (error) {
      const raw = String(error && error.message || 'Submission failed.');
      const duplicate = /duplicate|unique|already exists|one active/i.test(raw);
      showMessage(duplicate
        ? 'You already have an active application for this position. Check My applications for its status.'
        : 'Your application could not be submitted. Please try again later or contact the PegasusPvP team.', 'error');
    } finally {
      submitting = false;
      submitButton.disabled = false;
      submitButton.removeAttribute('aria-busy');
    }
  });

  const params = new URLSearchParams(window.location.search);
  const requestedPosition = params.get('apply');
  if (requestedPosition && allowedPositions.has(requestedPosition) && authUser()) {
    window.setTimeout(() => openDialog(requestedPosition), 0);
  }

  window.PegasusStaffApply = {
    init(options = {}) { if (typeof options.onSubmitted === 'function') onSubmitted = options.onSubmitted; },
    open: openDialog,
    refreshAuth() {
      if (backendMessage && authUser()) backendMessage.textContent = staffApi() ? 'Application service connected.' : 'Application service is not connected yet.';
    }
  };
})();
