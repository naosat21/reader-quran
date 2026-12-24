import { h, svg } from '../dom.js';

const limb = (d, className, width) => [svg('path', { d, class: 'pose-edge', 'stroke-width': width + 5 }), svg('path', { d, class: className, 'stroke-width': width })];
const dot = (cx, cy, r, className) => [svg('circle', { cx, cy, r: r + 2.5, class: 'pose-edge-fill' }), svg('circle', { cx, cy, r, class: className })];
const mat = svg.bind(null, 'rect', { x: 26, y: 212, width: 188, height: 9, rx: 4.5, class: 'pose-mat' });

function frontHead(woman) {
  return woman
    ? [svg('path', { d: 'M120 18c-27 0-27 32-32 54q-3 12-7 18 39 20 78 0-4-6-7-18c-5-22-5-54-32-54z', class: 'pose-scarf' }), svg('ellipse', { cx: 120, cy: 47, rx: 13.5, ry: 16.5, class: 'pose-skin' })]
    : [svg('rect', { x: 112, y: 56, width: 16, height: 18, class: 'pose-skin' }), svg('circle', { cx: 120, cy: 46, r: 18, class: 'pose-skin' }), svg('path', { d: 'M101.5 47v-9h37v9q-5-8-18.5-8t-18.5 8z', class: 'pose-hair' }), svg('path', { d: 'M102 38q0-14 18-14t18 14z', class: 'pose-robe' }), svg('path', { d: 'M101 35h38v6h-38z', class: 'pose-cap' })];
}

const frontBody = (woman) => (woman
  ? svg('path', { d: 'M97 76q23-10 46 0 7 6 9 20l14 112q-46 9-92 0l14-112q2-14 9-20z', class: 'pose-robe' })
  : [limb('M109 160V202', 'pose-leg', 17), limb('M131 160V202', 'pose-leg', 17), svg('path', { d: 'M96 74q24-9 48 0 6 4 7 14l4 84q-35 7-70 0l4-84q1-10 7-14z', class: 'pose-robe' })]);

const arms = (left, right, handLeft, handRight) => [
  limb(left, 'pose-sleeve', 14), limb(right, 'pose-sleeve', 14), dot(...handLeft, 7.5, 'pose-skin'), dot(...handRight, 7.5, 'pose-skin')];

const front = (woman, ...hands) => [mat(), frontBody(woman), frontHead(woman), ...hands];

function sideHead(x, y, woman, angle) {
  const turn = `translate(${x} ${y}) rotate(${angle})`;
  return woman
    ? svg('g', { transform: turn }, svg('path', { d: 'M4-20c-24-4-30 14-28 34q14 10 27 4-6-20 4-32z', class: 'pose-scarf' }), svg('circle', { r: 17.5, class: 'pose-scarf' }), svg('path', { d: 'M4-13q12 2 12 13t-9 13q-8-12-3-26z', class: 'pose-skin' }))
    : svg('g', { transform: turn }, svg('circle', { r: 16.5, class: 'pose-skin' }), svg('path', { d: 'M-17-8h20l-7 6q0 9-5 14-9-6-8-20z', class: 'pose-hair' }), svg('path', { d: 'M-17-9q1-13 17-13t17 13z', class: 'pose-robe' }), svg('path', { d: 'M-18-11h36v5.5h-36z', class: 'pose-cap' }));
}

