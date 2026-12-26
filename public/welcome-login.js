(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  // Leave the sign-in iframe, not a surrounding preview or embedding application.
  // Standalone sign-in remains a normal same-frame link, including without JS.
  try {
    if (window.frameElement?.hasAttribute('data-voxrelay-login-frame')) {
      document.querySelector('.wordmark').addEventListener('click', event => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        window.parent.postMessage({ type: 'voxrelay-auth-home' }, location.origin);
      });
    }
  } catch { /* A cross-origin embedding parent cannot be inspected. */ }
  const params = new URLSearchParams(location.search);
  const config = {
    interpreter: {
      tabs: [['signin', 'Sign in'], ['signup', 'Create account'], ['forgot', 'Forgot password']]
    },
    organization: {
      tabs: [['request', 'Request access'], ['signin', 'Sign in']]
    }
  };
  // Same language names as the interpreter toolkit; users may also type another language.
  const languages = ["English", "Spanish", "Mandarin Chinese", "Cantonese", "Arabic", "Vietnamese", "Korean", "Russian", "Tagalog", "Haitian Creole", "French", "Portuguese", "Polish", "German", "Japanese", "Italian", "Persian (Farsi)", "Punjabi", "Gujarati", "Urdu", "Hindi", "Bengali", "Turkish", "Somali", "Amharic", "Swahili", "Nepali", "Sinhala", "Tamil", "Telugu", "Malayalam", "Kannada", "Marathi", "Pashto", "Dari", "Sindhi", "Burmese", "Khmer", "Lao", "Thai", "Indonesian", "Malay", "Hebrew", "Greek", "Ukrainian", "Romanian", "Hmong", "Tigrinya", "Oromo", "Hausa", "Yoruba", "Igbo", "Armenian", "Georgian", "Albanian", "Serbian", "Croatian", "Bosnian", "Bulgarian", "Czech", "Hungarian", "Dutch", "Kurdish (Kurmanji)", "Kurdish (Sorani)", "Uyghur", "Tibetan", "Kinyarwanda", "Kirundi", "Lingala", "Wolof", "Rohingya", "Chittagonian", "Sylheti", "Hazaragi", "Balochi", "Brahui", "Dzongkha", "Karen (S'gaw)", "Karenni (Kayah)", "Chin (Hakha)", "Kachin (Jingpho)", "Mon", "Shan", "Mien", "Mam", "K'iche'", "Q'anjob'al", "Mixtec", "Zapotec", "Navajo", "Yup'ik", "Chuukese", "Marshallese", "Samoan", "Tongan", "Hawaiian", "Chamorro", "Tok Pisin", "Dinka", "Nuer", "Afar", "Fulani", "Krio", "Twi"];
  const state = {
    role: location.hash === '#organization' ? 'organization' : 'interpreter',
    mode: params.get('mode') === 'signup' && location.hash !== '#organization' ? 'signup' : 'signin',
    showPassword: false, busy: false
  };
  const form = $('authForm');
  const error = $('formError');

  // Living typewriter placeholders ("auto-fill" ghosts): curiosity-curated
  // example text animates into empty fields and yields the moment a field is
  // focused or filled. Reduced motion / app Pause motion freezes the first
  // phrase in place.
  const TYPEWRITER_PHRASES = {
    orgName: [
      'Riverside Health Clinic',
      'Mercy Regional Medical Center',
      'Geneva Legal Aid Society',
      'Pacific Resettlement Council'
    ],
    coordEmail: [
      'elena@riversidehealth.org',
      'intake@mercyregional.org',
      'coord@genevalegalaid.ch'
    ],
    languages: [
      'Arabic, French, Spanish',
      'Mandarin, Cantonese, Vietnamese',
      'Somali, Amharic, Tigrinya'
    ],
    region: [
      'United States',
      'United Kingdom',
      'Canada · Ontario',
      'Switzerland'
    ],
    bookingWorkflow: [
      'We schedule 30+ clinic intakes weekly through email and shared spreadsheets…',
      'Our legal coordinators assign court-certified interpreters 48 hours ahead…',
      'Department leads request coverage by phone and confirm glossaries manually…'
    ],
    email: [
      'nadia.mansoor@interpreters.org',
      'kenji.takahashi@studio.jp',
      'claire.moreau@voxrelay.org'
    ],
    fullName: [
      'Nadia Al-Mansoor',
      'Kenji Takahashi',
      'Claire Moreau'
    ]
  };
  let activeTimers = [];
  let motionPaused = false;
  const clearTypewriters = () => {
    activeTimers.forEach(id => clearTimeout(id));
    activeTimers = [];
  };
  function initTypewriters() {
    clearTypewriters();
    const paused = motionPaused || Boolean(reduced?.matches);
    document.querySelectorAll('[data-tw-field]').forEach((input, idx) => {
      const fieldKey = input.dataset.twField;
      const phrases = TYPEWRITER_PHRASES[fieldKey];
      const ghost = input.parentElement?.querySelector('[data-tw-ghost]');
      if (!phrases || !ghost) return;
      const textSpan = ghost.querySelector('[data-tw-text]');
      if (!textSpan) return;
      const isFocusedOrFilled = () => document.activeElement === input || input.value.length > 0;

      if (paused) {
        textSpan.textContent = phrases[0];
        ghost.classList.toggle('is-hidden', isFocusedOrFilled());
        return;
      }

      let phraseIndex = 0;
      let charIndex = 0;
      let deleting = false;
      let stopped = false;
      const syncVisibility = () => {
        const hide = isFocusedOrFilled();
        ghost.classList.toggle('is-hidden', hide);
        stopped = hide;
      };
      function step() {
        if (stopped) return;
        const current = phrases[phraseIndex];
        if (!deleting) {
          charIndex++;
          textSpan.textContent = current.slice(0, charIndex);
          if (charIndex >= current.length) {
            deleting = true;
            activeTimers.push(setTimeout(step, 2200));
            return;
          }
          activeTimers.push(setTimeout(step, 46 + Math.random() * 28));
        } else {
          charIndex--;
          textSpan.textContent = current.slice(0, charIndex);
          if (charIndex <= 0) {
            deleting = false;
            phraseIndex = (phraseIndex + 1) % phrases.length;
            activeTimers.push(setTimeout(step, 420));
            return;
          }
          activeTimers.push(setTimeout(step, 24));
        }
      }
      input.addEventListener('focus', syncVisibility);
      input.addEventListener('input', syncVisibility);
      input.addEventListener('blur', () => {
        syncVisibility();
        if (!stopped) activeTimers.push(setTimeout(step, 600));
      });
      syncVisibility();
      if (!stopped) activeTimers.push(setTimeout(step, 180 + idx * 420));
    });
  }

  const ghostField = ({ id, label, field, type = 'text', autocomplete = '', area = false }) => {
    const control = area
      ? `<textarea class="field-textarea" id="${id}" data-tw-field="${field}" autocomplete="${autocomplete}" rows="3"></textarea>`
      : `<input class="field-input" id="${id}" type="${type}" data-tw-field="${field}" autocomplete="${autocomplete}" required>`;
    return `<div class="field-group"><label class="field-label" for="${id}">${label}</label><div class="input-wrap">${control}<div class="ghost-typewriter${area ? ' ghost-typewriter--area' : ''}" data-tw-ghost aria-hidden="true"><span data-tw-text></span><span class="ghost-caret"></span></div></div>`;
  };
  const emailField = (label = 'Work email') => ghostField({ id: 'emailInput', label, field: 'email', type: 'email', autocomplete: 'email' }) + '</div>';
  const passwordField = signup => `<div class="field-group"><label class="field-label" for="passwordInput">${signup ? 'Create password' : 'Password'}</label><div class="input-wrap"><input class="field-input field-input--pw has-toggle" id="passwordInput" type="${state.showPassword ? 'text' : 'password'}" placeholder="${signup ? 'At least 12 characters' : 'Enter your password'}" autocomplete="${signup ? 'new-password' : 'current-password'}" required><button type="button" class="pw-toggle" id="pwToggleBtn" aria-label="${state.showPassword ? 'Hide password' : 'Show password'}">${state.showPassword ? 'Hide' : 'Show'}</button></div></div>`;
  const value = id => $(id)?.value.trim() || '';
  function message(text, info = false) {
    error.textContent = text;
    error.classList.toggle('visible', Boolean(text));
    error.classList.toggle('info', info);
    error.setAttribute('role', info ? 'status' : 'alert');
  }
  function setBusy(busy) {
    state.busy = busy;
    $('submitBtn').disabled = busy;
    $('submitBtnText').textContent = busy ? 'Please wait…' : ({signin:'Sign in',signup:'Create workspace',forgot:'Send reset link',request:'Submit request',sso:'Continue with SSO'}[state.mode]);
    document.querySelectorAll('.role-btn,.mode-tab,#ssoBtn,#resetPasswordLink,#backFromSsoBtn').forEach(button => { button.disabled = busy; });
  }
  function renderCopy() {
    const isInterpreter = state.role === 'interpreter';
    document.body.classList.toggle('org-mode', !isInterpreter);
    for (const [id, active] of [['roleInterpreterBtn', isInterpreter], ['roleOrgBtn', !isInterpreter]]) {
      $(id).classList.toggle('is-active', active);
      $(id).classList.toggle('active', active);
      $(id).setAttribute('aria-selected', String(active));
    }
    document.querySelectorAll('[data-bg-role]').forEach(img => {
      const active = img.dataset.bgRole === state.role;
      img.classList.toggle('is-active', active);
      img.classList.toggle('active', active);
    });
    $('vault-center-wrap').classList.toggle('is-wide', state.role === 'organization' && state.mode === 'request');
    $('vault-footer').textContent = state.role === 'organization'
      ? 'Quiet infrastructure for language teams · Reviewed access · SSO ready'
      : 'Infrastructure for human interpreters · Private by default · No calls, no recordings';
  }
  function renderTabs() {
    const tabs = $('modeTabs');
    tabs.style.display = state.mode === 'sso' ? 'none' : 'flex';
    tabs.replaceChildren();
    for (const [id, label] of config[state.role].tabs) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'mode-tab' + (state.mode === id ? ' is-active active' : '');
      button.textContent = label;
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-selected', String(state.mode === id));
      button.addEventListener('click', () => { if (!state.busy) {state.mode = id; state.showPassword = false; renderCopy(); renderForm();} });
      tabs.append(button);
    }
  }
  function renderForm() {
    renderTabs(); message('');
    const fields = $('dynamicFields');
    $('ssoBlock').style.display = state.role === 'organization' && state.mode === 'signin' ? 'block' : 'none';
    if (state.mode === 'signin') {
      $('cardTitle').textContent = 'Welcome back';
      $('cardSub').textContent = state.role === 'interpreter' ? 'Sign in to review your terms, check your audio, and enter your session.' : 'Sign in to manage requests and your team.';
      fields.innerHTML = emailField() + passwordField(false) + '<div class="options-row"><label class="check-label"><input type="checkbox" id="rememberInput"><span>Remember me on this device</span></label>' + (state.role === 'interpreter' ? '<button type="button" class="text-link-btn" id="resetPasswordLink">Reset password</button>' : '') + '</div>';
    } else if (state.mode === 'signup') {
      $('cardTitle').textContent = 'Create your workspace';
      $('cardSub').textContent = 'Set up your personal glossary, session briefs, and audio checks in under a minute.';
      fields.innerHTML = ghostField({ id: 'nameInput', label: 'Full name', field: 'fullName', autocomplete: 'name' }) + '</div>' + emailField() +
        '<div class="form-grid-2"><div class="field-group"><label class="field-label" for="languageFrom">First language</label><input class="field-input" id="languageFrom" list="languageOptions" placeholder="Choose or type" autocomplete="off" required></div><div class="field-group"><label class="field-label" for="languageTo">Second language</label><input class="field-input" id="languageTo" list="languageOptions" placeholder="Choose or type" autocomplete="off" required></div></div><datalist id="languageOptions"></datalist><div class="field-group"><label class="field-label" for="specialtyInput">Primary focus</label><select class="field-select" id="specialtyInput"><option>Medical</option><option>Legal</option><option>Executive</option><option>Community</option></select></div><p class="field-helper">Language and focus selections are a design preview and are not saved yet.</p>' + passwordField(true) + '<p class="field-helper">Use at least 12 characters. Common breached passwords are blocked.</p>';
      const options = $('languageOptions');
      languages.forEach(language => { const option=document.createElement('option'); option.value=language; options.append(option); });
    } else if (state.mode === 'forgot') {
      $('cardTitle').textContent = 'Reset your password';
      $('cardSub').textContent = 'Enter the email linked to your workspace and we will send a recovery link.';
      fields.innerHTML = emailField();
    } else if (state.mode === 'request') {
      $('cardTitle').textContent = 'Request organization access';
      $('cardSub').textContent = 'Tell us about your team. We review every request.';
      fields.innerHTML = '<div class="form-grid-2">' + ghostField({ id: 'orgNameInput', label: 'Organization name', field: 'orgName', autocomplete: 'organization' }) + '</div>' + ghostField({ id: 'emailInput', label: 'Coordinator email', field: 'coordEmail', type: 'email', autocomplete: 'email' }) + '</div></div>' +
        '<div class="form-grid-2"><div class="field-group"><label class="field-label" for="typeInput">Type of organization</label><select class="field-select" id="typeInput"><option>Clinic or hospital</option><option>Legal or court services</option><option>Government or municipal</option><option>NGO or resettlement</option><option>Enterprise / conference</option><option>Other</option></select></div><div class="field-group"><label class="field-label" for="volumeInput">Monthly interpreting sessions</label><select class="field-select" id="volumeInput"><option>1–10</option><option>11–50</option><option>51–200</option><option>200+</option></select></div></div>' +
        '<div class="form-grid-2">' + ghostField({ id: 'languagesInput', label: 'Main languages you need', field: 'languages' }) + '</div>' + ghostField({ id: 'countryInput', label: 'Country / region', field: 'region', autocomplete: 'country-name' }) + '</div></div>' +
        ghostField({ id: 'howInput', label: 'How do you book interpreters today?', field: 'bookingWorkflow', area: true }) + '<div class="field-helper">Please leave out patient or client identifiers.</div></div>' +
        '<div class="field-group"><label class="check-label"><input type="checkbox" id="org-consent" required><span>I consent to VOXRELAY storing this access request to review and follow up <span class="nowrap-link">(<button type="button" class="inline-link" id="privacyOpenBtn">Privacy notice</button>).</span></span></label></div>';
    } else {
      $('cardTitle').textContent = 'Organization SSO';
      $('cardSub').textContent = 'Single sign-on is not enabled for this workspace yet.';
      fields.innerHTML = '<div class="field-group"><label class="field-label" for="ssoDomainInput">Organization domain</label><input class="field-input" id="ssoDomainInput" placeholder="riversidehealth.org"></div><p class="field-helper">Please use email and password for now.</p><button type="button" class="btn-ghost" id="backFromSsoBtn">← Use email &amp; password instead</button>';
      $('backFromSsoBtn').onclick = () => {state.mode='signin'; renderCopy(); renderForm();};
    }
    $('pwToggleBtn')?.addEventListener('click', () => {
      state.showPassword = !state.showPassword;
      $('passwordInput').type = state.showPassword ? 'text' : 'password';
      $('pwToggleBtn').textContent = state.showPassword ? 'Hide' : 'Show';
      $('pwToggleBtn').setAttribute('aria-label', state.showPassword ? 'Hide password' : 'Show password');
    });
    $('resetPasswordLink')?.addEventListener('click', () => {
      if (!state.busy) { state.mode = 'forgot'; state.showPassword = false; renderCopy(); renderForm(); }
    });
    setBusy(false);
    initTypewriters();
  }
  function safeReturnTo() {
    const raw = params.get('returnTo');
    if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return '/app';
    try {
      const parsed = new URL(raw, location.origin);
      if (parsed.origin !== location.origin || !['/app','/onboarding','/status'].some(p => parsed.pathname === p || parsed.pathname.startsWith(p + '/'))) return '/app';
      return parsed.pathname + parsed.search + parsed.hash;
    } catch { return '/app'; }
  }
  function requestHostedSignIn(email, password, remember) {
    if (!window.parent || window.parent === window) return Promise.resolve(null);
    return new Promise(resolve => {
      const requestId = String(Date.now()) + '-' + Math.random().toString(36).slice(2);
      let settled = false;
      const timer = window.setTimeout(() => finish({ handled: true, error: 'Sign-in is taking too long. Please try again.' }), 30000);
      function finish(result) {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        window.removeEventListener('message', onMessage);
        resolve(result);
      }
      function onMessage(ev) {
        if (ev.origin !== window.location.origin || ev.source !== window.parent) return;
        const d = ev.data;
        if (!d || d.type !== 'voxrelay-auth-signin-result' || d.requestId !== requestId) return;
        finish({ handled: d.handled === true, error: typeof d.error === 'string' ? d.error : '' });
      }
      window.addEventListener('message', onMessage);
      try {
        window.parent.postMessage({
          type: 'voxrelay-auth-signin-request',
          requestId,
          email,
          password,
          rememberMe: remember,
          workspace: state.role
        }, window.location.origin);
      } catch {
        finish({ handled: true, error: 'Sign-in service is unavailable. Please try again.' });
      }
    });
  }
  function checked(id){return Boolean($(id)?.checked);}
  function entered(user) {
    if (window.parent !== window) window.parent.postMessage({type:'voxrelay-auth-success', user, role:state.role}, location.origin);
    else location.href = safeReturnTo();
  }
  async function submit() {
    if (state.busy) return;
    message('');
    if (state.mode === 'sso') {message('SSO is not enabled for this workspace yet. Please use email and password.'); return;}
    const email = value('emailInput'), password = $('passwordInput')?.value || '';
    if (!email || !/^[^\s@]+@[^\s@]+$/.test(email)) {message('Please enter a valid work email address.'); return;}
    if (state.mode === 'signin' && !password) {message('Please enter your password.'); return;}
    if (state.mode === 'signup' && (!value('nameInput') || password.length < 12)) {message(!value('nameInput') ? 'Please enter your full name.' : 'Use at least 12 characters for your password.'); return;}
    if (state.mode === 'signup' && (!value('languageFrom') || !value('languageTo'))) {message('Choose or type both languages in your pair.'); return;}
    if (state.mode === 'request' && !value('orgNameInput')) {message('Please enter your organization name.'); return;}
    if (state.mode === 'request' && !checked('org-consent')) {message('Please confirm consent to submit your organization access request.'); return;}
    let url='/api/auth', payload;
    if (state.mode === 'forgot') payload={action:'forgot_password',email};
    else if (state.mode === 'signin') payload={action:'signin',email,password,rememberMe:Boolean($('rememberInput')?.checked),workspace:state.role};
    else if (state.mode === 'signup') payload={action:'signup',email,password,fullName:value('nameInput'),rememberMe:false};
    else {
      url='/api/contact'; const org=value('orgNameInput');
      payload={name:org,email,audience:'organization',organization:org,country:value('countryInput'),languages:value('languagesInput'),message:`Type: ${value('typeInput')}\nMonthly volume: ${value('volumeInput')}\nHow they book today: ${value('howInput') || 'Not specified'}`,consent:checked('org-consent'),locale:'en'};
    }
    setBusy(true);
    if (window.parent !== window) window.parent.postMessage({type:'voxrelay-auth-loading', active:true, purpose:state.mode === 'signup' ? 'signup' : state.mode === 'request' ? 'create' : 'signin'}, location.origin);
    try {
      if (state.mode === 'signin') {
        const hosted = await requestHostedSignIn(email, password, Boolean($('rememberInput')?.checked));
        if (hosted && hosted.handled) {
          if (hosted.error) message(hosted.error);
          return;
        }
      }
      const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',body:JSON.stringify(payload)});
      const data=await response.json().catch(() => ({}));
      if (!response.ok) {
        const fallback=state.mode==='signin' && response.status===401 ? 'Invalid email or password.' : state.mode==='signin' && response.status>=500 ? 'Sign-in service unavailable. Please try again later.' : 'Unable to complete the request. Please try again.';
        let msg = typeof data.error === 'string' ? data.error : fallback;
        if (data.hint === 'local_only_no_supabase') {
          msg = 'We could not sign you in: no local account matched that email, and hosted sign-in is unavailable right now. Try creating an account, or contact support if this keeps happening.';
        }
        message(msg); return;
      }
      if (state.mode === 'request') {message('Request received. We’ll review it and follow up by email.', true); form.reset(); initTypewriters(); return;}
      if (state.mode === 'forgot') {message(typeof data.message === 'string' && data.message ? data.message : 'If an account matches that email, a password reset link has been sent.', true); form.reset(); initTypewriters(); return;}
      if (data.requiresConfirmation) {message('Please confirm your email before signing in. Check your inbox and spam folder.', true); return;}
      if (!data.user?.id) {message('The service did not return a signed-in account. Please try again.'); return;}
      entered(data.user);
    } catch {message('Something went wrong. Please try again.');}
    finally {
      setBusy(false);
      if (window.parent !== window) window.parent.postMessage({type:'voxrelay-auth-loading', active:false}, location.origin);
    }
  }
  form.addEventListener('submit', event => {event.preventDefault(); void submit();});
  function changeRole(role) {
    if (state.busy || state.role === role) return;
    state.role=role; state.mode='signin'; state.showPassword=false;
    history.replaceState(null, '', location.pathname + location.search + '#' + role);
    renderCopy(); renderForm();
  }
  $('roleInterpreterBtn').addEventListener('click', () => changeRole('interpreter'));
  $('roleOrgBtn').addEventListener('click', () => changeRole('organization'));
  $('ssoBtn').addEventListener('click', () => {if (!state.busy) {state.mode='sso'; renderCopy(); renderForm();}});
  window.addEventListener('hashchange', () => {
    const role=location.hash === '#organization' ? 'organization' : 'interpreter';
    if (!state.busy && role !== state.role) {state.role=role; state.mode='signin'; renderCopy(); renderForm();}
  });
  // Privacy notice modal
  const privacyModal = $('privacy-modal');
  const closePrivacy = () => privacyModal.classList.remove('is-open');
  document.addEventListener('click', event => {
    if (event.target.closest('#privacyOpenBtn')) {
      privacyModal.classList.add('is-open');
      return;
    }
    if (event.target.closest('#close-privacy-btn') || event.target === privacyModal) closePrivacy();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closePrivacy();
  });
  // Back-to-home ghost button (the wordmark anchor keeps its guarded handler
  // above; standalone it is a plain link to "/").
  $('backHomeBtn').addEventListener('click', () => {
    if (window.parent !== window) window.parent.postMessage({ type: 'voxrelay-auth-home' }, location.origin);
    else location.href = '/';
  });
  // Motion: honor the OS setting and the host app's Pause motion signal
  // (forwarded by the parent frame as a voxrelay-auth-motion message).
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  function applyMotionPause() {
    const paused = motionPaused || Boolean(reduced?.matches);
    document.body.classList.toggle('vr-auth-paused', paused);
    if (paused) clearTypewriters();
    else initTypewriters();
  }
  reduced?.addEventListener?.('change', applyMotionPause);
  window.addEventListener('message', ev => {
    if (ev.origin !== window.location.origin) return;
    const d = ev.data;
    if (!d || d.type !== 'voxrelay-auth-motion') return;
    motionPaused = Boolean(d.paused);
    applyMotionPause();
  });
  renderCopy(); renderForm();
  applyMotionPause();
  if (window.parent !== window) window.parent.postMessage({type:'voxrelay-auth-ready'}, location.origin);
})();
