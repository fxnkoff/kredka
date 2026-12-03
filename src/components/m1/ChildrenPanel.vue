<script setup lang="ts">
import {computed, onMounted, ref, shallowRef, watch} from 'vue'
import {childCreate, childDelete, childList, childUpdate, type Child, type ChildInput} from '../../api/children'
import {groupList, type Group} from '../../api/groups'
import {describeIpcError} from '../../api/errors'
import {t} from '../../i18n'
import UiButton from '../ui/UiButton.vue'
import UiCheckbox from '../ui/UiCheckbox.vue'
import UiConfirmDialog from '../ui/UiConfirmDialog.vue'
import UiEmptyState from '../ui/UiEmptyState.vue'
import UiSkeleton from '../ui/UiSkeleton.vue'
import ChildForm from './ChildForm.vue'
import ChildRow from './ChildRow.vue'

// The panel fetches its own copy of groups (header title + assignment select):
// a local app, one cheap IPC round-trip, keeps panels independent.
const props = withDefaults(defineProps<{ selectedGroupId?: number | null }>(), {selectedGroupId: null})

// Tells the parent view that a child was created/updated/deleted, so sibling
// panels can refresh derived data (group child counts).
const emit = defineEmits<{ changed: [] }>()

const children = shallowRef<Child[]>([])
const groups = shallowRef<Group[]>([])
const loading = ref(false)
const loadError = ref('')
const actionError = ref('')
const showInactive = ref(false)
const formMode = ref<'closed' | 'create' | 'edit'>('closed')
const editing = ref<Child | null>(null)
const formError = ref('')
const busy = ref(false)
const pendingDelete = ref<Child | null>(null)

const currentGroup = computed(() => groups.value.find((group) => group.id === props.selectedGroupId) ?? null)
const activeChildren = computed(() => children.value.filter((child) => child.active))
const activeCount = computed(() => activeChildren.value.length)
const inactiveCount = computed(() => children.value.length - activeCount.value)
const formVisible = computed(() => formMode.value !== 'closed')

const visible = computed(() => {
  const list = showInactive.value ? children.value : activeChildren.value
  return [...list].sort((a, b) => displayName(a).localeCompare(displayName(b), 'pl', {sensitivity: 'base'}))
})

function displayName(child: Child): string {
  return child.last_name ? `${child.first_name} ${child.last_name}` : child.first_name
}

async function load(): Promise<void> {
  if (props.selectedGroupId === null) {
    children.value = []
    return
  }
  loading.value = true
  loadError.value = ''
  try {
    children.value = await childList(props.selectedGroupId)
  } catch (error) {
    loadError.value = describeIpcError(error, t('children.loadError'))
  } finally {
    loading.value = false
  }
}

async function loadGroups(): Promise<void> {
  try {
    groups.value = await groupList()
  } catch {
    // The header falls back to a generic title; nothing else depends on this.
  }
}

watch(
    () => props.selectedGroupId,
    (next, previous) => {
      if (next === previous) return
      showInactive.value = false
      actionError.value = ''
      closeForm()
      load()
    },
)

onMounted(() => {
  void Promise.all([load(), loadGroups()])
})

function openCreate(): void {
  formMode.value = 'create'
  editing.value = null
  formError.value = ''
  actionError.value = ''
}

function openEdit(child: Child): void {
  formMode.value = 'edit'
  editing.value = child
  formError.value = ''
  actionError.value = ''
}

function closeForm(): void {
  formMode.value = 'closed'
  editing.value = null
  formError.value = ''
}

async function handleSave(input: ChildInput): Promise<void> {
  if (busy.value) return
  busy.value = true
  formError.value = ''
  try {
    if (formMode.value === 'create') {
      await childCreate(input)
    } else if (editing.value) {
      await childUpdate(editing.value.id, input)
    }
    closeForm()
    await load()
    emit('changed')
  } catch (error) {
    formError.value = describeIpcError(error, t('children.saveError'))
  } finally {
    busy.value = false
  }
}

