// Footer social links text, in English and every translated language.
const T = {
  en: { label: 'Follow Diplomatica', on: (n) => `Diplomatica on ${n}`, soon: (n) => `${n} (coming soon)` },
  es: { label: 'Sigue a Diplomatica', on: (n) => `Diplomatica en ${n}`, soon: (n) => `${n} (próximamente)` },
  zh: { label: '关注 Diplomatica', on: (n) => `Diplomatica 的 ${n} 账号`, soon: (n) => `${n}（即将推出）` },
  ja: { label: 'Diplomatica をフォロー', on: (n) => `${n} の Diplomatica`, soon: (n) => `${n}（準備中）` },
  ko: { label: 'Diplomatica 팔로우', on: (n) => `${n}의 Diplomatica`, soon: (n) => `${n}(준비 중)` },
  ar: { label: 'تابع Diplomatica', on: (n) => `Diplomatica على ${n}`, soon: (n) => `${n} (قريبًا)` },
  fr: { label: 'Suivre Diplomatica', on: (n) => `Diplomatica sur ${n}`, soon: (n) => `${n} (bientôt)` },
  pt: { label: 'Siga a Diplomatica', on: (n) => `Diplomatica no ${n}`, soon: (n) => `${n} (em breve)` },
  de: { label: 'Diplomatica folgen', on: (n) => `Diplomatica auf ${n}`, soon: (n) => `${n} (demnächst)` },
};
export const socialStrings = (lang) => T[lang] ?? T.en;
export const SOCIAL_LANGS = Object.keys(T);
