<script setup lang="ts">
withDefaults(defineProps<{ variant?: 'primary' | 'secondary' | 'danger'; disabled?: boolean }>(), {
  variant: 'primary',
  disabled: false,
})
</script>

<template>
  <button type="button" class="button" :class="`button--${variant}`" :disabled="disabled">
    <slot/>
  </button>
</template>

<style scoped>
.button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-1);
  block-size: var(--control-height);
  padding-inline: var(--space-3);
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  font-weight: 500;
  cursor: pointer;
}

.button--primary {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: var(--color-on-primary);
}

.button--primary:hover:not(:disabled) {
  background: var(--color-primary-hover);
  border-color: var(--color-primary-hover);
}

.button--secondary {
  background: transparent;
  border-color: var(--color-border-strong);
  color: var(--color-text-primary);
}

.button--secondary:hover:not(:disabled) {
  background: var(--color-surface-muted);
}

.button--danger {
  background: var(--color-danger);
  border-color: var(--color-danger);
  color: var(--color-on-danger);
}

.button--danger:hover:not(:disabled) {
  opacity: 0.9;
}

.button:disabled {
  background: var(--color-surface-muted);
  border-color: var(--color-border);
  color: var(--color-text-disabled);
  cursor: default;
}
</style>
