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
            default:
                return fallback
        }
    }
    return fallback
}
