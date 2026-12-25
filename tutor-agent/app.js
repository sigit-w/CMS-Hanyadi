(() => {
  const API = '/api/v1/tutor';
  const elements = {
    loginGate: document.getElementById('loginGate'),
    loginForm: document.getElementById('loginForm'),
    loginUsername: document.getElementById('loginUsername'),
    loginPassword: document.getElementById('loginPassword'),
    loginError: document.getElementById('loginError'),
    loginButton: document.getElementById('loginButton'),
    appHeader: document.getElementById('appHeader'),
    appMain: document.getElementById('appMain'),
    tutorLabel: document.getElementById('tutorLabel'),
    logoutButton: document.getElementById('logoutButton'),
    profileBody: document.getElementById('profileBody'),
    scheduleBody: document.getElementById('scheduleBody'),
    payoutBody: document.getElementById('payoutBody'),
    toast: document.getElementById('toast')
  };

  let refreshing = null;
  const turnstile = { siteKey: null, token: '', widgetId: null };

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

  function showPasswordGate() {
    elements.loginGate.hidden = true;
    elements.appHeader.hidden = true;
    elements.appMain.hidden = true;
    const gate = document.getElementById('passwordGate');
    if (gate) gate.hidden = false;
    document.getElementById('currentPassword')?.focus();
  }

  function renderTurnstileWidget() {
    const container = document.getElementById('turnstileLogin');
    if (!container || !turnstile.siteKey) return;
    container.hidden = false;
    const render = () => {
      if (window.turnstile && !container.dataset.rendered) {
        container.dataset.rendered = '1';
        turnstile.widgetId = window.turnstile.render(container, {
          sitekey: turnstile.siteKey,
          callback: (token) => { turnstile.token = token; },
          'expired-callback': () => { turnstile.token = ''; }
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

  function resetTurnstile() {
    turnstile.token = '';
    if (window.turnstile?.reset && turnstile.widgetId !== null) {
      try { window.turnstile.reset(turnstile.widgetId); } catch { /* widget sudah hilang */ }
    }
  }

  async function rawApi(path, options = {}) {
    const response = await fetch(`${API}${path}`, { credentials: 'include', ...options });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(body?.error?.message ?? `HTTP ${response.status}`);
      error.status = response.status;
      error.code = body?.error?.code ?? null;
      throw error;
    }
    return body.data;
  }

  async function api(path, options = {}) {
    try {
      return await rawApi(path, options);
    } catch (error) {
      if (error.code === 'PASSWORD_CHANGE_REQUIRED') {
        showPasswordGate();
        throw error;
      }
      if (error.status !== 401 || path === '/login' || path === '/refresh') throw error;
      if (!refreshing) {
        refreshing = rawApi('/refresh', { method: 'POST' }).finally(() => { refreshing = null; });
      }
      await refreshing;
      return rawApi(path, options);
    }
  }

  function rupiah(value) {
    const amount = Number(value ?? 0);
    if (!Number.isFinite(amount)) return 'Rp0';
    return `Rp${amount.toLocaleString('id-ID', { maximumFractionDigits: 0 })}`;
  }

  function fmtDate(value) {
    const text = String(value ?? '');
    if (!/^\d{4}-\d{2}-\d{2}/.test(text)) return text || '—';
    const date = new Date(`${text.slice(0, 10)}T00:00:00`);
    if (Number.isNaN(date.getTime())) return text;
    return date.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }

  function fmtMonth(value) {
    const text = String(value ?? '');
    if (!/^\d{4}-\d{2}/.test(text)) return text || '—';
    const date = new Date(`${text.slice(0, 10)}T00:00:00`);
    if (Number.isNaN(date.getTime())) return text;
    return date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  }

  function showLogin(message = '') {
    elements.appHeader.hidden = true;
    elements.appMain.hidden = true;
    elements.loginGate.hidden = false;
    const gate = document.getElementById('passwordGate');
    if (gate) gate.hidden = true;
    elements.loginError.hidden = !message;
    elements.loginError.textContent = message;
    elements.loginPassword.value = '';
  }

  function renderProfile(data) {
    const tutor = data.tutor || {};
    elements.tutorLabel.textContent = tutor.name || 'Tutor';
    const feeText = tutor.fee_mode === 'per_session'
      ? `per sesi ${rupiah(tutor.per_session_rate)}`
      : `bulanan ${rupiah(tutor.fee_amount)}`;
    elements.profileBody.innerHTML = `
      <dl class="kv">
        <dt>Nama</dt><dd>${escapeHtml(tutor.name || '—')}</dd>
        <dt>Username</dt><dd>${escapeHtml(tutor.username || '—')}</dd>
        <dt>Email</dt><dd>${escapeHtml(tutor.email || '—')}</dd>
        <dt>Telepon</dt><dd>${escapeHtml(tutor.phone || '—')}</dd>
        <dt>Status</dt><dd>${tutor.is_active ? 'Aktif' : 'Nonaktif'}</dd>
        <dt>Fee</dt><dd>${escapeHtml(tutor.fee_mode || '—')} · ${escapeHtml(feeText)}</dd>
      </dl>`;
  }

  function scheduleRow(row, withAttendance) {
    const attendance = withAttendance
      ? `<div class="schedule-meta">Kehadiran Anda: ${escapeHtml(row.attendance_status || 'Belum dicatat')}</div>` : '';
    const meeting = row.meeting_url
      ? `<div><a class="tryout-link" href="${escapeHtml(row.meeting_url)}" target="_blank" rel="noreferrer">Buka tautan meeting</a></div>` : '';
    return `
      <div class="schedule-row">
        <div class="schedule-row-head">
          <div class="schedule-title">${escapeHtml(fmtDate(row.session_date))}</div>
          <span class="badge neutral">${escapeHtml(row.start_time || '')}–${escapeHtml(row.end_time || '')}</span>
        </div>
        <div class="schedule-meta">${escapeHtml(row.program_name || '')} · ${escapeHtml(row.room_name || '—')} · ${escapeHtml(row.student_count ?? 0)} siswa</div>
        ${meeting}
        ${attendance}
      </div>`;
  }

  function renderSchedules(data) {
    const upcoming = data.upcoming ?? [];
    const recent = data.recent ?? [];
    elements.scheduleBody.innerHTML = `
      <p class="section-subtitle">Sesi mendatang (30 hari)</p>
      ${upcoming.length ? upcoming.map((row) => scheduleRow(row, false)).join('') : '<p class="muted">Belum ada jadwal mendatang.</p>'}
      <p class="section-subtitle">Sesi terakhir</p>
      ${recent.length ? recent.map((row) => scheduleRow(row, true)).join('') : '<p class="muted">Belum ada sesi yang telah berjalan.</p>'}`;
  }

  function renderPayouts(data) {
    const payouts = data.payouts ?? [];
    const summary = data.summary ?? {};
    if (!payouts.length) {
      elements.payoutBody.innerHTML = '<p class="empty">Belum ada payout.</p>';
      return;
    }
    elements.payoutBody.innerHTML = `
      <p class="muted">Total terbayar ${rupiah(summary.total_paid)} · Sisa belum dibayar ${rupiah(summary.outstanding)}</p>
      ${payouts.map((row) => `
        <div class="invoice-row">
          <div class="invoice-row-head">
            <div>
              <div class="invoice-title">${escapeHtml(fmtMonth(row.period_month))}</div>
              <div class="invoice-meta">${escapeHtml(row.fee_mode || '')} · ${escapeHtml(row.performed_sessions ?? 0)} sesi terlaksana</div>
            </div>
            ${row.status === 'paid' ? '<span class="badge paid">Lunas</span>' : row.status === 'cancelled' ? '<span class="badge neutral">Dibatalkan</span>' : '<span class="badge partial">Menunggu</span>'}
          </div>
          <div class="invoice-meta">Payout ${rupiah(row.amount)} · Terbayar ${rupiah(row.paid_total)} · Sisa ${rupiah(row.remaining)}</div>
          <div><a class="tryout-link" href="/api/v1/tutor/payouts/${escapeHtml(row.id)}/slip.pdf?v=2" target="_blank" rel="noreferrer">Unduh slip PDF</a></div>
        </div>`).join('')}`;
  }

  async function loadAll() {
    const me = await api('/me');
    if (me.tutor?.must_change_password) {
      renderProfile(me);
      showPasswordGate();
      return;
    }
    const [schedules, payouts] = await Promise.all([api('/schedules'), api('/payouts')]);
    renderProfile(me);
    renderSchedules(schedules);
    renderPayouts(payouts);
  }

  async function showApp() {
    elements.loginGate.hidden = true;
    elements.appHeader.hidden = false;
    elements.appMain.hidden = false;
    await loadAll();
  }

  async function checkSession() {
    try {
      await showApp();
    } catch (error) {
      if (error.code === 'PASSWORD_CHANGE_REQUIRED') return;
      if (error.status === 401 || error.status === 403) showLogin();
      else showLogin(error.message);
    }
  }

  elements.loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    elements.loginButton.disabled = true;
    elements.loginError.hidden = true;
    try {
      const data = await rawApi('/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: elements.loginUsername.value.trim(),
          password: elements.loginPassword.value,
          cf_turnstile_token: turnstile.token || undefined
        })
      });
      if (data.user?.must_change_password) {
        showPasswordGate();
        return;
      }
      await showApp();
    } catch (error) {
      resetTurnstile();
      showLogin(error.message || 'Login gagal. Periksa username dan password.');
    } finally {
      elements.loginButton.disabled = false;
    }
  });

  elements.logoutButton.addEventListener('click', async () => {
    try {
      await rawApi('/logout', { method: 'POST' });
    } catch { /* sesi berakhir di sisi klien apa pun hasilnya */ }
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
      await api('/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          current_password: current,
          new_password: next,
          confirm_password: confirm
        })
      });
      window.location.reload();
    } catch (error) {
      errorEl.textContent = error.message;
      errorEl.hidden = false;
    } finally {
      button.disabled = false;
    }
  });

  fetch('/api/v1/public/branding/cms', { headers: { Accept: 'application/json' } })
    .then((res) => (res.ok ? res.json() : null))
    .then((body) => {
      const siteKey = body?.data?.branding?.turnstile_site_key;
      if (siteKey) {
        turnstile.siteKey = siteKey;
        renderTurnstileWidget();
      }
    })
    .catch(() => { /* tanpa site key widget tidak tampil */ });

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
