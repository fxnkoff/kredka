import {beforeEach, describe, expect, it} from 'vitest'
import {setLocale, t, type MessageKey} from '../index'
import en from '../en.json'
import pl from '../pl.json'

const pluralBases = (dictionary: Record<string, string>) =>
    new Set(Object.keys(dictionary).map((key) => key.replace(/\.(one|other|few|many)$/, '')))

describe('i18n', () => {
    beforeEach(() => {
        setLocale('en')
    })

    it('uses English plural rules', () => {
        expect(t('groups.count', {count: 1})).toBe('1 child')
        expect(t('groups.count', {count: 0})).toBe('0 children')
        expect(t('groups.count', {count: 2})).toBe('2 children')
    })

    it('uses Polish plural rules', () => {
        setLocale('pl')
        expect(t('groups.count', {count: 1})).toBe('1 dziecko')
        expect(t('groups.count', {count: 2})).toBe('2 dzieci')
        expect(t('groups.count', {count: 5})).toBe('5 dzieci')
        expect(t('groups.count', {count: 12})).toBe('12 dzieci')
        expect(t('groups.count', {count: 23})).toBe('23 dzieci')
    })

    it('selects the plural category from the count param', () => {
        expect(t('groups.countOf', {count: 3, active: 2, total: 3})).toBe('2 of 3 children')
        expect(t('groups.countOf', {count: 1, active: 0, total: 1})).toBe('0 of 1 child')
    })

    it('interpolates named params', () => {
        expect(t('groups.deleteMessage', {name: 'Kredki'})).toBe("Delete 'Kredki'? This cannot be undone.")
    })

    it('falls back to the key for unknown messages and keeps unknown placeholders', () => {
        expect(t('nope.not.a.key' as MessageKey)).toBe('nope.not.a.key')
        expect(t('groups.deleteMessage')).toContain('{name}')
    })

    it('keeps the en and pl dictionaries in sync', () => {
        expect(pluralBases(pl)).toEqual(pluralBases(en))
        for (const [key, value] of Object.entries(en)) {
            expect(value, `empty en value for ${key}`).not.toBe('')
        }
        for (const [key, value] of Object.entries(pl)) {
            expect(value, `empty pl value for ${key}`).not.toBe('')
        }
    })

    it('switches translations with the locale', () => {
        expect(t('common.save')).toBe('Save')
        setLocale('pl')
        expect(t('common.save')).toBe('Zapisz')
        setLocale('en')
        expect(t('common.save')).toBe('Save')
    })

    it('falls back to a plain message when a count param has no plural variants', () => {
        expect(t('children.showInactive', {count: 1})).toBe('Show inactive (1)')
        expect(t('children.showInactive', {count: 3})).toBe('Show inactive (3)')
    })
})
