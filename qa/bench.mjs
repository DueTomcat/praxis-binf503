import { createRequire } from 'node:module';
const fromBackend = createRequire(new URL('../backend/package.json', import.meta.url));
const sharp = fromBackend('sharp');

// These measured drawings are uploaded through the normal file input during the demonstration.
export async function benchDrawing(version) {
  const rounded = version > 1 ? 14 : 2;
  const wood = version === 3 ? '#815d42' : '#cba77a';
  const grain = version === 3 ? '#b48b68' : '#b68c61';
  const image = `<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="570" viewBox="0 0 1040 570">
    <rect width="1040" height="570" fill="#f3eee4"/>
    <g fill="#38493d" font-family="sans-serif">
      <text x="48" y="60" font-size="22" font-weight="bold">Northline Studio</text>
      <text x="48" y="91" font-size="17">Entry bench · Design ${version}</text>
      <text x="992" y="60" text-anchor="end" font-size="18">Front elevation</text>
    </g>
    <g fill="${wood}" stroke="#504638" stroke-width="3">
      <rect x="155" y="205" width="730" height="37" rx="${rounded}"/>
      <path d="M195 242h63v147h-63z M782 242h63v147h-63z"/>
    </g>
    <g stroke="${grain}" stroke-width="2" fill="none">
      <path d="M180 217q140 9 289 0t374 1 M188 229q210 -7 400 -1t256 -1 M208 247q6 70 1 131 M242 246q-6 79 -1 132 M800 248q6 77 0 132 M830 247q-6 84 0 131"/>
    </g>
    <g fill="none" stroke="#667662" stroke-width="1.5">
      <path d="M155 190v-47m730 47v-47m-730 15h730 M155 150v16m730-16v16 M902 205h52m-52 184h52m-12-184v184 M935 205h14m-14 184h14 M125 390h784"/>
    </g>
    <g fill="#445746" font-family="sans-serif" text-anchor="middle" font-size="20">
      <text x="520" y="146">1,200 mm</text><text x="974" y="300" transform="rotate(-90 974 300)">450 mm</text>
    </g>
    <line x1="48" y1="469" x2="992" y2="469" stroke="#afb5a3"/>
    <g fill="#435345" font-family="sans-serif" font-size="16">
      <text x="48" y="506">Finish · ${version===3?'Smoked oak':'Natural oak'}</text>
      <text x="992" y="506" text-anchor="end">Edge · ${version>1?'Soft radius':'Square'}</text>
    </g>
  </svg>`;
  return { name: 'bench-v' + version + '.png', mimeType: 'image/png', buffer: await sharp(Buffer.from(image)).png().toBuffer() };
}
