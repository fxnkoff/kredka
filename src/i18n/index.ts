// Minimal in-house i18n: flat dictionaries, {placeholder} interpolation
// and plural forms through Intl.PluralRules. No dependencies.
// The plural category is driven by params.count (see t()).

import {shallowRef} from 'vue'
import en from './en.json'
import pl from './pl.json'

export type Locale = 'en' | 'pl'

// en.json is the source of truth for valid message keys.
export type MessageKey = keyof typeof en

// Bases of plural sets, e.g. "groups.count" from "groups.count.one".
export type PluralKey = {
    [K in MessageKey]: K extends `${infer B}.${'one' | 'other' | 'few' | 'many'}` ? B : never
}[MessageKey]

export type MessageParams = { count?: number } & Record<string, string | number>

const dictionaries: Record<Locale, Record<string, string>> = {en, pl}

// First supported system language wins; English is the fallback (3.12.2026).
function detectLocale(): Locale {
    const tags = typeof navigator === 'undefined'
        ? []
        : (navigator.languages?.length ? navigator.languages : [navigator.language])
    for (const tag of tags) {
        if (!tag) continue
        const normalized = tag.toLowerCase()
        if (normalized.startsWith('pl')) return 'pl'
        if (normalized.startsWith('en')) return 'en'
    }
    return 'en'
}

export const locale = shallowRef<Locale>(detectLocale())

export function setLocale(next: Locale): void {
    locale.value = next
}

function lookup(key: string): string {
    return dictionaries[locale.value][key] ?? dictionaries.en[key] ?? key
}

function lookupPlural(key: string, count: number): string {
    const category = new Intl.PluralRules(locale.value).select(count)
    return (
        dictionaries[locale.value][`${key}.${category}`]
        ?? dictionaries[locale.value][`${key}.other`]
        ?? dictionaries.en[`${key}.${category}`]
        ?? dictionaries.en[`${key}.other`]
        ?? lookup(key)
    )
}

function interpolate(template: string, params: MessageParams): string {
    return template.replace(/\{(\w+)\}/g, (match, name: string) =>
        params[name] !== undefined ? String(params[name]) : match,
    )
}

// Translates a key. With params.count present, plural variants
// "<key>.<category>" are used and the category comes from count;
// the remaining params are interpolated as {placeholders}.
export function t(key: MessageKey | PluralKey, params?: MessageParams): string {
    const template = params?.count !== undefined
        ? lookupPlural(key, params.count)
        : lookup(key)
    return interpolate(template, params ?? {})
}
