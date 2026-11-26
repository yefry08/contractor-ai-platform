import { AnalyzeWizard } from "@/components/analyze-wizard";
import { AnalyzeOnboarding } from "@/components/analyze-onboarding";
import { ModelComparison } from "@/components/model-comparison";
import { AnalyzeOffline } from "@/components/analyze-offline";
import { getServerT } from "@/lib/i18n-server";
import { DataMaintenance } from "@/components/data-maintenance";
import { isDataMaintenanceMode } from "@/lib/data-maintenance";

export const metadata = {
  title: "Analizar un contrato — Contractor AI",
};

export default async function AnalyzePage() {
  if (isDataMaintenanceMode()) return <DataMaintenance />;

  const { t } = await getServerT();

  return (
    <>
      <a href="/" className="wizard-back">
        ← {t("common.backHome")}
      </a>
      <h1>{t("analyze.title")}</h1>
      <p className="subtitle">{t("analyze.lead")}</p>

      <AnalyzeOnboarding />

      <AnalyzeWizard />

      <AnalyzeOffline />

      <hr style={{ margin: "40px 0", border: "none", borderTop: "1px solid var(--border)" }} />

      <ModelComparison />
    </>
  );
}
