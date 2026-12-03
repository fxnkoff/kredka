<script setup lang="ts">
import {computed, ref} from 'vue'
import {locale, t} from '../i18n'
import {addDays, startOfWeek, toIsoDate} from '../components/planner/dates'

// Preschool weeks run Monday to Friday (decision M2.2 B).
const DAYS_IN_WEEK = 5

const weekStart = ref(startOfWeek(new Date()))
const today = toIsoDate(new Date())

const days = computed(() =>
    Array.from({length: DAYS_IN_WEEK}, (_, index) => addDays(weekStart.value, index)),
)

const rangeLabel = computed(() =>
    t('planner.weekRange', {
      start: formatDay(weekStart.value),
      end: formatDay(addDays(weekStart.value, DAYS_IN_WEEK - 1)),
    }),
)

function shiftWeek(delta: number): void {
  weekStart.value = addDays(weekStart.value, delta)
}

function goToday(): void {
  weekStart.value = startOfWeek(new Date())
}

function formatDay(date: Date): string {
  return new Intl.DateTimeFormat(locale.value, {day: 'numeric', month: 'long'}).format(date)
}

function formatWeekday(date: Date): string {
  return new Intl.DateTimeFormat(locale.value, {weekday: 'short'}).format(date)
}

function formatDayNumber(date: Date): string {
  return new Intl.DateTimeFormat(locale.value, {day: 'numeric'}).format(date)
}
</script>

<template>
  <section class="planner">
    <header class="planner__header">
      <h1 class="planner__title">{{ t('planner.panel') }}</h1>
      <div class="planner__nav">
        <button type="button" class="planner__nav-button" :aria-label="t('planner.prevWeek')" @click="shiftWeek(-7)">‹
        </button>
        <button type="button" class="planner__nav-button" @click="goToday">{{ t('planner.today') }}</button>
        <button type="button" class="planner__nav-button" :aria-label="t('planner.nextWeek')" @click="shiftWeek(7)">›
        </button>
      </div>
    </header>
    <p class="planner__range">{{ rangeLabel }}</p>
    <ol class="planner__grid" role="list">
      <li
          v-for="day in days"
          :key="toIsoDate(day)"
          class="planner__day"
          :class="{ 'planner__day--today': toIsoDate(day) === today }"
      >
        <h2 class="planner__day-title">{{ formatWeekday(day) }} {{ formatDayNumber(day) }}</h2>
      </li>
    </ol>
  </section>
</template>

<style scoped>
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
}

.planner__range {
  margin: var(--space-1) 0 var(--space-3);
  font-size: var(--font-size-body-small);
  color: var(--color-text-secondary);
}

.planner__grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: var(--space-2);
  list-style: none;
  margin: 0;
  padding: 0;
}

.planner__day {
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
  margin: 0;
  font-size: var(--font-size-body-small);
  color: var(--color-text-secondary);
}

.planner__day--today .planner__day-title {
  color: inherit;
}

@container (max-width: 45rem) {
  .planner__grid {
    grid-template-columns: 1fr;
  }
}
</style>
