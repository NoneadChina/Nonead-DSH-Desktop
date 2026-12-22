/**
 * Appearance for the Next Desktop settings page.
 *
 * The shared Desktop form owns the markup; this sheet only restyles it inside
 * `[data-next-desktop-settings]`, so the legacy presentation keeps its own look.
 * Every colour derives from the active DSH palette tokens and therefore follows
 * light, dark and system themes without separate colour sets.
 */
const STYLE_ID = 'dsh-next-desktop-settings-styles'

export const NEXT_DESKTOP_SETTINGS_CSS = `
[data-next-desktop-settings] {
  --ndsd-accent: var(--dsw-alias-brand-primary);
  --ndsd-line: color-mix(in srgb, var(--dsw-alias-border-l1) 82%, transparent);
  --ndsd-line-strong: color-mix(in srgb, var(--dsw-alias-border-l2) 88%, transparent);
  --ndsd-hover: var(--dsw-alias-interactive-bg-hover);
  --ndsd-tint: color-mix(in srgb, var(--ndsd-accent) 8%, var(--dsw-alias-bg-layer-1));
  --ndsd-tint-strong: color-mix(in srgb, var(--ndsd-accent) 14%, var(--dsw-alias-bg-layer-1));
}

/* Content column: a little more breathing room at the bottom of the scroll area. */
[data-next-desktop-settings] .dshDesktopSettings {
  width: min(100%, 900px);
  gap: 16px;
  padding: 2px 0 44px;
}

/* Hero header: calm brand tint with a soft ring motif on the trailing side. */
[data-next-desktop-settings] .dshDesktopSettingsHeader {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  padding: 24px 26px 25px;
  border: 1px solid color-mix(in srgb, var(--ndsd-accent) 20%, var(--dsw-alias-border-l1));
  border-radius: 20px;
  background:
    radial-gradient(125% 155% at 100% 0%, color-mix(in srgb, var(--ndsd-accent) 19%, transparent) 0%, transparent 56%),
    linear-gradient(135deg, color-mix(in srgb, var(--ndsd-accent) 8%, var(--dsw-alias-bg-layer-1)) 0%, var(--dsw-alias-bg-layer-1) 66%);
  box-shadow: 0 20px 40px -34px color-mix(in srgb, var(--ndsd-accent) 65%, transparent);
}
[data-next-desktop-settings] .dshDesktopSettingsHeader::after {
  content: "";
  position: absolute;
  z-index: -1;
  top: -62px;
  right: -44px;
  width: 188px;
  height: 188px;
  border-radius: 50%;
  border: 1px solid color-mix(in srgb, var(--ndsd-accent) 20%, transparent);
  box-shadow:
    0 0 0 26px color-mix(in srgb, var(--ndsd-accent) 6%, transparent),
    0 0 0 52px color-mix(in srgb, var(--ndsd-accent) 4%, transparent);
  pointer-events: none;
}
[data-next-desktop-settings] .dshDesktopSettingsHeader h2 {
  font-size: 24px;
  line-height: 1.35;
  font-weight: 650;
  letter-spacing: -0.012em;
}
[data-next-desktop-settings] .dshDesktopSettingsHeader p {
  max-width: 46ch;
  margin-top: 8px;
  font-size: 13px;
  line-height: 1.65;
}

/* Each section is a quiet card with a small accent marker in its heading. */
[data-next-desktop-settings] .dshDesktopSettingsGroup {
  position: relative;
  gap: 13px;
  padding: 18px 20px 20px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 16px;
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 82%, transparent);
  box-shadow: 0 1px 1px color-mix(in srgb, #000 6%, transparent), 0 16px 32px -30px color-mix(in srgb, #000 40%, transparent);
}
[data-next-desktop-settings] .dshDesktopSettingsGroup h3 {
  display: flex;
  align-items: center;
  gap: 9px;
  font-size: 15px;
  line-height: 1.45;
  font-weight: 600;
  letter-spacing: 0.005em;
}
[data-next-desktop-settings] .dshDesktopSettingsGroup h3::before {
  content: "";
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--ndsd-accent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--ndsd-accent) 15%, transparent);
}
[data-next-desktop-settings] .dshDesktopSettingsGroupIntro,
[data-next-desktop-settings] .dshDesktopSettingsHint {
  margin-top: 5px;
  font-size: 12.5px;
  line-height: 1.62;
}
[data-next-desktop-settings] .dshDesktopSettingsGroupIntro {
  margin-top: 4px;
}
[data-next-desktop-settings] .dshDesktopSettingsList {
  gap: 8px;
}

/* Interactive rows: soft surfaces with a clear selected state. */
[data-next-desktop-settings] .dshDesktopSettingsChoice,
[data-next-desktop-settings] .dshDesktopSettingsToggleRow,
[data-next-desktop-settings] .dshDesktopSettingsMaterialField,
[data-next-desktop-settings] .dshDesktopSettingsUpdateRow {
  padding: 13px 15px;
  border: 1px solid var(--ndsd-line);
  border-radius: 12px;
  background: var(--dsw-alias-bg-layer-1);
  transition: background-color 160ms ease, border-color 160ms ease, box-shadow 160ms ease;
}
[data-next-desktop-settings] .dshDesktopSettingsChoice[data-actionable="true"]:hover {
  background: var(--ndsd-hover);
  border-color: color-mix(in srgb, var(--ndsd-accent) 24%, var(--dsw-alias-border-l1));
}
[data-next-desktop-settings] .dshDesktopSettingsChoice[data-selected="true"] {
  border-color: var(--ndsd-accent);
  background: var(--ndsd-tint);
  box-shadow: 0 0 0 1px var(--ndsd-accent);
}
[data-next-desktop-settings] .dshDesktopSettingsChoice[data-actionable="true"][data-selected="true"]:hover {
  background: var(--ndsd-tint-strong);
}
[data-next-desktop-settings] .dshDesktopSettingsChoice:focus-visible,
[data-next-desktop-settings] .dshDesktopSettingsButton:focus-visible,
[data-next-desktop-settings] .dshDesktopSettingsHeaderButton:focus-visible,
[data-next-desktop-settings] .dshDesktopSettingsInput:focus-visible,
[data-next-desktop-settings] .dshDesktopSettingsSelect:focus-visible {
  outline: 2px solid var(--ndsd-accent);
  outline-offset: 2px;
}
[data-next-desktop-settings] .dshDesktopSettingsChoiceTitle {
  gap: 7px;
  font-size: 14px;
  font-weight: 550;
  line-height: 1.45;
}
[data-next-desktop-settings] .dshDesktopSettingsChoiceBody {
  margin-top: 3px;
  font-size: 12px;
  line-height: 1.58;
}
[data-next-desktop-settings] .dshDesktopSettingsBadge {
  min-height: 19px;
  padding: 1px 8px;
  border: 1px solid color-mix(in srgb, var(--ndsd-accent) 18%, transparent);
  background: color-mix(in srgb, var(--ndsd-accent) 9%, transparent);
  color: color-mix(in srgb, var(--ndsd-accent) 72%, var(--dsw-alias-label-primary));
  font-size: 10.5px;
  font-weight: 550;
  letter-spacing: 0.02em;
}

/* Inputs and buttons: 10px geometry, generous hit targets, one accent. */
[data-next-desktop-settings] .dshDesktopSettingsForm {
  gap: 10px;
}
[data-next-desktop-settings] .dshDesktopSettingsInput {
  min-height: 36px;
  padding: 7px 12px;
  border: 1px solid var(--ndsd-line-strong);
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1);
  transition: border-color 160ms ease, box-shadow 160ms ease;
}
[data-next-desktop-settings] .dshDesktopSettingsInput:hover:not(:disabled) {
  border-color: color-mix(in srgb, var(--ndsd-accent) 32%, var(--dsw-alias-border-l2));
}
[data-next-desktop-settings] .dshDesktopSettingsInput:focus-visible {
  outline: none;
  border-color: var(--ndsd-accent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--ndsd-accent) 18%, transparent);
}
[data-next-desktop-settings] .dshDesktopSettingsSelect {
  min-height: 34px;
  border-radius: 10px;
  border-color: var(--ndsd-line-strong);
  transition: border-color 160ms ease;
}
[data-next-desktop-settings] .dshDesktopSettingsSelect:hover:not(:disabled) {
  border-color: color-mix(in srgb, var(--ndsd-accent) 32%, var(--dsw-alias-border-l2));
}
[data-next-desktop-settings] .dshDesktopSettingsButton {
  min-height: 32px;
  padding: 6px 13px;
  border: 1px solid var(--ndsd-line-strong);
  border-radius: 10px;
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 86%, transparent);
  color: var(--dsw-alias-label-primary);
  font-size: 12.5px;
  font-weight: 500;
  line-height: 18px;
  transition: background-color 160ms ease, border-color 160ms ease, color 160ms ease;
}
[data-next-desktop-settings] .dshDesktopSettingsButton:hover:not(:disabled) {
  background: var(--ndsd-hover);
  border-color: color-mix(in srgb, var(--ndsd-accent) 28%, var(--dsw-alias-border-l2));
}
[data-next-desktop-settings] .dshDesktopSettingsButtonSecondary {
  color: var(--dsw-alias-label-secondary);
  background: transparent;
}
[data-next-desktop-settings] .dshDesktopSettingsButtonSecondary:hover:not(:disabled) {
  color: var(--dsw-alias-label-primary);
}
[data-next-desktop-settings] .dshDesktopSettingsButtonDanger {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, var(--dsw-alias-border-l1));
  color: var(--dsw-alias-state-error-primary);
}
[data-next-desktop-settings] .dshDesktopSettingsButtonDanger:hover:not(:disabled) {
  border-color: var(--dsw-alias-state-error-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 9%, transparent);
}
[data-next-desktop-settings] .dshDesktopSettingsButton:disabled {
  opacity: .5;
}

/* Selection controls, nested groups and status messages. */
[data-next-desktop-settings] .dshDesktopSettingsToggle {
  width: 38px;
  height: 22px;
  background: color-mix(in srgb, var(--dsw-alias-border-l2) 78%, var(--dsw-alias-bg-layer-2));
  box-shadow: inset 0 0 0 1px color-mix(in srgb, #000 6%, transparent);
}
[data-next-desktop-settings] .dshDesktopSettingsToggle[aria-checked="true"] {
  background: var(--ndsd-accent);
}
[data-next-desktop-settings] .dshDesktopSettingsToggleKnob {
  width: 18px;
  height: 18px;
}
[data-next-desktop-settings] .dshDesktopSettingsToggle[aria-checked="true"] .dshDesktopSettingsToggleKnob {
  transform: translateX(16px);
}
[data-next-desktop-settings] .dshDesktopSettingsDetails {
  gap: 8px;
  padding-left: 14px;
  border-left: 2px solid color-mix(in srgb, var(--ndsd-accent) 35%, var(--dsw-alias-border-l1));
}
[data-next-desktop-settings] .dshDesktopSettingsNotice,
[data-next-desktop-settings] .dshDesktopSettingsError,
[data-next-desktop-settings] .dshDesktopSettingsSuccess {
  padding: 10px 13px;
  border-radius: 10px;
  font-size: 12.5px;
  line-height: 1.55;
}
[data-next-desktop-settings] [data-next-updates] progress {
  width: 100%;
  height: 6px;
  border-radius: 999px;
  overflow: hidden;
  accent-color: var(--ndsd-accent);
}
[data-next-desktop-settings] .dshDesktopSettingsDialogActions {
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 4px;
}
[data-next-desktop-settings] .dshDesktopSettingsLanStatus,
[data-next-desktop-settings] .dshDesktopSettingsUrls {
  padding: 12px 14px;
  border: 1px solid var(--ndsd-line);
  border-radius: 12px;
  background: var(--ndsd-tint);
}
[data-next-desktop-settings] .dshDesktopSettingsUrlRow {
  padding: 7px 8px 7px 11px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 82%, transparent);
}
[data-next-desktop-settings] .dshDesktopSettingsUrlCopy {
  border-radius: 8px;
}

@media (max-width: 720px) {
  [data-next-desktop-settings] .dshDesktopSettingsHeader {
    padding: 20px;
    border-radius: 16px;
  }
  [data-next-desktop-settings] .dshDesktopSettingsHeader h2 {
    font-size: 21px;
  }
  [data-next-desktop-settings] .dshDesktopSettingsGroup {
    padding: 16px;
    border-radius: 14px;
  }
  [data-next-desktop-settings] .dshDesktopSettingsForm {
    flex-direction: column;
    align-items: stretch;
  }
  [data-next-desktop-settings] .dshDesktopSettingsForm .dshDesktopSettingsButton {
    align-self: flex-start;
  }
}

@media (prefers-reduced-motion: reduce) {
  [data-next-desktop-settings] .dshDesktopSettingsChoice,
  [data-next-desktop-settings] .dshDesktopSettingsToggleRow,
  [data-next-desktop-settings] .dshDesktopSettingsMaterialField,
  [data-next-desktop-settings] .dshDesktopSettingsUpdateRow,
  [data-next-desktop-settings] .dshDesktopSettingsButton,
  [data-next-desktop-settings] .dshDesktopSettingsInput,
  [data-next-desktop-settings] .dshDesktopSettingsSelect {
    transition: none;
  }
}
`

/** Install the scoped appearance sheet; tolerate headless Client boot. */
export function installNextDesktopSettingsStyles(): () => void {
  if (typeof document === 'undefined') return () => {}
  if (document.getElementById(STYLE_ID) !== null) return () => {}
  const style = document.createElement('style')
  style.id = STYLE_ID
  style.dataset.plugin = 'nonead-dsh-desktop'
  style.dataset.pluginCss = 'nonead-dsh-desktop/next-desktop-settings'
  style.textContent = NEXT_DESKTOP_SETTINGS_CSS
  document.head.appendChild(style)
  return () => { style.remove() }
}
