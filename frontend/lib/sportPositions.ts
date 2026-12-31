import type { ScoreType } from '../types.ts';

export const CUSTOM_POSITION_VALUE = '__CUSTOM__';

export const SPORT_POSITION_PRESETS = {
  FOOTBALL: [
    'ผู้รักษาประตู',
    'กองหลัง',
    'แบ็กซ้าย',
    'แบ็กขวา',
    'เซ็นเตอร์แบ็ก',
    'กองกลาง',
    'กองกลางตัวรับ',
    'กองกลางตัวรุก',
    'ปีกซ้าย',
    'ปีกขวา',
    'กองหน้า',
    'ตัวสำรอง',
  ],
  FUTSAL: [
    'ผู้รักษาประตู (โกล์)',
    'ตัวรับ (ฟิกโซ)',
    'ริมเส้น (อาลา)',
    'หน้าเป้า (ปิโวต)',
    'ตัวสำรอง',
  ],
  BASKETBALL: [
    'การ์ดจ่าย (PG)',
    'การ์ดยิง (SG)',
    'ปีกเล็ก (SF)',
    'ปีกใหญ่ (PF)',
    'เซ็นเตอร์ (C)',
    'ตัวสำรอง',
  ],
  VOLLEYBALL: [
    'ตัวเซต (Setter)',
    'หัวเสา (OH)',
    'บีหลัง (OP)',
    'บอลเร็ว (MB)',
    'ลิเบอโร (L)',
    'ตัวสำรอง',
  ],
  SEPAK_TAKRAW: [
    'ตัวเสิร์ฟ (แบ็ก)',
    'ตัวชง (ฟีดเดอร์)',
    'ตัวฟาด (สไตรเกอร์)',
    'ตัวสำรอง',
  ],
  BADMINTON: [
    'ชายเดี่ยว',
    'หญิงเดี่ยว',
    'ชายคู่',
    'หญิงคู่',
    'คู่ผสม',
    'ตัวสำรอง',
  ],
  ATHLETICS_RELAY: [
    'ไม้ที่ 1 (ออกตัว)',
    'ไม้ที่ 2',
    'ไม้ที่ 3',
    'ไม้ที่ 4 (ไม้สุดท้าย)',
    'ตัวสำรอง',
  ],
  SWIMMING: [
    'ฟรีสไตล์',
    'กรรเชียง',
    'กบ',
    'ผีเสื้อ',
    'ผลัดผสม',
    'ตัวสำรอง',
  ],
  TABLE_TENNIS: [
    'ชายเดี่ยว',
    'หญิงเดี่ยว',
    'ชายคู่',
    'หญิงคู่',
    'คู่ผสม',
    'ตัวสำรอง',
  ],
  PETANQUE: [
    'มือวาง (Pointer)',
    'มือตี (Shooter)',
    'มือกลาง (Middle)',
    'ตัวสำรอง',
  ],
  ESPORTS: [
    'กัปตันทีม / IGL',
    'ผู้เล่นหลัก',
    'ซัพพอร์ต',
    'ตัวสำรอง',
  ],
  GENERIC: [
    'กัปตันทีม',
    'ผู้เล่นหลัก',
    'ตัวสำรอง',
    'ผู้จัดการทีม',
  ],
} as const;

export function getPositionsForSport(sportName: string, scoreType?: ScoreType): string[] {
  const n = (sportName || '').trim().toLowerCase();
  if (!n) return [];
  if (n.includes('ฟุตซอล') || n.includes('futsal')) return [...SPORT_POSITION_PRESETS.FUTSAL];
  if (n.includes('ฟุตบอล') || n.includes('football') || n.includes('soccer')) {
    return [...SPORT_POSITION_PRESETS.FOOTBALL];
  }
  if (n.includes('บาส') || n.includes('basket')) return [...SPORT_POSITION_PRESETS.BASKETBALL];
  if (n.includes('วอลเลย์') || n.includes('volley')) return [...SPORT_POSITION_PRESETS.VOLLEYBALL];
  if (n.includes('ตะกร้อ') || n.includes('takraw')) return [...SPORT_POSITION_PRESETS.SEPAK_TAKRAW];
  if (n.includes('แบด') || n.includes('badminton')) return [...SPORT_POSITION_PRESETS.BADMINTON];
  if (n.includes('ปิงปอง') || n.includes('เทเบิลเทนนิส') || n.includes('table tennis')) {
    return [...SPORT_POSITION_PRESETS.TABLE_TENNIS];
  }
  if (n.includes('เปตอง') || n.includes('petanque') || n.includes('pétanque')) {
    return [...SPORT_POSITION_PRESETS.PETANQUE];
  }
  if (n.includes('ว่าย') || n.includes('swim')) return [...SPORT_POSITION_PRESETS.SWIMMING];
  if (n.includes('อีสปอร์ต') || n.includes('esport') || n.includes('e-sport')) {
    return [...SPORT_POSITION_PRESETS.ESPORTS];
  }
  if (n.includes('วิ่ง') || n.includes('กรีฑา') || n.includes('relay') || scoreType === 'TIME') {
    return [...SPORT_POSITION_PRESETS.ATHLETICS_RELAY];
  }
  return [...SPORT_POSITION_PRESETS.GENERIC];
}

export function isPresetPositionForSport(
  sportName: string,
  position: string,
  scoreType?: ScoreType,
): boolean {
  const trimmed = (position || '').trim();
  if (!trimmed) return false;
  return getPositionsForSport(sportName, scoreType).includes(trimmed);
}
