import { test } from 'node:test'
import assert from 'node:assert/strict'

import { pickLocalized } from '../src/client/visual/skin-market-i18n.js'
import { marketCards } from '../src/client/market-cards.js'
import { SKIN_MARKET, renderMarketCards as renderSkinMarketCards, renderMarketView } from '../src/client/visual/skin-market.js'
import { createMarketSection } from '../src/client/market.js'
import { dict } from '../src/client/api.js'
import { parseManifest } from '../src/market/adapter.js'
import { aggregateCatalog, normalizeEntries } from '../src/market/catalog.js'

function makeNode(tag) {
  return {
    tagName: tag, className: '', textContent: '', children: [], attrs: {}, listeners: {}, style: {}, parentNode: null,
    setAttribute(name, value) { this.attrs[name] = String(value) },
    getAttribute(name) { return this.attrs[name] ?? null },
    removeAttribute(name) { delete this.attrs[name] },
    append(...kids) { for (const kid of kids) if (kid !== null && kid !== undefined) { kid.parentNode = this; this.children.push(kid) } },
    appendChild(kid) { kid.parentNode = this; this.children.push(kid); return kid },
    replaceChildren(...kids) { this.children = [...kids] },
    addEventListener(name, fn) { this.listeners[name] = fn },
  }
}
function makeDoc() {
  return { createElement: (tag) => makeNode(tag), createTextNode: (text) => ({ nodeType: 3, textContent: String(text) }) }
}
function walk(root, out = []) {
  if (root === null || root === undefined || typeof root !== 'object') return out
  out.push(root)
  for (const child of root.children ?? []) walk(child, out)
  return out
}
function hasClass(node, cls) { return String(node.className ?? '').split(/\s+/).includes(cls) }
function findClass(root, cls) { return walk(root).find((node) => hasClass(node, cls)) }
function findAttr(root, name) { return walk(root).find((node) => node.attrs?.[name] !== undefined) }

const RAW = {
  id: 'a', name: 'alpha-skill', displayName: 'Alpha', description: 'finds things', tags: ['search', 'local'],
  sourceId: 'dir', sourceLabel: 'acme/skills', auditVerdict: 'allow',
  i18n: {
    zh: { displayName: '阿尔法', description: '查找东西', tags: ['搜索', '本地'] },
    ja: { displayName: 'アルファ', description: 'ものを探す' },
  },
}
const NO_I18N = {
  id: 'b', name: 'beta-skill', displayName: 'Beta', description: 'writes notes', tags: ['notes'],
  sourceId: 'npm', sourceLabel: 'npm', auditVerdict: 'ok',
}

test('pickLocalized: full hit uses the locale copy, keeps the stable name and does not mutate the entry', () => {
  const zh = pickLocalized(RAW, 'zh')
  assert.equal(zh.displayName, '阿尔法')
  assert.equal(zh.name, 'alpha-skill')
  assert.equal(zh.description, '查找东西')
  assert.deepEqual(zh.tags, ['搜索', '本地'])
  assert.equal(zh.localized, true)
  assert.equal(zh.id, 'a')
  assert.equal(RAW.displayName, 'Alpha')
  assert.equal(RAW.description, 'finds things')
  assert.deepEqual(RAW.tags, ['search', 'local'])
  assert.notEqual(zh.tags, RAW.tags)
})

test('pickLocalized: partial hit falls back per field; all missing falls back to the English original', () => {
  const partial = { ...RAW, i18n: { zh: { name: '阿尔法中文名' } } }
  const zh = pickLocalized(partial, 'zh')
  assert.equal(zh.displayName, '阿尔法中文名')
  assert.equal(zh.name, 'alpha-skill')
  assert.equal(zh.description, 'finds things')
  assert.deepEqual(zh.tags, ['search', 'local'])
  assert.equal(zh.localized, true)

  const missing = pickLocalized(NO_I18N, 'zh')
  assert.equal(missing.displayName, 'Beta')
  assert.equal(missing.description, 'writes notes')
  assert.deepEqual(missing.tags, ['notes'])
  assert.equal(missing.localized, false)

  const bare = pickLocalized({ name: 'bare-skill' }, 'zh')
  assert.equal(bare.displayName, 'bare-skill')
  assert.equal(bare.description, '')
  assert.deepEqual(bare.tags, [])
  assert.equal(bare.localized, false)
})

