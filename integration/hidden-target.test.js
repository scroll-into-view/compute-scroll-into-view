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
        return {
          actions: actions.length,
          ...window.compareWithNative(target, { block: 'start' }),
        }
      }, hiddenMode)
      expect(result.native).toEqual({})
      expect(result.computed).toEqual(result.native)
      expect(result.actions).toBe(0)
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
})
