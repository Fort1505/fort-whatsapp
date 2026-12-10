'use strict';
// Monta a página do painel (paginas/painel.html) a partir das partes em fonte/ e cria a pasta public/.
// A casca (fonte/casca.css, ícones e logo) é a do padrão mkt-interface-sistemas, copiada sem alterações.
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');
const ler = (n) => fs.readFileSync(path.join(__dirname, n), 'utf8');

const EXTRA = [
  ['chat', '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12.5h5"/>'],
  ['send', '<path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4z"/>'],
  ['link', '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'],
  ['check', '<path d="M5 12.5l4.5 4.5L19 7.5"/>'],
  ['redo', '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>'],
  ['edit', '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'],
  ['back', '<path d="M15 5l-7 7 7 7"/>'],
  ['out', '<path d="M10 4H5v16h5"/><path d="M14 8l4 4-4 4M18 12H9"/>']
].map((i) => '<symbol id="i-' + i[0] + '" viewBox="0 0 24 24">' + i[1] + '</symbol>').join('\n');

const html = ler('painel.html')
  .replace('%%CASCA%%', () => ler('casca.css'))
  .replace('%%CSS%%', () => ler('painel.css'))
  .replace('%%SPRITE%%', () => ler('sprite.html').replace('</svg>', EXTRA + '\n</svg>'))
  .replace('%%LOGO%%', () => ler('logo.svg'))
  .replace('%%JS%%', () => ler('painel.js').replace(/<\/script/gi, '<\\/script'));
fs.mkdirSync(path.join(raiz, 'paginas'), { recursive: true });
fs.writeFileSync(path.join(raiz, 'paginas', 'painel.html'), html);

const pub = path.join(raiz, 'public');
fs.mkdirSync(pub, { recursive: true });
fs.writeFileSync(path.join(pub, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
fs.writeFileSync(path.join(pub, 'icone.svg'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#05141E"/><path d="M14 16h36v24H27l-13 10z" fill="none" stroke="#9AD4F5" stroke-width="4" stroke-linejoin="round"/></svg>');
console.log('painel.html', html.length, 'bytes');
