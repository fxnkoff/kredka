<script setup lang="ts">
import type {Group} from '../../api/groups'
import {t} from '../../i18n'
import UiBadge from '../ui/UiBadge.vue'
import UiIcon from '../ui/UiIcon.vue'

defineProps<{ group: Group; selected: boolean; countLabel: string }>()

const emit = defineEmits<{
  select: [id: number]
  edit: [group: Group]
  delete: [group: Group]
  'mark-own': [group: Group]
}>()
</script>

<template>
  <li>
    <div class="row" :class="{ 'row--selected': selected }">
      <button type="button" class="row__main" :aria-current="selected ? 'true' : undefined"
              @click="emit('select', group.id)">
        <span class="row__name-line">
          <span class="row__name" :title="group.name">{{ group.name }}</span>
          <UiBadge v-if="group.is_own" tone="primary">{{ t('groups.myGroup') }}</UiBadge>
          <UiBadge v-if="group.is_english" tone="muted">{{ t('groups.english') }}</UiBadge>
        </span>
        <span class="row__count">{{ countLabel }}</span>
        <span v-if="group.note" class="row__note">{{ group.note }}</span>
      </button>
      <span class="row__actions">
        <button type="button" class="row__icon-button" :aria-label="t('groups.edit')" @click="emit('edit', group)">
          <UiIcon name="pencil"/>
        </button>
        <button
            v-if="!group.is_own"
            type="button"
            class="row__icon-button"
            :aria-label="t('groups.markOwn')"
            @click="emit('mark-own', group)"
        >
          <UiIcon name="star"/>
        </button>
        <button
            type="button"
            class="row__icon-button row__icon-button--danger"
            :aria-label="t('groups.delete')"
            @click="emit('delete', group)"
        >
          <UiIcon name="trash"/>
        </button>
      </span>
    </div>
  </li>
</template>

<style scoped>
.row {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
}

.row--selected {
  border-color: var(--color-primary);
  background: var(--color-surface-raised);
}

.row__main {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-1);
  min-block-size: var(--target-min);
  padding: var(--space-2) var(--space-3);
  border: none;
  background: transparent;
  text-align: start;
  cursor: pointer;
}

.row__name-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
}

.row__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-inline-size: 0;
  color: var(--color-text-primary);
  font-size: var(--font-size-body);
  font-weight: 600;
  line-height: var(--line-height-body);
}

.row__count {
  color: var(--color-text-secondary);
  font-size: var(--font-size-caption);
  line-height: var(--line-height-caption);
}

.row__note {
  color: var(--color-text-secondary);
  font-size: var(--font-size-caption);
  line-height: var(--line-height-caption);
  overflow-wrap: anywhere;
}

.row__actions {
  display: flex;
  gap: var(--space-1);
  padding-inline-end: var(--space-2);
}

.row__icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  inline-size: 32px;
  block-size: 32px;
  border: none;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--color-text-secondary);
  cursor: pointer;
}

.row__icon-button:hover {
  background: var(--color-surface-muted);
  color: var(--color-text-primary);
}

.row__icon-button--danger:hover {
  background: var(--color-danger-surface);
  color: var(--color-danger);
}
</style>
