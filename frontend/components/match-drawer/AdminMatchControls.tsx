import { RotateCcw, Trash2 } from 'lucide-react';
import { reopenMatch } from '../../../backend/sportsService.ts';
import { parseFirestoreErrorMessage } from '../../lib/validation.ts';
import type { Match } from '../../types.ts';

interface AdminMatchControlsProps {
  match: Match;
  busyKey: string | null;
  setBusyKey: (key: string | null) => void;
  setFeedback: (fb: { type: 'ok' | 'error'; text: string } | null) => void;
  confirmReopen: boolean;
  setConfirmReopen: (v: boolean) => void;
  confirmDelete: boolean;
  setConfirmDelete: (v: boolean) => void;
  onDelete: () => Promise<void>;
}

export function AdminMatchControls({
  match,
  busyKey,
  setBusyKey,
  setFeedback,
  confirmReopen,
  setConfirmReopen,
  confirmDelete,
  setConfirmDelete,
  onDelete,
}: AdminMatchControlsProps) {
  return (
    <div className="pt-2 border-t border-[#D3C4C6] flex flex-wrap items-center justify-between gap-2">
      <div>
        {match.status === 'FINISHED' &&
          (!confirmReopen ? (
            <button
              type="button"
              onClick={() => {
                setConfirmReopen(true);
                setConfirmDelete(false);
              }}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg border border-[#C8B7BA] text-xs font-medium text-[#5E2B31] hover:bg-[#EAE0E1] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              เปิดแมตช์กลับเพื่อแก้คะแนน
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-[#762027]">คืนแต้มรวมและเปิดเป็นกำลังแข่ง?</span>
              <button
                type="button"
                disabled={busyKey !== null}
                onClick={() => {
                  void (async () => {
                    setBusyKey('reopen');
                    setFeedback(null);
                    try {
                      await reopenMatch(match.id);
                      setConfirmReopen(false);
                      setFeedback({
                        type: 'ok',
                        text: 'เปิดแมตช์กลับเรียบร้อยแล้ว และคืนแต้มรวมทีมแล้ว',
                      });
                    } catch (err) {
                      setFeedback({ type: 'error', text: parseFirestoreErrorMessage(err) });
                    } finally {
                      setBusyKey(null);
                    }
                  })();
                }}
                className="min-h-[38px] px-3 rounded-lg bg-[#94262E] text-white text-xs font-semibold hover:bg-[#762027] disabled:opacity-50 cursor-pointer"
              >
                ยืนยันเปิดกลับ
              </button>
              <button
                type="button"
                onClick={() => setConfirmReopen(false)}
                className="min-h-[38px] px-2.5 text-xs text-[#544346] hover:text-[#221718] cursor-pointer"
              >
                ยกเลิก
              </button>
            </div>
          ))}
      </div>

      <div className="flex items-center justify-end gap-2 ml-auto">
        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => {
              setConfirmDelete(true);
              setConfirmReopen(false);
            }}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg text-xs font-medium text-[#762027] hover:bg-[#EAE0E1] transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            ลบแมตช์นี้
          </button>
        ) : (
          <>
            <span className="text-xs text-[#762027]">
              {match.status === 'FINISHED'
                ? 'ยืนยันลบถาวร (และคืนแต้มทีม)?'
                : 'ยืนยันลบแมตช์ถาวร?'}
            </span>
            <button
              type="button"
              disabled={busyKey !== null}
              onClick={() => void onDelete()}
              className="min-h-[38px] px-3 rounded-lg bg-[#94262E] text-white text-xs font-semibold hover:bg-[#762027] cursor-pointer"
            >
              ลบถาวร
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="min-h-[38px] px-2.5 text-xs text-[#544346] hover:text-[#221718] cursor-pointer"
            >
              ยกเลิก
            </button>
          </>
        )}
      </div>
    </div>
  );
}
