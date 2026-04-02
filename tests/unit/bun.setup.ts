import { JSDOM } from 'jsdom'

const { window } = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'http://localhost/',
})

globalThis.window = window as unknown as typeof globalThis & Window
globalThis.document = window.document
globalThis.navigator = window.navigator
globalThis.HTMLElement = window.HTMLElement
globalThis.Node = window.Node
globalThis.MutationObserver = window.MutationObserver
globalThis.localStorage = window.localStorage
globalThis.sessionStorage = window.sessionStorage
globalThis.getComputedStyle = window.getComputedStyle.bind(window)
globalThis.requestAnimationFrame = (callback: FrameRequestCallback) => setTimeout(callback, 0)
globalThis.cancelAnimationFrame = (handle: number) => clearTimeout(handle)
