const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

import snapshot from "@/content/datos/snapshot.json";

const STATIC_COUNTRIES: Country[] = [
  { code: "PY", name: "Paraguay", active: true },
  { code: "CO", name: "Colombia", active: true },
  { code: "CR", name: "Costa Rica", active: true },
  { code: "DO", name: "República Dominicana", active: true },
  { code: "PE", name: "Perú", active: true },
  { code: "SV", name: "El Salvador", active: true },
  { code: "BR", name: "Brasil", active: true },
  { code: "UY", name: "Uruguay", active: true },
  { code: "CL", name: "Chile", active: true },
  { code: "GT", name: "Guatemala", active: true },
];

const snapshotCountries = snapshot.countries as Record<
  string,
  {
    contracts: number;
    main_currency?: string;
    median_main?: number | null;
    direction?: {
      overcost?: { count: number; median_main?: number | null };
      undercost?: { count: number; median_main?: number | null };
    };
  }
>;

const snapshotCountryNames: Record<string, string> = {
  PY: "Paraguay",
  CO: "Colombia",
  CR: "Costa Rica",
  DO: "República Dominicana",
  PE: "Perú",
  SV: "El Salvador",
  BR: "Brasil",
  UY: "Uruguay",
  CL: "Chile",
  GT: "Guatemala",
};

