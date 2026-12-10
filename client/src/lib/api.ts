import type {
  AdminSessionState,
  ApiErrorPayload,
  AuditSource,
  BootstrapPayload,
  CriterionCode,
  CriterionWeight,
  EvaluationPeriod,
  FacilityKey,
  HotelInput,
  HotelRecord,
  MooraAuditOutput,
  PeriodSourceKind,
  RevisionMeta,
} from '@shared/types.ts';

export class ApiClientError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: Record<string, string[]>;

  constructor(
    message: string,
    options: { code: string; status: number; details?: Record<string, string[]> },
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.code = options.code;
    this.status = options.status;
    this.details = options.details;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const text = await response.text();
  let parsed: unknown = null;
  if (text.trim().length > 0) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const errPayload = parsed as ApiErrorPayload | null;
    throw new ApiClientError(
      errPayload?.error?.message ?? `Permintaan gagal dengan status HTTP ${response.status}.`,
      {
        code: errPayload?.error?.code ?? 'HTTP_ERROR',
        status: response.status,
        details: errPayload?.error?.details,
      },
    );
  }

  return parsed as T;
}

export function fetchBootstrap(): Promise<BootstrapPayload> {
  return requestJson<BootstrapPayload>('/api/bootstrap');
}

export function fetchAdminMe(): Promise<AdminSessionState> {
  return requestJson<AdminSessionState>('/api/admin/me');
}

export function loginAdmin(username: string, password: string): Promise<AdminSessionState> {
  return requestJson<AdminSessionState>('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export function logoutAdmin(): Promise<AdminSessionState> {
  return requestJson<AdminSessionState>('/api/admin/logout', {
    method: 'POST',
  });
}

export function createHotel(input: HotelInput): Promise<HotelRecord> {
  return requestJson<HotelRecord>('/api/admin/hotels', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateHotel(id: number, input: HotelInput): Promise<HotelRecord> {
  return requestJson<HotelRecord>(`/api/admin/hotels/${id}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export function deleteHotel(id: number): Promise<{ deleted: boolean; id: number }> {
  return requestJson<{ deleted: boolean; id: number }>(`/api/admin/hotels/${id}`, {
    method: 'DELETE',
  });
}

export function updateAdminWeights(
  weights: Record<CriterionCode, number>,
): Promise<{ activeWeights: CriterionWeight[] }> {
  return requestJson<{ activeWeights: CriterionWeight[] }>('/api/admin/criteria/weights', {
    method: 'PUT',
    body: JSON.stringify(weights),
  });
}

export function resetAdminBaseline(): Promise<{ reset: boolean; revision: RevisionMeta }> {
  return requestJson<{ reset: boolean; revision: RevisionMeta }>('/api/admin/reset-baseline', {
    method: 'POST',
  });
}

export function fetchAdminRevisions(): Promise<{ revisions: RevisionMeta[] }> {
  return requestJson<{ revisions: RevisionMeta[] }>('/api/admin/revisions');
}

export function createAdminPeriod(input: {
  periodKey: string;
  label: string;
  sourceKind: 'simulation' | 'observed';
  notes?: string;
  copyFromPeriodKey?: string;
}): Promise<EvaluationPeriod> {
  return requestJson<EvaluationPeriod>('/api/admin/periods', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateAdminPeriodSnapshots(
  periodKey: string,
  input: {
    label?: string;
    sourceKind?: PeriodSourceKind;
    notes?: string;
    snapshots: Array<{
      hotelCode: string;
      roomRateIdr: number;
      reviewRating: number;
      starClass: number;
      facilities: FacilityKey[];
    }>;
  },
): Promise<EvaluationPeriod> {
  return requestJson<EvaluationPeriod>(`/api/admin/periods/${encodeURIComponent(periodKey)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export function deleteAdminPeriod(periodKey: string): Promise<{ deleted: boolean; periodKey: string }> {
  return requestJson<{ deleted: boolean; periodKey: string }>(
    `/api/admin/periods/${encodeURIComponent(periodKey)}`,
    {
      method: 'DELETE',
    },
  );
}

export type AuditApiResponse = MooraAuditOutput & {
  source: AuditSource;
  periodKey?: string | null;
  revId: number;
  checksum: string;
};

export function fetchMooraAudit(
  source: AuditSource,
  weightsParam?: string,
  periodKey?: string,
): Promise<AuditApiResponse> {
  const qs = new URLSearchParams({ source });
  if (source === 'custom' && weightsParam) {
    qs.set('weights', weightsParam);
  }
  if (source !== 'baseline' && periodKey) {
    qs.set('period', periodKey);
  }
  return requestJson<AuditApiResponse>(`/api/moora/audit?${qs.toString()}`);
}

export function buildCsvExportUrl(params: {
  delimiter: 'comma' | 'semicolon';
  section: 'all' | 'ranking' | 'matrix_x' | 'matrix_norm' | 'matrix_weighted';
  source: AuditSource;
  weightsParam?: string;
  periodKey?: string;
}): string {
  const qs = new URLSearchParams({
    delimiter: params.delimiter,
    section: params.section,
    source: params.source,
  });
  if (params.source === 'custom' && params.weightsParam) {
    qs.set('weights', params.weightsParam);
  }
  if (params.source !== 'baseline' && params.periodKey) {
    qs.set('period', params.periodKey);
  }
  return `/api/moora/export.csv?${qs.toString()}`;
}
