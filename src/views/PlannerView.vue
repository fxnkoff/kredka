<script setup lang="ts">
import {computed, onMounted, ref, shallowRef, watch} from 'vue'
import {describeIpcError} from '../api/errors'
import {groupList, type Group} from '../api/groups'
import {
  dayNoteList,
  dayNoteSet,
  eventCreate,
  eventDelete,
  eventList,
  eventUpdate,
  type DayNote,
  type DayNoteScope,
  type Event,
  type EventInput,
  type EventKind,
} from '../api/planner'
import {locale, t, type MessageKey} from '../i18n'
import EventFormDialog from '../components/planner/EventFormDialog.vue'
import UiEmptyState from '../components/ui/UiEmptyState.vue'
import UiIcon from '../components/ui/UiIcon.vue'
import UiSkeleton from '../components/ui/UiSkeleton.vue'
import {addDays, startOfWeek, toIsoDate} from '../components/planner/dates'

// Preschool weeks run Monday to Friday (decision M2.2 B).
const DAYS_IN_WEEK = 5

const groups = shallowRef<Group[]>([])
const selectedGroupId = ref<number | null>(null)

const weekStart = ref(startOfWeek(new Date()))
const today = toIsoDate(new Date())

const events = shallowRef<Event[]>([])
// Server state: the fallback a failed save reverts to.
const notes = shallowRef<DayNote[]>([])
// Drafts are the single source of truth for what the textareas show.
const noteDrafts = ref<Record<string, string>>({})

const loading = ref(false)
const loadError = ref<string | null>(null)
const noteError = ref<string | null>(null)
// Guards against out-of-order responses when the week or group
// changes while a request is still in flight.
let loadToken = 0

const days = computed(() =>
    Array.from({length: DAYS_IN_WEEK}, (_, index) => addDays(weekStart.value, index)),
)

const rangeLabel = computed(() =>
    t('planner.weekRange', {
      start: formatDay(weekStart.value),
      end: formatDay(addDays(weekStart.value, DAYS_IN_WEEK - 1)),
    }),
)

// Whether the displayed week is the current one; drives the Today
// button's pressed state.
const isCurrentWeek = computed(() => toIsoDate(startOfWeek(new Date())) === toIsoDate(weekStart.value))

// A note slot draft is keyed as "date|scope".
function noteKey(date: string, scope: DayNoteScope): string {
  return `${date}|${scope}`
}

function serverNoteContent(date: string, scope: DayNoteScope): string {
  const note = notes.value.find((n) => n.date === date && n.scope === scope)
  return note?.content ?? ''
}

// The core already returns entries sorted by date then start time.
const eventsByDay = computed(() => {
  const byDay = new Map<string, Event[]>()
  for (const event of events.value) {
    const list = byDay.get(event.date_start) ?? []
    list.push(event)
    byDay.set(event.date_start, list)
  }
  return byDay
})

function entriesFor(date: string): Event[] {
  return eventsByDay.value.get(date) ?? []
}

const KIND_LABEL_KEYS: Record<EventKind, MessageKey> = {
  lesson: 'planner.kind.lesson',
  meal: 'planner.kind.meal',
  nap: 'planner.kind.nap',
  walk: 'planner.kind.walk',
  break: 'planner.kind.break',
  other: 'planner.kind.other',
}

// Empty titles are stored as NULL; the kind label stands in (M2.1).
function entryTitle(event: Event): string {
  return event.title ?? t(KIND_LABEL_KEYS[event.kind])
}

function shiftWeek(delta: number): void {
  weekStart.value = addDays(weekStart.value, delta)
}

function goToday(): void {
  weekStart.value = startOfWeek(new Date())
}

async function loadGroups(): Promise<void> {
  loading.value = true
  try {
    groups.value = await groupList()
    // The own group is the default: a teacher mostly plans her own
    // week. Falls back to the first group when none is marked.
    const preferred = groups.value.find((group) => group.is_own) ?? groups.value[0]
    selectedGroupId.value = preferred?.id ?? null
  } catch (error) {
    loadError.value = describeIpcError(error, t('planner.loadError'))
  } finally {
    loading.value = false
  }
}

