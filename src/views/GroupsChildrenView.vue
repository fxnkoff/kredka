<script setup lang="ts">
import {ref} from 'vue'
import ChildrenPanel from '../components/m1/ChildrenPanel.vue'
import GroupsPanel from '../components/m1/GroupsPanel.vue'

const selectedId = ref<number | null>(null)
const groupsPanel = ref<InstanceType<typeof GroupsPanel> | null>(null)
</script>

<template>
  <div class="m1 sidebar">
    <GroupsPanel ref="groupsPanel" v-model:selected-id="selectedId"/>
    <ChildrenPanel :selected-group-id="selectedId" @changed="groupsPanel?.refreshCounts()"/>
  </div>
</template>

<style scoped>
.m1 {
  --sidebar-basis: 24rem;
  --sidebar-min: 30rem;
  --sidebar-gap: var(--space-3);
  min-block-size: 100%;
}

@container (max-width: 45rem) {
  .m1 {
    display: block;
  }

  .m1 > * + * {
    margin-top: var(--space-3);
  }
}
</style>
