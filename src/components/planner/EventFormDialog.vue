<script setup lang="ts">
import {onMounted, ref, watch} from 'vue'
import type {Group} from '../../api/groups'
import type {Event, EventInput, EventKind} from '../../api/planner'
import {t, type MessageKey} from '../../i18n'
import UiButton from '../ui/UiButton.vue'
import UiCheckbox from '../ui/UiCheckbox.vue'
import UiConfirmDialog from '../ui/UiConfirmDialog.vue'
import UiTimeField from '../ui/UiTimeField.vue'
import {parseTimeInput} from '../ui/time'

const props = withDefaults(
    defineProps<{
      open: boolean
      event?: Event | null
      initialDate?: string
      initialGroupId?: number | null
      groups?: Group[]
      error?: string
      busy?: boolean
    }>(),
    {
      event: null,
      initialDate: '',
      initialGroupId: null,
      groups: () => [],
      error: '',
      busy: false,
    },
)

const emit = defineEmits<{
  save: [input: EventInput]
  cancel: []
  delete: [event: Event]
}>()

const KIND_OPTIONS: readonly EventKind[] = ['lesson', 'meal', 'nap', 'break', 'other']
const KIND_LABEL_KEYS: Record<EventKind, MessageKey> = {
  lesson: 'planner.kind.lesson',
  meal: 'planner.kind.meal',
  nap: 'planner.kind.nap',
  break: 'planner.kind.break',
  other: 'planner.kind.other',
}

const ALL_GROUPS = 'all-groups'
type GroupSelection = number | typeof ALL_GROUPS | ''

function draftGroupId(): GroupSelection {
  if (props.event) {
    return props.event.group_id === null ? ALL_GROUPS : props.event.group_id
  }
  return props.initialGroupId ?? ''
}

const dialog = ref<HTMLDialogElement | null>(null)
const dateInput = ref<HTMLInputElement | null>(null)
const timeStartField = ref<InstanceType<typeof UiTimeField> | null>(null)
const timeEndField = ref<InstanceType<typeof UiTimeField> | null>(null)
const confirmDelete = ref(false)

// Drafts start from the props so a dialog mounted already open
// renders prefilled on its first paint (same pattern as GroupForm).
const kind = ref<EventKind>(props.event?.kind ?? 'lesson')
const groupId = ref<GroupSelection>(draftGroupId())
const date = ref(props.event?.date_start ?? props.initialDate)
const timeStart = ref(props.event?.time_start ?? '')
const timeEnd = ref(props.event?.time_end ?? '')
const title = ref(props.event?.title ?? '')
const note = ref(props.event?.note ?? '')
const isEnglish = ref(props.event?.is_english ?? false)
const dateError = ref('')
const timeStartError = ref('')
const timeEndError = ref('')
const timeRangeError = ref('')

function clearErrors(): void {
  dateError.value = ''
  timeStartError.value = ''
  timeEndError.value = ''
  timeRangeError.value = ''
}

function resetFields(): void {
  kind.value = props.event?.kind ?? 'lesson'
  groupId.value = draftGroupId()
  date.value = props.event?.date_start ?? props.initialDate
  timeStart.value = props.event?.time_start ?? ''
  timeEnd.value = props.event?.time_end ?? ''
  title.value = props.event?.title ?? ''
  note.value = props.event?.note ?? ''
  isEnglish.value = props.event?.is_english ?? false
  clearErrors()
  confirmDelete.value = false
}

function syncDialog(open: boolean): void {
  const element = dialog.value
  if (!element) return
  if (open) {
    resetFields()
    // Guarded: test environments (happy-dom) do not implement showModal.
    if (typeof element.showModal === 'function') element.showModal()
  } else if (element.open) {
    element.close()
  }
}

// The dialog state lives in the parent; sync both directions and the
// initial mount (a dialog rendered open must prefill its fields too).
watch(() => props.open, syncDialog)

onMounted(() => {
  if (props.open) syncDialog(true)
})

function focusFirstInvalid(): void {
  if (dateError.value) {
    dateInput.value?.focus()
  } else if (timeStartError.value || timeRangeError.value) {
    timeStartField.value?.focus()
  } else if (timeEndError.value) {
    timeEndField.value?.focus()
  }
}

function submit(): void {
  clearErrors()
  const selection = groupId.value
  if (selection === '') return
  const group = selection === ALL_GROUPS ? null : selection
  const start = parseTimeInput(timeStart.value)
  const end = parseTimeInput(timeEnd.value)

  if (date.value === '') dateError.value = t('planner.formDateRequired')
  if (!start) {
    timeStartError.value = timeStart.value.trim() === ''
        ? t('planner.formTimeRequired')
        : t('errors.invalidTime')
  }
  if (!end) {
    timeEndError.value = timeEnd.value.trim() === ''
        ? t('planner.formTimeRequired')
        : t('errors.invalidTime')
  }
  if (start && end && end.minutes <= start.minutes) {
    timeRangeError.value = t('errors.invalidTimeRange')
  }

  if (dateError.value || timeStartError.value || timeEndError.value || timeRangeError.value) {
    focusFirstInvalid()
    return
  }
  if (!start || !end) return

  timeStart.value = start.canonical
  timeEnd.value = end.canonical
  const trimmedTitle = title.value.trim()
  const trimmedNote = note.value.trim()
  emit('save', {
    group_id: group,
    kind: kind.value,
    title: trimmedTitle === '' ? null : trimmedTitle,
    date_start: date.value,
    time_start: start.canonical,
    time_end: end.canonical,
    is_english: isEnglish.value,
    note: trimmedNote === '' ? null : trimmedNote,
  })
}

