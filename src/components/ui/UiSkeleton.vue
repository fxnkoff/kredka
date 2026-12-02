<script setup lang="ts">
withDefaults(defineProps<{ height?: string; width?: string }>(), {height: '16px', width: '100%'})
</script>

<template>
  <div class="skeleton" :style="{ height, width }"/>
</template>

<style scoped>
.skeleton {
  background: var(--color-surface-muted);
  border-radius: var(--radius-sm);
  animation: skeleton-pulse 1.6s ease-in-out infinite;
}

@keyframes skeleton-pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.55;
  }
}

@media (prefers-reduced-motion: reduce) {
  .skeleton {
    animation: none;
  }
}
</style>
