<script setup lang="ts">
import AppRail from './components/shell/AppRail.vue'
import AppFooter from './components/shell/AppFooter.vue'
</script>

<template>
  <div class="app">
    <AppRail/>
    <div class="app__main">
      <main class="app__content">
        <p class="app__placeholder">Groups and children</p>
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
  max-inline-size: var(--content-max);
  margin-inline: auto;
  padding: var(--space-3);
  container-type: inline-size;
}

.app__placeholder {
  color: var(--color-text-secondary);
}
</style>