function staticFallback<T>(path: string): T {
  if (path === "/countries") return STATIC_COUNTRIES as T;

  if (path.startsWith("/contracts?")) {
    const query = new URLSearchParams(path.split("?")[1] ?? "");
    const country = query.get("country")?.toUpperCase();
    const limit = Math.min(200, Math.max(1, Number(query.get("limit") || 25)));
    const offset = Math.max(0, Number(query.get("offset") || 0));
    const records = Object.entries(snapshotCountries)
      .filter(([code]) => !country || code === country)
      .map(([code, countrySnapshot]) => ({
        id: `snapshot-${code}`,
        ocid: null,
        country_code: code,
        title: `Resumen estadístico de contratación pública - ${snapshotCountryNames[code] ?? code}`,
        category_code: "DATOS_AGREGADOS",
        currency: countrySnapshot.main_currency ?? null,
        amount_original: countrySnapshot.median_main ?? null,
        amount_usd: null,
        award_date: snapshot.generated,
        source_url: null,
        buyer: { id: `snapshot-${code}`, name: "Datos agregados nacionales" },
      }));
    const total = records.reduce((sum, record) => {
      const code = record.country_code;
      return sum + (snapshotCountries[code]?.contracts ?? 0);
    }, 0);

    return {
      total,
      limit,
      offset,
      source: "snapshot",
      items: records.slice(offset, offset + limit),
    } as T;
  }

  if (path.startsWith("/anomalies?")) {
    const query = new URLSearchParams(path.split("?")[1] ?? "");
    const country = query.get("country")?.toUpperCase();
    const limit = Math.min(200, Math.max(1, Number(query.get("limit") || 25)));
    const offset = Math.max(0, Number(query.get("offset") || 0));
    const anomalyItems = Object.entries(snapshotCountries)
      .filter(([code]) => !country || code === country)
      .flatMap(([code, countrySnapshot]) => {
        const contract = {
          id: `snapshot-${code}`,
          ocid: null,
          country_code: code,
          title: `Resumen estadístico de contratación pública - ${snapshotCountryNames[code] ?? code}`,
          category_code: "DATOS_AGREGADOS",
          currency: countrySnapshot.main_currency ?? null,
          amount_original: countrySnapshot.median_main ?? null,
          amount_usd: null,
          award_date: snapshot.generated,
          source_url: null,
          buyer: { id: `snapshot-${code}`, name: "Datos agregados nacionales" },
        };
        return (["overcost", "undercost"] as const).flatMap((type) => {
          const data = countrySnapshot.direction?.[type];
          if (!data?.count) return [];
          return [{
            id: `snapshot-${code}-${type}`,
            anomaly_type: type,
            composite_score: data.count / Math.max(countrySnapshot.contracts, 1),
            nlp_component: null,
            stat_component: data.count / Math.max(countrySnapshot.contracts, 1),
            confidence: 1,
            status: "open",
            contract,
          }];
        });
      });
    const total = Object.values(snapshotCountries).reduce((sum, countrySnapshot) => {
      return sum +
        (countrySnapshot.direction?.overcost?.count ?? 0) +
        (countrySnapshot.direction?.undercost?.count ?? 0);
    }, 0);
    const filteredTotal = country
      ? ((snapshotCountries[country]?.direction?.overcost?.count ?? 0) +
        (snapshotCountries[country]?.direction?.undercost?.count ?? 0))
      : total;
    return {
      total: filteredTotal,
      limit,
      offset,
      source: "snapshot",
      items: anomalyItems.slice(offset, offset + limit),
    } as T;
  }

  if (path.startsWith("/dashboard/summary")) {
    const country = new URLSearchParams(path.split("?")[1] ?? "").get("country")?.toUpperCase();
    const byCountry = Object.entries(snapshotCountries).map(([code, country]) => {
      const anomalies =
        (country.direction?.overcost?.count ?? 0) +
        (country.direction?.undercost?.count ?? 0);
      return {
        country_code: code,
        contracts: country.contracts,
        total_amount_usd: 0,
        anomalies,
        anomaly_rate: country.contracts ? anomalies / country.contracts : 0,
      };
    }).filter((row) => !country || row.country_code === country);
    const scopedContracts = byCountry.reduce((sum, row) => sum + row.contracts, 0);
    const scopedAnomalies = byCountry.reduce((sum, row) => sum + row.anomalies, 0);
    return {
        country_code: country ?? null,
        source: "snapshot",
        total_contracts: scopedContracts,
      total_amount_usd: 0,
        total_anomalies: scopedAnomalies,
        anomaly_rate: scopedContracts
          ? scopedAnomalies / scopedContracts
        : 0,
      by_year: [],
      by_category: [],
      by_country: byCountry,
      by_country_year: [],
    } as T;
  }

  if (path.startsWith("/rankings/buyers")) {
    return { min_contracts: 0, items: [] } as T;
  }

  if (path === "/opportunities" || path.startsWith("/opportunities?")) {
    return { total: 0, items: [], counts_by_country: {}, sources: {} } as T;
  }

  if (path === "/tenders/portals") return [] as T;
  if (path.startsWith("/tenders/categories")) return [] as T;
  if (path.startsWith("/tenders/benchmark")) return null as T;
  if (path.startsWith("/providers/")) {
    if (path.startsWith("/providers/stats")) {
      return {
        total_providers: 0,
        total_contracts: snapshot.total_contracts,
        total_spending_usd: 0,
        hhi_concentration: 0,
        top_10_share: 0,
      } as T;
    }
    return [] as T;
  }
  if (path.startsWith("/territories/overview")) {
    return { countries: {}, sectors: [] } as T;
  }
  if (path === "/territories" || path.startsWith("/territories?")) {
    return { total: 0, items: [] } as T;
  }
  if (path === "/institutions" || path.startsWith("/institutions?")) {
    return { total: 0, items: [] } as T;
  }
  if (path.startsWith("/graph/contracts")) {
    return {
      metric: "contracts",
      currency: null,
      total: { contracts: snapshot.total_contracts, value: 0, flagged: 0 },
      shown: { contracts: snapshot.total_contracts, value: 0, flagged: 0 },
      countries: [],
      buyers: [],
      sectors: [],
      links: [],
    } as T;
  }
  if (path.startsWith("/contracts/") && path.endsWith("/reports")) return [] as T;
  if (path.startsWith("/contracts/")) {
    const id = path.split("/")[2] ?? "";
    if (id.startsWith("snapshot-")) {
      const code = id.slice("snapshot-".length).toUpperCase();
      const countrySnapshot = snapshotCountries[code];
      if (countrySnapshot) {
        return {
          id,
          ocid: null,
          country_code: code,
          title: `Resumen estadístico de contratación pública - ${snapshotCountryNames[code] ?? code}`,
          category_code: "DATOS_AGREGADOS",
          currency: countrySnapshot.main_currency ?? null,
          amount_original: countrySnapshot.median_main ?? null,
          amount_usd: null,
          award_date: snapshot.generated,
          source_url: null,
          buyer: { id: `snapshot-${code}`, name: "Datos agregados nacionales" },
          description: "Registro agregado generado desde la instantánea publicada de datos. No representa un contrato individual.",
          procurement_method: null,
          ingested_at: snapshot.generated,
          source: "snapshot",
          predictions: [],
          anomalies: [],
        } as T;
      }
    }
    return {
      id,
      ocid: null,
      country_code: "",
      title: null,
      category_code: null,
      currency: null,
      amount_original: null,
      amount_usd: null,
      award_date: null,
      source_url: null,
      buyer: null,
      description: null,
      procurement_method: null,
      ingested_at: snapshot.generated,
      predictions: [],
      anomalies: [],
    } as T;
  }

  return [] as T;
}

