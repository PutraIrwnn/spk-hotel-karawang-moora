import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import {
  AlertTriangle,
  CheckCircle2,
  LogOut,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import { formatRupiah } from "@shared/moora.ts";
import {
  calculateFacilityIndex,
  convertHotelToMatrixRow,
  CRITERIA_DEFINITIONS,
  FACILITY_CATALOG,
  KARAWANG_VALIDATION_BOUNDS,
  projectKarawangCoordToSvg,
} from "@shared/rubric.ts";
import type {
  CriterionCode,
  FacilityKey,
  HotelInput,
  HotelRecord,
  RevisionMeta,
  TollGateName,
} from "@shared/types.ts";
import { hotelInputSchema } from "@shared/validation.ts";
import { AdminPeriodsPanel } from "../components/AdminPeriodsPanel.tsx";
import { useAppState } from "../context/AppStateContext.tsx";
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
} from "../lib/api.ts";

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
    name: "",
    paperAlias: "",
    area: "Telukjambe Timur",
    address: "",
    roomRateIdr: "550000",
    tollDistanceKm: "2.5",
    nearestTollGate: "GT Karawang Barat",
    reviewRating: "4.3",
    starClass: "3",
    latitude: "-6.332",
    longitude: "107.295",
    facilities: ["restoran_sarapan", "wifi_cepat", "parkir"],
    dataObservedAt: new Date().toISOString().slice(0, 7),
  };
}

