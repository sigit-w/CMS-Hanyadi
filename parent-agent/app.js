(() => {
  const API = '/api/v1/parent';
  const elements = {
    loginGate: document.getElementById('loginGate'),
    loginForm: document.getElementById('loginForm'),
    loginUsername: document.getElementById('loginUsername'),
    loginPassword: document.getElementById('loginPassword'),
    loginError: document.getElementById('loginError'),
    loginButton: document.getElementById('loginButton'),
    appHeader: document.getElementById('appHeader'),
    appMain: document.getElementById('appMain'),
    studentLabel: document.getElementById('studentLabel'),
    logoutButton: document.getElementById('logoutButton'),
    profileBody: document.getElementById('profileBody'),
    invoiceBody: document.getElementById('invoiceBody'),
    bankInfo: document.getElementById('bankInfo'),
    scheduleBody: document.getElementById('scheduleBody'),
    resultBody: document.getElementById('resultBody'),
    progressBody: document.getElementById('progressBody'),
    toast: document.getElementById('toast')
  };

  let refreshing = null;
  const turnstile = { siteKey: null, token: '', widgetId: null };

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

  async function rawApi(path, options = {}) {
    const headers = { ...(options.headers ?? {}) };
    const childId = window.localStorage.getItem('portal-child-id');
    if (childId && !['/login', '/refresh', '/logout'].includes(path)) {
      headers['x-child-id'] = childId;
    }
    const response = await fetch(`${API}${path}`, { credentials: 'include', ...options, headers });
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
    elements.loginError.hidden = !message;
    elements.loginError.textContent = message;
    elements.loginPassword.value = '';
    const passwordGate = document.getElementById('passwordGate');
    if (passwordGate) passwordGate.hidden = true;
  }

  function invoiceStatusBadge(status) {
    const map = {
      paid: ['paid', 'Lunas'],
      partial: ['partial', 'Sebagian terbayar'],
      unpaid: ['unpaid', 'Belum bayar'],
      cancelled: ['neutral', 'Dibatalkan']
    };
    const [cls, label] = map[status] ?? ['neutral', status ?? '—'];
    return `<span class="badge ${cls}">${escapeHtml(label)}</span>`;
  }

  function attendanceLabel(status) {
    if (status === 'present') return 'Hadir';
    if (status === 'absent') return 'Alpha';
    if (status === 'excused') return 'Izin';
    return 'Belum dicatat';
  }

  function renderProfile(data) {
    const student = data.student || {};
    const identity = [student.sekolah, student.kelas ? `Kelas ${student.kelas}` : '', student.jenjang_nama || student.jenjang_kode || '']
      .filter(Boolean).join(' · ');
    elements.studentLabel.textContent = `${student.nama || 'Peserta didik'}${identity ? ` — ${identity}` : ''}`;
    const programs = (data.programs ?? []).map((program) => (
      `<span class="badge">${escapeHtml(program.name)} · ${escapeHtml(program.status || '')}</span>`
    )).join('');
    const children = data.children ?? [];
    const childPicker = children.length > 1 ? `
      <p class="section-subtitle">Pilih anak</p>
      <p><select id="childSelect" class="child-select">
        ${children.map((child) => `<option value="${escapeHtml(child.id)}" ${String(child.id) === String(student.id) ? 'selected' : ''}>${escapeHtml(child.nama || '—')}</option>`).join('')}
      </select></p>` : '';
    elements.profileBody.innerHTML = `
      ${childPicker}
      <dl class="kv">
        <dt>Nama</dt><dd>${escapeHtml(student.nama || '—')}</dd>
        <dt>Username</dt><dd>${escapeHtml(student.username || '—')}</dd>
        <dt>Sekolah</dt><dd>${escapeHtml(student.sekolah || '—')}</dd>
        <dt>Kelas / Jenjang</dt><dd>${escapeHtml(student.kelas ? `Kelas ${student.kelas}` : '—')}${student.jenjang_nama ? ` · ${escapeHtml(student.jenjang_nama)}` : ''}</dd>
        <dt>WA orang tua</dt><dd>${escapeHtml(student.wa_orang_tua || '—')}</dd>
      </dl>
      <p class="section-subtitle">Program bimbel</p>
      ${programs ? `<div class="program-list">${programs}</div>` : '<p class="muted">Belum ada program bimbel yang terdaftar.</p>'}`;
    const childSelect = document.getElementById('childSelect');
    if (childSelect) {
      childSelect.addEventListener('change', () => {
        window.localStorage.setItem('portal-child-id', childSelect.value);
        window.location.reload();
      });
    }
  }

  function renderInvoices(data) {
    const bank = data.bank_account;
    if (bank && (bank.bank_name || bank.account_number)) {
      elements.bankInfo.hidden = false;
      elements.bankInfo.innerHTML = `
        <strong>Cara pembayaran:</strong> transfer ke
        <strong>${escapeHtml(bank.bank_name || '—')}</strong> ·
        ${escapeHtml(bank.account_name || '—')} ·
        <strong>${escapeHtml(bank.account_number || '—')}</strong>.<br>
        <span class="muted">Setelah transfer, mohon konfirmasi pembayaran kepada administrator bimbel agar status tagihan diperbarui.</span>`;
    } else {
      elements.bankInfo.hidden = true;
      elements.bankInfo.innerHTML = '';
    }
    const invoices = data.invoices ?? [];
    if (!invoices.length) {
      elements.invoiceBody.innerHTML = '<p class="empty">Belum ada tagihan.</p>';
      return;
    }
    elements.invoiceBody.innerHTML = invoices.map((invoice) => {
      const period = invoice.kind === 'upfront_installment'
        ? `Cicilan ${invoice.installment_no ?? '—'} dari ${invoice.installment_total ?? '—'}`
        : fmtMonth(invoice.period_month);
      const discount = Number(invoice.discount_amount ?? 0) > 0
        ? `<div class="invoice-meta">Harga ${rupiah(invoice.amount)} · diskon ${rupiah(invoice.discount_amount)}</div>` : '';
      return `
        <div class="invoice-row">
          <div class="invoice-row-head">
            <div>
              <div class="invoice-title">${escapeHtml(invoice.program_name || 'Program bimbel')}</div>
              <div class="invoice-meta">${escapeHtml(period)} · Jatuh tempo ${escapeHtml(fmtDate(invoice.due_date))}</div>
              ${discount}
            </div>
            ${invoiceStatusBadge(invoice.status)}
          </div>
          <div class="invoice-meta">Total ${rupiah(invoice.total_amount)} · Terbayar ${rupiah(invoice.paid_total)} · Sisa ${rupiah(invoice.remaining)}</div>
        </div>`;
    }).join('');
  }

  function scheduleRow(row, withAttendance) {
    const attendance = withAttendance
      ? `<div class="schedule-meta">Kehadiran: ${escapeHtml(attendanceLabel(row.attendance_status))}</div>` : '';
    return `
      <div class="schedule-row">
        <div class="schedule-row-head">
          <div class="schedule-title">${escapeHtml(fmtDate(row.session_date))}</div>
          <span class="badge neutral">${escapeHtml(row.start_time || '')}–${escapeHtml(row.end_time || '')}</span>
        </div>
        <div class="schedule-meta">${escapeHtml(row.program_name || '')} · Pengajar ${escapeHtml(row.tutor_name || '—')} · ${escapeHtml(row.room_name || '—')}</div>
        ${row.meeting_url ? `<div><a class="tryout-link" href="${escapeHtml(row.meeting_url)}" target="_blank" rel="noreferrer">Buka tautan meeting</a></div>` : ''}
        ${attendance}
      </div>`;
  }

  function renderSchedules(data, calendarUrl) {
    const upcoming = data.upcoming ?? [];
    const recent = data.recent ?? [];
    elements.scheduleBody.innerHTML = `
      <p class="section-subtitle">Sesi mendatang (30 hari)</p>
      ${upcoming.length ? upcoming.map((row) => scheduleRow(row, false)).join('') : '<p class="muted">Belum ada jadwal mendatang.</p>'}
      <p class="section-subtitle">Sesi terakhir</p>
      ${recent.length ? recent.map((row) => scheduleRow(row, true)).join('') : '<p class="muted">Belum ada sesi yang telah berjalan.</p>'}
      ${calendarUrl ? `<p style="margin-top:8px"><a class="tryout-link" href="${escapeHtml(calendarUrl)}">Tambahkan ke Kalender (.ics)</a></p>` : ''}`;
  }

  function renderResults(data) {
    const results = data.results ?? [];
    if (!results.length) {
      elements.resultBody.innerHTML = '<p class="empty">Belum ada riwayat tryout.</p>';
      return;
    }
    elements.resultBody.innerHTML = results.map((row) => {
      const title = [row.event_name, row.session_name].filter(Boolean).join(' — ') || 'Tryout';
      let body;
      if (row.visible && row.summary) {
        const pendingNote = row.summary.pending > 0
          ? `<div class="result-meta">${row.summary.pending} esai menunggu penilaian (belum masuk skor).</div>` : '';
        body = `
          <div class="result-row-head">
            <span class="result-percent">${row.summary.percent === null || row.summary.percent === undefined ? '—' : `${row.summary.percent}%`}</span>
          </div>
          <div class="result-meta">${row.summary.correct} tepat dari ${row.summary.graded} soal yang dinilai · ${row.summary.answered} soal dijawab</div>
          ${pendingNote}`;
      } else {
        body = `<div class="result-meta">${row.reason === 'belum_selesai'
          ? 'Tryout belum selesai dikerjakan.'
          : 'Hasil menunggu dirilis oleh administrator.'}</div>`;
      }
      const link = row.tryout_url
        ? `<div><a class="tryout-link" href="${escapeHtml(row.tryout_url)}" target="_blank" rel="noreferrer">Buka halaman tryout peserta</a></div>` : '';
      return `
        <div class="result-row">
          <div class="result-row-head"><div class="result-title">${escapeHtml(title)}</div></div>
          <div class="result-meta">${escapeHtml(fmtDate(row.session_date))}</div>
          ${body}
          ${link}
        </div>`;
    }).join('');
  }

  function renderProgress(data) {
    if (!data) {
      elements.progressBody.innerHTML = '<p class="empty">Progres tidak dapat dimuat.</p>';
      return;
    }
    const registered = data.kind === 'terdaftar';
    const kindBadge = registered
      ? '<span class="badge">Siswa Terdaftar — laporan lengkap</span>'
      : '<span class="badge neutral">Siswa Tryout Saja — laporan tryout</span>';
    const progress = data.progress || {};
    const summary = progress.summary || {};
    const mastery = progress.mastery_mapel ?? [];
    const weakGroups = progress.weak_topics_by_mapel ?? [];
    const trend = summary.score_trend === null || summary.score_trend === undefined
      ? '' : ` · tren ${Number(summary.score_trend) > 0 ? '+' : ''}${escapeHtml(summary.score_trend)} poin`;
    const masteryRows = mastery.length
      ? mastery.map((row) => `<div class="schedule-meta">${escapeHtml(row.mapel || '—')} — ${escapeHtml(row.pct ?? '—')}% (${escapeHtml(row.correct ?? 0)}/${escapeHtml(row.total ?? 0)} soal)</div>`).join('')
      : '<p class="muted">Belum ada data penguasaan.</p>';
    const weakRows = weakGroups.length
      ? weakGroups.map((group) => {
          const topics = (group.topics ?? []).map((topic) => `${escapeHtml(topic.topic)} (${escapeHtml(topic.pct ?? '—')}%)`).join(', ');
          return `<div class="schedule-meta"><strong>${escapeHtml(group.mapel || '—')}</strong> — topik perlu ditingkatkan: ${topics}</div>`;
        }).join('')
      : '<p class="muted">Tidak ada topik lemah yang menonjol saat ini.</p>';
    let extrasHtml;
    if (registered && data.extras) {
      const programs = (data.extras.programs ?? []).map((program) => `<span class="badge">${escapeHtml(program.name || 'Program')}</span>`).join(' ');
      const attendance = data.extras.attendance_by_status || {};
      const attendanceText = Object.entries(attendance).length
        ? Object.entries(attendance).map(([status, count]) => `${escapeHtml(status)}: ${escapeHtml(count)}`).join(' · ')
        : 'belum tercatat';
      const unpaid = data.extras.unpaid || {};
      extrasHtml = `
        <p class="section-subtitle">Program aktif</p>
        <div class="program-list">${programs || '<span class="muted">—</span>'}</div>
        <p class="section-subtitle">Kehadiran bimbel</p>
        <div class="schedule-meta">${attendanceText}</div>
        <p class="section-subtitle">Tagihan</p>
        <div class="schedule-meta">${escapeHtml(unpaid.open_invoices ?? 0)} tagihan terbuka · sisa ${rupiah(unpaid.remaining_amount ?? 0)}</div>`;
    } else {
      extrasHtml = '<p class="muted" style="margin-top:8px">Laporan bimbel (program aktif, kehadiran, dan tagihan) tersedia untuk siswa yang terdaftar pada program bimbel.</p>';
    }
    elements.progressBody.innerHTML = `
      <p>${kindBadge}</p>
      <dl class="kv" style="margin-top:10px">
        <dt>Sesi tryout</dt><dd>${escapeHtml(summary.total_sessions ?? 0)}</dd>
        <dt>Soal dinilai</dt><dd>${escapeHtml(summary.total_questions ?? 0)} soal · ${escapeHtml(summary.pct_correct ?? '—')}% benar${trend}</dd>
      </dl>
      <p class="section-subtitle">Penguasaan per mapel</p>
      ${masteryRows}
      <p class="section-subtitle">Topik perlu ditingkatkan</p>
      ${weakRows}
      ${extrasHtml}
      <p class="section-subtitle">Unduh rapor</p>
      <p><input type="month" id="reportPeriod"> <a class="tryout-link" id="reportDownload" href="#" target="_blank" rel="noreferrer">Unduh Rapor PDF</a></p>`;
    const periodInput = document.getElementById('reportPeriod');
    const downloadLink = document.getElementById('reportDownload');
    const nowDate = new Date();
    const currentPeriod = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}`;
    if (periodInput && downloadLink) {
      periodInput.value = currentPeriod;
      downloadLink.href = `/api/v1/parent/report.pdf?period=${currentPeriod}&v=2`;
      periodInput.addEventListener('change', () => {
        if (periodInput.value) downloadLink.href = `/api/v1/parent/report.pdf?period=${periodInput.value}&v=2`;
      });
    }
  }

  async function loadAll() {
    const [me, invoices, schedules, results, progress] = await Promise.all([
      api('/me'),
      api('/invoices'),
      api('/schedules'),
      api('/results'),
      api('/progress').catch(() => null)
    ]);
    renderProfile(me);
    renderInvoices(invoices);
    const calendarLink = await api('/calendar-link').catch(() => null);
    renderSchedules(schedules, calendarLink?.url);
    renderResults(results);
    renderRemedial();
    renderProgress(progress);
  }

  function renderRemedial() {
    const body = document.getElementById('remedialBody');
    if (!body) return;
    body.innerHTML = `
      <p class="section-subtitle">Latihan remedial</p>
      <p class="muted">Buat paket latihan dari topik yang masih lemah berdasarkan hasil tryout.</p>
      <div style="margin-top:8px"><button type="button" id="remedialButton" class="small">Buat Paket Remedial</button></div>
      <div id="remedialResult"></div>`;
    document.getElementById('remedialButton')?.addEventListener('click', async (event) => {
      const button = event.currentTarget;
      const out = document.getElementById('remedialResult');
      button.disabled = true;
      try {
        const response = await fetch('/api/v1/participant-account/remedial', {
          method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: '{}'
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload?.error?.message ?? `HTTP ${response.status}`);
        const data = payload.data;
        out.innerHTML = `<p style="margin-top:8px">Paket remedial <strong>${escapeHtml(data.question_count)} soal</strong> dibuat:</p>` +
          (data.sessions ?? []).map((session) => (
            `<p><a class="tryout-link" href="${escapeHtml(session.url)}" target="_blank" rel="noreferrer">${escapeHtml(session.mapel_code)} — ${escapeHtml(session.question_count)} soal</a></p>`
          )).join('');
        button.hidden = true;
      } catch (error) {
        toast(error.message, true);
      } finally {
        button.disabled = false;
      }
    });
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
      else {
        showLogin(error.message);
      }
    }
  }

  elements.loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    elements.loginButton.disabled = true;
    elements.loginError.hidden = true;
    try {
      await rawApi('/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: elements.loginUsername.value.trim(),
          password: elements.loginPassword.value,
          cf_turnstile_token: turnstile.token || undefined
        })
      });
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
    window.localStorage.removeItem('portal-child-id');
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
      const response = await fetch('/api/v1/participant-account/change-password', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          current_password: current,
          new_password: next,
          confirm_password: confirm
        })
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body?.error?.message ?? `HTTP ${response.status}`);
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
