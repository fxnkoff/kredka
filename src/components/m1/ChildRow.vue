<script setup lang="ts">
import type {Child} from '../../api/children'
import {t} from '../../i18n'
import UiBadge from '../ui/UiBadge.vue'
import UiIcon from '../ui/UiIcon.vue'

defineProps<{ child: Child }>()

const emit = defineEmits<{
  'toggle-active': [child: Child]
  edit: [child: Child]
  delete: [child: Child]
}>()

function displayName(child: Child): string {
  return child.last_name ? `${child.first_name} ${child.last_name}` : child.first_name
}
</script>

<template>
  <li>
    <div class="row" :class="{ 'row--inactive': !child.active }">
      <label class="row__toggle">
        <input
            class="row__checkbox"
            type="checkbox"
            :checked="child.active"
            :aria-label="t('children.activeToggle', {name: displayName(child)})"
            @change="emit('toggle-active', child)"
        />
        <span class="row__text">
                    <span class="row__name-line">
                        <span class="row__name">{{ displayName(child) }}</span>
                        <UiBadge v-if="!child.active" tone="danger">{{ t('children.inactive') }}</UiBadge>
                    </span>
                    <span v-if="child.note" class="row__note">{{ child.note }}</span>
                </span>
      </label>
      <span class="row__actions">
                <button type="button" class="row__icon-button" :aria-label="t('children.edit')"
                        @click="emit('edit', child)">
                    <UiIcon name="pencil"/>
                </button>
                <button
                    type="button"
                    class="row__icon-button row__icon-button--danger"
                    :aria-label="t('children.delete')"
                    @click="emit('delete', child)"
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

.row--inactive {
  background: var(--color-surface-muted);
}

.row--inactive .row__name {
  color: var(--color-text-secondary);
}

.row__toggle {
  flex: 1;
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-block-size: var(--target-min);
  padding: var(--space-2) var(--space-3);
  cursor: pointer;
}

/* Mirrors the UiCheckbox input; kept local because the row owns its label structure. */
.row__checkbox {
  appearance: none;
  inline-size: 20px;
  block-size: 20px;
  flex-shrink: 0;
  border: 2px solid var(--color-border-strong);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  cursor: pointer;
}

.row__checkbox:hover {
  border-color: var(--color-primary);
}

.row__checkbox:checked {
  background: var(--color-primary) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12l5 5 9-9'/%3E%3C/svg%3E") center / 14px 14px no-repeat;
  border-color: var(--color-primary);
}

.row__text {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-1);
}

.row__name-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
}

.row__name {
  color: var(--color-text-primary);
  font-size: var(--font-size-body);
  font-weight: 600;
  line-height: var(--line-height-body);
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
  background: var(--color-surface-raised);
  color: var(--color-text-primary);
}

.row__icon-button--danger:hover {
  background: var(--color-danger-surface);
  color: var(--color-danger);
}
</style>