test('pickLocalized: tags fall back independently and a tags-only translation still counts as localized', () => {
  const emptyTags = pickLocalized({ ...RAW, i18n: { zh: { displayName: '阿尔法', tags: [] } } }, 'zh')
  assert.equal(emptyTags.displayName, '阿尔法')
  assert.deepEqual(emptyTags.tags, ['search', 'local'])
  assert.equal(emptyTags.localized, true)

  const tagsOnly = pickLocalized({ ...RAW, i18n: { zh: { tags: ['搜索'] } } }, 'zh')
  assert.equal(tagsOnly.displayName, 'Alpha')
  assert.equal(tagsOnly.description, 'finds things')
  assert.deepEqual(tagsOnly.tags, ['搜索'])
  assert.equal(tagsOnly.localized, true)
})

test('pickLocalized: exact tag first, then base language; malformed buckets and unknown locales fall back', () => {
  const both = { ...RAW, i18n: { zh: { description: '基础' }, 'zh-CN': { description: '地区' } } }
  assert.equal(pickLocalized(both, 'zh-CN').description, '地区')
  assert.equal(pickLocalized(both, 'zh').description, '基础')
  assert.equal(pickLocalized(both, 'zh-TW').description, '基础')

  const regionOnly = { ...RAW, i18n: { 'zh-CN': { displayName: '地区名' } } }
  assert.equal(pickLocalized(regionOnly, 'zh').displayName, '地区名')
  assert.equal(pickLocalized(regionOnly, 'zh-TW').localized, false)
  assert.equal(pickLocalized(regionOnly, 'zh-TW').displayName, 'Alpha')

  const japanese = pickLocalized(RAW, 'ja-JP')
  assert.equal(japanese.displayName, 'アルファ')
  assert.equal(japanese.description, 'ものを探す')
  assert.equal(japanese.localized, true)

  const explicitEnglish = { ...RAW, i18n: { en: { description: 'English override' } } }
  const en = pickLocalized(explicitEnglish, 'en')
  assert.equal(en.displayName, 'Alpha')
  assert.equal(en.description, 'English override')
  assert.equal(en.localized, true)

  const french = pickLocalized(RAW, 'fr')
  assert.equal(french.displayName, 'Alpha')
  assert.equal(french.description, 'finds things')
  assert.equal(french.localized, false)

  const wrongShape = { ...RAW, i18n: { zh: 'oops', en: ['x'], de: null } }
  assert.equal(pickLocalized(wrongShape, 'zh').localized, false)
  assert.equal(pickLocalized(wrongShape, 'zh').displayName, 'Alpha')
  assert.equal(pickLocalized({ ...RAW, i18n: null }, 'zh').displayName, 'Alpha')
})

