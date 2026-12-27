(() => {
  const API = '/api/v1';
  // TRY-26: branding publik + fallback default; dipanggil sekali di awal agar
  // tetap berjalan di semua rute (termasuk tautan tryout tidak valid / pendaftaran).
  applyBranding();
  const IMAGE_ONLY_STEM = '[Gambar soal]';
  const RESERVED_SLUGS = new Set([
    'api', 'assets', 'health', 'favicon.ico', 'robots.txt', 'login', 'admin', 'tryout', 'daftar'
  ]);
  function resolveRoute() {
    const parts = window.location.pathname.split('/').filter(Boolean);
    const first = (parts[0] || '').toLowerCase();
    if (first === 'daftar') {
      const slug = (parts[1] || '').toLowerCase();
      if (/^[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?$/.test(slug) && !RESERVED_SLUGS.has(slug)) {
        return { mode: 'register', slug };
      }
      return { mode: 'register', slug: null };
    }
    if (!first || RESERVED_SLUGS.has(first)) return { mode: 'login', slug: null };
    const slug = first.toLowerCase();
    return /^[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?$/.test(slug)
      ? { mode: 'login', slug }
      : { mode: 'login', slug: null };
  }
  const ROUTE = resolveRoute();
  const TRYOUT_SLUG = ROUTE.slug;

  const state = {
    sessions: [],
    activeSessionId: null,
    questions: [],
    page: 1,
    total: 0,
    activeId: null,
    answers: {},
    answerPayloads: {},
    answerMeta: {},
    activeDetail: null,
    cbtMode: false,
    attempt: null,
    flags: new Set(),
    locked: false,
    timerId: null,
    fullscreenArmed: false,
    pendingSaves: new Set(),
    dirtyServerDrafts: new Map(),
    unsentCbtDrafts: new Map(),
    serverDraftTimer: null,
    localDraftSavedAt: 0,
    lastFocusLossAt: 0,
    suppressFocusViolations: false,
    suppressViolations: false,
    username: '',
    turnstileSiteKey: null,
    turnstileTokens: { login: '', register: '' }
  };

  const elements = {
    listStatus: document.getElementById('listStatus'),
    sessionTabs: document.getElementById('sessionTabs'),
    completionPanel: document.getElementById('completionPanel'),
    resultPanel: document.getElementById('resultPanel'),
    resultBody: document.getElementById('resultBody'),
    completionMessage: document.getElementById('completionMessage'),
    nextSessionButton: document.getElementById('nextSessionButton'),
    exitSessionButton: document.getElementById('exitSessionButton'),
    questionList: document.getElementById('questionList'),
    loadMore: document.getElementById('loadMore'),
    questionBody: document.getElementById('questionBody'),
    nav: document.getElementById('nav'),
    toast: document.getElementById('toast'),
    confirmOverlay: document.getElementById('confirmOverlay'),
    confirmMessage: document.getElementById('confirmMessage'),
    confirmAccept: document.getElementById('confirmAccept'),
    confirmCancel: document.getElementById('confirmCancel'),
    loginGate: document.getElementById('loginGate'),
    loginForm: document.getElementById('loginForm'),
    loginUsername: document.getElementById('loginUsername'),
    loginPassword: document.getElementById('loginPassword'),
    loginError: document.getElementById('loginError'),
    tryoutSlugLabel: document.getElementById('tryoutSlugLabel'),
    loginButton: document.getElementById('loginButton'),
    appHeader: document.getElementById('appHeader'),
    appMain: document.getElementById('appMain'),
    userLabel: document.getElementById('userLabel'),
    logoutButton: document.getElementById('logoutButton'),
    timerDisplay: document.getElementById('timerDisplay'),
    cbtStatus: document.getElementById('cbtStatus'),
    saveStatus: document.getElementById('saveStatus'),
    finalizeButton: document.getElementById('finalizeButton'),
    fullscreenButton: document.getElementById('fullscreenButton'),
    registerGate: document.getElementById('registerGate'),
    registerInfo: document.getElementById('registerInfo'),
    registerForm: document.getElementById('registerForm'),
    registerError: document.getElementById('registerError'),
    registerResult: document.getElementById('registerResult'),
    registerButton: document.getElementById('registerButton'),
    regDidikFields: document.getElementById('regDidikFields'),
    regDidikPassword: document.getElementById('regDidikPassword'),
    regProofWrap: document.getElementById('regProofWrap'),
    regProof: document.getElementById('regProof'),
    regBimbelIdWrap: document.getElementById('regBimbelIdWrap'),
    regBimbelUsername: document.getElementById('regBimbelUsername'),
    statusCheckForm: document.getElementById('statusCheckForm'),
    statusToken: document.getElementById('statusToken'),
    statusResult: document.getElementById('statusResult')
  };

  class SessionError extends Error {
    constructor(message, status) {
      super(message);
      this.status = status;
    }
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  function toast(message, isError = false) {
    elements.toast.textContent = message;
    elements.toast.className = isError ? 'toast error' : 'toast ok';
    elements.toast.hidden = false;
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(() => { elements.toast.hidden = true; }, 3500);
  }

  async function askConfirmation(message) {
    const previous = state.suppressFocusViolations;
    const previousFocus = document.activeElement;
    elements.confirmMessage.textContent = message;
    elements.confirmOverlay.hidden = false;
    try {
      return await new Promise((resolve) => {
        const close = (result) => {
          elements.confirmAccept.removeEventListener('click', accept);
          elements.confirmCancel.removeEventListener('click', cancel);
          document.removeEventListener('keydown', onKeydown);
          elements.confirmOverlay.hidden = true;
          if (previousFocus?.isConnected && !previousFocus.hidden) previousFocus.focus();
          resolve(result);
        };
        const accept = () => close(true);
        const cancel = () => close(false);
        const onKeydown = (event) => {
          if (event.key === 'Escape') cancel();
        };
        elements.confirmAccept.addEventListener('click', accept);
        elements.confirmCancel.addEventListener('click', cancel);
        document.addEventListener('keydown', onKeydown);
        state.suppressFocusViolations = true;
        try {
          elements.confirmAccept.focus();
        } finally {
          state.suppressFocusViolations = previous;
        }
      });
    } finally {
      state.suppressFocusViolations = previous;
    }
  }

  function renderFinalizeButton() {
    elements.finalizeButton.textContent = isCbt() ? 'Selesai & Kumpulkan' : 'Kirim Semua Jawaban';
    elements.finalizeButton.hidden = state.locked;
  }

  async function api(path, options = {}) {
    const response = await fetch(`${API}${path}`, { credentials: 'include', ...options });
    const body = await response.json().catch(() => ({}));
    if (response.status === 401 || response.status === 403) {
      throw new SessionError(body?.error?.message ?? `HTTP ${response.status}`, response.status);
    }
    if (!response.ok) {
      const error = new Error(body?.error?.message ?? `HTTP ${response.status}`);
      error.status = response.status;
      throw error;
    }
    return body.data;
  }

  async function publicApi(path, options = {}) {
    const response = await fetch(`${API}${path}`, options);
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(body?.error?.message ?? `HTTP ${response.status}`);
      error.status = response.status;
      throw error;
    }
    return body.data;
  }

  function sessionMessage(error) {
    const message = String(error?.message ?? '');
    if (/tautan|sesi|link/i.test(message)) return message;
    return error.status === 403
      ? 'Akun Anda tidak memiliki akses tryout.'
      : 'Sesi berakhir. Silakan masuk kembali.';
  }

  function withSession(payload = {}) {
    const result = { ...payload };
    if (state.activeSessionId != null) result.session_id = state.activeSessionId;
    return result;
  }

  function sessionQuery(prefix) {
    return state.activeSessionId == null
      ? ''
      : `${prefix}session_id=${encodeURIComponent(state.activeSessionId)}`;
  }

  function activeSession() {
    return state.sessions.find((session) => Number(session.id) === Number(state.activeSessionId)) ?? null;
  }

  function nextSession() {
    return state.sessions.find((session) => !session.completed
      && Number(session.id) !== Number(state.activeSessionId)) ?? null;
  }

  function questionId(question) {
    return question?.question_id ?? question?.id;
  }

  function isCbt() {
    return state.cbtMode;
  }

  function showLogin(message = '') {
    elements.appHeader.hidden = true;
    elements.appMain.hidden = true;
    elements.loginGate.hidden = false;
    elements.loginError.hidden = !message;
    elements.loginError.textContent = message;
    elements.loginPassword.value = '';
    elements.completionPanel.hidden = true;
    const passwordGate = document.getElementById('passwordGate');
    if (passwordGate) passwordGate.hidden = true;
    const hubPanel = document.getElementById('hubPanel');
    if (hubPanel) hubPanel.hidden = true;
  }

  function showApp(session) {
    elements.loginGate.hidden = true;
    elements.appHeader.hidden = false;
    elements.appMain.hidden = false;
    const hubPanel = document.getElementById('hubPanel');
    if (hubPanel) hubPanel.hidden = true;
    const sessionSlug = session.tryout_session_slug ?? TRYOUT_SLUG;
    state.username = session.user?.username || '';
    elements.userLabel.textContent = `${session.user.username}${sessionSlug ? ` · ${sessionSlug}` : ''}`;
  }

  function showPasswordGate() {
    elements.registerGate.hidden = true;
    elements.loginGate.hidden = true;
    elements.appHeader.hidden = true;
    elements.appMain.hidden = true;
    const hubPanel = document.getElementById('hubPanel');
    if (hubPanel) hubPanel.hidden = true;
    const gate = document.getElementById('passwordGate');
    if (gate) gate.hidden = false;
    document.getElementById('currentPassword')?.focus();
  }

  function renderTurnstileWidget(containerId, tokenKey) {
    const container = document.getElementById(containerId);
    const siteKey = state.turnstileSiteKey;
    if (!container || !siteKey) return;
    container.hidden = false;
    const render = () => {
      if (window.turnstile && !container.dataset.rendered) {
        container.dataset.rendered = '1';
        window.turnstile.render(container, {
          sitekey: siteKey,
          callback: (token) => { state.turnstileTokens[tokenKey] = token; },
          'expired-callback': () => { state.turnstileTokens[tokenKey] = ''; }
        });
      }
    };
    if (window.turnstile) { render(); return; }
    let script = document.querySelector('script[src*="challenges.cloudflare.com/turnstile"]');
    if (!script) {
      script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.onload = render;
      document.head.append(script);
    } else {
      script.addEventListener('load', render);
    }
  }

  function showHub(sessions) {
    elements.registerGate.hidden = true;
    elements.loginGate.hidden = true;
    elements.appHeader.hidden = true;
    elements.appMain.hidden = true;
    const passwordGate = document.getElementById('passwordGate');
    if (passwordGate) passwordGate.hidden = true;
    const panel = document.getElementById('hubPanel');
    const list = document.getElementById('hubSessionList');
    const status = document.getElementById('hubStatus');
    if (!panel || !list) return;
    panel.hidden = false;
    if (status) {
      status.textContent = sessions.length
        ? `${sessions.length} sesi terikat akun Anda — pilih sesi untuk membuka halaman pengerjaannya.`
        : 'Belum ada sesi yang ditetapkan untuk akun Anda. Minta tautan sesi kepada administrator.';
    }
    list.replaceChildren();
    for (const session of sessions) {
      const row = document.createElement('div');
      row.className = 'result-item';
      const title = resultTextElement('p', 'result-item-title', `${session.event_name || 'Tryout'} — ${session.session_name || 'Sesi'}`);
      const metaBits = [session.status || '', session.completed ? 'Sudah selesai' : ''].filter(Boolean);
      if (session.summary?.percent !== null && session.summary?.percent !== undefined) {
        metaBits.push(`Skor ${session.summary.percent}%`);
      }
      const meta = resultTextElement('p', 'muted', metaBits.join(' · '));
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'small';
      button.textContent = session.completed ? 'Buka Sesi (lihat hasil)' : 'Kerjakan Sesi';
      button.addEventListener('click', async () => {
        button.disabled = true;
        try {
          const data = await api('/participant-account/bind-session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ slug: session.slug })
          });
          window.location.href = data.url;
        } catch (error) {
          button.disabled = false;
          if (String(error?.message ?? '').includes('Password harus diganti')) showPasswordGate();
          else toast(error.message, true);
        }
      });
      row.append(title, meta, button);
      list.append(row);
    }
  }

  async function checkHubSession() {
    try {
      const data = await api('/participant-account/sessions');
      showHub(data.sessions || []);
      return true;
    } catch (error) {
      const message = String(error?.message ?? '');
      if (message.includes('Password harus diganti')) {
        showPasswordGate();
        return false;
      }
      showLogin(error instanceof SessionError ? '' : message);
      return false;
    }
  }

  async function checkSession() {
    if (!TRYOUT_SLUG) return checkHubSession();
    try {
      const session = await api('/auth/me');
      const sessionSlug = session.tryout_session_slug;
      if (!sessionSlug || String(sessionSlug).toLowerCase() !== TRYOUT_SLUG) {
        showLogin('Tautan tryout lama tidak berlaku. Gunakan tautan sesi yang dibagikan administrator.');
        return false;
      }
      if (session.user?.must_change_password) {
        showPasswordGate();
        return false;
      }
      showApp(session);
      await loadSessions(session);
      return true;
    } catch (error) {
      if (error.status === 401) showLogin();
      else showLogin(error instanceof SessionError ? sessionMessage(error) : error.message);
      return false;
    }
  }

  function normalizeSessions(data) {
    const raw = Array.isArray(data) ? data : data?.sessions ?? [];
    return raw.filter((session) => session && session.id != null).map((session) => ({
      id: Number(session.id),
      name: session.name ?? `Sesi ${session.id}`,
      slug: session.slug ?? '',
      mapel_code: session.mapel_code ?? '',
      status: session.status ?? '',
      completed: Boolean(session.completed ?? session.is_completed)
    }));
  }

  function renderSessions() {
    elements.sessionTabs.replaceChildren();
    elements.sessionTabs.hidden = true;
  }

  async function loadSessions(authSession) {
    let sessions;
    try {
      sessions = normalizeSessions(await api('/presentation/sessions'));
    } catch (error) {
      if (error instanceof SessionError) {
        showLogin(sessionMessage(error));
        return false;
      }
      if (error.status === 404 && Number(authSession?.tryout_session_id) > 0) {
        sessions = [{
          id: Number(authSession.tryout_session_id),
          name: authSession.tryout_name ?? 'Sesi tryout',
          slug: authSession.tryout_session_slug ?? authSession.tryout_slug ?? '',
          mapel_code: '',
          status: '',
          completed: false
        }];
      } else {
        elements.listStatus.textContent = 'Gagal memuat daftar sesi.';
        toast(error.message, true);
        return false;
      }
    }
    state.sessions = sessions.filter((session) =>
      (session.slug && String(session.slug).toLowerCase() === TRYOUT_SLUG)
      || Number(session.id) === Number(authSession?.tryout_session_id)
    );
    renderSessions();
    if (!sessions.length) {
      elements.listStatus.textContent = 'Sesi dari tautan ini tidak tersedia untuk akun ini.';
      elements.questionBody.textContent = 'Belum ada sesi yang dapat dikerjakan.';
      elements.questionBody.className = 'question-body empty';
      return true;
    }
    const firstOpen = state.sessions.find((session) => !session.completed);
    if (!firstOpen) {
      elements.listStatus.textContent = 'Sesi ini sudah selesai.';
      elements.questionBody.textContent = 'Sesi ini sudah selesai. Silakan keluar.';
      elements.questionBody.className = 'question-body empty';
      elements.completionMessage.textContent = 'Sesi ini selesai. Silakan keluar.';
      elements.nextSessionButton.hidden = true;
      elements.nextSessionButton.disabled = true;
      elements.completionPanel.hidden = false;
      loadResult();
      return true;
    }
    await activateSession(firstOpen.id);
    return true;
  }

  async function activateSession(id) {
    const session = state.sessions.find((item) => Number(item.id) === Number(id));
    if (!session || session.completed) return false;
    if (session.slug && String(session.slug).toLowerCase() !== TRYOUT_SLUG) return false;
    if (state.activeSessionId === session.id && !state.locked) return true;
    resetSessionState();
    state.activeSessionId = session.id;
    renderSessions();
    elements.listStatus.textContent = `Sesi ${session.name}: memuat soal…`;
    try {
      const cbtStarted = await startCbt();
      if (!cbtStarted) await loadQuestions(1);
      return true;
    } catch (error) {
      if (error instanceof SessionError) showLogin(sessionMessage(error));
      else {
        elements.listStatus.textContent = 'Gagal memuat soal sesi ini.';
        toast(error.message, true);
      }
      return false;
    }
  }

  function markSessionComplete() {
    const session = activeSession();
    if (session) session.completed = true;
    renderSessions();
    elements.nav.replaceChildren();
    elements.finalizeButton.hidden = true;
    elements.finalizeButton.disabled = false;
    elements.completionMessage.textContent = 'Sesi ini selesai. Silakan keluar.';
    elements.nextSessionButton.hidden = true;
    elements.nextSessionButton.disabled = true;
    elements.completionPanel.hidden = false;
    loadResult();
  }

  function resultTextElement(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = text ?? '';
    return node;
  }

  function renderResult(data) {
    const panel = elements.resultPanel;
    const body = elements.resultBody;
    if (!panel || !body) return;
    body.replaceChildren();
    if (!data?.visible) { panel.hidden = true; return; }
    const summary = data.summary || {};
    const percentLine = summary.percent === null || summary.percent === undefined
      ? 'Belum ada jawaban yang dinilai.'
      : `Skor Anda: ${summary.percent}% — ${summary.correct} tepat dari ${summary.graded} soal yang dinilai.`;
    body.append(resultTextElement('p', 'result-score', percentLine));
    const bits = [`${summary.answered ?? 0} soal dijawab`, `${summary.total_questions ?? 0} soal dalam sesi`];
    if (summary.pending > 0) bits.push(`${summary.pending} esai menunggu penilaian`);
    if (data.submitted_at) bits.push(`Terkirim ${new Date(data.submitted_at).toLocaleString('id-ID')}`);
    body.append(resultTextElement('p', 'muted', bits.join(' · ')));
    if (Array.isArray(data.questions)) {
      for (const question of data.questions) {
        const item = document.createElement('div');
        item.className = 'result-item';
        item.append(resultTextElement('p', 'result-item-title', `${question.position}. ${question.stem || ''}`));
        if (question.stimulus) {
          item.append(resultTextElement('p', 'result-line', `Stimulus: ${question.stimulus}`));
        }
        if (question.image_url) {
          const image = document.createElement('img');
          image.src = question.image_url;
          image.alt = 'Gambar soal';
          image.className = 'question-image';
          item.append(image);
        }
        const status = question.grading_status === 'pending'
          ? ['result-status-pending', 'Menunggu penilaian']
          : (question.is_correct
            ? ['result-status-correct', 'Tepat']
            : ['result-status-wrong', 'Belum tepat']);
        item.append(resultTextElement('p', status[0], status[1]));
        if (Array.isArray(question.statement_details) && question.statement_details.length) {
          const list = document.createElement('ul');
          list.className = 'result-statements';
          for (const statement of question.statement_details) {
            const li = document.createElement('li');
            li.textContent = `${statement.text} — Jawaban Anda: ${statement.your_answer}; Kunci: ${statement.correct_answer} (${statement.is_correct ? 'tepat' : 'belum tepat'})`;
            list.append(li);
          }
          item.append(list);
        } else {
          item.append(resultTextElement('p', 'result-line', `Jawaban Anda: ${question.your_answer ?? '—'}`));
        }
        if (question.correct_answer) {
          item.append(resultTextElement('p', 'result-line', `Kunci: ${question.correct_answer}`));
        }
        if (question.grade_note) {
          item.append(resultTextElement('p', 'result-line', `Catatan penilai: ${question.grade_note}`));
        }
        if (question.explanation) {
          item.append(resultTextElement('p', 'result-line muted', `Pembahasan: ${question.explanation}`));
        }
        body.append(item);
      }
    }
    const printBtn = document.createElement('button');
    printBtn.type = 'button';
    printBtn.className = 'print-btn';
    printBtn.textContent = 'Cetak Hasil';
    printBtn.addEventListener('click', () => window.print());
    body.append(printBtn);
    renderMathInTextNodes(body);
    panel.hidden = false;
  }

  async function loadResult() {
    try {
      const data = await api(`/presentation/result${sessionQuery('?')}`);
      renderResult(data);
    } catch (error) {
      if (error instanceof SessionError) { showLogin(sessionMessage(error)); return; }
      toast(error.message, true);
    }
  }

  async function continueNextSession() {
    return false;
  }

  async function handleLogin(event) {
    event.preventDefault();
    elements.loginButton.disabled = true;
    elements.loginError.hidden = true;
    try {
      if (!TRYOUT_SLUG) {
        const data = await api('/participant-account/login-hub', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: elements.loginUsername.value,
            password: elements.loginPassword.value,
            cf_turnstile_token: state.turnstileTokens.login || undefined
          })
        });
        if (data.user?.must_change_password) {
          showPasswordGate();
          return;
        }
        await checkSession();
        return;
      }
      await api('/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: elements.loginUsername.value,
          password: elements.loginPassword.value,
          tryout_slug: TRYOUT_SLUG,
          cf_turnstile_token: state.turnstileTokens.login || undefined
        })
      });
      await checkSession();
    } catch (error) {
      const message = error instanceof SessionError
        ? error.message
        : 'Nama/email atau PIN/password salah.';
      showLogin(message);
    } finally {
      elements.loginButton.disabled = false;
    }
  }

  async function handleLogout() {
    try {
      await api('/auth/logout', { method: 'POST', headers: { 'x-auth-scope': 'tryout' } });
    } finally {
      resetExamState();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      showLogin();
    }
  }

  function resetSessionState() {
    window.clearTimeout(state.timerId);
    state.questions = [];
    state.page = 1;
    state.total = 0;
    state.activeId = null;
    state.answers = {};
    state.answerPayloads = {};
    state.answerMeta = {};
    state.activeDetail = null;
    state.cbtMode = false;
    state.attempt = null;
    state.flags = new Set();
    state.locked = false;
    state.fullscreenArmed = false;
    state.pendingSaves = new Set();
    state.dirtyServerDrafts = new Map();
    state.unsentCbtDrafts = new Map();
    window.clearTimeout(state.serverDraftTimer);
    state.serverDraftTimer = null;
    state.localDraftSavedAt = 0;
    state.lastFocusLossAt = 0;
    state.suppressViolations = false;
    elements.timerDisplay.hidden = true;
    elements.finalizeButton.hidden = true;
    elements.finalizeButton.disabled = false;
    elements.fullscreenButton.hidden = true;
    elements.cbtStatus.hidden = true;
    elements.loadMore.hidden = true;
    elements.questionList.replaceChildren();
    elements.nav.replaceChildren();
    elements.questionBody.textContent = 'Memuat soal…';
    elements.questionBody.className = 'question-body empty';
    elements.completionPanel.hidden = true;
    setSaveStatus('');
    if (elements.resultPanel) elements.resultPanel.hidden = true;
    if (elements.resultBody) elements.resultBody.replaceChildren();
  }

  function resetExamState() {
    clearLocalDraft();
    state.username = '';
    resetSessionState();
    state.sessions = [];
    state.activeSessionId = null;
    elements.sessionTabs.replaceChildren();
    elements.sessionTabs.hidden = true;
  }

  async function startCbt() {
    try {
      const payload = await api('/presentation/cbt/attempt/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(withSession())
      });
      state.cbtMode = true;
      state.attempt = payload.attempt;
      state.questions = payload.questions;
      state.total = payload.questions.length;
      state.answers = payload.answers ?? {};
      state.answerPayloads = {};
      state.answerMeta = {};
      state.activeDetail = null;
      state.flags = new Set(payload.flags ?? []);
      state.locked = payload.attempt.status !== 'in_progress';
      elements.loadMore.hidden = true;
      elements.timerDisplay.hidden = false;
      elements.cbtStatus.hidden = false;
      renderFinalizeButton();
      elements.fullscreenButton.hidden = !payload.attempt.cbt_require_fullscreen || state.locked;
      renderList();
      updateTimer();
      installCbtGuards();
      if (state.questions.length) {
        await openQuestion(questionId(state.questions[0]));
      } else {
        elements.questionBody.className = 'question-body empty';
        elements.questionBody.textContent = 'Belum ada soal pada tryout ini.';
      }
      if (state.locked) lockCbt();
      return true;
    } catch (error) {
      if (error instanceof SessionError) throw error;
      if (/CBT/i.test(error.message)) return false;
      throw error;
    }
  }

  function renderList() {
    elements.questionList.replaceChildren();
    state.questions.forEach((question, idx) => {
      const id = questionId(question);
      const answer = state.answers[String(id)];
      const answered = Array.isArray(answer) ? answer.length > 0 : Boolean(answer);
      const flagged = state.flags.has(String(id));
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'question-button';
      if (id === state.activeId) button.classList.add('active');
      if (answered) button.classList.add('answered');
      if (flagged) button.classList.add('flagged');
      button.addEventListener('click', () => openQuestion(id));

      const number = document.createElement('span');
      number.className = 'question-number';
      number.textContent = String(question.position ?? idx + 1);
      const title = document.createElement('span');
      title.className = 'question-stem';
      const stem = question.stem === IMAGE_ONLY_STEM ? 'Soal gambar' : question.stem;
      title.textContent = `${question.position ?? idx + 1}. ${stem}`;
      const meta = document.createElement('small');
      const details = [question.question_type, question.difficulty, answered ? 'Terjawab' : 'Belum dijawab'];
      if (flagged) details.push('Ragu-ragu');
      meta.textContent = details.filter(Boolean).join(' · ');
      button.setAttribute('aria-label', `Soal ${question.position ?? idx + 1}: ${details.filter(Boolean).join(', ')}`);
      button.append(number, title, meta);
      item.append(button);
      elements.questionList.append(item);
    });
    elements.listStatus.textContent = isCbt()
      ? `${state.questions.length} soal · ${state.flags.size} ditandai ragu-ragu`
      : state.questions.length
        ? `${state.questions.length} dari ${state.total} soal ditampilkan`
        : 'Belum ada soal yang tersedia.';
    elements.loadMore.hidden = isCbt() || state.questions.length >= state.total;
  }

  async function loadQuestions(page = 1, append = false) {
    elements.listStatus.textContent = 'Memuat daftar soal…';
    try {
      const data = await api(`/tryout/questions?page=${page}&limit=20${sessionQuery('&')}`);
      state.questions = append ? [...state.questions, ...data.questions] : data.questions;
      state.total = data.pagination.total;
      state.page = page;
      if (restoreLocalDraft()) setSaveStatus('Draft sebelumnya dipulihkan');
      await restoreServerDrafts();
      renderFinalizeButton();
      if (!state.activeId && state.questions.length) {
        await openQuestion(questionId(state.questions[0]));
      }
    } catch (error) {
      if (error instanceof SessionError) {
        showLogin(sessionMessage(error));
        return;
      }
      elements.listStatus.textContent = 'Gagal memuat daftar soal.';
      toast(error.message, true);
    }
  }

  function renderNavigation(index) {
    elements.nav.replaceChildren();
    if (index > 0) {
      const previous = document.createElement('button');
      previous.type = 'button';
      previous.textContent = 'Sebelumnya';
      previous.addEventListener('click', () => openQuestion(questionId(state.questions[index - 1])));
      elements.nav.append(previous);
    }
    if (index < state.questions.length - 1) {
      const next = document.createElement('button');
      next.type = 'button';
      next.textContent = 'Berikutnya';
      next.addEventListener('click', () => openQuestion(questionId(state.questions[index + 1])));
      elements.nav.append(next);
    }
  }

  async function openQuestion(id) {
    state.activeId = id;
    state.activeDetail = null;
    renderList();
    elements.questionBody.className = 'question-body empty';
    elements.questionBody.textContent = 'Memuat soal…';
    elements.nav.replaceChildren();
    if (isCbt()) {
      const index = state.questions.findIndex((item) => questionId(item) === id);
      if (index < 0) return;
      renderQuestion(state.questions[index], index);
      renderNavigation(index);
      return;
    }
    try {
      const detail = await api(`/presentation/questions/${id}${sessionQuery('?')}`);
      const index = state.questions.findIndex((item) => questionId(item) === id);
      renderQuestion(detail, index);
      renderNavigation(index);
    } catch (error) {
      if (error instanceof SessionError) {
        showLogin(sessionMessage(error));
        return;
      }
      elements.questionBody.className = 'question-body empty';
      elements.questionBody.textContent = `Gagal memuat soal: ${error.message}`;
      toast(error.message, true);
    }
  }

  function collectPayload(form, detail, requireComplete = true) {
    const statements = Array.isArray(detail.statements) ? detail.statements : [];
    if (detail.question_type === 'true_false' && statements.length) {
      const statementAnswers = statements
        .map((statement) => ({
          statement_id: statement.id,
          value: String(form.elements[`statement-${statement.id}`]?.value ?? '')
        }))
        .filter((item) => item.value);
      if (requireComplete && statementAnswers.length !== statements.length) {
        toast('Pilih Benar atau Salah untuk setiap pernyataan.', true);
        return null;
      }
      return { payload: { answers: statementAnswers }, savedValue: statementAnswers };
    }
    const chosen = Array.from(form.elements.answer ?? []).filter((input) => input.checked).map((input) => input.value);
    const text = String(form.elements.answer_text?.value ?? '').trim();
    const isMultipleAnswer = detail.question_type === 'multiple_answer';
    const answer = chosen.length ? (isMultipleAnswer ? chosen : chosen[0]) : '';
    return {
      payload: { answer, answer_text: text || null },
      savedValue: answer || text
    };
  }

  function setSaveStatus(text, isError = false) {
    if (!elements.saveStatus) return;
    elements.saveStatus.hidden = !text;
    elements.saveStatus.textContent = text || '';
    elements.saveStatus.classList.toggle('save-error', Boolean(isError));
  }

  function saveStamp() {
    return new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  function localDraftKey() {
    if (!state.username || state.cbtMode) return null;
    return `tryout-draft:${TRYOUT_SLUG || 'umum'}:${state.username}:${state.activeSessionId ?? 'utama'}`;
  }

  function persistLocalDraft() {
    const key = localDraftKey();
    if (!key) return;
    try {
      state.localDraftSavedAt = Date.now();
      window.localStorage.setItem(key, JSON.stringify({
        answers: state.answers,
        answerPayloads: state.answerPayloads,
        answerMeta: state.answerMeta,
        savedAt: state.localDraftSavedAt
      }));
    } catch { /* penyimpanan lokal tidak tersedia di perangkat ini */ }
  }

  function clearLocalDraft() {
    window.clearTimeout(state.serverDraftTimer);
    state.serverDraftTimer = null;
    state.dirtyServerDrafts = new Map();
    const key = localDraftKey();
    if (!key) return;
    try { window.localStorage.removeItem(key); } catch { /* abaikan */ }
  }

  function restoreLocalDraft() {
    const key = localDraftKey();
    if (!key) return false;
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return false;
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== 'object') return false;
      state.localDraftSavedAt = Number(saved.savedAt ?? 0);
      const known = new Set(state.questions.map((q) => String(questionId(q))));
      let restored = false;
      for (const [qid, value] of Object.entries(saved.answers || {})) {
        if (known.has(qid)) { state.answers[qid] = value; restored = true; }
      }
      for (const [qid, value] of Object.entries(saved.answerPayloads || {})) {
        if (known.has(qid)) state.answerPayloads[qid] = value;
      }
      for (const [qid, value] of Object.entries(saved.answerMeta || {})) {
        if (known.has(qid)) state.answerMeta[qid] = value;
      }
      return restored;
    } catch { return false; }
  }

  async function saveDraft(id, payload, savedValue) {
    state.answers[String(id)] = savedValue;
    state.unsentCbtDrafts.set(String(id), payload);
    renderList();
    setSaveStatus('Menyimpan jawaban…');
    let failed = false;
    const request = api('/presentation/cbt/attempt/autosave', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(withSession({ question_id: id, ...payload }))
    }).catch((error) => {
      failed = true;
      setSaveStatus('Gagal menyimpan jawaban', true);
      toast(error.message, true);
    }).finally(() => {
      if (state.unsentCbtDrafts.get(String(id)) === payload) state.unsentCbtDrafts.delete(String(id));
      state.pendingSaves.delete(request);
      if (!failed && state.pendingSaves.size === 0 && !state.locked) {
        setSaveStatus(`Jawaban tersimpan ${saveStamp()}`);
      }
    });
    state.pendingSaves.add(request);
    return request;
  }

  function rememberLocalAnswer(id, detail, collected) {
    state.answers[String(id)] = collected.savedValue;
    state.answerPayloads[String(id)] = collected.payload;
    state.answerMeta[String(id)] = {
      question_type: detail.question_type,
      statement_count: Array.isArray(detail.statements) ? detail.statements.length : 0
    };
    renderList();
    persistLocalDraft();
    state.dirtyServerDrafts.set(String(id), { payload: collected.payload, savedValue: collected.savedValue });
    scheduleServerDraftSync();
    setSaveStatus(`Tersimpan di perangkat ini ${saveStamp()}`);
  }

  async function flushDrafts() {
    await Promise.all([...state.pendingSaves]);
  }

  // Autosave draft non-CBT ke server + pemulihan lintas perangkat (Fase 6bd, ADR-046)
  function scheduleServerDraftSync() {
    if (isCbt()) return;
    window.clearTimeout(state.serverDraftTimer);
    state.serverDraftTimer = window.setTimeout(() => { syncServerDrafts().catch(() => {}); }, 4000);
  }

  async function syncServerDrafts() {
    window.clearTimeout(state.serverDraftTimer);
    state.serverDraftTimer = null;
    if (isCbt() || !state.dirtyServerDrafts.size || state.locked) return;
    const batch = [...state.dirtyServerDrafts.entries()].map(([qid, value]) => ({
      question_id: Number(qid), ...value.payload, saved_value: value.savedValue ?? null
    }));
    try {
      await api('/presentation/drafts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(withSession({ answers: batch }))
      });
      for (const entry of batch) {
        const qid = String(entry.question_id);
        const current = state.dirtyServerDrafts.get(qid);
        if (current && current.payload === state.answerPayloads[qid]) {
          state.dirtyServerDrafts.delete(qid);
        }
      }
    } catch { /* draft lokal tetap ada; pagehide akan mencoba lewat beacon */ }
  }

  async function restoreServerDrafts() {
    if (isCbt()) return;
    try {
      const data = await api(`/presentation/drafts${sessionQuery('?')}`);
      const drafts = data.drafts ?? [];
      if (!drafts.length) return;
      const known = new Map(state.questions.map((q) => [String(questionId(q)), q]));
      let restored = false;
      for (const draft of drafts) {
        const qid = String(draft.question_id);
        const question = known.get(qid);
        if (!question) continue;
        const serverTime = draft.updated_at ? Date.parse(draft.updated_at) : 0;
        if (state.answerPayloads[qid] && serverTime <= (state.localDraftSavedAt || 0)) continue;
        state.answerPayloads[qid] = draft.payload;
        if (draft.saved_value !== null && draft.saved_value !== undefined) {
          state.answers[qid] = draft.saved_value;
        }
        if (!state.answerMeta[qid]) {
          state.answerMeta[qid] = {
            question_type: question.question_type,
            statement_count: Array.isArray(draft.payload?.answers) ? draft.payload.answers.length : 0
          };
        }
        restored = true;
      }
      if (restored) {
        persistLocalDraft();
        setSaveStatus('Draft server dipulihkan');
      }
    } catch { /* draft lokal tetap berlaku */ }
  }

  function beaconDrafts() {
    if (state.locked) return;
    try {
      if (isCbt()) {
        for (const [qid, payload] of state.unsentCbtDrafts) {
          const body = JSON.stringify(withSession({ question_id: Number(qid), ...payload }));
          navigator.sendBeacon(`${API}/presentation/cbt/attempt/autosave`, new Blob([body], { type: 'application/json' }));
        }
        return;
      }
      if (state.dirtyServerDrafts.size) {
        const answers = [...state.dirtyServerDrafts.entries()].map(([qid, value]) => ({
          question_id: Number(qid), ...value.payload, saved_value: value.savedValue ?? null
        }));
        const body = JSON.stringify(withSession({ answers }));
        navigator.sendBeacon(`${API}/presentation/drafts`, new Blob([body], { type: 'application/json' }));
      }
    } catch { /* abaikan: sesi yang berakhir tidak dapat menyimpan lagi */ }
  }

  window.addEventListener('pagehide', beaconDrafts);

  async function toggleFlag(id, button) {
    if (state.locked) return;
    const flagged = !state.flags.has(String(id));
    try {
      await api('/presentation/cbt/attempt/flag', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(withSession({ question_id: id, flagged }))
      });
      if (flagged) state.flags.add(String(id));
      else state.flags.delete(String(id));
      button.textContent = flagged ? 'Hapus tanda ragu-ragu' : 'Tandai ragu-ragu';
      button.classList.toggle('flagged', flagged);
      renderList();
      setSaveStatus(`Tersimpan ${saveStamp()}`);
    } catch (error) {
      setSaveStatus('Gagal menyimpan tanda', true);
      toast(error.message, true);
    }
  }

  function renderQuestion(detail, index) {
    const body = elements.questionBody;
    const id = questionId(detail);
    state.activeDetail = detail;
    body.className = 'question-body';
    body.replaceChildren();

    const label = document.createElement('p');
    label.className = 'muted';
    label.textContent = `${isCbt() ? `Soal ${detail.position ?? index + 1}` : `Soal #${id}`} · ${detail.difficulty ?? ''}`;
    body.append(label);
    if (detail.stimulus) {
      const stimulus = document.createElement('div');
      stimulus.className = 'stimulus-box';
      const stimulusLabel = document.createElement('p');
      stimulusLabel.className = 'muted stimulus-label';
      stimulusLabel.textContent = 'Stimulus';
      const stimulusText = document.createElement('p');
      stimulusText.className = 'stimulus-text';
      stimulusText.textContent = detail.stimulus;
      stimulus.append(stimulusLabel, stimulusText);
      body.append(stimulus);
    }
    if (detail.stem !== IMAGE_ONLY_STEM) {
      const stem = document.createElement('h3');
      stem.textContent = detail.stem;
      body.append(stem);
    }

    if (detail.image_url) {
      const image = document.createElement('img');
      image.src = detail.image_url;
      image.alt = 'Gambar soal';
      image.className = 'question-image';
      image.title = 'Klik untuk memperbesar gambar';
      image.addEventListener('click', () => image.classList.toggle('zoomed'));
      body.append(image);
    }

    if (isCbt()) {
      const flagButton = document.createElement('button');
      flagButton.type = 'button';
      flagButton.className = 'small flag-button';
      const flagged = state.flags.has(String(id));
      flagButton.textContent = flagged ? 'Hapus tanda ragu-ragu' : 'Tandai ragu-ragu';
      flagButton.classList.toggle('flagged', flagged);
      flagButton.disabled = state.locked;
      flagButton.addEventListener('click', () => toggleFlag(id, flagButton));
      body.append(flagButton);
    }

    const form = document.createElement('form');
    form.className = 'answer-form';
    const options = Array.isArray(detail.options) ? detail.options : [];
    const statements = Array.isArray(detail.statements) ? detail.statements : [];
    const isTrueFalse = detail.question_type === 'true_false';
    const isTrueFalseSingle = detail.question_type === 'true_false_single';
    const isMultipleAnswer = detail.question_type === 'multiple_answer';
    const savedAnswer = state.answers[String(id)];
    const savedKeys = Array.isArray(savedAnswer) && !savedAnswer.some((item) => item && typeof item === 'object')
      ? savedAnswer
      : String(savedAnswer ?? '').split(',').map((key) => key.trim()).filter(Boolean);
    const savedStatementValues = {};
    if (Array.isArray(savedAnswer)) {
      savedAnswer.forEach((item) => {
        if (item && typeof item === 'object' && item.statement_id != null) {
          savedStatementValues[item.statement_id] = String(item.value);
        }
      });
    }

    if (isTrueFalse && !isTrueFalseSingle && statements.length) {
      statements.forEach((statement, statementIndex) => {
        const group = document.createElement('fieldset');
        group.className = 'option statement-group';
        const legend = document.createElement('legend');
        legend.textContent = `${statement.position ?? statementIndex + 1}. ${statement.text ?? statement.statement_text ?? ''}`;
        group.append(legend);
        ['true', 'false'].forEach((value) => {
          const row = document.createElement('label');
          row.className = 'statement-option';
          const input = document.createElement('input');
          input.type = 'radio';
          input.name = `statement-${statement.id}`;
          input.value = value;
          input.checked = savedStatementValues[statement.id] === value;
          input.disabled = state.locked;
          const text = document.createElement('span');
          text.textContent = value === 'true' ? 'Benar' : 'Salah';
          row.append(input, text);
          group.append(row);
        });
        form.append(group);
      });
    } else if (options.length) {
      options.forEach((option) => {
        const row = document.createElement('label');
        row.className = 'option';
        const input = document.createElement('input');
        input.type = isMultipleAnswer ? 'checkbox' : 'radio';
        input.name = 'answer';
        input.value = option.key;
        input.checked = savedKeys.includes(option.key);
        input.disabled = state.locked;
        const text = document.createElement('span');
        text.textContent = `${option.label ?? option.key}. ${option.content}`;
        row.append(input, text);
        form.append(row);
      });
    } else {
      const field = document.createElement('textarea');
      field.name = 'answer_text';
      field.rows = 4;
      field.placeholder = 'Tuliskan jawaban Anda…';
      field.value = Array.isArray(savedAnswer) ? savedAnswer.join(',') : savedAnswer ?? '';
      field.disabled = state.locked;
      form.append(field);
    }

    form.addEventListener('submit', (event) => event.preventDefault());
    if (!state.locked) {
      form.addEventListener('change', () => {
        const collected = collectPayload(form, detail, false);
        if (!collected) return;
        if (isCbt()) saveDraft(id, collected.payload, collected.savedValue);
        else rememberLocalAnswer(id, detail, collected);
      });
      if (!isCbt()) {
        form.addEventListener('input', (event) => {
          if (event.target?.name !== 'answer_text') return;
          const collected = collectPayload(form, detail, false);
          if (collected) rememberLocalAnswer(id, detail, collected);
        });
      }
    }
    body.append(form);
    renderMathInTextNodes(body);
  }

  function renderMathInTextNodes(root) {
    if (!window.katex || !root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const targets = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.nodeValue && node.nodeValue.includes('$')
        && node.parentElement && !node.parentElement.closest('.katex')) {
        targets.push(node);
      }
    }
    for (const node of targets) {
      const text = node.nodeValue;
      const regex = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
      const fragment = document.createDocumentFragment();
      let last = 0;
      let matched = false;
      let match;
      while ((match = regex.exec(text)) !== null) {
        matched = true;
        if (match.index > last) fragment.appendChild(document.createTextNode(text.slice(last, match.index)));
        const span = document.createElement('span');
        try {
          span.innerHTML = window.katex.renderToString(match[1] ?? match[2], {
            displayMode: Boolean(match[1]),
            throwOnError: false
          });
        } catch {
          span.textContent = match[0];
        }
        fragment.appendChild(span);
        last = match.index + match[0].length;
      }
      if (matched) {
        if (last < text.length) fragment.appendChild(document.createTextNode(text.slice(last)));
        node.replaceWith(fragment);
      }
    }
  }

  function updateTimer() {
    if (!isCbt() || !state.attempt?.deadline_at) return;
    const remaining = Date.parse(state.attempt.deadline_at) - Date.now();
    if (remaining <= 0) {
      elements.timerDisplay.textContent = '00:00:00';
      if (!state.locked) {
        lockCbt();
        toast('Waktu pengerjaan habis. Jawaban dikunci.', true);
      }
      return;
    }
    const totalSeconds = Math.floor(remaining / 1000);
    const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
    const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
    const seconds = String(totalSeconds % 60).padStart(2, '0');
    elements.timerDisplay.textContent = `${hours}:${minutes}:${seconds}`;
    state.timerId = window.setTimeout(updateTimer, 1000);
  }

  function lockCbt() {
    state.locked = true;
    window.clearTimeout(state.timerId);
    elements.cbtStatus.textContent = state.attempt?.status ?? 'selesai';
    elements.finalizeButton.hidden = true;
    elements.fullscreenButton.hidden = true;
    document.querySelectorAll('.answer-form input, .answer-form textarea, .flag-button').forEach((element) => {
      element.disabled = true;
    });
  }

  async function finishCbt() {
    if (state.locked) return;
    if (!(await askConfirmation('Kumpulkan jawaban sekarang?'))) return;
    if (state.locked) return;
    const previousSuppress = state.suppressViolations;
    state.suppressViolations = true;
    try {
      await flushDrafts();
      const result = await api('/presentation/cbt/attempt/finalize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(withSession())
      });
      state.attempt.status = result.status ?? 'submitted';
      lockCbt();
      setSaveStatus('Jawaban terkirim');
      toast('Jawaban terkirim.');
      markSessionComplete();
    } catch (error) {
      if (error instanceof SessionError) {
        showLogin(sessionMessage(error));
        return;
      }
      toast(error.message, true);
    } finally {
      state.suppressViolations = previousSuppress;
    }
  }

  function captureActiveAnswer() {
    const detail = state.activeDetail;
    if (!detail || state.locked || String(questionId(detail)) !== String(state.activeId)) return;
    const form = elements.questionBody.querySelector('form.answer-form');
    if (!form) return;
    const collected = collectPayload(form, detail, false);
    if (collected) rememberLocalAnswer(state.activeId, detail, collected);
  }

  function collectAllAnswers() {
    return Object.keys(state.answers).flatMap((id) => {
      const payload = state.answerPayloads[id];
      if (!payload) return [];
      const meta = state.answerMeta[id];
      if (meta?.question_type === 'true_false'
        && (!Array.isArray(payload.answers) || payload.answers.length !== meta.statement_count)) return [];
      return [{ question_id: Number(id), ...payload }];
    });
  }

  function lockAnswers() {
    state.locked = true;
    elements.finalizeButton.hidden = true;
    document.querySelectorAll('.answer-form input, .answer-form textarea').forEach((element) => {
      element.disabled = true;
    });
  }

  async function submitAllAnswers() {
    if (state.locked || isCbt()) return;
    if (!(await askConfirmation('Kirim semua jawaban sekarang?'))) return;
    captureActiveAnswer();
    const answers = collectAllAnswers();
    elements.finalizeButton.disabled = true;
    try {
      await api('/presentation/attempts/submit-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(withSession({ answers }))
      });
      lockAnswers();
      clearLocalDraft();
      setSaveStatus('Jawaban terkirim');
      toast('Jawaban terkirim.');
      markSessionComplete();
    } catch (error) {
      if (error instanceof SessionError) showLogin(sessionMessage(error));
      else toast(error.message, true);
    } finally {
      elements.finalizeButton.disabled = false;
    }
  }

  async function enterFullscreen() {
    try {
      await document.documentElement.requestFullscreen();
    } catch (error) {
      toast('Browser menolak mode fullscreen.', true);
    }
  }

  async function recordViolation(type, detail = {}) {
    if (!isCbt() || state.locked || state.suppressViolations) return;
    if ((type === 'tab_hidden' || type === 'window_blur') && state.suppressFocusViolations) return;
    if (type === 'tab_hidden' || type === 'window_blur') {
      if (Date.now() - state.lastFocusLossAt < 750) return;
      state.lastFocusLossAt = Date.now();
    }
    const labels = {
      tab_hidden: 'pindah tab',
      window_blur: 'jendela kehilangan fokus',
      fullscreen_exit: 'keluar fullscreen',
      paste: 'tempel jawaban'
    };
    try {
      const result = await api('/presentation/cbt/attempt/violation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ violation_type: type, detail, session_id: state.activeSessionId })
      });
      const count = result.violation_count;
      const maxViolations = result.max_violations ?? result.limit ?? '∞';
      const notice = `Pelanggaran tercatat: ${labels[type] ?? type} (${count}/${maxViolations})`;
      if (result.status !== 'in_progress') {
        state.attempt.status = result.status;
        lockCbt();
        if (typeof markSessionComplete === 'function') markSessionComplete();
        toast(`${notice}. Attempt dikunci. Jawaban dikumpulkan otomatis.`, true);
      } else {
        toast(notice, true);
      }
      elements.cbtStatus.textContent = `pelanggaran ${count}/${maxViolations}`;
    } catch (error) {
      if (error instanceof SessionError) showLogin(sessionMessage(error));
    }
  }

  let guardsInstalled = false;
  function installCbtGuards() {
    if (guardsInstalled) return;
    guardsInstalled = true;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && isCbt() && !state.locked) recordViolation('tab_hidden', { hidden: true });
    });
    window.addEventListener('blur', () => {
      if (isCbt() && !state.locked) recordViolation('window_blur', {});
    });
    document.addEventListener('fullscreenchange', () => {
      if (document.fullscreenElement) {
        state.fullscreenArmed = true;
        return;
      }
      if (state.fullscreenArmed && isCbt() && !state.locked) {
        state.fullscreenArmed = false;
        recordViolation('fullscreen_exit', {});
      }
    });
    document.addEventListener('paste', (event) => {
      if (isCbt() && !state.locked) {
        recordViolation('paste', { target: event.target?.tagName ?? null });
      }
    });
  }

  function rupiah(n) { return `Rp ${Number(n || 0).toLocaleString('id-ID')}`; }

  function renderRegistrationStatus(data) {
    const r = data.registration;
    const cred = data.credentials;
    const statusText = r.status === 'confirmed' ? 'Dikonfirmasi'
      : r.status === 'rejected' ? 'Ditolak' : 'Menunggu konfirmasi admin';
    let html = `<div class="result ${r.status === 'confirmed' ? 'ok' : ''}">
      <strong>${escapeHtml(r.tryout_name)}</strong><br>
      Status: <strong>${statusText}</strong><br>
      Biaya: ${rupiah(r.fee_amount)}<br>
      Peserta: ${escapeHtml(r.participant_name || '')} (${r.jenis || ''})
    </div>`;
    if (cred) {
      html += `<div class="result ok" style="margin-top:8px">
        <strong>Kredensial login</strong><br>
        Username: <code>${escapeHtml(cred.username || '')}</code><br>
        ${escapeHtml(cred.label || 'Password')}: <code>${escapeHtml(cred.secret || '')}</code><br>
        <span class="muted">Simpan kredensial ini. Login di <a href="/${encodeURIComponent(r.tryout_slug || '')}">${location.origin}/${escapeHtml(r.tryout_slug || '')}</a></span>
      </div>`;
    }
    return html;
  }

  async function loadRegistrationPage() {
    elements.loginGate.hidden = true;
    elements.appHeader.hidden = true;
    elements.appMain.hidden = true;
    elements.registerGate.hidden = false;
    if (!ROUTE.slug) {
      elements.registerInfo.textContent = 'Tautan pendaftaran tidak valid.';
      return;
    }
    try {
      const data = await publicApi(`/public/tryout-registration/${encodeURIComponent(ROUTE.slug)}`);
      const t = data.tryout;
      const bimbelNameEl = document.getElementById('regBimbelName');
      if (bimbelNameEl && data.cms_name) bimbelNameEl.textContent = data.cms_name;
      const bank = data.bank_account;
      const bankInfo = bank && Number(t.fee_amount) > 0 ? `<div class="result payment-info" style="margin-top:8px"><strong>Pembayaran</strong><br>
        Bank: ${escapeHtml(bank.bank_name || '-')}<br>
        Nama rekening: ${escapeHtml(bank.account_name || '-')}<br>
        Nomor rekening: <code>${escapeHtml(bank.account_number || '-')}</code></div>` : '';
      elements.registerInfo.innerHTML = `<strong>${escapeHtml(t.name)}</strong><br>
        Jenjang: ${escapeHtml(t.jenjang_nama || t.jenjang_kode || '-')}<br>
        Jadwal: ${new Date(t.starts_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} - ${new Date(t.ends_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}<br>
        Biaya: <strong>${Number(t.fee_amount) > 0 ? rupiah(t.fee_amount) : 'Gratis'}</strong>${bankInfo}`;
      elements.registerForm.hidden = false;
      elements.regProofWrap.hidden = !(Number(t.fee_amount) > 0);
      elements.registerForm.dataset.fee = String(t.fee_amount || 0);
      elements.registerForm.dataset.slug = t.slug;
      const startedAtEl = document.getElementById('regFormStartedAt');
      if (startedAtEl) startedAtEl.value = String(Date.now());
      if (data.turnstile_site_key) state.turnstileSiteKey = data.turnstile_site_key;
      renderTurnstileWidget('turnstileRegister', 'register');
    } catch (error) {
      elements.registerInfo.innerHTML = `<span class="alert error" style="display:block">${escapeHtml(error.message)}</span>`;
    }
  }

  async function handleRegister(event) {
    event.preventDefault();
    elements.registerError.hidden = true;
    elements.registerResult.hidden = true;
    elements.registerButton.disabled = true;
    try {
      const form = new FormData();
      form.set('nama', document.getElementById('regNama').value.trim());
      form.set('sekolah', document.getElementById('regSekolah').value.trim());
      form.set('wa_orang_tua', document.getElementById('regWa').value.trim());
      const email = document.getElementById('regEmail').value.trim();
      const kelas = document.getElementById('regKelas').value;
      if (email) form.set('email', email);
      if (kelas) form.set('kelas', kelas);
      const isBimbelStudent = document.querySelector('input[name="regBimbelStudent"]:checked')?.value === 'true';
      const bimbelUsername = document.getElementById('regBimbelUsername')?.value.trim() || '';
      if (isBimbelStudent && !bimbelUsername) {
        elements.registerError.textContent = 'Username peserta didik wajib diisi.';
        elements.registerError.hidden = false;
        return;
      }
      form.set('is_bimbel_student', isBimbelStudent ? 'true' : 'false');
      form.set('website', document.getElementById('regWebsite')?.value || '');
      form.set('form_started_at', document.getElementById('regFormStartedAt')?.value || '');
      if (state.turnstileTokens.register) form.set('cf_turnstile_token', state.turnstileTokens.register);
      if (isBimbelStudent) form.set('bimbel_identifier', bimbelUsername);
      if (elements.regProof.files[0]) form.set('payment_proof', elements.regProof.files[0]);
      const data = await publicApi(`/public/tryout-registration/${encodeURIComponent(elements.registerForm.dataset.slug)}`, {
        method: 'POST',
        body: form
      });
      elements.registerForm.hidden = true;
      elements.registerResult.hidden = false;
      elements.registerResult.innerHTML = `<div class="result ok"><strong>Pendaftaran diterima</strong><br>${escapeHtml(data.message || '')}</div>
        <p class="muted" style="margin-top:8px">Token status (simpan untuk cek status):<br><code>${escapeHtml(data.registration.status_token)}</code></p>`;
      elements.statusToken.value = data.registration.status_token;
    } catch (error) {
      elements.registerError.textContent = error.message;
      elements.registerError.hidden = false;
    } finally {
      elements.registerButton.disabled = false;
    }
  }

  async function handleStatusCheck(event) {
    event.preventDefault();
    const token = elements.statusToken.value.trim();
    if (!token) return;
    elements.statusResult.textContent = 'Memeriksa…';
    try {
      const data = await publicApi(`/public/tryout-registration/status/${encodeURIComponent(token)}`);
      elements.statusResult.innerHTML = renderRegistrationStatus(data);
    } catch (error) {
      elements.statusResult.innerHTML = `<span class="alert error" style="display:block">${escapeHtml(error.message)}</span>`;
    }
  }

  if (ROUTE.mode === 'register') {
    elements.registerForm?.addEventListener('submit', handleRegister);
    elements.statusCheckForm?.addEventListener('submit', handleStatusCheck);
    document.querySelectorAll('input[name="regBimbelStudent"]').forEach((radio) => {
      radio.addEventListener('change', () => {
        const isBimbel = document.querySelector('input[name="regBimbelStudent"]:checked')?.value === 'true';
        if (elements.regBimbelIdWrap) elements.regBimbelIdWrap.hidden = !isBimbel;
      });
    });
    loadRegistrationPage();
    return;
  }

  if (elements.tryoutSlugLabel) {
    elements.tryoutSlugLabel.textContent = TRYOUT_SLUG
      ? `Sesi: ${TRYOUT_SLUG}`
      : 'Tautan tryout tidak valid';
  }

  elements.nextSessionButton.hidden = true;
  elements.nextSessionButton.disabled = true;

  if (!TRYOUT_SLUG) {
    showLogin('Tautan tryout tidak valid. Gunakan URL sesi yang dibagikan administrator.');
    elements.loginForm.querySelector('button[type="submit"]').disabled = true;
    return;
  }

  elements.loadMore.addEventListener('click', () => loadQuestions(state.page + 1, true));
  elements.loginForm.addEventListener('submit', handleLogin);

  document.getElementById('hubLogoutButton')?.addEventListener('click', async () => {
    try {
      await api('/participant-account/logout', { method: 'POST' });
    } catch { /* tampilkan login apa pun hasilnya */ }
    showLogin();
  });

  document.getElementById('passwordForm')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const errorEl = document.getElementById('passwordError');
    const button = document.getElementById('passwordButton');
    const current = document.getElementById('currentPassword').value;
    const next = document.getElementById('newPassword').value;
    const confirm = document.getElementById('confirmPassword').value;
    errorEl.hidden = true;
    if (next.length < 8) {
      errorEl.textContent = 'Password baru minimal 8 karakter';
      errorEl.hidden = false;
      return;
    }
    if (confirm !== next) {
      errorEl.textContent = 'Konfirmasi password tidak cocok';
      errorEl.hidden = false;
      return;
    }
    button.disabled = true;
    try {
      await api('/participant-account/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          current_password: current,
          new_password: next,
          confirm_password: confirm
        })
      });
      toast('Password berhasil diganti. Selamat mengerjakan tryout.');
      window.location.reload();
    } catch (error) {
      errorEl.textContent = error.message;
      errorEl.hidden = false;
    } finally {
      button.disabled = false;
    }
  });
  elements.logoutButton.addEventListener('click', handleLogout);
  elements.finalizeButton.addEventListener('click', () => {
    if (isCbt()) finishCbt();
    else submitAllAnswers();
  });
  elements.nextSessionButton.addEventListener('click', continueNextSession);
  elements.exitSessionButton.addEventListener('click', handleLogout);
  elements.fullscreenButton.addEventListener('click', enterFullscreen);

  // ---- Public branding (TRY-26): nama + logo Tryout dari backend, fallback default ----
  const DEFAULT_TRYOUT_NAME = 'Tryout Bank Soal';

  function brandingInitials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    const letters = parts.slice(0, 2).map((w) => w[0]).join('').toUpperCase();
    return letters || 'T';
  }

  // Tanpa SVG: hanya gambar raster aman; tolak skema berbahaya & ekstensi .svg.
  function sanitizeLogoUrl(raw) {
    if (typeof raw !== 'string') return null;
    const url = raw.trim();
    if (!url) return null;
    const lower = url.toLowerCase();
    if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('file:')) return null;
    if (lower.startsWith('data:')) {
      return /^data:image\/(png|jpe?g|webp|gif);/i.test(url) ? url : null;
    }
    const path = lower.split(/[?#]/)[0];
    if (path.endsWith('.svg') || path.endsWith('.svgz')) return null;
    if (/^(https?:)?\/\//i.test(url) || url.startsWith('/') || !/^[a-z][a-z0-9+.-]*:/i.test(url)) return url;
    return null;
  }

  function setBrandMark(el, logoUrl, name) {
    if (!el) return;
    el.textContent = '';
    el.classList.remove('has-logo');
    if (!logoUrl) {
      el.textContent = brandingInitials(name);
      return;
    }
    const img = document.createElement('img');
    img.alt = '';
    img.setAttribute('aria-hidden', 'true');
    img.decoding = 'async';
    img.addEventListener('error', () => {
      el.textContent = brandingInitials(name);
      el.classList.remove('has-logo');
    });
    img.src = logoUrl;
    el.classList.add('has-logo');
    el.appendChild(img);
  }

  async function applyBranding() {
    let branding = null;
    try {
      const res = await fetch(`${API}/public/branding/tryout`, { headers: { Accept: 'application/json' } });
      if (res.ok) {
        const body = await res.json();
        branding = (body && body.data && body.data.branding) || (body && body.branding) || null;
      }
    } catch (_) {
      branding = null; // fallback default
    }
    const name = branding && typeof branding.name === 'string' && branding.name.trim()
      ? branding.name.trim()
      : DEFAULT_TRYOUT_NAME;
    const logoUrl = sanitizeLogoUrl(
      branding && (branding.logo_300 || branding.logo_url)
    );
    state.turnstileSiteKey = branding?.turnstile_site_key || state.turnstileSiteKey;
    renderTurnstileWidget('turnstileLogin', 'login');
    document.title = name;
    const loginName = document.getElementById('loginBrandName');
    if (loginName) loginName.textContent = name;
    const headerName = document.getElementById('headerBrandName');
    if (headerName) headerName.textContent = name;
    setBrandMark(document.getElementById('loginBrandMark'), logoUrl, name);
    setBrandMark(document.getElementById('headerBrandMark'), logoUrl, name);
  }

  const refreshOnVisible = () => {
    if (state.locked || isCbt() || document.hidden || !elements.loginGate.hidden) return;
    loadQuestions(1);
  };
  document.addEventListener('visibilitychange', refreshOnVisible);
  window.addEventListener('focus', refreshOnVisible);

  // Toggle lihat/sembunyi password (Fase 6ay)
  document.querySelectorAll('input[type="password"]').forEach((input) => {
    const wrap = document.createElement('span');
    wrap.className = 'pw-wrap';
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'pw-toggle';
    toggle.textContent = 'Lihat';
    toggle.setAttribute('aria-label', 'Tampilkan password');
    toggle.addEventListener('click', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      toggle.textContent = show ? 'Sembunyi' : 'Lihat';
      toggle.setAttribute('aria-label', show ? 'Sembunyikan password' : 'Tampilkan password');
      input.focus();
    });
    wrap.appendChild(toggle);
  });

  checkSession();
})();
