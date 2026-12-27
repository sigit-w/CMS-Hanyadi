const BASE = '/api/v1';

export class ApiRequestError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

let refreshing = null;

async function rawRequest(path, options = {}) {
  const headers = options.body instanceof FormData
    ? { ...(options.headers ?? {}) }
    : { 'Content-Type': 'application/json', ...(options.headers ?? {}) };
  const response = await fetch(`${BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiRequestError(
      body?.error?.message ?? `HTTP ${response.status}`,
      response.status,
      body?.error?.code
    );
  }
  return body.data;
}

async function request(path, options = {}) {
  try {
    return await rawRequest(path, options);
  } catch (error) {
    if (error.status !== 401 || path.startsWith('/auth/') || path.startsWith('/login')) throw error;
    if (!refreshing) {
      refreshing = rawRequest('/auth/refresh', { method: 'POST' })
        .finally(() => { refreshing = null; });
    }
    try {
      await refreshing;
    } catch {
      throw error;
    }
    return rawRequest(path, options);
  }
}

async function blobRequest(path) {
  const fetchBlob = async () => {
    const response = await fetch(`${BASE}${path}`, { credentials: 'include' });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new ApiRequestError(
        body?.error?.message ?? `HTTP ${response.status}`,
        response.status,
        body?.error?.code
      );
    }
    return response.blob();
  };
  try {
    return await fetchBlob();
  } catch (error) {
    if (error.status !== 401) throw error;
    if (!refreshing) {
      refreshing = rawRequest('/auth/refresh', { method: 'POST' })
        .finally(() => { refreshing = null; });
    }
    try {
      await refreshing;
    } catch {
      throw error;
    }
    return fetchBlob();
  }
}

function withQuery(path, params = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value));
  }
  const search = query.toString();
  return `${path}${search ? `?${search}` : ''}`;
}

export const login = (username, password) =>
  rawRequest('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });
export const logout = () => rawRequest('/auth/logout', { method: 'POST' });
export const getMe = () => request('/auth/me');
export const getDashboardSummary = () => request('/dashboard/summary');
export const getMapels = (params) => {
  const query = new URLSearchParams(params).toString();
  return request(`/mapels${query ? `?${query}` : ''}`);
};
export const createMapel = (payload) =>
  request('/mapels', { method: 'POST', body: JSON.stringify(payload) });
export const updateMapel = (id, payload) =>
  request(`/mapels/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
export const deleteMapel = (id) => request(`/mapels/${id}`, { method: 'DELETE' });
export const getJenjangs = (params) => request(withQuery('/jenjangs', params ?? {}));
export const createJenjang = (payload) =>
  request('/jenjangs', { method: 'POST', body: JSON.stringify(payload) });
export const updateJenjang = (id, payload) =>
  request(`/jenjangs/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
export const deleteJenjang = (id) => request(`/jenjangs/${id}`, { method: 'DELETE' });
export const getBankAccountSetting = () => request('/settings/bank-account');
export const updateBankAccountSetting = (payload) =>
  request('/settings/bank-account', { method: 'PUT', body: JSON.stringify(payload) });
export const getBillingModel = () => request('/settings/billing-model');
export const updateBillingModel = (billing_model) =>
  request('/settings/billing-model', { method: 'PUT', body: JSON.stringify({ billing_model }) });
export const getMapelBiaya = () => request('/mapel-biaya');
export const setMapelBiaya = (items) =>
  request('/mapel-biaya', { method: 'PUT', body: JSON.stringify({ items }) });
export const getProgramsBelajar = () => request('/program-belajar');
export const getProgramBelajar = (id) => request(`/program-belajar/${id}`);
export const createProgramBelajar = (payload) =>
  request('/program-belajar', { method: 'POST', body: JSON.stringify(payload) });
export const updateProgramBelajar = (id, payload) =>
  request(`/program-belajar/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
export const deleteProgramBelajar = (id) => request(`/program-belajar/${id}`, { method: 'DELETE' });
export const getQuestions = (params) => request(withQuery('/questions', params ?? {}));
export const getQuestion = (id) => request(`/questions/${id}`);
export function createQuestion(payload, imageFile = null) {
  if (!imageFile) {
    return request('/questions', { method: 'POST', body: JSON.stringify(payload) });
  }
  const form = new FormData();
  form.append('payload', JSON.stringify(payload));
  form.append('image', imageFile);
  return request('/questions', { method: 'POST', body: form });
}
export function updateQuestion(id, payload, imageFile = null) {
  if (!imageFile) {
    return request(`/questions/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
  }
  const form = new FormData();
  form.append('payload', JSON.stringify(payload));
  form.append('image', imageFile);
  return request(`/questions/${id}`, { method: 'PUT', body: form });
}
export function createQuestionDraft(payload, imageFile = null) {
  if (!imageFile) {
    return request('/question-drafts', { method: 'POST', body: JSON.stringify(payload) });
  }
  const form = new FormData();
  form.append('payload', JSON.stringify(payload));
  form.append('image', imageFile);
  return request('/question-drafts', { method: 'POST', body: form });
}
export const deleteQuestion = (id) =>
  request(`/questions/${id}`, { method: 'DELETE' });
export const getResearchSubmissions = (params) =>
  request(withQuery('/research-submissions', params ?? {}));
export const getResearchSubmission = (id) => request(`/research-submissions/${id}`);
export function updateResearchSubmission(id, payload, imageFile = null) {
  if (!imageFile) {
    return request(`/research-submissions/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
  }
  const form = new FormData();
  form.append('payload', JSON.stringify(payload));
  form.append('image', imageFile);
  return request(`/research-submissions/${id}`, { method: 'PUT', body: form });
}
export const approveResearchSubmission = (id, decisionNote = '') =>
  request(`/research-submissions/${id}/approve`, {
    method: 'POST',
    body: JSON.stringify({ decision_note: decisionNote })
  });
export const rejectResearchSubmission = (id, decisionNote = '') =>
  request(`/research-submissions/${id}/reject`, {
    method: 'POST',
    body: JSON.stringify({ decision_note: decisionNote })
  });
export const getQuestionSheets = (params) => request(withQuery('/question-sheets', params ?? {}));
export const getQuestionSheet = (id) => request(`/question-sheets/${id}`);
export const getQuestionSheetCode = (mapel, jenjang) =>
  request(withQuery('/question-sheets/generate-code', { mapel, jenjang }));
export const getQuestionSheetPicker = (params) => {
  const query = new URLSearchParams(params).toString();
  return request(`/question-sheets/question-picker${query ? `?${query}` : ''}`);
};
export const createQuestionSheet = (payload) =>
  request('/question-sheets', { method: 'POST', body: JSON.stringify(payload) });
export const updateQuestionSheet = (id, payload) =>
  request(`/question-sheets/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
export const deleteQuestionSheet = (id) => request(`/question-sheets/${id}`, { method: 'DELETE' });
export const downloadQuestionSheetPdf = (id) => blobRequest(`/question-sheets/${id}/questions.pdf`);
export const getSiswa = (params) => request(withQuery('/siswa', params));
export const getParticipants = (params) => request(withQuery('/participants', params));
export const getParticipantDetail = (id) => request(`/participants/${id}/detail`);
export const createParticipant = (payload) =>
  request('/participants', { method: 'POST', body: JSON.stringify(payload) });
export const updateParticipant = (id, payload) =>
  request(`/participants/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
export const deleteParticipant = (id) => request(`/participants/${id}`, { method: 'DELETE' });
export const markParticipantProspek = (id) =>
  request(`/participants/${id}/prospek`, { method: 'POST' });
export const getProspektus = (params) => request(withQuery('/prospektus', params));
export const getProspektusDetail = (id) => request(`/prospektus/${id}`);
export const registerProspektus = (id, payload) =>
  request(`/prospektus/${id}/daftar`, { method: 'POST', body: JSON.stringify(payload) });
export const updateParticipantPassword = (id, password, confirmPassword) =>
  request(`/participants/${id}/password`, {
    method: 'PUT',
    body: JSON.stringify({ password, confirm_password: confirmPassword })
  });
export const getTryouts = () => request('/tryouts');
export const getTryout = (id) => request(`/tryouts/${id}`);
export const createTryout = (payload) =>
  request('/tryouts', { method: 'POST', body: JSON.stringify(payload) });
export const updateTryout = (id, payload) =>
  request(`/tryouts/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
export const updateTryoutCbt = (id, payload) =>
  request(`/tryouts/${id}/cbt`, { method: 'PATCH', body: JSON.stringify(payload) });
export const updateTryoutResultVisibility = (id, payload) =>
  request(`/tryouts/${id}/result-visibility`, { method: 'PATCH', body: JSON.stringify(payload) });
export const getTryoutGradings = (params = {}) =>
  request(withQuery('/tryout-gradings', params));
export const gradeTryoutSubmission = (submissionId, payload) =>
  request(`/tryout-gradings/${submissionId}`, { method: 'PUT', body: JSON.stringify(payload) });
export const deleteTryout = (id) => request(`/tryouts/${id}`, { method: 'DELETE' });
export const getTryoutParticipants = (tryoutId) => request(`/tryouts/${tryoutId}/participants`);
export const addTryoutParticipants = (tryoutId, participantIds) =>
  request(`/tryouts/${tryoutId}/participants`, {
    method: 'POST',
    body: JSON.stringify({ participant_ids: participantIds })
  });
export const removeTryoutParticipant = (tryoutId, participantId) =>
  request(`/tryouts/${tryoutId}/participants/${participantId}`, { method: 'DELETE' });
export const getTryoutRegistrations = (tryoutId) => request(`/tryouts/${tryoutId}/registrations`);
export const confirmTryoutRegistration = (tryoutId, registrationId) =>
  request(`/tryouts/${tryoutId}/registrations/${registrationId}/confirm`, { method: 'POST' });
export const rejectTryoutRegistration = (tryoutId, registrationId, reason = '') =>
  request(`/tryouts/${tryoutId}/registrations/${registrationId}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason })
  });
export const getTryoutSessions = (params = {}) => {
  const query = new URLSearchParams();
  if (params.search !== undefined && params.search !== null) query.set('search', String(params.search));
  if (params.limit !== undefined && params.limit !== null) query.set('limit', String(params.limit));
  if (params.jenjang_id !== undefined && params.jenjang_id !== null && params.jenjang_id !== '') {
    query.set('jenjang_id', String(params.jenjang_id));
  }
  const search = query.toString();
  return request(`/tryout-sessions${search ? `?${search}` : ''}`);
};
export const getTryoutEventSessions = (tryoutId) => request(`/tryouts/${tryoutId}/sessions`);
export const createTryoutSession = (payload) =>
  request('/tryout-sessions', { method: 'POST', body: JSON.stringify(payload) });
export const activateTryoutSession = (id) =>
  request(`/tryout-sessions/${id}/activate`, { method: 'PATCH' });
export const getTryoutReport = (sessionId, jenjangId, participantId = null) =>
  request(withQuery('/reports/tryout', { session_id: sessionId, jenjang_id: jenjangId, participant_id: participantId }));
export const downloadTryoutReportExcel = (sessionId, tryoutName, jenjangId) =>
  blobRequest(withQuery('/reports/tryout/export.xlsx', {
    session_id: sessionId,
    tryout_name: tryoutName,
    jenjang_id: jenjangId
  }));
export const getStudentAttendance = (siswaId) =>
  request(withQuery('/bimbel/reports/student-attendance', { siswa_id: siswaId }));
export const getNotificationOutbox = (params = {}) =>
  request(withQuery('/notifications/outbox', params));
export const processNotificationOutbox = (limit = 50) =>
  request('/notifications/process', { method: 'POST', body: JSON.stringify({ limit }) });
export const getAuditLogs = (params = {}) =>
  request(withQuery('/audit-logs', params));
export const getRemedialRecommendations = (participantId) =>
  request(withQuery('/reports/student-progress/remedial', { participant_id: participantId }));
export const assignRemedial = (participantId) =>
  request('/reports/student-progress/remedial/assign', {
    method: 'POST',
    body: JSON.stringify({ participant_id: participantId })
  });
export const getQuestionAnalysis = (params = {}) =>
  request(withQuery('/reports/question-analysis', params));
export const getQuestionAnalysisDetail = (id) =>
  request(`/reports/question-analysis/${id}`);
export const getStudentProgressStudents = (search, jenjangId, kelas) =>
  request(withQuery('/reports/student-progress/students', {
    search: search || null,
    jenjang_id: jenjangId || null,
    kelas: kelas || null
  }));
export const getStudentProgress = (participantId) =>
  request(withQuery('/reports/student-progress', { participant_id: participantId }));
export const getStudentProgressCohort = ({ search, jenjangId, kelas, sort }) =>
  request(withQuery('/reports/student-progress/cohort', {
    search: search || null,
    jenjang_id: jenjangId || null,
    kelas: kelas || null,
    sort: sort || null
  }));
export const getStudentProgressBenchmark = (participantId) =>
  request(withQuery('/reports/student-progress/benchmark', { participant_id: participantId }));
export const downloadStudentProgress = (participantId) =>
  blobRequest(withQuery('/reports/student-progress/export.xlsx', { participant_id: participantId }));
export const downloadTryoutQuestions = (tryoutId) =>
  blobRequest(`/tryouts/${tryoutId}/questions.zip`);
export const downloadTryoutQuestionsWithKeys = (tryoutId) =>
  blobRequest(`/tryouts/${tryoutId}/questions-with-keys.zip`);
export const getResearchQueryConfig = () => request('/research-query-config');
export const updateResearchQueryConfig = (payload) =>
  request('/research-query-config', { method: 'PUT', body: JSON.stringify(payload) });
export const getResearchAgentUsage = () => request('/research-agent-usage');
export const getRoles = () => request('/roles');
export const getPermissions = () => request('/permissions');
export const updateRolePermissions = (id, permissions) =>
  request(`/roles/${id}/permissions`, {
    method: 'PUT',
    body: JSON.stringify({ permissions })
  });
export const createRole = (payload) =>
  request('/roles', { method: 'POST', body: JSON.stringify(payload) });
export const deactivateRole = (id) => request(`/roles/${id}`, { method: 'DELETE' });
export const getUsers = () => request('/users');
export const createUser = (payload) =>
  request('/users', { method: 'POST', body: JSON.stringify(payload) });
export const updateUserPassword = (id, password, confirmPassword) =>
  request(`/users/${id}/password`, {
    method: 'PUT',
    body: JSON.stringify({ password, confirm_password: confirmPassword })
  });
export const getUserRoles = (id) => request(`/users/${id}/roles`);
export const assignRole = (id, code) =>
  request(`/users/${id}/roles`, { method: 'POST', body: JSON.stringify({ code }) });
export const revokeRole = (id, roleId) =>
  request(`/users/${id}/roles/${roleId}`, { method: 'DELETE' });

export async function importFile(file, type) {
  const form = new FormData();
  form.append('file', file);
  form.append('type', type);
  form.append('label', file.name);
  const response = await fetch(`${BASE}/import`, {
    method: 'POST',
    credentials: 'include',
    body: form
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiRequestError(body?.error?.message ?? `HTTP ${response.status}`, response.status, body?.error?.code);
  }
  return body.data;
}

// ---------------- Bimbel (BE-51 / migration 042) ----------------
export const getBimbelTutors = () => request('/bimbel/tutors');
export const createBimbelTutor = (payload) =>
  request('/bimbel/tutors', { method: 'POST', body: JSON.stringify(payload) });
export const updateBimbelTutor = (id, payload) =>
  request(`/bimbel/tutors/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
export const deleteBimbelTutor = (id) => request(`/bimbel/tutors/${id}`, { method: 'DELETE' });
export const getBimbelRooms = () => request('/bimbel/rooms');
export const createBimbelRoom = (payload) =>
  request('/bimbel/rooms', { method: 'POST', body: JSON.stringify(payload) });
export const updateBimbelRoom = (id, payload) =>
  request(`/bimbel/rooms/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
export const deleteBimbelRoom = (id) => request(`/bimbel/rooms/${id}`, { method: 'DELETE' });
export const getBimbelEnrollments = (params) => request(withQuery('/bimbel/enrollments', params ?? {}));
export const createBimbelEnrollment = (payload) =>
  request('/bimbel/enrollments', { method: 'POST', body: JSON.stringify(payload) });
export const updateBimbelEnrollment = (id, payload) =>
  request(`/bimbel/enrollments/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
export const getBimbelSessions = (params) => request(withQuery('/bimbel/sessions', params ?? {}));
export const getBimbelSession = (id) => request(`/bimbel/sessions/${id}`);
export const createBimbelSession = (payload) =>
  request('/bimbel/sessions', { method: 'POST', body: JSON.stringify(payload) });
export const generateBimbelSessions = (payload) =>
  request('/bimbel/sessions/generate', { method: 'POST', body: JSON.stringify(payload) });
export const duplicateBimbelSession = (id, payload) =>
  request(`/bimbel/sessions/${id}/duplicate`, { method: 'POST', body: JSON.stringify(payload ?? {}) });
export const getBimbelSessionCalendar = (params) =>
  request(withQuery('/bimbel/sessions/calendar', params ?? {}));
export const updateBimbelSession = (id, payload) =>
  request(`/bimbel/sessions/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
export const deleteBimbelSession = (id) => request(`/bimbel/sessions/${id}`, { method: 'DELETE' });
export const setBimbelSessionStatus = (id, status) =>
  request(`/bimbel/sessions/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
export const getBimbelAttendance = (id) => request(`/bimbel/sessions/${id}/attendance`);
export const setBimbelAttendance = (id, payload) =>
  request(`/bimbel/sessions/${id}/attendance`, { method: 'PATCH', body: JSON.stringify(payload) });
export const generateBimbelBilling = (payload) =>
  request('/bimbel/billing/generate', { method: 'POST', body: JSON.stringify(payload) });
export const generateBimbelUpfront = (enrollmentId, payload = {}) =>
  request(`/bimbel/enrollments/${enrollmentId}/upfront`, { method: 'POST', body: JSON.stringify(payload) });
export const getBimbelInvoices = (params) => request(withQuery('/bimbel/invoices', params ?? {}));
export const getBimbelInvoice = (id) => request(`/bimbel/invoices/${id}`);
export const payBimbelInvoice = (id, payload) =>
  request(`/bimbel/invoices/${id}/payments`, { method: 'POST', body: JSON.stringify(payload) });
export const setBimbelInvoiceDiscount = (id, payload) =>
  request(`/bimbel/invoices/${id}/discount`, { method: 'PUT', body: JSON.stringify(payload) });
export const setBimbelEnrollmentDiscount = (id, payload) =>
  request(`/bimbel/enrollments/${id}/discount`, { method: 'PUT', body: JSON.stringify(payload) });
export async function downloadBimbelInvoices(params = {}) {
  const blob = await blobRequest(withQuery('/bimbel/invoices/download', params));
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a'); link.href = url; link.download = 'keuangan.xlsx'; link.click();
  URL.revokeObjectURL(url);
}
export const getBimbelRoomAvailability = (id, params) =>
  request(withQuery(`/bimbel/rooms/${id}/availability`, params ?? {}));
export async function downloadQuestionAnalysis(params = {}) {
  const blob = await blobRequest(withQuery('/reports/question-analysis/export.xlsx', params));
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a'); link.href = url; link.download = 'analisis-soal.xlsx'; link.click();
  URL.revokeObjectURL(url);
}
export const createSiswaBilling = (siswaId) =>
  request(`/bimbel/siswa/${siswaId}/billing`, { method: 'POST', body: JSON.stringify({}) });
export const getBimbelInvoicePayments = (id) => request(`/bimbel/invoices/${id}/payments`);
export const generateBimbelPayouts = (payload) =>
  request('/bimbel/payouts/generate', { method: 'POST', body: JSON.stringify(payload) });
export const getBimbelPayouts = (params) => request(withQuery('/bimbel/payouts', params ?? {}));
export const getBimbelPayout = (id) => request(`/bimbel/payouts/${id}`);
export const getBimbelPayoutReconciliation = (id) => request(`/bimbel/payouts/${id}/reconciliation`);
export const setBimbelPayoutStatus = (id, status) =>
  request(`/bimbel/payouts/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) });
export const payBimbelPayout = (id, payload) =>
  request(`/bimbel/payouts/${id}/pay`, { method: 'POST', body: JSON.stringify(payload) });
export const getBimbelPayoutPayments = (id) => request(`/bimbel/payouts/${id}/payments`);
export const getBimbelReportStudentBilling = () => request('/bimbel/reports/student-billing');
export const getBimbelReportStudentPayments = () => request('/bimbel/reports/student-payments');
export const getBimbelReportTutorPayouts = () => request('/bimbel/reports/tutor-payouts');
export const getProgramMapels = (id) => request(`/program-belajar/${id}/mapels`);
export const setProgramMapels = (id, mapelIds) =>
  request(`/program-belajar/${id}/mapels`, { method: 'PUT', body: JSON.stringify({ mapel_ids: mapelIds }) });

// ---------------- Branding ----------------
export const getBranding = (scope) => request(`/settings/branding/${scope}`);
export const updateBranding = (scope, payload) =>
  request(`/settings/branding/${scope}`, { method: 'PUT', body: JSON.stringify(payload) });
export const uploadBrandingLogo = (scope, file) => {
  const form = new FormData();
  form.append('logo', file);
  return request(`/settings/branding/${scope}/logo`, { method: 'POST', body: form });
};
export const getPublicBranding = (scope) => rawRequest(`/public/branding/${scope}`);
export const getPublicBrandingCms = () => rawRequest('/public/branding/cms');
