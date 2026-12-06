// Text-to-image client for the 2D concept image (issue #7).
//
// No image model has been chosen yet. Hi3D's API has no text-to-image endpoint,
// and it is not known whether ILMU serves images. So this client speaks the
// OpenAI Images format (POST {base}/images/generations), which most providers
// accept, and is switched on by setting IMAGE_MODEL:
//   IMAGE_MODEL     the image model's name. Unset = no image service.
//   IMAGE_BASE_URL  defaults to ILMU_BASE_URL, so trying ILMU needs only IMAGE_MODEL.
//   IMAGE_API_KEY   defaults to ILMU_API_KEY.
//   IMAGE_SIZE      defaults to 1024x1024.
//   IMAGE_RESPONSE_FORMAT  defaults to b64_json; set it empty for providers that reject the field.
// `node scripts/image-check.mjs` tells you whether the configured service answers.
//
// Never throws for a service problem: it returns { ok: false, state, message }
// so the caller can show a clear state instead of an error.

const env = (k, d = '') => (process.env[k] ?? d).trim();
const BASE = () => (env('IMAGE_BASE_URL') || env('ILMU_BASE_URL', 'https://api.ilmu.ai/v1')).replace(/\/$/, '');
const KEY = () => env('IMAGE_API_KEY') || env('ILMU_API_KEY');
const MODEL = () => env('IMAGE_MODEL');
const TIMEOUT_MS = () => Number(env('IMAGE_TIMEOUT_MS', '90000'));
const MAX_BYTES = 8 * 1024 * 1024;

export const imageConfigured = () => !!(MODEL() && KEY());
export const imageInfo = () => ({ configured: imageConfigured(), model: MODEL() || null, base: imageConfigured() ? BASE() : null });

function sniff(buf) {
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50) return 'image/png';
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8) return 'image/jpeg';
  if (buf.length > 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

const fail = (state, message) => ({ ok: false, state, message });

export async function makeImage(prompt) {
  if (!MODEL()) return fail('unavailable', 'No picture service is connected to this site, so no concept picture is drawn. The design is still saved.');
  if (!KEY()) return fail('unavailable', 'No key for the image service (IMAGE_API_KEY or ILMU_API_KEY).');
  const body = { model: MODEL(), prompt, n: 1, size: env('IMAGE_SIZE', '1024x1024') };
  const fmt = env('IMAGE_RESPONSE_FORMAT', 'b64_json');
  if (fmt) body.response_format = fmt;
  const started = Date.now();
  let res, data;
  try {
    res = await fetch(`${BASE()}/images/generations`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${KEY()}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS()),
    });
    data = await res.json().catch(() => null);
  } catch (e) {
    return fail('failed', e.name === 'TimeoutError' ? 'The image service took too long. Try again.' : 'The image service could not be reached. Try again.');
  }
  if (!res.ok) {
    const why = data?.error?.message || data?.message || `status ${res.status}`;
    // 404 here usually means the provider has no image endpoint or no such model.
    return fail('failed', `The image service refused the request (${String(why).slice(0, 160)}).`);
  }
  const first = data?.data?.[0];
  let buf = null;
  try {
    if (first?.b64_json) buf = Buffer.from(first.b64_json, 'base64');
    else if (typeof first?.url === 'string' && /^https?:\/\//.test(first.url)) {
      const img = await fetch(first.url, { signal: AbortSignal.timeout(30000) });
      if (img.ok) buf = Buffer.from(await img.arrayBuffer());
    }
  } catch { buf = null; }
  if (!buf?.length) return fail('failed', 'The image service answered without an image.');
  if (buf.length > MAX_BYTES) return fail('failed', 'The image service returned an image that is too large.');
  const mime = sniff(buf);
  if (!mime) return fail('failed', 'The image service returned something that is not a PNG, JPEG or WebP image.');
  return { ok: true, mime, base64: buf.toString('base64'), model: MODEL(), ms: Date.now() - started };
}
