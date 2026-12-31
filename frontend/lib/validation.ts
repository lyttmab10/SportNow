export const FIELD_LIMITS = {
  id: 128,
  fullName: 150,
  studentId: 50,
  department: 100,
  jerseyNumber: 10,
  position: 50,
  competitionName: 150,
  categoryType: 100,
  description: 500,
  sportName: 100,
  unit: 50,
  teamName: 100,
  colorCode: 20,
  roundName: 100,
  venue: 150,
  note: 255,
  awardName: 150,
  url: 300,
} as const;

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_PATTERN = /^\d{2}:\d{2}$/;
export const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{3,8}$/;

export function cleanText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function cleanSafeUrl(value: string): string {
  const trimmed = value.trim().slice(0, FIELD_LIMITS.url);
  if (!trimmed) return '';
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/src/assets/images/') ||
    trimmed.startsWith('/assets/aistudio/')
  ) {
    return trimmed;
  }
  return '';
}

export function validateDate(value: string): string {
  const trimmed = value.trim();
  if (!DATE_PATTERN.test(trimmed)) {
    throw new Error('รูปแบบวันที่ต้องเป็น YYYY-MM-DD');
  }
  return trimmed;
}

export function validateTime(value: string, optional = false): string {
  const trimmed = value.trim();
  if (optional && !trimmed) return '';
  if (!TIME_PATTERN.test(trimmed)) {
    throw new Error('รูปแบบเวลาต้องเป็น HH:MM');
  }
  return trimmed;
}

export function validateHexColor(value: string): string {
  const trimmed = value.trim();
  if (!HEX_COLOR_PATTERN.test(trimmed)) {
    return '#0F172A';
  }
  return trimmed;
}

export function makeSafeId(prefix: string): string {
  const raw = `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, FIELD_LIMITS.id);
}

export function formatThaiDate(dateStr: string): string {
  if (!DATE_PATTERN.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const thaiMonths = [
    'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
    'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
  ];
  const monthLabel = thaiMonths[m - 1] ?? '';
  const beYear = y + 543;
  return `${d} ${monthLabel} ${beYear}`;
}

export function formatTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseFirestoreErrorMessage(err: unknown): string {
  const fallback = 'เกิดข้อผิดพลาดในการเชื่อมต่อฐานข้อมูล กรุณาลองใหม่อีกครั้ง';
  if (!(err instanceof Error)) return fallback;
  try {
    const parsed = JSON.parse(err.message) as { error?: string };
    const msg = parsed.error || err.message;
    if (msg.includes('Missing or insufficient permissions')) {
      return 'บัญชีนี้ไม่มีสิทธิ์ดำเนินการรายการดังกล่าว';
    }
    if (msg.includes('Quota exceeded')) {
      return 'ใช้งานโควตาฐานข้อมูลรายวันเต็มแล้ว กรุณาลองใหม่ในวันถัดไป';
    }
    return msg;
  } catch {
    if (err.message.includes('Missing or insufficient permissions')) {
      return 'บัญชีนี้ไม่มีสิทธิ์ดำเนินการรายการดังกล่าว';
    }
    return err.message || fallback;
  }
}