async function loadWeek(): Promise<void> {
  const groupId = selectedGroupId.value
  if (groupId === null) {
    events.value = []
    notes.value = []
    noteDrafts.value = {}
    return
  }
  const token = ++loadToken
  loading.value = true
  loadError.value = null
  try {
    const from = toIsoDate(weekStart.value)
    const to = toIsoDate(addDays(weekStart.value, DAYS_IN_WEEK - 1))
    const [eventRows, noteRows] = await Promise.all([
      eventList(groupId, from, to),
      dayNoteList(groupId, from, to),
    ])
    // A newer request may have started while this one was in flight.
    if (token !== loadToken) return
    events.value = eventRows
    notes.value = noteRows
    const drafts: Record<string, string> = {}
    for (let index = 0; index < DAYS_IN_WEEK; index++) {
      const date = toIsoDate(addDays(weekStart.value, index))
      drafts[noteKey(date, 'theme')] = ''
      drafts[noteKey(date, 'english')] = ''
    }
    for (const note of noteRows) {
      drafts[noteKey(note.date, note.scope)] = note.content
    }
    noteDrafts.value = drafts
  } catch (error) {
    if (token !== loadToken) return
    loadError.value = describeIpcError(error, t('planner.loadError'))
  } finally {
    if (token === loadToken) loading.value = false
  }
}

function retryLoad(): void {
  if (groups.value.length === 0) {
    void loadGroups()
  } else {
    void loadWeek()
  }
}

// Saves on blur: quick to write, no explicit save button. A blank
// draft means "no note" and removes the row on the core side.
async function saveNote(date: string, scope: DayNoteScope): Promise<void> {
  const groupId = selectedGroupId.value
  if (groupId === null) return
  const value = noteDrafts.value[noteKey(date, scope)] ?? ''
  noteError.value = null
  try {
    await dayNoteSet({
      group_id: groupId,
      date,
      scope,
      content: value.trim() === '' ? null : value,
    })
  } catch (error) {
    // Revert the draft to the last known server state.
    noteDrafts.value[noteKey(date, scope)] = serverNoteContent(date, scope)
    noteError.value = describeIpcError(error, t('planner.saveError'))
  }
}

// Entry form dialog: create mode carries the clicked day for the date
// prefill, edit mode the entry itself; the view owns the dialog state.
const formOpen = ref(false)
const editing = ref<Event | null>(null)
const formDate = ref('')
const formError = ref('')
const entryBusy = ref(false)

function openCreate(date: string): void {
  editing.value = null
  formDate.value = date
  formError.value = ''
  formOpen.value = true
}

function openEdit(event: Event): void {
  editing.value = event
  formError.value = ''
  formOpen.value = true
}

function closeForm(): void {
  formOpen.value = false
  editing.value = null
}

async function handleSave(input: EventInput): Promise<void> {
  if (entryBusy.value) return
  entryBusy.value = true
  formError.value = ''
  try {
    if (editing.value) {
      await eventUpdate(editing.value.id, input)
    } else {
      await eventCreate(input)
    }
    closeForm()
    await loadWeek()
  } catch (error) {
    formError.value = describeIpcError(error, t('planner.saveError'))
  } finally {
    entryBusy.value = false
  }
}

async function handleDeleteEntry(event: Event): Promise<void> {
  if (entryBusy.value) return
  entryBusy.value = true
  formError.value = ''
  try {
    await eventDelete(event.id)
    closeForm()
    await loadWeek()
  } catch (error) {
    formError.value = describeIpcError(error, t('planner.deleteError'))
  } finally {
    entryBusy.value = false
  }
}

function formatDay(date: Date): string {
  return new Intl.DateTimeFormat(locale.value, {day: 'numeric', month: 'long'}).format(date)
}

function formatDayMonth(date: Date): string {
  return new Intl.DateTimeFormat(locale.value, {day: 'numeric', month: 'long'}).format(date)
}

function formatWeekday(date: Date): string {
  return new Intl.DateTimeFormat(locale.value, {weekday: 'long'}).format(date)
}

onMounted(loadGroups)
watch([selectedGroupId, weekStart], () => void loadWeek())
</script>

