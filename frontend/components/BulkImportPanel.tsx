import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import {
  downloadAthleteTemplateXlsx,
  downloadTeamTemplateXlsx,
  evaluateAthleteDuplicates,
  inferSingleSportIdFromRows,
  parseAthletesFromFile,
  parseAthletesFromText,
  parseTeamsFromFile,
  parseTeamsFromText,
  type ParsedAthleteRow,
  type ParsedTeamRow,
} from '../lib/bulkImport.ts';
import { createAthletesBulk, createTeamsBulk } from '../../backend/sportsService.ts';
import { parseFirestoreErrorMessage } from '../lib/validation.ts';
import {
  GENDER_LABELS,
  getCategoryDisplayLabel,
  type Athlete,
  type Competition,
  type Sport,
  type Team,
  type TeamAthlete,
} from '../types.ts';

interface BulkImportPanelProps {
  mode: 'teams' | 'athletes';
  uid: string;
  competitions: Competition[];
  teams: Team[];
  sports?: Sport[];
  existingAthletes: Athlete[];
  existingMemberships?: TeamAthlete[];
  defaultCompetitionId?: string;
  defaultTeamId?: string;
  onImported: (message: string) => Promise<void> | void;
  onClose: () => void;
}

type InputTab = 'file' | 'paste';

