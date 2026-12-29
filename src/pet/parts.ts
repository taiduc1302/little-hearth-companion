/**
 * The original pet (public/assets/pet.svg) cut into layers, plus small props.
 * Everything is drawn here for this game; there are no third-party assets.
 * `box` is the area of the 320 x 330 pet canvas that the markup covers.
 */
export type Part = {
  box: readonly [x: number, y: number, width: number, height: number];
  svg: string;
};

const leaf = `<linearGradient id="g" x2="1" y2="1"><stop stop-color="#94b38b"/><stop offset="1" stop-color="#526f57"/></linearGradient>`;
const fur = `<radialGradient id="g" cx=".36" cy=".28" r=".8"><stop stop-color="#fff2cd"/><stop offset="1" stop-color="#dfc08c"/></radialGradient>`;
const pawFur = `<radialGradient id="g" cx=".4" cy=".25" r=".9"><stop stop-color="#f3dba9"/><stop offset="1" stop-color="#cfa96f"/></radialGradient>`;
const paw = `<ellipse cx="0" cy="0" rx="20" ry="25" fill="url(#g)"/><path d="M-7 14V21M1 16V23M9 14V20" stroke="#b08d58" stroke-width="2.6" stroke-linecap="round" fill="none"/>`;

export const PARTS = {
  earLeft: {
    box: [70, 8, 80, 96],
    svg: `<defs>${leaf}</defs><path d="M119 100Q50 55 88 13Q143 22 145 98Z" fill="url(#g)"/><path d="M121 88L97 34" stroke="#d4ddb3" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  },
  earRight: {
    box: [170, 18, 78, 96],
    svg: `<defs>${leaf}</defs><path d="M173 98Q181 9 242 39Q233 98 190 112Z" fill="url(#g)"/><path d="M190 90L224 52" stroke="#d4ddb3" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  },
  footLeft: {
    box: [62, 254, 80, 56],
    svg: `<ellipse cx="102" cy="282" rx="36" ry="24" fill="#b99b70"/>`,
  },
  footRight: {
    box: [181, 254, 80, 56],
    svg: `<ellipse cx="221" cy="282" rx="36" ry="24" fill="#b99b70"/>`,
  },
  body: {
    box: [44, 70, 234, 230],
    svg: `<defs>${fur}</defs><path d="M50 181C49 109 87 78 148 77C232 68 271 116 272 191L269 232C265 281 220 294 160 294C96 294 50 273 49 232Z" fill="url(#g)"/><path d="M237 110Q251 123 253 141" fill="none" stroke="#fff5d9" stroke-width="6" stroke-linecap="round" opacity=".6"/>`,
  },
  belly: {
    box: [94, 192, 128, 80],
    svg: `<path d="M100 244C88 193 127 200 158 204C190 196 221 207 215 245C208 274 113 277 100 244" fill="#f9eacf"/>`,
  },
  scarf: {
    box: [58, 204, 208, 52],
    svg: `<path d="M63 209Q160 240 260 209L257 232Q163 266 65 232Z" fill="#bb775d"/><path d="M68 216Q154 250 254 216" fill="none" stroke="#dfa487" stroke-width="3"/>`,
  },
  scarfTail: {
    box: [200, 226, 44, 74],
    svg: `<path d="M207 232L232 236L239 289Q224 299 204 288Z" fill="#c9886d"/><path d="M210 265L235 270M207 276L237 281" stroke="#e6b38e" stroke-width="4"/>`,
  },
  cheekLeft: {
    box: [68, 170, 50, 30],
    svg: `<ellipse cx="93" cy="185" rx="22" ry="12" fill="#d99279"/>`,
  },
  cheekRight: {
    box: [207, 170, 50, 30],
    svg: `<ellipse cx="232" cy="185" rx="22" ry="12" fill="#d99279"/>`,
  },
  eyeLeft: {
    box: [100, 148, 24, 30],
    svg: `<ellipse cx="112" cy="163" rx="8.5" ry="11.5" fill="#3c423b"/><circle cx="109.5" cy="159" r="2.9" fill="#fff"/><circle cx="114.5" cy="167" r="1.4" fill="#fff" opacity=".7"/>`,
  },
  eyeRight: {
    box: [199, 148, 24, 30],
    svg: `<ellipse cx="211" cy="163" rx="8.5" ry="11.5" fill="#3c423b"/><circle cx="208.5" cy="159" r="2.9" fill="#fff"/><circle cx="213.5" cy="167" r="1.4" fill="#fff" opacity=".7"/>`,
  },
  // Joyful, closed upwards.
  happyEyes: {
    box: [94, 150, 136, 24],
    svg: `<path d="M99 169Q112 151 125 169M198 169Q211 151 224 169" fill="none" stroke="#3c423b" stroke-width="5" stroke-linecap="round"/>`,
  },
  // Asleep, closed downwards.
  sleepyEyes: {
    box: [94, 154, 136, 24],
    svg: `<path d="M99 161Q112 175 125 161M198 161Q211 175 224 161" fill="none" stroke="#3c423b" stroke-width="4.5" stroke-linecap="round"/>`,
  },
  nose: {
    box: [148, 170, 30, 20],
    svg: `<path d="M152 179Q162 172 173 179L163 187Z" fill="#916e55"/>`,
  },
  smile: {
    box: [138, 182, 50, 20],
    svg: `<path d="M163 187Q151 200 143 191M163 187Q175 200 183 190" fill="none" stroke="#916e55" stroke-width="3" stroke-linecap="round"/>`,
  },
  mouth: {
    box: [146, 184, 34, 32],
    svg: `<path d="M149 189Q163 185 177 189Q178 213 163 213Q148 213 149 189Z" fill="#7a4a3d"/><path d="M154 205Q163 198 172 205Q170 212 163 212Q156 212 154 205Z" fill="#d98876"/>`,
  },
  pawLeft: { box: [-24, -28, 48, 56], svg: `<defs>${pawFur}</defs>${paw}` },
  pawRight: { box: [-24, -28, 48, 56], svg: `<defs>${pawFur}</defs>${paw}` },

  treat: {
    box: [-24, -28, 48, 52],
    svg: `<circle r="19" fill="#c96b52"/><path d="M-12 -8Q-6 -16 4 -15" stroke="#eba58b" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M0 -18Q2 -26 10 -27" stroke="#75875e" stroke-width="4" stroke-linecap="round" fill="none"/>`,
  },
  treatBitten: {
    box: [-24, -28, 48, 52],
    svg: `<path d="M-19 0A19 19 0 1 0 14 -13Q5 -11 4 -3Q-5 -4 -7 4Q-14 5 -19 0Z" fill="#c96b52"/><path d="M14 -13Q5 -11 4 -3Q-5 -4 -7 4Q-14 5 -19 0" stroke="#f3dcb1" stroke-width="5" fill="none" stroke-linejoin="round"/>`,
  },
  crumb: { box: [-5, -5, 10, 10], svg: `<circle r="4" fill="#d58a66"/>` },
  sponge: {
    box: [-30, -22, 60, 44],
    svg: `<rect x="-27" y="-18" width="54" height="36" rx="11" fill="#e9c46f"/><path d="M-27 2H27V8Q27 18 16 18H-16Q-27 18 -27 8Z" fill="#8fb0a0"/><g fill="#d3a951"><circle cx="-13" cy="-8" r="3"/><circle cx="4" cy="-10" r="2.4"/><circle cx="16" cy="-6" r="3"/></g>`,
  },
  bubble: {
    box: [-17, -17, 34, 34],
    svg: `<circle r="14" fill="#e6f4ef" fill-opacity=".7" stroke="#8fbab2" stroke-width="2.5"/><path d="M-7 -5Q-4 -10 2 -9" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/>`,
  },
  foam: {
    box: [-46, -26, 92, 46],
    svg: `<g fill="#f4fbf7" stroke="#c4ded6" stroke-width="2"><circle cx="-26" cy="4" r="14"/><circle cx="26" cy="4" r="14"/><circle cx="-9" cy="-7" r="16"/><circle cx="12" cy="-5" r="16"/></g><ellipse cy="7" rx="34" ry="10" fill="#f4fbf7"/>`,
  },
  heart: {
    box: [-18, -16, 36, 34],
    svg: `<path d="M0 15C-22 -1 -14 -15 -5 -13Q-1 -12 0 -7Q1 -12 5 -13C14 -15 22 -1 0 15Z" fill="#d8837d"/>`,
  },
  sleepMark: {
    box: [-14, -14, 28, 28],
    svg: `<path d="M-8 -9H8L-8 9H8" fill="none" stroke="#7f8f78" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  bookOpen: {
    box: [-66, -44, 132, 88],
    svg: `<path d="M-62 -30Q-30 -40 0 -26Q30 -40 62 -30V34Q30 24 0 38Q-30 24 -62 34Z" fill="#5a7d71"/><path d="M-56 -33Q-28 -41 0 -28V31Q-28 19 -56 28Z" fill="#fbf0d6"/><path d="M56 -33Q28 -41 0 -28V31Q28 19 56 28Z" fill="#f3e5c2"/><path d="M0 -28V31" stroke="#cbb88f" stroke-width="3"/><path d="M-47 -20Q-27 -26 -10 -18M-47 -7Q-27 -13 -10 -5M-47 6Q-27 0 -10 8M47 -20Q27 -26 10 -18M47 -7Q27 -13 10 -5" stroke="#b7a47d" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  },
  bookPage: {
    box: [0, -42, 60, 76],
    svg: `<path d="M0 -28Q28 -41 56 -33V28Q28 19 0 31Z" fill="#fff8e6" stroke="#d9c79f" stroke-width="2"/>`,
  },
  pencil: {
    box: [-8, -44, 16, 74],
    svg: `<path d="M-6 -40Q0 -44 6 -40V14L0 28L-6 14Z" fill="#c98f5f"/><path d="M-6 -40Q0 -44 6 -40V-30H-6Z" fill="#b9705d"/><path d="M-6 14H6L0 28Z" fill="#f1ddb5"/><path d="M-2.4 22.5H2.4L0 28Z" fill="#5b6d57"/>`,
  },
  stamp: {
    box: [-20, -34, 40, 62],
    svg: `<circle cy="-20" r="11" fill="#8caa8b"/><path d="M-5 -14H5L8 10H-8Z" fill="#a87f58"/><rect x="-17" y="8" width="34" height="14" rx="4" fill="#997655"/><rect x="-14" y="20" width="28" height="5" fill="#6d8b6c"/>`,
  },
  star: {
    box: [-14, -14, 28, 28],
    svg: `<path d="M0 -12L3 -3L12 0L3 3L0 12L-3 3L-12 0L-3 -3Z" fill="#e7bd62"/>`,
  },
  leafFloat: {
    box: [-13, -18, 26, 36],
    svg: `<path d="M0 -16Q12 -4 0 16Q-12 -4 0 -16Z" fill="#8aa574"/><path d="M0 -10V13" stroke="#6b875a" stroke-width="2"/>`,
  },
} as const satisfies Record<string, Part>;

export type PartId = keyof typeof PARTS;

export const partSvg = (id: PartId): string => {
  const { box, svg } = PARTS[id];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${box[2]}" height="${box[3]}" viewBox="${box.join(" ")}">${svg}</svg>`;
};