const POSES = {
  stand: (woman) => front(woman, arms('M97 86L88 122 90 148', 'M143 86L152 122 150 148', [90, 156], [150, 156])),
  takbir: (woman) => front(woman, woman
    ? arms('M96 92L78 118 84 92', 'M144 92L162 118 156 92', [84, 82], [156, 82])
    : arms('M96 86L72 104 88 66', 'M144 86L168 104 152 66', [90, 56], [150, 56])),
  qiyam: (woman) => front(woman, woman
    ? arms('M96 92L84 122 114 114', 'M144 92L156 122 126 114', [120, 114], [114, 112])
    : arms('M97 86L84 124 114 134', 'M143 86L156 124 126 134', [122, 135], [115, 134])),
  ruku: (woman) => (woman
    ? [mat(), limb('M92 193L104 164 90 128', 'pose-robe', 32), limb('M90 126L148 98', 'pose-robe', 36), limb('M146 108L132 134 112 158', 'pose-sleeve', 13), dot(110, 162, 7.5, 'pose-skin'), sideHead(172, 91, true, 48)]
    : [mat(), limb('M94 200V134', 'pose-leg', 20), limb('M94 122H152', 'pose-robe', 36), limb('M94 126V158', 'pose-robe', 28), limb('M150 128L128 148 106 162', 'pose-sleeve', 13), dot(102, 166, 7.5, 'pose-skin'), limb('M158 120L170 121', 'pose-skin', 13), sideHead(188, 122, false, 78)]),
  sajda: (woman) => [mat(), limb('M104 202H58', woman ? 'pose-robe' : 'pose-leg', 17), limb('M104 194L78 154', 'pose-robe', 32), limb('M80 150L140 172', 'pose-robe', 36), limb('M142 180L132 196 158 204', 'pose-sleeve', 12), dot(162, 204, 7, 'pose-skin'), !woman && limb('M146 178L162 187', 'pose-skin', 13), sideHead(176, 192, woman, 108)],
  sit: (woman) => [mat(), limb(woman ? 'M136 203H82' : 'M142 203H86', woman ? 'pose-robe' : 'pose-leg', 17), limb('M92 184L146 190', 'pose-robe', 30), limb('M94 180L104 118', 'pose-robe', 38), limb('M106 116L114 150 138 170', 'pose-sleeve', 13), dot(143, 173, 7.5, 'pose-skin'), !woman && limb('M106 100L108 90', 'pose-skin', 14), sideHead(110, woman ? 86 : 78, woman, 6)],
  right: (woman) => salam(woman, 1),
  left: (woman) => salam(woman, -1),
};

function salam(woman, side) {
  const mirror = side < 0 ? 'translate(240 0) scale(-1 1)' : null;
  return [mat(), svg('g', { transform: mirror },
    svg('path', { d: 'M94 116q26-10 52 0 8 5 10 18l10 58q3 17-14 17H88q-17 0-14-17l10-58q2-13 10-18z', class: 'pose-robe' }),
    svg('path', { d: 'M86 184q34 14 68 0', class: 'pose-fold' }),
    woman
      ? [svg('path', { d: 'M122 58c-28 0-28 30-32 50q-2 11-6 16 36 16 72 0-4-6-5-16c-2-20 0-50-29-50z', class: 'pose-scarf' }), svg('path', { d: 'M134 72q13 4 12 18t-13 14q-6-16 1-32z', class: 'pose-skin' })]
      : [svg('rect', { x: 113, y: 98, width: 15, height: 18, class: 'pose-skin' }), svg('circle', { cx: 122, cy: 86, r: 18, class: 'pose-skin' }), svg('path', { d: 'M104 78h20q-2 14-8 24-14-6-12-24z', class: 'pose-hair' }), svg('path', { d: 'M104 77q1-14 18-14t18 14z', class: 'pose-robe' }), svg('path', { d: 'M103 74h38v6h-38z', class: 'pose-cap' })],
    svg('path', { d: 'M150 58q26 6 28 30', class: 'pose-arrow' }), svg('path', { d: 'M168 80l10 9 7-12', class: 'pose-arrow' }))];
}

