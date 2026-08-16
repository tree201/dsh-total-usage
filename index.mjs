/** Compact token count for the usage strip. */
export function formatTokens(value) {
  const scaled = number => number >= 100 ? String(Math.round(number)) : String(Math.round(number * 10) / 10)
  if (value < 1_000) return String(value)
  if (value < 1_000_000) return `${scaled(value / 1_000)}K`
  return `${scaled(value / 1_000_000)}M`
}

/** Returns the prompt-side, completion-side, and combined totals for a session. */
export function totals(usage) {
  const input = usage.uncachedInputTokens + usage.cacheReadTokens + usage.cacheWriteTokens
  return { input, output: usage.outputTokens, total: input + usage.outputTokens }
}

/** Produces the dynamic Cordis client source for the total-usage plugin. */
export function clientCode() {
  return `
return {
  apply(ctx) {
    const slots = ctx.get('slots')
    if (slots === undefined) return
    const disposeStyles = styles.insert(\`
      .dsh-total-usage { display: inline-flex; align-items: center; gap: 8px; color: var(--ds-color-text-3, #888); font-size: 12px; line-height: 16px; user-select: none; }
      .dsh-total-usage__item { white-space: nowrap; }
      .dsh-total-usage__total { color: var(--ds-color-text-1, #222); font-weight: 600; white-space: nowrap; }
    \`)
    ctx.effect(() => disposeStyles)
    const format = value => {
      const scaled = number => number >= 100 ? String(Math.round(number)) : String(Math.round(number * 10) / 10)
      if (value < 1_000) return String(value)
      if (value < 1_000_000) return \`\${scaled(value / 1_000)}K\`
      return \`\${scaled(value / 1_000_000)}M\`
    }
    function TotalUsage({ useProjection }) {
      const usage = useProjection('tokenUsage')
      if (usage === undefined) return React.createElement('div', { className: 'dsh-total-usage' }, '总用量：—')
      const input = usage.uncachedInputTokens + usage.cacheReadTokens + usage.cacheWriteTokens
      const output = usage.outputTokens
      const total = input + output
      const title = \`未缓存输入 \${usage.uncachedInputTokens} · 缓存读 \${usage.cacheReadTokens} · 缓存写 \${usage.cacheWriteTokens} · 输出 \${output}\`
      return React.createElement(
        'div',
        { className: 'dsh-total-usage', title },
        React.createElement('span', { className: 'dsh-total-usage__item' }, \`总输入 \${format(input)}\`),
        React.createElement('span', { className: 'dsh-total-usage__item' }, \`总输出 \${format(output)}\`),
        React.createElement('span', { className: 'dsh-total-usage__total' }, \`合计 \${format(total)}\`),
      )
    }
    slots.inject('conversation.composer.dock', () => slots.register(
      { name: 'conversation.composer.dock', id: 'total-usage', order: 1, label: '总用量' },
      props => React.createElement(TotalUsage, props),
    ))
  },
}
`.trim()
}
