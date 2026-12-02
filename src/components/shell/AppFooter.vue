<script setup lang="ts">
import {onMounted, ref} from 'vue'
import {getVersion} from '@tauri-apps/api/app'

const version = ref('')

onMounted(async () => {
  try {
    version.value = await getVersion()
  } catch {
    version.value = 'dev'
  }
})
</script>

<template>
  <footer class="footer">
    <p class="footer__version">Kredka v{{ version }}</p>
  </footer>
</template>

<style scoped>
.footer {
  block-size: var(--footer-height);
  display: flex;
  align-items: center;
  padding-inline: var(--space-3);
  border-block-start: 1px solid var(--color-border);
}

.footer__version {
  color: var(--color-text-secondary);
  font-size: var(--font-size-caption);
  line-height: var(--line-height-caption);
}
</style>