<template>
  <section class="planner">
    <header class="planner__header">
      <h1 class="planner__title">{{ t('planner.panel') }}</h1>
      <div class="planner__nav">
        <button type="button" class="planner__nav-button" :aria-label="t('planner.prevWeek')" @click="shiftWeek(-7)">‹
        </button>
        <button
            type="button"
            class="planner__nav-button"
            :class="{ 'planner__nav-button--active': isCurrentWeek }"
            :aria-pressed="isCurrentWeek"
            @click="goToday"
        >{{ t('planner.today') }}
        </button>
        <button type="button" class="planner__nav-button" :aria-label="t('planner.nextWeek')" @click="shiftWeek(7)">›
        </button>
      </div>
    </header>
    <div class="planner__meta">
      <p class="planner__range">{{ rangeLabel }}</p>
      <label v-if="groups.length > 0" class="planner__group">
        <span class="planner__group-label">{{ t('planner.groupLabel') }}</span>
        <select v-model="selectedGroupId" class="planner__group-select">
          <option v-for="group in groups" :key="group.id" :value="group.id">{{ group.name }}</option>
        </select>
      </label>
    </div>

    <p v-if="loadError" class="planner__error" role="alert">
      {{ loadError }}
      <button type="button" class="planner__retry" @click="retryLoad">{{ t('common.tryAgain') }}</button>
    </p>
    <p v-else-if="noteError" class="planner__error" role="alert">{{ noteError }}</p>

    <div v-if="loading" class="stack" role="status">
      <span class="visually-hidden">{{ t('planner.loading') }}</span>
      <UiSkeleton height="48px"/>
      <UiSkeleton height="48px"/>
      <UiSkeleton height="48px"/>
    </div>

    <UiEmptyState
        v-else-if="groups.length === 0"
        :title="t('planner.emptyTitle')"
        :message="t('planner.emptyMessage')"
    />

    <ol v-else class="planner__grid" role="list">
      <li
          v-for="day in days"
          :key="toIsoDate(day)"
          class="planner__day"
          :class="{ 'planner__day--today': toIsoDate(day) === today }"
      >
        <div class="planner__day-head">
          <h2 class="planner__day-title">
            <span class="planner__day-date">{{ formatDayMonth(day) }}</span>
            <span class="planner__day-weekday">{{ formatWeekday(day) }}</span>
          </h2>
          <button
              type="button"
              class="planner__day-add"
              :aria-label="t('planner.add')"
              @click="openCreate(toIsoDate(day))"
          >
            <UiIcon name="plus"/>
          </button>
        </div>

        <label class="planner__note">
          <span class="planner__note-label">{{ t('planner.themeLabel') }}</span>
          <textarea
              v-model="noteDrafts[noteKey(toIsoDate(day), 'theme')]"
              class="planner__note-input"
              rows="2"
              :placeholder="t('planner.themePlaceholder')"
              @change="saveNote(toIsoDate(day), 'theme')"
          />
        </label>
        <label class="planner__note">
          <span class="planner__note-label">{{ t('planner.englishLabel') }}</span>
          <textarea
              v-model="noteDrafts[noteKey(toIsoDate(day), 'english')]"
              class="planner__note-input"
              rows="2"
              :placeholder="t('planner.englishPlaceholder')"
              @change="saveNote(toIsoDate(day), 'english')"
          />
        </label>

        <ul
            v-if="entriesFor(toIsoDate(day)).length > 0"
            class="planner__entries"
            role="list"
            :aria-label="t('planner.entriesLabel')"
        >
          <li v-for="event in entriesFor(toIsoDate(day))" :key="event.id">
            <button type="button" class="planner__entry" @click="openEdit(event)">
              <span class="planner__entry-title">{{ entryTitle(event) }}</span>
              <span v-if="event.time_start !== null" class="planner__entry-time">{{ event.time_start }}–{{ event.time_end }}</span>
              <span v-if="event.is_english" class="planner__entry-badge">{{ t('planner.englishBadge') }}</span>
              <span v-if="event.note !== null" class="planner__entry-note">{{ event.note }}</span>
            </button>
          </li>
        </ul>
      </li>
    </ol>
    <EventFormDialog
        :open="formOpen"
        :event="editing"
        :initial-date="formDate"
        :initial-group-id="selectedGroupId"
        :groups="groups"
        :busy="entryBusy"
        :error="formError"
        @save="handleSave"
        @cancel="closeForm"
        @delete="handleDeleteEntry"
    />
  </section>
</template>

<style scoped>
.planner {
  display: flex;
  flex-direction: column;
  min-block-size: 100%;
}

.planner__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.planner__title {
  margin: 0;
  font-size: var(--font-size-page-title);
}

.planner__nav {
  display: flex;
  gap: var(--space-1);
}

