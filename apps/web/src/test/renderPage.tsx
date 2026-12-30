import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi } from 'vitest'

/** Shown when the page under test has navigated away. */
const LEFT_PAGE = 'left the page'

let root: Root | null = null
let container: HTMLElement | null = null

/** Renders a page at `path`, with another page before it in the history. */
export async function renderPage(
  element: ReactNode,
  route: string,
  path = route,
) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () =>
    root?.render(
      <MemoryRouter initialEntries={['/before', path]}>
        <Routes>
          <Route path={route} element={element} />
          <Route path="*" element={LEFT_PAGE} />
        </Routes>
      </MemoryRouter>,
    ),
  )
}

/** Removes the rendered page. */
export async function closePage() {
  await act(async () => root?.unmount())
  container?.remove()
  root = null
  container = null
  vi.unstubAllGlobals()
}

/** Everything on screen, including dialogs. */
export const pageText = () => document.body.textContent ?? ''

/** True once the page has navigated away. */
export const hasLeftPage = () => pageText().includes(LEFT_PAGE)

/** Finds a button by its text or its accessible name. */
export function getButton(name: string): HTMLButtonElement {
  const button = [...document.querySelectorAll('button')].find(
    (item) =>
      item.textContent?.trim() === name ||
      item.getAttribute('aria-label') === name,
  )
  if (!button) {
    throw new Error(`No button called "${name}"`)
  }
  return button
}

/** Clicks a button and waits for what follows. */
export async function click(name: string) {
  const button = getButton(name)
  await act(async () => button.click())
}

/** Finds the first text box matching a selector. */
export function getField(selector: string) {
  const field = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(
    selector,
  )
  if (!field) {
    throw new Error(`No field matches "${selector}"`)
  }
  return field
}

/** Types into a text box, as React sees it. */
export async function type(selector: string, value: string) {
  const field = getField(selector)
  const prototype =
    field instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype
  await act(async () => {
    Object.getOwnPropertyDescriptor(prototype, 'value')?.set?.call(field, value)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
