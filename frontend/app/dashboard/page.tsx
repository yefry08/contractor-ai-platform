import { getDashboardSummary, getBestBuyers, exportCsvUrl, CountryBreakdown } from "@/lib/api";
import { ColumnsChart, RateChart, SplitBarsChart, TableView, type Datum, type RatePoint, type SplitRow } from "@/components/viz/charts";
import { Heatmap } from "@/components/ui/heatmap";
import { MIN_RELIABLE_CONTRACTS } from "@/lib/thresholds";
import { ProviderFavoritismSection } from "@/components/provider-favoritism";
import { ContractsGraph } from "@/components/contracts-graph";
import { COUNTRIES, COUNTRY_NAMES } from "@/lib/countries";
import { getServerT } from "@/lib/i18n-server";
import { DataMaintenance } from "@/components/data-maintenance";
import { isDataMaintenanceMode } from "@/lib/data-maintenance";


function fmtCompactUsd(n: number) {
  if (n <= 0) return "$0";
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}K`;
  return `$${n.toFixed(0)}`;
}

function fmtPct(n: number) {
  return `${(n * 100).toFixed(1)}%`;
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  if (isDataMaintenanceMode()) return <DataMaintenance />;

  const country = sp.country || undefined;

  const [summary, buyers, { t, locale }] = await Promise.all([
    getDashboardSummary(country),
    getBestBuyers(country, 12),
    getServerT(),
  ]);

  const num = (n: number) => n.toLocaleString(locale);
  const pct = (n: number) => `${(n * 100).toLocaleString(locale, { maximumFractionDigits: 1 })}%`;
  const anomaliesOf = (anomalies: number, contracts: number) =>
    t("dashboard.anomaliesDetail", { n: num(anomalies), rate: pct(contracts ? anomalies / contracts : 0) });

  const yearData: Datum[] = summary.by_year.map((y) => ({
    label: String(y.year),
    value: y.contracts,
    display: num(y.contracts),
    detail: anomaliesOf(y.anomalies, y.contracts),
  }));

  const ratePoints: RatePoint[] = summary.by_year.map((y) => {
    const rate = y.contracts ? y.anomalies / y.contracts : 0;
    return {
      label: String(y.year),
      rate,
      contracts: y.contracts,
      display: pct(rate),
      detail: t("dashboard.rateDetail", { a: num(y.anomalies), n: num(y.contracts) }),
    };
  });

  const splitOf = (label: string, contracts: number, anomalies: number): SplitRow => ({
    label,
    total: contracts,
    flagged: anomalies,
    detail: `${t("dashboard.rateDetail", { a: num(anomalies), n: num(contracts) })} · ${pct(contracts ? anomalies / contracts : 0)}`,
  });
  const categoryRows = summary.by_category.map((c) => splitOf(c.category_code, c.contracts, c.anomalies));
  const countryRows = summary.by_country.map((c: CountryBreakdown) =>
    splitOf(COUNTRY_NAMES[c.country_code] ?? c.country_code, c.contracts, c.anomalies),
  );
  const splitNames: [string, string] = [t("dashboard.seriesClean"), t("dashboard.seriesFlagged")];
  const splitTable = (rows: SplitRow[], first: string) => (
    <TableView
      caption={t("dashboard.tableView")}
      headers={[first, t("dashboard.colContracts"), t("dashboard.colAnomalies"), t("dashboard.colRate")]}
      rows={[...rows]
        .sort((a, b) => b.total - a.total)
        .map((r) => [r.label, num(r.total), num(r.flagged), pct(r.total ? r.flagged / r.total : 0)])}
    />
  );

  const scope = country
    ? t("dashboard.scopeCountry", { country: COUNTRY_NAMES[country] ?? country })
    : t("dashboard.scopeAll", { count: COUNTRIES.length });

  return (
    <>
      <h1>{t("dashboard.title")}</h1>
      <p className="subtitle">
        {t("dashboard.subtitle", { n: summary.total_contracts.toLocaleString(locale), scope })}
      </p>

      <form className="filters" method="get">
        <select name="country" defaultValue={country ?? ""}>
          <option value="">{t("dashboard.allCountries")}</option>
          {Object.entries(COUNTRY_NAMES).map(([code, name]) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
        <button type="submit">{t("dashboard.filter")}</button>
        <a className="wizard-btn-secondary" style={{ textDecoration: "none" }} href={exportCsvUrl({ country })}>
          {t("dashboard.downloadCsv")}
        </a>
      </form>

      <div className="metrics-strip">
        <div className="metric-card">
          <div className="metric-value">{summary.total_contracts.toLocaleString(locale)}</div>
          <div className="metric-label">{t("dashboard.metricContracts")}</div>
        </div>
        <div className="metric-card">
          <div className="metric-value">{fmtCompactUsd(summary.total_amount_usd)}</div>
          <div className="metric-label">{t("dashboard.metricAmount")}</div>
        </div>
        <div className="metric-card">
          <div className="metric-value">{summary.total_anomalies.toLocaleString(locale)}</div>
          <div className="metric-label">{t("dashboard.metricAnomalies")}</div>
        </div>
        <div className="metric-card">
          <div className="metric-value">{fmtPct(summary.anomaly_rate)}</div>
          <div className="metric-label">{t("dashboard.metricRate")}</div>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="card dashboard-chart-card">
          <h3>{t("dashboard.chartContractsByYear")}</h3>
          <ColumnsChart data={yearData} label={t("dashboard.chartContractsByYear")} locale={locale} />
          <TableView
            caption={t("dashboard.tableView")}
            headers={[t("dashboard.colYear"), t("dashboard.colContracts")]}
            rows={yearData.map((d) => [d.label, d.display])}
          />
        </div>
        <div className="card dashboard-chart-card">
          <h3>{t("dashboard.chartRateByYear")}</h3>
          <RateChart
            points={ratePoints}
            average={summary.anomaly_rate}
            averageLabel={t("dashboard.averageRate", { rate: pct(summary.anomaly_rate) })}
            minReliable={MIN_RELIABLE_CONTRACTS}
            label={t("dashboard.chartRateByYear")}
          />
          <p className="vz-note">{t("dashboard.smallSampleNote", { min: MIN_RELIABLE_CONTRACTS })}</p>
          <TableView
            caption={t("dashboard.tableView")}
            headers={[t("dashboard.colYear"), t("dashboard.colRate")]}
            rows={ratePoints.map((p) => [p.label, `${p.display} (${p.detail})${p.contracts < MIN_RELIABLE_CONTRACTS ? " *" : ""}`])}
          />
        </div>
        <div className="card dashboard-chart-card">
          <h3>{t("dashboard.chartTopCategories")}</h3>
          <SplitBarsChart rows={categoryRows} names={splitNames} label={t("dashboard.chartTopCategories")} locale={locale} />
          {splitTable(categoryRows, t("dashboard.colCategory"))}
        </div>
        {!country && countryRows.length > 0 && (
          <div className="card dashboard-chart-card">
            <h3>{t("dashboard.chartCountryComparison")}</h3>
            <SplitBarsChart rows={countryRows} names={splitNames} label={t("dashboard.chartCountryComparison")} locale={locale} />
            {splitTable(countryRows, t("dashboard.colCountry"))}
          </div>
        )}
      </div>

      <hr style={{ margin: "40px 0", border: "none", borderTop: "1px solid var(--border)" }} />

      <ContractsGraph initialCountry={country} />

      {!country && summary.by_country_year && (
        <div className="card dashboard-chart-card" style={{ marginBottom: 30 }}>
          <h3>{t("heatmap.title")}</h3>
          <p className="heatmap-note">{t("heatmap.note", { min: MIN_RELIABLE_CONTRACTS })}</p>
          <Heatmap cells={summary.by_country_year} />
        </div>
      )}

      <h2 className="wizard-subtitle">
        {t("dashboard.bestTitle")}
        {country ? ` — ${COUNTRY_NAMES[country] ?? country}` : ""}
      </h2>
      <p className="wizard-note" style={{ marginBottom: 14 }}>
        {t("dashboard.bestNote", { min: buyers.min_contracts })}
      </p>

      {buyers.items.length === 0 ? (
        <p className="wizard-note">{t("dashboard.bestEmpty", { min: buyers.min_contracts })}</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>{t("dashboard.colInstitution")}</th>
              <th>{t("dashboard.colCountry")}</th>
              <th>{t("dashboard.colContracts")}</th>
              <th>{t("dashboard.colAmount")}</th>
              <th>{t("dashboard.colAnomalies")}</th>
              <th>{t("dashboard.colRate")}</th>
            </tr>
          </thead>
          <tbody>
            {buyers.items.map((b, i) => (
              <tr key={b.buyer_id}>
                <td>{i + 1}</td>
                <td>{b.name}</td>
                <td>{b.country_code}</td>
                <td>{b.total_contracts.toLocaleString(locale)}</td>
                <td>{fmtCompactUsd(b.total_amount_usd)}</td>
                <td>{b.anomalies}</td>
                <td>
                  <span className={`badge ${b.anomaly_rate === 0 ? "wizard-verdict-normal" : "wizard-verdict-revisar"}`}>
                    {fmtPct(b.anomaly_rate)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <hr style={{ margin: "40px 0", border: "none", borderTop: "1px solid var(--border)" }} />

      <ProviderFavoritismSection initialCountry={country} initialYear={2023} />
    </>
  );
}