async function handleToggleActive(child: Child): Promise<void> {
  if (busy.value) return
  busy.value = true
  actionError.value = ''
  try {
    await childUpdate(child.id, {
      group_id: child.group_id,
      first_name: child.first_name,
      last_name: child.last_name,
      active: !child.active,
      note: child.note,
    })
    await load()
    emit('changed')
  } catch (error) {
    actionError.value = describeIpcError(error, t('children.toggleError'))
  } finally {
    busy.value = false
  }
}

function handleDelete(child: Child): void {
  pendingDelete.value = child
}

async function confirmDelete(): Promise<void> {
  const target = pendingDelete.value
  if (!target || busy.value) return
  busy.value = true
  try {
    await childDelete(target.id)
    pendingDelete.value = null
    await load()
    emit('changed')
  } catch (error) {
    pendingDelete.value = null
    actionError.value = describeIpcError(error, t('children.deleteError'))
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="panel" :aria-label="t('children.panel')">
    <UiEmptyState
        v-if="selectedGroupId === null"
        :title="t('children.noneSelectedTitle')"
        :message="t('children.noneSelectedMessage')"
    />

    <template v-else>
      <header class="panel__header">
        <h2 class="panel__title">
          {{ currentGroup ? t('children.header', {name: currentGroup.name}) : t('children.headerFallback') }}</h2>
        <span class="panel__caption">{{ t('children.count', {count: activeCount}) }}</span>
        <span class="panel__spacer"/>
        <UiCheckbox
            v-if="inactiveCount > 0"
            v-model="showInactive"
            :label="t('children.showInactive', {count: inactiveCount})"
        />
        <UiButton v-if="!formVisible && children.length > 0" @click="openCreate">{{ t('children.add') }}</UiButton>
      </header>

      <p v-if="loadError" class="panel__error" role="alert">
        {{ loadError }}
        <button type="button" class="panel__retry" @click="load">{{ t('common.tryAgain') }}</button>
      </p>
      <p v-else-if="actionError" class="panel__error" role="alert">{{ actionError }}</p>

      <div v-if="loading" class="stack" role="status">
        <span class="visually-hidden">{{ t('children.loading') }}</span>
        <UiSkeleton height="48px"/>
        <UiSkeleton height="48px"/>
        <UiSkeleton height="48px"/>
      </div>

      <ChildForm
          v-else-if="formVisible"
          :child="editing"
          :groups="groups"
          :initial-group-id="selectedGroupId"
          :error="formError"
          :busy="busy"
          @save="handleSave"
          @cancel="closeForm"
      />

      <UiEmptyState
          v-else-if="children.length === 0"
          :title="t('children.emptyTitle')"
          :message="t('children.emptyMessage')"
      >
        <UiButton @click="openCreate">{{ t('children.add') }}</UiButton>
      </UiEmptyState>

      <UiEmptyState
          v-else-if="visible.length === 0"
          :title="t('children.inactiveOnlyTitle')"
          :message="t('children.inactiveOnlyMessage')"
      >
        <UiButton variant="secondary" @click="showInactive = true">{{ t('children.showInactiveShort') }}</UiButton>
      </UiEmptyState>

      <ul v-else class="panel__list" role="list">
        <ChildRow
            v-for="child in visible"
            :key="child.id"
            :child="child"
            @toggle-active="handleToggleActive"
            @edit="openEdit"
            @delete="handleDelete"
        />
      </ul>
    </template>

    <UiConfirmDialog
        :open="pendingDelete !== null"
        :title="t('children.delete')"
        :message="pendingDelete ? t('children.deleteMessage', {name: displayName(pendingDelete)}) : ''"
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
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
}

.panel__title {
  font-size: var(--font-size-section);
  font-weight: 600;
  line-height: var(--line-height-body);
}

.panel__caption {
  color: var(--color-text-secondary);
  font-size: var(--font-size-caption);
  line-height: var(--line-height-caption);
}

.panel__spacer {
  flex: 1;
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
