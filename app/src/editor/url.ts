const LINK_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);
const IMAGE_PROTOCOLS = new Set(['http:', 'https:', 'data:', 'file:']);

function withoutControls(raw: string): string {
  // Browsers ignore ASCII control characters when parsing a URL, so strip
  // them before deciding whether the value is a relative path or a scheme.
  return raw.replace(/[\u0000-\u001f\u007f-\u009f]/g, '');
}

function isRelative(raw: string): boolean {
  const compact = withoutControls(raw);
  if (!compact || compact.startsWith('//')) return false;
  if (compact.startsWith('#')) return true;
  if (compact.startsWith('./') || compact.startsWith('../') || compact.startsWith('/')) return true;
  return !/^[a-z][a-z0-9+.-]*:/i.test(compact);
}

export function safeHref(value: unknown): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const compact = withoutControls(raw);
  if (isRelative(raw)) return raw;
  try {
    const url = new URL(compact);
    return LINK_PROTOCOLS.has(url.protocol) ? raw : '';
  } catch {
    return '';
  }
}

export function safeImageSrc(value: unknown): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const compact = withoutControls(raw);
  if (compact.startsWith('data:')) {
    return /^data:image\/(?:png|jpeg|jpg|gif|webp|bmp|svg\+xml)[;,]/i.test(compact) ? raw : '';
  }
  if (isRelative(raw)) return raw;
  try {
    const url = new URL(compact);
    return IMAGE_PROTOCOLS.has(url.protocol) ? raw : '';
  } catch {
    return '';
  }
}
