import { computed, ref, watch } from 'vue'
import { readJSON, writeJSON } from '../lib/storage'
import { createSeedSettings } from '../lib/seedEntries'
import { DEMO_DATA_ENABLED, STORAGE_SUFFIX } from '../lib/demoMode'
import type { ExemptPeriod, RequirementEntry, RequirementSchedule } from '../config/types'

const STORAGE_KEY = `work-search-log:settings:v2${STORAGE_SUFFIX}`
// Unsuffixed: a demo build returns its fixture before ever reaching the
// migration, so there is no demo-scoped legacy profile to read.
const LEGACY_KEY = 'work-search-log:settings:v1'

export interface Settings {
  /**
   * Whose log this is, for the printed header. Deliberately the only personal
   * detail kept: a browser-only app has nowhere safe to hold an SSN or a claim
   * number, since any key protecting them would sit in the same storage.
   */
  name: string
  /** Null until the claimant picks one; the generic config stands in meanwhile. */
  stateCode: string | null
  requirements: RequirementEntry[]
  exemptPeriods: ExemptPeriod[]
  /** ISO timestamp the setup step was finished or dismissed. Null means never shown. */
  onboardedAt: string | null
  /** The claimant's own Site or source options, offered after the state config's. */
  customSites: string[]
}

/**
 * No preset weekly count, deliberately. The required number varies by state, by
 * county, and by claimant, and it appears on the claimant's determination letter
 * — guessing it would be worse than showing nothing.
 */
function blankSettings(): Settings {
  return {
    name: '',
    stateCode: null,
    requirements: [],
    exemptPeriods: [],
    onboardedAt: null,
    customSites: [],
  }
}

/** Trimmed, non-empty, first occurrence kept; anything that isn't a list reads as none. */
function cleanSites(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const sites: string[] = []
  for (const item of value) {
    if (typeof item !== 'string') continue
    const site = item.trim()
    if (site && !sites.includes(site)) sites.push(site)
  }
  return sites
}

function migrateLegacy(): Settings | null {
  const legacy = readJSON<{ minPerWeek?: unknown } | null>(LEGACY_KEY, null)
  const minPerWeek = legacy?.minPerWeek
  if (typeof minPerWeek !== 'number' || !Number.isFinite(minPerWeek)) return null
  return {
    name: '',
    stateCode: null,
    // Epoch-dated so it covers every week already logged, matching the single
    // fixed count those weeks were scored against before schedules existed.
    requirements: [{ effective: '1970-01-01', total: minPerWeek, minEmployerContacts: null }],
    exemptPeriods: [],
    onboardedAt: null,
    customSites: [],
  }
}

function loadSettings(): Settings {
  const stored = readJSON<Partial<Settings> | null>(STORAGE_KEY, null)
  if (stored) {
    return {
      name: typeof stored.name === 'string' ? stored.name : '',
      stateCode: typeof stored.stateCode === 'string' ? stored.stateCode : null,
      requirements: Array.isArray(stored.requirements) ? stored.requirements : [],
      exemptPeriods: Array.isArray(stored.exemptPeriods) ? stored.exemptPeriods : [],
      onboardedAt: typeof stored.onboardedAt === 'string' ? stored.onboardedAt : null,
      customSites: cleanSites(stored.customSites),
    }
  }
  // Below the `stored` branch on purpose: a real profile always wins, so a demo
  // build never overwrites settings someone has already entered. The seeded
  // requirement lives in the fixture, not in blankSettings() — outside this
  // flag the app still presumes no weekly number at all.
  if (DEMO_DATA_ENABLED) return { ...blankSettings(), ...createSeedSettings() }
  return migrateLegacy() ?? blankSettings()
}

const settings = ref<Settings>(loadSettings())

watch(
  settings,
  (value) => {
    writeJSON(STORAGE_KEY, value)
  },
  { deep: true },
)

const schedule = computed<RequirementSchedule>(() => ({
  requirements: settings.value.requirements,
  exemptPeriods: settings.value.exemptPeriods,
}))

/**
 * Records a weekly requirement taking effect on `effective` — normally the start
 * of the current week, so that correcting the number going forward never
 * retroactively marks already-logged weeks as failing.
 */
function setWeeklyRequirement(
  effective: string,
  total: number | null,
  minEmployerContacts: number | null = null,
) {
  const existing = settings.value.requirements.find((r) => r.effective === effective)
  if (existing) {
    existing.total = total
    existing.minEmployerContacts = minEmployerContacts
  } else {
    settings.value.requirements = [
      ...settings.value.requirements,
      { effective, total, minEmployerContacts },
    ].sort((a, b) => a.effective.localeCompare(b.effective))
  }
}

function setStateCode(code: string | null) {
  settings.value.stateCode = code
}

function setName(name: string) {
  settings.value.name = name.trim()
}

function setCustomSites(sites: string[]) {
  settings.value.customSites = cleanSites(sites)
}

/**
 * Marks setup as seen. Called whether it was filled in or dismissed, so someone
 * who'd rather not answer isn't asked again every visit.
 */
function markOnboarded() {
  settings.value.onboardedAt = new Date().toISOString()
}

/** True on a first run, when setup hasn't been shown yet. */
const needsOnboarding = computed(() => settings.value.onboardedAt === null)

export function useSettings() {
  return {
    settings,
    schedule,
    needsOnboarding,
    setWeeklyRequirement,
    setStateCode,
    setName,
    setCustomSites,
    markOnboarded,
  }
}