function hotelToFormState(h: HotelRecord): HotelFormState {
  return {
    name: h.name,
    paperAlias: h.paperAlias ?? "",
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

  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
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

  const [weightsDraft, setWeightsDraft] = useState<
    Record<CriterionCode, number>
  >({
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
      // Keep the prior revision list rendered if polling fails transiently.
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
          type: "err",
          text: "Sesi admin telah berakhir. Silakan login kembali.",
        });
        return;
      }
      setFormErrorDetails(err.details ?? null);
      setFeedback({ type: "err", text: err.message });
      return;
    }
    setFeedback({
      type: "err",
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
      setPassword("");
      setFeedback({
        type: "ok",
        text: `Berhasil masuk sebagai ${session.username ?? "admin"}.`,
      });
      void loadRevisions();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Gagal login admin.");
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
    }
  };

  const startEditHotel = (hotel: HotelRecord) => {
    setEditingHotelId(hotel.id);
    setEditingOriginalCoords({ lat: hotel.latitude, lng: hotel.longitude });
    setForm(hotelToFormState(hotel));
    setFormErrorDetails(null);
    setConfirmDeleteId(null);
  };

  const cancelEditHotel = () => {
    setEditingHotelId(null);
    setEditingOriginalCoords(null);
    setForm(emptyHotelForm());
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
        type: "err",
        text: "Periksa kembali kolom formulir hotel yang belum valid.",
      });
      return;
    }

    setSavingHotel(true);
    try {
      if (editingHotelId !== null) {
        const updated = await updateHotel(editingHotelId, parsed.data);
        setFeedback({
          type: "ok",
          text: `Data hotel ${updated.code} (${updated.name}) berhasil diperbarui.`,
        });
      } else {
        const created = await createHotel(parsed.data);
        setFeedback({
          type: "ok",
          text: `Hotel baru ${created.code} (${created.name}) berhasil ditambahkan.`,
        });
      }
      cancelEditHotel();
      await Promise.all([refreshBootstrap(), loadRevisions()]);
    } catch (err) {
      handleApiError(err, "Gagal menyimpan data hotel.");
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
        cancelEditHotel();
      }
      setFeedback({
        type: "ok",
        text: `Hotel ${hotel.code} (${hotel.name}) dihapus dari katalog aktif.`,
      });
      await Promise.all([refreshBootstrap(), loadRevisions()]);
    } catch (err) {
      handleApiError(err, "Gagal menghapus hotel.");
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
        type: "ok",
        text: `Bobot kriteria aktif berhasil diperbarui (${weightsDraft.C1}/${weightsDraft.C2}/${weightsDraft.C3}/${weightsDraft.C4}/${weightsDraft.C5}%).`,
      });
      await Promise.all([refreshBootstrap(), loadRevisions()]);
    } catch (err) {
      handleApiError(err, "Gagal memperbarui bobot kriteria.");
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
      cancelEditHotel();
      setFeedback({
        type: "ok",
        text: `Katalog dan bobot berhasil dikembalikan ke baseline artikel (Rev #${res.revision.revId}).`,
      });
      await Promise.all([refreshBootstrap(), loadRevisions()]);
    } catch (err) {
      handleApiError(err, "Gagal mereset baseline.");
    } finally {
      setResetting(false);
    }
  };

  if (!adminSession.authenticated) {
    return (
      <div className="mx-auto max-w-md py-6">
        <section className="editorial-panel p-6 sm:p-7">
          <div>
            <h1 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
              Masuk Panel Admin
            </h1>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Kelola alternatif hotel Karawang &amp; bobot kriteria MOORA
            </p>
          </div>

          {adminSession.showDemoHint && (
            <div className="mt-4 rounded-lg border border-[var(--brand-pine-border)] bg-[var(--brand-pine-soft)]/70 p-3 text-xs text-[var(--ink-primary)]">
              <p className="font-semibold text-[var(--brand-pine)]">
                Kredensial Demo Lokal:
              </p>
              <p className="mt-1">
                Username: <code className="font-bold">admin</code> · Password:{" "}
                <code className="font-bold">karawang-spk-admin</code>
              </p>
            </div>
          )}

          {authError && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-[var(--cost-terracotta-border)] bg-[var(--cost-terracotta-soft)] p-3 text-xs font-medium text-[var(--cost-terracotta)]"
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
                className="min-h-11 mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3.5 py-2 text-sm text-[var(--ink-primary)]"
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
                className="min-h-11 mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3.5 py-2 text-sm text-[var(--ink-primary)]"
              />
            </div>

            <button
              type="submit"
              disabled={authSubmitting}
              className="min-h-11 w-full rounded-lg bg-[var(--brand-pine)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-pine-hover)] disabled:opacity-60"
            >
              {authSubmitting ? "Memeriksa Sesi..." : "Masuk ke Panel Admin"}
            </button>
          </form>
        </section>
      </div>
    );
  }

  const hotels = bootstrap?.hotels ?? [];
  const canDeleteHotel = hotels.length > 2;

  return (
    <div className="space-y-6">
      <section className="border-t-2 border-[var(--ink-primary)] pt-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[var(--ink-secondary)]">
              Otoritas Katalog &amp; Bobot Sistem
            </p>
            <h1 className="section-title mt-1 text-[var(--ink-primary)]">
              Panel Administrasi Katalog &amp; Bobot MOORA
            </h1>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              Masuk sebagai <strong>{adminSession.username ?? "admin"}</strong>{" "}
              · Perubahan langsung memperbarui peringkat Wisatawan dan matriks
              Audit MOORA.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!confirmResetBaseline ? (
              <button
                type="button"
                onClick={() => setConfirmResetBaseline(true)}
                className="min-h-11 inline-flex items-center gap-1.5 rounded-lg border border-[var(--cost-terracotta-border)] bg-[var(--cost-terracotta-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--cost-terracotta)] hover:bg-[#f7e2db]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset ke Baseline Artikel
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--cost-terracotta)] bg-[var(--cost-terracotta-soft)] px-3 py-1.5 text-xs">
                <span className="font-semibold text-[var(--cost-terracotta)]">
                  Kembalikan A1–A10 &amp; bobot asli?
                </span>
                <button
                  type="button"
                  disabled={resetting}
                  onClick={() => void handleResetBaseline()}
                  className="min-h-11 rounded-lg bg-[var(--cost-terracotta)] px-3 py-2 font-semibold text-white"
                >
                  {resetting ? "Mereset..." : "Ya, Reset"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetBaseline(false)}
                  className="min-h-11 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-paper)] px-3 py-2 font-medium text-[var(--ink-secondary)]"
                >
                  Batal
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="min-h-11 inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Keluar
            </button>
          </div>
        </div>

        {feedback && (
          <div
            role="status"
            className={`mt-4 flex items-center gap-2 rounded-md border px-4 py-2.5 text-xs font-medium ${
              feedback.type === "ok"
                ? "border-[var(--brand-pine-border)] bg-[var(--brand-pine-soft)] text-[var(--brand-pine)]"
                : "border-[var(--cost-terracotta-border)] bg-[var(--cost-terracotta-soft)] text-[var(--cost-terracotta)]"
            }`}
          >
            {feedback.type === "ok" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-6 lg:col-span-7">
          <section className="ledger-section overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--surface-muted)]/45 px-5 py-3.5">
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--ink-primary)]">
                  Daftar Hotel Aktif ({hotels.length} Alternatif)
                </h2>
                {!canDeleteHotel && (
                  <p className="text-[11px] text-[var(--cost-terracotta)]">
                    Minimal 2 hotel aktif diperlukan; penghapusan dinonaktifkan.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={cancelEditHotel}
                className="min-h-11 inline-flex items-center gap-1 rounded-lg bg-[var(--brand-pine)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-pine-hover)]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Hotel Baru
              </button>
            </div>

            <div className="divide-y divide-[var(--border-hairline)]">
              {hotels.map((hotel) => {
                const isEditing = editingHotelId === hotel.id;
                const isConfirmingDel = confirmDeleteId === hotel.id;
                return (
                  <div
                    key={hotel.id}
                    className={`flex flex-col gap-2 px-5 py-3.5 text-xs sm:flex-row sm:items-center sm:justify-between ${
                      isEditing ? "bg-[var(--brand-pine-soft)]/50" : ""
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="num-tabular rounded bg-[var(--surface-muted)] px-1.5 py-0.5 font-bold text-[var(--ink-primary)]">
                          {hotel.code}
                        </span>
                        <span className="font-display text-sm font-semibold text-[var(--ink-primary)]">
                          {hotel.name}
                        </span>
                        <span className="text-[11px] text-[var(--ink-muted)]">
                          · {hotel.area}
                        </span>
                      </div>
                      <p className="num-tabular mt-1 text-[11px] text-[var(--ink-secondary)]">
                        {formatRupiah(hotel.roomRateIdr)} ·{" "}
                        {hotel.tollDistanceKm.toFixed(1).replace(".", ",")} km (
                        {hotel.nearestTollGate}) · Rating{" "}
                        {hotel.reviewRating.toFixed(1).replace(".", ",")} ·
                        Bintang {hotel.starClass} · Indeks C4:{" "}
                        {calculateFacilityIndex(hotel.facilities)}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEditHotel(hotel)}
                        className="min-h-11 inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 font-semibold text-[var(--ink-primary)] hover:border-[var(--brand-pine)]"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </button>

                      {!isConfirmingDel ? (
                        <button
                          type="button"
                          disabled={!canDeleteHotel}
                          onClick={() => setConfirmDeleteId(hotel.id)}
                          title={
                            canDeleteHotel
                              ? `Hapus ${hotel.code}`
                              : "Minimal harus tersisa 2 hotel aktif"
                          }
                          className="min-h-11 inline-flex items-center gap-1 rounded-lg border border-[var(--cost-terracotta-border)] bg-[var(--surface-canvas)] px-3 py-2 font-semibold text-[var(--cost-terracotta)] hover:bg-[var(--cost-terracotta-soft)] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Hapus
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleDeleteHotel(hotel)}
                            className="min-h-11 rounded-lg bg-[var(--cost-terracotta)] px-3 py-2 font-semibold text-white"
                          >
                            Ya, Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-11 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-paper)] px-3 py-2 text-[var(--ink-secondary)]"
                          >
                            Batal
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="ledger-section p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--ink-primary)]">
                  Editor Bobot Kriteria Global (Total Harus 100%)
                </h2>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Menjadi standar bawaan sistem saat Wisatawan memilih profil
                  &ldquo;Standar Aktif&rdquo; atau Audit data aktif.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setWeightsDraft({ C1: 25, C2: 20, C3: 15, C4: 25, C5: 15 })
                }
                className="min-h-11 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
              >
                Isi Bobot Artikel (25/20/15/25/15)
              </button>
            </div>

            <form onSubmit={handleSaveWeights} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {CRITERIA_DEFINITIONS.map((crit) => (
                  <div key={crit.code}>
                    <label
                      htmlFor={`weight-${crit.code}`}
                      className="block text-xs font-semibold text-[var(--ink-primary)]"
                    >
                      {crit.code} ({crit.attrType === "cost" ? "Cost" : "Ben"})
                    </label>
                    <div className="mt-1 flex items-center gap-1">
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
                              Math.min(
                                100,
                                Math.round(Number(e.target.value) || 0),
                              ),
                            ),
                          }))
                        }
                        className="num-tabular min-h-11 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-2.5 py-2 text-sm font-semibold text-[var(--ink-primary)]"
                      />
                      <span className="text-xs text-[var(--ink-muted)]">%</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3">
                <div className="num-tabular text-xs font-semibold">
                  Total Bobot:{" "}
                  <span
                    className={
                      weightsSum === 100
                        ? "text-[var(--brand-pine)]"
                        : "text-[var(--cost-terracotta)]"
                    }
                  >
                    {weightsSum}%
                  </span>
                  {weightsSum !== 100 && (
                    <span className="ml-2 font-normal text-[var(--cost-terracotta)]">
                      (Harus tepat 100% sebelum disimpan)
                    </span>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={weightsSum !== 100 || savingWeights}
                  className="min-h-11 inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-pine)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-pine-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  {savingWeights ? "Menyimpan..." : "Simpan Bobot Kriteria"}
                </button>
              </div>
            </form>
          </section>

          <section className="ledger-section overflow-hidden">
            <div className="border-b border-[var(--border-hairline)] bg-[var(--surface-muted)]/45 px-5 py-3">
              <h2 className="font-display text-base font-semibold text-[var(--ink-primary)]">
                Log Revisi Katalog &amp; Bobot
              </h2>
            </div>
            <div className="max-h-60 overflow-y-auto divide-y divide-[var(--border-hairline)] text-xs">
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
                      <span className="num-tabular font-bold text-[var(--brand-pine)]">
                        Rev #{rev.revId}
                      </span>{" "}
                      <span className="rounded bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--ink-secondary)]">
                        {rev.action}
                      </span>{" "}
                      <span className="text-[var(--ink-primary)]">
                        {rev.summary}
                      </span>
                    </div>
                    <div className="num-tabular text-[11px] text-[var(--ink-muted)]">
                      {rev.checksum.slice(0, 10)}... ·{" "}
                      {new Date(rev.createdAt).toLocaleString("id-ID")}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        <section className="ledger-section p-5 lg:col-span-5 lg:sticky lg:top-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[var(--ink-primary)]">
              {editingHotelId !== null
                ? "Edit Data Hotel"
                : "Tambah Hotel Karawang Baru"}
            </h2>
            {editingHotelId !== null && (
              <button
                type="button"
                onClick={cancelEditHotel}
                className="min-h-11 rounded-lg px-2.5 py-2 text-xs font-semibold text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
              >
                Batal Edit
              </button>
            )}
          </div>

          {formErrorDetails && (
            <div className="mt-3 rounded-lg border border-[var(--cost-terracotta-border)] bg-[var(--cost-terracotta-soft)] p-3 text-xs text-[var(--cost-terracotta)]">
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

          <div className="monolith-pine mt-4 p-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold uppercase tracking-wider text-[#F7ECCF]">
                Pratinjau Konversi MOORA
              </span>
              <span className="num-tabular font-bold text-[#FCFBF7]">
                Indeks C4: {parsedPreview.facilityIdx}/100
              </span>
            </div>
            <div className="num-tabular mt-2.5 grid grid-cols-5 gap-1.5 text-center">
              {(["C1", "C2", "C3", "C4", "C5"] as const).map((code, idx) => (
                <div
                  key={code}
                  className="rounded border border-[#5E8C79] bg-[#123B2B] py-1.5"
                >
                  <div className="text-[10px] font-semibold text-[#D1E5DC]">
                    {code}
                  </div>
                  <div className="font-display text-sm font-bold text-[#FCFBF7]">
                    {parsedPreview.matrixX[idx]}
                  </div>
                </div>
              ))}
            </div>
            {parsedPreview.svgProj.isOutOfCorridor && (
              <p className="mt-2.5 rounded border border-[#E8B84B] bg-[#123B2B] px-2.5 py-1.5 text-[11px] font-medium text-[#F7ECCF]">
                Catatan peta: Koordinat di luar koridor utama Karawang (pin
                diproyeksikan ke tepi peta dengan label khusus).
              </p>
            )}
          </div>

          <form onSubmit={handleSaveHotel} className="mt-4 space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="hotel-name"
                  className="block font-semibold text-[var(--ink-secondary)]"
                >
                  Nama Hotel
                </label>
                <input
                  id="hotel-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, name: e.target.value }))
                  }
                  placeholder="cth. Hotel Citra Karawang"
                  className="min-h-11 mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                />
              </div>

              <div>
                <label
                  htmlFor="hotel-area"
                  className="block font-semibold text-[var(--ink-secondary)]"
                >
                  Kawasan / Kecamatan
                </label>
                <input
                  id="hotel-area"
                  type="text"
                  required
                  value={form.area}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, area: e.target.value }))
                  }
                  className="min-h-11 mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                />
              </div>

              <div>
                <label
                  htmlFor="hotel-alias"
                  className="block font-semibold text-[var(--ink-secondary)]"
                >
                  Alias Artikel (Opsional)
                </label>
                <input
                  id="hotel-alias"
                  type="text"
                  value={form.paperAlias}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, paperAlias: e.target.value }))
                  }
                  className="min-h-11 mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="hotel-address"
                  className="block font-semibold text-[var(--ink-secondary)]"
                >
                  Alamat Lengkap
                </label>
                <input
                  id="hotel-address"
                  type="text"
                  required
                  value={form.address}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, address: e.target.value }))
                  }
                  className="min-h-11 mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                />
              </div>

              <div>
                <label
                  htmlFor="hotel-rate"
                  className="block font-semibold text-[var(--ink-secondary)]"
                >
                  C1 · Tarif Kamar (Rp/malam)
                </label>
                <input
                  id="hotel-rate"
                  type="number"
                  min={10000}
                  step={1000}
                  required
                  value={form.roomRateIdr}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, roomRateIdr: e.target.value }))
                  }
                  className="num-tabular min-h-11 mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                />
              </div>

              <div>
                <label
                  htmlFor="hotel-stars"
                  className="block font-semibold text-[var(--ink-secondary)]"
                >
                  C5 · Kelas Bintang (1–5)
                </label>
                <select
                  id="hotel-stars"
                  value={form.starClass}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, starClass: e.target.value }))
                  }
                  className="min-h-11 mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                >
                  {[1, 2, 3, 4, 5].map((s) => (
                    <option key={s} value={s}>
                      Bintang {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="hotel-toll-km"
                  className="block font-semibold text-[var(--ink-secondary)]"
                >
                  C2 · Jarak ke Tol (km)
                </label>
                <input
                  id="hotel-toll-km"
                  type="number"
                  min={0}
                  max={100}
                  step={0.1}
                  required
                  value={form.tollDistanceKm}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, tollDistanceKm: e.target.value }))
                  }
                  className="num-tabular min-h-11 mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                />
              </div>

              <div>
                <label
                  htmlFor="hotel-gate"
                  className="block font-semibold text-[var(--ink-secondary)]"
                >
                  Gerbang Tol Terdekat
                </label>
                <select
                  id="hotel-gate"
                  value={form.nearestTollGate}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      nearestTollGate: e.target.value as TollGateName,
                    }))
                  }
                  className="min-h-11 mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                >
                  <option value="GT Karawang Barat">GT Karawang Barat</option>
                  <option value="GT Karawang Timur">GT Karawang Timur</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="hotel-rating"
                  className="block font-semibold text-[var(--ink-secondary)]"
                >
                  C3 · Rating Ulasan (1,0–5,0)
                </label>
                <input
                  id="hotel-rating"
                  type="number"
                  min={1}
                  max={5}
                  step={0.1}
                  required
                  value={form.reviewRating}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, reviewRating: e.target.value }))
                  }
                  className="num-tabular min-h-11 mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                />
              </div>

              <div>
                <label
                  htmlFor="hotel-observed"
                  className="block font-semibold text-[var(--ink-secondary)]"
                >
                  Periode Observasi (YYYY-MM)
                </label>
                <input
                  id="hotel-observed"
                  type="text"
                  pattern="\d{4}-\d{2}"
                  value={form.dataObservedAt}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, dataObservedAt: e.target.value }))
                  }
                  className="num-tabular min-h-11 mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                />
              </div>

              <div>
                <label
                  htmlFor="hotel-lat"
                  className="block font-semibold text-[var(--ink-secondary)]"
                >
                  Latitude ({KARAWANG_VALIDATION_BOUNDS.minLat} ..{" "}
                  {KARAWANG_VALIDATION_BOUNDS.maxLat})
                </label>
                <input
                  id="hotel-lat"
                  type="number"
                  step="0.0001"
                  required
                  value={form.latitude}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, latitude: e.target.value }))
                  }
                  className="num-tabular min-h-11 mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                />
              </div>

              <div>
                <label
                  htmlFor="hotel-lng"
                  className="block font-semibold text-[var(--ink-secondary)]"
                >
                  Longitude ({KARAWANG_VALIDATION_BOUNDS.minLng} ..{" "}
                  {KARAWANG_VALIDATION_BOUNDS.maxLng})
                </label>
                <input
                  id="hotel-lng"
                  type="number"
                  step="0.0001"
                  required
                  value={form.longitude}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, longitude: e.target.value }))
                  }
                  className="num-tabular min-h-11 mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)]"
                />
              </div>
            </div>

            {coordsChangedWhileEditing && (
              <div className="rounded-lg border border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] p-3 text-xs text-[var(--accent-amber-ink)]">
                Koordinat berubah. Pastikan <strong>Jarak ke Tol (km)</strong>{" "}
                dan <strong>Gerbang Tol Terdekat</strong> sudah sesuai rute
                jalan raya terbaru.
              </div>
            )}

            <div className="pt-1">
              <span className="block font-semibold text-[var(--ink-secondary)]">
                C4 · Daftar Fasilitas (Pembentuk Indeks 0–100)
              </span>
              <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {FACILITY_CATALOG.map((item) => {
                  const checked = form.facilities.includes(item.key);
                  return (
                    <label
                      key={item.key}
                      className={`min-h-11 flex items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
                        checked
                          ? "border-[var(--brand-pine)] bg-[var(--brand-pine-soft)] font-semibold text-[var(--ink-primary)]"
                          : "border-[var(--border-strong)] bg-[var(--surface-canvas)] text-[var(--ink-secondary)]"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleFacility(item.key)}
                          className="h-4 w-4 accent-[var(--brand-pine)]"
                        />
                        <span>{item.label}</span>
                      </span>
                      <span className="num-tabular text-[11px] font-semibold text-[var(--ink-muted)]">
                        +{item.points}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={savingHotel}
              className="min-h-11 mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--brand-pine)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-pine-hover)] disabled:opacity-60"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              {savingHotel
                ? "Menyimpan..."
                : editingHotelId !== null
                  ? "Perbarui Data Hotel"
                  : "Tambahkan Hotel ke Katalog"}
            </button>
          </form>
        </section>
      </div>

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
              type: "err",
              text: "Sesi admin telah berakhir. Silakan login kembali.",
            });
          }}
        />
      )}
    </div>
  );
}
