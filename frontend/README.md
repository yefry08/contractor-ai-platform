# Contractor AI — Frontend (Fase 1)

Next.js mínimo que consume la API de `../backend`. Búsqueda de contratos,
explorador de anomalías, y vista de detalle por contrato.

## Arrancar en local

```bash
cp .env.local.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:8000
npm install
npm run dev
```

Requiere que el backend (`../backend`) esté corriendo en el puerto 8000.

## Mantenimiento temporal de datos

Las rutas que dependen de la base de datos muestran una página de mantenimiento hasta el 2 de diciembre de 2026 (UTC), sin consultar la API durante ese período. Las rutas informativas, como `/datos`, siguen disponibles. Para cambiar el vencimiento, configura `DATA_MAINTENANCE_UNTIL` como una fecha ISO 8601; por ejemplo, `2026-12-03T00:00:00Z`.
