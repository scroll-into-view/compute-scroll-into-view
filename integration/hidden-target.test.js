// https://github.com/scroll-into-view/scroll-into-view-if-needed/issues/1195
import { beforeEach, describe, expect, test } from 'vite-plus/test'

describe('targets without a layout box', () => {
  beforeEach(async () => {
    await page.goto('/integration/issues.html')
  })

  test.each(['target', 'ancestor', 'contents'])(
    'ignores a target without a box because of %s styles',
    async (hiddenMode) => {
      const result = await page.evaluate((hidden) => {
        document.body.innerHTML = `
          <div style="height: 1000px"></div>
          <div id="scroller" style="height: 100px; overflow: auto">
            <div style="height: 600px"></div>
            <div id="ancestor"><div id="target">target</div></div>
            <div style="height: 600px"></div>
          </div>
          <div style="height: 1000px"></div>`
        const target = document.querySelector('#target')
        if (hidden === 'ancestor') {
          target.parentElement.style.display = 'none'
        } else {
          target.style.display = hidden === 'contents' ? 'contents' : 'none'
        }
        document.querySelector('#scroller').scrollTop = 300
        window.scrollTo(0, 100)
        const actions = window.computeScrollIntoView(target, { block: 'start' })
        document.getSelection().removeAllRanges()
        const middlewareActions = [
          { name: 'noop', fn: () => ({}) },
          {
            name: 'spacing',
            fn: ({ rects }) => ({
              rects: { scrollPadding: { ...rects.scrollPadding, top: 10 } },
            }),
          },
          window.selection(),
        ].map((middleware) =>
          window.computeScrollIntoView(target, { middleware: [middleware] })
        )
        return {
          actions: actions.length,
          middlewareActions: middlewareActions.map((items) => items.length),
          ...window.compareWithNative(target, { block: 'start' }),
        }
      }, hiddenMode)
      expect(result.native).toEqual({})
      expect(result.computed).toEqual(result.native)
      expect(result.actions).toBe(0)
      expect(result.middlewareActions).toEqual([0, 0, 0])
    }
  )

  test.each(['height: 0; width: 0', 'visibility: hidden'])(
    'still scrolls a target with a layout box and %s',
    async (boxStyle) => {
      const { native, computed } = await page.evaluate((style) => {
        document.body.innerHTML = `
          <div style="height: 1000px"></div>
          <div id="scroller" style="height: 100px; overflow: auto">
            <div style="height: 600px"></div>
            <div id="target" style="${style}"></div>
            <div style="height: 600px"></div>
          </div>
          <div style="height: 1000px"></div>`
        return window.compareWithNative(document.querySelector('#target'), {
          block: 'start',
        })
      }, boxStyle)
      expect(Object.keys(native)).toContain('#scroller')
      expect(computed).toEqual(native)
    }
  )

  test.each(['selection', 'custom'])(
    '%s middleware can measure a child of a display: contents target',
    async (kind) => {
      const result = await page.evaluate((middlewareKind) => {
        document.body.innerHTML = `
          <div id="scroller" style="height: 100px; overflow: auto">
            <div style="height: 600px"></div>
            <span id="target" style="display: contents"><span id="text">caret</span></span>
            <div style="height: 600px"></div>
          </div>`
        const target = document.querySelector('#target')
        const text = document.querySelector('#text')
        const scroller = document.querySelector('#scroller')
        const range = document.createRange()
        range.selectNodeContents(text)
        range.collapse(false)
        const middleware =
          middlewareKind === 'selection'
            ? window.selection(range)
            : {
                name: 'child',
                fn: () => ({ rects: { target: text.getBoundingClientRect() } }),
              }
        const actions = window.computeScrollIntoView(target, {
          block: 'end',
          container: 'nearest',
          middleware: [middleware],
        })
        for (const { el, top, left } of actions) el.scrollTo(left, top)
        const visible = scroller.getBoundingClientRect()
        const caret = text.getBoundingClientRect()
        return {
          actions: actions.length,
          boxless: target.getClientRects().length === 0,
          scrolled: scroller.scrollTop > 0,
          caretVisible:
            caret.top >= visible.top && caret.bottom <= visible.bottom,
        }
      }, kind)
      expect(result.boxless).toBe(true)
      expect(result.actions).toBe(1)
      expect(result.scrolled).toBe(true)
      expect(result.caretVisible).toBe(true)
    }
  )

  test('a detached target stays a no-op without replacement geometry', async () => {
    const actions = await page.evaluate(() => {
      const parent = document.createElement('div')
      parent.innerHTML = '<div id="target">detached</div>'
      const target = parent.firstElementChild
      return [[], [{ name: 'noop', fn: () => ({}) }]].map(
        (middleware) =>
          window.computeScrollIntoView(target, { middleware }).length
      )
    })
    expect(actions).toEqual([0, 0])
  })
})