test('market-cards: raw-state path localizes title, description, letter and search for handlers.lang', () => {
  const doc = makeDoc()
  const zhGrid = marketCards.renderMarketCards(doc, { entries: [RAW, NO_I18N] }, { lang: 'zh' })
  assert.equal(zhGrid.children.length, 2)
  const zhAlpha = zhGrid.children[0]
  assert.equal(zhAlpha.attrs['data-id'], 'a')
  assert.equal(findClass(zhAlpha, SKIN_MARKET.name).textContent, '阿尔法')
  assert.equal(findClass(zhAlpha, SKIN_MARKET.desc).textContent, '查找东西')
  assert.match(findClass(zhAlpha, SKIN_MARKET.meta).textContent, /alpha-skill @ acme\/skills/)
  assert.equal(findClass(zhAlpha, SKIN_MARKET.letter).textContent, '阿')
  const zhBeta = zhGrid.children[1]
  assert.equal(findClass(zhBeta, SKIN_MARKET.name).textContent, 'Beta')
  assert.equal(findClass(zhBeta, SKIN_MARKET.desc).textContent, 'writes notes')
  assert.equal(findClass(zhBeta, SKIN_MARKET.letter).textContent, 'B')

  const enGrid = marketCards.renderMarketCards(doc, { entries: [RAW, NO_I18N] }, { lang: 'en' })
  assert.equal(findClass(enGrid.children[0], SKIN_MARKET.name).textContent, 'Alpha')
  assert.equal(findClass(enGrid.children[0], SKIN_MARKET.desc).textContent, 'finds things')
  assert.equal(findClass(enGrid.children[0], SKIN_MARKET.letter).textContent, 'A')

  const hit = marketCards.renderMarketCards(doc, { entries: [RAW, NO_I18N], query: '查找' }, { lang: 'zh' })
  assert.equal(hit.children.length, 1)
  assert.equal(hit.children[0].attrs['data-id'], 'a')
  const miss = marketCards.renderMarketCards(doc, { entries: [RAW, NO_I18N], query: '查找' }, { lang: 'en' })
  assert.equal(miss.attrs['data-state'], 'empty')

  const noId = { ...RAW, id: undefined }
  const noIdGrid = marketCards.renderMarketCards(doc, { entries: [noId] }, { lang: 'zh' })
  assert.equal(noIdGrid.children[0].attrs['data-id'], 'alpha-skill', 'stable package name remains the id')
  assert.equal(RAW.displayName, 'Alpha', 'rendering never mutates the raw catalog entry')
})

test('skin-market renderer: cards and view localize with handlers.lang for zh/en/ja', () => {
  const doc = makeDoc()
  const zhGrid = renderSkinMarketCards(doc, [RAW, NO_I18N], { lang: 'zh' })
  assert.equal(zhGrid.className, SKIN_MARKET.grid)
  assert.equal(findClass(zhGrid.children[0], SKIN_MARKET.name).textContent, '阿尔法')
  assert.equal(findClass(zhGrid.children[0], SKIN_MARKET.desc).textContent, '查找东西')
  assert.match(findClass(zhGrid.children[0], SKIN_MARKET.meta).textContent, /alpha-skill @ acme\/skills/)
  assert.equal(findClass(zhGrid.children[0], SKIN_MARKET.letter).textContent, '阿')
  assert.equal(findClass(zhGrid.children[1], SKIN_MARKET.name).textContent, 'Beta')
  assert.equal(findClass(zhGrid.children[1], SKIN_MARKET.desc).textContent, 'writes notes')

  const enView = renderMarketView(doc, { entries: [RAW] }, { lang: 'en' })
  assert.equal(findClass(enView, SKIN_MARKET.name).textContent, 'Alpha')
  assert.equal(findClass(enView, SKIN_MARKET.desc).textContent, 'finds things')

  const jaView = renderMarketView(doc, { entries: [RAW] }, { lang: 'ja-JP' })
  assert.equal(findClass(jaView, SKIN_MARKET.name).textContent, 'アルファ')
  assert.equal(findClass(jaView, SKIN_MARKET.desc).textContent, 'ものを探す')

  const zhView = renderMarketView(doc, { entries: [RAW] }, { lang: 'zh' })
  assert.equal(findClass(zhView, SKIN_MARKET.name).textContent, '阿尔法')
})

