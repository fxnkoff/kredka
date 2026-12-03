<script setup lang="ts">
import {computed, onMounted, ref, shallowRef} from 'vue'
import {groupList, type Group} from '../../api/groups'
import {childList, type Child} from '../../api/children'
import {describeIpcError} from '../../api/errors'
import UiBadge from '../ui/UiBadge.vue'
import UiButton from '../ui/UiButton.vue'
import UiEmptyState from '../ui/UiEmptyState.vue'
import UiSkeleton from '../ui/UiSkeleton.vue'

// child_list with a null group_id returns every child in the database
// (src-tauri/src/repo/children.rs), so one extra round trip feeds all counts.
const emit = defineEmits<{ 'go-detail': [] }>()

const groups = shallowRef<Group[]>([])
const children = shallowRef<Child[]>([])
const loading = ref(true)
const loadError = ref('')

interface OverviewRow {
  group: Group
  activeCount: number
  totalCount: number
}

const rows = computed<OverviewRow[]>(() => {
  const byGroup = new Map<number, { active: number; total: number }>()
  for (const child of children.value) {
    const entry = byGroup.get(child.group_id) ?? {active: 0, total: 0}
    entry.total += 1
    if (child.active) entry.active += 1
    byGroup.set(child.group_id, entry)
  }
  return [...groups.value]
      .map((group) => {
        const counts = byGroup.get(group.id) ?? {active: 0, total: 0}
        return {group, activeCount: counts.active, totalCount: counts.total}
      })
      .sort((a, b) => {
        if (a.group.is_own !== b.group.is_own) return a.group.is_own ? -1 : 1
        return a.group.name.localeCompare(b.group.name, 'pl', {sensitivity: 'base'})
      })
})

function countLabel(row: OverviewRow): string {
  const {activeCount, totalCount} = row
  if (totalCount === activeCount) {
    return `${activeCount} ${activeCount === 1 ? 'child' : 'children'}`
  }
  return `${activeCount} of ${totalCount} children`
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = ''
  try {
    const [loadedGroups, loadedChildren] = await Promise.all([groupList(), childList(null)])
    groups.value = loadedGroups
    children.value = loadedChildren
  } catch (error) {
    loadError.value = describeIpcError(error, 'Could not load the overview. Try again.')
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <section class="panel" aria-label="All groups">
    <header class="panel__header">
      <h2 class="panel__title">All groups</h2>
    </header>

    <p v-if="loadError" class="panel__error" role="alert">
      {{ loadError }}
      <button type="button" class="panel__retry" @click="load">Try again</button>
    </p>

    <div v-else-if="loading" class="stack" role="status">
      <span class="visually-hidden">Loading the overview</span>
      <UiSkeleton height="48px"/>
      <UiSkeleton height="48px"/>
      <UiSkeleton height="48px"/>
    </div>

    <UiEmptyState
        v-else-if="rows.length === 0"
        title="No groups yet"
        message="Add your first preschool group to see the overview."
    >
      <UiButton @click="emit('go-detail')">Add a group</UiButton>
    </UiEmptyState>

    <ul v-else class="panel__list" role="list">
      <li v-for="row in rows" :key="row.group.id" class="overview__row">
        <div class="overview__main">
          <span class="overview__name-line">
            <span class="overview__name">{{ row.group.name }}</span>
            <UiBadge v-if="row.group.is_own" tone="primary">My group</UiBadge>
            <UiBadge v-if="row.group.is_english" tone="muted">English</UiBadge>
          </span>
          <span v-if="row.group.note" class="overview__note">{{ row.group.note }}</span>
        </div>
        <span class="overview__count">{{ countLabel(row) }}</span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-3);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
}

.panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}

.panel__title {
  font-size: var(--font-size-section);
  font-weight: 600;
  line-height: var(--line-height-body);
}

.panel__error {
  color: var(--color-danger);
  font-size: var(--font-size-body-small);
}

.panel__retry {
  padding: 0;
  border: none;
  background: none;
  color: var(--color-danger);
  font-size: var(--font-size-body-small);
  text-decoration: underline;
  cursor: pointer;
}

.panel__list {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  list-style: none;
  margin: 0;
  padding: 0;
}

.overview__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  min-block-size: var(--target-min);
  padding: var(--space-2) var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
}

.overview__main {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-1);
}

.overview__name-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
}

.overview__name {
  color: var(--color-text-primary);
  font-size: var(--font-size-body);
  font-weight: 600;
  line-height: var(--line-height-body);
}

.overview__note {
  color: var(--color-text-secondary);
  font-size: var(--font-size-caption);
  line-height: var(--line-height-caption);
  overflow-wrap: anywhere;
}

.overview__count {
  color: var(--color-text-secondary);
  font-size: var(--font-size-body-small);
  white-space: nowrap;
}
</style>
