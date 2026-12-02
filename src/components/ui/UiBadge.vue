<script setup lang="ts">
withDefaults(defineProps<{ tone?: 'muted' | 'primary' | 'danger' }>(), {tone: 'muted'})
</script>

<template>
    <span class="badge" :class="`badge--${tone}`">
        <slot/>
    </span>
</template>

<style scoped>
.badge {
  display: inline-flex;
  align-items: center;
  padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-full);
  font-size: var(--font-size-caption);
  line-height: var(--line-height-caption);
}

.badge--muted {
  background: var(--color-surface-muted);
  color: var(--color-text-secondary);
}

.badge--primary {
  background: var(--color-primary-surface);
  color: var(--color-on-primary-surface);
}

.badge--danger {
  background: var(--color-danger-surface);
  color: var(--color-danger);
}
</style>
