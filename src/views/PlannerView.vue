<script setup lang="ts">
import {computed, onMounted, ref, shallowRef, watch} from 'vue'
import {describeIpcError} from '../api/errors'
import {groupList, type Group} from '../api/groups'
import {
  eventCreate,
  eventDelete,
  eventList,
  eventUpdate,
  dayNoteList,
  dayNoteSet,
  type DayNote,
  type DayNoteInput,
  type Event,
  type EventInput,
  type EventKind,
} from '../api/planner'
import {locale, t, type MessageKey} from '../i18n'
import DayNotesDialog from '../components/planner/DayNotesDialog.vue'
import EventFormDialog from '../components/planner/EventFormDialog.vue'
import {addDays, startOfWeek, toIsoDate} from '../components/planner/dates'
import UiEmptyState from '../components/ui/UiEmptyState.vue'
import UiIcon from '../components/ui/UiIcon.vue'
import UiSkeleton from '../components/ui/UiSkeleton.vue'

// Preschool weeks run Monday to Sunday so weekend entries stay visible.
const DAYS_IN_WEEK = 7

const groups = shallowRef<Group[]>([])

const weekStart = ref(startOfWeek(new Date()))
const today = toIsoDate(new Date())

const events = shallowRef<Event[]>([])
const dayNotes = shallowRef<DayNote[]>([])

const loading = ref(false)
const loadError = ref<string | null>(null)
// Guards against out-of-order responses when the week changes while
// a request is still in flight.
let loadToken = 0

const days = computed(() =>
    Array.from({length: DAYS_IN_WEEK}, (_, index) => addDays(weekStart.value, index)),
)

// Whether the displayed week is the current one; drives the Today
// button's pressed state.
const isCurrentWeek = computed(() => toIsoDate(startOfWeek(new Date())) === toIsoDate(weekStart.value))

const rangeLabel = computed(() => {
  const start = weekStart.value
  const end = addDays(weekStart.value, DAYS_IN_WEEK - 1)
  // Both ends carry the year only when the week crosses into January.
  const sameYear = start.getFullYear() === end.getFullYear()
  return t('planner.weekRange', {
    start: sameYear ? formatDayMonth(start) : formatDayYear(start),
    end: formatDayYear(end),
  })
})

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

const dayNotesByDay = computed(() => {
  const byDay = new Map<string, DayNote[]>()
  for (const note of dayNotes.value) {
    const list = byDay.get(note.date) ?? []
    list.push(note)
    byDay.set(note.date, list)
  }
  return byDay
})

function hasDayNotes(date: string): boolean {
  return (dayNotesByDay.value.get(date)?.length ?? 0) > 0
}

// Groups feed the block dialog (select + own-group default), not a
// filter: the grid shows every group's blocks.
const ownGroupId = computed(() => {
  const own = groups.value.find((group) => group.is_own) ?? groups.value[0]
  return own?.id ?? null
})

function groupName(groupId: number | null): string {
  if (groupId === null) return t('planner.allGroups')
  return groups.value.find((group) => group.id === groupId)?.name ?? ''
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
  try {
    groups.value = await groupList()
  } catch (error) {
    loadError.value = describeIpcError(error, t('planner.loadError'))
  }
}

async function loadWeek(): Promise<void> {
  const token = ++loadToken
  loading.value = true
  loadError.value = null
  try {
    const from = toIsoDate(weekStart.value)
    const to = toIsoDate(addDays(weekStart.value, DAYS_IN_WEEK - 1))
    // A null filter returns every group and shared blocks.
    const [eventRows, dayNoteRows] = await Promise.all([
      eventList(null, from, to),
      dayNoteList(null, from, to),
    ])
    // A newer request may have started while this one was in flight.
    if (token !== loadToken) return
    events.value = eventRows
    dayNotes.value = dayNoteRows
  } catch (error) {
    if (token !== loadToken) return
    loadError.value = describeIpcError(error, t('planner.loadError'))
  } finally {
    if (token === loadToken) loading.value = false
  }
}

function retryLoad(): void {
  void loadGroups()
  void loadWeek()
}

// Block dialog: create mode carries the clicked day for the date
// prefill, edit mode the block itself; the view owns the dialog state.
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

// Day notes use a separate dialog and remain per group. The two scopes
// are independent IPC upserts; retrying them is safe and idempotent.
const dayNotesOpen = ref(false)
const dayNotesDate = ref('')
const dayNotesError = ref('')
const dayNotesBusy = ref(false)

function openDayNotes(date: string): void {
  dayNotesDate.value = date
  dayNotesError.value = ''
  dayNotesOpen.value = true
}

function closeDayNotes(): void {
  if (dayNotesBusy.value) return
  dayNotesOpen.value = false
  dayNotesError.value = ''
}

async function handleSaveDayNotes(inputs: DayNoteInput[]): Promise<void> {
  if (dayNotesBusy.value) return
  dayNotesBusy.value = true
  dayNotesError.value = ''
  try {
    for (const input of inputs) await dayNoteSet(input)
    await loadWeek()
    dayNotesOpen.value = false
  } catch (error) {
    dayNotesError.value = describeIpcError(error, t('planner.dayNotesSaveError'))
    // If only the first scope succeeded, reload the actual state while
    // keeping the dialog and its drafts open for an informed retry.
    await loadWeek()
  } finally {
    dayNotesBusy.value = false
  }
}

function formatDayMonth(date: Date): string {
  return new Intl.DateTimeFormat(locale.value, {day: 'numeric', month: 'long'}).format(date)
}

