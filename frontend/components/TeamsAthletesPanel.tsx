import { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AddTeamForm } from './teams/AddTeamForm.tsx';
import { TeamRosterSection } from './teams/TeamRosterSection.tsx';
import { BulkImportPanel } from './BulkImportPanel.tsx';
import { TeamBadge } from './TeamBadge.tsx';
import { matchSportByName } from '../lib/bulkImport.ts';
import {
  addAthleteToTeam,
  createAthleteAndAssignToTeam,
  createTeam,
  deleteAthlete,
  deleteTeam,
  listAllTeamAthletes,
  listAthletes,
  removeAthleteFromTeam,
  updateAthlete,
  updateTeam,
  updateTeamAthlete,
} from '../../backend/sportsService.ts';
import { getTeamMeta } from '../lib/teamMeta.ts';
import {
  getCleanCompetitionTitle,
  getCleanTeamLevelLabel,
  getUnassignedMatchingAthletes,
} from '../lib/teamFilter.ts';
import {
  CUSTOM_POSITION_VALUE,
  getPositionsForSport,
  isPresetPositionForSport,
} from '../lib/sportPositions.ts';
import { parseFirestoreErrorMessage } from '../lib/validation.ts';
import {
  GENDER_LABELS,
  type Athlete,
  type Competition,
  type Gender,
  type Sport,
  type Team,
  type TeamAthlete,
} from '../types.ts';

interface TeamsAthletesPanelProps {
  uid: string;
  isAdmin: boolean;
  competitions: Competition[];
  teams: Team[];
  sports: Sport[];
  onNotice: (notice: { type: 'ok' | 'error'; text: string } | null) => void;
}

type AddMode = 'none' | 'new' | 'pick' | 'import';

const TEAM_COLORS = [
  '#DC2626',
  '#EC4899',
  '#FFFFFF',
  '#2563EB',
  '#EAB308',
  '#16A34A',
  '#1D4ED8',
  '#B45309',
  '#BE185D',
  '#15803D',
  '#7E22CE',
  '#991B1B',
];

const inputCls =
  'w-full min-h-[42px] px-3 rounded-xl border border-[#C8B7BA] bg-[#F3ECEC] text-base sm:text-sm text-[#221718] placeholder:text-[#725F63] focus:outline-none focus:ring-2 focus:ring-[#94262E]/40 focus:border-[#94262E]';

const selectCls =
  'w-full min-h-[44px] pl-3.5 pr-10 rounded-xl border border-[#C8B7BA] bg-[#F3ECEC] text-base sm:text-sm font-semibold text-[#221718] appearance-none focus:outline-none focus:ring-2 focus:ring-[#94262E]/40 focus:border-[#94262E] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed';

