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
      .dsh-total-usage { position: relative; color: var(--ds-color-text-3, #888); font-size: 12px; line-height: 16px; }
      .dsh-total-usage__strip { display: inline-flex; align-items: center; gap: 8px; border: 0; border-radius: 4px; background: transparent; color: inherit; cursor: pointer; font: inherit; padding: 2px 4px; }
      .dsh-total-usage__strip:hover, .dsh-total-usage__strip:focus-visible { background: var(--ds-color-fill-2, #f2f2f2); outline: none; }
      .dsh-total-usage__item { white-space: nowrap; }
      .dsh-total-usage__total { color: var(--ds-color-text-1, #222); font-weight: 600; white-space: nowrap; }
      .dsh-total-usage__panel { background: var(--ds-color-bg-2, #fff); border: 1px solid var(--ds-color-border-2, #ddd); border-radius: 6px; box-shadow: 0 8px 24px rgba(0, 0, 0, .12); color: var(--ds-color-text-1, #222); display: grid; gap: 8px; left: 0; min-width: 250px; padding: 10px; position: absolute; top: calc(100% + 4px); z-index: 1; }
      .dsh-total-usage__heading { font-weight: 600; }
      .dsh-total-usage__detail { display: flex; justify-content: space-between; gap: 24px; }
      .dsh-total-usage__settings { border-top: 1px solid var(--ds-color-border-2, #ddd); display: grid; gap: 4px; padding-top: 8px; }
      .dsh-total-usage__setting { align-items: center; display: flex; gap: 6px; }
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
      const [open, setOpen] = React.useState(false)
      const [visible, setVisible] = React.useState({ input: true, output: true, total: true })
      if (usage === undefined) return React.createElement('div', { className: 'dsh-total-usage' }, '总用量：—')
      const input = usage.uncachedInputTokens + usage.cacheReadTokens + usage.cacheWriteTokens
      const output = usage.outputTokens
      const total = input + output
      const items = [
        { key: 'input', label: '总输入', value: input, className: 'dsh-total-usage__item' },
        { key: 'output', label: '总输出', value: output, className: 'dsh-total-usage__item' },
        { key: 'total', label: '合计', value: total, className: 'dsh-total-usage__total' },
      ]
      const detail = [
        ['未缓存输入', usage.uncachedInputTokens],
        ['缓存读', usage.cacheReadTokens],
        ['缓存写', usage.cacheWriteTokens],
        ['输出', output],
      ]
      const toggleVisible = key => setVisible(current => ({ ...current, [key]: !current[key] }))
      return React.createElement(
        'div',
        { className: 'dsh-total-usage' },
        React.createElement(
          'button',
          { className: 'dsh-total-usage__strip', type: 'button', onClick: () => setOpen(current => !current), 'aria-expanded': open },
          ...items.filter(item => visible[item.key]).map(item => React.createElement('span', { key: item.key, className: item.className }, \`\${item.label} \${format(item.value)}\`)),
        ),
        open ? React.createElement(
          'div',
          { className: 'dsh-total-usage__panel', role: 'dialog', 'aria-label': '总用量详情' },
          React.createElement('div', { className: 'dsh-total-usage__heading' }, '累计 Token 用量'),
          ...detail.map(([label, value]) => React.createElement('div', { key: label, className: 'dsh-total-usage__detail' }, label, format(value))),
          React.createElement(
            'div',
            { className: 'dsh-total-usage__settings' },
            React.createElement('div', null, '下方显示'),
            ...items.map(item => React.createElement(
              'label',
              { key: item.key, className: 'dsh-total-usage__setting' },
              React.createElement('input', { type: 'checkbox', checked: visible[item.key], onChange: () => toggleVisible(item.key) }),
              item.label,
            )),
          ),
        ) : null,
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