function formatDayYear(date: Date): string {
  return new Intl.DateTimeFormat(locale.value, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

function formatWeekday(date: Date): string {
  return new Intl.DateTimeFormat(locale.value, {weekday: 'long'}).format(date)
}

onMounted(() => {
  void loadGroups()
  void loadWeek()
})
watch(weekStart, () => void loadWeek())
</script>

<template>
  <section class="planner">
    <header class="planner__header">
      <h1 class="planner__title">{{ t('planner.panel') }}</h1>
      <div class="planner__nav">
        <button
            type="button"
            class="planner__nav-button"
            :aria-label="t('planner.prevWeek')"
            @click="shiftWeek(-7)"
        >
          ‹
        </button>
        <button
            type="button"
            class="planner__nav-button"
            :class="{ 'planner__nav-button--active': isCurrentWeek }"
            :aria-pressed="isCurrentWeek"
            @click="goToday"
        >
          {{ t('planner.today') }}
        </button>
        <button
            type="button"
            class="planner__nav-button"
            :aria-label="t('planner.nextWeek')"
            @click="shiftWeek(7)"
        >
          ›
        </button>
      </div>
    </header>
    <p class="planner__range">{{ rangeLabel }}</p>

    <p v-if="loadError" class="planner__error" role="alert">
      {{ loadError }}
      <button type="button" class="planner__retry" @click="retryLoad">{{ t('common.tryAgain') }}</button>
    </p>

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
          <div class="planner__day-actions">
            <button
                type="button"
                class="planner__day-notes"
                :class="{ 'planner__day-notes--filled': hasDayNotes(toIsoDate(day)) }"
                :data-date="toIsoDate(day)"
                :aria-label="t('planner.dayNotesFor', {date: toIsoDate(day)})"
                :title="t('planner.dayNotes')"
                @click="openDayNotes(toIsoDate(day))"
            >
              <UiIcon name="notes"/>
              <span
                  v-if="hasDayNotes(toIsoDate(day))"
                  class="planner__day-notes-indicator"
                  aria-hidden="true"
              />
            </button>
            <button
                type="button"
                class="planner__day-add"
                :aria-label="t('planner.add')"
                @click="openCreate(toIsoDate(day))"
            >
              <UiIcon name="plus"/>
            </button>
          </div>
        </div>

        <ul
            v-if="entriesFor(toIsoDate(day)).length > 0"
            class="planner__entries"
            role="list"
            :aria-label="t('planner.entriesLabel')"
        >
          <li v-for="event in entriesFor(toIsoDate(day))" :key="event.id">
            <button type="button" class="planner__entry" @click="openEdit(event)">
              <span class="planner__entry-group">{{ groupName(event.group_id) }}</span>
              <span class="planner__entry-title">{{ entryTitle(event) }}</span>
              <span v-if="event.time_start !== null" class="planner__entry-time">
                {{ event.time_start }}–{{ event.time_end }}
              </span>
              <span v-if="event.is_english" class="planner__entry-badge">{{ t('planner.englishBadge') }}</span>
              <span v-if="event.note !== null" class="planner__entry-note">{{ event.note }}</span>
            </button>
          </li>
        </ul>
      </li>
    </ol>

    <DayNotesDialog
        :open="dayNotesOpen"
        :date="dayNotesDate"
        :initial-group-id="ownGroupId"
        :groups="groups"
        :notes="dayNotes"
        :busy="dayNotesBusy"
        :error="dayNotesError"
        @save="handleSaveDayNotes"
        @cancel="closeDayNotes"
    />

    <EventFormDialog
        :open="formOpen"
        :event="editing"
        :initial-date="formDate"
        :initial-group-id="ownGroupId"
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
  cursor: default;
}

.planner__range {
  margin: var(--space-1) 0 var(--space-3);
  font-size: var(--font-size-body-small);
  color: var(--color-text-secondary);
}

.planner__error {
  margin: 0 0 var(--space-2);
  color: var(--color-danger);
  font-size: var(--font-size-body-small);
}

.planner__retry {
  margin-inline-start: var(--space-2);
  padding: 0;
  border: none;
  background: transparent;
  color: var(--color-danger);
  text-decoration: underline;
  cursor: pointer;
}

.planner__grid {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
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

.planner__day-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-2);
}

.planner__day-actions {
  display: flex;
  flex-shrink: 0;
  gap: var(--space-1);
  margin-inline-start: auto;
}

.planner__day-add,
.planner__day-notes {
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

.planner__day-add:hover,
.planner__day-notes:hover {
  background: var(--color-surface-muted);
}

.planner__day-add:focus-visible,
.planner__day-notes:focus-visible {
  box-shadow: var(--focus-ring);
  outline: none;
}

.planner__day-notes {
  position: relative;
}

.planner__day-notes--filled {
  background: var(--color-primary-surface);
  color: var(--color-on-primary-surface);
}

.planner__day-notes-indicator {
  position: absolute;
  inset-block-start: 3px;
  inset-inline-end: 3px;
  inline-size: 6px;
  block-size: 6px;
  border-radius: var(--radius-full);
  background: var(--color-primary);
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

.planner__day--today .planner__day-weekday {
  color: inherit;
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

.planner__entry-group {
  font-size: var(--font-size-caption);
  line-height: var(--line-height-caption);
  color: var(--color-text-secondary);
}

.planner__entry-title {
  font-size: var(--font-size-body-small);
  font-weight: 600;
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
