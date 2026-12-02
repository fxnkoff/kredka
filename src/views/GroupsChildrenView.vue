<script setup lang="ts">
import {ref} from 'vue'
import GroupsPanel from '../components/m1/GroupsPanel.vue'

const selectedId = ref<number | null>(null)
</script>

<template>
  <div class="m1 sidebar">
    <GroupsPanel v-model:selected-id="selectedId"/>
    <section class="m1__children" aria-label="Children">
      <p class="m1__placeholder">Children list (next commit)</p>
    </section>
  </div>
</template>

<style scoped>
.m1 {
  --sidebar-basis: 24rem;
  --sidebar-min: 30rem;
  --sidebar-gap: var(--space-3);
}

.m1__children {
  min-block-size: 12rem;
  padding: var(--space-3);
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-md);
}

.m1__placeholder {
  color: var(--color-text-secondary);
}
</style>