export type Buyer = { id: string; name: string };

export type ContractSummary = {
  id: string;
  ocid: string | null;
  country_code: string;
  title: string | null;
  category_code: string | null;
  currency: string | null;
  amount_original: number | null;
  amount_usd: number | null;
  award_date: string | null;
  source_url: string | null;
  buyer: Buyer | null;
};

export type Prediction = {
  model_name: string;
  model_version: string;
  predicted_value_usd: number | null;
  predicted_value_original: number | null;
  range_low: number | null;
  range_high: number | null;
  likelihood_score: number | null;
};

export type Country = { code: string; name: string; active: boolean };

export function listCountries(): Promise<Country[]> {
  return apiFetch<Country[]>("/countries");
}

export type Anomaly = {
  id: string;
  anomaly_type: string;
  composite_score: number | null;
  nlp_component: number | null;
  stat_component: number | null;
  // Fraction over/under comparable contracts. Absent on API deploys that
  // predate it, so callers must treat undefined as "not available".
  stat_deviation?: number | null;
  confidence: number | null;
  status: string;
};

export type ContractDetail = ContractSummary & {
  description: string | null;
  procurement_method: string | null;
  ingested_at: string;
  source?: "live" | "snapshot";
  predictions: Prediction[];
  anomalies: Anomaly[];
};

export type AnomalyWithContract = Anomaly & { contract: ContractSummary };

export type Page<T> = {
  total: number;
  limit: number;
  offset: number;
  source?: "live" | "snapshot";
  items: T[];
};

