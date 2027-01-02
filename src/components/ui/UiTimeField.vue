<script setup lang="ts">
import {computed, ref} from 'vue'
import {parseTimeInput} from './time'

const props = withDefaults(
    defineProps<{
      id: string
      modelValue: string
      label: string
      error?: string
      invalid?: boolean
      describedBy?: string
      required?: boolean
    }>(),
    {
      error: '',
      invalid: false,
      describedBy: '',
      required: false,
    },
)

const emit = defineEmits<{'update:modelValue': [value: string]}>()

const input = ref<HTMLInputElement | null>(null)
const errorId = computed(() => `${props.id}-error`)
const describedByIds = computed(() => {
  const ids = [props.describedBy, props.error ? errorId.value : ''].filter(Boolean)
  return ids.length > 0 ? ids.join(' ') : undefined
})

function onInput(event: Event): void {
  emit('update:modelValue', (event.target as HTMLInputElement).value)
}

function normalize(): void {
  const parsed = parseTimeInput(props.modelValue)
  if (parsed) emit('update:modelValue', parsed.canonical)
}

function focus(): void {
  input.value?.focus()
}

defineExpose({focus})
</script>

<template>
  <div class="time-field">
    <label class="time-field__label" :for="id">{{ label }}</label>
    <input
        :id="id"
        ref="input"
        class="time-field__input"
        :class="{ 'time-field__input--invalid': invalid || error }"
        type="text"
        inputmode="numeric"
        autocomplete="off"
        maxlength="5"
        placeholder="09:30"
        :value="modelValue"
        :required="required"
        :aria-invalid="(invalid || error) ? 'true' : undefined"
        :aria-describedby="describedByIds"
        @input="onInput"
        @blur="normalize"
    />
    <p v-if="error" :id="errorId" class="time-field__error" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.time-field {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-inline-size: 0;
}

.time-field__label {
  color: var(--color-text-secondary);
  font-size: var(--font-size-body-small);
}

.time-field__input {
  inline-size: 100%;
  min-inline-size: 0;
  block-size: var(--input-height);
  padding-inline: var(--space-2);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  color: var(--color-text-primary);
  font: inherit;
  font-variant-numeric: tabular-nums;
}

.time-field__input:focus-visible {
  box-shadow: var(--focus-ring);
  outline: none;
}

.time-field__input--invalid {
  border-color: var(--color-danger);
}

.time-field__error {
  margin: 0;
  color: var(--color-danger);
  font-size: var(--font-size-body-small);
  line-height: var(--line-height-body);
}
</style>
