// As 10 paletas escolhidas no design. Cores: [fundo, principal, apoio, destaque, texto]
export const PALETTES = [
  ['eucalipto', 'Eucalipto', ['#fbf7f2', '#3f6b5c', '#a9c4b5', '#c9683e', '#26302c']],
  ['areia', 'Areia e coral', ['#f6ede4', '#1f4e5a', '#d9c4ae', '#d9573f', '#1d3a42']],
  ['lavanda', 'Lavanda', ['#f5f2fa', '#6a58a6', '#cfc4ea', '#c9782a', '#2a2340']],
  ['terra', 'Terra e argila', ['#f4ece5', '#8a5a44', '#d8b9a2', '#4f7c74', '#2e211b']],
  ['oceano', 'Azul oceano', ['#eef4f8', '#1e5f8c', '#a8cbe0', '#c98a1a', '#13293a']],
  ['rosa', 'Rosa chá', ['#fbf1f0', '#b4566a', '#ebc4c6', '#4f8279', '#3a1f25']],
  ['noite', 'Spa à noite', ['#24152b', '#ffb38a', '#4a3255', '#c9b3e6', '#f2e6f5']],
  ['bambu', 'Bambu', ['#f6f7ec', '#6f8a2f', '#d6deb0', '#a86d30', '#262b17']],
  ['pedra', 'Pedra quente', ['#f1efec', '#4b4744', '#cfc8c0', '#a87e26', '#1f1d1b']],
  ['pessego', 'Pêssego e oliva', ['#fff3ea', '#5f6b3a', '#f7c9a8', '#d45a2e', '#2d2a1a']],
];

export const paletteOf = id => PALETTES.find(p => p[0] === id) || PALETTES[0];

const lum = h => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000; };
export const onColor = h => (lum(h) > 150 ? '#1e1c1a' : '#fff');
export const isDark = h => lum(h) < 100;

// Aplica a paleta como variáveis CSS no elemento (a ficha usa essas variáveis)
export function applyPalette(el, id) {
  const [, , [bg, pr, sup, ac, tx]] = paletteOf(id);
  const dark = isDark(bg);
  const v = {
    '--bg': bg, '--ink': tx, '--euc': pr, '--prd': pr, '--on-pr': onColor(pr), '--ac': ac, '--on-ac': onColor(ac),
    '--sage': `color-mix(in srgb, ${sup} 45%, ${bg})`,
    '--peach': `color-mix(in srgb, ${ac} ${dark ? 25 : 16}%, ${bg})`,
    '--chip': `color-mix(in srgb, ${sup} 85%, ${tx} 15%)`,
    '--line': `color-mix(in srgb, ${sup} 40%, ${bg})`,
    '--card': dark ? `color-mix(in srgb, ${bg} 88%, #fff)` : `color-mix(in srgb, ${bg} 25%, #fff)`,
    '--mut': `color-mix(in srgb, ${tx} 68%, ${bg})`,
  };
  for (const k in v) el.style.setProperty(k, v[k]);
  el.style.colorScheme = dark ? 'dark' : 'light';
  const m = document.querySelector('meta[name=theme-color]');
  if (m) m.content = bg;
}
