<script setup lang="ts">
import {computed} from 'vue'
import {t} from '../../i18n'
import UiIcon from '../ui/UiIcon.vue'
import type {ViewId} from './view-id'

interface RailItem {
  id?: ViewId
  label: string
  icon: 'groups' | 'planner' | 'ideas' | 'notes' | 'observations' | 'library' | 'settings'
  active: boolean
  enabled: boolean
}

const props = defineProps<{ active: ViewId }>()
const emit = defineEmits<{ select: [view: ViewId] }>()

function select(item: RailItem): void {
  if (item.enabled && item.id !== undefined) {
    emit('select', item.id)
  }
}

const items = computed<RailItem[]>(() => [
  {id: 'groups', label: t('shell.groups'), icon: 'groups', active: props.active === 'groups', enabled: true},
  {id: 'planner', label: t('shell.planner'), icon: 'planner', active: props.active === 'planner', enabled: true},
  {label: t('shell.ideas'), icon: 'ideas', active: false, enabled: false},
  {label: t('shell.notes'), icon: 'notes', active: false, enabled: false},
  {label: t('shell.observations'), icon: 'observations', active: false, enabled: false},
  {label: t('shell.library'), icon: 'library', active: false, enabled: false},
  {label: t('shell.settings'), icon: 'settings', active: false, enabled: false},
])
</script>

<template>
  <nav class="rail" :aria-label="t('shell.navigation')">
    <ul class="rail__list" role="list">
      <li v-for="item in items" :key="item.icon">
        <button
            type="button"
            class="rail__button"
            :class="{ 'rail__button--active': item.active }"
            :disabled="!item.enabled"
            :aria-current="item.active ? 'page' : undefined"
            @click="select(item)"
        >
          <UiIcon :name="item.icon"/>
          <span class="rail__label">{{ item.label }}</span>
          <span v-if="!item.enabled" class="visually-hidden">{{ t('common.comingSoon') }}</span>
        </button>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
.rail {
  inline-size: var(--rail-width);
  flex-shrink: 0;
  padding: var(--space-3) var(--space-2);
  border-inline-end: 1px solid var(--color-border);
}

.rail__list {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  list-style: none;
  margin: 0;
  padding: 0;
}

.rail__button {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-1);
  inline-size: 100%;
  block-size: 48px;
  padding: 0;
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-text-secondary);
  cursor: pointer;
}

.rail__button:hover:not(:disabled) {
  background: var(--color-surface-muted);
}

.rail__button--active {
  background: var(--color-primary-surface);
  color: var(--color-on-primary-surface);
  cursor: default;
}

.rail__button:disabled {
  color: var(--color-text-disabled);
  cursor: default;
}

.rail__label {
  font-size: var(--font-size-caption);
  line-height: var(--line-height-caption);
}
</style>
