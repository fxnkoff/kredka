import {setLocale} from '../i18n'

// Component tests assert English strings; pin the locale so the
// suite is deterministic regardless of the host environment.
setLocale('en')
