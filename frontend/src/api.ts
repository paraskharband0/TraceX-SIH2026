import type {
  GraphData,
  HealthResponse,
  InvestigationRecord,
  PresetCase,
  ThreatActor,
} from './types';

const WORKSPACE_STORAGE_KEY = 'tracex_workspace_id';

export function getWorkspaceId(): string {
  try {
    let existing = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const raw =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
    existing = `dev_${raw.slice(0, 20)}`;
    window.localStorage.setItem(WORKSPACE_STORAGE_KEY, existing);
    return existing;
  } catch {
    return 'default';
  }
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const headers = new Headers(options?.headers || {});
  headers.set('X-TraceX-Workspace', getWorkspaceId());
  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<HealthResponse>('/api/health'),
  presets: () => request<PresetCase[]>('/api/presets'),
  investigate: (payload: Record<string, unknown>) =>
    request<InvestigationRecord>('/api/investigate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  listInvestigations: () => request<InvestigationRecord[]>('/api/investigations'),
  deleteInvestigation: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/api/investigations/${id}`, {
      method: 'DELETE',
    }),
  clearInvestigations: () =>
    request<{ cleared: boolean; deleted_count: number }>('/api/investigations', {
      method: 'DELETE',
    }),
  listActors: () => request<ThreatActor[]>('/api/actors'),
  createActor: (payload: Record<string, unknown>) =>
    request<ThreatActor>('/api/actors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  getGraph: () => request<GraphData>('/api/graph'),
  webScan: (url: string, useTorProxy = false) =>
    request<any>('/api/engines/web-scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, use_tor_proxy: useTorProxy, probe_opsec_paths: true }),
    }),
  compareSites: (urlA: string, urlB: string, useTorProxy = false) =>
    request<any>('/api/engines/compare-sites', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url_a: urlA, url_b: urlB, use_tor_proxy: useTorProxy }),
    }),
  iocSweep: (text: string) =>
    request<any>('/api/engines/ioc-sweep', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    }),
  stylometryCompare: (textA: string, textB?: string) =>
    request<any>('/api/engines/stylometry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text_a: textA, text_b: textB || null }),
    }),
  uploadFileForensics: async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch('/api/engines/file-forensics', {
      method: 'POST',
      headers: { 'X-TraceX-Workspace': getWorkspaceId() },
      body: fd,
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  },
  visionAnalyze: async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch('/api/engines/vision-analyze', {
      method: 'POST',
      headers: { 'X-TraceX-Workspace': getWorkspaceId() },
      body: fd,
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  },
  visionCompare: async (fileA: File, fileB: File) => {
    const fd = new FormData();
    fd.append('file_a', fileA);
    fd.append('file_b', fileB);
    const res = await fetch('/api/engines/vision-compare', {
      method: 'POST',
      headers: { 'X-TraceX-Workspace': getWorkspaceId() },
      body: fd,
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  },
  visionDemo: (sampleType: 'tampered' | 'stego' | 'clone_pair') =>
    request<any>(`/api/engines/vision-demo/${sampleType}`, { method: 'POST' }),
};
