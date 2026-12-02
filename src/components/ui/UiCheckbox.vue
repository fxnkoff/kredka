<script setup lang="ts">
withDefaults(
    defineProps<{
      modelValue?: boolean
      label: string
      disabled?: boolean
    }>(),
    {modelValue: false, disabled: false},
)

const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
</script>

<template>
  <label class="checkbox">
    <input
        class="checkbox__input"
        type="checkbox"
        :checked="modelValue"
        :disabled="disabled"
        @change="emit('update:modelValue', ($event.target as HTMLInputElement).checked)"
    />
    <span class="checkbox__label">{{ label }}</span>
  </label>
</template>

<style scoped>
.checkbox {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-1);
  cursor: pointer;
}

.checkbox__input {
  appearance: none;
  inline-size: 20px;
  block-size: 20px;
  flex-shrink: 0;
  border: 2px solid var(--color-border-strong);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  cursor: pointer;
}

.checkbox__input:hover:not(:disabled) {
  border-color: var(--color-primary);
}

.checkbox__input:checked {
  background: var(--color-primary) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12l5 5 9-9'/%3E%3C/svg%3E") center / 14px 14px no-repeat;
  border-color: var(--color-primary);
}

.checkbox__input:disabled {
  border-color: var(--color-border);
  cursor: default;
}

.checkbox__label {
  color: var(--color-text-secondary);
  font-size: var(--font-size-body-small);
}
</style>
