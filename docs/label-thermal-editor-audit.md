# Auditoría — Editor de etiquetas térmicas (TC-ERP)

**Fecha:** 2025-11-28  
**Alcance:** TSC TE200 (203 DPI), 50×25 mm; extensible a otros perfiles en `PRODUCT_LABEL_PRINTERS`.

## 1. Componentes actuales (pre-refactor)

| Área | Archivos |
|------|----------|
| HTML impresión + perfiles | `src/lib/inventario/productLabelPrint.ts` |
| Ventana impresión / calibración | `src/app/dashboard/inventario/bodega/etiqueta-imprimir/page.tsx` |
| Controles calibración | `src/app/dashboard/inventario/bodega/etiqueta-imprimir/LabelPrintCalibrationPanel.tsx` |
| Modal bodega (preview distinto) | `src/app/dashboard/inventario/bodega/components/ProductLabelModal.tsx` |
| Prueba TSC | `src/app/dashboard/inventario/bodega/imprimir-prueba/page.tsx` |

## 2. Causa raíz (diagnóstico)

1. **Sistema de coordenadas incorrecto.** El diseño TSC se posicionaba con `position: absolute; left: 50mm` y `transform-origin: top left` + `rotate(90°)`. Los ajustes del usuario (`offsetXmm` / `offsetYmm`) se aplicaban a `left`/`top` del elemento **ya definido en espacio del pivote de rotación**, no en el plano físico del papel (origen arriba-izquierda, +X derecha, +Y abajo).

2. **Rotación duplicada / mezclada.** Hoja de estilos fija `rotate(90deg)` en `.label-stage .label` y JavaScript añadía `rotate(90 + extra)°` por inline. Además `printRotate90` del perfil mezclaba orientación de **rollo/driver** con **rotación de calibración del contenido**.

3. **`autoFit` acoplado al desplazamiento.** `scrollHeight → left (mm)` recalculaba el pivote en cada aplicación, competía con la calibración y hacía que el movimiento fuera poco predecible.

4. **Dos motores de preview.** El modal de bodega renderiza en píxeles sin el mismo montaje 50×25 mm + rotación que el iframe de impresión → la vista del modal **no** es WYSIWYG respecto al papel.

5. **Conversión px↔mm.** Se usaba `96 CSS px/pulgada` (correcto para CSS `mm` en Chrome). No es 203 DPI de la TSC, pero es coherente con impresión HTML @ 100% — **no** era la causa principal del desajuste direccional.

6. **Capa `label-calib` sin contrato claro.** Se introdujo como contenedor de `translate` pero el posicionamiento efectivo volvió a `left`/`top` del hijo rotado.

## 3. Arquitectura corregida

Tres capas en DOM (misma geometría preview = impresión):

- **Capa 1 — `label-paper`:** solo dimensiones físicas (50×25 mm), sin transformar.
- **Capa 2 — montaje:** `positionXmm`, `positionYmm` respecto al **centro del papel**.
- **Capa 3 — rotación:** `baseRotationDeg` (perfil) + `fineRotationDeg` (usuario), giro alrededor del **centro geométrico del contenido** (`transform-origin: center center`).

Orden conceptual: traslación del montaje en coordenadas de papel, luego rotación del contenido alrededor de su centro.

Motor puro: `src/lib/inventario/label-engine/`.

## 4. Persistencia

Perfil v2 en `localStorage` (`itad-label-print-calibration-v2:<printerId>`) con migración desde v1 (`offsetXmm` → `positionXmm`, etc.).

## 5. Validación física (pendiente operador)

Chrome: TSC TE200, papel 50×25 mm, escala 100 %, márgenes ninguno, 1 copia. Windows: predeterminada USB, no puerto FILE.

## 6. Rollback

Restaurar `productLabelPrint.ts` y `etiqueta-imprimir` desde Git anterior; claves v2 de localStorage son ignorables (v1 migra automáticamente).

## 7. Archivos tocados (refactor)

| Nuevo / modificado |
|------------------|
| `src/lib/inventario/label-engine/*` — motor geométrico puro |
| `src/lib/inventario/productLabelPrint.ts` — HTML impresión + API |
| `src/app/.../etiqueta-imprimir/page.tsx` — editor + preview |
| `src/app/.../etiqueta-imprimir/LabelEditor.tsx` |
| `src/app/.../etiqueta-imprimir/hooks/useLabelDrag.ts` |
| `scripts/test-label-geometry.ts` |
| Eliminado: `LabelPrintCalibrationPanel.tsx` |

## 8. Pruebas

```bash
npm run test:label-geometry
```

31 tests · nudge en 0/90/180/270/45/135°, px→mm, centrado, bounds, montaje CSS.

## 9. Validación física (operador)

Imprimir etiqueta de prueba y activo real en TSC TE200; verificar lectura de código de barras y alineación tras calibración. **No sustituye** las pruebas automatizadas.

## 10. Driver Chrome / Windows (manual)

- Impresora: **TSC TE200 (USB)**, no FILE.
- Papel: **50×25 mm**, escala **100 %**, márgenes **ninguno**, **1** copia.
- Predeterminada Windows = TSC USB.