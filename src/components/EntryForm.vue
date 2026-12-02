<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import type { Entry, EntryDraft } from '../types'
import { useStateConfig } from '../composables/useStateConfig'
import { useSettings } from '../composables/useSettings'
import { siteChoices } from '../lib/siteOptions'
import { resolveActivity } from '../config'
import { noAutofillAttrs } from '../lib/noAutofill'
import { followUpFields, type FollowUpCopiedField } from '../lib/followUp'
import { formatISODate, toLocalISODate } from '../lib/weeks'
import { captureSourceHost, type CapturedJob } from '../lib/capture'

const { config } = useStateConfig()
const { settings } = useSettings()

/** The state's Site or source options, then the claimant's own from Preferences. */
const siteOptions = computed(() =>
  siteChoices(config.value.siteOptions, settings.value.customSites),
)

const props = defineProps<{
  editing?: Entry | null
  /** The Entry whose Follow up opened this form for a new, linked Entry. */
  followingUp?: Entry | null
  /** A job posting the browser extension read off a page (ADR 0012). */
  captured?: CapturedJob | null
}>()

const emit = defineEmits<{
  submit: [draft: EntryDraft]
  cancel: []
}>()

function blankDraft(): EntryDraft {
  return {
    date: '',
    activityId: '',
    activity: '',
    siteAppliedOn: '',
    jobType: '',
    employer: '',
    address: '',
    phone: '',
    contactName: '',
    contactMethod: '',
    result: '',
    notes: '',
    contract: false,
    linkedTo: '',
  }
}

const draft = reactive<EntryDraft>(blankDraft())
const message = ref('')
const datePinned = ref(false)
const showMoreFields = ref(false)

const OTHER_SITE = '__other__'
/** Stands in for an activity label that no longer maps to a type in the current config. */
const LEGACY_ACTIVITY = '__legacy__'

const siteChoice = ref('')
const legacyActivityLabel = ref('')

function isKnownSite(value: string): boolean {
  return siteOptions.value.includes(value)
}

function syncSiteChoice(value: string) {
  siteChoice.value = !value ? '' : isKnownSite(value) ? value : OTHER_SITE
}

const selectedActivity = computed(
  () => config.value.activityTypes.find((a) => a.id === draft.activityId) ?? null,
)

const showSiteField = computed(() => !selectedActivity.value?.offline)

watch(selectedActivity, (activity) => {
  if (activity?.offline) {
    draft.siteAppliedOn = ''
    siteChoice.value = ''
  }
})

watch(siteChoice, (choice) => {
  if (choice !== OTHER_SITE) {
    draft.siteAppliedOn = choice
  } else if (isKnownSite(draft.siteAppliedOn)) {
    draft.siteAppliedOn = ''
  }
})

watch(
  () => props.editing,
  (entry) => {
    // Blank first, so a field the entry predates (contract) can't inherit the
    // previous draft's value.
    Object.assign(draft, blankDraft(), entry)
    syncSiteChoice(draft.siteAppliedOn)
    // An entry logged under a different config keeps its original label rather than
    // being silently reassigned or blanked.
    const resolved = entry ? resolveActivity(config.value, entry) : null
    if (resolved) {
      draft.activityId = resolved.id
      legacyActivityLabel.value = ''
    } else if (entry?.activity) {
      draft.activityId = LEGACY_ACTIVITY
      legacyActivityLabel.value = entry.activity
    } else {
      draft.activityId = ''
      legacyActivityLabel.value = ''
    }
  },
  { immediate: true },
)

/** Keys the pulse ring, so every Follow up click replays its animation. */
const pulseCount = ref(0)