export function BulkImportPanel({
  mode,
  uid,
  competitions,
  teams,
  sports = [],
  existingAthletes,
  existingMemberships = [],
  defaultCompetitionId,
  defaultTeamId: initialDefaultTeamId = '',
  onImported,
  onClose,
}: BulkImportPanelProps) {
  const [inputTab, setInputTab] = useState<InputTab>('file');
  const [competitionId, setCompetitionId] = useState<string>(
    defaultCompetitionId && defaultCompetitionId !== 'ALL'
      ? defaultCompetitionId
      : competitions[0]?.id || '',
  );
  const [defaultTeamId, setDefaultTeamId] = useState<string>(initialDefaultTeamId);
  const [defaultSportId, setDefaultSportId] = useState<string>('');
  const [autoDetectedSportName, setAutoDetectedSportName] = useState<string>('');
  const [pasteText, setPasteText] = useState('');
  const [fileName, setFileName] = useState('');
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [teamRows, setTeamRows] = useState<ParsedTeamRow[]>([]);
  const [athleteRows, setAthleteRows] = useState<ParsedAthleteRow[]>([]);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const existingTeamsInSelectedComp = useMemo(
    () => teams.filter((t) => t.competitionId === competitionId),
    [teams, competitionId],
  );

  // Re-check duplicates live whenever competition changes for teams mode
  const evaluatedTeamRows = useMemo(() => {
    const existingSet = new Set(
      existingTeamsInSelectedComp.map((t) => t.name.replace(/\s+/g, ' ').trim().toLowerCase()),
    );
    const seen = new Set<string>();
    return teamRows.map((row) => {
      const key = row.name.replace(/\s+/g, ' ').trim().toLowerCase();
      const duplicateReason = existingSet.has(key)
        ? ('in_system' as const)
        : seen.has(key)
          ? ('in_file' as const)
          : undefined;
      seen.add(key);
      return { ...row, isDuplicate: Boolean(duplicateReason), duplicateReason };
    });
  }, [teamRows, existingTeamsInSelectedComp]);

  const readyTeamRows = useMemo(
    () => (skipDuplicates ? evaluatedTeamRows.filter((r) => !r.isDuplicate) : evaluatedTeamRows),
    [evaluatedTeamRows, skipDuplicates],
  );

  const evaluatedAthleteRows = useMemo(
    () =>
      mode === 'athletes'
        ? evaluateAthleteDuplicates(
            athleteRows,
            existingAthletes,
            existingMemberships,
            defaultTeamId,
            defaultSportId,
          )
        : athleteRows,
    [mode, athleteRows, existingAthletes, existingMemberships, defaultTeamId, defaultSportId],
  );

  const readyAthleteRows = useMemo(
    () =>
      skipDuplicates ? evaluatedAthleteRows.filter((r) => !r.isDuplicate) : evaluatedAthleteRows,
    [evaluatedAthleteRows, skipDuplicates],
  );

  const duplicateBreakdown = useMemo(() => {
    const rows = mode === 'teams' ? evaluatedTeamRows : evaluatedAthleteRows;
    let inFile = 0;
    let inSystem = 0;
    for (const r of rows) {
      if (r.duplicateReason === 'in_file') inFile += 1;
      else if (r.duplicateReason === 'in_system') inSystem += 1;
    }
    return { inFile, inSystem, total: inFile + inSystem };
  }, [mode, evaluatedTeamRows, evaluatedAthleteRows]);

  const duplicateCount = duplicateBreakdown.total;

  const totalParsed = mode === 'teams' ? evaluatedTeamRows.length : evaluatedAthleteRows.length;
  const readyCount = mode === 'teams' ? readyTeamRows.length : readyAthleteRows.length;

  const unmatchedTeamCount = useMemo(
    () =>
      mode === 'athletes'
        ? readyAthleteRows.filter((r) => r.teamNameRaw && !r.matchedTeamId).length
        : 0,
    [mode, readyAthleteRows],
  );

  const defaultTeamName = useMemo(
    () => teams.find((t) => t.id === defaultTeamId)?.name || '',
    [teams, defaultTeamId],
  );

  const defaultSport = useMemo(
    () => sports.find((s) => s.id === defaultSportId) ?? null,
    [sports, defaultSportId],
  );

  const handleFile = async (file: File | null | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setParsing(true);
    setFileName(file.name);
    try {
      if (mode === 'teams') {
        const parsed = await parseTeamsFromFile(file, existingTeamsInSelectedComp);
        if (parsed.length === 0) {
          setErrorMsg('ไม่พบรายชื่อทีมในไฟล์ กรุณาตรวจสอบว่ามีข้อมูลอย่างน้อย 1 แถว');
        }
        setTeamRows(parsed);
      } else {
        const parsed = await parseAthletesFromFile(file, existingAthletes, teams, sports);
        if (parsed.length === 0) {
          setErrorMsg('ไม่พบรายชื่อนักกีฬาในไฟล์ กรุณาตรวจสอบว่ามีข้อมูลอย่างน้อย 1 แถว');
        }
        const inferredId = inferSingleSportIdFromRows(parsed);
        if (inferredId) {
          setDefaultSportId(inferredId);
          setAutoDetectedSportName(sports.find((s) => s.id === inferredId)?.name || '');
        } else {
          setAutoDetectedSportName('');
        }
        setAthleteRows(parsed);
      }
    } catch (err) {
      setErrorMsg(`อ่านไฟล์ไม่สำเร็จ: ${parseFirestoreErrorMessage(err)}`);
    } finally {
      setParsing(false);
    }
  };

  const handleParseText = () => {
    setErrorMsg(null);
    if (!pasteText.trim()) {
      setErrorMsg('กรุณาวางรายชื่ออย่างน้อย 1 บรรทัดก่อนกดอ่านรายการ');
      return;
    }
    setFileName('');
    if (mode === 'teams') {
      const parsed = parseTeamsFromText(pasteText, existingTeamsInSelectedComp);
      if (parsed.length === 0) {
        setErrorMsg('ไม่พบรายชื่อทีมจากข้อความที่วาง');
      }
      setTeamRows(parsed);
    } else {
      const parsed = parseAthletesFromText(pasteText, existingAthletes, teams, sports);
      if (parsed.length === 0) {
        setErrorMsg('ไม่พบรายชื่อนักกีฬาจากข้อความที่วาง');
      }
      const inferredId = inferSingleSportIdFromRows(parsed);
      if (inferredId) {
        setDefaultSportId(inferredId);
        setAutoDetectedSportName(sports.find((s) => s.id === inferredId)?.name || '');
      } else {
        setAutoDetectedSportName('');
      }
      setAthleteRows(parsed);
    }
  };

  const handleConfirmImport = async () => {
    setErrorMsg(null);
    if (mode === 'teams') {
      if (!competitionId) {
        setErrorMsg('กรุณาเลือกรายการแข่งขันที่ต้องการนำเข้าทีม');
        return;
      }
      if (readyTeamRows.length === 0) {
        setErrorMsg('ไม่มีรายการทีมใหม่สำหรับนำเข้า');
        return;
      }
      setSaving(true);
      try {
        const created = await createTeamsBulk(
          uid,
          competitionId,
          readyTeamRows.map((r) => ({ name: r.name, colorCode: r.colorCode })),
        );
        await onImported(`นำเข้าทีมเรียบร้อยแล้ว ${created} ทีม`);
      } catch (err) {
        setErrorMsg(parseFirestoreErrorMessage(err));
      } finally {
        setSaving(false);
      }
    } else {
      if (readyAthleteRows.length === 0) {
        setErrorMsg('ไม่มีรายชื่อนักกีฬาใหม่สำหรับนำเข้า');
        return;
      }
      setSaving(true);
      try {
        const result = await createAthletesBulk(
          uid,
          readyAthleteRows.map((r) => {
            const targetTeamId = r.matchedTeamId || (!r.teamNameRaw ? defaultTeamId : '');
            const targetSportId = r.matchedSportId || (defaultSport ? defaultSport.id : '');
            const targetSportName =
              r.matchedSportName || (defaultSport ? defaultSport.name : '') || r.sportNameRaw;
            return {
              existingAthleteId: r.existingAthleteId,
              studentId: r.studentId,
              fullName: r.fullName,
              gender: r.gender,
              department: r.department,
              teamId: targetTeamId || undefined,
              jerseyNumber: r.jerseyNumber || undefined,
              position: r.position || undefined,
              sportId: targetSportId || undefined,
              sportName: targetSportName || undefined,
            };
          }),
        );
        const parts: string[] = [];
        if (result.createdCount > 0) parts.push(`เพิ่มนักกีฬาใหม่ ${result.createdCount} คน`);
        if (result.reusedCount > 0) parts.push(`ใช้รายชื่อเดิม ${result.reusedCount} คน`);
        if (result.assignedCount > 0) parts.push(`จัดเข้าทีม ${result.assignedCount} คน`);
        const msg = parts.length > 0 ? parts.join(' · ') : 'อัปเดตรายชื่อนักกีฬาเรียบร้อยแล้ว';
        await onImported(msg);
      } catch (err) {
        setErrorMsg(parseFirestoreErrorMessage(err));
      } finally {
        setSaving(false);
      }
    }
  };

  const clearPreview = () => {
    setTeamRows([]);
    setAthleteRows([]);
    setFileName('');
    setAutoDetectedSportName('');
    setErrorMsg(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const athletesWithSportCount = useMemo(() => {
    if (mode !== 'athletes') return 0;
    return readyAthleteRows.filter(
      (r) => Boolean(r.matchedSportId || defaultSport || r.sportNameRaw),
    ).length;
  }, [mode, readyAthleteRows, defaultSport]);

  return (
    <div className="bg-[#F3ECEC] border border-[#C8B7BA] rounded-2xl p-4 sm:p-5 space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm sm:text-base font-bold text-[#221718]">
            {mode === 'teams' ? 'นำเข้าทีม / คณะจำนวนมาก' : 'นำเข้านักกีฬาจำนวนมาก'}
          </h3>
          <p className="text-xs text-[#544346] mt-0.5 leading-relaxed">
            {mode === 'teams'
              ? 'อัปโหลดไฟล์ Excel / CSV หรือวางรายชื่อคณะและทีมหลายบรรทัดพร้อมกันได้ทันที'
              : 'อัปโหลดไฟล์ Excel / CSV หรือวางรายชื่อจาก LINE / Google Sheets พร้อมจัดเข้าทีมอัตโนมัติ'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="ปิดหน้าต่างนำเข้า"
          className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#665256] hover:text-[#221718] hover:bg-[#EAE0E1] shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Target competition (teams) OR optional default team (athletes) */}
      {mode === 'teams' ? (
        <div>
          <label className="block text-xs font-medium text-[#4A3A3D] mb-1">
            นำเข้าเข้าสู่รายการแข่งขัน
          </label>
          <select
            value={competitionId}
            onChange={(e) => setCompetitionId(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border border-[#C8B7BA] bg-[#F3ECEC] text-base sm:text-sm text-[#221718] focus:outline-none focus:ring-2 focus:ring-[#94262E]/40 focus:border-[#94262E]"
          >
            <option value="">เลือกรายการแข่งขัน</option>
            {competitions.map((c) => (
              <option key={c.id} value={c.id}>
                {getCategoryDisplayLabel(c.categoryType)} — {c.name}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#4A3A3D] mb-1">
              ทีมเริ่มต้น <span className="text-[#665256] font-normal">(แถวที่ไม่ได้ระบุทีม)</span>
            </label>
            <select
              value={defaultTeamId}
              onChange={(e) => setDefaultTeamId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#C8B7BA] bg-[#F3ECEC] text-base sm:text-sm text-[#221718] focus:outline-none focus:ring-2 focus:ring-[#94262E]/40 focus:border-[#94262E]"
            >
              <option value="">ไม่ระบุ (เพิ่มเฉพาะรายชื่อส่วนกลาง)</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#4A3A3D] mb-1">
              กีฬาเริ่มต้น <span className="text-[#665256] font-normal">(ดึงจากไฟล์อัตโนมัติ / ใช้กับแถวที่ไม่มีกีฬา)</span>
            </label>
            <select
              value={defaultSportId}
              onChange={(e) => {
                setDefaultSportId(e.target.value);
                setAutoDetectedSportName('');
              }}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[#C8B7BA] bg-[#F3ECEC] text-base sm:text-sm text-[#221718] focus:outline-none focus:ring-2 focus:ring-[#94262E]/40 focus:border-[#94262E]"
            >
              <option value="">ไม่ระบุกีฬา</option>
              {sports.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            {autoDetectedSportName && (
              <p className="text-[11px] font-medium text-[#15803D] mt-1">
                ตรวจพบกีฬาจากไฟล์อัตโนมัติ: {autoDetectedSportName}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Mode switcher: Upload File vs Paste Text */}
      <div className="grid grid-cols-2 p-1 bg-[#EAE0E1] border border-[#D3C4C6] rounded-xl gap-1">
        <button
          type="button"
          onClick={() => {
            setInputTab('file');
            setErrorMsg(null);
          }}
          className={`min-h-[40px] px-3 rounded-lg inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold transition-colors ${
            inputTab === 'file'
              ? 'bg-[#F3ECEC] text-[#762027] shadow-xs border border-[#D3C4C6]'
              : 'text-[#544346] hover:text-[#221718]'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4 shrink-0" />
          <span className="truncate">อัปโหลดไฟล์</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setInputTab('paste');
            setErrorMsg(null);
          }}
          className={`min-h-[40px] px-3 rounded-lg inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold transition-colors ${
            inputTab === 'paste'
              ? 'bg-[#F3ECEC] text-[#762027] shadow-xs border border-[#D3C4C6]'
              : 'text-[#544346] hover:text-[#221718]'
          }`}
        >
          <ClipboardPaste className="w-4 h-4 shrink-0" />
          <span className="truncate">วางหลายบรรทัด</span>
        </button>
      </div>

      {/* File Upload Area */}
      {inputTab === 'file' && (
        <div className="space-y-3">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              void handleFile(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-5 sm:p-6 text-center transition-colors ${
              dragging
                ? 'border-[#94262E] bg-[#EAE0E1]'
                : 'border-[#C8B7BA] bg-[#E8DFDF] hover:border-[#94262E]/60 hover:bg-[#EAE0E1]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv,.txt"
              className="hidden"
              onChange={(e) => void handleFile(e.target.files?.[0])}
            />
            <div className="w-11 h-11 rounded-2xl bg-[#F3ECEC] border border-[#D3C4C6] text-[#94262E] flex items-center justify-center mx-auto mb-2.5">
              <Upload className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-[#221718]">
              {parsing
                ? 'กำลังอ่านข้อมูลจากไฟล์...'
                : fileName
                  ? `เลือกไฟล์: ${fileName}`
                  : 'แตะเพื่อเลือกไฟล์ Excel หรือ CSV'}
            </p>
            <p className="text-xs text-[#665256] mt-1">
              รองรับ .xlsx, .xls, .csv, .txt
              {mode === 'teams'
                ? ' (คอลัมน์: ชื่อทีม, สี)'
                : ' (คอลัมน์: ชื่อ-นามสกุล, รหัส, เพศ, คณะ, ชื่อทีม, กีฬา, เบอร์เสื้อ, ตำแหน่ง)'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (mode === 'teams') downloadTeamTemplateXlsx();
              else downloadAthleteTemplateXlsx();
            }}
            className="w-full sm:w-auto min-h-[42px] px-4 rounded-xl border border-[#C8B7BA] bg-[#F3ECEC] hover:bg-[#EAE0E1] inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-medium text-[#4A3A3D]"
          >
            <Download className="w-4 h-4 text-[#94262E]" />
            ดาวน์โหลดไฟล์ตัวอย่าง (.xlsx)
          </button>
        </div>
      )}

      {/* Paste Multi-line Area */}
      {inputTab === 'paste' && (
        <div className="space-y-2.5">
          <textarea
            rows={5}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={
              mode === 'teams'
                ? 'วางรายชื่อทีม/คณะ บรรทัดละ 1 รายการ หรือคั่นสีด้วยจุลภาค เช่น\nคณะครุศาสตร์, #2563EB\nคณะวิทยาศาสตร์ฯ, #EAB308\nคณะนิติศาสตร์'
                : 'วางรายชื่อนักกีฬา บรรทัดละ 1 คน เช่น\nนายสมชาย ใจดี\nนางสาวสุดา รักเรียน\n\nหรือคั่นคอลัมน์ด้วยจุลภาค / ก๊อปจาก Excel:\nนายสมชาย ใจดี, 674259101, ชาย, ครุศาสตร์, ครุศาสตร์, 10, กองหน้า'
            }
            className="w-full p-3 rounded-xl border border-[#C8B7BA] bg-[#F3ECEC] text-sm text-[#221718] placeholder:text-[#725F63] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#94262E]/40 focus:border-[#94262E]"
          />
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <p className="text-xs text-[#665256]">
              คัดลอกตรงจาก Excel, Google Sheets หรือแชท LINE มาวางได้เลย
            </p>
            <button
              type="button"
              onClick={handleParseText}
              className="min-h-[42px] px-5 rounded-xl bg-[#EAE0E1] hover:bg-[#F3E7E9] border border-[#C8B7BA] text-[#762027] text-xs sm:text-sm font-semibold shrink-0"
            >
              อ่านรายการ
            </button>
          </div>
        </div>
      )}

      {/* Error banner */}
      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-[#BF9EA2] bg-[#E8DCDE] px-3.5 py-2.5 text-xs sm:text-sm text-[#762027]"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Preview List */}
      {totalParsed > 0 && (
        <div className="border border-[#D3C4C6] rounded-2xl overflow-hidden">
          <div className="bg-[#EAE0E1] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#D3C4C6]">
            <div className="flex items-center gap-2 text-xs text-[#4A3A3D]">
              <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
              <span>
                พบ <strong className="font-mono text-[#221718]">{totalParsed}</strong> · พร้อมนำเข้า{' '}
                <strong className="font-mono text-[#762027]">{readyCount}</strong>
                {duplicateCount > 0 ? (
                  <>
                    {' '}
                    · ซ้ำ <strong className="font-mono text-[#B45309]">{duplicateCount}</strong>
                  </>
                ) : null}
                {mode === 'athletes' && readyCount > 0 ? (
                  <>
                    {' '}
                    · ระบุกีฬา{' '}
                    <strong
                      className={`font-mono ${
                        athletesWithSportCount === readyCount ? 'text-[#15803D]' : 'text-[#B45309]'
                      }`}
                    >
                      {athletesWithSportCount}/{readyCount}
                    </strong>
                  </>
                ) : null}
              </span>
            </div>
            <div className="flex items-center gap-3">
              {duplicateCount > 0 && (
                <label className="inline-flex items-center gap-1.5 text-xs text-[#4A3A3D] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                    className="rounded border-[#C8B7BA] accent-[#94262E]"
                  />
                  ข้ามชื่อซ้ำ
                </label>
              )}
              <button
                type="button"
                onClick={clearPreview}
                className="text-xs font-medium text-[#665256] hover:text-[#762027]"
              >
                ล้าง
              </button>
            </div>
          </div>

          {duplicateCount > 0 && (
            <div className="px-3.5 py-2 bg-[#E6DAC0]/60 border-b border-[#CBB88D] text-xs text-[#78350F] flex items-start gap-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                {duplicateBreakdown.inSystem > 0 && (
                  <>
                    {mode === 'athletes' ? 'มีในทีมและกีฬานี้แล้ว' : 'มีในระบบแล้ว'}{' '}
                    <strong>{duplicateBreakdown.inSystem}</strong> รายการ
                  </>
                )}
                {duplicateBreakdown.inSystem > 0 && duplicateBreakdown.inFile > 0 && ' · '}
                {duplicateBreakdown.inFile > 0 && (
                  <>ซ้ำกันเองในไฟล์ <strong>{duplicateBreakdown.inFile}</strong> รายการ</>
                )}
                {mode === 'athletes' && duplicateBreakdown.inSystem > 0 && (
                  <> — หากต้องการอัปเดตเบอร์เสื้อหรือตำแหน่ง ให้เอาเครื่องหมาย &ldquo;ข้ามชื่อซ้ำ&rdquo; ออก</>
                )}
              </span>
            </div>
          )}

          {unmatchedTeamCount > 0 && (
            <div className="px-3.5 py-2 bg-[#E6DAC0]/60 border-b border-[#CBB88D] text-xs text-[#92400E] flex items-start gap-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                มี {unmatchedTeamCount} รายการที่ระบุชื่อทีมไม่ตรงกับทีมในระบบ ระบบจะนำเข้าเป็นรายชื่อส่วนกลางไว้ก่อน
              </span>
            </div>
          )}

          <div className="max-h-72 overflow-y-auto divide-y divide-[#EDE2E3] bg-[#F3ECEC]">
            {mode === 'teams'
              ? evaluatedTeamRows.map((row) => {
                  const willSkip = skipDuplicates && row.isDuplicate;
                  return (
                    <div
                      key={row.tempId}
                      className={`px-3.5 py-2.5 flex items-center justify-between gap-2.5 ${
                        willSkip ? 'opacity-50 bg-[#E8DFDF]' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-4 h-4 rounded shrink-0 border ${
                            row.colorCode.toUpperCase() === '#FFFFFF'
                              ? 'border-[#CBD5E1]'
                              : 'border-black/10'
                          }`}
                          style={{ backgroundColor: row.colorCode }}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#221718] truncate">
                            {row.name}
                          </div>
                          <div className="text-xs text-[#665256] font-mono tabular-nums">
                            {row.colorCode}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {row.isDuplicate && (
                          <span className="px-2 py-0.5 rounded-md bg-[#E6DAC0] text-[#92400E] text-[11px] font-medium whitespace-nowrap">
                            {row.duplicateReason === 'in_system' ? 'มีในระบบแล้ว' : 'ซ้ำในไฟล์'}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setTeamRows((prev) => prev.filter((x) => x.tempId !== row.tempId))}
                          aria-label={`เอา ${row.name} ออก`}
                          className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[#665256] hover:text-[#94262E] hover:bg-[#EAE0E1]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              : evaluatedAthleteRows.map((row) => {
                  const willSkip = skipDuplicates && row.isDuplicate;
                  const effectiveTeam =
                    row.matchedTeamName || (!row.teamNameRaw ? defaultTeamName : '');
                  const effectiveSport =
                    row.matchedSportName ||
                    (defaultSport ? defaultSport.name : '') ||
                    row.sportNameRaw;
                  const hasTeamMismatch = Boolean(row.teamNameRaw && !row.matchedTeamId);
                  const hasSportMismatch = Boolean(
                    row.sportNameRaw && !row.matchedSportId && !defaultSport,
                  );
                  return (
                    <div
                      key={row.tempId}
                      className={`px-3.5 py-2.5 flex items-center justify-between gap-2.5 ${
                        willSkip ? 'opacity-50 bg-[#E8DFDF]' : ''
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-semibold text-[#221718] truncate">
                            {row.fullName}
                          </span>
                          {row.jerseyNumber && (
                            <span className="text-xs font-mono text-[#544346]">
                              #{row.jerseyNumber}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#544346] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span>{GENDER_LABELS[row.gender]}</span>
                          {row.studentId && (
                            <span className="font-mono tabular-nums">{row.studentId}</span>
                          )}
                          {row.department && <span>{row.department}</span>}
                          {effectiveSport && (
                            <span className="font-semibold text-[#762027]">· {effectiveSport}</span>
                          )}
                          {row.position && <span>· {row.position}</span>}
                        </div>
                        {effectiveTeam && (
                          <div className="text-[11px] font-medium text-[#15803D]">
                            จัดเข้าทีม: {effectiveTeam}
                          </div>
                        )}
                        {hasTeamMismatch && (
                          <div className="text-[11px] font-medium text-[#B45309]">
                            ไม่พบทีม &ldquo;{row.teamNameRaw}&rdquo; (จะเพิ่มเป็นส่วนกลาง)
                          </div>
                        )}
                        {hasSportMismatch && (
                          <div className="text-[11px] font-medium text-[#B45309]">
                            ไม่พบกีฬา &ldquo;{row.sportNameRaw}&rdquo; ในระบบ
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {row.isMultiSport && !row.isDuplicate && (
                          <span className="px-2 py-0.5 rounded-md bg-[#DCFCE7] text-[#166534] text-[11px] font-medium whitespace-nowrap">
                            หลายกีฬา
                          </span>
                        )}
                        {row.isDuplicate && (
                          <span className="px-2 py-0.5 rounded-md bg-[#E6DAC0] text-[#92400E] text-[11px] font-medium whitespace-nowrap">
                            {row.duplicateReason === 'in_system' ? 'มีในทีม/กีฬานี้แล้ว' : 'ซ้ำในไฟล์'}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setAthleteRows((prev) => prev.filter((x) => x.tempId !== row.tempId))
                          }
                          aria-label={`เอา ${row.fullName} ออก`}
                          className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[#665256] hover:text-[#94262E] hover:bg-[#EAE0E1]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
          </div>
        </div>
      )}

      {/* Footer Actions */}
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          className="min-h-[44px] px-4 rounded-xl border border-[#C8B7BA] text-xs sm:text-sm font-medium text-[#4A3A3D] hover:bg-[#EAE0E1]"
        >
          ยกเลิก
        </button>
        <button
          type="button"
          disabled={saving || readyCount === 0 || (mode === 'teams' && !competitionId)}
          onClick={() => void handleConfirmImport()}
          className="min-h-[44px] px-5 rounded-xl bg-[#94262E] hover:bg-[#762027] text-white text-xs sm:text-sm font-semibold disabled:opacity-50"
        >
          {saving
            ? 'กำลังนำเข้าข้อมูล...'
            : mode === 'teams'
              ? `ยืนยันนำเข้า ${readyCount} ทีม`
              : `ยืนยันนำเข้า ${readyCount} คน`}
        </button>
      </div>
    </div>
  );
}
