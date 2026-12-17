// Regla estricta: Jamás mostrar segundos al usuario. Siempre HH:MM.
export function formatNowHHMM(date: Date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatTodayYYYYMMDD(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateFriendlyVE(yyyyMmDd?: string): string {
  if (!yyyyMmDd) return '—';
  const parts = yyyyMmDd.split('-');
  if (parts.length !== 3) return yyyyMmDd;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function normalizeVenezuelanId(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/\./g, '');
  if (!cleaned) return '';
  if (/^[VEJPG]-?\d+$/.test(cleaned)) {
    const letter = cleaned[0];
    const digits = cleaned.slice(1).replace(/^-/, '');
    return `${letter}-${digits}`;
  }
  if (/^\d{5,12}$/.test(cleaned)) {
    return `V-${cleaned}`;
  }
  return cleaned;
}

export function normalizePhoneVE(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('58')) return digits;
  if (digits.startsWith('0')) return `58${digits.slice(1)}`;
  if (digits.length === 10) return `58${digits}`;
  return digits;
}

export function buildWhatsAppLink(phone: string | undefined, message: string): string {
  const normalized = normalizePhoneVE(phone || '');
  const encoded = encodeURIComponent(message);
  if (normalized) {
    return `https://wa.me/${normalized}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

export function renderAlertTemplate(
  template: string,
  vars: {
    nombre: string;
    fecha: string;
    hora: string;
    descripcion: string;
    reportado_por: string;
    aula: string;
  }
): string {
  return template
    .replaceAll('{nombre}', vars.nombre)
    .replaceAll('{fecha}', vars.fecha)
    .replaceAll('{hora}', vars.hora)
    .replaceAll('{descripcion}', vars.descripcion || 'Sin observaciones adicionales')
    .replaceAll('{reportado_por}', vars.reportado_por)
    .replaceAll('{aula}', vars.aula || 'Plantel');
}

// Firma compacta anti-suplantación para QR de carnet físico/digital
export function computeQrToken(schoolId: string, studentId: string, qrVersion: number, seed: string): string {
  const base = `${schoolId}|${studentId}|${qrVersion}|${seed}`;
  let hash = 5381;
  for (let i = 0; i < base.length; i++) {
    hash = ((hash << 5) + hash + base.charCodeAt(i)) >>> 0;
  }
  const sig = hash.toString(36).toUpperCase().padStart(6, '0');
  return `VEQR|${schoolId}|${studentId}|${qrVersion}|${sig}`;
}

export function parseQrPayload(raw: string): {
  kind: 'student_qr' | 'pickup_code' | 'unknown';
  schoolId?: string;
  studentId?: string;
  qrVersion?: number;
  sig?: string;
  pickupCode?: string;
} {
  const trimmed = String(raw || '').trim();
  if (trimmed.startsWith('VEQR|')) {
    const parts = trimmed.split('|');
    if (parts.length === 5) {
      return {
        kind: 'student_qr',
        schoolId: parts[1],
        studentId: parts[2],
        qrVersion: Number(parts[3]),
        sig: parts[4],
      };
    }
  }
  if (trimmed.startsWith('VERET|')) {
    const code = trimmed.slice(6).trim().toUpperCase();
    return { kind: 'pickup_code', pickupCode: code };
  }
  if (/^VE-[A-Z0-9]{3}-[A-Z0-9]{3}$/i.test(trimmed)) {
    return { kind: 'pickup_code', pickupCode: trimmed.toUpperCase() };
  }
  return { kind: 'unknown' };
}

export function generateLinkCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'LNK-';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function generatePickupCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let a = '';
  let b = '';
  for (let i = 0; i < 3; i++) {
    a += chars[Math.floor(Math.random() * chars.length)];
    b += chars[Math.floor(Math.random() * chars.length)];
  }
  return `VE-${a}-${b}`;
}

export function generateSeedToken(): string {
  return Math.random().toString(36).slice(2, 10).toUpperCase() + Date.now().toString(36).slice(-4).toUpperCase();
}