// Follow up copies the job's own fields from the Entry it was clicked on (ADR 0009)
// and preselects the state's follow-up activity (ADR 0011). Everything else about
// the new activity, the date included, starts blank.
watch(
  () => props.followingUp,
  (source) => {
    if (!source) return
    pulseCount.value++
    Object.assign(draft, blankDraft(), followUpFields(source))
    // A starting value the claimant can change; unset leaves it blank.
    draft.activityId = config.value.followUpActivityId ?? ''
    siteChoice.value = ''
    legacyActivityLabel.value = ''
    message.value = ''
    // Contact name and method are what a follow-up usually needs, so they're open.
    showMoreFields.value = true
  },
  { immediate: true },
)

const isFollowingUp = computed(() => !!props.followingUp && !props.editing)

// A capture fills the job's title, employer and posting URL from the page the
// claimant had open, the date with today, and the state config's activity and
// result for an online application (ADR 0012). All are starting values.
watch(
  () => props.captured,
  (job) => {
    if (!job) return
    Object.assign(draft, blankDraft(), job)
    draft.date = toLocalISODate(new Date())
    draft.activityId = config.value.captureActivityId ?? ''
    draft.result = config.value.captureResult ?? ''
    siteChoice.value = ''
    legacyActivityLabel.value = ''
    message.value = ''
  },
  { immediate: true },
)

const isCapture = computed(() => !!props.captured && !props.editing && !props.followingUp)
const captureHost = computed(() => (props.captured ? captureSourceHost(props.captured) : ''))

/** Marks a field still holding the value a capture filled into it. */
function isCaptured(field: keyof CapturedJob | 'activityId' | 'result'): boolean {
  const job = props.captured
  if (!isCapture.value || !job) return false
  if (field === 'activityId') {
    const preset = config.value.captureActivityId
    return !!preset && draft.activityId === preset
  }
  if (field === 'result') {
    const preset = config.value.captureResult
    return !!preset && draft.result === preset
  }
  return job[field] !== '' && draft[field] === job[field]
}

/** Marks a field still holding the value Follow up copied into it. */
function isCopied(field: FollowUpCopiedField): boolean {
  const source = props.followingUp
  if (!source) return false
  if (field === 'contract') return !!source.contract && draft.contract === true
  return source[field] !== '' && draft[field] === source[field]
}

function handleSubmit() {
  if (!draft.date || !draft.activityId) {
    message.value = 'Date and activity are required.'
    return
  }
  const keepingLegacy = draft.activityId === LEGACY_ACTIVITY
  const { linkedTo, ...fields } = draft
  emit('submit', {
    ...fields,
    activityId: keepingLegacy ? '' : draft.activityId,
    activity: keepingLegacy ? legacyActivityLabel.value : (selectedActivity.value?.label ?? ''),
    // An unlinked Entry carries no key at all, like every Entry before links existed.
    ...(linkedTo ? { linkedTo } : {}),
  })
  if (props.editing) {
    message.value = ''
    return
  }
  const keepDate = datePinned.value ? draft.date : ''
  Object.assign(draft, blankDraft())
  draft.date = keepDate
  siteChoice.value = ''
  legacyActivityLabel.value = ''
  message.value = 'Saved.'
  setTimeout(() => {
    if (message.value === 'Saved.') message.value = ''
  }, 1800)
}

function handleCancel() {
  Object.assign(draft, blankDraft())
  siteChoice.value = ''
  legacyActivityLabel.value = ''
  emit('cancel')
}
</script>

