import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarRange,
  CheckCircle2,
  LogOut,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Sliders,
  Trash2,
} from 'lucide-react';
import { formatRupiah } from '@shared/moora.ts';
import {
  calculateFacilityIndex,
  convertHotelToMatrixRow,
  CRITERIA_DEFINITIONS,
  FACILITY_CATALOG,
  KARAWANG_VALIDATION_BOUNDS,
  projectKarawangCoordToSvg,
} from '@shared/rubric.ts';
import type {
  CriterionCode,
  FacilityKey,
  HotelInput,
  HotelRecord,
  RevisionMeta,
  TollGateName,
} from '@shared/types.ts';
import { hotelInputSchema } from '@shared/validation.ts';
import { AdminPeriodsPanel } from '../components/AdminPeriodsPanel.tsx';
import { SlideOverDrawer } from '../components/ui/SlideOverDrawer.tsx';
import { useAppState } from '../context/AppStateContext.tsx';
import {
  ApiClientError,
  createHotel,
  deleteHotel,
  fetchAdminRevisions,
  loginAdmin,
  logoutAdmin,
  resetAdminBaseline,
  updateAdminWeights,
  updateHotel,
} from '../lib/api.ts';

type AdminTab = 'catalog' | 'weights' | 'periods';

interface HotelFormState {
  name: string;
  paperAlias: string;
  area: string;
  address: string;
  roomRateIdr: string;
  tollDistanceKm: string;
  nearestTollGate: TollGateName;
  reviewRating: string;
  starClass: string;
  latitude: string;
  longitude: string;
  facilities: FacilityKey[];
  dataObservedAt: string;
}

function emptyHotelForm(): HotelFormState {
  return {
    name: '',
    paperAlias: '',
    area: 'Telukjambe Timur',
    address: '',
    roomRateIdr: '550000',
    tollDistanceKm: '2.5',
    nearestTollGate: 'GT Karawang Barat',
    reviewRating: '4.3',
    starClass: '3',
    latitude: '-6.332',
    longitude: '107.295',
    facilities: ['restoran_sarapan', 'wifi_cepat', 'parkir'],
    dataObservedAt: new Date().toISOString().slice(0, 7),
  };
}

function hotelToFormState(h: HotelRecord): HotelFormState {
  return {
    name: h.name,
    paperAlias: h.paperAlias ?? '',
    area: h.area,
    address: h.address,
    roomRateIdr: String(h.roomRateIdr),
    tollDistanceKm: String(h.tollDistanceKm),
    nearestTollGate: h.nearestTollGate,
    reviewRating: String(h.reviewRating),
    starClass: String(h.starClass),
    latitude: String(h.latitude),
    longitude: String(h.longitude),
    facilities: [...h.facilities],
    dataObservedAt: h.dataObservedAt,
  };
}

