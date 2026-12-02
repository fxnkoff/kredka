// Maps structured core errors (src-tauri/src/error.rs) to human-readable,
// non-technical messages. The fallback covers anything unexpected.

import {IpcError} from './ipc'

export function describeIpcError(error: unknown, fallback: string): string {
    if (error instanceof IpcError) {
        switch (error.code) {
            case 'group_has_children':
                return 'This group still has children. Move or delete them first.'
            case 'own_group_already_exists':
                return 'Another group is already marked as your own group.'
            case 'invalid_group_id':
                return 'The chosen group no longer exists.'
            case 'not_found':
                return 'This record no longer exists. Refresh the list to see the current state.'
            default:
                return fallback
        }
    }
    return fallback
}
