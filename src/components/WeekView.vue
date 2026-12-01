<script setup lang="ts">
interface Day {
  label: string
  iso: string
}

const weekdayFormat = new Intl.DateTimeFormat(undefined, {weekday: 'long'})

function weekDays(reference: Date): Day[] {
  const monday = new Date(reference)
  monday.setDate(reference.getDate() - ((reference.getDay() + 6) % 7))

  return Array.from({length: 7}, (_, index) => {
    const date = new Date(monday)
    date.setDate(monday.getDate() + index)

    const iso = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('-')

    return {label: weekdayFormat.format(date), iso}
  })
}

const days = weekDays(new Date())
</script>

<template>
  <section class="week" aria-label="Week view">
    <ol class="week__grid">
      <li v-for="day in days" :key="day.iso" class="week__day">
        <h2 class="week__day-name">{{ day.label }}</h2>
      </li>
    </ol>
    <p class="week__empty">No events yet.</p>
  </section>
</template>

<style scoped>
.week {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.week__grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 0.25rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.week__day {
  min-height: 12rem;
  background: #f4f4f5;
  border-radius: 0.375rem;
}

.week__day-name {
  margin: 0;
  padding: 0.375rem 0.5rem;
  font-size: 0.875rem;
}

.week__empty {
  margin: 0.5rem 0 0;
  color: #52525b;
}
</style>
