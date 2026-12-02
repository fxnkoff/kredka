<script setup lang="ts">
defineProps<{ title: string; message: string }>()
</script>

<template>
  <div class="empty">
    <h3 class="empty__title">{{ title }}</h3>
    <p class="empty__message">{{ message }}</p>
    <div class="empty__action">
      <slot/>
    </div>
  </div>
</template>

<style scoped>
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-5) var(--space-3);
  text-align: center;
}

.empty__title {
  font-size: var(--font-size-body);
  font-weight: 600;
}

.empty__message {
  color: var(--color-text-secondary);
  font-size: var(--font-size-body-small);
  max-inline-size: 40ch;
}
</style>
