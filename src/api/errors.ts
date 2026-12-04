// Maps structured core errors (src-tauri/src/error.rs) to human-readable,
// non-technical messages. The fallback covers anything unexpected.

import {IpcError} from './ipc'
import {t} from '../i18n'

export function describeIpcError(error: unknown, fallback: string): string {
    if (error instanceof IpcError) {
        switch (error.code) {
            case 'group_has_children':
                return t('errors.groupHasChildren')
            case 'own_group_already_exists':
                return t('errors.ownGroupAlreadyExists')
            case 'invalid_group_id':
                return t('errors.invalidGroupId')
            case 'not_found':
                return t('errors.notFound')
            case 'invalid_date':
                return t('errors.invalidDate')
            case 'invalid_time':
                return t('errors.invalidTime')
            case 'incomplete_time':
                return t('errors.incompleteTime')
            case 'invalid_time_range':
                return t('errors.invalidTimeRange')
            case 'invalid_kind':
                return t('errors.invalidKind')
            case 'invalid_scope':
                return t('errors.invalidScope')
            case 'empty_name':
                return t('errors.emptyName')
            case 'invalid_school_year_range':
                return t('errors.invalidSchoolYearRange')
            case 'group_has_events':
                return t('errors.groupHasEvents')
            case 'group_has_day_notes':
                return t('errors.groupHasDayNotes')
            default:
                return fallback
        }
    }
    return fallback
}
