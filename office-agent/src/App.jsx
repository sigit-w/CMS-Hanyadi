import { useCallback, useEffect, useMemo, useState } from 'react';
import OfficeCanvas from './components/OfficeCanvas.jsx';

const STATUS_ORDER = ['working', 'review', 'blocked', 'idle'];

const statusColor = {
  working: '#38bdf8',
  review: '#fbbf24',
  blocked: '#fb7185',
  idle: '#94a3b8',
};

function formatNumber(value) {
  return new Intl.NumberFormat('id-ID').format(Number(value || 0));
}

function formatDate(iso) {
  if (!iso) return '-';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function formatClock(date) {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

function timeAgo(iso) {
  if (!iso) return '-';
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return '-';
  const diff = Math.max(0, Date.now() - time);
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'baru saja';
  if (minutes < 60) return `${minutes} mnt lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  return `${days} hari lalu`;
}

function statusLabel(status) {
  return (
    {
      working: 'Bekerja',
      review: 'Review',
      blocked: 'Terblokir',
      idle: 'Siaga',
      offline: 'Offline',
    }[status] || 'Siaga'
  );
}

function StatusPill({ status, label }) {
  return (
    <span className={`status-pill status-${status}`}>
      <span className="status-dot" style={{ background: statusColor[status] || statusColor.idle }} />
      {label || statusLabel(status)}
    </span>
  );
}

function ServiceRow({ service }) {
  return (
    <div className="service-row">
      <span className={`service-dot state-${service.state}`} />
      <div className="service-info">
        <span className="service-label">{service.label}</span>
        <span className="service-detail">{service.detail}</span>
      </div>
      <span className={`service-state state-${service.state}`}>{service.state}</span>
    </div>
  );
}

function TaskStatus({ status }) {
  return (
    <span className={`mini-status mini-${status}`}>
      {status === 'in_progress'
        ? 'progress'
        : status === 'review'
          ? 'review'
          : status === 'blocked'
            ? 'blocked'
            : status === 'done'
              ? 'selesai'
              : status}
    </span>
  );
}

function EmptyDetail({ agents, onPick }) {
  return (
    <div className="detail-empty">
      <div className="detail-orb">
        <span />
        <span />
        <span />
      </div>
      <h3>Ruang kerja agent</h3>
      <p>
        Pilih avatar di office atau chip agent untuk melihat task berjalan, commit terakhir, dan
        status rilis.
      </p>
      <div className="empty-agent-list">
        {agents.map((agent) => (
          <button key={agent.id} type="button" className="empty-agent" onClick={() => onPick(agent.id)}>
            <span className="avatar-mini" style={{ background: agent.accent }}>
              {agent.name.slice(0, 1)}
            </span>
            <span>
              <b>{agent.name}</b>
              <small>{agent.role}</small>
            </span>
            <span className="dot" style={{ background: statusColor[agent.status] }} />
          </button>
        ))}
      </div>
    </div>
  );
}

function AgentDetail({ agent, onClose }) {
  if (!agent) return null;
  const task = agent.currentTask;
  const completion = agent.counts.total
    ? Math.round((agent.counts.done / agent.counts.total) * 100)
    : 0;

  return (
    <div className="agent-detail">
      <div className="detail-head">
        <div className="detail-avatar" style={{ background: agent.accent }}>
          {agent.name.slice(0, 1)}
          <span className={`pulse state-${agent.status}`} />
        </div>
        <div className="detail-title">
          <h2>{agent.name}</h2>
          <p>{agent.role}</p>
        </div>
        <button className="icon-btn" type="button" onClick={onClose} aria-label="Tutup detail">
          ×
        </button>
      </div>

      <div className="detail-status-row">
        <StatusPill status={agent.status} label={agent.statusLabel} />
        <span className="area-label">{agent.area}</span>
      </div>

      <section className={`current-task ${agent.currentCompleted ? 'is-complete' : ''}`}>
        <div className="section-kicker">
          {agent.currentCompleted ? 'Task terakhir' : 'Task berjalan'}
          {task?.priority ? <span className="priority">{task.priority}</span> : null}
        </div>
        {task ? (
          <>
            <div className="current-task-id">
              <b>{task.id}</b>
              <TaskStatus status={task.status} />
            </div>
            <p className="current-task-title">{task.title}</p>
            <div className="current-task-meta">
              <span>{task.phase || 'Roadmap'}</span>
              {agent.currentCompleted ? <span className="ok-text">Selesai</span> : null}
            </div>
          </>
        ) : (
          <p className="muted-text">Tidak ada task aktif. Agent siap menerima pekerjaan baru.</p>
        )}
      </section>

      <div className="stat-grid">
        <div className="stat">
          <span className="stat-value">{completion}%</span>
          <span className="stat-label">task selesai</span>
        </div>
        <div className="stat">
          <span className="stat-value">{formatNumber(agent.counts.done)}</span>
          <span className="stat-label">selesai</span>
        </div>
        <div className="stat">
          <span className={`stat-value ${agent.counts.uncommitted ? 'warn' : ''}`}>
            {formatNumber(agent.counts.uncommitted)}
          </span>
          <span className="stat-label">file WIP</span>
        </div>
      </div>

      <section className="detail-section">
        <div className="section-head">
          <h3>Commit terakhir</h3>
          <span>{agent.recentCommits.length}</span>
        </div>
        {agent.recentCommits.length ? (
          <ul className="commit-list">
            {agent.recentCommits.map((commit) => (
              <li key={commit.hash}>
                <span className="commit-hash">{commit.hash}</span>
                <div>
                  <p>{commit.subject}</p>
                  <small>
                    {timeAgo(commit.date)} · {commit.files} file
                  </small>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted-text">Belum ada commit yang terdeteksi untuk agent ini.</p>
        )}
      </section>

      <section className="detail-section">
        <div className="section-head">
          <h3>Task terakhir</h3>
          <span>{agent.counts.total}</span>
        </div>
        <ul className="task-list">
          {agent.topTasks.map((item) => (
            <li key={item.id}>
              <div className="task-id-line">
                <b>{item.id}</b>
                <TaskStatus status={item.status} />
              </div>
              <p>{item.title}</p>
              <small>{item.phase}</small>
            </li>
          ))}
        </ul>
      </section>

      {agent.recentGates?.length ? (
        <section className="detail-section">
          <div className="section-head">
            <h3>Gate rilis</h3>
            <span>{agent.recentGates.length}</span>
          </div>
          <ul className="gate-list compact">
            {agent.recentGates.map((gate) => (
              <li key={`${gate.id}-${gate.at}`}>
                <span className={`gate-decision ${gate.decision === 'GO' ? 'go' : 'no-go'}`}>
                  {gate.decision}
                </span>
                <div>
                  <b>{gate.id}</b>
                  <small>{gate.phase ? `Fase ${gate.phase}` : 'Release gate'}</small>
                </div>
                <span className="gate-date">{timeAgo(gate.at)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

export default function App() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [sceneApi, setSceneApi] = useState(null);
  const [clock, setClock] = useState(new Date());

  const load = useCallback(async (force = false) => {
    try {
      setLoading(true);
      const response = await fetch(`/api/office${force ? '?refresh=1' : ''}`, {
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });
      if (response.status === 401) {
        window.location.replace('/login');
        return;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      setData(payload);
      setError('');
    } catch (err) {
      setError('Gagal mengambil data office. Menampilkan data terakhir.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const interval = window.setInterval(() => {
      if (!document.hidden) load();
    }, 12000);
    return () => window.clearInterval(interval);
  }, [load]);

  useEffect(() => {
    const interval = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  const selectedAgent = useMemo(
    () => data?.agents.find((agent) => agent.id === selectedId) || null,
    [data, selectedId],
  );

  const handleSelect = useCallback((agent) => {
    setSelectedId(agent?.id || null);
  }, []);

  const pickAgent = useCallback(
    (id) => {
      setSelectedId(id);
      sceneApi?.focusAgent(id);
    },
    [sceneApi],
  );

  const resetView = useCallback(() => {
    setSelectedId(null);
    sceneApi?.resetView();
  }, [sceneApi]);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/logout', { method: 'POST', credentials: 'same-origin' });
    } finally {
      window.location.replace('/login');
    }
  }, []);

  const summary = data?.summary;
  const donePercent = summary?.tasks ? Math.round((summary.done / summary.tasks) * 100) : 0;
  const agents = data?.agents || [];
  const gates = data?.gates || [];
  const activities = data?.activities || [];

  return (
    <div className="office-app">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">H</div>
          <div>
            <h1>Hanyadi Virtual Office</h1>
            <p>Agent monitoring · software house workspace</p>
          </div>
        </div>

        <div className="topbar-center">
          <span className={`live-chip ${loading ? 'is-loading' : ''}`}>
            <span className="live-dot" />
            {loading ? 'Sinkronisasi' : 'Live'}
          </span>
          <span className="clock">{formatClock(clock)} WIB</span>
          {data?.repo ? (
            <span className="repo-chip">
              {data.repo.branch} · {data.repo.head}
            </span>
          ) : null}
        </div>

        <div className="topbar-actions">
          <button className={`ghost-btn ${loading ? 'spin' : ''}`} type="button" onClick={() => load(true)}>
            <span aria-hidden="true">↻</span> Refresh
          </button>
          <button className="ghost-btn" type="button" onClick={resetView}>
            Reset view
          </button>
          <button className="ghost-btn danger" type="button" onClick={logout}>
            Keluar
          </button>
        </div>
      </header>

      {error ? <div className="error-banner">{error}</div> : null}

      <main className="workspace">
        <aside className="panel side-panel left-panel">
          <div className="summary-card">
            <div className="ring-stat" style={{ '--pct': `${donePercent}%` }}>
              <div>
                <b>{donePercent}%</b>
                <span>task</span>
              </div>
            </div>
            <div className="summary-copy">
              <span className="section-kicker">Progress workspace</span>
              <h2>{formatNumber(summary?.done)} selesai</h2>
              <p>dari {formatNumber(summary?.tasks)} task tercatat</p>
            </div>
          </div>

          <div className="summary-grid">
            <div className="summary-mini">
              <span>Agent</span>
              <b>{formatNumber(summary?.agents)}</b>
            </div>
            <div className="summary-mini">
              <span>Aktif</span>
              <b className="accent">{formatNumber(summary?.active)}</b>
            </div>
            <div className="summary-mini">
              <span>Gate</span>
              <b>{formatNumber(summary?.gates)}</b>
            </div>
            <div className="summary-mini">
              <span>WIP</span>
              <b className={summary?.dirty ? 'warn' : ''}>{formatNumber(summary?.dirty)}</b>
            </div>
          </div>

          <section className="panel-section">
            <div className="section-head">
              <h3>Layanan</h3>
              <span className="live-mini">health</span>
            </div>
            <div className="service-list">
              {data?.services?.map((service) => (
                <ServiceRow key={service.id} service={service} />
              )) || <p className="muted-text">Memuat status layanan…</p>}
            </div>
          </section>

          <section className="panel-section">
            <div className="section-head">
              <h3>Gate terakhir</h3>
              <span>{gates.length}</span>
            </div>
            <ul className="gate-list">
              {gates.slice(0, 5).map((gate) => (
                <li key={`${gate.id}-${gate.at}`}>
                  <span className={`gate-decision ${gate.decision === 'GO' ? 'go' : 'no-go'}`}>
                    {gate.decision}
                  </span>
                  <div>
                    <b>{gate.id}</b>
                    <small>{gate.phase ? `Fase ${gate.phase}` : 'Release gate'}</small>
                  </div>
                  <span className="gate-date">{timeAgo(gate.at)}</span>
                </li>
              ))}
              {!gates.length ? <p className="muted-text">Belum ada gate terdeteksi.</p> : null}
            </ul>
          </section>
        </aside>

        <section className="stage-wrap">
          <div className="stage-glow" />
          <OfficeCanvas data={data} onSelect={handleSelect} onScene={setSceneApi} />

          <div className="stage-top">
            <div className="stage-live">
              <span className="live-dot" />
              <div>
                <b>Office live</b>
                <small>Update {data ? formatDate(data.generatedAt) : '—'}</small>
              </div>
            </div>
            <div className="agent-chips">
              {agents.map((agent) => (
                <button
                  key={agent.id}
                  type="button"
                  className={`agent-chip ${selectedId === agent.id ? 'is-active' : ''}`}
                  onClick={() => pickAgent(agent.id)}
                  style={{ '--agent': agent.accent }}
                >
                  <span className="chip-dot" style={{ background: statusColor[agent.status] }} />
                  <span>{agent.name}</span>
                  <small>{agent.role.split(' ')[0]}</small>
                </button>
              ))}
            </div>
          </div>

          <div className="stage-bottom">
            <div className="legend">
              {STATUS_ORDER.map((status) => (
                <span key={status}>
                  <i style={{ background: statusColor[status] }} />
                  {statusLabel(status)}
                </span>
              ))}
            </div>
            {data?.repo ? (
              <div className="stage-meta">
                <span>{data.repo.dirty} file WIP</span>
                <span className="sep">·</span>
                <span>{data.repo.headSubject.slice(0, 56)}</span>
              </div>
            ) : null}
          </div>
        </section>

        <aside className="panel side-panel right-panel">
          {selectedAgent ? (
            <AgentDetail agent={selectedAgent} onClose={() => setSelectedId(null)} />
          ) : (
            <EmptyDetail agents={agents} onPick={pickAgent} />
          )}
        </aside>
      </main>

      <footer className="activity-bar">
        <div className="activity-title">
          <span className="live-dot" />
          Aktivitas
        </div>
        <div className="activity-scroll">
          {activities.map((activity, index) => (
            <div className="activity-card" key={`${activity.type}-${activity.at}-${index}`}>
              <span className={`activity-type ${activity.type}`}>
                {activity.type === 'gate' ? 'GATE' : 'COMMIT'}
              </span>
              <div>
                <p>{activity.title}</p>
                <small>{activity.meta}</small>
              </div>
              <span className="activity-time">{timeAgo(activity.at)}</span>
            </div>
          ))}
          {!activities.length ? <span className="muted-text">Memuat aktivitas…</span> : null}
        </div>
      </footer>
    </div>
  );
}
