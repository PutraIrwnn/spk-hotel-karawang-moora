import { Fragment, useEffect, useMemo, useState, type FormEvent } from 'react';
import { CalendarPlus, CalendarRange, Lock, Save, Trash2 } from 'lucide-react';
import { computeMoora, formatDecimal4, resolveHotelsForPeriod } from '@shared/moora.ts';
import { calculateFacilityIndex, FACILITY_CATALOG } from '@shared/rubric.ts';
import type {
  CriterionWeight,
  EvaluationPeriod,
  FacilityKey,
  HotelRecord,
  PeriodHotelSnapshot,
  PeriodSourceKind,
} from '@shared/types.ts';
import {
  ApiClientError,
  createAdminPeriod,
  deleteAdminPeriod,
  updateAdminPeriodSnapshots,
} from '../lib/api.ts';
import { formatSourceKindLabel, getSourceKindBadgeClass } from './MonthlyFluctuationPanel.tsx';

interface AdminPeriodsPanelProps {
  hotels: readonly HotelRecord[];
  periods: readonly EvaluationPeriod[];
  activeWeights: readonly CriterionWeight[];
  onPeriodsChanged: () => Promise<void>;
  onFeedback: (msg: { type: 'ok' | 'err'; text: string }) => void;
  onAuthExpired: () => void;
}

