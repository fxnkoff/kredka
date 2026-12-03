<script setup lang="ts">
import {ref} from 'vue'
import type {Group, GroupInput} from '../../api/groups'
import {t} from '../../i18n'
import UiButton from '../ui/UiButton.vue'
import UiCheckbox from '../ui/UiCheckbox.vue'

const props = withDefaults(defineProps<{ group?: Group | null; error?: string; busy?: boolean }>(), {
  group: null,
  error: '',
  busy: false,
})

const emit = defineEmits<{ save: [input: GroupInput]; cancel: [] }>()

const name = ref(props.group?.name ?? '')
const isEnglish = ref(props.group?.is_english ?? true)
const isOwn = ref(props.group?.is_own ?? false)
const note = ref(props.group?.note ?? '')
const nameError = ref('')

function submit(): void {
  nameError.value = ''
  if (name.value.trim() === '') {
    nameError.value = t('groups.form.nameRequired')
    return
  }
  const trimmedNote = note.value.trim()
  emit('save', {
    name: name.value.trim(),
    is_english: isEnglish.value,
    is_own: isOwn.value,
    note: trimmedNote === '' ? null : trimmedNote,
  })
}
</script>

<template>
  <form class="form" novalidate @submit.prevent="submit">
    <h3 class="form__title">{{ group ? t('groups.form.edit') : t('groups.form.new') }}</h3>

    <div class="form__field">
      <label class="form__label" for="group-name">{{ t('groups.form.name') }}</label>
      <input
          id="group-name"
          v-model="name"
          class="form__input"
          type="text"
          :class="{ 'form__input--invalid': nameError }"
          :aria-invalid="nameError ? 'true' : undefined"
          :aria-describedby="nameError ? 'group-name-error' : undefined"
          autocomplete="off"
      />
      <p v-if="nameError" id="group-name-error" class="form__error" role="alert">
        {{ nameError }}
      </p>
    </div>

    <div class="form__field">
      <UiCheckbox v-model="isEnglish" :label="t('groups.form.englishLessons')"/>
      <UiCheckbox v-model="isOwn" :label="t('groups.myGroup')"/>
    </div>

    <div class="form__field">
      <label class="form__label" for="group-note">{{ t('common.note') }}</label>
      <textarea id="group-note" v-model="note" class="form__input form__input--area" rows="3"/>
    </div>

    <p v-if="error" class="form__error" role="alert">{{ error }}</p>

    <div class="cluster">
      <UiButton :disabled="busy" @click="submit">{{ t('common.save') }}</UiButton>
      <UiButton variant="secondary" :disabled="busy" @click="emit('cancel')">{{ t('common.cancel') }}</UiButton>
    </div>
  </form>
</template>

<style scoped>
.form {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.form__title {
  font-size: var(--font-size-body);
  font-weight: 600;
}

.form__field {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.form__label {
  color: var(--color-text-secondary);
  font-size: var(--font-size-body-small);
}

.form__input {
  inline-size: 100%;
  block-size: var(--input-height);
  padding-inline: var(--space-2);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  color: var(--color-text-primary);
}

.form__input--area {
  block-size: auto;
  min-block-size: 72px;
  resize: vertical;
}

.form__input--invalid {
  border-color: var(--color-danger);
}

.form__error {
  color: var(--color-danger);
  font-size: var(--font-size-body-small);
}
</style>
