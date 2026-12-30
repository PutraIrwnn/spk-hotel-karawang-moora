import fs from "node:fs";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import {
  DEFAULT_PERIOD_KEY,
  PAPER_BASELINE_HOTELS,
  PAPER_DEFAULT_WEIGHTS,
  PAPER_ERRATA_NOTES,
} from "../../shared/baseline.ts";
import {
  applyWeightPctsToCriteria,
  computeMoora,
  resolveHotelsForPeriod,
} from "../../shared/moora.ts";
import {
  CONVERSION_RUBRIC,
  CRITERIA_DEFINITIONS,
  FACILITY_CATALOG,
  TRAVELER_PRESETS,
} from "../../shared/rubric.ts";
import type {
  AuditSource,
  BootstrapPayload,
  HotelRecord,
  MooraAuditOutput,
} from "../../shared/types.ts";
import {
  hotelInputSchema,
  loginSchema,
  parseCustomWeightsParam,
  periodCreateSchema,
  periodSnapshotsUpdateSchema,
  weightsUpdateSchema,
} from "../../shared/validation.ts";
import { requireAdminAuth, SESSION_COOKIE_NAME } from "./auth/middleware.ts";
import {
  loginAdmin,
  logoutSession,
  verifySessionToken,
} from "./auth/service.ts";
import type { AppConfig } from "./config.ts";
import {
  computeExpectedBaselineChecksum,
  resetCatalogToBaseline,
} from "./db/migrate-and-seed.ts";
import {
  ConflictError,
  computeCatalogChecksum,
  createEvaluationPeriod,
  createHotel,
  deleteEvaluationPeriod,
  deleteHotel,
  getAllEvaluationPeriods,
  getAllHotelsWithFacilities,
  getCriteriaWeights,
  getDbHealth,
  getEvaluationPeriodByKey,
  getLatestRevisions,
  updateCriteriaWeightsBatch,
  updateEvaluationPeriodSnapshots,
  updateHotel,
} from "./db/repository.ts";
import {
  buildMooraCsv,
  type CsvDelimiter,
  type CsvSection,
} from "./services/csv-export.ts";

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
};

function zodDetails(
  issues: Array<{ path: (string | number)[]; message: string }>,
): Record<string, string[]> {
  const details: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_root";
    details[key] = details[key]
      ? [...details[key]!, issue.message]
      : [issue.message];
  }
  return details;
}

function resolveAuditInputs(
  db: DatabaseSync,
  sourceRaw: string | undefined,
  weightsRaw: string | undefined,
  periodRaw: string | undefined,
):
  | {
      ok: true;
      source: AuditSource;
      periodKey: string | null;
      checksum: string;
      revId: number | null;
      audit: MooraAuditOutput;
    }
  | { ok: false; status: 400; code: string; message: string } {
  const source: AuditSource =
    sourceRaw === "baseline" || sourceRaw === "custom" ? sourceRaw : "active";

  if (source === "baseline") {
    const hotels = PAPER_BASELINE_HOTELS as readonly HotelRecord[];
    const audit = computeMoora(hotels, PAPER_DEFAULT_WEIGHTS);
    return {
      ok: true,
      source,
      periodKey: DEFAULT_PERIOD_KEY,
      checksum: computeExpectedBaselineChecksum(),
      revId: null,
      audit,
    };
  }

  const baseHotels = getAllHotelsWithFacilities(db);
  let resolvedHotels = baseHotels;
  let periodKey: string | null = null;

  if (periodRaw && periodRaw.trim().length > 0) {
    const period = getEvaluationPeriodByKey(db, periodRaw.trim());
    if (!period) {
      return {
        ok: false,
        status: 400,
        code: "INVALID_PERIOD",
        message: `Periode evaluasi "${periodRaw}" tidak ditemukan.`,
      };
    }
    resolvedHotels = resolveHotelsForPeriod(baseHotels, period);
    periodKey = period.periodKey;
  }

  const activeWeights = getCriteriaWeights(db);
  const latestRev = getLatestRevisions(db, 1)[0] ?? null;

  if (source === "custom") {
    const parsed = parseCustomWeightsParam(weightsRaw);
    if (!parsed) {
      return {
        ok: false,
        status: 400,
        code: "INVALID_WEIGHTS",
        message:
          "Parameter weights harus berupa 5 bilangan bulat 0..100 yang berjumlah tepat 100 (contoh: weights=45,20,15,10,10).",
      };
    }
    const customCriteria = applyWeightPctsToCriteria(activeWeights, parsed);
    const audit = computeMoora(resolvedHotels, customCriteria);
    return {
      ok: true,
      source,
      periodKey,
      checksum: computeCatalogChecksum(resolvedHotels, customCriteria),
      revId: latestRev?.revId ?? null,
      audit,
    };
  }

  const audit = computeMoora(resolvedHotels, activeWeights);
  return {
    ok: true,
    source,
    periodKey,
    checksum: periodKey
      ? computeCatalogChecksum(resolvedHotels, activeWeights)
      : (latestRev?.checksum ?? computeCatalogChecksum(resolvedHotels, activeWeights)),
    revId: latestRev?.revId ?? null,
    audit,
  };
}

