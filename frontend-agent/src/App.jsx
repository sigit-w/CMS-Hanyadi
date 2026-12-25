import { lazy, Suspense, useEffect, useState } from 'react';
import {
  Home, LayoutDashboard, ClipboardList, ClipboardCheck, BarChart3, TrendingUp, Users, Shield, FileText, BookOpen, GraduationCap, Settings, LogOut, Menu, X, ChevronRight, ScrollText, MessageCircle
} from 'lucide-react';
import LoginView from './components/LoginView.jsx';
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const HomeDashboard = lazy(() => import('./pages/HomeDashboard.jsx'));
const QuestionSheets = lazy(() => import('./pages/QuestionSheets.jsx'));
const NeedReview = lazy(() => import('./pages/NeedReview.jsx'));
const ResearchQueryConfig = lazy(() => import('./pages/ResearchQueryConfig.jsx'));
const RoleManagement = lazy(() => import('./pages/RoleManagement.jsx'));
const MapelManagement = lazy(() => import('./pages/MapelManagement.jsx'));
const ProgramBelajarManagement = lazy(() => import('./pages/ProgramBelajarManagement.jsx'));
const SystemReport = lazy(() => import('./pages/SystemReport.jsx'));
const TryoutReport = lazy(() => import('./pages/TryoutReport.jsx'));
const EssayGrading = lazy(() => import('./pages/EssayGrading.jsx'));
const QuestionAnalysis = lazy(() => import('./pages/QuestionAnalysis.jsx'));
const AuditLogs = lazy(() => import('./pages/AuditLogs.jsx'));
const NotificationOutbox = lazy(() => import('./pages/NotificationOutbox.jsx'));
const StudentProgressReport = lazy(() => import('./pages/StudentProgressReport.jsx'));
const UserManagement = lazy(() => import('./pages/UserManagement.jsx'));
const TryoutManagement = lazy(() => import('./pages/TryoutManagement.jsx'));
const TryoutParticipantsPage = lazy(() => import('./pages/TryoutParticipantsPage.jsx'));
const ProspektusManagement = lazy(() => import('./pages/ProspektusManagement.jsx'));
const PesertaManagement = lazy(() => import('./pages/PesertaManagement.jsx'));
const BimbelTutorManagement = lazy(() => import('./pages/BimbelTutorManagement.jsx'));
const BimbelRoomManagement = lazy(() => import('./pages/BimbelRoomManagement.jsx'));
const BimbelBillingManagement = lazy(() => import('./pages/BimbelBillingManagement.jsx'));
const BimbelSessionManagement = lazy(() => import('./pages/BimbelSessionManagement.jsx'));
const BimbelPayoutManagement = lazy(() => import('./pages/BimbelPayoutManagement.jsx'));
const BiayaMapelManagement = lazy(() => import('./pages/BiayaMapelManagement.jsx'));
import { getMe, getDashboardSummary, logout } from './api.js';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { useBrandingCms } from './hooks/useBranding.js';

