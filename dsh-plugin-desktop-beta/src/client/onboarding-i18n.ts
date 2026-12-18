/** Eight-language copy for the shared Desktop onboarding completion surface. */

export type OnboardingCopyKey =
  | 'retry'
  | 'saved'
  | 'restartNow'
  | 'completeTitle'
  | 'apiKey'
  | 'thanks'
  | 'accountUnavailable'
  | 'visitNonead'
  | 'notNow'

type OnboardingCopy = Record<OnboardingCopyKey, string>

const COPY: Record<'zh' | 'en' | 'ja' | 'es' | 'fr' | 'de' | 'ru' | 'pt', OnboardingCopy> = {
  en: {
    retry: 'Retry',
    saved: 'Desktop settings saved. They will take effect after restarting.',
    restartNow: 'Restart now',
    completeTitle: 'Desktop setup is complete',
    apiKey: 'Get an API key from the DeepSeek website to get started with Profile “{profile}”.',
    thanks: 'Thanks for using the Nonead-DSH-Desktop AI product from Tuode Technology. After setup you can install the plugins you need from the plugin market; our plugins: dsh-nonead-universal-robots & dsh-nonead-ursim.',
    accountUnavailable: 'Account status is unavailable. You can sign in later from the account menu.',
    visitNonead: 'Visit NONEAD',
    notNow: 'Start exploring',
  },
  zh: {
    retry: '重试',
    saved: '桌面设置已保存，下次重启后生效。',
    restartNow: '立即重启',
    completeTitle: '桌面设置已完成',
    apiKey: '请至 DeepSeek 官网获取 API Key，开始使用 Profile「{profile}」。',
    thanks: '感谢你使用拓德科技的 Nonead-DSH-Desktop AI 产品。设置完成后你可以到插件市场安装需要的插件，我们的插件产品：dsh-nonead-universal-robots & dsh-nonead-ursim。',
    accountUnavailable: '暂时无法读取登录状态，可以稍后在账号菜单中登录。',
    visitNonead: '访问 NONEAD',
    notNow: '开始求索',
  },
  ja: {
    retry: '再試行',
    saved: 'デスクトップ設定を保存しました。次回の再起動後に有効になります。',
    restartNow: '今すぐ再起動',
    completeTitle: 'デスクトップのセットアップが完了しました',
    apiKey: 'DeepSeek の公式サイトで API キーを取得して、プロファイル「{profile}」を使い始めてください。',
    thanks: '拓徳科技の Nonead-DSH-Desktop AI 製品をご利用いただきありがとうございます。セットアップ後、プラグインマーケットから必要なプラグインをインストールできます。当社のプラグイン：dsh-nonead-universal-robots & dsh-nonead-ursim。',
    accountUnavailable: '現在ログイン状態を取得できません。後でアカウントメニューからログインできます。',
    visitNonead: 'NONEAD を訪れる',
    notNow: '探索を始める',
  },
  es: {
    retry: 'Reintentar',
    saved: 'Configuración del escritorio guardada. Se aplicará después de reiniciar.',
    restartNow: 'Reiniciar ahora',
    completeTitle: 'La configuración del escritorio está completa',
    apiKey: 'Obtén una clave de API en el sitio web de DeepSeek para empezar a usar el Perfil «{profile}».',
    thanks: 'Gracias por usar el producto de IA Nonead-DSH-Desktop de Tuode Technology. Después de la configuración puedes instalar los plugins que necesites desde el mercado de plugins; nuestros plugins: dsh-nonead-universal-robots y dsh-nonead-ursim.',
    accountUnavailable: 'El estado de la cuenta no está disponible. Puedes iniciar sesión más tarde desde el menú de la cuenta.',
    visitNonead: 'Visitar NONEAD',
    notNow: 'Empezar a explorar',
  },
  fr: {
    retry: 'Réessayer',
    saved: 'Paramètres du bureau enregistrés. Ils prendront effet après le redémarrage.',
    restartNow: 'Redémarrer maintenant',
    completeTitle: 'La configuration du bureau est terminée',
    apiKey: 'Obtenez une clé API sur le site de DeepSeek pour commencer à utiliser le profil « {profile} ».',
    thanks: 'Merci d’utiliser le produit d’IA Nonead-DSH-Desktop de Tuode Technology. Une fois la configuration terminée, vous pouvez installer les plugins nécessaires depuis la place de marché ; nos plugins : dsh-nonead-universal-robots et dsh-nonead-ursim.',
    accountUnavailable: 'L’état du compte est indisponible. Vous pourrez vous connecter plus tard depuis le menu du compte.',
    visitNonead: 'Visiter NONEAD',
    notNow: 'Commencer l’exploration',
  },
  de: {
    retry: 'Erneut versuchen',
    saved: 'Desktop-Einstellungen gespeichert. Sie werden nach dem Neustart wirksam.',
    restartNow: 'Jetzt neu starten',
    completeTitle: 'Die Desktop-Einrichtung ist abgeschlossen',
    apiKey: 'Holen Sie sich einen API-Schlüssel auf der DeepSeek-Website, um das Profil „{profile}“ zu verwenden.',
    thanks: 'Vielen Dank, dass Sie das KI-Produkt Nonead-DSH-Desktop von Tuode Technology verwenden. Nach der Einrichtung können Sie im Plugin-Markt die benötigten Plugins installieren; unsere Plugins: dsh-nonead-universal-robots & dsh-nonead-ursim.',
    accountUnavailable: 'Der Kontostatus ist nicht verfügbar. Sie können sich später über das Kontomenü anmelden.',
    visitNonead: 'NONEAD besuchen',
    notNow: 'Jetzt erkunden',
  },
  ru: {
    retry: 'Повторить',
    saved: 'Настройки рабочего стола сохранены. Они вступят в силу после перезапуска.',
    restartNow: 'Перезапустить сейчас',
    completeTitle: 'Настройка рабочего стола завершена',
    apiKey: 'Получите API-ключ на сайте DeepSeek, чтобы начать работу с профилем «{profile}».',
    thanks: 'Спасибо за использование ИИ-продукта Nonead-DSH-Desktop от Tuode Technology. После настройки вы можете установить нужные плагины в магазине плагинов; наши плагины: dsh-nonead-universal-robots и dsh-nonead-ursim.',
    accountUnavailable: 'Состояние учётной записи недоступно. Вы сможете войти позже из меню учётной записи.',
    visitNonead: 'Открыть NONEAD',
    notNow: 'Начать исследование',
  },
  pt: {
    retry: 'Tentar novamente',
    saved: 'Configurações da área de trabalho salvas. Elas entrarão em vigor após reiniciar.',
    restartNow: 'Reiniciar agora',
    completeTitle: 'A configuração da área de trabalho está completa',
    apiKey: 'Obtenha uma chave de API no site da DeepSeek para começar a usar o Perfil “{profile}”.',
    thanks: 'Obrigado por usar o produto de IA Nonead-DSH-Desktop da Tuode Technology. Após a configuração, você pode instalar os plugins de que precisa no mercado de plugins; nossos plugins: dsh-nonead-universal-robots e dsh-nonead-ursim.',
    accountUnavailable: 'O status da conta não está disponível. Você pode entrar depois pelo menu da conta.',
    visitNonead: 'Visitar NONEAD',
    notNow: 'Começar a explorar',
  },
}

/** Normalize a BCP 47 tag to one of the eight Desktop languages, falling back to English. */
export function onboardingLocale(tag: string | undefined): keyof typeof COPY {
  const primary = (tag ?? '').trim().toLowerCase().replaceAll('_', '-').split('-')[0]
  return primary === 'zh' || primary === 'ja' || primary === 'es' || primary === 'fr'
    || primary === 'de' || primary === 'ru' || primary === 'pt' ? primary : 'en'
}

/** Resolve one onboarding string, substituting `{name}` placeholders. */
export function onboardingText(locale: string | undefined, key: OnboardingCopyKey, values?: Readonly<Record<string, string>>): string {
  const text = COPY[onboardingLocale(locale)][key]
  return values ? text.replace(/\{(\w+)\}/gu, (placeholder, name: string) => values[name] ?? placeholder) : text
}
