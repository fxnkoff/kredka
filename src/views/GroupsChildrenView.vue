<script setup lang="ts">
import {ref} from 'vue'
import ChildrenPanel from '../components/m1/ChildrenPanel.vue'
import GroupsOverview from '../components/m1/GroupsOverview.vue'
import GroupsPanel from '../components/m1/GroupsPanel.vue'
import UiButton from '../components/ui/UiButton.vue'

const selectedId = ref<number | null>(null)
const mode = ref<'detail' | 'overview'>('detail')
</script>

<template>
  <div class="m1-view">
    <div class="cluster" role="group" aria-label="View">
      <UiButton
          :variant="mode === 'detail' ? 'primary' : 'secondary'"
          :aria-current="mode === 'detail' ? 'true' : undefined"
          @click="mode = 'detail'"
      >Groups &amp; children
      </UiButton>
      <UiButton
          :variant="mode === 'overview' ? 'primary' : 'secondary'"
          :aria-current="mode === 'overview' ? 'true' : undefined"
          @click="mode = 'overview'"
      >All groups
      </UiButton>
    </div>

    <div v-if="mode === 'detail'" class="m1 sidebar">
      <GroupsPanel v-model:selected-id="selectedId"/>
      <ChildrenPanel :selected-group-id="selectedId"/>
    </div>

    <GroupsOverview v-else @go-detail="mode = 'detail'"/>
  </div>
</template>

<style scoped>
.m1-view {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.m1 {
  --sidebar-basis: 24rem;
  --sidebar-min: 30rem;
  --sidebar-gap: var(--space-3);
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
