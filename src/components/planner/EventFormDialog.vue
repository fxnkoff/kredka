<script setup lang="ts">
import {onMounted, ref, watch} from 'vue'
import type {Group} from '../../api/groups'
import type {Event, EventInput, EventKind} from '../../api/planner'
import {t, type MessageKey} from '../../i18n'
import UiButton from '../ui/UiButton.vue'
import UiCheckbox from '../ui/UiCheckbox.vue'
import UiConfirmDialog from '../ui/UiConfirmDialog.vue'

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

const KIND_OPTIONS: readonly EventKind[] = ['lesson', 'meal', 'nap', 'walk', 'break', 'other']
const KIND_LABEL_KEYS: Record<EventKind, MessageKey> = {
  lesson: 'planner.kind.lesson',
  meal: 'planner.kind.meal',
  nap: 'planner.kind.nap',
  walk: 'planner.kind.walk',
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

function resetFields(): void {
  kind.value = props.event?.kind ?? 'lesson'
  groupId.value = draftGroupId()
  date.value = props.event?.date_start ?? props.initialDate
  timeStart.value = props.event?.time_start ?? ''
  timeEnd.value = props.event?.time_end ?? ''
  title.value = props.event?.title ?? ''
  note.value = props.event?.note ?? ''
  isEnglish.value = props.event?.is_english ?? false
  dateError.value = ''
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

function submit(): void {
  dateError.value = ''
  const selection = groupId.value
  if (selection === '') return
  const group = selection === ALL_GROUPS ? null : selection
  if (date.value === '') {
    dateError.value = t('planner.formDateRequired')
    return
  }
  const trimmedTitle = title.value.trim()
  const trimmedNote = note.value.trim()
  emit('save', {
    group_id: group,
    kind: kind.value,
    title: trimmedTitle === '' ? null : trimmedTitle,
    date_start: date.value,
    // Hours are optional: a pair or nothing (the core enforces it).
    time_start: timeStart.value === '' ? null : timeStart.value,
    time_end: timeEnd.value === '' ? null : timeEnd.value,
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
  <dialog ref="dialog" class="dialog" aria-labelledby="entry-form-title" @cancel.prevent="emit('cancel')">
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
            v-model="date"
            class="form__input"
            type="date"
            :class="{ 'form__input--invalid': dateError }"
            :aria-invalid="dateError ? 'true' : undefined"
            :aria-describedby="dateError ? 'entry-date-error' : undefined"
        />
        <p v-if="dateError" id="entry-date-error" class="form__error" role="alert">{{ dateError }}</p>
      </div>

      <div class="form__time-row">
        <div class="form__field">
          <label class="form__label" for="entry-time-start">{{ t('planner.formFrom') }}</label>
          <input id="entry-time-start" v-model="timeStart" class="form__input" type="time"/>
        </div>
        <div class="form__field">
          <label class="form__label" for="entry-time-end">{{ t('planner.formTo') }}</label>
          <input id="entry-time-end" v-model="timeEnd" class="form__input" type="time"/>
        </div>
      </div>

      <div class="form__field">
        <label class="form__label" for="entry-title">{{ t('planner.formTitle') }}</label>
        <input
            id="entry-title"
            v-model="title"
            class="form__input"
            type="text"
            :placeholder="t('planner.formTitlePlaceholder')"
            autocomplete="off"
        />
      </div>

      <div class="form__field">
        <label class="form__label" for="entry-note">{{ t('common.note') }}</label>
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
        <UiButton :disabled="busy" @click="submit">{{ t('common.save') }}</UiButton>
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
  min-inline-size: 28rem;
  max-inline-size: 40rem;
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
  font-size: var(--font-size-body);
  font-weight: 600;
}

.form__field {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.form__time-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-2);
}

.form__label {
  color: var(--color-text-secondary);
  font-size: var(--font-size-body-small);
}

.form__input {
  inline-size: 100%;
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
  color: var(--color-danger);
  font-size: var(--font-size-body-small);
}

.dialog__actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-2);
}

.dialog__spacer {
  flex: 1;
}
</style>