<template>
  <form class="add-form" :class="{ 'following-up': isFollowingUp }" @submit.prevent="handleSubmit">
    <span v-if="isFollowingUp" :key="pulseCount" class="pulse-ring" aria-hidden="true"></span>
    <div class="card-head">
      <h2>{{ editing ? 'Edit activity' : isFollowingUp ? 'Follow up' : 'Log an activity' }}</h2>
      <p class="hint" role="status" aria-live="polite">
        {{ message || 'Date and activity are required.' }}
      </p>
    </div>

    <div v-if="isCapture" class="follow-up-banner">
      <span class="mode-tag">From page</span>
      <p class="follow-up-hint">
        Fields marked <em>from page</em> were filled from {{ captureHost || 'the job posting' }}:
        the date is today, and what you did and the result assume you applied there. Check each
        before adding it.
      </p>
    </div>

    <div v-if="followingUp && isFollowingUp" class="follow-up-banner">
      <span class="mode-tag">Linked</span>
      <div>
        <p class="follow-up-job">
          {{ followingUp.employer
          }}<template v-if="followingUp.jobType"> · {{ followingUp.jobType }}</template>
        </p>
        <p class="follow-up-hint">
          Same job as your {{ formatISODate(followingUp.date) }} entry. Fields marked copied came
          from it; say what you did this time, and when.
        </p>
      </div>
    </div>

    <div class="two-col">
      <div class="field">
        <label for="f-date">Date</label>
        <div class="date-row">
          <input id="f-date" v-model="draft.date" type="date" required />
          <!-- The date is never filled in for the claimant (ADR 0004, 0009), except
               by a capture they started from a job posting (ADR 0012); this is a
               one-click way to choose today, not a default. -->
          <button
            type="button"
            class="today-btn"
            title="Set the date to today"
            @click="draft.date = toLocalISODate(new Date())"
          >
            Today
          </button>
          <button
            type="button"
            class="pin-btn"
            :class="{ active: datePinned }"
            :aria-pressed="datePinned"
            title="Keep this date after saving, for backfilling several entries at once"
            @click="datePinned = !datePinned"
          >
            📌
          </button>
        </div>
      </div>
      <div class="field">
        <label for="f-activity"
          >What you did <span v-if="isCaptured('activityId')" class="copied">from page</span></label
        >
        <select id="f-activity" v-model="draft.activityId" required>
          <option value="">Select an activity type…</option>
          <option v-for="opt in config.activityTypes" :key="opt.id" :value="opt.id">
            {{ opt.label }}
          </option>
          <option v-if="legacyActivityLabel" :value="LEGACY_ACTIVITY">
            {{ legacyActivityLabel }} (as logged)
          </option>
        </select>
      </div>
    </div>

    <div v-if="showSiteField" class="two-col">
      <div class="field">
        <label for="f-site">Site or source</label>
        <select id="f-site" v-model="siteChoice">
          <option value="">Select a site…</option>
          <option v-for="opt in siteOptions" :key="opt" :value="opt">{{ opt }}</option>
          <option :value="OTHER_SITE">Other…</option>
        </select>
        <input
          v-if="siteChoice === OTHER_SITE"
          v-model="draft.siteAppliedOn"
          type="text"
          placeholder="Type the site name"
          aria-label="Site name"
          class="site-other-input"
          v-bind="noAutofillAttrs"
        />
      </div>
      <div class="field">
        <label for="f-result"
          >Result <span v-if="isCaptured('result')" class="copied">from page</span></label
        >
        <select id="f-result" v-model="draft.result">
          <option value="">Select result…</option>
          <option v-for="opt in config.resultOptions" :key="opt" :value="opt">{{ opt }}</option>
        </select>
      </div>
    </div>
    <div v-else class="field">
      <label for="f-result"
        >Result <span v-if="isCaptured('result')" class="copied">from page</span></label
      >
      <select id="f-result" v-model="draft.result">
        <option value="">Select result…</option>
        <option v-for="opt in config.resultOptions" :key="opt" :value="opt">{{ opt }}</option>
      </select>
    </div>

    <div class="two-col">
      <div class="field">
        <label for="f-employer"
          >Employer <span v-if="isCopied('employer')" class="copied">copied</span
          ><span v-if="isCaptured('employer')" class="copied">from page</span></label
        >
        <input
          id="f-employer"
          v-model="draft.employer"
          type="text"
          placeholder="Company name"
          v-bind="noAutofillAttrs"
        />
      </div>
      <div class="field">
        <label for="f-jobtype"
          >Job sought <span v-if="isCopied('jobType')" class="copied">copied</span
          ><span v-if="isCaptured('jobType')" class="copied">from page</span></label
        >
        <input
          id="f-jobtype"
          v-model="draft.jobType"
          type="text"
          placeholder="e.g. Warehouse associate"
          v-bind="noAutofillAttrs"
        />
      </div>
    </div>

    <!-- Most applications are online, so the link is in the main form. The field
         still takes a street address or email for anyone applying in person. -->
    <div class="field">
      <label for="f-addr"
        >Job posting URL or employer address
        <span v-if="isCopied('address')" class="copied">copied</span
        ><span v-if="isCaptured('address')" class="copied">from page</span></label
      >
      <input
        id="f-addr"
        v-model="draft.address"
        type="text"
        placeholder="https://… or street address"
        v-bind="noAutofillAttrs"
      />
    </div>

    <div class="field check-field">
      <label class="check-label" for="f-contract">
        <input id="f-contract" v-model="draft.contract" type="checkbox" />
        Contract role
        <span v-if="isCopied('contract')" class="copied">copied</span>
      </label>
    </div>

    <template v-if="showMoreFields">
      <hr class="divider" />

      <div class="field">
        <label for="f-phone"
          >Employer phone (with area code)
          <span v-if="isCopied('phone')" class="copied">copied</span></label
        >
        <input
          id="f-phone"
          v-model="draft.phone"
          type="text"
          placeholder="(xxx) xxx-xxxx"
          v-bind="noAutofillAttrs"
        />
      </div>

      <div class="two-col">
        <div class="field">
          <label for="f-contact"
            >Contact name <span v-if="isCopied('contactName')" class="copied">copied</span></label
          >
          <input
            id="f-contact"
            v-model="draft.contactName"
            type="text"
            placeholder="Person you spoke with"
            v-bind="noAutofillAttrs"
          />
        </div>
        <div class="field">
          <label for="f-method">Contact method</label>
          <select id="f-method" v-model="draft.contactMethod">
            <option value="">Select method…</option>
            <option v-for="opt in config.contactMethods" :key="opt" :value="opt">
              {{ opt }}
            </option>
          </select>
        </div>
      </div>

      <div class="field">
        <label for="f-notes">Notes (optional)</label>
        <textarea
          id="f-notes"
          v-model="draft.notes"
          placeholder="Any extra detail worth remembering"
        ></textarea>
      </div>
    </template>

    <div class="form-actions">
      <button type="submit" class="save-btn">
        {{ editing ? 'Save changes' : isFollowingUp ? 'Add linked entry' : 'Add to log' }}
      </button>
      <button type="button" class="ghost-btn" @click="showMoreFields = !showMoreFields">
        {{ showMoreFields ? 'Fewer fields' : 'More fields' }}
      </button>
      <button
        v-if="editing || followingUp || isCapture"
        type="button"
        class="ghost-btn"
        @click="handleCancel"
      >
        Cancel
      </button>
    </div>
  </form>
