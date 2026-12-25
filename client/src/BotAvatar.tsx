import { memo } from 'react';

// Original, deterministic fictional portrait generator. No photographed people,
// downloaded avatar services, wallets or identifiable real individuals.
const backgrounds = ['#34426f','#4b375f','#305d59','#66513a','#3d5067','#654752','#445f36','#393c54'] as const;
const skins = ['#e7c7a6','#a87253','#bb9071','#f0d7b6','#99654e','#d7a983','#7b5245','#c6a9a0'] as const;
const hair = ['#171d25','#4c372d','#8e6241','#b2aea7','#633a4c','#373c59','#634c3b','#20262e'] as const;
const clothes = ['#8ca8ef','#b57ecb','#64c7b1','#d4a967','#8caed6','#d78891','#98ba6d','#a0a9d8'] as const;
function bit(seed: number, salt: number) {
  const n = Math.imul((seed ^ salt) >>> 0, 0x45d9f3b);
  return (n ^ (n >>> 16)) >>> 0;
}
export const BotAvatar = memo(function BotAvatar({ seed, size = 34 }: { seed: number; size?: number }) {
  const b = bit(seed, 17) % backgrounds.length, skin = skins[bit(seed, 39) % skins.length], h = hair[bit(seed, 73) % hair.length];
  const style = bit(seed, 91) % 6, glasses = bit(seed, 133) % 5 === 0, beard = bit(seed, 151) % 4 === 1;
  const accent = clothes[b];
  return <svg className="bot-avatar" width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
    <rect width="40" height="40" rx="8" fill={backgrounds[b]} />
    <path d="M0 32 Q12 24 40 10M0 39 Q20 29 40 27" fill="none" stroke={accent} strokeOpacity=".12" strokeWidth="1" />
    <path d="M3 40c1-8 9-12 17-12s16 4 17 12Z" fill={accent} />
    <path d="M15 27h10v6l-5 4-5-4Z" fill={skin} />
    {style === 4 && <path d="M9 17Q5 4 20 4q16 0 12 13v13H8Z" fill={h}/>}
    <rect x="8" y="10" width="24" height="21" rx="10" fill={skin} />
    <rect x="6.5" y="17" width="4" height="6" rx="2" fill={skin} />
    <rect x="29.5" y="17" width="4" height="6" rx="2" fill={skin} />
    {style === 0 && <path d="M8 19V12Q10 1 22 4q15 0 11 14l-4-7Q18 19 11 12Z" fill={h}/>}
    {style === 1 && <path d="M7 16Q6 6 13 5l4-3 5 3 6-1q8 3 5 14l-5-7-11 0-5 6Z" fill={h}/>}
    {style === 2 && <path d="M7 14Q6 7 11 5q8-5 16 0 8 3 6 10l-6-4-8 4-4-5-6 7Z" fill={h}/>}
    {style === 3 && <><path d="M7 13Q8 4 20 4q12 0 13 9Z" fill={accent}/><rect x="7" y="11" width="28" height="3" rx="1" fill={h}/></>}
    {style === 4 && <path d="M7 15Q6 3 20 3q14 0 13 12l-7-5-7 5-6-5Z" fill={h}/>}
    {style === 5 && <path d="M8 14q0-9 10-10 12-1 14 10l-4 0v-4h-7l-6 4Z" fill={h}/>}
    <path d="M14 18h2m8 0h2" stroke="#1c2430" strokeWidth="2.5" strokeLinecap="round" />
    {glasses && <g fill="none" stroke="#29313f" strokeWidth="1.3"><rect x="11" y="15" width="8" height="6" rx="2"/><rect x="21" y="15" width="8" height="6" rx="2"/><path d="M19 18h2"/></g>}
    {beard && <path d="M10 24q10 10 20 0-1 8-10 9-9-1-10-9Z" fill={h} fillOpacity=".7"/>}
    <path d="M17 25q3 2 6 0" fill="none" stroke="#68433b" strokeWidth="1" strokeLinecap="round" />
    <path d="M13 34l7 3 7-3" fill="none" stroke="#263348" strokeWidth="1.4" />
    <rect x=".5" y=".5" width="39" height="39" rx="7.5" fill="none" stroke={accent} strokeOpacity=".28" />
  </svg>;
});
