<script setup lang="ts">
import {onMounted, ref, watch} from 'vue'
import type {Group} from '../../api/groups'
import type {DayNote, DayNoteInput, DayNoteScope} from '../../api/planner'
import {t} from '../../i18n'
import UiButton from '../ui/UiButton.vue'

const props = withDefaults(
    defineProps<{
      open: boolean
      date: string
      initialGroupId?: number | null
      groups?: Group[]
      notes?: DayNote[]
      error?: string
      busy?: boolean
    }>(),
    {
      initialGroupId: null,
      groups: () => [],
      notes: () => [],
      error: '',
      busy: false,
    },
)

const emit = defineEmits<{
  save: [inputs: DayNoteInput[]]
  cancel: []
}>()

const dialog = ref<HTMLDialogElement | null>(null)

function contentFor(group: number | null, scope: DayNoteScope): string {
  if (group === null) return ''
  return props.notes.find(
      (note) => note.group_id === group && note.date === props.date && note.scope === scope,
  )?.content ?? ''
}

// Drafts start from the props so a dialog mounted already open renders
// prefilled on its first paint. Notes are per group and per day.
const groupId = ref<number | null>(props.initialGroupId ?? props.groups[0]?.id ?? null)
const theme = ref(contentFor(groupId.value, 'theme'))
const english = ref(contentFor(groupId.value, 'english'))

function resetFields(): void {
  theme.value = contentFor(groupId.value, 'theme')
  english.value = contentFor(groupId.value, 'english')
}

function resetDialog(): void {
  groupId.value = props.initialGroupId ?? props.groups[0]?.id ?? null
  resetFields()
}

function syncDialog(open: boolean): void {
  const element = dialog.value
  if (!element) return
  if (open) {
    resetDialog()
    // Guarded: test environments (happy-dom) do not implement showModal.
    if (typeof element.showModal === 'function' && !element.open) element.showModal()
  } else if (element.open) {
    element.close()
  }
}

watch(() => props.open, syncDialog)
watch(() => props.date, () => {
  if (props.open) resetFields()
})
// Changing groups loads that group's saved notes. Deliberately do not
// reset drafts when the notes prop refreshes after a save attempt.
watch(groupId, resetFields)

onMounted(() => {
  if (props.open) syncDialog(true)
})

function submit(): void {
  const group = groupId.value
  if (group === null || props.date === '' || props.busy) return
  const trimmedTheme = theme.value.trim()
  const trimmedEnglish = english.value.trim()
  emit('save', [
    {
      group_id: group,
      date: props.date,
      scope: 'theme',
      content: trimmedTheme === '' ? null : trimmedTheme,
    },
    {
      group_id: group,
      date: props.date,
      scope: 'english',
      content: trimmedEnglish === '' ? null : trimmedEnglish,
    },
  ])
}
</script>

<template>
  <dialog
      id="day-notes-dialog"
      ref="dialog"
      class="dialog"
      aria-labelledby="day-notes-title"
      @cancel.prevent="emit('cancel')"
  >
    <form class="form" novalidate @submit.prevent="submit">
      <h2 id="day-notes-title" class="form__title">{{ t('planner.dayNotes') }}</h2>
      <p class="dialog__date">{{ t('planner.formDate') }}: {{ date }}</p>

      <div class="form__field">
        <label class="form__label" for="day-notes-group">{{ t('planner.groupLabel') }}</label>
        <select id="day-notes-group" v-model="groupId" class="form__input" :disabled="busy">
          <option v-for="group in groups" :key="group.id" :value="group.id">{{ group.name }}</option>
        </select>
      </div>

      <div class="form__field">
        <label class="form__label" for="day-notes-theme">{{ t('planner.dayNotesTheme') }}</label>
        <textarea
            id="day-notes-theme"
            v-model="theme"
            class="form__input form__input--area"
            rows="3"
            :disabled="busy"
        />
      </div>

      <div class="form__field">
        <label class="form__label" for="day-notes-english">{{ t('planner.dayNotesEnglish') }}</label>
        <textarea
            id="day-notes-english"
            v-model="english"
            class="form__input form__input--area"
            rows="3"
            :disabled="busy"
        />
      </div>

      <p v-if="error" class="form__error" role="alert">{{ error }}</p>

      <div class="dialog__actions">
        <span class="dialog__spacer"/>
        <UiButton id="day-notes-cancel" variant="secondary" :disabled="busy" @click="emit('cancel')">
          {{ t('common.cancel') }}
        </UiButton>
        <UiButton
            id="day-notes-save"
            :disabled="busy || groupId === null || date === ''"
            @click="submit"
        >
          {{ t('common.save') }}
        </UiButton>
      </div>
    </form>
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

.dialog__date {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: var(--font-size-body-small);
}

.form__field {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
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