const drops = (...points) => points.map(([x, y]) => svg('path', { d: `M${x} ${y}q8 11 0 16-8-5 0-16z`, class: 'pose-drop' }));
const bust = (...parts) => [svg('path', { d: 'M44 214q2-42 48-50h56q46 8 48 50z', class: 'pose-robe' }), svg('rect', { x: 102, y: 128, width: 36, height: 44, rx: 14, class: 'pose-skin' }),
  svg('circle', { cx: 70, cy: 96, r: 11, class: 'pose-skin' }), svg('circle', { cx: 170, cy: 96, r: 11, class: 'pose-skin' }),
  svg('path', { d: 'M70 82a50 50 0 0 1 100 0v18a50 50 0 0 1-100 0z', class: 'pose-skin' }), svg('path', { d: 'M68 88a52 54 0 0 1 104 0q-14-26-52-26T68 88z', class: 'pose-hair' }), ...parts];
const HAND = 'M150 88q14-26 26-32 8-3 9 5-2 10-10 20 14-10 20-6 5 5-5 14 10-3 12 3 1 6-10 11 7 1 6 7-3 6-14 8-14 12-28 8z';
const arm = (...parts) => [svg('path', { d: 'M34 66L76 168 156 108', class: 'pose-skin-line' }), svg('path', { d: HAND, class: 'pose-skin' }), svg('path', { d: 'M30 56L52 110', class: 'pose-cuff' }), ...parts];
const foot = [svg('path', { d: 'M92 40V164q0 34 30 34h66q18 0 12-15-6-12-32-18-28-7-30-30V40z', class: 'pose-skin' }), svg('path', { d: 'M88 34h54v44H88z', class: 'pose-robe' }),
  svg('path', { d: 'M92 132V164q0 34 30 34h66q18 0 12-15-6-12-32-18-28-7-30-30v-3z', class: 'pose-mark' })];

const WASH = {
  intent: () => bust(svg('path', { d: 'M120 206c-20-12-20-28-9-28 6 0 9 6 9 6s3-6 9-6c11 0 11 16-9 28z', class: 'pose-mark' })),
  hands: () => arm(svg('path', { d: HAND, class: 'pose-mark' }), drops([176, 14], [206, 30], [148, 30])),
  arms: () => arm(svg('path', { d: 'M76 168L156 108', class: 'pose-mark-line' }), svg('circle', { cx: 76, cy: 168, r: 17, class: 'pose-mark' }), svg('path', { d: HAND, class: 'pose-mark' }), drops([110, 84], [130, 62], [176, 14])),
  mouth: () => bust(svg('ellipse', { cx: 120, cy: 122, rx: 17, ry: 9, class: 'pose-mark' }), drops([186, 118], [204, 138])),
  nose: () => bust(svg('path', { d: 'M120 82q3 12 11 20 2 8-11 8t-11-8q8-8 11-20z', class: 'pose-mark' }), drops([186, 84], [204, 104])),
  face: () => bust(svg('path', { d: 'M75 88q12-22 45-22t45 22v12a45 45 0 0 1-90 0z', class: 'pose-mark' }), drops([194, 60], [212, 84], [46, 60], [28, 84])),
  head: () => bust(svg('path', { d: 'M68 88a52 54 0 0 1 104 0q-14-26-52-26T68 88z', class: 'pose-mark' }), svg('path', { d: 'M92 22q28-13 56 0', class: 'pose-arrow' }), svg('path', { d: 'M136 10l13 12-16 8', class: 'pose-arrow' })),
  ears: () => bust(svg('circle', { cx: 70, cy: 96, r: 12, class: 'pose-mark' }), svg('circle', { cx: 170, cy: 96, r: 12, class: 'pose-mark' }), svg('path', { d: 'M103 144q17 8 34 0v18q-17 9-34 0z', class: 'pose-mark' })),
  feet: () => [...foot, drops([176, 116], [198, 136], [156, 92])],
  dua: (woman) => front(woman, arms('M96 90L80 126 106 104', 'M144 90L160 126 134 104', [109, 98], [131, 98])),
};

export function drawPose(name, woman) {
  const draw = name.startsWith('w-') ? WASH[name.slice(2)] : POSES[name];
  return h('div', { class: 'pose', 'aria-hidden': 'true' }, svg('svg', { viewBox: '0 0 240 228' }, draw(woman)));
}
