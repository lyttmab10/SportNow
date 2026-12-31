import test from 'node:test';
import assert from 'node:assert/strict';
import { getPositionsForSport, isPresetPositionForSport } from './sportPositions';

test('returns accurate Thai positions synced to each sport', () => {
  assert.ok(getPositionsForSport('ฟุตบอล').includes('ผู้รักษาประตู'));
  assert.ok(getPositionsForSport('ฟุตบอล').includes('กองหน้า'));

  assert.ok(getPositionsForSport('ฟุตซอล').includes('ตัวรับ (ฟิกโซ)'));
  assert.ok(!getPositionsForSport('ฟุตซอล').includes('เซ็นเตอร์แบ็ก'));

  assert.ok(getPositionsForSport('บาสเกตบอล').includes('การ์ดจ่าย (PG)'));
  assert.ok(getPositionsForSport('วอลเลย์บอล').includes('ตัวเซต (Setter)'));
  assert.ok(getPositionsForSport('เซปักตะกร้อ').includes('ตัวฟาด (สไตรเกอร์)'));
  assert.ok(getPositionsForSport('แบดมินตัน').includes('คู่ผสม'));
  assert.ok(getPositionsForSport('วิ่งผลัด 4x100 ม.', 'TIME').includes('ไม้ที่ 1 (ออกตัว)'));
});

test('handles empty, custom, and time-based sports cleanly', () => {
  assert.deepEqual(getPositionsForSport(''), []);
  assert.ok(getPositionsForSport('แชร์บอล').includes('ผู้เล่นหลัก'));
  assert.ok(getPositionsForSport('แข่งว่ายน้ำ 100 ม.', 'TIME').includes('ฟรีสไตล์'));
});

test('detects whether a position belongs to the selected sport', () => {
  assert.equal(isPresetPositionForSport('ฟุตบอล', 'กองหน้า'), true);
  assert.equal(isPresetPositionForSport('วอลเลย์บอล', 'กองหน้า'), false);
  assert.equal(isPresetPositionForSport('วอลเลย์บอล', 'ลิเบอโร (L)'), true);
  assert.equal(isPresetPositionForSport('ฟุตบอล', ''), false);
});
