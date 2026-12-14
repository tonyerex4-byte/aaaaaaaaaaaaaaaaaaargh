const BACKEND_URL = (import.meta.env?.VITE_BACKEND_URL || '').replace(/\/$/, '');

/** @param {string} path @param {RequestInit & {headers?: Record<string,string>}} [options] */
async function request(path, options = {}) {
  const token = localStorage.getItem('base44_access_token');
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

/** @param {string} functionName @param {Record<string, any>} [payload] */
export async function invoke(functionName, payload = {}) {
  if (functionName === 'r3xChat') return invokeGeminiChat(payload);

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

  return request(`/api/${functionName.replace(/^\//, '')}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/** @param {{message?: string, history?: Array<{role?: string, content?: string}>}} payload */
async function invokeGeminiChat(payload) {
  const apiKey = import.meta.env?.VITE_GEMINI_API_KEY;
  if (!apiKey) throw new Error('Gemini is not configured. Set VITE_GEMINI_API_KEY.');

  const model = import.meta.env?.VITE_GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const contents = (payload.history || [])
    .filter((item) => item?.content)
    .map((item) => ({
      role: item.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: item.content }],
    }));
  contents.push({ role: 'user', parts: [{ text: payload.message || '' }] });

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: 'You are R3X, a friendly, concise, and helpful AI assistant.' }],
        },
        contents,
      }),
    }
  );
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error?.message || `Gemini error (${res.status})`);
  }
  const reply = json.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('')?.trim();
  if (!reply) throw new Error('Gemini returned no text');
  return { data: { reply, provider: 'gemini' } };
}

/** @param {File} file */
export async function uploadFile(file) {
  const formData = new FormData();
  formData.append('file', file);
  const token = localStorage.getItem('base44_access_token');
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
  localStorage.removeItem('base44_access_token');
  localStorage.removeItem('token');
  window.location.href = redirectTo;
}

// Auth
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
    const res = await request('auth/resend-otp', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    return res.data;
  },
  async resetPasswordRequest(email) {
    const res = await request('auth/reset-password-request', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    return res.data;
  },
  async resetPassword(payload) {
    const res = await request('auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.data;
  },
  setToken(token) {
    localStorage.setItem('base44_access_token', token);
  },
  async loginWithProvider(provider, returnTo) {
    window.location.href = `/auth/${encodeURIComponent(provider)}?returnTo=${encodeURIComponent(returnTo || window.location.href)}`;
  },
  async redirectToLogin(returnTo) {
    window.location.href = `/login?returnTo=${encodeURIComponent(returnTo || window.location.href)}`;
  },
  isAuthenticated() {
    return !!localStorage.getItem('base44_access_token');
  },
};

// Entities
export const entities = new Proxy({}, {
  get(_, entityType) {
    return {
      async filter(criteria = {}, options = {}) {
        const res = await invoke(`entities/${String(entityType)}/filter`, { ...criteria, ...options });
        return res.data;
      },
      async create(payload) {
        const res = await invoke(`entities/${String(entityType)}/create`, payload);
        return res.data;
      },
      async update(id, payload) {
        const res = await invoke(`entities/${String(entityType)}/update`, { id, ...payload });
        return res.data;
      },
      async list() {
        const res = await invoke(`entities/${String(entityType)}/list`);
        return res.data;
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

export const base44 = {
  auth,
  entities,
  integrations,
  app,
  invoke,
  uploadFile,
  logout,
};