function requestDelete(): void {
  if (props.event) confirmDelete.value = true
}

function confirmDeleteEntry(): void {
  confirmDelete.value = false
  if (props.event) emit('delete', props.event)
}
</script>

<template>
  <dialog
      id="entry-form-dialog"
      ref="dialog"
      class="dialog"
      aria-labelledby="entry-form-title"
      @cancel.prevent="emit('cancel')"
  >
    <form class="form" novalidate @submit.prevent="submit">
      <h2 id="entry-form-title" class="form__title">
        {{ event ? t('planner.formEdit') : t('planner.formNew') }}
      </h2>

      <div class="form__field">
        <label class="form__label" for="entry-kind">{{ t('planner.formKind') }}</label>
        <select id="entry-kind" v-model="kind" class="form__input">
          <option v-for="option in KIND_OPTIONS" :key="option" :value="option">
            {{ t(KIND_LABEL_KEYS[option]) }}
          </option>
        </select>
      </div>

      <div class="form__field">
        <label class="form__label" for="entry-group">{{ t('planner.groupLabel') }}</label>
        <select id="entry-group" v-model="groupId" class="form__input">
          <option :value="ALL_GROUPS">{{ t('planner.allGroups') }}</option>
          <option v-for="group in groups" :key="group.id" :value="group.id">{{ group.name }}</option>
        </select>
      </div>

      <div class="form__field">
        <label class="form__label" for="entry-date">{{ t('planner.formDate') }}</label>
        <input
            id="entry-date"
            ref="dateInput"
            v-model="date"
            class="form__input"
            type="date"
            required
            :class="{ 'form__input--invalid': dateError }"
            :aria-invalid="dateError ? 'true' : undefined"
            :aria-describedby="dateError ? 'entry-date-error' : undefined"
        />
        <p v-if="dateError" id="entry-date-error" class="form__error" role="alert">{{ dateError }}</p>
      </div>

      <div class="form__time-row">
        <UiTimeField
            id="entry-time-start"
            ref="timeStartField"
            v-model="timeStart"
            :label="t('planner.formFrom')"
            :error="timeStartError"
            :invalid="Boolean(timeRangeError)"
            :described-by="timeRangeError ? 'entry-time-range-error' : ''"
            required
        />
        <UiTimeField
            id="entry-time-end"
            ref="timeEndField"
            v-model="timeEnd"
            :label="t('planner.formTo')"
            :error="timeEndError"
            :invalid="Boolean(timeRangeError)"
            :described-by="timeRangeError ? 'entry-time-range-error' : ''"
            required
        />
      </div>
      <p v-if="timeRangeError" id="entry-time-range-error" class="form__error" role="alert">
        {{ timeRangeError }}
      </p>

      <div class="form__field">
        <label class="form__label" for="entry-title">{{ t('planner.formTitle') }}</label>
        <input id="entry-title" v-model="title" class="form__input" type="text" autocomplete="off"/>
      </div>

      <div class="form__field">
        <label class="form__label" for="entry-note">{{ t('planner.formNoteOptional') }}</label>
        <textarea id="entry-note" v-model="note" class="form__input form__input--area" rows="3"/>
      </div>

      <UiCheckbox v-model="isEnglish" :label="t('planner.formEnglish')"/>

      <p v-if="error" class="form__error" role="alert">{{ error }}</p>

      <div class="dialog__actions">
        <UiButton v-if="event" variant="danger" :disabled="busy" @click="requestDelete">
          {{ t('common.delete') }}
        </UiButton>
        <span class="dialog__spacer"/>
        <UiButton variant="secondary" :disabled="busy" @click="emit('cancel')">
          {{ t('common.cancel') }}
        </UiButton>
        <UiButton id="entry-save" :disabled="busy" @click="submit">{{ t('common.save') }}</UiButton>
      </div>
    </form>

    <UiConfirmDialog
        :open="confirmDelete && event !== null"
        :title="t('planner.deleteEntry')"
        :message="t('planner.deleteEntryMessage')"
        :busy="busy"
        @confirm="confirmDeleteEntry"
        @cancel="confirmDelete = false"
    />
  </dialog>
</template>

<style scoped>
.dialog {
  inline-size: calc(100vw - var(--space-4) - var(--space-4));
  max-inline-size: 40rem;
  max-block-size: calc(100dvh - var(--space-4) - var(--space-4));
  overflow-y: auto;
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text-primary);
}

.dialog::backdrop {
  background: rgb(28 25 23 / 0.5);
}

.form {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.form__title {
  margin: 0;
  font-size: var(--font-size-body);
  font-weight: 600;
  line-height: var(--line-height-body);
}

.form__field {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.form__time-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: var(--space-2);
}

.form__label {
  color: var(--color-text-secondary);
  font-size: var(--font-size-body-small);
}

.form__input {
  inline-size: 100%;
  min-inline-size: 0;
  block-size: var(--input-height);
  padding-inline: var(--space-2);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  color: var(--color-text-primary);
}

.form__input--area {
  block-size: auto;
  min-block-size: 72px;
  resize: vertical;
}

.form__input--invalid {
  border-color: var(--color-danger);
}

.form__error {
  margin: 0;
  color: var(--color-danger);
  font-size: var(--font-size-body-small);
  line-height: var(--line-height-body);
}

.dialog__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-2);
  margin-block-start: var(--space-2);
}

.dialog__spacer {
  flex: 1;
}

@container (max-width: 30rem) {
  .form__time-row {
    grid-template-columns: 1fr;
  }
}
</style>
