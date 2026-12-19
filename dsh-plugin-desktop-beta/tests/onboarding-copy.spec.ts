import { describe, expect, it } from 'vitest'
import { onboardingText } from '../src/client/onboarding-i18n.ts'

describe('Desktop onboarding completion copy', () => {
  it('uses the Chinese completion action label', () => {
    expect(onboardingText('zh', 'notNow')).toBe('开始许愿')
  })
})
