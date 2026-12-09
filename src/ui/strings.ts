import type { Lang } from '../data/snapshot.ts'

export const strings = {
  zh: {
    appName: '提示词小本子',
    starter: '起步',
    onlyDogEared: '只看折角',
    empty: '还没有折角的页',
    update: '有新版本，点击刷新',
    dogEar: '折角',
    randomFlip: '随手翻',
    contents: '目录',
    close: '关闭',
    switchLang: 'Switch to English',
  },
  en: {
    appName: 'Prompt Notes',
    starter: 'Start',
    onlyDogEared: 'Dog-eared',
    empty: 'No dog-eared pages yet',
    update: 'New version — tap to refresh',
    dogEar: 'Dog-ear',
    randomFlip: 'Random flip',
    contents: 'Contents',
    close: 'Close',
    switchLang: '切换到中文',
  },
} satisfies Record<Lang, Record<string, string>>
