<script setup lang="ts">
import {shallowRef} from 'vue'
import AppFooter from './components/shell/AppFooter.vue'
import AppRail from './components/shell/AppRail.vue'
import type {ViewId} from './components/shell/view-id'
import GroupsChildrenView from './views/GroupsChildrenView.vue'
import PlannerView from './views/PlannerView.vue'

// No router by design: two views do not justify a dependency.
// App owns the active view; the rail reports the user's selection.
const view = shallowRef<ViewId>('groups')
</script>

<template>
  <div class="app">
    <AppRail :active="view" @select="view = $event"/>
    <div class="app__main">
      <main class="app__content">
        <GroupsChildrenView v-if="view === 'groups'"/>
        <PlannerView v-else/>
      </main>
      <AppFooter/>
    </div>
  </div>
</template>

<style scoped>
.app {
  display: flex;
  min-block-size: 100vh;
}

.app__main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-inline-size: 0;
}

.app__content {
  flex: 1;
  inline-size: 100%;
  container-type: inline-size;
  padding: var(--space-3) clamp(16px, 2.5vw, 32px);
}
</style>
