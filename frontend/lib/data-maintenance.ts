const DEFAULT_DATA_MAINTENANCE_UNTIL = "2026-12-02T00:00:00Z";

export function isDataMaintenanceMode(): boolean {
  const until = process.env.DATA_MAINTENANCE_UNTIL ?? DEFAULT_DATA_MAINTENANCE_UNTIL;
  const deadline = Date.parse(until);

  if (!Number.isFinite(deadline)) {
    throw new Error(`Invalid DATA_MAINTENANCE_UNTIL value: ${until}`);
  }

  return Date.now() < deadline;
}