export function createApp(db: DatabaseSync, config: AppConfig): Hono {
  const app = new Hono();

  app.onError((err, c) => {
    if (err instanceof ConflictError) {
      return c.json({ error: { code: err.code, message: err.message } }, 409);
    }
    console.error("[api:error]", err);
    return c.json(
      {
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: "Terjadi kesalahan internal pada server.",
        },
      },
      500,
    );
  });

  app.get("/api/health", (c) => {
    const distClientReady = fs.existsSync(
      path.join(config.distClientDir, "index.html"),
    );
    const health = getDbHealth(db, distClientReady);
    const status =
      health.quickCheckOk && health.foreignKeys ? "ok" : "degraded";
    return c.json({
      status,
      nodeVersion: process.versions.node,
      ...health,
    });
  });

  app.get("/api/bootstrap", (c) => {
    const hotels = getAllHotelsWithFacilities(db);
    const activeWeights = getCriteriaWeights(db);
    const periods = getAllEvaluationPeriods(db);
    const latestRevision = getLatestRevisions(db, 1)[0] ?? null;

    const payload: BootstrapPayload = {
      hotels,
      activeWeights,
      periods,
      defaultPeriodKey: DEFAULT_PERIOD_KEY,
      paperBaselineHotels: [...PAPER_BASELINE_HOTELS],
      paperDefaultWeights: [...PAPER_DEFAULT_WEIGHTS],
      facilityCatalog: [...FACILITY_CATALOG],
      rubricRows: [...CONVERSION_RUBRIC],
      criteriaDefinitions: [...CRITERIA_DEFINITIONS],
      presets: [...TRAVELER_PRESETS],
      paperErrataNotes: [...PAPER_ERRATA_NOTES],
      latestRevision,
    };
    return c.json(payload);
  });

  app.get("/api/moora/audit", (c) => {
    const resolved = resolveAuditInputs(
      db,
      c.req.query("source"),
      c.req.query("weights"),
      c.req.query("period"),
    );
    if (!resolved.ok) {
      return c.json(
        { error: { code: resolved.code, message: resolved.message } },
        resolved.status,
      );
    }
    return c.json({
      source: resolved.source,
      periodKey: resolved.periodKey,
      revId: resolved.revId,
      checksum: resolved.checksum,
      ...resolved.audit,
    });
  });

  app.get("/api/moora/export.csv", (c) => {
    const resolved = resolveAuditInputs(
      db,
      c.req.query("source"),
      c.req.query("weights"),
      c.req.query("period"),
    );
    if (!resolved.ok) {
      return c.json(
        { error: { code: resolved.code, message: resolved.message } },
        resolved.status,
      );
    }

    const delimiterRaw = c.req.query("delimiter");
    const delimiter: CsvDelimiter =
      delimiterRaw === "semicolon" ? "semicolon" : "comma";

    const sectionRaw = c.req.query("section");
    const validSections: CsvSection[] = [
      "all",
      "ranking",
      "matrix_x",
      "matrix_norm",
      "matrix_weighted",
    ];
    const section: CsvSection = validSections.includes(sectionRaw as CsvSection)
      ? (sectionRaw as CsvSection)
      : "all";

    const csv = buildMooraCsv(resolved.audit, {
      delimiter,
      section,
      source: resolved.source,
      checksum: resolved.checksum,
    });

    const periodTag = resolved.periodKey ? `-${resolved.periodKey}` : "";
    const filename = `spk-hotel-karawang-moora-${resolved.source}${periodTag}-${resolved.checksum}.csv`;
    const csvBytes = Buffer.from(csv, "utf8");
    return new Response(csvBytes, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  });

  app.get("/api/admin/me", (c) => {
    const token = getCookie(c, SESSION_COOKIE_NAME);
    const verified = verifySessionToken(db, token);
    if (!verified) {
      return c.json({
        authenticated: false,
        showDemoHint: config.showDemoHint,
      });
    }
    return c.json({
      authenticated: true,
      username: verified.username,
      showDemoHint: config.showDemoHint,
    });
  });

  app.post("/api/admin/login", async (c) => {
    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json(
        { error: { code: "INVALID_JSON", message: "Body JSON tidak valid." } },
        400,
      );
    }

    const parsed = loginSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Username dan password wajib diisi.",
            details: zodDetails(parsed.error.issues),
          },
        },
        400,
      );
    }

    const clientKey = c.req.header("x-forwarded-for") ?? "localhost";
    const result = loginAdmin(
      db,
      parsed.data.username,
      parsed.data.password,
      clientKey,
      config.sessionTtlHours,
    );

    if (result.status === "rate_limited") {
      return c.json(
        {
          error: {
            code: "RATE_LIMITED",
            message: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${result.retryAfterSec} detik.`,
          },
        },
        429,
      );
    }

    if (result.status === "invalid") {
      return c.json(
        {
          error: {
            code: "INVALID_CREDENTIALS",
            message: "Username atau password Admin salah.",
          },
        },
        401,
      );
    }

    setCookie(c, SESSION_COOKIE_NAME, result.token, {
      httpOnly: true,
      sameSite: "Lax",
      path: "/",
      secure: config.cookieSecure,
      maxAge: config.sessionTtlHours * 3600,
    });

    return c.json({
      authenticated: true,
      username: result.username,
    });
  });

  app.post("/api/admin/logout", requireAdminAuth(db), (c) => {
    const token = getCookie(c, SESSION_COOKIE_NAME);
    logoutSession(db, token);
    deleteCookie(c, SESSION_COOKIE_NAME, { path: "/" });
    return c.json({ authenticated: false });
  });

  const adminRoutes = new Hono();
  adminRoutes.use("*", requireAdminAuth(db));

  adminRoutes.get("/revisions", (c) => {
    return c.json({ revisions: getLatestRevisions(db, 20) });
  });

  adminRoutes.post("/hotels", async (c) => {
    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json(
        { error: { code: "INVALID_JSON", message: "Body JSON tidak valid." } },
        400,
      );
    }

    const parsed = hotelInputSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Data hotel tidak memenuhi validasi.",
            details: zodDetails(parsed.error.issues),
          },
        },
        400,
      );
    }

    const created = createHotel(db, parsed.data);
    return c.json(created, 201);
  });

  adminRoutes.put("/hotels/:id", async (c) => {
    const id = Number(c.req.param("id"));
    if (!Number.isInteger(id) || id <= 0) {
      return c.json(
        { error: { code: "INVALID_ID", message: "ID hotel tidak valid." } },
        400,
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json(
        { error: { code: "INVALID_JSON", message: "Body JSON tidak valid." } },
        400,
      );
    }

    const parsed = hotelInputSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Data hotel tidak memenuhi validasi.",
            details: zodDetails(parsed.error.issues),
          },
        },
        400,
      );
    }

    const updated = updateHotel(db, id, parsed.data);
    if (!updated) {
      return c.json(
        { error: { code: "NOT_FOUND", message: "Hotel tidak ditemukan." } },
        404,
      );
    }
    return c.json(updated);
  });

  adminRoutes.delete("/hotels/:id", (c) => {
    const id = Number(c.req.param("id"));
    if (!Number.isInteger(id) || id <= 0) {
      return c.json(
        { error: { code: "INVALID_ID", message: "ID hotel tidak valid." } },
        400,
      );
    }

    const deleted = deleteHotel(db, id);
    if (!deleted) {
      return c.json(
        { error: { code: "NOT_FOUND", message: "Hotel tidak ditemukan." } },
        404,
      );
    }
    return c.json({ deleted: true, id });
  });

  adminRoutes.put("/criteria/weights", async (c) => {
    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json(
        { error: { code: "INVALID_JSON", message: "Body JSON tidak valid." } },
        400,
      );
    }

    const parsed = weightsUpdateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message:
              parsed.error.issues[0]?.message ??
              "Bobot kriteria harus berjumlah tepat 100%.",
            details: zodDetails(parsed.error.issues),
          },
        },
        400,
      );
    }

    const updated = updateCriteriaWeightsBatch(db, parsed.data);
    return c.json({ activeWeights: updated });
  });

  adminRoutes.post("/reset-baseline", (c) => {
    const rev = resetCatalogToBaseline(db);
    return c.json({
      reset: true,
      revision: rev,
    });
  });

  adminRoutes.post("/periods", async (c) => {
    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json(
        { error: { code: "INVALID_JSON", message: "Body JSON tidak valid." } },
        400,
      );
    }

    const parsed = periodCreateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message:
              parsed.error.issues[0]?.message ??
              "Data periode bulanan tidak memenuhi validasi.",
            details: zodDetails(parsed.error.issues),
          },
        },
        400,
      );
    }

    const created = createEvaluationPeriod(db, parsed.data);
    return c.json(created, 201);
  });

  adminRoutes.put("/periods/:periodKey", async (c) => {
    const periodKey = c.req.param("periodKey").trim();
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(periodKey)) {
      return c.json(
        { error: { code: "INVALID_PERIOD", message: "Format periode harus YYYY-MM." } },
        400,
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json(
        { error: { code: "INVALID_JSON", message: "Body JSON tidak valid." } },
        400,
      );
    }

    const parsed = periodSnapshotsUpdateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message:
              parsed.error.issues[0]?.message ??
              "Snapshot data hotel bulanan tidak memenuhi validasi.",
            details: zodDetails(parsed.error.issues),
          },
        },
        400,
      );
    }

    const updated = updateEvaluationPeriodSnapshots(db, periodKey, parsed.data);
    if (!updated) {
      return c.json(
        { error: { code: "NOT_FOUND", message: "Periode evaluasi tidak ditemukan." } },
        404,
      );
    }
    return c.json(updated);
  });

  adminRoutes.delete("/periods/:periodKey", (c) => {
    const periodKey = c.req.param("periodKey").trim();
    const deleted = deleteEvaluationPeriod(db, periodKey);
    if (!deleted) {
      return c.json(
        { error: { code: "NOT_FOUND", message: "Periode evaluasi tidak ditemukan." } },
        404,
      );
    }
    return c.json({ deleted: true, periodKey });
  });

  app.route("/api/admin", adminRoutes);

  // Must stay before the SPA fallback so unknown /api/* calls return JSON rather than HTML.
  app.all("/api/*", (c) => {
    return c.json(
      {
        error: {
          code: "API_NOT_FOUND",
          message: `Endpoint API ${c.req.method} ${c.req.path} tidak ditemukan.`,
        },
      },
      404,
    );
  });

  const escapeMetaAttr = (value: string): string =>
    value
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

  const formatRupiahMeta = (amount: number): string =>
    `Rp ${Math.round(amount).toLocaleString("id-ID")}`;

  const renderHtmlWithOg = (c: { req: { url: string; path: string; query: (k: string) => string | undefined; header: (k: string) => string | undefined } }, rawHtml: string): string => {
    const rawHost = c.req.header("x-forwarded-host") ?? c.req.header("host") ?? "127.0.0.1:3001";
    const host = rawHost.split(",")[0]?.trim() || "127.0.0.1:3001";
    const rawProto = c.req.header("x-forwarded-proto");
    const proto = rawProto
      ? rawProto.split(",")[0]!.trim()
      : host.startsWith("localhost") || host.startsWith("127.0.0.1")
        ? "http"
        : "https";
    const origin = `${proto}://${host}`;
    const ogImageUrl = `${origin}/og-image.png`;
    const canonicalUrl = `${origin}${c.req.path}`;

    let title = "Rute Inap — Cari Hotel Terbaik di Karawang";
    let description =
      "Bandingkan 10 hotel terverifikasi di Karawang lengkap dengan peta jalan interaktif, jarak gerbang tol (KM 47 & 54), foto asli HD, dan kontak reservasi resmi.";

    if (c.req.path === "/moora" || c.req.path === "/audit") {
      title = "Analisis & Audit MOORA — Rute Inap";
      description =
        "Inspeksi matriks keputusan X, R, V, skor optimasi Yi, fluktuasi bulanan, dan ekspor CSV/A4 metode MOORA hotel Karawang.";
    } else if (c.req.path === "/admin") {
      title = "Panel Admin — Rute Inap";
      description = "Kelola katalog hotel, bobot kriteria default, dan periode evaluasi Rute Inap.";
    } else {
      const hotelParam = c.req.query("hotel")?.trim().toUpperCase();
      if (hotelParam && /^A\d+$/.test(hotelParam)) {
        const hotel = getAllHotelsWithFacilities(db).find((h) => h.code === hotelParam);
        if (hotel) {
          const dist = hotel.tollDistanceKm.toFixed(1).replace(".", ",");
          const rating = hotel.reviewRating.toFixed(1).replace(".", ",");
          title = `${hotel.name} — Rute Inap`;
          description = `${formatRupiahMeta(hotel.roomRateIdr)}/malam · Bintang ${hotel.starClass} (${rating}/5) · ${dist} km dari ${hotel.nearestTollGate}. Lihat foto, fasilitas, kontak resmi, dan rute di Rute Inap.`;
        }
      }
    }

    const eTitle = escapeMetaAttr(title);
    const eDesc = escapeMetaAttr(description);
    const eImg = escapeMetaAttr(ogImageUrl);
    const eUrl = escapeMetaAttr(canonicalUrl);

    return rawHtml
      .replace(/<title>[^<]*<\/title>/i, `<title>${eTitle}</title>`)
      .replace(/(property="og:title"\s+content=")[^"]*(")/i, `$1${eTitle}$2`)
      .replace(/(property="og:description"\s+content=")[^"]*(")/i, `$1${eDesc}$2`)
      .replace(/(property="og:image"\s+content=")[^"]*(")/i, `$1${eImg}$2`)
      .replace(/(name="twitter:title"\s+content=")[^"]*(")/i, `$1${eTitle}$2`)
      .replace(/(name="twitter:description"\s+content=")[^"]*(")/i, `$1${eDesc}$2`)
      .replace(/(name="twitter:image"\s+content=")[^"]*(")/i, `$1${eImg}$2`)
      .replace(/(name="description"\s+content=")[^"]*(")/i, `$1${eDesc}$2`)
      .replace(
        "</head>",
        `    <meta property="og:url" content="${eUrl}" />\n  </head>`,
      );
  };

  const resolvedDistRoot = path.resolve(config.distClientDir);
  app.get("*", (c) => {
    const reqPath =
      c.req.path === "/" ? "index.html" : c.req.path.replace(/^\/+/, "");
    const safeRel = reqPath
      .split("/")
      .filter((seg) => seg.length > 0 && seg !== ".." && seg !== ".");
    const candidate = path.resolve(resolvedDistRoot, ...safeRel);

    if (
      candidate.startsWith(`${resolvedDistRoot}${path.sep}`) &&
      fs.existsSync(candidate) &&
      fs.statSync(candidate).isFile()
    ) {
      const ext = path.extname(candidate).toLowerCase();
      const mime = MIME_TYPES[ext] ?? "application/octet-stream";
      if (ext === ".html") {
        const rawHtml = fs.readFileSync(candidate, "utf8");
        return c.html(renderHtmlWithOg(c, rawHtml), 200);
      }
      const bytes = fs.readFileSync(candidate);
      return new Response(bytes, {
        status: 200,
        headers: {
          "Content-Type": mime,
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      });
    }

    const indexHtml = path.join(resolvedDistRoot, "index.html");
    if (fs.existsSync(indexHtml)) {
      const rawHtml = fs.readFileSync(indexHtml, "utf8");
      return c.html(renderHtmlWithOg(c, rawHtml), 200);
    }

    return c.text(
      'Frontend bundle belum tersedia di dist/client. Jalankan "npm.cmd run build" atau gunakan mode dev.',
      404,
    );
  });

  return app;
}
