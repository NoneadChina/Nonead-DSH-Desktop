import { describe, expect, it } from 'vitest'
import { ONBOARDING_LOCALES, onboardingLocale, onboardingText, type OnboardingCopyKey } from '../src/client/onboarding-i18n.ts'

const FLOW = [1, 2, 3, 4, 5, 6] as const
const TIPS = [1, 2, 3, 4, 5] as const
const NEW_COPY_KEYS: OnboardingCopyKey[] = [
  'doneKicker', 'doneReady', 'doneHeader', 'doneLastStep', 'doneGetKey', 'doneArtTagline', 'doneMiniInstall', 'doneMiniChat',
  'donePluginLabel', 'doneFlowKicker', 'doneFlowLead', 'doneFlowAccent', 'doneFlowNote', 'doneYou', 'doneAgent',
  'doneTipsKicker', 'doneTipsTitle', 'doneTipsNote',
  ...FLOW.flatMap(number => [`doneFlow${number}Title`, `doneFlow${number}Desc`] as OnboardingCopyKey[]),
  ...TIPS.flatMap(number => [`doneTip${number}Title`, `doneTip${number}Desc`] as OnboardingCopyKey[]),
]

describe('Desktop onboarding completion copy', () => {
  it('uses the Chinese completion action label', () => {
    expect(onboardingText('zh', 'notNow')).toBe('开始许愿')
  })

  it('shows the compact setup status in the completion header', () => {
    expect(onboardingText('zh', 'doneHeader')).toBe('初始设置 · 已完成')
  })

  it('keeps the meaning and order of the six collaboration steps in Simplified Chinese', () => {
    expect(FLOW.map(number => onboardingText('zh-CN', `doneFlow${number}Title` as OnboardingCopyKey))).toEqual([
      '说清目标', '拆解任务', '调用工具', '执行验证', '自检修正', '交付归档',
    ])
    expect(FLOW.map(number => onboardingText('zh-CN', `doneFlow${number}Desc` as OnboardingCopyKey))).toEqual([
      '写清交付物、验收标准\n和截止时间。',
      '先做哪一步，\n依赖是什么。',
      '文件、命令、浏览器、插件，\n都能上手。',
      '动手跑一遍，\n看真实输出。',
      '对不上就改，\n改完再验。',
      '产物落盘，\n经验沉淀为技能。',
    ])
  })

  it('keeps all five habits concise and actionable in Simplified Chinese', () => {
    expect(TIPS.map(number => onboardingText('zh-CN', `doneTip${number}Title` as OnboardingCopyKey))).toEqual([
      '给目标，不给步骤', '给样例，不给形容', '小步快跑', '让它自检', '沉淀成技能',
    ])
    for (const number of TIPS) {
      expect(onboardingText('zh-CN', `doneTip${number}Desc` as OnboardingCopyKey)).not.toEqual('')
    }
  })

  it('keeps the two original completion actions in every language', () => {
    expect(ONBOARDING_LOCALES.map(locale => onboardingText(locale, 'notNow'))).toEqual([
      '开始许愿', 'Start exploring', '探索を始める', 'Empezar a explorar', 'Commencer l’exploration', 'Jetzt erkunden', 'Начать исследование', 'Começar a explorar',
    ])
    for (const locale of ONBOARDING_LOCALES) {
      expect(onboardingText(locale, 'visitNonead')).toContain('NONEAD')
    }
  })

  it('has native copy for every new collaboration and habit field in all eight languages', () => {
    for (const locale of ONBOARDING_LOCALES) {
      for (const key of NEW_COPY_KEYS) {
        const text = onboardingText(locale, key)
        expect(text.trim(), `${locale}:${key}`).not.toEqual('')
        expect(text, `${locale}:${key}`).not.toMatch(/\{\w+\}/u)
        if (locale !== 'en' && key !== 'doneAgent') expect(text, `${locale}:${key}`).not.toEqual(onboardingText('en', key))
        for (const line of text.split('\n')) expect(line.trim(), `${locale}:${key}`).not.toEqual('')
      }
      expect(onboardingText(locale, 'apiKeyBefore').trim(), `${locale}:apiKeyBefore`).not.toEqual('')
      expect(onboardingText(locale, 'thanks').trim(), `${locale}:thanks`).not.toEqual('')
      expect(onboardingText(locale, 'apiKey', { profile: 'desktop' }), `${locale}:apiKey`).toContain('desktop')
      expect(onboardingText(locale, 'apiKey', { profile: 'desktop' })).not.toMatch(/\{\w+\}/u)
    }
    expect(NEW_COPY_KEYS).toHaveLength(40)
  })

  it('falls back to English for unsupported or missing tags', () => {
    expect(onboardingLocale(undefined)).toBe('en')
    expect(onboardingLocale('zh_TW')).toBe('zh')
    expect(onboardingLocale('pt-BR')).toBe('pt')
    expect(onboardingLocale('ko-KR')).toBe('en')
    expect(onboardingText('fr-CA', 'doneReady')).toBe('Prêt')
  })
})