function suggestNextMonthKey(periods: readonly EvaluationPeriod[]): string {
  const latest = [...periods]
    .map((p) => p.periodKey)
    .sort((a, b) => a.localeCompare(b))
    .pop();
  if (!latest) return '2027-02';
  const match = /^(\d{4})-(\d{2})$/.exec(latest);
  if (!match) return '2027-02';
  let year = Number(match[1]);
  let month = Number(match[2]) + 1;
  if (month > 12) {
    month = 1;
    year += 1;
  }
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function AdminPeriodsPanel({
  hotels,
  periods,
  activeWeights,
  onPeriodsChanged,
  onFeedback,
  onAuthExpired,
}: AdminPeriodsPanelProps) {
  const [selectedKey, setSelectedKey] = useState<string>(() => {
    const firstNonBaseline = periods.find((p) => p.periodKey !== '2026-11');
    return firstNonBaseline?.periodKey ?? periods[0]?.periodKey ?? '2026-11';
  });

  useEffect(() => {
    if (periods.length > 0 && !periods.some((p) => p.periodKey === selectedKey)) {
      setSelectedKey(periods[periods.length - 1]!.periodKey);
    }
  }, [periods, selectedKey]);

  const activePeriod = useMemo(
    () => periods.find((p) => p.periodKey === selectedKey) ?? periods[0] ?? null,
    [periods, selectedKey],
  );

  // Create new month form state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newKey, setNewKey] = useState(() => suggestNextMonthKey(periods));
  const [newLabel, setNewLabel] = useState('');
  const [newKind, setNewKind] = useState<'observed' | 'simulation'>('observed');
  const [newNotes, setNewNotes] = useState('');
  const [copyFromKey, setCopyFromKey] = useState(() => periods[periods.length - 1]?.periodKey ?? '2026-11');
  const [creating, setCreating] = useState(false);

  // Draft editor state for selected period
  const [draftLabel, setDraftLabel] = useState('');
  const [draftKind, setDraftKind] = useState<PeriodSourceKind>('simulation');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftSnapshots, setDraftSnapshots] = useState<PeriodHotelSnapshot[]>([]);
  const [expandedFacCode, setExpandedFacCode] = useState<string | null>(null);
  const [savingSnapshots, setSavingSnapshots] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!activePeriod) return;
    setDraftLabel(activePeriod.label);
    setDraftKind(activePeriod.sourceKind);
    setDraftNotes(activePeriod.notes);
    const snapMap = new Map(activePeriod.snapshots.map((s) => [s.hotelCode, s]));
    const fullSnapshots: PeriodHotelSnapshot[] = hotels.map((h) => {
      const existing = snapMap.get(h.code);
      return {
        periodKey: activePeriod.periodKey,
        hotelCode: h.code,
        roomRateIdr: existing?.roomRateIdr ?? h.roomRateIdr,
        reviewRating: existing?.reviewRating ?? h.reviewRating,
        starClass: existing?.starClass ?? h.starClass,
        facilities: [...(existing?.facilities ?? h.facilities)],
      };
    });
    setDraftSnapshots(fullSnapshots);
    setConfirmDelete(false);
    setExpandedFacCode(null);
  }, [activePeriod, hotels]);

  const isLockedBaseline = activePeriod?.periodKey === '2026-11';

  // Live MOORA preview for the current draft snapshots
  const livePreview = useMemo(() => {
    if (!activePeriod || hotels.length === 0) return null;
    const previewPeriod: EvaluationPeriod = {
      ...activePeriod,
      snapshots: draftSnapshots,
    };
    const resolved = resolveHotelsForPeriod(hotels, previewPeriod);
    return computeMoora(resolved, activeWeights);
  }, [activePeriod, hotels, draftSnapshots, activeWeights]);

  const previewRankByCode = useMemo(() => {
    const map = new Map<string, { rank: number; yi: number }>();
    if (livePreview) {
      for (const r of livePreview.results) {
        map.set(r.hotel.code, { rank: r.rank, yi: r.yi });
      }
    }
    return map;
  }, [livePreview]);

  const handleApiError = (err: unknown, fallbackText: string) => {
    if (err instanceof ApiClientError) {
      if (err.status === 401) {
        onAuthExpired();
        return;
      }
      onFeedback({ type: 'err', text: err.message });
      return;
    }
    onFeedback({ type: 'err', text: err instanceof Error ? err.message : fallbackText });
  };

  const handleCreatePeriod = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const created = await createAdminPeriod({
        periodKey: newKey.trim(),
        label: newLabel.trim() || `Periode ${newKey.trim()}`,
        sourceKind: newKind,
        notes: newNotes.trim(),
        copyFromPeriodKey: copyFromKey || undefined,
      });
      await onPeriodsChanged();
      setSelectedKey(created.periodKey);
      setShowCreateForm(false);
      setNewLabel('');
      setNewNotes('');
      setNewKey(suggestNextMonthKey([...periods, created]));
      onFeedback({
        type: 'ok',
        text: `Periode bulanan ${created.periodKey} berhasil dibuat dan siap disesuaikan.`,
      });
    } catch (err) {
      handleApiError(err, 'Gagal membuat periode bulan baru.');
    } finally {
      setCreating(false);
    }
  };

  const handleSaveSnapshots = async (e: FormEvent) => {
    e.preventDefault();
    if (!activePeriod || isLockedBaseline) return;
    setSavingSnapshots(true);
    try {
      await updateAdminPeriodSnapshots(activePeriod.periodKey, {
        label: draftLabel.trim(),
        sourceKind: draftKind,
        notes: draftNotes.trim(),
        snapshots: draftSnapshots.map((s) => ({
          hotelCode: s.hotelCode,
          roomRateIdr: Math.max(10_000, Math.round(Number(s.roomRateIdr) || 100_000)),
          reviewRating: Math.min(5, Math.max(1, Number(s.reviewRating) || 4.0)),
          starClass: Math.min(5, Math.max(1, Math.round(Number(s.starClass) || 3))),
          facilities: s.facilities,
        })),
      });
      await onPeriodsChanged();
      const top = livePreview?.results[0];
      onFeedback({
        type: 'ok',
        text: `Snapshot bulan ${activePeriod.periodKey} disimpan${top ? ` (Peringkat #1: ${top.hotel.code} ${top.hotel.name})` : ''}.`,
      });
    } catch (err) {
      handleApiError(err, 'Gagal menyimpan data bulanan.');
    } finally {
      setSavingSnapshots(false);
    }
  };

  const handleDeletePeriod = async () => {
    if (!activePeriod || isLockedBaseline) return;
    setDeleting(true);
    try {
      await deleteAdminPeriod(activePeriod.periodKey);
      await onPeriodsChanged();
      setConfirmDelete(false);
      onFeedback({
        type: 'ok',
        text: `Periode ${activePeriod.periodKey} berhasil dihapus.`,
      });
    } catch (err) {
      handleApiError(err, 'Gagal menghapus periode.');
    } finally {
      setDeleting(false);
    }
  };

  const updateSnapshotField = <K extends keyof PeriodHotelSnapshot>(
    hotelCode: string,
    field: K,
    value: PeriodHotelSnapshot[K],
  ) => {
    setDraftSnapshots((prev) =>
      prev.map((s) => (s.hotelCode === hotelCode ? { ...s, [field]: value } : s)),
    );
  };

  const toggleSnapshotFacility = (hotelCode: string, facKey: FacilityKey) => {
    setDraftSnapshots((prev) =>
      prev.map((s) => {
        if (s.hotelCode !== hotelCode) return s;
        const exists = s.facilities.includes(facKey);
        return {
          ...s,
          facilities: exists
            ? s.facilities.filter((f) => f !== facKey)
            : [...s.facilities, facKey],
        };
      }),
    );
  };

  const hotelNameByCode = useMemo(
    () => new Map(hotels.map((h) => [h.code, h.name])),
    [hotels],
  );

  return (
    <section className="ledger-section overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--surface-muted)]/45 px-5 py-4">
        <div className="flex items-start gap-2.5">
          <CalendarRange className="mt-0.5 h-5 w-5 shrink-0 text-[var(--brand-pine)]" aria-hidden="true" />
          <div>
            <h2 className="font-display text-base font-semibold text-[var(--ink-primary)]">
              Kelola Periode &amp; Fluktuasi Bulanan ({periods.length} Periode)
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Perbarui tarif, rating, bintang, atau fasilitas hotel per bulan untuk mensimulasikan atau mencatat pergeseran peringkat MOORA antar-bulan.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setNewKey(suggestNextMonthKey(periods));
            setCopyFromKey(periods[periods.length - 1]?.periodKey ?? '2026-11');
            setShowCreateForm((v) => !v);
          }}
          className="min-h-11 inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-pine)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-pine-hover)]"
        >
          <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
          {showCreateForm ? 'Tutup Form Bulan Baru' : 'Tambah Periode Bulan Baru'}
        </button>
      </div>

      {/* Create New Period Drawer */}
      {showCreateForm && (
        <form
          onSubmit={handleCreatePeriod}
          className="border-b border-[var(--border-hairline)] bg-[var(--brand-pine-soft)]/35 p-5 space-y-3 text-xs"
        >
          <h3 className="font-display text-sm font-semibold text-[var(--ink-primary)]">
            Buat Snapshot Periode Bulan Baru
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="new-period-key" className="block font-semibold text-[var(--ink-secondary)]">
                Kode Bulan (YYYY-MM)
              </label>
              <input
                id="new-period-key"
                type="text"
                required
                pattern="\d{4}-(0[1-9]|1[0-2])"
                placeholder="2027-02"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                className="num-tabular min-h-11 mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-paper)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              />
            </div>

            <div>
              <label htmlFor="new-period-label" className="block font-semibold text-[var(--ink-secondary)]">
                Label Periode
              </label>
              <input
                id="new-period-label"
                type="text"
                required
                placeholder="Februari 2027 (Observasi Lapangan)"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                className="min-h-11 mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-paper)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              />
            </div>

            <div>
              <label htmlFor="new-period-kind" className="block font-semibold text-[var(--ink-secondary)]">
                Jenis Data
              </label>
              <select
                id="new-period-kind"
                value={newKind}
                onChange={(e) => setNewKind(e.target.value as 'observed' | 'simulation')}
                className="min-h-11 mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-paper)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              >
                <option value="observed">Data Observasi Baru</option>
                <option value="simulation">Skenario Simulasi</option>
              </select>
            </div>

            <div>
              <label htmlFor="new-period-copy" className="block font-semibold text-[var(--ink-secondary)]">
                Salin Nilai Awal Dari
              </label>
              <select
                id="new-period-copy"
                value={copyFromKey}
                onChange={(e) => setCopyFromKey(e.target.value)}
                className="min-h-11 mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-paper)] px-3 py-2 text-sm text-[var(--ink-primary)]"
              >
                {periods.map((p) => (
                  <option key={p.periodKey} value={p.periodKey}>
                    {p.periodKey} ({formatSourceKindLabel(p.sourceKind)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="new-period-notes" className="block font-semibold text-[var(--ink-secondary)]">
              Catatan Kondisi Pasar / Perubahan Bulan Ini
            </label>
            <input
              id="new-period-notes"
              type="text"
              placeholder="Contoh: Penyesuaian tarif akhir pekan dan promo korporat Februari."
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              className="min-h-11 mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-paper)] px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={creating}
              className="min-h-11 inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-pine)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-pine-hover)] disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              {creating ? 'Membuat...' : 'Buat Periode Bulan Ini'}
            </button>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="min-h-11 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-paper)] px-3.5 py-2 text-xs font-medium text-[var(--ink-secondary)]"
            >
              Batal
            </button>
          </div>
        </form>
      )}

      {/* Period selector tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-5 py-3">
        {periods.map((period) => {
          const active = period.periodKey === activePeriod?.periodKey;
          return (
            <button
              key={period.periodKey}
              type="button"
              onClick={() => setSelectedKey(period.periodKey)}
              className={`min-h-11 inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--surface-paper)]'
                  : 'border-[var(--border-strong)] bg-[var(--surface-paper)] text-[var(--ink-primary)] hover:bg-[var(--surface-muted)]'
              }`}
            >
              <span className="num-tabular font-bold">{period.periodKey}</span>
              <span
                className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                  active
                    ? 'border-[#5E8C79] bg-[#123B2B] text-[#F7ECCF]'
                    : getSourceKindBadgeClass(period.sourceKind)
                }`}
              >
                {formatSourceKindLabel(period.sourceKind)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Period Snapshot Editor + Live Rank Preview */}
      {activePeriod && (
        <form onSubmit={handleSaveSnapshots} className="p-5 space-y-4">
          {isLockedBaseline && (
            <div className="flex items-start gap-2 rounded-md border border-[var(--brand-pine-border)] bg-[var(--brand-pine-soft)]/70 px-4 py-3 text-xs text-[var(--brand-pine)]">
              <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-bold">Periode Baseline Artikel (Terkunci)</p>
                <p className="mt-0.5 text-[var(--ink-primary)]">
                  Periode 2026-11 menjaga keaslian data artikel penelitian Kelompok 4 SI24A. Pilih periode lain (misalnya 2026-12 atau 2027-01) atau tambah bulan baru di atas untuk mengubah angka fluktuasi bulanan.
                </p>
              </div>
            </div>
          )}

          {/* Live Winner Banner for this month's draft */}
          {livePreview && livePreview.results[0] && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-canvas)] px-4 py-2.5 text-xs">
              <div>
                <span className="font-semibold text-[var(--ink-secondary)]">
                  Pratinjau Pemenang Bulan {activePeriod.periodKey}:{' '}
                </span>
                <strong className="font-display text-sm text-[var(--brand-pine)]">
                  #1 {livePreview.results[0].hotel.code} · {livePreview.results[0].hotel.name}
                </strong>
              </div>
              <span className="num-tabular font-bold text-[var(--brand-pine)]">
                Skor Y<sub>i</sub>: {livePreview.results[0].yi > 0 ? '+' : ''}
                {formatDecimal4(livePreview.results[0].yi)}
              </span>
            </div>
          )}

          {!isLockedBaseline && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
              <div>
                <label htmlFor="edit-period-label" className="block font-semibold text-[var(--ink-secondary)]">
                  Label Periode
                </label>
                <input
                  id="edit-period-label"
                  type="text"
                  required
                  value={draftLabel}
                  onChange={(e) => setDraftLabel(e.target.value)}
                  className="min-h-11 mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                />
              </div>
              <div>
                <label htmlFor="edit-period-kind" className="block font-semibold text-[var(--ink-secondary)]">
                  Jenis Sumber
                </label>
                <select
                  id="edit-period-kind"
                  value={draftKind}
                  onChange={(e) => setDraftKind(e.target.value as PeriodSourceKind)}
                  className="min-h-11 mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                >
                  <option value="simulation">Skenario Simulasi</option>
                  <option value="observed">Data Observasi</option>
                </select>
              </div>
              <div>
                <label htmlFor="edit-period-notes" className="block font-semibold text-[var(--ink-secondary)]">
                  Catatan Bulan
                </label>
                <input
                  id="edit-period-notes"
                  type="text"
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  className="min-h-11 mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                />
              </div>
            </div>
          )}

          <div className="overflow-x-auto rounded-md border border-[var(--border-hairline)]">
            <table className="w-full min-w-[740px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b-2 border-[var(--ink-primary)] bg-[var(--surface-muted)]/60 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
                  <th className="px-3 py-2.5">Hotel</th>
                  <th className="px-3 py-2.5">C1 · Tarif (Rp)</th>
                  <th className="px-3 py-2.5">C3 · Rating</th>
                  <th className="px-3 py-2.5">C5 · Bintang</th>
                  <th className="px-3 py-2.5">C4 · Fasilitas</th>
                  <th className="px-3 py-2.5 text-right">Pratinjau Rank &amp; Y<sub>i</sub></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {draftSnapshots.map((snap) => {
                  const preview = previewRankByCode.get(snap.hotelCode);
                  const facIndex = calculateFacilityIndex(snap.facilities);
                  const isFacOpen = expandedFacCode === snap.hotelCode;
                  return (
                    <Fragment key={snap.hotelCode}>
                      <tr className="bg-[var(--surface-paper)]">
                        <td className="px-3 py-2.5">
                          <span className="num-tabular mr-1.5 rounded bg-[var(--surface-muted)] px-1.5 py-0.5 font-bold text-[var(--ink-primary)]">
                            {snap.hotelCode}
                          </span>
                          <span className="font-semibold text-[var(--ink-primary)]">
                            {hotelNameByCode.get(snap.hotelCode) ?? snap.hotelCode}
                          </span>
                        </td>

                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={10000}
                            step={5000}
                            disabled={isLockedBaseline}
                            aria-label={`Tarif ${snap.hotelCode}`}
                            value={snap.roomRateIdr}
                            onChange={(e) =>
                              updateSnapshotField(
                                snap.hotelCode,
                                'roomRateIdr',
                                Math.max(0, Math.round(Number(e.target.value) || 0)),
                              )
                            }
                            className="num-tabular min-h-11 w-32 rounded border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)] disabled:opacity-65"
                          />
                        </td>

                        <td className="px-3 py-2">
                          <input
                            type="number"
                            min={1}
                            max={5}
                            step={0.1}
                            disabled={isLockedBaseline}
                            aria-label={`Rating ${snap.hotelCode}`}
                            value={snap.reviewRating}
                            onChange={(e) =>
                              updateSnapshotField(
                                snap.hotelCode,
                                'reviewRating',
                                Number(e.target.value) || 1,
                              )
                            }
                            className="num-tabular min-h-11 w-20 rounded border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)] disabled:opacity-65"
                          />
                        </td>

                        <td className="px-3 py-2">
                          <select
                            disabled={isLockedBaseline}
                            aria-label={`Bintang ${snap.hotelCode}`}
                            value={snap.starClass}
                            onChange={(e) =>
                              updateSnapshotField(
                                snap.hotelCode,
                                'starClass',
                                Number(e.target.value) || 3,
                              )
                            }
                            className="min-h-11 rounded border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-2 py-1.5 text-xs font-semibold text-[var(--ink-primary)] disabled:opacity-65"
                          >
                            {[1, 2, 3, 4, 5].map((s) => (
                              <option key={s} value={s}>
                                {s} Bintang
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="px-3 py-2">
                          <button
                            type="button"
                            disabled={isLockedBaseline}
                            onClick={() =>
                              setExpandedFacCode((cur) =>
                                cur === snap.hotelCode ? null : snap.hotelCode,
                              )
                            }
                            className="num-tabular min-h-11 rounded border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--brand-pine)] disabled:cursor-not-allowed disabled:opacity-65"
                          >
                            {snap.facilities.length}/8 ({facIndex} poin)
                          </button>
                        </td>

                        <td className="num-tabular px-3 py-2.5 text-right">
                          {preview ? (
                            <span
                              className={`font-bold ${
                                preview.rank === 1
                                  ? 'text-[var(--brand-pine)]'
                                  : preview.yi < 0
                                    ? 'text-[var(--cost-terracotta)]'
                                    : 'text-[var(--ink-primary)]'
                              }`}
                            >
                              #{preview.rank} ({preview.yi > 0 ? '+' : ''}
                              {formatDecimal4(preview.yi)})
                            </span>
                          ) : (
                            '-'
                          )}
                        </td>
                      </tr>

                      {isFacOpen && !isLockedBaseline && (
                        <tr className="bg-[var(--surface-canvas)]">
                          <td colSpan={6} className="px-4 py-3">
                            <div className="mb-1.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
                              Fasilitas {snap.hotelCode} pada bulan {activePeriod.periodKey}:
                            </div>
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                              {FACILITY_CATALOG.map((fac) => {
                                const checked = snap.facilities.includes(fac.key);
                                return (
                                  <label
                                    key={fac.key}
                                    className={`min-h-11 flex items-center gap-2 rounded border px-2.5 py-1.5 text-[11px] ${
                                      checked
                                        ? 'border-[var(--brand-pine)] bg-[var(--brand-pine-soft)] font-semibold text-[var(--ink-primary)]'
                                        : 'border-[var(--border-hairline)] bg-[var(--surface-paper)] text-[var(--ink-secondary)]'
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() =>
                                        toggleSnapshotFacility(snap.hotelCode, fac.key)
                                      }
                                      className="h-4 w-4 accent-[var(--brand-pine)]"
                                    />
                                    <span>
                                      {fac.label} (+{fac.points})
                                    </span>
                                  </label>
                                );
                              })}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {!isLockedBaseline && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div>
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="min-h-11 inline-flex items-center gap-1.5 rounded-lg border border-[var(--cost-terracotta-border)] bg-[var(--surface-canvas)] px-3.5 py-2 text-xs font-semibold text-[var(--cost-terracotta)] hover:bg-[var(--cost-terracotta-soft)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Hapus Periode {activePeriod.periodKey}
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[var(--cost-terracotta)]">
                      Hapus permanen periode {activePeriod.periodKey}?
                    </span>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => void handleDeletePeriod()}
                      className="min-h-11 rounded-lg bg-[var(--cost-terracotta)] px-3 py-2 text-xs font-semibold text-white"
                    >
                      {deleting ? 'Menghapus...' : 'Ya, Hapus'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="min-h-11 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-paper)] px-3 py-2 text-xs font-medium text-[var(--ink-secondary)]"
                    >
                      Batal
                    </button>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={savingSnapshots}
                className="min-h-11 inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-pine)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-pine-hover)] disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                {savingSnapshots
                  ? 'Menyimpan...'
                  : `Simpan Snapshot Bulan ${activePeriod.periodKey}`}
              </button>
            </div>
          )}
        </form>
      )}
    </section>
  );
}
