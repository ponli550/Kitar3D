// The only file that talks to the backend. Components and pages never fetch.
import type { Hi3dQuote, Hi3dTask, Hi3dUsage, AgentRun, Analysis, Aspect, AspectResult, CheckResult, Combined, CombinedIdea, Idea, Concept, Design, Ideas, Inventory, LlmUsage, OwnCreation, OwnHi3d, ModelPart, OrgType, PriceChanges, UpcycleRun, WorthWhatIf } from './types';
import type { FleetData } from './components/FleetReport';

const BASE = import.meta.env.VITE_API_BASE ?? '';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(BASE + path, body === undefined ? undefined : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new ApiError('The server did not answer. Check that the backend is running, then try again.', 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const missing = res.status === 404 && !(data && typeof data.error === 'string' && /Unknown|No such/.test(data.error));
    throw new ApiError(missing ? `This backend does not have ${path} yet. That part of the team's work is not merged into the running server.` : (data?.error ?? `The server answered with an error (${res.status}).`), res.status);
  }
  return data as T;
}

/** A picture published with the site, as a file, so an example can be attached like a chosen photo. */
export const pictureFile = async (src: string, name: string) => {
  const res = await fetch(src);
  if (!res.ok) throw new Error('The example photo could not be loaded.');
  const blob = await res.blob();
  if (!blob.type.startsWith('image/')) throw new Error('The example photo could not be loaded.');
  return new File([blob], name, { type: blob.type });
};

/** A photo made small enough that six fit in one request: at most 1024 px on the long side, as JPEG. */
export const smallPhoto = async (file: File, max = 1024) => {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return { image_base64: canvas.toDataURL('image/jpeg', 0.82).split(',')[1], mime: 'image/jpeg' };
};

export const fileToDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result));
  r.onerror = () => reject(new ApiError('The photo could not be read.', 0));
  r.readAsDataURL(file);
});

export type Health = { ok: boolean; llm: string; hi3d: boolean; models: unknown[] };

export const api = {
  health: () => call<Health>('/api/health'),
  model: (id: string) => call<{ category: string; links: ModelPart[] }>(`/api/models/${encodeURIComponent(id)}`),
  analyze: async (input: { text: string; photo: File | null; org_type: OrgType }) => {
    const photo = input.photo ? await fileToDataUrl(input.photo) : null;
    const m = photo ? /^data:([^;]+);base64,(.*)$/s.exec(photo) : null;
    return call<Analysis>('/api/analyze', { text: input.text, org_type: input.org_type, ...(m ? { mime: m[1], image_base64: m[2] } : {}) });
  },
  aspect: (name: Aspect, body: { session_id: string; confirm?: Record<string, boolean> }) => call<AspectResult>(`/api/aspect/${name}`, body),
  agentStart: async (input: { text: string; photo: File | null; org_type: OrgType }) =>
    call<AgentRun>('/api/agent/start', { text: input.text, org_type: input.org_type, ...(input.photo ? { photo: await fileToDataUrl(input.photo) } : {}) }),
  agentReply: (body: { agent_id: string; unplugged?: true; answer?: string; photo?: string }) => call<AgentRun>('/api/agent/reply', body),
  fleet: (body: { csv: string; org_type: OrgType }) => call<FleetData>('/api/fleet', body),
  worthWhatIf: (body: { model_id: string; fault_id: string } & PriceChanges) => call<WorthWhatIf>('/api/worth/whatif', body),
  ideas: (session_id: string) => call<Ideas>('/api/ideas', { session_id }),
  combine: async (photos: File[]) => call<Combined>('/api/combine', { photos: await Promise.all(photos.map(f => smallPhoto(f))) }),
  combineImprove: (c: Combined) => call<Combined>('/api/combine/improve', { items: c.items.filter(x => x.state === 'allowed').map(x => ({ n: x.n, name: x.name })), ideas: c.ideas }),
  inventory: () => call<Inventory & { note?: string }>('/api/upcycle/inventory'),
  upcycleStart: (body: { session_id?: string; model_id?: string; inventory: Inventory }) => call<UpcycleRun>('/api/upcycle/start', body),
  upcycleReply: (body: { upcycle_id: string; answers: string[] }) => call<UpcycleRun>('/api/upcycle/reply', body),
  designCheck: (body: { session_id?: string; model_id?: string; design: Design; inventory: Inventory }) => call<CheckResult>('/api/design/check', body),
  conceptStart: (body: { upcycle_id: string }) => call<Concept>('/api/concept', body),
  hi3dBalance: () => call<{ credits: number; spent_this_run: number; cap_this_run: number }>('/api/hi3d/balance'),
  ownHistory: () => call<{ items: OwnCreation[] }>('/api/hi3d/connect/history'),
  ownHi3d: () => call<OwnHi3d>('/api/hi3d/connect/status'),
  ownHi3dDisconnect: () => call<OwnHi3d>('/api/hi3d/connect/disconnect', {}),
  llmUsage: () => call<LlmUsage>('/api/llm/usage'),
  hi3dUsage: () => call<Hi3dUsage>('/api/hi3d/usage'),
  // Without approve_credits this only returns the price. With it, the job is sent and the credits are spent.
  hi3dGenerate: (body: { image_base64: string; mime: string; approve_credits?: number }) =>
    call<{ status: 'needs_approval' | 'submitted'; quote: Hi3dQuote; task_id?: string; message?: string }>('/api/hi3d/generate', body),
  // Making a chosen combined idea. Without approve_credits these only return the price.
  combinePicture: (c: Combined, idea: CombinedIdea, approve_credits?: number) =>
    call<{ status: 'needs_approval' | 'submitted'; quote: Hi3dQuote; task_id?: string; message?: string }>('/api/combine/picture', { items: c.items.filter(x => x.state === 'allowed').map(x => ({ n: x.n, name: x.name })), idea, ...(approve_credits == null ? {} : { approve_credits }) }),
  ideaPicture: (session_id: string, idea: Idea, approve_credits?: number) =>
    call<{ status: 'needs_approval' | 'submitted'; quote: Hi3dQuote; task_id?: string; message?: string }>('/api/ideas/picture', { session_id, idea, ...(approve_credits == null ? {} : { approve_credits }) }),
  combineModel: (picture_task_id: string, approve_credits?: number) =>
    call<{ status: 'needs_approval' | 'submitted'; quote: Hi3dQuote; task_id?: string; message?: string }>('/api/combine/model', { picture_task_id, ...(approve_credits == null ? {} : { approve_credits }) }),
  hi3dTask: (task_id: string) => call<Hi3dTask>(`/api/hi3d/task?kind=generate&task_id=${encodeURIComponent(task_id)}`),
  conceptRevise: (body: { concept_id: string; change: string }) => call<Concept>('/api/concept/revise', body),
};
