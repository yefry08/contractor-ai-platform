import { getServerT } from "@/lib/i18n-server";

export async function DataMaintenance() {
  const { t } = await getServerT();

  return (
    <section className="card" role="status">
      <h1>{t("maintenance.title")}</h1>
      <p>{t("maintenance.message")}</p>
      <p>
        <a href="/datos">{t("maintenance.studies")}</a>
      </p>
    </section>
  );
}