</template>

<style scoped>
.add-form {
  position: relative;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 20px;
  margin: 22px 0 30px;
  box-shadow: 0 2px 10px var(--shadow);
}
.card-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin-bottom: 14px;
}
h2 {
  font-family: var(--font-display);
  font-size: 16px;
  margin: 0;
  color: var(--green-deep);
}
.hint {
  font-size: 12px;
  color: var(--muted);
  margin: 0;
  min-height: 14px;
}
/* A 1px brass ring marks follow-up mode. The pulse lives on its own element,
   re-created on every Follow up click, so it plays each time one is selected. */
.add-form.following-up {
  box-shadow:
    0 0 0 1px var(--brass),
    0 2px 10px var(--shadow);
}
.pulse-ring {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  animation: follow-up-pulse 0.9s ease-out 1 forwards;
}
@keyframes follow-up-pulse {
  0% {
    box-shadow: 0 0 0 0 color-mix(in srgb, var(--brass) 45%, transparent);
  }
  100% {
    box-shadow: 0 0 0 14px color-mix(in srgb, var(--brass) 0%, transparent);
  }
}
@media (prefers-reduced-motion: reduce) {
  .pulse-ring {
    animation: none;
  }
}
.follow-up-banner {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin: 0 0 16px;
  padding: 10px 12px;
  border-left: 3px solid var(--brass);
  border-radius: 3px;
  background: rgba(138, 109, 59, 0.1);
}
.mode-tag {
  flex: 0 0 auto;
  padding: 1px 7px;
  border-radius: 3px;
  background: var(--brass);
  color: var(--card);
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.follow-up-job {
  margin: 0;
  font-weight: 600;
  color: var(--ink);
}
.follow-up-hint {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--muted);
}
.copied {
  margin-left: 6px;
  padding: 0 5px;
  border: 1px solid var(--brass);
  border-radius: 3px;
  font-size: 10px;
  letter-spacing: 0.04em;
}
.divider {
  border: none;
  border-top: 1px dashed var(--line);
  margin: 14px 0;
}
.field {
  margin-bottom: 10px;
}
.field label {
  display: block;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--brass);
  margin-bottom: 3px;
}
.site-other-input {
  margin-top: 6px;
}
.two-col {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
@media (max-width: 480px) {
  .two-col {
    grid-template-columns: 1fr;
  }
}
.field .check-label {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  cursor: pointer;
}
input[type='checkbox'] {
  width: auto;
  margin: 0;
  padding: 0;
}
input,
select,
textarea {
  width: 100%;
  font-family: var(--font-mono);
  font-size: 14px;
  padding: 8px 9px;
  border: 1px solid var(--line);
  border-radius: 3px;
  background: var(--card);
  color: var(--ink);
}
textarea {
  resize: vertical;
  min-height: 38px;
}
.date-row {
  display: flex;
  gap: 6px;
}
.date-row input {
  flex: 1;
}
.today-btn {
  flex: 0 0 auto;
  border: 1px solid var(--line);
  border-radius: 3px;
  background: var(--card);
  color: var(--brass);
  cursor: pointer;
  font-family: var(--font-mono);
  font-size: 12px;
  padding: 0 10px;
}
.today-btn:hover {
  border-color: var(--brass);
  background: rgba(138, 109, 59, 0.1);
}
.pin-btn {
  flex: 0 0 auto;
  width: 38px;
  border: 1px solid var(--line);
  border-radius: 3px;
  background: var(--card);
  cursor: pointer;
  font-size: 16px;
  opacity: 0.45;
  filter: grayscale(1);
  transition:
    opacity 0.15s ease,
    filter 0.15s ease;
}
/* The grayed-out emoji is near-black, so dark mode lifts it to read as off,
   not missing. */
:root[data-theme='dark'] .pin-btn:not(.active) {
  opacity: 0.6;
  filter: grayscale(1) brightness(1.8);
}
.pin-btn.active {
  opacity: 1;
  filter: none;
  border-color: var(--brass);
  background: rgba(138, 109, 59, 0.1);
}
.form-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 4px;
}
.save-btn {
  flex: 1 1 auto;
  min-width: 140px;
  background: var(--green-deep);
  color: var(--paper);
  border: none;
  padding: 11px;
  font-family: var(--font-mono);
  font-weight: 600;
  font-size: 14px;
  letter-spacing: 0.04em;
  border-radius: 3px;
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.save-btn:hover {
  background: var(--green);
}
.ghost-btn {
  background: transparent;
  border: 1px solid var(--brass);
  color: var(--brass);
  padding: 9px 14px;
  font-family: var(--font-mono);
  font-size: 13px;
  border-radius: 3px;
  cursor: pointer;
}
.ghost-btn:hover {
  background: rgba(138, 109, 59, 0.1);
}
</style>
