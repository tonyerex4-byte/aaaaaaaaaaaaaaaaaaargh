const BACKEND_URL = (import.meta.env?.VITE_BACKEND_URL || '').replace(/\/$/, '');

/** @param {string} path @param {RequestInit & {headers?: Record<string,string>}} [options] */
async function request(path, options = {}) {
  const token = localStorage.getItem('r3x_access_token');
  const url = BACKEND_URL ? `${BACKEND_URL}/${path.replace(/^\//, '')}` : `/${path.replace(/^\//, '')}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = Object.assign(
      new Error(json.message || json.error?.message || `Backend error (${res.status})`),
      { status: res.status, data: json }
    );
    throw error;
  }
  return { data: json };
}

/** @param {{ message?: string; history?: any[] }} payload */
function localChatReply(payload) {
  const message = String((payload && payload.message) || '').trim() || 'Hello';
  const lower = message.toLowerCase();
  let reply;
  if (lower.includes('hi') || lower.includes('hello') || lower.includes('hey')) {
    reply =
      "Hello! I'm R3X running in local mode. No AI backend is configured, so I can echo your messages and let you test the chat. Connect a backend to get real AI responses.";
  } else if (lower.includes('your name') || lower.includes('who are you')) {
    reply =
      "I'm R3X, your AI companion. I'm currently running in local (offline) mode because no backend is connected.";
  } else {
    reply = `You said: "${message}". I'm running in local mode without an AI backend, so I can't generate a real response yet. Connect a backend to chat with R3X for real.`;
  }
  return { data: { reply, provider: 'local' } };
}

/** @param {string} functionName @param {Record<string, any>} [payload] */
export async function invoke(functionName, payload = {}) {
  // Local chat responder: works without any backend so the app never errors offline.
  if (functionName === 'r3xChat') {
    if (!BACKEND_URL) return localChatReply(payload);
    try {
      return await request(`/api/${functionName}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch (error) {
      if (error.status !== 503 && error.status !== 404) throw error;
      return localChatReply(payload);
    }
  }

  if (functionName === 'generateMedia' && payload.type === 'image') {
    try {
      return await request(`/api/${functionName.replace(/^\//, '')}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch (error) {
      if (error.status !== 503) throw error;
      return generateImage(payload);
    }
  }

  // Standalone mode: no VITE_BACKEND_URL configured — return empty data so the
  // app loads and runs in guest/local mode instead of throwing on every call.
  if (!BACKEND_URL) {
    return { data: {} };
  }

  return request(`/api/${functionName.replace(/^\//, '')}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** @param {File} file */
export async function uploadFile(file) {
  const formData = new FormData();
  formData.append('file', file);
  const token = localStorage.getItem('r3x_access_token');
  const url = BACKEND_URL ? `${BACKEND_URL}/upload` : '/upload';
  const res = await fetch(url, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: formData,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.message || `Upload error (${res.status})`);
  }
  return { data: json };
}

/** @param {string} [redirectTo] */
export async function logout(redirectTo = '/') {
  localStorage.removeItem('r3x_access_token');
  localStorage.removeItem('token');
  window.location.href = redirectTo;
}

// Authentication endpoints for the R3X backend.
export const auth = {
  async me() {
    const res = await request('auth/me', { method: 'GET' });
    return res.data;
  },
  async logout(redirectTo) {
    logout(redirectTo);
  },
  async loginViaEmailPassword(email, password) {
    const res = await request('auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (res.data.access_token) this.setToken(res.data.access_token);
    return res.data;
  },
  async register(payload) {
    const res = await request('auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res.data.access_token) this.setToken(res.data.access_token);
    return res.data;
  },
  async verifyOtp(payload) {
    const res = await request('auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res.data.access_token) this.setToken(res.data.access_token);
    return res.data;
  },
  async resendOtp(email) {
    const res = await request('auth/resend-otp', { method: 'POST', body: JSON.stringify({ email }) });
    return res.data;
  },
  async resetPasswordRequest(email) {
    const res = await request('auth/reset-password-request', { method: 'POST', body: JSON.stringify({ email }) });
    return res.data;
  },
  async resetPassword(payload) {
    const res = await request('auth/reset-password', { method: 'POST', body: JSON.stringify(payload) });
    return res.data;
  },
  setToken(token) {
    localStorage.setItem('r3x_access_token', token);
  },
  async loginWithProvider(provider, returnTo) {
    window.location.href = `/auth/${encodeURIComponent(provider)}?returnTo=${encodeURIComponent(returnTo || window.location.href)}`;
  },
  async redirectToLogin(returnTo) {
    window.location.href = `/login?returnTo=${encodeURIComponent(returnTo || window.location.href)}`;
  },
  isAuthenticated() {
    return !!localStorage.getItem('r3x_access_token');
  },
};

export const entities = new Proxy({}, {
  get(_, entityType) {
    return {
      async filter(criteria = {}, options = {}) {
        const res = await invoke(`entities/${String(entityType)}/filter`, { ...criteria, ...options });
        const data = res.data || {};
        return { items: data.items || [], ...data };
      },
      async create(payload) {
        const res = await invoke(`entities/${String(entityType)}/create`, payload);
        return res.data || {};
      },
      async update(id, payload) {
        const res = await invoke(`entities/${String(entityType)}/update`, { id, ...payload });
        return res.data || {};
      },
      async list() {
        const res = await invoke(`entities/${String(entityType)}/list`);
        const data = res.data || {};
        return { items: data.items || [], ...data };
      },
    };
  },
});

export const integrations = {
  Core: {
    async UploadPrivateFile({ file }) {
      return uploadFile(file);
    },
    async UploadPublicFile({ file }) {
      return uploadFile(file);
    },
    async CreateFileSignedUrl({ file_uri, expires_in }) {
      const res = await invoke('integrations/Core/CreateFileSignedUrl', { file_uri, expires_in });
      return res.data;
    },
  },
};

export const app = {
  async getPublicSettings() {
    const res = await invoke('app/public-settings');
    return res.data;
  },
};

async function generateImage(payload) {
  const seed = Math.floor(Math.random() * 1_000_000_000);
  const prompt = encodeURIComponent(payload.prompt);
  const url = `https://image.pollinations.ai/prompt/${prompt}?width=1024&height=1024&seed=${seed}&model=flux&nologo=true&enhance=true`;
  return { data: { url, type: 'image', provider: 'pollinations' } };
}

export const api = { auth, entities, integrations, app, invoke, uploadFile, logout };

// Temporary compatibility alias; remove after replacing all imports.
export const base44 = api;
