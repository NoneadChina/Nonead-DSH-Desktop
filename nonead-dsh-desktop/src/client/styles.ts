/** Native materials and interactions around the official page headers. */
const STYLES = `
.dshNextSafeModeNotice{position:absolute;right:16px;bottom:16px;max-width:300px;padding:12px;border:1px solid var(--dsw-alias-border-l3);border-radius:10px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:12px/1.5 system-ui,sans-serif;pointer-events:auto;-webkit-app-region:no-drag}
.dshNextSafeModeNotice p{margin:5px 0 8px}.dshNextSafeModeNotice button{font:inherit;border:1px solid currentColor;border-radius:5px;padding:4px 8px;background:transparent;color:inherit;cursor:pointer}

.dshNextSafeModeNotice .dshNextSafeModeDismiss{float:right;border:0;margin:-4px -4px 0 8px;padding:0 6px;font-size:20px;line-height:24px}

/* Respect the native-material preference without replacing official layout. */
html[data-next-material='off'][data-platform='darwin'] :has(> [data-shell-overlay]) {
  background: var(--dsw-alias-bg-base);
}
/* The kernel owns drag rows through data-window-drag. Desktop dialogs render in a
   body portal without marking the shell inert, and a full-screen right pane owns
   its input surface, so drag rows step aside there. */
html[data-platform='darwin']:has([aria-modal='true']) [data-window-drag],
html[data-platform='darwin']:has([data-rightbar-fullscreen]) [data-window-drag] { -webkit-app-region: no-drag; }
`

export function installWindowStyles(): () => void {
  const style = document.createElement('style')
  style.dataset.plugin = 'nonead-dsh-desktop/window-controls'
  style.textContent = STYLES
  document.head.append(style)
  return () => style.remove()
}
