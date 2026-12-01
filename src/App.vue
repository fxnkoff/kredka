<script setup lang="ts">
import { onMounted, ref } from 'vue'
import WeekView from './components/WeekView.vue'
import { dbVersion, type DbVersionInfo } from './api/db'

const dbInfo = ref<DbVersionInfo | null>(null)
const dbError = ref<string | null>(null)

onMounted(async () => {
  try {
    dbInfo.value = await dbVersion()
  } catch (error) {
    dbError.value = error instanceof Error ? error.message : String(error)
  }
})
</script>

<template>
  <main class="app">
    <h1 class="app__title">Kredka</h1>
    <WeekView />
    <footer class="app__status">
      <p v-if="dbInfo">
        SQLite {{ dbInfo.sqlite_version }}, schema {{ dbInfo.schema_version }}
      </p>
      <p v-else-if="dbError" role="alert">{{ dbError }}</p>
      <p v-else>Loading database...</p>
    </footer>
  </main>
</template>

<style scoped>
.app {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  padding: 1rem;
  box-sizing: border-box;
}

.app__title {
  margin: 0 0 1rem;
  font-size: 1.25rem;
}

.app__status {
  margin-top: 1rem;
  color: #52525b;
  font-size: 0.875rem;
}
</style>
