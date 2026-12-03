<script setup lang="ts">
import {computed, onMounted, ref, shallowRef} from 'vue'
import {
  groupCreate,
  groupDelete,
  groupList,
  groupMarkOwn,
  groupUpdate,
  type Group,
  type GroupInput,
} from '../../api/groups'
import {childList, type Child} from '../../api/children'
import {describeIpcError} from '../../api/errors'
import {t} from '../../i18n'
import UiButton from '../ui/UiButton.vue'
import UiConfirmDialog from '../ui/UiConfirmDialog.vue'
import UiEmptyState from '../ui/UiEmptyState.vue'
import UiSkeleton from '../ui/UiSkeleton.vue'
import GroupForm from './GroupForm.vue'
import GroupRow from './GroupRow.vue'

const selectedId = defineModel<number | null>('selectedId', {required: true})

const groups = shallowRef<Group[]>([])
// Active/total children per group, from one child_list(null) round trip
// (the core returns every child for a null group id).
const counts = shallowRef<Map<number, { active: number; total: number }>>(new Map())
const loading = ref(true)
const loadError = ref('')
const actionError = ref('')
const formMode = ref<'closed' | 'create' | 'edit'>('closed')
const editing = ref<Group | null>(null)
const formError = ref('')
const busy = ref(false)
const pendingDelete = ref<Group | null>(null)

const sorted = computed(() => {
  const list = [...groups.value]
  list.sort((a, b) => {
    if (a.is_own !== b.is_own) return a.is_own ? -1 : 1
    return a.name.localeCompare(b.name, 'pl', {sensitivity: 'base'})
  })
  return list
})

const formVisible = computed(() => formMode.value !== 'closed')

function countByGroup(children: Child[]): Map<number, { active: number; total: number }> {
  const map = new Map<number, { active: number; total: number }>()
  for (const child of children) {
    const entry = map.get(child.group_id) ?? {active: 0, total: 0}
    entry.total += 1
    if (child.active) entry.active += 1
    map.set(child.group_id, entry)
  }
  return map
}

function countLabel(group: Group): string {
  const entry = counts.value.get(group.id)
  const active = entry?.active ?? 0
  const total = entry?.total ?? 0
  if (total === active) {
    return t('groups.count', {count: active})
  }
  return t('groups.countOf', {count: total, active, total})
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = ''
  try {
    const [loadedGroups, allChildren] = await Promise.all([groupList(), childList(null)])
    groups.value = loadedGroups
    counts.value = countByGroup(allChildren)
    if (selectedId.value === null) selectDefault()
  } catch (error) {
    loadError.value = describeIpcError(error, t('groups.loadError'))
  } finally {
    loading.value = false
  }
}

// Counts-only refresh for child mutations elsewhere in the view:
// no loading flash, keeps the current selection untouched.
async function refreshCounts(): Promise<void> {
  try {
    counts.value = countByGroup(await childList(null))
  } catch {
    // Best-effort: the next full load retries.
  }
}

function selectDefault(): void {
  const own = groups.value.find((group) => group.is_own)
  selectedId.value = own?.id ?? groups.value[0]?.id ?? null
}

function openCreate(): void {
  formMode.value = 'create'
  editing.value = null
  formError.value = ''
  actionError.value = ''
}

function openEdit(group: Group): void {
  formMode.value = 'edit'
  editing.value = group
  formError.value = ''
  actionError.value = ''
}

function closeForm(): void {
  formMode.value = 'closed'
  editing.value = null
  formError.value = ''
}

async function handleSave(input: GroupInput): Promise<void> {
  if (busy.value) return
  busy.value = true
  formError.value = ''
  try {
    if (formMode.value === 'create') {
      const created = await groupCreate(input)
      await load()
      selectedId.value = created.id
    } else if (editing.value) {
      const id = editing.value.id
      await groupUpdate(id, input)
      await load()
      selectedId.value = id
    }
    closeForm()
  } catch (error) {
    formError.value = describeIpcError(error, t('groups.saveError'))
  } finally {
    busy.value = false
  }
}

function handleDelete(group: Group): void {
  pendingDelete.value = group
}

async function confirmDelete(): Promise<void> {
  const group = pendingDelete.value
  if (!group || busy.value) return
  busy.value = true
  try {
    await groupDelete(group.id)
    pendingDelete.value = null
    await load()
    if (selectedId.value === group.id) selectDefault()
  } catch (error) {
    pendingDelete.value = null
    actionError.value = describeIpcError(error, t('groups.deleteError'))
  } finally {
    busy.value = false
  }
}

async function handleMarkOwn(group: Group): Promise<void> {
  if (busy.value) return
  busy.value = true
  actionError.value = ''
  try {
    await groupMarkOwn(group.id)
    await load()
    selectedId.value = group.id
  } catch (error) {
    actionError.value = describeIpcError(error, t('groups.markOwnError'))
  } finally {
    busy.value = false
  }
}

onMounted(load)

defineExpose({refreshCounts})
</script>

<template>
  <section class="panel" :aria-label="t('groups.panel')">
    <header class="panel__header">
      <h2 class="panel__title">{{ t('groups.panel') }}</h2>
      <UiButton v-if="!formVisible && groups.length > 0" @click="openCreate">{{ t('groups.add') }}</UiButton>
    </header>

    <p v-if="loadError" class="panel__error" role="alert">
      {{ loadError }}
      <button type="button" class="panel__retry" @click="load">{{ t('common.tryAgain') }}</button>
    </p>
    <p v-else-if="actionError" class="panel__error" role="alert">{{ actionError }}</p>

    <div v-if="loading" class="stack" role="status">
      <span class="visually-hidden">{{ t('groups.loading') }}</span>
      <UiSkeleton height="48px"/>
      <UiSkeleton height="48px"/>
      <UiSkeleton height="48px"/>
    </div>

    <GroupForm
        v-else-if="formVisible"
        :group="editing"
        :error="formError"
        :busy="busy"
        @save="handleSave"
        @cancel="closeForm"
    />

    <UiEmptyState v-else-if="groups.length === 0"
                  :title="t('groups.emptyTitle')"
                  :message="t('groups.emptyMessage')">
      <UiButton @click="openCreate">{{ t('groups.add') }}</UiButton>
    </UiEmptyState>

    <ul v-else class="panel__list" role="list">
      <GroupRow
          v-for="group in sorted"
          :key="group.id"
          :group="group"
          :selected="group.id === selectedId"
          :count-label="countLabel(group)"
          @select="selectedId = $event"
          @edit="openEdit"
          @delete="handleDelete"
          @mark-own="handleMarkOwn"
      />
    </ul>

    <UiConfirmDialog
        :open="pendingDelete !== null"
        :title="t('groups.delete')"
        :message="pendingDelete ? t('groups.deleteMessage', {name: pendingDelete.name}) : ''"
        :busy="busy"
        @confirm="confirmDelete"
        @cancel="pendingDelete = null"
    />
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
</style>
