<script setup lang="ts">
defineProps<{
  name:
      | 'groups'
      | 'planner'
      | 'ideas'
      | 'notes'
      | 'observations'
      | 'library'
      | 'settings'
      | 'pencil'
      | 'star'
      | 'trash'
      | 'plus'
      | 'x'
}>()
</script>

<template>
  <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
       stroke-linejoin="round" aria-hidden="true">
    <template v-if="name === 'groups'">
      <circle cx="9" cy="8" r="3"/>
      <path d="M3.5 19c.5-3 2.5-5 5.5-5s5 2 5.5 5"/>
      <circle cx="17" cy="9" r="2.4"/>
      <path d="M15.5 14.5c2.5.3 4.3 2 4.8 4.5"/>
    </template>
    <template v-else-if="name === 'planner'">
      <rect x="4" y="6" width="16" height="14" rx="2"/>
      <path d="M8 3v4M16 3v4M4 11h16"/>
    </template>
    <template v-else-if="name === 'ideas'">
      <path d="M9 18h6M10 21h4"/>
      <path d="M12 3a6 6 0 0 1 4 10.5c-.8.7-1 1.5-1 2.5h-6c0-1-.2-1.8-1-2.5A6 6 0 0 1 12 3z"/>
    </template>
    <template v-else-if="name === 'notes'">
      <path d="M6 3h9l4 4v14H6z"/>
      <path d="M15 3v4h4"/>
      <path d="M9 12h6M9 16h6"/>
    </template>
    <template v-else-if="name === 'observations'">
      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/>
      <circle cx="12" cy="12" r="3"/>
    </template>
    <template v-else-if="name === 'library'">
      <path d="M12 6c-1.5-1.5-3.5-2-6-2v14c2.5 0 4.5.5 6 2 1.5-1.5 3.5-2 6-2V4c-2.5 0-4.5.5-6 2z"/>
      <path d="M12 6v14"/>
    </template>
    <template v-else-if="name === 'settings'">
      <path d="M4 7h10M18 7h2M4 17h4M12 17h8"/>
      <circle cx="16" cy="7" r="2"/>
      <circle cx="10" cy="17" r="2"/>
    </template>
    <template v-else-if="name === 'pencil'">
      <path d="M4 20l1-4L16 5l3 3L8 19l-4 1z"/>
      <path d="M14 7l3 3"/>
    </template>
    <template v-else-if="name === 'star'">
      <path d="M12 3l2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>
    </template>
    <template v-else-if="name === 'trash'">
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>
      <path d="M10 11v6M14 11v6"/>
    </template>
    <template v-else-if="name === 'plus'">
      <path d="M12 5v14M5 12h14"/>
    </template>
    <template v-else>
      <path d="M6 6l12 12M18 6L6 18"/>
    </template>
  </svg>
</template>

<style scoped>
.icon {
  inline-size: 20px;
  block-size: 20px;
  flex-shrink: 0;
}
</style>