async function apiFetch<T>(path: string): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${API_URL}${path}`, {
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) {
      return staticFallback<T>(path);
    }
    return res.json();
  } catch {
    return staticFallback<T>(path);
  } finally {
    clearTimeout(timeout);
  }
}

export function listContracts(params: Record<string, string | number | boolean | undefined>) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") qs.set(k, String(v));
  }
  return apiFetch<Page<ContractSummary>>(`/contracts?${qs.toString()}`);
}

export function getContract(id: string) {
  return apiFetch<ContractDetail>(`/contracts/${id}`);
}

export function listAnomalies(params: Record<string, string | number | boolean | undefined>) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") qs.set(k, String(v));
  }
  return apiFetch<Page<AnomalyWithContract>>(`/anomalies?${qs.toString()}`);
}

export type ExtractionMethod = "pdf" | "link";

export type Extraction = {
  ocr_available: boolean;
  text_excerpt: string;
  suggested_title: string | null;
  suggested_amount: number | null;
  candidate_amounts: number[];
  warning: string | null;
};

export type Comparable = {
  id: string;
  title: string | null;
  buyer_name: string | null;
  amount_original: number;
  award_date: string | null;
};

export type Comparison = {
  reference_group: string;
  group_size: number;
  median_amount: number;
  submitted_amount: number;
  deviation_pct: number;
  zscore: number;
  zscore_flagged: boolean;
  iqr_flagged: boolean;
  verdict: "alta" | "revisar" | "normal";
  comparables: Comparable[];
};

// FastAPI sends a string for HTTPException and a list of {loc, msg} for
// validation errors; the list would otherwise print as "[object Object]".
function detailMessage(detail: unknown): string | null {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((d) => (d && typeof d === "object" && "msg" in d ? String(d.msg) : "")).filter(Boolean).join("; ");
  return null;
}

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function apiFetchForm<T>(path: string, form: FormData): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { method: "POST", body: form });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new ApiError(detailMessage(body?.detail) || `API ${path} devolvió ${res.status}`, res.status);
  }
  return res.json();
}

async function apiFetchJson<T>(path: string, payload: unknown): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new ApiError(detailMessage(body?.detail) || `API ${path} devolvió ${res.status}`, res.status);
  }
  return res.json();
}

export function extractAnalysis(method: ExtractionMethod, opts: { file?: File; link?: string }) {
  const form = new FormData();
  form.set("method", method);
  if (opts.file) form.set("file", opts.file);
  if (opts.link) form.set("link", opts.link);
  return apiFetchForm<Extraction>("/analyze/extract", form);
}

export function compareAnalysis(payload: {
  country: string;
  currency: string;
  amount: number;
  category?: string;
  buyer_name?: string;
}) {
  return apiFetchJson<Comparison>("/analyze/compare", payload);
}

export type Narrative = { available: boolean; narrative: string | null };

export function generateNarrative(text: string, comparisonSummary: string) {
  return apiFetchJson<Narrative>("/analyze/narrative", { text, comparison_summary: comparisonSummary });
}

export type YearPoint = { year: number; contracts: number; total_amount_usd: number; anomalies: number };
export type CategoryBreakdown = { category_code: string; contracts: number; total_amount_usd: number; anomalies: number };
export type CountryBreakdown = {
  country_code: string;
  contracts: number;
  total_amount_usd: number;
  anomalies: number;
  anomaly_rate: number;
};

export type DashboardSummary = {
  country_code: string | null;
  source?: "live" | "snapshot";
  total_contracts: number;
  total_amount_usd: number;
  total_anomalies: number;
  anomaly_rate: number;
  by_year: YearPoint[];
  by_category: CategoryBreakdown[];
  by_country: CountryBreakdown[];
  // Absent from API deploys that predate the heatmap.
  by_country_year?: CountryYearCell[];
};

export type CountryYearCell = {
  country_code: string;
  year: number;
  contracts: number;
  anomalies: number;
  anomaly_rate: number;
};

export function getDashboardSummary(country?: string) {
  const qs = country ? `?country=${country}` : "";
  return apiFetch<DashboardSummary>(`/dashboard/summary${qs}`);
}

export type BuyerRanking = {
  buyer_id: string;
  name: string;
  country_code: string;
  total_contracts: number;
  total_amount_usd: number;
  anomalies: number;
  anomaly_rate: number;
};

export type BuyerRankingList = { min_contracts: number; items: BuyerRanking[] };

export function getBestBuyers(country?: string, limit = 15) {
  const qs = new URLSearchParams();
  if (country) qs.set("country", country);
  qs.set("limit", String(limit));
  return apiFetch<BuyerRankingList>(`/rankings/buyers?${qs.toString()}`);
}

export function exportCsvUrl(params: { country?: string; category?: string; only_anomalous?: boolean }) {
  const qs = new URLSearchParams();
  if (params.country) qs.set("country", params.country);
  if (params.category) qs.set("category", params.category);
  if (params.only_anomalous) qs.set("only_anomalous", "true");
  return `${API_URL}/export/contracts.csv?${qs.toString()}`;
}

export type CitizenReport = { id: string; comment: string; stance: "flag" | "context"; created_at: string };

export function listCitizenReports(contractId: string) {
  return apiFetch<CitizenReport[]>(`/contracts/${contractId}/reports`);
}

export function submitCitizenReport(
  contractId: string,
  payload: { comment: string; stance: "flag" | "context"; website?: string; turnstile_token?: string | null },
) {
  return apiFetchJson<CitizenReport>(`/contracts/${contractId}/reports`, payload);
}

export type TenderPortal = { country_code: string; country_name: string; portal_name: string; portal_url: string };
export type TenderCategory = { category_code: string; contracts: number };
export type TenderBenchmark = {
  country_code: string;
  category_code: string;
  currency: string | null;
  sample_size: number;
  median_amount: number;
  typical_low: number;
  typical_high: number;
};

export function listTenderPortals() {
  return apiFetch<TenderPortal[]>("/tenders/portals");
}

export function listTenderCategories(country: string) {
  return apiFetch<TenderCategory[]>(`/tenders/categories?country=${country}`);
}

export async function getTenderBenchmark(country: string, category: string) {
  const path = `/tenders/benchmark?country=${country}&category=${encodeURIComponent(category)}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${API_URL}${path}`, { signal: controller.signal });
    if (!res.ok) return staticFallback<TenderBenchmark>(path);
    return res.json();
  } catch {
    return staticFallback<TenderBenchmark>(path);
  } finally {
    clearTimeout(timeout);
  }
}

// --- Provider favoritism & market concentration ---

export type ProviderStats = {
  total_providers: number;
  total_contracts: number;
  total_spending_usd: number;
  hhi_concentration: number;
  top_10_share: number;
};

export type ProviderDetail = {
  provider_name: string;
  country_code: string;
  total_contracts: number;
  total_spending_usd: number;
  market_share: number;
  spending_share: number;
  avg_contract_value_usd: number;
  anomaly_rate: number;
  repeat_buyer_count: number;
};

export type PriceFavoritismPoint = {
  provider_name: string;
  year: number;
  avg_contract_value_usd: number;
  market_baseline_usd: number;
  markup_percent: number;
};

export type GeographicPattern = {
  provider_name: string;
  country_code: string;
  contracts: number;
  total_spending_usd: number;
  market_share_in_country: number;
};

export type TemporalCluster = {
  provider_name: string;
  award_date: string;
  buyer_name: string;
  contract_amount_usd: number;
  consecutive_awards: number;
};

function providerQuery(country?: string, extra: Record<string, string | number> = {}) {
  const qs = new URLSearchParams();
  if (country) qs.set("country", country);
  for (const [k, v] of Object.entries(extra)) qs.set(k, String(v));
  const s = qs.toString();
  return s ? `?${s}` : "";
}

export function getProviderStats(country?: string) {
  return apiFetch<ProviderStats>(`/providers/stats${providerQuery(country)}`);
}

export function getTopProviders(country?: string, limit = 20) {
  return apiFetch<ProviderDetail[]>(`/providers/top${providerQuery(country, { limit })}`);
}

export function getPriceFavoritism(country?: string, startYear = 2023, endYear = 2025) {
  return apiFetch<PriceFavoritismPoint[]>(
    `/providers/price-favoritism${providerQuery(country, { start_year: startYear, end_year: endYear })}`,
  );
}

export function getGeographicFavoritism() {
  return apiFetch<GeographicPattern[]>("/providers/geographic");
}

export function getTemporalPatterns(country?: string) {
  return apiFetch<TemporalCluster[]>(`/providers/temporal-patterns${providerQuery(country)}`);
}


export type BuyerHistory = {
  contracts: number;
  median_amount: number | null;
  currency: string | null;
  anomaly_rate: number | null;
};

export type Opportunity = {
  id: string;
  country_code: string;
  source: string;
  title: string;
  description: string | null;
  buyer_name: string | null;
  region: string | null;
  category: string | null;
  procurement_method: string | null;
  currency: string | null;
  estimated_amount: number | null;
  published_at: string | null;
  deadline: string;
  for_smes: boolean | null;
  url: string;
  buyer_history: BuyerHistory | null;
};

export type OpportunityPage = {
  total: number;
  items: Opportunity[];
  counts_by_country: Record<string, number>;
  sources: Record<string, string>;
};

export function listOpportunities(params: Record<string, string | number | boolean | undefined>) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "" && v !== false) qs.set(k, String(v));
  }
  return apiFetch<OpportunityPage>(`/opportunities?${qs.toString()}`);
}

export type Channel = { role: "procurement" | "oversight"; name: string; url: string };
export type InquiryKind = "consulta" | "reclamo" | "alerta";
export type InquiryReceipt = { code: string; status: string; channels: Channel[] };
export type InquiryStatus = {
  code: string;
  kind: InquiryKind;
  country_code: string;
  status: "recibido" | "en_revision" | "derivado" | "cerrado";
  response: string | null;
  created_at: string;
  updated_at: string;
  channels: Channel[];
};

export function submitInquiry(payload: {
  kind: InquiryKind;
  country_code: string;
  process_reference?: string;
  institution?: string;
  contract_id?: string;
  opportunity_id?: string;
  subject: string;
  body: string;
  contact_email?: string;
  website?: string;
  turnstile_token?: string | null;
}) {
  return apiFetchJson<InquiryReceipt>("/inquiries", payload);
}

export async function getInquiry(code: string): Promise<InquiryStatus | null> {
  const res = await fetch(`${API_URL}/inquiries/${encodeURIComponent(code.trim())}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new ApiError(body?.detail || `API devolvió ${res.status}`, res.status);
  }
  return res.json();
}

