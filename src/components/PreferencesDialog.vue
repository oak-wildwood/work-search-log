<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useModalDialog } from '../composables/useModalDialog'
import { useSettings } from '../composables/useSettings'
import { useStorageBackend } from '../composables/useStorageBackend'
import { useTheme } from '../composables/useTheme'
import { getStateConfig, listStateConfigs } from '../config'
import { noAutofillAttrs } from '../lib/noAutofill'
import { resolveRequirement } from '../lib/requirements'
import { currentWeekKey } from '../lib/weeks'
import StorageSettings from './StorageSettings.vue'

const props = defineProps<{
  open: boolean
  /** First run gets explanatory copy; later visits are a plain settings panel. */
  firstRun?: boolean
}>()

const emit = defineEmits<{ close: [] }>()

const {
  settings,
  schedule,
  setWeeklyRequirement,
  setStateCode,
  setName,
  setCustomSites,
  markOnboarded,
} = useSettings()
const { isDark, toggleTheme } = useTheme()
const { storage } = useStorageBackend()

const states = listStateConfigs()
const storageSettings = ref<InstanceType<typeof StorageSettings> | null>(null)

// Edited locally and only committed on save, so dismissing leaves nothing behind.
const draftName = ref('')
const draftState = ref('')
/** One site per line, as typed. */
const draftSites = ref('')

const draftConfig = computed(() => getStateConfig(draftState.value || null).config)

/** The number the state fixes for everyone, where it fixes one at all. */
const stateFixedCount = computed(() => draftConfig.value.weeklyRequirement ?? null)

const weekKey = computed(() => currentWeekKey(draftConfig.value.weekStartDay))

/**
 * Only what the person actually chose is stored; the state's own number fills in
 * behind it. That makes switching states re-derive the offered number for free,
 * while anything typed by hand survives the switch, with no provenance flag to
 * keep in sync.
 */
const enteredCount = ref<number | null>(null)

const draftCount = computed<number | null>({
  get: () => enteredCount.value ?? stateFixedCount.value,
  set: (value) => (enteredCount.value = value),
})

function reset() {
  draftName.value = settings.value.name
  draftState.value = settings.value.stateCode ?? ''
  draftSites.value = settings.value.customSites.join('\n')
  enteredCount.value = resolveRequirement(schedule.value, weekKey.value)?.total ?? null
  storageSettings.value?.reset()
}

const dialogEl = ref<HTMLDialogElement | null>(null)
const { show, hide, isBackdropClick, onNativeClose } = useModalDialog(dialogEl)

// `<dialog>`'s own open/closed state is imperative — showModal()/close() rather
// than an attribute Vue can bind — so it has to be driven from the prop here
// instead of a `v-if` in the template.
function applyOpen(open: boolean) {
  if (open) {
    reset()
    show()
  } else {
    hide()
  }
}

// The initial state has to go through `onMounted` rather than an immediate
// watcher. `watch(..., { immediate: true, flush: 'post' })` looks like it
// should defer its first callback until after `dialogEl` is populated — that
// was the previous approach here — but that first callback is queued the
// same way any other post-flush job is, from inside `setup()`, before this
// component's own render has patched the DOM. It can and does run before
// `dialogEl.value` is set, which silently no-ops `showModal()` while still
// locking the page's scroll, with no dialog open to explain why. Confirmed
// against Vue 3.5.40 in both a real browser and jsdom. `onMounted` doesn't
// have this problem: it only ever fires once `dialogEl` is guaranteed set,
// which matters here because a first run opens the dialog immediately.
onMounted(() => {
  if (props.open) applyOpen(true)
})

// Later opens/closes don't need `onMounted`'s guarantee — by the time
// `props.open` can change, the component has been mounted for a while.
watch(() => props.open, applyOpen)

function onDialogClick(event: MouseEvent) {
  if (isBackdropClick(event)) dismiss()
}

function handleNativeClose() {
  onNativeClose(dismiss)
}

const countHint = computed(() => {
  const config = draftConfig.value
  if (stateFixedCount.value !== null) {
    return `${config.agencyShort} sets this statewide. Your determination letter overrides it.`
  }
  if (config.requirementSource === 'county') {
    return `${config.agencyShort} sets this by ${config.jurisdictionLabel.toLowerCase()}. Your determination letter has your number.`
  }
  return 'Your determination letter has this number. Leave it blank if you don’t have it yet.'
})

async function save() {
  // First, so a server that can't be turned on leaves every other draft untouched.
  // The section isn't rendered on a first run, and then there is nothing to commit.
  if (storageSettings.value && !(await storageSettings.value.commit())) return
  setName(draftName.value)
  setStateCode(draftState.value || null)
  // Not shown on a first run, where there is nothing typed to commit.
  if (!props.firstRun) setCustomSites(draftSites.value.split('\n'))
  const count =
    typeof draftCount.value === 'number' && draftCount.value > 0 ? draftCount.value : null
  const existing = resolveRequirement(schedule.value, weekKey.value)?.total ?? null
  // Dated to this week, so correcting the number never reaches back and marks
  // already-logged weeks as failing.
  if (count !== existing) setWeeklyRequirement(weekKey.value, count, null)
  markOnboarded()
  emit('close')
}

function dismiss() {
  markOnboarded()
  emit('close')
}
</script>

