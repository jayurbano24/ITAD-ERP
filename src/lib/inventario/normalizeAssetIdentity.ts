const BRAND_CANONICAL: Record<string, string> = {
  dell: 'Dell',
  'dell inc': 'Dell',
  'dell inc.': 'Dell',
  lenovo: 'Lenovo',
  apple: 'Apple',
  hp: 'HP',
  'hewlett packard': 'HP',
  'hewlett-packard': 'HP',
  microsoft: 'Microsoft',
  acer: 'Acer',
  asus: 'Asus',
  samsung: 'Samsung',
}

const MODEL_CANONICAL: Record<string, string> = {
  'laptitude -5420': 'Latitude 5420',
  'laptitude-5420': 'Latitude 5420',
  'laptitude 5420': 'Latitude 5420',
  'laptitude5420': 'Latitude 5420',
  'latitude-5420': 'Latitude 5420',
  'latitude5420': 'Latitude 5420',
  'thinkpad-t14 gen-1': 'ThinkPad T14 Gen 1',
  'thinkpad-t14 gen-2': 'ThinkPad T14 Gen 2',
  'thinkpad-p15 gen-1': 'ThinkPad P15 Gen 1',
}

function collapseKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/\s*-\s*/g, '-')
    .trim()
}

export function normalizeManufacturer(value?: string | null): string | null {
  const raw = (value ?? '').trim()
  if (!raw) return null

  const lowered = raw.toLowerCase().replace(/\s+/g, ' ')
  if (BRAND_CANONICAL[lowered]) return BRAND_CANONICAL[lowered]

  if (lowered.includes('dell')) return 'Dell'
  if (lowered.includes('lenovo')) return 'Lenovo'
  if (lowered.includes('hewlett') || lowered === 'hp' || lowered.startsWith('hp ')) return 'HP'
  if (lowered.includes('apple') || lowered.includes('macbook')) return 'Apple'
  if (lowered.includes('microsoft') || lowered.includes('surface')) return 'Microsoft'

  return raw.replace(/\s+/g, ' ').trim()
}

export function normalizeAssetModel(
  value?: string | null,
  manufacturer?: string | null
): string | null {
  const raw = (value ?? '').trim()
  if (!raw) return null

  const exact = MODEL_CANONICAL[collapseKey(raw)]
  if (exact) return exact

  let model = raw.replace(/\blaptitude\b/gi, 'Latitude')

  const latitudeMatch = model.match(/^latitude\s*[-]?\s*(\d{3,5}[a-z]?)$/i)
  if (latitudeMatch) {
    return `Latitude ${latitudeMatch[1]}`
  }

  model = model.replace(/([A-Za-z])(\d)/g, '$1 $2')
  model = model.replace(/(\d)([A-Za-z])/g, '$1 $2')
  model = model.replace(/\s*-\s*/g, ' ').replace(/\s+/g, ' ').trim()

  const afterSpace = MODEL_CANONICAL[collapseKey(model)]
  if (afterSpace) return afterSpace

  model = model.replace(/\bGen\s*(\d+)i\b/gi, 'Gen $1')
  model = model.replace(/\bGen(\d+)\b/gi, 'Gen $1')

  if (/^thinkpad\b/i.test(model)) {
    model = model.replace(/^thinkpad\b/i, 'ThinkPad').replace(/\bgen\b/g, 'Gen')
  }

  const mfg = (manufacturer ?? '').toLowerCase()
  if (mfg.includes('dell') && /^latitude\s+\d/i.test(model)) {
    return model.replace(/^latitude\b/i, 'Latitude')
  }

  return model.trim() || null
}

export function normalizeAssetIdentity(
  manufacturer?: string | null,
  model?: string | null
): { manufacturer: string | null; model: string | null } {
  const normalizedManufacturer = normalizeManufacturer(manufacturer)
  const normalizedModel = normalizeAssetModel(model, normalizedManufacturer ?? manufacturer)
  return { manufacturer: normalizedManufacturer, model: normalizedModel }
}

const LAPTOP_INFERENCE =
  /\b(thinkpad|latitude|laptitude|surface\s*laptop|macbook|zbook|zb\w*pk|elitebook|probook|ideapad|yoga|spectre|envy|chromebook|ultrabook|notebook)\b|chassis\s*type:\s*laptop|\blaptop\b|pavilion\s*\d|inspiron\s*\d{2,4}|xps\s*\d{2,4}/i

const DESKTOP_INFERENCE =
  /\b(optiplex|precision\s*tower|poweredge|proliant|thinkcentre|imac\s*pro|mac\s*mini|desktop|torre)\b/i

function titleCaseAssetType(value: string): string {
  const t = value.trim().toLowerCase()
  if (t === 'laptop') return 'Laptop'
  if (t === 'desktop') return 'Desktop'
  if (t === 'servidor' || t === 'server') return 'Servidor'
  if (t === 'tablet') return 'Tablet'
  if (t === 'monitor') return 'Monitor'
  return value.trim()
}

/** Corrige «Equipo» genérico usando marca/modelo; devuelve tipo canónico para UI y agrupación. */
export function resolveCanonicalAssetType(
  assetType?: string | null,
  manufacturer?: string | null,
  model?: string | null
): string {
  const raw = (assetType ?? '').trim()
  const lowered = raw.toLowerCase()
  if (lowered && lowered !== 'equipo' && lowered !== 'sin tipo' && lowered !== 'n/a') {
    return titleCaseAssetType(raw)
  }

  const blob = `${manufacturer ?? ''} ${model ?? ''}`
  if (LAPTOP_INFERENCE.test(blob)) return 'Laptop'
  if (DESKTOP_INFERENCE.test(blob)) return 'Desktop'

  return raw || 'Equipo'
}

export function isGenericAssetType(assetType?: string | null): boolean {
  const t = (assetType ?? '').trim().toLowerCase()
  return !t || t === 'equipo' || t === 'sin tipo' || t === 'n/a'
}