export function TeamsAthletesPanel({
  uid,
  isAdmin,
  competitions,
  teams,
  sports,
  onNotice,
}: TeamsAthletesPanelProps) {
  const [compFilter, setCompFilter] = useState<string>('ALL');
  const [selectedTeamId, setSelectedTeamId] = useState<string>(teams[0]?.id || '');

  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [allMemberships, setAllMemberships] = useState<TeamAthlete[]>([]);
  const [loadingRoster, setLoadingRoster] = useState<boolean>(true);
  const [busy, setBusy] = useState<boolean>(false);

  // Team creation / bulk import
  const [showAddTeam, setShowAddTeam] = useState<boolean>(false);
  const [showImportTeams, setShowImportTeams] = useState<boolean>(false);
  const [newTeamForm, setNewTeamForm] = useState({
    competitionId: competitions[0]?.id || '',
    name: '',
    colorCode: '#DC2626',
  });

  // Inline edit selected team
  const [editingTeam, setEditingTeam] = useState<boolean>(false);
  const [confirmDeleteTeam, setConfirmDeleteTeam] = useState<boolean>(false);
  const [editTeamForm, setEditTeamForm] = useState({ name: '', colorCode: '#DC2626' });

  // Inside selected team: add athlete mode + search & filters
  const [addMode, setAddMode] = useState<AddMode>('none');
  const [memberSearch, setMemberSearch] = useState<string>('');
  const [memberSportFilter, setMemberSportFilter] = useState<string>('ALL');
  const [memberGenderFilter, setMemberGenderFilter] = useState<'ALL' | Gender>('ALL');
  const [memberPositionFilter, setMemberPositionFilter] = useState<string>('ALL');
  const [showRosterFilters, setShowRosterFilters] = useState<boolean>(false);
  const [batchSportId, setBatchSportId] = useState<string>('');

  // Quick 1-step add new athlete form
  const [newAthleteForm, setNewAthleteForm] = useState({
    fullName: '',
    jerseyNumber: '',
    sportId: '',
    position: '',
    customPosition: false,
    studentId: '',
    gender: 'MALE' as Gender,
  });

  // Quick pick existing matching athlete form extras
  const [pickJersey, setPickJersey] = useState<Record<string, string>>({});
  const [pickSportId, setPickSportId] = useState<Record<string, string>>({});
  const [pickPosition, setPickPosition] = useState<Record<string, string>>({});

  // Inline edit member row
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editMemberForm, setEditMemberForm] = useState({
    athleteName: '',
    jerseyNumber: '',
    sportId: '',
    position: '',
    customPosition: false,
    studentId: '',
    gender: 'MALE' as Gender,
  });

  const refreshData = async () => {
    try {
      const [athList, memList] = await Promise.all([listAthletes(), listAllTeamAthletes()]);
      setAthletes(athList);
      setAllMemberships(memList);
    } catch (err) {
      onNotice({ type: 'error', text: parseFirestoreErrorMessage(err) });
    } finally {
      setLoadingRoster(false);
    }
  };

  useEffect(() => {
    void refreshData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (compFilter !== 'ALL' && !competitions.some((c) => c.id === compFilter)) {
      setCompFilter('ALL');
    }
  }, [competitions, compFilter]);

  useEffect(() => {
    if (
      competitions.length > 0 &&
      (!newTeamForm.competitionId || !competitions.some((c) => c.id === newTeamForm.competitionId))
    ) {
      setNewTeamForm((f) => ({ ...f, competitionId: competitions[0].id }));
    }
  }, [competitions, newTeamForm.competitionId]);

  const compMap = useMemo(
    () => new Map(competitions.map((c) => [c.id, c])),
    [competitions],
  );

  const athleteById = useMemo(
    () => new Map(athletes.map((a) => [a.id, a])),
    [athletes],
  );

  const sportById = useMemo(
    () => new Map(sports.map((s) => [s.id, s])),
    [sports],
  );

  const newSelectedSport = sportById.get(newAthleteForm.sportId) ?? null;
  const newSportPositions = useMemo(
    () => (newSelectedSport ? getPositionsForSport(newSelectedSport.name, newSelectedSport.scoreType) : []),
    [newSelectedSport],
  );

  const editSelectedSport = sportById.get(editMemberForm.sportId) ?? null;
  const editSportPositions = useMemo(
    () => (editSelectedSport ? getPositionsForSport(editSelectedSport.name, editSelectedSport.scoreType) : []),
    [editSelectedSport],
  );

  const filteredTeams = useMemo(() => {
    if (compFilter === 'ALL') return teams;
    return teams.filter((t) => t.competitionId === compFilter);
  }, [teams, compFilter]);

  // Keep selected team strictly inside the active filter
  useEffect(() => {
    if (filteredTeams.length === 0) {
      setSelectedTeamId('');
      return;
    }
    const stillVisible = filteredTeams.some((t) => t.id === selectedTeamId);
    if (!stillVisible) {
      setSelectedTeamId(filteredTeams[0].id);
      setEditingTeam(false);
      setEditingMemberId(null);
      setMemberSearch('');
    }
  }, [filteredTeams, selectedTeamId]);

  const selectedTeam = useMemo(
    () => filteredTeams.find((t) => t.id === selectedTeamId) ?? null,
    [filteredTeams, selectedTeamId],
  );

  const memberCountByTeam = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of allMemberships) {
      counts.set(m.teamId, (counts.get(m.teamId) || 0) + 1);
    }
    return counts;
  }, [allMemberships]);

  // STRICT: Only roster entries belonging to the currently selected team
  const currentRoster = useMemo(() => {
    if (!selectedTeam) return [];
    return allMemberships
      .filter((m) => m.teamId === selectedTeam.id)
      .sort((a, b) => {
        const na = parseInt(a.jerseyNumber || '', 10);
        const nb = parseInt(b.jerseyNumber || '', 10);
        if (!Number.isNaN(na) && !Number.isNaN(nb) && na !== nb) return na - nb;
        return a.athleteName.localeCompare(b.athleteName, 'th');
      });
  }, [allMemberships, selectedTeam]);

  const getMemberSportId = (m: TeamAthlete): string => {
    if (m.sportId && sportById.has(m.sportId)) return m.sportId;
    if (m.sportName) {
      const matched = matchSportByName(m.sportName, sports);
      if (matched) return matched.id;
    }
    return '';
  };

  const rosterSportCounts = useMemo(() => {
    const counts = new Map<string, number>();
    let unspecified = 0;
    for (const m of currentRoster) {
      const sid = getMemberSportId(m);
      if (sid) counts.set(sid, (counts.get(sid) || 0) + 1);
      else unspecified += 1;
    }
    return { counts, unspecified };
  }, [currentRoster, sportById, sports]);

  const selectedFilterSport =
    memberSportFilter !== 'ALL' && memberSportFilter !== 'UNSPECIFIED'
      ? sportById.get(memberSportFilter) ?? null
      : null;

  const rosterPositionOptions = useMemo(() => {
    if (!selectedFilterSport) return [];
    const counts = new Map<string, number>();
    for (const m of currentRoster) {
      if (getMemberSportId(m) !== selectedFilterSport.id) continue;
      const pos = (m.position || '').trim();
      if (pos) counts.set(pos, (counts.get(pos) || 0) + 1);
    }
    const presets = getPositionsForSport(selectedFilterSport.name, selectedFilterSport.scoreType);
    const presetSet = new Set(presets);
    const extras = Array.from(counts.keys())
      .filter((pos) => !presetSet.has(pos))
      .sort((a, b) => a.localeCompare(b, 'th'));
    return [...presets, ...extras].map((pos) => ({
      value: pos,
      count: counts.get(pos) || 0,
    }));
  }, [currentRoster, selectedFilterSport, sportById, sports]);

  const activeRosterFilterCount =
    (memberSearch.trim() ? 1 : 0) +
    (memberSportFilter !== 'ALL' ? 1 : 0) +
    (memberGenderFilter !== 'ALL' ? 1 : 0) +
    (memberPositionFilter !== 'ALL' ? 1 : 0);

  const hasActiveRosterFilter = activeRosterFilterCount > 0;

  const visibleRoster = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return currentRoster.filter((m) => {
      const ath = athleteById.get(m.athleteId);
      if (memberSportFilter !== 'ALL') {
        const sid = getMemberSportId(m);
        if (memberSportFilter === 'UNSPECIFIED') {
          if (sid) return false;
        } else if (sid !== memberSportFilter) {
          return false;
        }
      }
      if (memberGenderFilter !== 'ALL') {
        if ((ath?.gender || 'OTHER') !== memberGenderFilter) return false;
      }
      if (memberPositionFilter !== 'ALL') {
        if ((m.position || '').trim() !== memberPositionFilter) return false;
      }
      if (!q) return true;
      return (
        m.athleteName.toLowerCase().includes(q) ||
        (m.jerseyNumber || '').toLowerCase().includes(q) ||
        (m.sportName || '').toLowerCase().includes(q) ||
        (m.position || '').toLowerCase().includes(q) ||
        (ath?.studentId || '').toLowerCase().includes(q)
      );
    });
  }, [
    currentRoster,
    memberSearch,
    memberSportFilter,
    memberGenderFilter,
    memberPositionFilter,
    athleteById,
    sportById,
    sports,
  ]);

  // STRICT: Only unassigned athletes whose department matches the selected team/faculty
  const matchingUnassigned = useMemo(
    () => getUnassignedMatchingAthletes(athletes, selectedTeam, currentRoster),
    [athletes, selectedTeam, currentRoster],
  );

  const runAction = async (fn: () => Promise<void>, successText: string) => {
    setBusy(true);
    onNotice(null);
    try {
      await fn();
      onNotice({ type: 'ok', text: successText });
    } catch (err) {
      onNotice({ type: 'error', text: parseFirestoreErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleSelectTeam = (teamId: string) => {
    setSelectedTeamId(teamId);
    setEditingTeam(false);
    setConfirmDeleteTeam(false);
    setEditingMemberId(null);
    setMemberSearch('');
    setMemberSportFilter('ALL');
    setMemberGenderFilter('ALL');
    setMemberPositionFilter('ALL');
    setShowRosterFilters(false);
    setBatchSportId('');
    setNewAthleteForm({
      fullName: '',
      jerseyNumber: '',
      sportId: '',
      position: '',
      customPosition: false,
      studentId: '',
      gender: 'MALE',
    });
    if (addMode === 'import') setAddMode('none');
  };

  const selectedMeta = selectedTeam
    ? getTeamMeta(selectedTeam.name, selectedTeam.colorCode)
    : null;
  const selectedComp = selectedTeam ? compMap.get(selectedTeam.competitionId) : undefined;

  return (
    <div className="space-y-4">
      {/* Clean Header Bar (No มรน / มรภ.นครปฐม heading) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-bold text-[#221718]">
            ทีมและนักกีฬา
          </h2>
          <p className="text-xs text-[#544346] mt-0.5">
            {competitions.length > 1
              ? 'เลือกรายการและทีมจากเมนูดรอปดาวน์เพื่อดูและจัดการรายชื่อเฉพาะทีมนั้น'
              : 'เลือกทีมจากเมนูดรอปดาวน์เพื่อดูและจัดการรายชื่อเฉพาะทีมนั้น'}
          </p>
        </div>
        {isAdmin && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowAddTeam(false);
                setShowImportTeams((v) => !v);
              }}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold border transition-colors whitespace-nowrap ${
                showImportTeams
                  ? 'bg-[#EAE0E1] text-[#762027] border-[#94262E]/40'
                  : 'bg-[#F3ECEC] hover:bg-[#EAE0E1] text-[#4A3A3D] border-[#C8B7BA]'
              }`}
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span>นำเข้าทีม</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowImportTeams(false);
                setNewTeamForm((f) => ({
                  ...f,
                  competitionId:
                    compFilter !== 'ALL' ? compFilter : f.competitionId || competitions[0]?.id || '',
                }));
                setShowAddTeam((v) => !v);
              }}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                showAddTeam
                  ? 'bg-[#EAE0E1] text-[#762027] border border-[#C8B7BA]'
                  : 'bg-[#94262E] hover:bg-[#762027] text-white'
              }`}
            >
              {showAddTeam ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{showAddTeam ? 'ปิด' : 'เพิ่มทีม'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Bulk import teams drawer */}
      {showImportTeams && (
        <BulkImportPanel
          mode="teams"
          uid={uid}
          competitions={competitions}
          teams={teams}
          sports={sports}
          existingAthletes={athletes}
          existingMemberships={allMemberships}
          defaultCompetitionId={compFilter !== 'ALL' ? compFilter : competitions[0]?.id}
          onClose={() => setShowImportTeams(false)}
          onImported={(msg) => {
            setShowImportTeams(false);
            onNotice({ type: 'ok', text: msg });
          }}
        />
      )}

      {/* Simple Add Team form */}
      {showAddTeam && (
        <AddTeamForm
          uid={uid}
          busy={busy}
          competitions={competitions}
          newTeamForm={newTeamForm}
          setNewTeamForm={setNewTeamForm}
          setShowAddTeam={setShowAddTeam}
          setSelectedTeamId={setSelectedTeamId}
          runAction={runAction}
        />
      )}

      {/* Clean Dropdown Selectors: Competition Level (when multiple) & Team/Faculty */}
      <div
        className={`bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl p-4 grid grid-cols-1 gap-3.5 ${
          competitions.length > 1 ? 'sm:grid-cols-2' : ''
        }`}
      >
        {competitions.length > 1 && (
          <div>
            <label
              htmlFor="teams-comp-dropdown"
              className="block text-xs font-semibold text-[#5E2B31] mb-1.5"
            >
              รายการในประเภทนี้
            </label>
            <div className="relative">
              <select
                id="teams-comp-dropdown"
                value={compFilter}
                onChange={(e) => {
                  setCompFilter(e.target.value);
                  setEditingTeam(false);
                  setEditingMemberId(null);
                  setMemberSearch('');
                }}
                className={selectCls}
              >
                <option value="ALL">ทั้งหมด ({teams.length} ทีม)</option>
                {competitions.map((c) => {
                  const count = teams.filter((t) => t.competitionId === c.id).length;
                  return (
                    <option key={c.id} value={c.id}>
                      {getCleanTeamLevelLabel(c.categoryType)} · {c.name} ({count} ทีม)
                    </option>
                  );
                })}
              </select>
              <ChevronDown className="w-4 h-4 text-[#5E2B31] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor="teams-faculty-dropdown"
            className="block text-xs font-semibold text-[#5E2B31] mb-1.5"
          >
            ทีม / คณะ
          </label>
          <div className="relative">
            <select
              id="teams-faculty-dropdown"
              value={selectedTeam?.id || ''}
              disabled={filteredTeams.length === 0}
              onChange={(e) => handleSelectTeam(e.target.value)}
              className={selectCls}
            >
              {filteredTeams.length === 0 ? (
                <option value="">ยังไม่มีทีมในรายการนี้</option>
              ) : (
                filteredTeams.map((team) => {
                  const meta = getTeamMeta(team.name, team.colorCode);
                  const comp = compMap.get(team.competitionId);
                  const mCount = memberCountByTeam.get(team.id) || 0;
                  const compSuffix =
                    comp && compFilter === 'ALL'
                      ? ` · ${getCleanCompetitionTitle(comp.name, comp.categoryType)}`
                      : '';
                  return (
                    <option key={team.id} value={team.id}>
                      {meta.shortName} ({mCount} คน){compSuffix}
                    </option>
                  );
                })
              )}
            </select>
            <ChevronDown className="w-4 h-4 text-[#5E2B31] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Selected Team Workspace (STRICT single-team full-width view) */}
      {filteredTeams.length === 0 ? (
        <div className="bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl p-10 text-center space-y-2">
          <Users className="w-8 h-8 text-[#D8C2C6] mx-auto" />
          <p className="text-sm font-medium text-[#221718]">ยังไม่มีทีมในรายการนี้</p>
          <p className="text-xs text-[#544346]">กดปุ่ม &ldquo;เพิ่มทีม&rdquo; ด้านบนเพื่อเริ่มสร้างทีมแรกได้เลย</p>
        </div>
      ) : (
        selectedTeam &&
        selectedMeta && (
          <div className="space-y-4 min-w-0">
            {/* Selected team header card */}
            <div className="bg-[#F3ECEC] border border-[#D3C4C6] rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <TeamBadge name={selectedTeam.name} colorCode={selectedTeam.colorCode} size="md" />
                  <div className="min-w-0">
                    <h3 className="text-base sm:text-lg font-bold text-[#221718] truncate">
                      {selectedMeta.shortName}
                    </h3>
                    <p className="text-xs text-[#544346] mt-0.5">
                      {selectedComp ? getCleanTeamLevelLabel(selectedComp.categoryType) : 'ทีม'} · สมาชิก{' '}
                      <span className="font-mono tabular-nums font-semibold text-[#762027]">
                        {currentRoster.length}
                      </span>{' '}
                      คน
                    </p>
                  </div>
                </div>
                {isAdmin && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTeam((v) => !v);
                        setEditTeamForm({
                          name: selectedTeam.name,
                          colorCode: selectedTeam.colorCode,
                        });
                      }}
                      className="min-h-[36px] px-3 rounded-lg inline-flex items-center gap-1 text-xs font-medium text-[#4A3A3D] hover:text-[#762027] hover:bg-[#EAE0E1] border border-[#D3C4C6]"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      แก้ไขทีม
                    </button>
                    {!confirmDeleteTeam ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmDeleteTeam(true)}
                        aria-label={`ลบ ${selectedTeam.name}`}
                        className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#665256] hover:text-[#94262E] hover:bg-[#EAE0E1] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5 bg-[#E8DCDE] border border-[#BF9EA2] rounded-lg px-2 py-1">
                        <span className="text-[11px] font-medium text-[#762027] whitespace-nowrap">
                          ลบทีม + รายชื่อ?
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void runAction(async () => {
                              await deleteTeam(selectedTeam.id);
                              setConfirmDeleteTeam(false);
                              await refreshData();
                            }, 'ลบทีมและล้างรายชื่อที่เกี่ยวข้องเรียบร้อยแล้ว')
                          }
                          className="min-h-[28px] px-2.5 rounded-md bg-[#94262E] hover:bg-[#762027] text-white text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          ยืนยัน
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteTeam(false)}
                          className="min-h-[28px] px-2 rounded-md text-[11px] text-[#544346] hover:text-[#221718] cursor-pointer"
                        >
                          ยกเลิก
                        </button>
                      </div>
                    )}
                    </div>
                  )}
                </div>

                {/* Inline Edit Selected Team */}
                {editingTeam && (
                  <form
                    className="pt-3 border-t border-[#D3C4C6] space-y-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!editTeamForm.name.trim()) return;
                      void runAction(async () => {
                        await updateTeam(selectedTeam.id, editTeamForm);
                        setEditingTeam(false);
                      }, 'อัปเดตข้อมูลทีมเรียบร้อยแล้ว');
                    }}
                  >
                    <div>
                      <label className="block text-xs font-medium text-[#4A3A3D] mb-1">ชื่อทีม</label>
                      <input
                        required
                        maxLength={100}
                        value={editTeamForm.name}
                        onChange={(e) => setEditTeamForm((f) => ({ ...f, name: e.target.value }))}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4A3A3D] mb-1.5">สีประจำทีม</label>
                      <div className="flex flex-wrap items-center gap-2">
                        {TEAM_COLORS.map((color) => (
                          <button
                            key={color}
                            type="button"
                            aria-label={`เลือกสี ${color}`}
                            onClick={() => setEditTeamForm((f) => ({ ...f, colorCode: color }))}
                            className={`w-7 h-7 rounded-lg border-2 ${
                              editTeamForm.colorCode.toUpperCase() === color.toUpperCase()
                                ? 'border-[#221718] scale-110'
                                : color === '#FFFFFF'
                                  ? 'border-[#CBD5E1]'
                                  : 'border-transparent'
                            }`}
                            style={{ backgroundColor: color }}
                          />
                        ))}
                        <input
                          type="color"
                          value={editTeamForm.colorCode}
                          onChange={(e) => setEditTeamForm((f) => ({ ...f, colorCode: e.target.value }))}
                          aria-label="เลือกสีเพิ่มเติม"
                          className="w-8 h-8 rounded-lg border border-[#C8B7BA] cursor-pointer bg-[#F3ECEC] p-0.5"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingTeam(false)}
                        className="min-h-[38px] px-4 rounded-xl border border-[#C8B7BA] text-xs font-medium text-[#4A3A3D]"
                      >
                        ยกเลิก
                      </button>
                      <button
                        type="submit"
                        disabled={busy}
                        className="min-h-[38px] px-5 rounded-xl bg-[#94262E] hover:bg-[#762027] text-white text-xs font-semibold disabled:opacity-50"
                      >
                        บันทึก
                      </button>
                    </div>
                  </form>
                )}

                {/* Friendly 3-mode Add Athlete switcher */}
                <div className="pt-3 border-t border-[#D3C4C6] space-y-3">
                  <div className="grid grid-cols-3 p-1 bg-[#EAE0E1] border border-[#D3C4C6] rounded-xl gap-1">
                    <button
                      type="button"
                      aria-expanded={addMode === 'new'}
                      onClick={() => setAddMode((prev) => (prev === 'new' ? 'none' : 'new'))}
                      className={`min-h-[38px] px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        addMode === 'new'
                          ? 'bg-[#F3ECEC] text-[#762027] shadow-xs border border-[#D3C4C6]'
                          : 'text-[#544346] hover:text-[#221718]'
                      }`}
                    >
                      เพิ่มคนใหม่
                    </button>
                    <button
                      type="button"
                      aria-expanded={addMode === 'pick'}
                      onClick={() => setAddMode((prev) => (prev === 'pick' ? 'none' : 'pick'))}
                      className={`min-h-[38px] px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        addMode === 'pick'
                          ? 'bg-[#F3ECEC] text-[#762027] shadow-xs border border-[#D3C4C6]'
                          : 'text-[#544346] hover:text-[#221718]'
                      }`}
                    >
                      เลือกที่มีอยู่ ({matchingUnassigned.length})
                    </button>
                    <button
                      type="button"
                      aria-expanded={addMode === 'import'}
                      onClick={() => setAddMode((prev) => (prev === 'import' ? 'none' : 'import'))}
                      className={`min-h-[38px] px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        addMode === 'import'
                          ? 'bg-[#F3ECEC] text-[#762027] shadow-xs border border-[#D3C4C6]'
                          : 'text-[#544346] hover:text-[#221718]'
                      }`}
                    >
                      นำเข้าไฟล์
                    </button>
                  </div>

                  {/* Mode 1: One-step Create Athlete & Assign Straight into Selected Team */}
                  {addMode === 'new' && (
                    <form
                      className="space-y-2.5"
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!newAthleteForm.fullName.trim()) return;
                        void runAction(async () => {
                          await createAthleteAndAssignToTeam(uid, {
                            teamId: selectedTeam.id,
                            fullName: newAthleteForm.fullName,
                            studentId: newAthleteForm.studentId,
                            gender: newAthleteForm.gender,
                            department: selectedMeta.shortName,
                            jerseyNumber: newAthleteForm.jerseyNumber,
                            position: newAthleteForm.position,
                            sportId: newSelectedSport?.id || '',
                            sportName: newSelectedSport?.name || '',
                          });
                          setNewAthleteForm((f) => ({
                            ...f,
                            fullName: '',
                            jerseyNumber: '',
                            position: '',
                            customPosition: false,
                            studentId: '',
                          }));
                          await refreshData();
                        }, `เพิ่ม "${newAthleteForm.fullName.trim()}" เข้า${selectedMeta.shortName}เรียบร้อยแล้ว`);
                      }}
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-[1fr_92px_120px] gap-2">
                        <input
                          required
                          maxLength={150}
                          value={newAthleteForm.fullName}
                          onChange={(e) =>
                            setNewAthleteForm((f) => ({ ...f, fullName: e.target.value }))
                          }
                          placeholder={`ชื่อ-นามสกุล (${selectedMeta.shortName})`}
                          aria-label="ชื่อ-นามสกุล"
                          className={inputCls}
                        />
                        <input
                          maxLength={10}
                          value={newAthleteForm.jerseyNumber}
                          onChange={(e) =>
                            setNewAthleteForm((f) => ({ ...f, jerseyNumber: e.target.value }))
                          }
                          placeholder="เบอร์เสื้อ"
                          aria-label="เบอร์เสื้อ"
                          className={`${inputCls} font-mono tabular-nums`}
                        />
                        <div className="relative">
                          <select
                            value={newAthleteForm.gender}
                            onChange={(e) =>
                              setNewAthleteForm((f) => ({ ...f, gender: e.target.value as Gender }))
                            }
                            aria-label="เพศ"
                            className={`${inputCls} appearance-none pr-8`}
                          >
                            {(['MALE', 'FEMALE', 'OTHER'] as Gender[]).map((g) => (
                              <option key={g} value={g}>
                                {GENDER_LABELS[g]}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="w-4 h-4 text-[#5E2B31] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#5E2B31] mb-1">
                            กีฬา
                          </label>
                          <div className="relative">
                            <select
                              value={newAthleteForm.sportId}
                              onChange={(e) => {
                                const nextSportId = e.target.value;
                                const nextSport = sportById.get(nextSportId);
                                setNewAthleteForm((f) => {
                                  const keepPos =
                                    nextSport &&
                                    isPresetPositionForSport(
                                      nextSport.name,
                                      f.position,
                                      nextSport.scoreType,
                                    );
                                  return {
                                    ...f,
                                    sportId: nextSportId,
                                    position: keepPos ? f.position : '',
                                    customPosition: false,
                                  };
                                });
                              }}
                              aria-label="เลือกกีฬา"
                              className={`${inputCls} appearance-none pr-9`}
                            >
                              <option value="">เลือกกีฬา...</option>
                              {sports.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.name}
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="w-4 h-4 text-[#5E2B31] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-[#5E2B31] mb-1">
                            ตำแหน่ง
                            {newSelectedSport && (
                              <span className="ml-1 font-normal text-[#665256]">
                                ({newSelectedSport.name})
                              </span>
                            )}
                          </label>
                          {newAthleteForm.customPosition ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                maxLength={50}
                                value={newAthleteForm.position}
                                onChange={(e) =>
                                  setNewAthleteForm((f) => ({ ...f, position: e.target.value }))
                                }
                                placeholder="พิมพ์ตำแหน่งเอง..."
                                aria-label="ตำแหน่ง"
                                className={inputCls}
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setNewAthleteForm((f) => ({
                                    ...f,
                                    position: '',
                                    customPosition: false,
                                  }))
                                }
                                aria-label="กลับไปเลือกตำแหน่งจากรายการ"
                                className="min-h-[42px] px-2.5 rounded-xl border border-[#C8B7BA] text-[#544346] hover:bg-[#EAE0E1] shrink-0"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <div className="relative">
                              <select
                                value={newAthleteForm.position}
                                disabled={!newSelectedSport}
                                onChange={(e) => {
                                  if (e.target.value === CUSTOM_POSITION_VALUE) {
                                    setNewAthleteForm((f) => ({
                                      ...f,
                                      position: '',
                                      customPosition: true,
                                    }));
                                  } else {
                                    setNewAthleteForm((f) => ({
                                      ...f,
                                      position: e.target.value,
                                    }));
                                  }
                                }}
                                aria-label="เลือกตำแหน่ง"
                                className={`${inputCls} appearance-none pr-9 disabled:opacity-60 disabled:cursor-not-allowed`}
                              >
                                <option value="">
                                  {newSelectedSport ? 'เลือกตำแหน่ง...' : 'เลือกกีฬาก่อน...'}
                                </option>
                                {newSportPositions.map((pos) => (
                                  <option key={pos} value={pos}>
                                    {pos}
                                  </option>
                                ))}
                                {newSelectedSport && (
                                  <option value={CUSTOM_POSITION_VALUE}>+ ระบุตำแหน่งเอง...</option>
                                )}
                              </select>
                              <ChevronDown className="w-4 h-4 text-[#5E2B31] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2 items-center">
                        <input
                          maxLength={50}
                          value={newAthleteForm.studentId}
                          onChange={(e) =>
                            setNewAthleteForm((f) => ({ ...f, studentId: e.target.value }))
                          }
                          placeholder="รหัสนักศึกษา (ไม่บังคับ)"
                          aria-label="รหัสนักศึกษา"
                          className={`${inputCls} font-mono tabular-nums`}
                        />
                        <button
                          type="submit"
                          disabled={busy || !newAthleteForm.fullName.trim()}
                          className="min-h-[42px] px-5 rounded-xl bg-[#94262E] hover:bg-[#762027] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-50 cursor-pointer"
                        >
                          <UserPlus className="w-4 h-4" />
                          เพิ่มเข้าทีม
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Mode 2: Pick strictly matching unassigned athletes from this faculty/team */}
                  {addMode === 'pick' && (
                    <div className="space-y-2">
                      {matchingUnassigned.length === 0 ? (
                        <p className="text-xs text-[#544346] bg-[#E8DFDF] border border-[#D3C4C6] rounded-xl p-4 text-center">
                          ไม่มีรายชื่อนักกีฬาใน &ldquo;{selectedMeta.shortName}&rdquo; ที่รอจัดเข้าทีมเพิ่ม
                        </p>
                      ) : (
                        <div className="border border-[#D3C4C6] rounded-xl divide-y divide-[#DED3D4] max-h-72 overflow-y-auto">
                          {matchingUnassigned.map((a) => {
                            const rowSport = sportById.get(pickSportId[a.id] || '') ?? null;
                            const rowPositions = rowSport
                              ? getPositionsForSport(rowSport.name, rowSport.scoreType)
                              : [];
                            return (
                              <div
                                key={a.id}
                                className="p-3 flex flex-col gap-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="text-sm font-semibold text-[#221718] truncate">
                                      {a.fullName}
                                    </div>
                                    <div className="text-xs text-[#544346] truncate">
                                      {a.studentId ? (
                                        <span className="font-mono tabular-nums mr-1.5">{a.studentId}</span>
                                      ) : null}
                                      {a.department || GENDER_LABELS[a.gender]}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      void runAction(async () => {
                                        await addAthleteToTeam(uid, {
                                          teamId: selectedTeam.id,
                                          athleteId: a.id,
                                          athleteName: a.fullName,
                                          jerseyNumber: pickJersey[a.id] || '',
                                          position: pickPosition[a.id] || '',
                                          sportId: rowSport?.id || '',
                                          sportName: rowSport?.name || '',
                                        });
                                        await refreshData();
                                      }, `เพิ่ม ${a.fullName} เข้า${selectedMeta.shortName}แล้ว`)
                                    }
                                    className="min-h-[36px] px-3 rounded-lg bg-[#94262E] hover:bg-[#762027] text-white text-xs font-semibold whitespace-nowrap disabled:opacity-50 shrink-0 cursor-pointer"
                                  >
                                    + เพิ่ม
                                  </button>
                                </div>
                                <div className="grid grid-cols-[72px_1fr_1fr] gap-1.5">
                                  <input
                                    maxLength={10}
                                    value={pickJersey[a.id] || ''}
                                    onChange={(e) =>
                                      setPickJersey((prev) => ({ ...prev, [a.id]: e.target.value }))
                                    }
                                    placeholder="เบอร์"
                                    aria-label={`เบอร์เสื้อ ${a.fullName}`}
                                    className="min-h-[36px] px-2 rounded-lg border border-[#C8B7BA] bg-[#F3ECEC] text-xs font-mono text-[#221718]"
                                  />
                                  <div className="relative">
                                    <select
                                      value={pickSportId[a.id] || ''}
                                      onChange={(e) => {
                                        const nextId = e.target.value;
                                        setPickSportId((prev) => ({ ...prev, [a.id]: nextId }));
                                        setPickPosition((prev) => ({ ...prev, [a.id]: '' }));
                                      }}
                                      aria-label={`กีฬา ${a.fullName}`}
                                      className="w-full min-h-[36px] pl-2 pr-6 rounded-lg border border-[#C8B7BA] bg-[#F3ECEC] text-xs text-[#221718] appearance-none"
                                    >
                                      <option value="">เลือกกีฬา...</option>
                                      {sports.map((s) => (
                                        <option key={s.id} value={s.id}>
                                          {s.name}
                                        </option>
                                      ))}
                                    </select>
                                    <ChevronDown className="w-3.5 h-3.5 text-[#5E2B31] absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                  </div>
                                  <div className="relative">
                                    <select
                                      value={pickPosition[a.id] || ''}
                                      disabled={!rowSport}
                                      onChange={(e) =>
                                        setPickPosition((prev) => ({
                                          ...prev,
                                          [a.id]: e.target.value,
                                        }))
                                      }
                                      aria-label={`ตำแหน่ง ${a.fullName}`}
                                      className="w-full min-h-[36px] pl-2 pr-6 rounded-lg border border-[#C8B7BA] bg-[#F3ECEC] text-xs text-[#221718] appearance-none disabled:opacity-60"
                                    >
                                      <option value="">
                                        {rowSport ? 'ตำแหน่ง...' : 'เลือกกีฬาก่อน'}
                                      </option>
                                      {rowPositions.map((pos) => (
                                        <option key={pos} value={pos}>
                                          {pos}
                                        </option>
                                      ))}
                                    </select>
                                    <ChevronDown className="w-3.5 h-3.5 text-[#5E2B31] absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Mode 3: Bulk Import directly targeting the selected team */}
                  {addMode === 'import' && (
                    <BulkImportPanel
                      mode="athletes"
                      uid={uid}
                      competitions={competitions}
                      teams={teams}
                      sports={sports}
                      existingAthletes={athletes}
                      existingMemberships={allMemberships}
                      defaultTeamId={selectedTeam.id}
                      onClose={() => setAddMode('none')}
                      onImported={async (msg) => {
                        setAddMode('none');
                        await refreshData();
                        onNotice({ type: 'ok', text: msg });
                      }}
                    />
                  )}
                </div>
              </div>

              {/* Current Roster of ONLY the Selected Team */}
              <TeamRosterSection
                busy={busy}
                isAdmin={isAdmin}
                selectedMeta={selectedMeta}
                currentRoster={currentRoster}
                visibleRoster={visibleRoster}
                allMemberships={allMemberships}
                sports={sports}
                sportById={sportById}
                athleteById={athleteById}
                rosterSportCounts={rosterSportCounts}
                rosterPositionOptions={rosterPositionOptions}
                selectedFilterSport={selectedFilterSport}
                loadingRoster={loadingRoster}
                hasActiveRosterFilter={hasActiveRosterFilter}
                activeRosterFilterCount={activeRosterFilterCount}
                memberSearch={memberSearch}
                setMemberSearch={setMemberSearch}
                memberSportFilter={memberSportFilter}
                setMemberSportFilter={setMemberSportFilter}
                memberGenderFilter={memberGenderFilter}
                setMemberGenderFilter={setMemberGenderFilter}
                memberPositionFilter={memberPositionFilter}
                setMemberPositionFilter={setMemberPositionFilter}
                showRosterFilters={showRosterFilters}
                setShowRosterFilters={setShowRosterFilters}
                batchSportId={batchSportId}
                setBatchSportId={setBatchSportId}
                editingMemberId={editingMemberId}
                setEditingMemberId={setEditingMemberId}
                editMemberForm={editMemberForm}
                setEditMemberForm={setEditMemberForm}
                editSelectedSport={editSelectedSport}
                editSportPositions={editSportPositions}
                runAction={runAction}
                refreshData={refreshData}
              />
          </div>
        )
      )}
    </div>
  );
}
