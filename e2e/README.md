# E2E — editor de etiquetas TSC

## Requisitos

1. Servidor dev en `http://127.0.0.1:3300` (`npm run dev`).
2. Chromium de Playwright (`npx playwright install chromium`).
3. Sesión autenticada:
   - Variables `PLAYWRIGHT_TEST_EMAIL` y `PLAYWRIGHT_TEST_PASSWORD` en `.env.local`, **o**
   - Archivo generado `e2e/.auth/user.json` (lo crea `global-setup` en el primer run con credenciales).

## Ejecución

```bash
npm run test:e2e:label
# Gate completo (unit + dom + instanceof + e2e):
npm run test:label-gate
```

Evidencias: capturas en `e2e-results/evidence-*.png` y reporte HTML en `e2e-report/`.