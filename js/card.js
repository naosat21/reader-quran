import { download, h, icon, openSheet, toast } from './dom.js';
import { refTitle } from './data.js';
import { tr } from './i18n.js';

const WIDTH = 1080;
const HEIGHT = 1350;
const MARGIN = 118;
const BAND = 66;
const SKIES = [
  ['#07523a', '#0c6a4a', '#2b7748'],
  ['#051a16', '#0b352a', '#14503b'],
  ['#0d3a35', '#5c4f3b', '#a8562c'],
  ['#ffffff', '#f6f6ec', '#ebe7cf'],
];

function wrap(ctx, text, width) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  return line ? [...lines, line] : lines;
}

function layout(ctx, ayah) {
  const width = WIDTH - MARGIN * 2;
  for (let scale = 1; scale >= 0.42; scale -= 0.04) {
    const arabicSize = Math.round(74 * scale);
    const textSize = Math.round(42 * scale);
    ctx.font = `${arabicSize}px "Amiri Quran"`;
    const arabic = wrap(ctx, ayah.ar, width);
    ctx.font = `${textSize}px Lora`;
    const text = wrap(ctx, ayah.text, width);
    const height = arabic.length * arabicSize * 2.1 + 50 + text.length * textSize * 1.5;
    if (height <= HEIGHT - 330) return { arabic, text, arabicSize, textSize, height };
  }
  return null;
}

function tint(border, color) {
  const canvas = new OffscreenCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');
  const rows = 6;
  const height = HEIGHT / rows;
  for (let i = 0; i < rows; i++) {
    ctx.drawImage(border, 14, i * height, BAND, height + 0.5);
    ctx.drawImage(border, WIDTH - BAND - 14, i * height, BAND, height + 0.5);
  }
  ctx.globalCompositeOperation = 'source-in';
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  return canvas;
}

function paint(ctx, ayah, plan, sky, border) {
  const light = sky === 3;
  const gradient = ctx.createLinearGradient(0, 0, WIDTH * 0.4, HEIGHT);
  SKIES[sky].forEach((color, i) => gradient.addColorStop(i / 2, color));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.drawImage(tint(border, light ? '#b07f22' : '#f5d58c'), 0, 0);
  ctx.fillStyle = light ? '#10241b' : '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let y = (HEIGHT - 110 - plan.height) / 2 + plan.arabicSize;
  ctx.direction = 'rtl';
  ctx.font = `${plan.arabicSize}px "Amiri Quran"`;
  plan.arabic.forEach((line) => {
    ctx.fillText(line, WIDTH / 2, y);
    y += plan.arabicSize * 2.1;
  });
  y += 50 - plan.arabicSize + plan.textSize * 0.75;
  ctx.direction = 'ltr';
  ctx.font = `${plan.textSize}px Lora`;
  plan.text.forEach((line) => {
    ctx.fillText(line, WIDTH / 2, y);
    y += plan.textSize * 1.5;
  });
  ctx.font = '600 34px Golos';
  ctx.fillText(refTitle(ayah.s, ayah.a), WIDTH / 2, HEIGHT - 128);
  ctx.globalAlpha = 0.8;
  ctx.font = '26px Golos';
  ctx.fillText(`${tr('Аударма: Халифа Алтай', 'Перевод: Эльмир Кулиев')} · ${location.host}`, WIDTH / 2, HEIGHT - 80);
  ctx.globalAlpha = 1;
}

export async function openCard(ayah) {
  const canvas = h('canvas', { class: 'card-preview', width: WIDTH, height: HEIGHT, role: 'img', 'aria-label': refTitle(ayah.s, ayah.a) });
  const ctx = canvas.getContext('2d');
  await Promise.all([
    document.fonts.load('40px "Amiri Quran"', ayah.ar), document.fonts.load('40px Lora', ayah.text),
    document.fonts.load('600 40px Golos', 'Әқ1a'), document.fonts.load('26px Golos', 'Әқ1a'),
  ]);
  const plan = layout(ctx, ayah);
  if (!plan) {
    toast(tr('Бұл аят суретке сыймайды, мәтінмен бөлісіңіз.', 'Этот аят слишком длинный для картинки, поделитесь текстом.'));
    return;
  }
  const border = new Image();
  border.src = 'icons/ornament-v.svg';
  await border.decode();
  let sky = 0;
  const swatches = h('div', { class: 'swatches', role: 'group', 'aria-label': tr('Фон', 'Фон') });
  const draw = () => {
    paint(ctx, ayah, plan, sky, border);
    swatches.replaceChildren(...SKIES.map((colors, i) => h('button', {
      type: 'button', class: 'swatch', 'aria-label': tr(`Фон ${i + 1}`, `Фон ${i + 1}`), 'aria-pressed': String(i === sky),
      style: { background: `linear-gradient(160deg, ${colors.join(', ')})` }, click: () => {
        sky = i;
        draw();
      },
    })));
  };
  draw();
  const name = `quran-${ayah.s}-${ayah.a}.png`;
  const blob = () => new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  const probe = new File([''], name, { type: 'image/png' });
  const share = async () => {
    try {
      await navigator.share({ files: [new File([await blob()], name, { type: 'image/png' })] });
    } catch (error) {
      if (error.name !== 'AbortError') toast(tr('Бөлісу мүмкін болмады', 'Не удалось поделиться'));
    }
  };
  openSheet(tr('Аят суреті', 'Картинка с аятом'), tr('Жабу', 'Закрыть'), () => h('div', { class: 'stack center' }, canvas, swatches,
    h('div', { class: 'buttons' },
      navigator.canShare?.({ files: [probe] }) && h('button', { type: 'button', class: 'btn', click: share }, icon('share'), tr('Бөлісу', 'Поделиться')),
      h('button', { type: 'button', class: 'btn quiet', click: async () => download(name, 'image/png', await blob()) }, icon('download'), tr('Жүктеп алу', 'Скачать')))), { className: 'tall' });
}
