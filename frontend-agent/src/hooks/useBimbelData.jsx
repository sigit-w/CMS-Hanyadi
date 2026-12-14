import { useEffect, useState } from 'react';
import {
  getBimbelEnrollments, getBimbelInvoices, getBimbelPayouts, getBimbelRooms,
  getBimbelSessions, getBimbelTutors, getProgramsBelajar, getSiswa
} from '../api.js';
import { useToastedState } from '@/components/ui/toast';

export const currency = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 2 });
export const FEE_MODES = ['flat_monthly', 'per_session'];
export const SESSION_STATUSES = ['scheduled', 'completed', 'cancelled', 'rescheduled', 'no_show'];
export const ATT = ['present', 'absent', 'excused'];
export const now = new Date();
export const EMPTY_PERIOD = { year: String(now.getFullYear()), month: String(now.getMonth() + 1) };

export function Field({ label, children }) {
  return <div className="space-y-1"><label className="text-xs font-medium">{label}</label>{children}</div>;
}

export function useBimbelData(invoiceStatus = 'unpaid') {
  const [tutors, setTutors] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [siswa, setSiswa] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [counts, setCounts] = useState({ unpaid: 0, paid: 0 });
  const [payouts, setPayouts] = useState([]);
  const [error, setError] = useToastedState('error');
  const [notice, setNotice] = useToastedState('success');
  const [saving, setSaving] = useState(false);

  async function load() {
    const [t, r, p, s, e, ses, inv, pay] = await Promise.all([
      getBimbelTutors(), getBimbelRooms(), getProgramsBelajar(), getSiswa(),
      getBimbelEnrollments(), getBimbelSessions(), getBimbelInvoices({ status: invoiceStatus }), getBimbelPayouts()
    ]);
    setTutors(t.tutors ?? []);
    setRooms(r.rooms ?? []);
    setPrograms(p.programs ?? []);
    setSiswa(s.siswa ?? []);
    setEnrollments(e.enrollments ?? []);
    setSessions(ses.sessions ?? []);
    setInvoices(inv.invoices ?? []);
    setCounts(inv.counts ?? { unpaid: 0, paid: 0 });
    setPayouts(pay.payouts ?? []);
  }

  useEffect(() => { load().catch((e) => setError(e.message)); }, [invoiceStatus]);

  async function run(action, message) {
    setError(''); setNotice(''); setSaving(true);
    try { await action(); await load(); setNotice(message); }
    catch (e) { setError(e.message); }
    finally { setSaving(false); }
  }

  const siswaName = (id) => siswa.find((x) => Number(x.id) === Number(id))?.name ?? siswa.find((x) => Number(x.id) === Number(id))?.nama ?? `#${id}`;
  const tutorName = (id) => tutors.find((x) => Number(x.id) === Number(id))?.name ?? `#${id}`;
  const roomName = (id) => rooms.find((x) => Number(x.id) === Number(id))?.name ?? `#${id}`;
  const programName = (id) => programs.find((x) => Number(x.id) === Number(id))?.name ?? `#${id}`;

  return {
    tutors, rooms, programs, siswa, enrollments, sessions, invoices, counts, payouts,
    error, setError, notice, setNotice, saving, load, run, siswaName, tutorName, roomName, programName
  };
}