export function AdminPage() {
  const {
    bootstrap,
    adminSession,
    setAdminSession,
    refreshBootstrap,
    refreshAdminSession,
  } = useAppState();

  const [activeTab, setActiveTab] = useState<AdminTab>('catalog');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [revisions, setRevisions] = useState<RevisionMeta[]>([]);

  const [editingHotelId, setEditingHotelId] = useState<number | null>(null);
  const [editingOriginalCoords, setEditingOriginalCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [form, setForm] = useState<HotelFormState>(emptyHotelForm);
  const [formErrorDetails, setFormErrorDetails] = useState<Record<
    string,
    string[]
  > | null>(null);
  const [savingHotel, setSavingHotel] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [confirmResetBaseline, setConfirmResetBaseline] = useState(false);
  const [resetting, setResetting] = useState(false);

  const [weightsDraft, setWeightsDraft] = useState<Record<CriterionCode, number>>({
    C1: 25,
    C2: 20,
    C3: 15,
    C4: 25,
    C5: 15,
  });
  const [savingWeights, setSavingWeights] = useState(false);

  const loadRevisions = useCallback(async () => {
    if (!adminSession.authenticated) return;
    try {
      const res = await fetchAdminRevisions();
      setRevisions(res.revisions);
    } catch {
      // Keep prior revisions rendered if polling fails transiently.
    }
  }, [adminSession.authenticated]);

  useEffect(() => {
    void loadRevisions();
  }, [loadRevisions]);

  useEffect(() => {
    if (!bootstrap) return;
    const map: Record<CriterionCode, number> = {
      C1: 25,
      C2: 20,
      C3: 15,
      C4: 25,
      C5: 15,
    };
    for (const w of bootstrap.activeWeights) {
      map[w.code] = w.weightPct;
    }
    setWeightsDraft(map);
  }, [bootstrap]);

  const handleApiError = (err: unknown, fallbackText: string) => {
    if (err instanceof ApiClientError) {
      if (err.status === 401) {
        void refreshAdminSession();
        setFeedback({
          type: 'err',
          text: 'Sesi admin telah berakhir. Silakan login kembali.',
        });
        return;
      }
      setFormErrorDetails(err.details ?? null);
      setFeedback({ type: 'err', text: err.message });
      return;
    }
    setFeedback({
      type: 'err',
      text: err instanceof Error ? err.message : fallbackText,
    });
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const session = await loginAdmin(username.trim(), password);
      setAdminSession({ ...session, showDemoHint: adminSession.showDemoHint });
      setPassword('');
      setFeedback({
        type: 'ok',
        text: `Berhasil masuk sebagai ${session.username ?? 'admin'}.`,
      });
      void loadRevisions();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal login admin.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logoutAdmin();
    } finally {
      setAdminSession({
        authenticated: false,
        showDemoHint: adminSession.showDemoHint,
      });
      setFeedback(null);
      setRevisions([]);
      setDrawerOpen(false);
    }
  };

  const openCreateDrawer = () => {
    setEditingHotelId(null);
    setEditingOriginalCoords(null);
    setForm(emptyHotelForm());
    setFormErrorDetails(null);
    setConfirmDeleteId(null);
    setDrawerOpen(true);
  };

  const startEditHotel = (hotel: HotelRecord) => {
    setEditingHotelId(hotel.id);
    setEditingOriginalCoords({ lat: hotel.latitude, lng: hotel.longitude });
    setForm(hotelToFormState(hotel));
    setFormErrorDetails(null);
    setConfirmDeleteId(null);
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setEditingHotelId(null);
    setEditingOriginalCoords(null);
    setFormErrorDetails(null);
  };

  const toggleFacility = (key: FacilityKey) => {
    setForm((prev) => ({
      ...prev,
      facilities: prev.facilities.includes(key)
        ? prev.facilities.filter((f) => f !== key)
        : [...prev.facilities, key],
    }));
  };

  const parsedPreview = useMemo(() => {
    const rate = Number(form.roomRateIdr) || 0;
    const dist = Number(form.tollDistanceKm) || 0;
    const rating = Number(form.reviewRating) || 1;
    const star = Math.round(Number(form.starClass) || 1);
    const lat = Number(form.latitude) || -6.33;
    const lng = Number(form.longitude) || 107.3;

    const facilityIdx = calculateFacilityIndex(form.facilities);
    const matrixX = convertHotelToMatrixRow({
      roomRateIdr: Math.max(1, rate),
      tollDistanceKm: Math.max(0, dist),
      reviewRating: Math.min(5, Math.max(1, rating)),
      facilities: form.facilities,
      starClass: Math.min(5, Math.max(1, star)),
    });
    const svgProj = projectKarawangCoordToSvg(lat, lng);
    return { facilityIdx, matrixX, svgProj, lat, lng };
  }, [form]);

  const coordsChangedWhileEditing =
    editingOriginalCoords !== null &&
    (Math.abs(parsedPreview.lat - editingOriginalCoords.lat) > 1e-6 ||
      Math.abs(parsedPreview.lng - editingOriginalCoords.lng) > 1e-6);

  const handleSaveHotel = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setFormErrorDetails(null);

    const candidate: HotelInput = {
      name: form.name.trim(),
      paperAlias: form.paperAlias.trim() || null,
      area: form.area.trim(),
      address: form.address.trim(),
      roomRateIdr: Math.round(Number(form.roomRateIdr)),
      tollDistanceKm: Number(form.tollDistanceKm),
      nearestTollGate: form.nearestTollGate,
      reviewRating: Number(form.reviewRating),
      starClass: Math.round(Number(form.starClass)),
      latitude: Number(form.latitude),
      longitude: Number(form.longitude),
      facilities: form.facilities,
      dataObservedAt: form.dataObservedAt.trim() || undefined,
    };

    const parsed = hotelInputSchema.safeParse(candidate);
    if (!parsed.success) {
      setFormErrorDetails(parsed.error.flatten().fieldErrors);
      setFeedback({
        type: 'err',
        text: 'Periksa kembali kolom formulir hotel yang belum valid.',
      });
      return;
    }

    setSavingHotel(true);
    try {
      if (editingHotelId !== null) {
        const updated = await updateHotel(editingHotelId, parsed.data);
        setFeedback({
          type: 'ok',
          text: `Data hotel ${updated.code} (${updated.name}) berhasil diperbarui.`,
        });
      } else {
        const created = await createHotel(parsed.data);
        setFeedback({
          type: 'ok',
          text: `Hotel baru ${created.code} (${created.name}) berhasil ditambahkan.`,
        });
      }
      closeDrawer();
      await Promise.all([refreshBootstrap(), loadRevisions()]);
    } catch (err) {
      handleApiError(err, 'Gagal menyimpan data hotel.');
    } finally {
      setSavingHotel(false);
    }
  };

  const handleDeleteHotel = async (hotel: HotelRecord) => {
    setFeedback(null);
    try {
      await deleteHotel(hotel.id);
      setConfirmDeleteId(null);
      if (editingHotelId === hotel.id) {
        closeDrawer();
      }
      setFeedback({
        type: 'ok',
        text: `Hotel ${hotel.code} (${hotel.name}) dihapus dari katalog aktif.`,
      });
      await Promise.all([refreshBootstrap(), loadRevisions()]);
    } catch (err) {
      handleApiError(err, 'Gagal menghapus hotel.');
    }
  };

  const weightsSum =
    weightsDraft.C1 +
    weightsDraft.C2 +
    weightsDraft.C3 +
    weightsDraft.C4 +
    weightsDraft.C5;

  const handleSaveWeights = async (e: FormEvent) => {
    e.preventDefault();
    if (weightsSum !== 100) return;
    setFeedback(null);
    setSavingWeights(true);
    try {
      await updateAdminWeights(weightsDraft);
      setFeedback({
        type: 'ok',
        text: `Bobot kriteria aktif berhasil diperbarui (${weightsDraft.C1}/${weightsDraft.C2}/${weightsDraft.C3}/${weightsDraft.C4}/${weightsDraft.C5}%).`,
      });
      await Promise.all([refreshBootstrap(), loadRevisions()]);
    } catch (err) {
      handleApiError(err, 'Gagal memperbarui bobot kriteria.');
    } finally {
      setSavingWeights(false);
    }
  };

  const handleResetBaseline = async () => {
    setFeedback(null);
    setResetting(true);
    try {
      const res = await resetAdminBaseline();
      setConfirmResetBaseline(false);
      closeDrawer();
      setFeedback({
        type: 'ok',
        text: `Katalog dan bobot berhasil dikembalikan ke baseline artikel (Rev #${res.revision.revId}).`,
      });
      await Promise.all([refreshBootstrap(), loadRevisions()]);
    } catch (err) {
      handleApiError(err, 'Gagal mereset baseline.');
    } finally {
      setResetting(false);
    }
  };

  if (!adminSession.authenticated) {
    return (
      <div className="mx-auto max-w-md py-10">
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-card)] sm:p-7">
          <h1 className="text-xl font-bold text-[var(--ink-primary)]">
            Masuk Panel Admin
          </h1>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            Kelola katalog hotel Karawang, bobot kriteria default, dan periode bulanan.
          </p>

          {adminSession.showDemoHint && (
            <div className="mt-4 rounded-lg border border-[var(--brand-border)] bg-[var(--brand-soft)]/70 p-3 text-xs text-[var(--brand-deep)]">
              <p className="font-bold">Kredensial Demo Lokal:</p>
              <p className="mt-1">
                Username: <code className="font-bold">admin</code> · Password:{' '}
                <code className="font-bold">karawang-spk-admin</code>
              </p>
            </div>
          )}

          {authError && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-[var(--cost-border)] bg-[var(--cost-soft)] p-3 text-xs font-medium text-[var(--cost)]"
            >
              {authError}
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="admin-username"
                className="block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Username Admin
              </label>
              <input
                id="admin-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="min-h-11 mt-1.5 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--ink-primary)]"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="min-h-11 mt-1.5 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--ink-primary)]"
              />
            </div>

            <button
              type="submit"
              disabled={authSubmitting}
              className="min-h-11 w-full rounded-lg bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] disabled:opacity-60"
            >
              {authSubmitting ? 'Memeriksa Sesi...' : 'Masuk'}
            </button>
          </form>
        </section>
      </div>
    );
  }

  const hotels = bootstrap?.hotels ?? [];
  const canDeleteHotel = hotels.length > 2;

  const tabs: readonly { key: AdminTab; label: string; icon: typeof Building2 }[] = [
    { key: 'catalog', label: `Katalog Hotel (${hotels.length})`, icon: Building2 },
    { key: 'weights', label: 'Bobot Default', icon: Sliders },
    { key: 'periods', label: 'Periode & Revisi', icon: CalendarRange },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Sub-tabs */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="section-title text-[var(--ink-primary)]">
              Panel Admin Rute Inap
            </h1>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              Masuk sebagai <strong>{adminSession.username ?? 'admin'}</strong> · Perubahan langsung memperbarui halaman Cari Hotel dan Analisis MOORA.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!confirmResetBaseline ? (
              <button
                type="button"
                onClick={() => setConfirmResetBaseline(true)}
                className="min-h-10 inline-flex items-center gap-1.5 rounded-lg border border-[var(--cost-border)] bg-[var(--cost-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--cost)] hover:bg-rose-100"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset Baseline
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--cost)] bg-[var(--cost-soft)] px-3 py-1.5 text-xs">
                <span className="font-semibold text-[var(--cost)]">
                  Kembalikan A1–A10?
                </span>
                <button
                  type="button"
                  disabled={resetting}
                  onClick={() => void handleResetBaseline()}
                  className="min-h-9 rounded-lg bg-[var(--cost)] px-3 py-1 font-semibold text-white"
                >
                  {resetting ? 'Mereset...' : 'Ya, Reset'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetBaseline(false)}
                  className="min-h-9 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-1 font-medium text-[var(--ink-secondary)]"
                >
                  Batal
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="min-h-10 inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Keluar
            </button>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Menu panel admin"
          className="mt-5 flex flex-wrap gap-1 border-t border-[var(--bg-subtle)] pt-3"
        >
          {tabs.map((t) => {
            const active = activeTab === t.key;
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(t.key)}
                className={`min-h-10 inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                  active
                    ? 'bg-[var(--brand-soft)] text-[var(--brand-ink)]'
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {t.label}
              </button>
            );
          })}
        </div>

        {feedback && (
          <div
            role="status"
            className={`mt-4 flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-medium ${
              feedback.type === 'ok'
                ? 'border-[var(--brand-border)] bg-[var(--brand-soft)] text-[var(--brand-ink)]'
                : 'border-[var(--cost-border)] bg-[var(--cost-soft)] text-[var(--cost)]'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </section>

      {/* TAB 1: Full-width Catalog Table */}
      {activeTab === 'catalog' && (
        <section className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-5 py-4">
            <div>
              <h2 className="text-base font-bold text-[var(--ink-primary)]">
                Daftar Hotel Aktif
              </h2>
              <p className="text-xs text-[var(--ink-secondary)]">
                {canDeleteHotel
                  ? 'Klik Edit atau + Tambah Hotel untuk membuka formulir di panel samping.'
                  : 'Minimal 2 hotel aktif diperlukan; penghapusan dinonaktifkan.'}
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateDrawer}
              className="min-h-10 inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-hover)]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah Hotel
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]">
                  <th className="px-5 py-3 font-semibold">Hotel</th>
                  <th className="px-3 py-3 font-semibold">Kawasan</th>
                  <th className="px-3 py-3 text-right font-semibold">Tarif / mlm</th>
                  <th className="px-3 py-3 text-right font-semibold">Jarak Tol</th>
                  <th className="px-3 py-3 text-right font-semibold">Rating / Bintang</th>
                  <th className="px-3 py-3 text-right font-semibold">Indeks C4</th>
                  <th className="px-5 py-3 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {hotels.map((hotel) => {
                  const isConfirmingDel = confirmDeleteId === hotel.id;
                  return (
                    <tr
                      key={hotel.id}
                      className="transition-colors hover:bg-[var(--bg-canvas)]"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="num-tabular rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--ink-secondary)]">
                            {hotel.code}
                          </span>
                          <span className="font-semibold text-[var(--ink-primary)]">
                            {hotel.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-[var(--ink-secondary)]">
                        {hotel.area}
                      </td>
                      <td className="num-tabular px-3 py-3.5 text-right font-semibold text-[var(--ink-primary)]">
                        {formatRupiah(hotel.roomRateIdr)}
                      </td>
                      <td className="num-tabular px-3 py-3.5 text-right text-[var(--ink-secondary)]">
                        {hotel.tollDistanceKm.toFixed(1).replace('.', ',')} km
                      </td>
                      <td className="num-tabular px-3 py-3.5 text-right text-[var(--ink-secondary)]">
                        {hotel.reviewRating.toFixed(1).replace('.', ',')} · ★{hotel.starClass}
                      </td>
                      <td className="num-tabular px-3 py-3.5 text-right font-semibold text-[var(--brand)]">
                        {calculateFacilityIndex(hotel.facilities)}/100
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEditHotel(hotel)}
                            className="min-h-9 inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 py-1.5 font-semibold text-[var(--ink-primary)] hover:border-[var(--brand)]"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit
                          </button>
                          {!isConfirmingDel ? (
                            <button
                              type="button"
                              disabled={!canDeleteHotel}
                              onClick={() => setConfirmDeleteId(hotel.id)}
                              className="min-h-9 inline-flex items-center gap-1 rounded-lg border border-[var(--cost-border)] bg-[var(--bg-card)] px-2.5 py-1.5 font-semibold text-[var(--cost)] hover:bg-[var(--cost-soft)] disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Hapus
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleDeleteHotel(hotel)}
                                className="min-h-9 rounded-lg bg-[var(--cost)] px-2.5 py-1.5 font-semibold text-white"
                              >
                                Ya
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="min-h-9 rounded-lg border border-[var(--border-hairline)] px-2.5 py-1.5 text-[var(--ink-secondary)]"
                              >
                                Batal
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 2: Default Weights */}
      {activeTab === 'weights' && (
        <section className="mx-auto max-w-3xl rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-card)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[var(--ink-primary)]">
                Bobot Kriteria Global (Total Harus 100%)
              </h2>
              <p className="text-xs text-[var(--ink-secondary)]">
                Menjadi standar bawaan sistem saat pengguna memilih profil &ldquo;Seimbang&rdquo; atau Audit data aktif.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setWeightsDraft({ C1: 25, C2: 20, C3: 15, C4: 25, C5: 15 })
              }
              className="min-h-10 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
            >
              Isi Bobot Artikel (25/20/15/25/15)
            </button>
          </div>

          <form onSubmit={handleSaveWeights} className="mt-5 space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {CRITERIA_DEFINITIONS.map((crit) => (
                <div key={crit.code}>
                  <label
                    htmlFor={`weight-${crit.code}`}
                    className="block text-xs font-semibold text-[var(--ink-primary)]"
                  >
                    {crit.code} ({crit.attrType === 'cost' ? 'Cost' : 'Ben'})
                  </label>
                  <div className="mt-1.5 flex items-center gap-1">
                    <input
                      id={`weight-${crit.code}`}
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={weightsDraft[crit.code]}
                      onChange={(e) =>
                        setWeightsDraft((prev) => ({
                          ...prev,
                          [crit.code]: Math.max(
                            0,
                            Math.min(100, Math.round(Number(e.target.value) || 0)),
                          ),
                        }))
                      }
                      className="num-tabular min-h-11 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-2 text-sm font-semibold text-[var(--ink-primary)]"
                    />
                    <span className="text-xs text-[var(--ink-muted)]">%</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-4">
              <div className="num-tabular text-xs font-semibold">
                Total Bobot:{' '}
                <span className={weightsSum === 100 ? 'text-[var(--brand)]' : 'text-[var(--cost)]'}>
                  {weightsSum}%
                </span>
                {weightsSum !== 100 && (
                  <span className="ml-2 font-normal text-[var(--cost)]">
                    (Harus tepat 100%)
                  </span>
                )}
              </div>

              <button
                type="submit"
                disabled={weightsSum !== 100 || savingWeights}
                className="min-h-11 inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                {savingWeights ? 'Menyimpan...' : 'Simpan Bobot'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* TAB 3: Periods & Revision Log */}
      {activeTab === 'periods' && (
        <div className="space-y-6">
          {bootstrap && (
            <AdminPeriodsPanel
              hotels={hotels}
              periods={bootstrap.periods}
              activeWeights={bootstrap.activeWeights}
              onPeriodsChanged={async () => {
                await refreshBootstrap();
                await loadRevisions();
              }}
              onFeedback={(msg) => setFeedback(msg)}
              onAuthExpired={() => {
                void refreshAdminSession();
                setFeedback({
                  type: 'err',
                  text: 'Sesi admin telah berakhir. Silakan login kembali.',
                });
              }}
            />
          )}

          <section className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
            <div className="border-b border-[var(--border-hairline)] px-5 py-3.5">
              <h2 className="text-sm font-bold text-[var(--ink-primary)]">
                Log Revisi Katalog &amp; Bobot
              </h2>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-[var(--border-hairline)] text-xs">
              {revisions.length === 0 ? (
                <p className="px-5 py-4 text-[var(--ink-muted)]">
                  Belum ada log revisi termuat.
                </p>
              ) : (
                revisions.map((rev) => (
                  <div
                    key={rev.revId}
                    className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5"
                  >
                    <div>
                      <span className="num-tabular font-bold text-[var(--brand)]">
                        Rev #{rev.revId}
                      </span>{' '}
                      <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--ink-secondary)]">
                        {rev.action}
                      </span>{' '}
                      <span className="text-[var(--ink-primary)]">{rev.summary}</span>
                    </div>
                    <div className="num-tabular text-[11px] text-[var(--ink-muted)]">
                      {rev.checksum.slice(0, 10)}... ·{' '}
                      {new Date(rev.createdAt).toLocaleString('id-ID')}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* Slide-over Drawer for Add / Edit Hotel */}
      <SlideOverDrawer
        open={drawerOpen}
        onClose={closeDrawer}
        title={editingHotelId !== null ? 'Edit Data Hotel' : 'Tambah Hotel Baru'}
        subtitle="Isi data properti Karawang; indeks C4 dan skala matriks X dihitung otomatis."
        widthClass="max-w-xl"
      >
        <div className="space-y-4">
          {formErrorDetails && (
            <div className="rounded-lg border border-[var(--cost-border)] bg-[var(--cost-soft)] p-3 text-xs text-[var(--cost)]">
              <p className="font-semibold">Rincian Validasi:</p>
              <ul className="mt-1 list-disc pl-4">
                {Object.entries(formErrorDetails).map(([field, msgs]) =>
                  msgs?.map((m, idx) => (
                    <li key={`${field}-${idx}`}>
                      <strong>{field}:</strong> {m}
                    </li>
                  )),
                )}
              </ul>
            </div>
          )}

          {/* Live MOORA Conversion Preview */}
          <div className="hero-ocean-panel p-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold uppercase tracking-wider text-sky-100">
                Pratinjau Skala MOORA
              </span>
              <span className="num-tabular font-bold text-white">
                Indeks C4: {parsedPreview.facilityIdx}/100
              </span>
            </div>
            <div className="num-tabular mt-2.5 grid grid-cols-5 gap-1.5 text-center">
              {(['C1', 'C2', 'C3', 'C4', 'C5'] as const).map((code, idx) => (
                <div
                  key={code}
                  className="rounded-md border border-sky-400/30 bg-[#075985]/70 py-1.5"
                >
                  <div className="text-[10px] font-semibold text-sky-100">{code}</div>
                  <div className="text-sm font-bold text-white">
                    {parsedPreview.matrixX[idx]}
                  </div>
                </div>
              ))}
            </div>
            {parsedPreview.svgProj.isOutOfCorridor && (
              <p className="mt-2.5 rounded border border-amber-300/60 bg-[#075985] px-2.5 py-1.5 text-[11px] font-medium text-amber-100">
                Koordinat di luar koridor utama Karawang (pin diproyeksikan ke tepi peta).
              </p>
            )}
          </div>

          <form onSubmit={handleSaveHotel} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="hotel-name" className="block font-semibold text-[var(--ink-secondary)]">
                  Nama Hotel
                </label>
                <input
                  id="hotel-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="cth. Hotel Citra Karawang"
                  className="min-h-11 mt-1 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                />
              </div>

              <div>
                <label htmlFor="hotel-area" className="block font-semibold text-[var(--ink-secondary)]">
                  Kawasan / Kecamatan
                </label>
                <input
                  id="hotel-area"
                  type="text"
                  required
                  value={form.area}
                  onChange={(e) => setForm((f) => ({ ...f, area: e.target.value }))}
                  className="min-h-11 mt-1 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                />
              </div>

              <div>
                <label htmlFor="hotel-alias" className="block font-semibold text-[var(--ink-secondary)]">
                  Alias Artikel (Opsional)
                </label>
                <input
                  id="hotel-alias"
                  type="text"
                  value={form.paperAlias}
                  onChange={(e) => setForm((f) => ({ ...f, paperAlias: e.target.value }))}
                  className="min-h-11 mt-1 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="hotel-address" className="block font-semibold text-[var(--ink-secondary)]">
                  Alamat Lengkap
                </label>
                <input
                  id="hotel-address"
                  type="text"
                  required
                  value={form.address}
                  onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                  className="min-h-11 mt-1 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                />
              </div>

              <div>
                <label htmlFor="hotel-rate" className="block font-semibold text-[var(--ink-secondary)]">
                  Tarif Kamar (Rp/malam)
                </label>
                <input
                  id="hotel-rate"
                  type="number"
                  min={10000}
                  step={1000}
                  required
                  value={form.roomRateIdr}
                  onChange={(e) => setForm((f) => ({ ...f, roomRateIdr: e.target.value }))}
                  className="num-tabular min-h-11 mt-1 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                />
              </div>

              <div>
                <label htmlFor="hotel-stars" className="block font-semibold text-[var(--ink-secondary)]">
                  Kelas Bintang (1–5)
                </label>
                <select
                  id="hotel-stars"
                  value={form.starClass}
                  onChange={(e) => setForm((f) => ({ ...f, starClass: e.target.value }))}
                  className="min-h-11 mt-1 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                >
                  {[1, 2, 3, 4, 5].map((s) => (
                    <option key={s} value={s}>
                      Bintang {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="hotel-toll-km" className="block font-semibold text-[var(--ink-secondary)]">
                  Jarak ke Tol (km)
                </label>
                <input
                  id="hotel-toll-km"
                  type="number"
                  min={0}
                  max={100}
                  step={0.1}
                  required
                  value={form.tollDistanceKm}
                  onChange={(e) => setForm((f) => ({ ...f, tollDistanceKm: e.target.value }))}
                  className="num-tabular min-h-11 mt-1 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                />
              </div>

              <div>
                <label htmlFor="hotel-gate" className="block font-semibold text-[var(--ink-secondary)]">
                  Gerbang Tol Terdekat
                </label>
                <select
                  id="hotel-gate"
                  value={form.nearestTollGate}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, nearestTollGate: e.target.value as TollGateName }))
                  }
                  className="min-h-11 mt-1 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                >
                  <option value="GT Karawang Barat">GT Karawang Barat</option>
                  <option value="GT Karawang Timur">GT Karawang Timur</option>
                </select>
              </div>

              <div>
                <label htmlFor="hotel-rating" className="block font-semibold text-[var(--ink-secondary)]">
                  Rating Ulasan (1,0–5,0)
                </label>
                <input
                  id="hotel-rating"
                  type="number"
                  min={1}
                  max={5}
                  step={0.1}
                  required
                  value={form.reviewRating}
                  onChange={(e) => setForm((f) => ({ ...f, reviewRating: e.target.value }))}
                  className="num-tabular min-h-11 mt-1 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                />
              </div>

              <div>
                <label htmlFor="hotel-observed" className="block font-semibold text-[var(--ink-secondary)]">
                  Periode Observasi (YYYY-MM)
                </label>
                <input
                  id="hotel-observed"
                  type="text"
                  pattern="\d{4}-\d{2}"
                  value={form.dataObservedAt}
                  onChange={(e) => setForm((f) => ({ ...f, dataObservedAt: e.target.value }))}
                  className="num-tabular min-h-11 mt-1 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                />
              </div>

              <div>
                <label htmlFor="hotel-lat" className="block font-semibold text-[var(--ink-secondary)]">
                  Latitude ({KARAWANG_VALIDATION_BOUNDS.minLat} .. {KARAWANG_VALIDATION_BOUNDS.maxLat})
                </label>
                <input
                  id="hotel-lat"
                  type="number"
                  step="0.0001"
                  required
                  value={form.latitude}
                  onChange={(e) => setForm((f) => ({ ...f, latitude: e.target.value }))}
                  className="num-tabular min-h-11 mt-1 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                />
              </div>

              <div>
                <label htmlFor="hotel-lng" className="block font-semibold text-[var(--ink-secondary)]">
                  Longitude ({KARAWANG_VALIDATION_BOUNDS.minLng} .. {KARAWANG_VALIDATION_BOUNDS.maxLng})
                </label>
                <input
                  id="hotel-lng"
                  type="number"
                  step="0.0001"
                  required
                  value={form.longitude}
                  onChange={(e) => setForm((f) => ({ ...f, longitude: e.target.value }))}
                  className="num-tabular min-h-11 mt-1 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                />
              </div>
            </div>

            {coordsChangedWhileEditing && (
              <div className="rounded-lg border border-[var(--warm-border)] bg-[var(--warm-bg)] p-3 text-xs text-[var(--warm-ink)]">
                Koordinat berubah. Pastikan <strong>Jarak ke Tol</strong> dan{' '}
                <strong>Gerbang Tol Terdekat</strong> sudah sesuai rute terbaru.
              </div>
            )}

            <div className="pt-1">
              <span className="block font-semibold text-[var(--ink-secondary)]">
                Fasilitas Tersedia (Indeks C4: {parsedPreview.facilityIdx}/100)
              </span>
              <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {FACILITY_CATALOG.map((item) => {
                  const checked = form.facilities.includes(item.key);
                  return (
                    <label
                      key={item.key}
                      className={`min-h-10 flex items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
                        checked
                          ? 'border-[var(--brand-border)] bg-[var(--brand-soft)] font-semibold text-[var(--brand-ink)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleFacility(item.key)}
                          className="h-4 w-4 accent-[var(--brand)]"
                        />
                        <span>{item.label}</span>
                      </span>
                      <span className="num-tabular text-[11px] font-semibold opacity-75">
                        +{item.points}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3">
              <button
                type="button"
                onClick={closeDrawer}
                className="min-h-11 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-4 py-2 text-xs font-semibold text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingHotel}
                className="min-h-11 inline-flex items-center gap-2 rounded-lg bg-[var(--brand)] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] disabled:opacity-60"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                {savingHotel
                  ? 'Menyimpan...'
                  : editingHotelId !== null
                    ? 'Simpan Perubahan'
                    : 'Tambahkan Hotel'}
              </button>
            </div>
          </form>
        </div>
      </SlideOverDrawer>
    </div>
  );
}