test('host manifest: i18n passes through the adapter, is field-validated, and survives aggregation', () => {
  const parsed = parseManifest({ skills: [{
    name: 'alpha-skill', displayName: 'Alpha', description: 'finds things', path: 'skills/alpha', tags: ['search'],
    i18n: {
      zh: { displayName: '阿尔法', description: '查找东西', tags: ['搜索'] },
      ja: { name: 'アルファ' },
      'zh-cn': { displayName: '坏 key' },
      en: { displayName: 'n'.repeat(81), description: 'English desc', tags: ['x'.repeat(65), 'ok'] },
      de: { displayName: 'n'.repeat(81) },
    },
  }] })
  assert.equal(parsed.ok, true)
  assert.equal(parsed.entries[0].i18n.zh.displayName, '阿尔法')

  const source = { id: 's1', owner: 'acme', repo: 'skills', ref: 'main', commitSha: 'a'.repeat(40) }
  const entries = normalizeEntries(source, parsed.entries, {})
  assert.equal(entries[0].displayName, 'Alpha')
  assert.equal(entries[0].description, 'finds things')
  assert.deepEqual(entries[0].i18n, {
    zh: { displayName: '阿尔法', description: '查找东西', tags: ['搜索'] },
    ja: { name: 'アルファ' },
    en: { description: 'English desc' },
  })

  const aggregated = aggregateCatalog([{ source, entries, fetchedAt: 1 }])
  assert.deepEqual(aggregated.entries[0].i18n, entries[0].i18n)
  const zh = pickLocalized(aggregated.entries[0], 'zh')
  assert.equal(zh.displayName, '阿尔法')
  assert.equal(zh.description, '查找东西')
  assert.deepEqual(zh.tags, ['搜索'])
  assert.equal(zh.localized, true)
  const ja = pickLocalized(aggregated.entries[0], 'ja')
  assert.equal(ja.displayName, 'アルファ')
  assert.equal(ja.description, 'finds things')
  assert.equal(ja.localized, true)
  const en = pickLocalized(aggregated.entries[0], 'en')
  assert.equal(en.displayName, 'Alpha')
  assert.equal(en.description, 'English desc')
  assert.deepEqual(en.tags, ['search'])
  assert.equal(en.localized, true)
})

test('host manifest: malformed i18n fields are dropped individually and never reject the skill', () => {
  const parsed = parseManifest({ skills: [
    { name: 'bad-shape', description: 'keep one', i18n: ['zh'] },
    { name: 'bad-fields', description: 'keep two', i18n: { zh: { displayName: '名'.repeat(81), description: '有效描述', tags: ['x'.repeat(65), 'ok'] } } },
    { name: 'bad-only', description: 'keep three', i18n: { zh: { displayName: '名'.repeat(81) }, 'zh_CN': { description: '错误 key' } } },
  ] })
  assert.equal(parsed.ok, true)
  assert.equal(parsed.entries.length, 3)
  const entries = normalizeEntries({ id: 's1', owner: 'acme', repo: 'skills' }, parsed.entries, {})
  assert.equal(entries.length, 3)
  assert.equal(Object.prototype.hasOwnProperty.call(entries[0], 'i18n'), false)
  assert.equal(entries[0].description, 'keep one')
  assert.deepEqual(entries[1].i18n, { zh: { description: '有效描述' } })
  assert.equal(entries[1].description, 'keep two')
  assert.equal(Object.prototype.hasOwnProperty.call(entries[2], 'i18n'), false)
  assert.equal(entries[2].description, 'keep three')
  const zh = pickLocalized(entries[2], 'zh')
  assert.equal(zh.displayName, 'bad-only')
  assert.equal(zh.description, 'keep three')
  assert.equal(zh.localized, false)
})

test('createMarketSection carries options.lang into the active card path', async () => {
  const doc = makeDoc()
  const api = {
    marketCatalog: async () => ({ entries: [RAW, NO_I18N], sources: [], rejected: [], takenAt: 1 }),
    marketInstalls: async () => ({ ok: true, installs: [] }),
  }
  const zhSection = createMarketSection({ api, t: dict('zh'), document: doc, pollMs: 0, lang: 'zh' })
  await zhSection.load()
  const zhList = zhSection.node.children.find((node) => node.className === 'dshh-market-list')
  assert.ok(zhList)
  const zhCard = findAttr(zhList, 'data-id')
  assert.ok(zhCard)
  assert.equal(findClass(zhList, SKIN_MARKET.name).textContent, '阿尔法')
  assert.equal(findClass(zhList, SKIN_MARKET.desc).textContent, '查找东西')

  const enSection = createMarketSection({ api, t: dict('en'), document: doc, pollMs: 0, lang: 'en' })
  await enSection.load()
  const enList = enSection.node.children.find((node) => node.className === 'dshh-market-list')
  assert.equal(findClass(enList, SKIN_MARKET.name).textContent, 'Alpha')
  assert.equal(findClass(enList, SKIN_MARKET.desc).textContent, 'finds things')
})
