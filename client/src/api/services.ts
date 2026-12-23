import api from './client';

type Data = Record<string, unknown>;

export const authAPI = {
  register:           (data: Data) => api.post('/auth/register', data),
  login:              (data: Data) => api.post('/auth/login', data),
  getMe:              () => api.get('/auth/me'),
  forgotPassword:     (email: string) => api.post('/auth/forgot-password', { email }),
  resetPassword:      (token: string, password: string) => api.post('/auth/reset-password', { token, password }),
  changePassword:     (current: string, password: string) => api.post('/auth/change-password', { current, password }),
  verifyEmail:        (token: string) => api.post('/auth/verify-email', { token }),
  resendVerification: () => api.post('/auth/resend-verification'),
};

export const accountAPI = {
  update:        (data: Data) => api.patch('/account', data),
  export:        () => api.get('/account/export', { responseType: 'blob' }),
  delete:        (password: string) => api.post('/account/delete', { password }),
  publicProfile: (slug: string) => api.get(`/public/${encodeURIComponent(slug)}`),
};

export const billingAPI = {
  plans:    () => api.get('/billing/plans'),
  checkout: () => api.post('/billing/checkout'),
  portal:   () => api.post('/billing/portal'),
};

export const habitsAPI = {
  getAll: () => api.get('/habits'),
  create: (data: Data) => api.post('/habits', data),
  remove: (id: string) => api.delete(`/habits/${id}`),
  log:    (id: string) => api.post(`/habits/${id}/log`),
};

export const internshipsAPI = {
  getAll:       () => api.get('/internships'),
  create:       (data: Data) => api.post('/internships', data),
  update:       (id: string, data: Data) => api.put(`/internships/${id}`, data),
  updateStatus: (id: string, status: string) => api.patch(`/internships/${id}/status`, { status }),
  remove:       (id: string) => api.delete(`/internships/${id}`),
  getStats:     () => api.get('/internships/stats'),
  getInsights:  () => api.get('/internships/insights'),
};

export const focusAPI = {
  start:      (data: Data) => api.post('/focus/start', data),
  end:        (id: string) => api.patch(`/focus/${id}/end`),
  remove:     (id: string) => api.delete(`/focus/${id}`),
  getHistory: () => api.get('/focus/history'),
  getStats:   () => api.get('/focus/stats'),
};

export const githubAPI = {
  connect:    (data: Data) => api.post('/github/connect', data),
  disconnect: () => api.post('/github/disconnect'),
  sync:       () => api.post('/github/sync'),
  getHeatmap: () => api.get('/github/heatmap'),
};

export const dashboardAPI = {
  get: () => api.get('/dashboard'),
};

export const projectsAPI = {
  getAll:   () => api.get('/projects'),
  create:   (data: Data) => api.post('/projects', data),
  get:      (id: string) => api.get(`/projects/${id}`),
  archive:  (id: string) => api.patch(`/projects/${id}/archive`),
  delete:   (id: string) => api.delete(`/projects/${id}`),
  getTasks: (id: string, params?: Data) => api.get(`/projects/${id}/tasks`, { params }),
  getBoard: (id: string) => api.get(`/projects/${id}/board`),
};

export const tasksAPI = {
  create:        (projectId: string, data: Data) => api.post(`/projects/${projectId}/tasks`, data),
  get:           (id: string) => api.get(`/tasks/${id}`),
  update:        (id: string, data: Data) => api.patch(`/tasks/${id}`, data),
  delete:        (id: string) => api.delete(`/tasks/${id}`),
  reorder:       (updates: { id: string; orderIndex: number; status: string }[]) => api.post('/tasks/reorder', { updates }),
  addComment:    (id: string, content: string) => api.post(`/tasks/${id}/comments`, { content }),
  deleteComment: (id: string, commentId: string) => api.delete(`/tasks/${id}/comments/${commentId}`),
  search:        (q: string) => api.get('/tasks/search', { params: { q } }),
};

export const cyclesAPI = {
  getAll:     (projectId: string) => api.get(`/projects/${projectId}/cycles`),
  create:     (projectId: string, data: Data) => api.post(`/projects/${projectId}/cycles`, data),
  get:        (projectId: string, id: string) => api.get(`/projects/${projectId}/cycles/${id}`),
  delete:     (projectId: string, id: string) => api.delete(`/projects/${projectId}/cycles/${id}`),
  addTask:    (projectId: string, id: string, taskId: string) => api.post(`/projects/${projectId}/cycles/${id}/tasks`, { taskId }),
  removeTask: (projectId: string, id: string, taskId: string) => api.delete(`/projects/${projectId}/cycles/${id}/tasks/${taskId}`),
};