// --- Territorios -----------------------------------------------------------

export type TerritoryLevel = "region" | "department" | "municipality";

export type TerritoryIndicator = {
  key: string;
  label: string;
  sector: string;
  value: number;
  national_value: number | null;
  unit: string;
  worse_when: "high" | "low";
  year: number;
  peer_percentile: number | null;
  source: string;
  source_url: string;
};

export type TerritoryPriority = TerritoryIndicator & {
  local_contract_share: number | null;
  national_contract_share: number | null;
};

export type SectorSpend = {
  sector: string;
  contracts: number;
  contract_share: number;
  amount: number;
  amount_share: number;
  currency: string | null;
  national_contract_share?: number | null;
};

export type FlaggedContract = {
  contract_id: string;
  title: string | null;
  buyer?: string | null;
  amount: number | null;
  currency: string | null;
  anomaly_type: string;
};

export type Failures = {
  anomalies: number;
  anomaly_rate: number | null;
  national_anomaly_rate: number | null;
  flagged_contracts: FlaggedContract[];
  inquiries: number;
};

export type OpenCall = {
  id: string;
  title: string;
  buyer?: string | null;
  deadline: string;
  url: string;
  estimated_amount: number | null;
  currency: string | null;
};

export type TerritoryListItem = {
  id: string;
  level: TerritoryLevel;
  name: string;
  code: string;
  headline: TerritoryIndicator | null;
  linked_contracts: number;
};