<template>
  <!-- No `v-if`: the element stays mounted so `dialogEl` is stable, and
       `showModal()`/`close()` (driven from `open` above) are what actually
       show and hide it. `no-print` has to live here rather than on a wrapper,
       since Teleport moves this element outside `main` entirely. -->
  <Teleport to="body">
    <!-- `<dialog>` is already a native interactive/modal element with its own
         keyboard handling (Escape) built in; the click handler below is only
         the standard click-on-the-backdrop-to-dismiss pattern, not a fake
         button standing in for one. -->
    <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/no-static-element-interactions -->
    <dialog
      ref="dialogEl"
      class="panel no-print"
      aria-labelledby="prefs-title"
      @click="onDialogClick"
      @close="handleNativeClose"
    >
      <h2 id="prefs-title">{{ firstRun ? 'Set up your log' : 'Preferences' }}</h2>
      <p v-if="firstRun" class="lede">
        Three questions, then you're done. You can change any of it later.
      </p>

      <label class="field">
        <span class="label">Your name</span>
        <input
          v-model="draftName"
          type="text"
          placeholder="For the printed log"
          v-bind="noAutofillAttrs"
        />
      </label>

      <label class="field">
        <span class="label">State</span>
        <select v-model="draftState">
          <option value="">Not set — use the generic setup</option>
          <option v-for="s in states" :key="s.code" :value="s.code">
            {{ s.code }} — {{ s.agencyShort }}
          </option>
        </select>
      </label>

      <label class="field">
        <span class="label">Activities required each week</span>
        <input
          v-model.number="draftCount"
          type="number"
          min="1"
          placeholder="—"
          data-testid="weekly-requirement"
        />
        <span class="hint">
          {{ countHint }}
          <a
            v-if="draftConfig.requirementLookupUrl"
            :href="draftConfig.requirementLookupUrl"
            target="_blank"
            rel="noopener noreferrer"
          >
            Look up your {{ draftConfig.jurisdictionLabel.toLowerCase() }}
          </a>
        </span>
      </label>

      <label v-if="!firstRun" class="field">
        <span class="label">Your own sites</span>
        <textarea
          v-model="draftSites"
          rows="3"
          placeholder="One per line"
          data-testid="custom-sites"
          v-bind="noAutofillAttrs"
        ></textarea>
        <span class="hint">
          Added to the Site or source list, after your state's. Kept in this browser.
        </span>
      </label>

      <div class="field row">
        <span class="label">Theme</span>
        <button class="ghost" type="button" @click="toggleTheme">
          {{ isDark ? '☀ Switch to light' : '☾ Switch to dark' }}
        </button>
      </div>

      <StorageSettings v-if="!firstRun" ref="storageSettings" />

      <p class="privacy">
        <template v-if="storage.backend === 'local-server'">
          Kept in this browser, with a second copy on the local server you chose, which has to be on
          this computer. Nothing leaves it.
        </template>
        <template v-else>Kept in this browser only — nothing is sent anywhere.</template>
        Your name is the only personal detail stored. A claim number or Social Security number is
        never stored or asked for; the printed copy leaves a blank line for you to fill in by hand.
      </p>

      <div class="actions">
        <button class="primary" type="button" @click="save">
          {{ firstRun ? 'Start logging' : 'Save' }}
        </button>
        <button class="ghost" type="button" @click="dismiss">
          {{ firstRun ? 'Skip for now' : 'Cancel' }}
        </button>
      </div>
    </dialog>
  </Teleport>
</template>

<style scoped>
.panel {
  color: inherit;
  background: var(--card);
  border: 1px solid var(--line);
  border-top: 3px double var(--brass);
  border-radius: 6px;
  padding: 22px;
  /* `width: 100%` of the fixed-position containing block set up by
     `dialog:modal`'s UA-stylesheet `inset: 0` is the viewport, so this is
     the same 20px gutter the old flex-centered backdrop gave for free. */
  width: calc(100% - 40px);
  max-width: 420px;
  max-height: 90vh;
  overflow-y: auto;
}
.panel::backdrop {
  background: rgba(0, 0, 0, 0.45);
}
h2 {
  font-family: var(--font-display);
  font-size: 20px;
  color: var(--green-deep);
  margin: 0 0 4px;
}
.lede {
  font-size: 13px;
  color: var(--muted);
  margin: 0 0 16px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 14px;
}
.field.row {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
}
.label {
  font-size: 12px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--brass);
}
input,
select,
textarea {
  font: inherit;
  font-size: 14px;
  padding: 7px 9px;
  border: 1px solid var(--line);
  border-radius: 4px;
  background: var(--paper);
  color: inherit;
}
.hint {
  font-size: 12px;
  line-height: 1.5;
  color: var(--muted);
}
.hint a {
  color: var(--brass);
  white-space: nowrap;
}
.privacy {
  font-size: 12px;
  line-height: 1.5;
  color: var(--muted);
  border-top: 1px solid var(--line);
  padding-top: 12px;
  margin: 18px 0 0;
}
.actions {
  display: flex;
  gap: 8px;
  margin-top: 16px;
}
button {
  font: inherit;
  font-size: 14px;
  padding: 8px 14px;
  border-radius: 4px;
  cursor: pointer;
  border: 1px solid var(--line);
  background: var(--card);
  color: inherit;
}
button.primary {
  flex: 1;
  background: var(--ok);
  border-color: var(--ok);
  color: var(--paper);
  font-weight: 600;
}
button.ghost:hover,
button.primary:hover {
  border-color: var(--brass);
}
</style>