.planner__nav-button {
  min-inline-size: var(--target-min);
  block-size: var(--control-height);
  padding: 0 var(--space-2);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-text-primary);
  cursor: pointer;
}

.planner__nav-button:hover {
  background: var(--color-surface-muted);
}

.planner__nav-button:focus-visible {
  box-shadow: var(--focus-ring);
  outline: none;
}

.planner__nav-button--active {
  background: var(--color-surface-muted);
  color: var(--color-text-primary);
  cursor: default;
}

.planner__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  margin: var(--space-1) 0 var(--space-3);
}

.planner__range {
  margin: 0;
  font-size: var(--font-size-body-small);
  color: var(--color-text-secondary);
}

.planner__group {
  display: flex;
  align-items: center;
  gap: var(--space-1);
}

.planner__group-label {
  font-size: var(--font-size-caption);
  line-height: var(--line-height-caption);
  color: var(--color-text-secondary);
}

.planner__group-select {
  block-size: var(--control-height);
  padding-inline: var(--space-2);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text-primary);
}

.planner__group-select:focus-visible {
  box-shadow: var(--focus-ring);
  outline: none;
}

.planner__error {
  margin: 0 0 var(--space-2);
  color: var(--color-danger);
  font-size: var(--font-size-body-small);
}

.planner__retry {
  margin-inline-start: var(--space-2);
  border: none;
  background: transparent;
  padding: 0;
  color: var(--color-danger);
  text-decoration: underline;
  cursor: pointer;
}

.planner__grid {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: var(--space-2);
  list-style: none;
  margin: 0;
  padding: 0;
}

.planner__day {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-block-size: 240px;
  padding: var(--space-2);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
}

.planner__day--today {
  background: var(--color-primary-surface);
  color: var(--color-on-primary-surface);
}

.planner__day-title {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  margin: 0;
}

.planner__day-date {
  font-size: var(--font-size-body);
  font-weight: 600;
  line-height: var(--line-height-body);
}

.planner__day-weekday {
  font-size: var(--font-size-caption);
  line-height: var(--line-height-caption);
  color: var(--color-text-secondary);
}

.planner__day--today .planner__day-date,
.planner__day--today .planner__day-weekday {
  color: inherit;
}

.planner__day-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-2);
}

.planner__day-add {
  display: flex;
  align-items: center;
  justify-content: center;
  inline-size: var(--target-min);
  block-size: var(--target-min);
  flex-shrink: 0;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: transparent;
  color: inherit;
  cursor: pointer;
}

.planner__day-add:hover {
  background: var(--color-surface-muted);
}

.planner__day-add:focus-visible {
  box-shadow: var(--focus-ring);
  outline: none;
}

.planner__note {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.planner__note-label {
  font-size: var(--font-size-caption);
  line-height: var(--line-height-caption);
  color: var(--color-text-secondary);
}

.planner__day--today .planner__note-label {
  color: inherit;
}

.planner__note-input {
  resize: vertical;
  padding: var(--space-1) var(--space-2);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text-primary);
  font: inherit;
  font-size: var(--font-size-body-small);
}

.planner__note-input:focus-visible {
  box-shadow: var(--focus-ring);
  outline: none;
}

.planner__entries {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  list-style: none;
  margin: var(--space-1) 0 0;
  padding: 0;
}

.planner__entry {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  inline-size: 100%;
  padding: var(--space-1) var(--space-2);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text-primary);
  text-align: start;
  cursor: pointer;
}

.planner__entry:hover {
  background: var(--color-surface-muted);
}

.planner__entry:focus-visible {
  box-shadow: var(--focus-ring);
  outline: none;
}

.planner__entry-title {
  font-size: var(--font-size-body-small);
}

.planner__entry-time {
  font-size: var(--font-size-caption);
  line-height: var(--line-height-caption);
  color: var(--color-text-secondary);
}

.planner__entry-badge {
  align-self: flex-start;
  padding: 0 var(--space-1);
  border-radius: var(--radius-full);
  background: var(--color-primary-surface);
  color: var(--color-on-primary-surface);
  font-size: var(--font-size-caption);
  line-height: var(--line-height-caption);
}

.planner__entry-note {
  font-size: var(--font-size-caption);
  line-height: var(--line-height-caption);
  color: var(--color-text-secondary);
}

@container (max-width: 45rem) {
  .planner__grid {
    grid-template-columns: 1fr;
  }
}
</style>