export type TerritoryProfile = {
  id: string;
  country_code: string;
  level: TerritoryLevel;
  code: string;
  name: string;
  parent: { id: string; name: string; level: TerritoryLevel } | null;
  indicators: TerritoryIndicator[];
  priorities: TerritoryPriority[];
  worsening: (TerritoryIndicator & { previous_value: number; previous_year: number })[];
  spending: { linked_contracts: number; sectors: SectorSpend[] };
  failures: Failures;
  open_calls: OpenCall[];
};

export type InstitutionListItem = {
  id: string;
  name: string;
  contracts: number;
  anomaly_rate: number;
  local_government: boolean;
};

export type InstitutionProfile = {
  id: string;
  name: string;
  country_code: string;
  local_government: boolean;
  territory: { id: string; name: string; level: TerritoryLevel } | null;
  contracts: number;
  median_amount: number | null;
  currency: string | null;
  spending: SectorSpend[];
  failures: Failures;
  open_calls: OpenCall[];
};

export type TerritoriesOverview = {
  countries: Record<string, { territories_with_indicators: number; linked_contracts: number }>;
  sectors: string[];
};

function query(params: Record<string, string | number | boolean | undefined>) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") qs.set(k, String(v));
  return qs.toString();
}

export function getTerritoriesOverview() {
  return apiFetch<TerritoriesOverview>("/territories/overview");
}

export function listTerritories(params: { country: string; level?: string; q?: string; limit?: number; offset?: number }) {
  return apiFetch<{ total: number; items: TerritoryListItem[] }>(`/territories?${query(params)}`);
}

export function listInstitutions(params: { country: string; q?: string; limit?: number; offset?: number }) {
  return apiFetch<{ total: number; items: InstitutionListItem[] }>(`/institutions?${query(params)}`);
}

async function getOrNull<T>(path: string): Promise<T | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${API_URL}${path}`, {
      cache: "no-store",
      signal: controller.signal,
    });
    if (res.status === 404) return null;
    if (!res.ok) return staticFallback<T>(path);
    return res.json();
  } catch {
    return staticFallback<T>(path);
  } finally {
    clearTimeout(timeout);
  }
}

export function getTerritory(id: string) {
  return getOrNull<TerritoryProfile>(`/territories/${encodeURIComponent(id)}`);
}

export function getInstitution(id: string) {
  return getOrNull<InstitutionProfile>(`/institutions/${encodeURIComponent(id)}`);
}

// --- Contract map (dashboard graph) -------------------------------------------

/** Contracts, value in the country's own currency (0 with no country), and how
 * many carry an open alert. */
export type MapTotals = { contracts: number; value: number; flagged: number };

export type ContractMap = {
  metric: "contracts" | "value";
  currency: string | null;
  total: MapTotals;
  shown: MapTotals;
  countries: ({ code: string } & MapTotals)[];
  buyers: ({ id: string; name: string; country_code: string; main_sector: string | null } & MapTotals)[];
  sectors: ({ key: string } & MapTotals)[];
  links: ({ buyer_id: string; sector: string } & MapTotals)[];
};

export function getContractMap(params: { country?: string; only_anomalous?: boolean; metric?: string; limit?: number }) {
  return apiFetch<ContractMap>(`/graph/contracts?${query(params)}`);
}
