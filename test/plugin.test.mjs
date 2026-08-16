import assert from 'node:assert/strict'
import test from 'node:test'
import { clientCode, formatTokens, totals } from '../index.mjs'

test('formats token counts compactly', () => {
  assert.equal(formatTokens(517), '517')
  assert.equal(formatTokens(12_200), '12.2K')
  assert.equal(formatTokens(517_000), '517K')
  assert.equal(formatTokens(1_250_000), '1.3M')
})

test('adds the disjoint provider usage buckets', () => {
  assert.deepEqual(totals({
    uncachedInputTokens: 120,
    cacheReadTokens: 1_000,
    cacheWriteTokens: 80,
    outputTokens: 300,
  }), { input: 1_200, output: 300, total: 1_500 })
})

test('registers the additive composer-dock entry', () => {
  const source = clientCode()
  assert.match(source, /ctx\.get\('slots'\)/)
  assert.match(source, /slots\.inject\('conversation\.composer\.dock'/)
  assert.match(source, /id: 'total-usage'/)
  assert.match(source, /useProjection\('tokenUsage'\)/)
  assert.match(source, /uncachedInputTokens \+ usage\.cacheReadTokens \+ usage\.cacheWriteTokens/)
  assert.match(source, /ctx\.effect\(\(\) => disposeStyles\)/)
})

test('renders the active session totals and disposes the inserted stylesheet', () => {
  const elements = []
  const React = {
    createElement(type, props, ...children) {
      const element = { type, props: props ?? {}, children }
      elements.push(element)
      return element
    },
    useState(initial) { return [initial, () => {}] },
  }
  let registration
  let cleanup
  let insertedCss
  const plugin = new Function('React', 'styles', clientCode())(React, {
    insert(css) {
      insertedCss = css
      return () => { cleanup = true }
    },
  })
  const ctx = {
    effect(register) { cleanup = register() },
    get(name) {
      assert.equal(name, 'slots')
      return {
        inject(name, register) {
          assert.equal(name, 'conversation.composer.dock')
          registration = register()
        },
        register(options, render) { return { options, render } },
      }
    },
  }
  plugin.apply(ctx)

  assert.match(insertedCss, /dsh-total-usage/)
  assert.deepEqual(registration.options, {
    name: 'conversation.composer.dock', id: 'total-usage', order: 1, label: '总用量',
  })
  const root = registration.render({
    useProjection(key) {
      assert.equal(key, 'tokenUsage')
      return {
        uncachedInputTokens: 1_200,
        cacheReadTokens: 600,
        cacheWriteTokens: 200,
        outputTokens: 400,
      }
    },
  })
  const rendered = root.type(root.props)
  const strip = rendered.children[0]
  assert.equal(strip.type, 'button')
  assert.equal(strip.props['aria-expanded'], false)
  assert.deepEqual(strip.children.map(child => child.children[0]), ['总输入 2K', '总输出 400', '合计 2.4K'])
  assert.equal(rendered.children[1], null)
  cleanup()
  assert.equal(cleanup, true)
  assert.ok(elements.length > 0)
})

test('includes detail and display-preference controls in the generated client source', () => {
  const source = clientCode()
  assert.match(source, /React\.useState\(false\)/)
  assert.match(source, /'aria-expanded': open/)
  assert.match(source, /role: 'dialog'/)
  assert.match(source, /累计 Token 用量/)
  assert.match(source, /未缓存输入/)
  assert.match(source, /缓存读/)
  assert.match(source, /缓存写/)
  assert.match(source, /type: 'checkbox'/)
  assert.match(source, /下方显示/)
})
