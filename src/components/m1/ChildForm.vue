<script setup lang="ts">
import {computed, ref} from 'vue'
import type {Child, ChildInput} from '../../api/children'
import type {Group} from '../../api/groups'
import {t} from '../../i18n'
import UiButton from '../ui/UiButton.vue'
import UiCheckbox from '../ui/UiCheckbox.vue'

const props = withDefaults(
    defineProps<{
      child?: Child | null
      groups: Group[]
      initialGroupId?: number | null
      error?: string
      busy?: boolean
    }>(),
    {child: null, initialGroupId: null, error: '', busy: false},
)

const emit = defineEmits<{ save: [input: ChildInput]; cancel: [] }>()

const firstName = ref(props.child?.first_name ?? '')
const lastName = ref(props.child?.last_name ?? '')
const groupId = ref<number | null>(props.child?.group_id ?? props.initialGroupId)
const active = ref(props.child?.active ?? true)
const note = ref(props.child?.note ?? '')
const firstNameError = ref('')
const groupError = ref('')

// Create always comes from a group context (the children panel is scoped
// to one group), so the select is noise there; show read-only text instead.
// Edit keeps the select so a child can move between groups.
const groupLocked = computed(() => props.child === null && props.initialGroupId !== null)
const contextGroupName = computed(
    () => props.groups.find((group) => group.id === groupId.value)?.name ?? '',
)

function submit(): void {
  firstNameError.value = ''
  groupError.value = ''

  const first = firstName.value.trim()
  const group = groupId.value

  if (first === '' || group === null) {
    firstNameError.value = first === '' ? t('children.form.firstNameRequired') : ''
    groupError.value = group === null ? t('children.form.groupRequired') : ''
    return
  }

  const trimmedLastName = lastName.value.trim()
  const trimmedNote = note.value.trim()

  emit('save', {
    group_id: group,
    first_name: first,
    last_name: trimmedLastName === '' ? null : trimmedLastName,
    active: active.value,
    note: trimmedNote === '' ? null : trimmedNote,
  })
}
</script>

<template>
  <form class="form" novalidate @submit.prevent="submit">
    <h3 class="form__title">{{ child ? t('children.form.edit') : t('children.form.new') }}</h3>

    <div class="form__row">
      <div class="form__field">
        <label class="form__label" for="child-first-name">{{ t('children.form.firstName') }}</label>
        <input
            id="child-first-name"
            v-model="firstName"
            class="form__input"
            type="text"
            :class="{ 'form__input--invalid': firstNameError }"
            :aria-invalid="firstNameError ? 'true' : undefined"
            :aria-describedby="firstNameError ? 'child-first-name-error' : undefined"
            autocomplete="off"
        />
        <p v-if="firstNameError" id="child-first-name-error" class="form__error" role="alert">
          {{ firstNameError }}
        </p>
      </div>

      <div class="form__field">
        <label class="form__label" for="child-last-name">{{ t('children.form.lastName') }}</label>
        <input id="child-last-name" v-model="lastName" class="form__input" type="text" autocomplete="off"/>
      </div>
    </div>

    <div class="form__field">
      <template v-if="groupLocked">
        <span class="form__label">{{ t('children.form.group') }}</span>
        <p class="form__static">{{ contextGroupName }}</p>
      </template>
      <template v-else>
        <label class="form__label" for="child-group">{{ t('children.form.group') }}</label>
        <select
            id="child-group"
            v-model="groupId"
            class="form__input"
            :class="{ 'form__input--invalid': groupError }"
            :aria-invalid="groupError ? 'true' : undefined"
            :aria-describedby="groupError ? 'child-group-error' : undefined"
        >
          <option v-for="group in groups" :key="group.id" :value="group.id">{{ group.name }}</option>
        </select>
        <p v-if="groupError" id="child-group-error" class="form__error" role="alert">{{ groupError }}</p>
      </template>
    </div>

    <div class="form__field">
      <UiCheckbox v-model="active" :label="t('children.form.active')"/>
    </div>

    <div class="form__field">
      <label class="form__label" for="child-note">{{ t('common.note') }}</label>
      <textarea id="child-note" v-model="note" class="form__input form__input--area" rows="3"/>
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

.form__row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.form__row > .form__field {
  flex: 1;
  min-inline-size: 12rem;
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

.form__static {
  margin: 0;
  display: flex;
  align-items: center;
  block-size: var(--input-height);
  padding-inline: var(--space-2);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface-muted);
  color: var(--color-text-primary);
  font-size: var(--font-size-body-small);
}

.form__error {
  color: var(--color-danger);
  font-size: var(--font-size-body-small);
}
</style>
