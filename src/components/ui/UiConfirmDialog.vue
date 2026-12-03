<script setup lang="ts">
import {ref, watch} from 'vue'
import {t} from '../../i18n'
import UiButton from './UiButton.vue'

const props = withDefaults(
    defineProps<{
      open: boolean
      title: string
      message: string
      confirmLabel?: string
      cancelLabel?: string
      busy?: boolean
    }>(),
    {busy: false},
)

const emit = defineEmits<{ confirm: []; cancel: [] }>()

const dialog = ref<HTMLDialogElement | null>(null)

watch(
    () => props.open,
    (open) => {
      const element = dialog.value
      if (!element) return
      if (open) {
        // Guarded: test environments (happy-dom) do not implement showModal.
        if (typeof element.showModal === 'function') element.showModal()
      } else if (element.open) {
        element.close()
      }
    },
)
</script>

<template>
  <dialog
      ref="dialog"
      class="dialog"
      aria-labelledby="dialog-title"
      aria-describedby="dialog-message"
      @cancel.prevent="emit('cancel')"
  >
    <h2 id="dialog-title" class="dialog__title">{{ title }}</h2>
    <p id="dialog-message" class="dialog__message">{{ message }}</p>
    <div class="dialog__actions">
      <UiButton variant="secondary" :disabled="busy" autofocus @click="emit('cancel')">
        {{ cancelLabel ?? t('common.cancel') }}
      </UiButton>
      <UiButton variant="danger" :disabled="busy" @click="emit('confirm')">
        {{ confirmLabel ?? t('common.delete') }}
      </UiButton>
    </div>
  </dialog>
</template>

<style scoped>
.dialog {
  min-inline-size: 24rem;
  max-inline-size: 32rem;
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text-primary);
}

.dialog::backdrop {
  background: rgb(28 25 23 / 0.5);
}

.dialog__title {
  font-size: var(--font-size-section);
  font-weight: 600;
  line-height: var(--line-height-body);
}

.dialog__message {
  margin-block: 0 var(--space-3);
  color: var(--color-text-secondary);
  font-size: var(--font-size-body);
  line-height: var(--line-height-body);
}

.dialog__actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
}
</style>