function useHashRoute() {
  const read = () => window.location.hash.replace(/^#/, '') || '/';
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => setRoute(read());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

const NAV_GROUPS = [
  {
    key: 'manajemen-soal',
    label: 'Manajemen Soal',
    items: [
      { path: '/questions', hash: '#/questions', label: 'Daftar & Buat Soal', permission: 'questions.read', icon: LayoutDashboard },
      { path: '/questions/need-review', hash: '#/questions/need-review', label: 'Need Review', permission: 'questions.review', icon: ClipboardList },
      { path: '/question-sheets', hash: '#/question-sheets', label: 'Lembar Soal', permission: 'question_sheets.read', icon: FileText },
      { path: '/reports/question-analysis', hash: '#/reports/question-analysis', label: 'Analisis Soal', permission: 'questions.read', icon: BarChart3 }
    ]
  },
  {
    key: 'manajemen-tryout',
    label: 'Manajemen Tryout',
    items: [
      { path: '/tryouts', hash: '#/tryouts', label: 'Buat/Daftar Tryout', permission: 'tryouts.read', icon: ClipboardList },
      { path: '/tryouts/peserta-umum', hash: '#/tryouts/peserta-umum', label: 'Peserta Umum', permission: 'tryouts.read', icon: Users },
      { path: '/tryout-gradings', hash: '#/tryout-gradings', label: 'Penilaian Esai', permission: 'tryout_grading.manage', icon: ClipboardCheck },
      { path: '/reports/tryout', hash: '#/reports/tryout', label: 'Laporan Tryout', permission: 'tryout_reports.read', icon: BarChart3 },
      { path: '/reports/student-progress', hash: '#/reports/student-progress', label: 'Progres Siswa', permission: 'tryout_reports.read', icon: TrendingUp }
    ]
  },
  {
    key: 'manajemen-bimbel',
    label: 'Manajemen Bimbel',
    items: [
      { path: '/bimbel/siswa', hash: '#/bimbel/siswa', label: 'Kelola Siswa', permission: 'participants.read', icon: Users },
      { path: '/bimbel/program-belajar', hash: '#/bimbel/program-belajar', label: 'Kelola Program Belajar', permission: 'program_belajar.read', icon: GraduationCap },
      { path: '/bimbel/biaya-mapel', hash: '#/bimbel/biaya-mapel', label: 'Biaya Mapel', permission: 'mapels.read', icon: BookOpen },
      { path: '/bimbel/tutor', hash: '#/bimbel/tutor', label: 'Tutor / Pengajar', permission: 'bimbel_tutor.read', icon: GraduationCap },
      { path: '/bimbel/ruang-kelas', hash: '#/bimbel/ruang-kelas', label: 'Ruang Kelas', permission: 'bimbel_room.read', icon: GraduationCap },
      { path: '/bimbel/tagihan-paket', hash: '#/bimbel/tagihan-paket', label: 'Keuangan', permission: 'bimbel_billing.read', icon: GraduationCap },
      { path: '/bimbel/sesi-dan-jadwal', hash: '#/bimbel/sesi-dan-jadwal', label: 'Sesi & Jadwal', permission: 'bimbel_schedule.read', icon: GraduationCap },
      { path: '/bimbel/fee-payout-pengajar', hash: '#/bimbel/fee-payout-pengajar', label: 'Fee & Payout Pengajar', permission: 'bimbel_payout.read', icon: GraduationCap }
    ]
  },
  {
    key: 'setting',
    label: 'Setting',
    items: [
      { path: '/mapels', hash: '#/mapels', label: 'Pengaturan Umum', permission: 'mapels.read', icon: BookOpen },
      { path: '/research-query-config', hash: '#/research-query-config', label: 'Query Research Agent', permission: 'research_queries.read', icon: Settings },
      { path: '/roles', hash: '#/roles', label: 'Kelola Role', permission: 'roles.read', icon: Shield },
      { path: '/reports/system', hash: '#/reports/system', label: 'Laporan Sistem', permission: 'reports.read', icon: FileText },
      { path: '/audit-logs', hash: '#/audit-logs', label: 'Log Aktivitas', permission: 'reports.read', icon: ScrollText },
      { path: '/notifications/outbox', hash: '#/notifications/outbox', label: 'Antrean WhatsApp', permission: 'reports.read', icon: MessageCircle }
    ]
  }
];

const NAV_STANDALONE = [
  { path: '/users/new', hash: '#/users/new', label: 'Buat User', permission: 'users.create', icon: Users }
];

const NAV_HOME = { path: '/', hash: '#/', label: 'Beranda', permission: null, icon: Home };
const NAV_ITEMS = [NAV_HOME, ...NAV_GROUPS.flatMap((group) => group.items), ...NAV_STANDALONE];
const ROUTE_ALIASES = {
  '/questions/new': '/questions',
  '/question-sheets/new': '/question-sheets',
  '/tryouts/new': '/tryouts',
  '/tryouts/peserta': '/bimbel/siswa',
  '/bimbel/siswa/new': '/bimbel/siswa',
  '/tryouts/prospektus': '/tryouts/peserta-umum',
  '/program-belajar': '/bimbel/program-belajar',
  '/bimbel/program-belajar/new': '/bimbel/program-belajar',
  '/bimbel/operasional': '/bimbel/tutor',
  '/bimbel/tutor/new': '/bimbel/tutor'
};
const HASH_REDIRECT_ALIASES = { '/tryouts/prospektus': '/tryouts/peserta-umum' };

function NavLink({ item, active, onNavigate, badge }) {
  const Icon = item.icon;
  return (
    <a
      href={item.hash}
      onClick={onNavigate}
      className={cn(
        'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
        active ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
      )}
    >
      <Icon className="h-4 w-4" />
      <span>{item.label}</span>
      {Number(badge ?? 0) > 0 && (
        <span className="ml-auto">
          <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{badge}</Badge>
        </span>
      )}
    </a>
  );
}

export default function App() {
  const branding = useBrandingCms();
  const [brandLogoFailed, setBrandLogoFailed] = useState(false);
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [questionsRefresh, setQuestionsRefresh] = useState(0);
  const [dashboardWidgets, setDashboardWidgets] = useState({});
  const route = useHashRoute();
  const participantsMatch = route.match(/^\/tryouts\/(\d+)\/peserta$/);
  const activePath = participantsMatch ? '/tryouts' : (ROUTE_ALIASES[route] ?? route);

  useEffect(() => {
    let active = true;
    getMe()
      .then((data) => { if (active) setSession(data); })
      .catch(() => { if (active) setSession(null); })
      .finally(() => { if (active) setAuthLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => { setMobileOpen(false); }, [route]);

  useEffect(() => {
    if (!session) return;
    let active = true;
    getDashboardSummary()
      .then((data) => { if (active) setDashboardWidgets(data.widgets ?? {}); })
      .catch(() => {});
    return () => { active = false; };
  }, [session]);

  const badgeForPath = (path) => ({
    '/questions/need-review': dashboardWidgets.need_review?.count,
    '/tryout-gradings': dashboardWidgets.grading_pending?.count,
    '/bimbel/tagihan-paket': dashboardWidgets.invoices_due?.count,
    '/bimbel/fee-payout-pengajar': dashboardWidgets.payouts_unpaid?.count
  }[path] ?? 0);

  useEffect(() => { setBrandLogoFailed(false); }, [branding.logo_url]);

  useEffect(() => {
    const redirect = HASH_REDIRECT_ALIASES[route];
    if (redirect) window.location.hash = `#${redirect}`;
  }, [route]);

  const can = (permission) => {
    const perms = session?.permissions ?? [];
    if (perms.includes(permission)) return true;
    const [resource, op] = String(permission).split('.');
    if (!['create', 'read', 'update', 'delete'].includes(op)) return false;
    return perms.includes(`${resource}.manage`) || (resource === 'questions' && perms.includes('questions.write'));
  };

  async function handleLogout() {
    try {
      await logout();
    } finally {
      window.location.hash = '/';
      setSession(null);
    }
  }

  if (authLoading) {
    return <div className="flex min-h-screen items-center justify-center p-6"><Alert className="max-w-md">Memeriksa sesi…</Alert></div>;
  }

  if (!session) {
    return (
      <LoginView
        branding={branding}
        onLogin={() => getMe()
          .then((data) => setSession(data))
          .catch(() => setSession(null))}
      />
    );
  }

  const current = NAV_ITEMS.find((item) => item.path === activePath);
  let page;
  if (!current) {
    page = <div className="rounded-xl border bg-card p-6"><h2 className="text-lg font-semibold">Halaman tidak ditemukan</h2></div>;
  } else if (current.permission && !can(current.permission)) {
    page = <div className="rounded-xl border bg-card p-6"><h2 className="text-lg font-semibold">Akses ditolak</h2>
      <p className="mt-2 text-sm text-muted-foreground">Akun Anda tidak memiliki permission {current.permission}.</p></div>;
  } else if (activePath === '/') {
    page = <HomeDashboard session={session} />;
  } else if (participantsMatch) {
    page = (
      <TryoutParticipantsPage
        tryoutId={participantsMatch[1]}
        onBack={() => { window.location.hash = '#/tryouts'; }}
      />
    );
  } else if (activePath === '/questions') {
    page = (
      <Dashboard
        can={can}
        refreshKey={questionsRefresh}
        tab={route === '/questions/new' ? 'create' : 'list'}
        onTabChange={(tab) => { window.location.hash = tab === 'create' ? '#/questions/new' : '#/questions'; }}
        onDraftCreated={() => setQuestionsRefresh((key) => key + 1)}
      />
    );
  } else if (activePath === '/questions/need-review') {
    page = <NeedReview refreshKey={questionsRefresh} />;
  } else if (activePath === '/reports/question-analysis') {
    page = <QuestionAnalysis />;
  } else if (activePath === '/question-sheets') {
    page = (
      <QuestionSheets
        tab={route === '/question-sheets/new' ? 'create' : 'list'}
        onTabChange={(tab) => { window.location.hash = tab === 'create' ? '#/question-sheets/new' : '#/question-sheets'; }}
      />
    );
  } else if (activePath === '/users/new') {
    page = <UserManagement can={can} />;
  } else if (activePath === '/tryouts') {
    page = (
      <TryoutManagement
        tab={route === '/tryouts/new' ? 'create' : 'list'}
        onTabChange={(tab) => { window.location.hash = tab === 'create' ? '#/tryouts/new' : '#/tryouts'; }}
      />
    );
  } else if (activePath === '/tryouts/peserta-umum') {
    page = <ProspektusManagement />;
  } else if (activePath === '/bimbel/siswa') {
    page = (
      <PesertaManagement
        tab={route === '/bimbel/siswa/new' ? 'create' : 'list'}
        onTabChange={(tab) => { window.location.hash = tab === 'create' ? '#/bimbel/siswa/new' : '#/bimbel/siswa'; }}
      />
    );
  } else if (activePath === '/mapels') {
    page = <MapelManagement can={can} />;
  } else if (activePath === '/bimbel/program-belajar') {
    page = (
      <ProgramBelajarManagement
        tab={route === '/bimbel/program-belajar/new' ? 'create' : 'list'}
        onTabChange={(tab) => { window.location.hash = tab === 'create' ? '#/bimbel/program-belajar/new' : '#/bimbel/program-belajar'; }}
      />
    );
  } else if (activePath === '/bimbel/biaya-mapel') {
    page = <BiayaMapelManagement />;
  } else if (activePath === '/bimbel/tutor') {
    page = <BimbelTutorManagement tab={route === '/bimbel/tutor/new' ? 'create' : 'list'} onTabChange={(tab) => { window.location.hash = tab === 'create' ? '#/bimbel/tutor/new' : '#/bimbel/tutor'; }} />;
  } else if (activePath === '/bimbel/ruang-kelas') {
    page = <BimbelRoomManagement />;
  } else if (activePath === '/bimbel/tagihan-paket') {
    page = <BimbelBillingManagement />;
  } else if (activePath === '/bimbel/sesi-dan-jadwal') {
    page = <BimbelSessionManagement />;
  } else if (activePath === '/bimbel/fee-payout-pengajar') {
    page = <BimbelPayoutManagement />;
  } else if (activePath === '/research-query-config') {
    page = <ResearchQueryConfig />;
  } else if (activePath === '/roles') {
    page = <RoleManagement />;
  } else if (activePath === '/reports/system') {
    page = <SystemReport />;
  } else if (activePath === '/tryout-gradings') {
    page = <EssayGrading />;
  } else if (activePath === '/notifications/outbox') {
    page = <NotificationOutbox />;
  } else if (activePath === '/audit-logs') {
    page = <AuditLogs />;
  } else if (activePath === '/reports/student-progress') {
    page = <StudentProgressReport />;
  } else {
    page = <TryoutReport />;
  }

  const visibleGroups = NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => can(i.permission)) })).filter((g) => g.items.length);
  const visibleStandalone = NAV_STANDALONE.filter((i) => can(i.permission));
  const breadcrumbs = current ? [NAV_GROUPS.find((g) => g.items.some((i) => i.path === current.path))?.label, current.label].filter(Boolean) : ['CMS'];

  const SidebarContent = () => (
    <div className="flex h-full flex-col">
      <div className="px-6 py-5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg bg-primary text-primary-foreground text-sm font-bold">
            {branding.logo_url && !brandLogoFailed
              ? <img src={branding.logo_url} alt="" className="h-full w-full object-contain"
                  onError={() => setBrandLogoFailed(true)} />
              : branding.name.slice(0, 2).toUpperCase()}</div>
          <div>
            <div className="text-sm font-semibold leading-none">{branding.name}</div>
            <div className="text-xs text-muted-foreground">CMS Admin</div>
          </div>
        </div>
      </div>
      <Separator />
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        <div>
          <NavLink item={NAV_HOME} active={activePath === '/'} onNavigate={() => setMobileOpen(false)} />
        </div>
        {visibleGroups.map((group) => (
          <div key={group.key}>
            <div className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">{group.label}</div>
            <div className="space-y-1">
              {group.items.map((item) => (
                <NavLink key={item.path} item={item} active={activePath === item.path} onNavigate={() => setMobileOpen(false)} badge={badgeForPath(item.path)} />
              ))}
            </div>
          </div>
        ))}
        {visibleStandalone.length > 0 && (
          <div>
            <div className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">User</div>
            <div className="space-y-1">
              {visibleStandalone.map((item) => (
                <NavLink key={item.path} item={item} active={activePath === item.path} onNavigate={() => setMobileOpen(false)} />
              ))}
            </div>
          </div>
        )}
      </nav>
      <Separator />
      <div className="p-4">
        <div className="rounded-lg border bg-muted/30 p-3">
          <div className="text-sm font-medium truncate">{session.user.username}</div>
          <div className="mb-2 flex flex-wrap gap-1 mt-1">
            {(session.roles ?? []).map((r) => <Badge key={r} variant="secondary" className="text-[10px] px-1.5 py-0">{r}</Badge>)}
          </div>
          <Button variant="outline" size="sm" className="w-full justify-start" onClick={handleLogout}><LogOut className="h-4 w-4" />Keluar</Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-muted/40">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r bg-background lg:block">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 border-r bg-background shadow-xl">
            <button className="absolute right-3 top-4 rounded-md p-1 hover:bg-accent" onClick={() => setMobileOpen(false)}><X className="h-4 w-4" /></button>
            <SidebarContent />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur sm:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)}><Menu className="h-5 w-5" /></Button>
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            {breadcrumbs.map((b, i) => (
              <span key={b} className="flex items-center gap-1">
                {i > 0 && <ChevronRight className="h-3.5 w-3.5" />}
                <span className={i === breadcrumbs.length - 1 ? 'text-foreground font-medium' : ''}>{b}</span>
              </span>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Badge variant="outline" className="hidden sm:inline-flex">{session.user.username}</Badge>
          </div>
        </header>
        <main className="p-4 sm:p-6 space-y-6">
          <Suspense fallback={<div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">Memuat halaman…</div>}>
            {page}
          </Suspense>
        </main>
      </div>
    </div>
  );
}
