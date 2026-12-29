import React, { useMemo } from 'react';

/**
 * ISO/IEC 18004 Pure-JS QR Code Generator (Versions 1 to 6, Byte Mode, EC Level M/L)
 * Zero external dependencies. Supports GF(256) Reed-Solomon (0x11d),
 * Finder/Alignment/Timing patterns, BCH(15,5) format bits, and optimal penalty masking.
 */

// Version capacities table for Versions 1..6
// Level M (format bits 00) and Level L (format bits 01) fallback for longer URLs
const VERSION_TABLE = [
  // Version 1 (21x21, 26 total codewords)
  { version: 1, ecLevelBits: 0b00, totalDataCodewords: 16, ecCodewordsPerBlock: 10, numBlocks: 1, alignCoords: [] },
  // Version 2 (25x25, 44 total codewords)
  { version: 2, ecLevelBits: 0b00, totalDataCodewords: 28, ecCodewordsPerBlock: 16, numBlocks: 1, alignCoords: [6, 18] },
  // Version 3 (29x29, 70 total codewords)
  { version: 3, ecLevelBits: 0b00, totalDataCodewords: 44, ecCodewordsPerBlock: 26, numBlocks: 1, alignCoords: [6, 22] },
  // Version 4 (33x33, 100 total codewords)
  { version: 4, ecLevelBits: 0b00, totalDataCodewords: 64, ecCodewordsPerBlock: 18, numBlocks: 2, alignCoords: [6, 26] },
  // Version 5 (37x37, 134 total codewords)
  { version: 5, ecLevelBits: 0b00, totalDataCodewords: 86, ecCodewordsPerBlock: 24, numBlocks: 2, alignCoords: [6, 30] },
  // Version 6 Level M (41x41, 172 total codewords, max 106 bytes)
  { version: 6, ecLevelBits: 0b00, totalDataCodewords: 108, ecCodewordsPerBlock: 16, numBlocks: 4, alignCoords: [6, 34] },
  // Version 6 Level L fallback (41x41, 172 total codewords, max 134 bytes)
  { version: 6, ecLevelBits: 0b01, totalDataCodewords: 136, ecCodewordsPerBlock: 18, numBlocks: 2, alignCoords: [6, 34] },
];

// GF(256) lookup tables with primitive polynomial 0x11d (x^8 + x^4 + x^3 + x^2 + 1)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) {
      x ^= 0x11d;
    }
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function getGeneratorPolynomial(degree) {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function computeReedSolomon(dataBytes, ecCount) {
  const poly = getGeneratorPolynomial(ecCount);
  const rem = new Uint8Array(ecCount);
  for (let i = 0; i < dataBytes.length; i++) {
    const factor = dataBytes[i] ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecCount - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j++) {
        rem[j] ^= gfMul(poly[j + 1], factor);
      }
    }
  }
  return rem;
}

function selectSpec(byteLength) {
  // Byte mode in Versions 1..6 requires 4 bits mode + 8 bits count = 12 bits (1.5 bytes),
  // so max payload bytes = totalDataCodewords - 2
  for (const spec of VERSION_TABLE) {
    if (byteLength <= spec.totalDataCodewords - 2) {
      return spec;
    }
  }
  return VERSION_TABLE[VERSION_TABLE.length - 1];
}

function buildCodewords(utf8Bytes, spec) {
  const { totalDataCodewords, ecCodewordsPerBlock, numBlocks } = spec;
  const maxPayload = totalDataCodewords - 2;
  const payload = utf8Bytes.length > maxPayload ? utf8Bytes.slice(0, maxPayload) : utf8Bytes;

  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };

  // Byte mode indicator (0100) + 8-bit character count
  pushBits(0b0100, 4);
  pushBits(payload.length, 8);

  for (let i = 0; i < payload.length; i++) {
    pushBits(payload[i], 8);
  }

  // Terminator (up to 4 zeros)
  const maxDataBits = totalDataCodewords * 8;
  const terminatorLen = Math.min(4, maxDataBits - bits.length);
  pushBits(0, terminatorLen);

  // Pad to byte boundary
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  // Convert bits to data codewords
  const dataCodewords = new Uint8Array(totalDataCodewords);
  const currentBytes = bits.length / 8;
  for (let i = 0; i < currentBytes; i++) {
    let b = 0;
    for (let j = 0; j < 8; j++) {
      b = (b << 1) | bits[i * 8 + j];
    }
    dataCodewords[i] = b;
  }

  // Pad remaining codewords with alternating 0xEC and 0x11
  const padBytes = [0xec, 0x11];
  for (let i = currentBytes; i < totalDataCodewords; i++) {
    dataCodewords[i] = padBytes[(i - currentBytes) % 2];
  }

  // Split into blocks and compute Reed-Solomon EC for each block
  const blockSize = totalDataCodewords / numBlocks;
  const dataBlocks = [];
  const ecBlocks = [];

  for (let b = 0; b < numBlocks; b++) {
    const block = dataCodewords.slice(b * blockSize, (b + 1) * blockSize);
    dataBlocks.push(block);
    ecBlocks.push(computeReedSolomon(block, ecCodewordsPerBlock));
  }

  // Interleave data codewords followed by EC codewords
  const interleaved = [];
  for (let i = 0; i < blockSize; i++) {
    for (let b = 0; b < numBlocks; b++) {
      interleaved.push(dataBlocks[b][i]);
    }
  }
  for (let i = 0; i < ecCodewordsPerBlock; i++) {
    for (let b = 0; b < numBlocks; b++) {
      interleaved.push(ecBlocks[b][i]);
    }
  }

  return interleaved;
}

function createBaseMatrix(spec) {
  const size = 17 + 4 * spec.version;
  const matrix = Array.from({ length: size }, () => Array(size).fill(false));
  const isFunction = Array.from({ length: size }, () => Array(size).fill(false));

  const setFunctionModule = (r, c, dark) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      matrix[r][c] = Boolean(dark);
      isFunction[r][c] = true;
    }
  };

  // Finder patterns (7x7) + 1-module white separator
  const placeFinder = (topR, leftC) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = topR + dr;
        const c = leftC + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const isBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const isInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        const inPattern = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        setFunctionModule(r, c, inPattern && (isBorder || isInner));
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Alignment patterns (5x5)
  const coords = spec.alignCoords;
  for (let i = 0; i < coords.length; i++) {
    for (let j = 0; j < coords.length; j++) {
      // Skip corners that overlap finder patterns
      if (
        (i === 0 && j === 0) ||
        (i === 0 && j === coords.length - 1) ||
        (i === coords.length - 1 && j === 0)
      ) {
        continue;
      }
      const centerR = coords[i];
      const centerC = coords[j];
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const isDark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setFunctionModule(centerR + dr, centerC + dc, isDark);
        }
      }
    }
  }

  // Timing patterns (row 6 and col 6)
  for (let i = 8; i < size - 8; i++) {
    const dark = i % 2 === 0;
    if (!isFunction[6][i]) setFunctionModule(6, i, dark);
    if (!isFunction[i][6]) setFunctionModule(i, 6, dark);
  }

  // Dark module
  setFunctionModule(4 * spec.version + 9, 8, true);

  // Reserve Format Information slots
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      isFunction[8][i] = true;
      isFunction[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i++) {
    isFunction[8][size - 1 - i] = true;
    if (i < 7) {
      isFunction[size - 1 - i][8] = true;
    }
  }

  return { matrix, isFunction, size };
}

function placeDataBits(matrix, isFunction, size, codewords) {
  let bitIdx = 0;
  const totalBits = codewords.length * 8;

  let up = true;
  for (let rightCol = size - 1; rightCol >= 1; rightCol -= 2) {
    if (rightCol === 6) rightCol = 5; // Skip vertical timing pattern column
    for (let step = 0; step < size; step++) {
      const r = up ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = rightCol - dc;
        if (!isFunction[r][c]) {
          let dark = false;
          if (bitIdx < totalBits) {
            const byteVal = codewords[bitIdx >> 3];
            dark = ((byteVal >> (7 - (bitIdx & 7))) & 1) === 1;
            bitIdx++;
          }
          matrix[r][c] = dark;
        }
      }
    }
    up = !up;
  }
}

function isMasked(maskPattern, r, c) {
  switch (maskPattern) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default:
      return false;
  }
}

function placeFormatBits(matrix, size, ecLevelBits, maskPattern) {
  const data5 = (ecLevelBits << 3) | maskPattern;
  let rem = data5 << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) {
      rem ^= 0x537 << (i - 10);
    }
  }
  const formatBits = ((data5 << 10) | rem) ^ 0x5412;
  const getBit = (idx) => ((formatBits >> idx) & 1) === 1;

  // Top-left horizontal (row 8): bits 14..7
  const row8Cols = [0, 1, 2, 3, 4, 5, 7, 8];
  for (let i = 0; i < 8; i++) {
    matrix[8][row8Cols[i]] = getBit(14 - i);
  }
  // Top-left vertical (col 8): bits 6..0
  const col8Rows = [7, 5, 4, 3, 2, 1, 0];
  for (let i = 0; i < 7; i++) {
    matrix[col8Rows[i]][8] = getBit(6 - i);
  }

  // Bottom-left vertical (col 8): bits 14..8
  for (let i = 0; i < 7; i++) {
    matrix[size - 1 - i][8] = getBit(14 - i);
  }
  // Top-right horizontal (row 8): bits 7..0
  for (let i = 0; i < 8; i++) {
    matrix[8][size - 8 + i] = getBit(7 - i);
  }
}

function computePenalty(matrix, size) {
  let penalty = 0;

  // Rule 1: 5+ consecutive modules of same color in row/col
  for (let r = 0; r < size; r++) {
    let runLen = 1;
    for (let c = 1; c < size; c++) {
      if (matrix[r][c] === matrix[r][c - 1]) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  for (let c = 0; c < size; c++) {
    let runLen = 1;
    for (let r = 1; r < size; r++) {
      if (matrix[r][c] === matrix[r - 1][c]) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  // Rule 2: 2x2 blocks of same color
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = matrix[r][c];
      if (v === matrix[r][c + 1] && v === matrix[r + 1][c] && v === matrix[r + 1][c + 1]) {
        penalty += 3;
      }
    }
  }

  // Rule 4: Balance of dark/light modules
  let darkCount = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (matrix[r][c]) darkCount++;
    }
  }
  const total = size * size;
  const k = Math.floor(Math.abs(darkCount * 20 - total * 10) / total);
  penalty += k * 10;

  return penalty;
}

/**
 * Generates a 2D boolean matrix (matrix[row][col]) representing an ISO/IEC 18004 QR Code.
 * @param {string} text - Text or URL to encode
 * @returns {boolean[][]} 2D boolean array where true = dark module
 */
export function generateQrMatrix(text) {
  const normalized = String(text || 'https://guiaalacarta.cl');
  const utf8Bytes = Array.from(new TextEncoder().encode(normalized));
  const spec = selectSpec(utf8Bytes.length);
  const codewords = buildCodewords(utf8Bytes, spec);
  const { matrix: baseMatrix, isFunction, size } = createBaseMatrix(spec);

  placeDataBits(baseMatrix, isFunction, size, codewords);

  let bestMatrix = null;
  let bestPenalty = Infinity;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = baseMatrix.map((row, r) =>
      row.map((val, c) => (!isFunction[r][c] && isMasked(mask, r, c) ? !val : val))
    );
    placeFormatBits(candidate, size, spec.ecLevelBits, mask);
    const score = computePenalty(candidate, size);
    if (score < bestPenalty) {
      bestPenalty = score;
      bestMatrix = candidate;
    }
  }

  return bestMatrix;
}

/**
 * Builds a clean SVG markup string for the QR code.
 */
export function generateQrSvgString(
  text,
  { size = 160, margin = 2, darkColor = '#0A3B31', lightColor = '#ffffff' } = {}
) {
  const matrix = generateQrMatrix(text);
  const moduleCount = matrix.length;
  const viewBoxSize = moduleCount + margin * 2;

  const paths = [];
  for (let r = 0; r < moduleCount; r++) {
    for (let c = 0; c < moduleCount; c++) {
      if (matrix[r][c]) {
        paths.push(`M${c + margin},${r + margin}h1v1h-1z`);
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewBoxSize} ${viewBoxSize}" width="${size}" height="${size}" shape-rendering="crispEdges"><rect width="${viewBoxSize}" height="${viewBoxSize}" fill="${lightColor}" rx="1.5" ry="1.5"/><path d="${paths.join('')}" fill="${darkColor}"/></svg>`;
}

/**
 * Returns a data URL (data:image/svg+xml;utf8,...) suitable for <img src={...} /> and html2canvas.
 */
export function generateQrSvgDataUrl(
  text,
  { size = 160, margin = 2, darkColor = '#0A3B31', lightColor = '#ffffff' } = {}
) {
  const svgString = generateQrSvgString(text, { size, margin, darkColor, lightColor });
  return `data:image/svg+xml;utf8,${encodeURIComponent(svgString)}`;
}

/**
 * Rasterizes the QR matrix onto an in-memory HTMLCanvasElement (when available in browser)
 * and returns a crisp PNG DataURL for 100% html2canvas compatibility across iOS Safari & Chrome.
 * Falls back to SVG DataURL in non-DOM environments.
 */
export function generateQrCanvasDataUrl(
  text,
  { size = 220, margin = 2, darkColor = '#0A3B31', lightColor = '#ffffff' } = {}
) {
  if (typeof document === 'undefined') {
    return generateQrSvgDataUrl(text, { size, margin, darkColor, lightColor });
  }
  try {
    const matrix = generateQrMatrix(text);
    const moduleCount = matrix.length;
    const totalModules = moduleCount + margin * 2;
    const scale = Math.max(4, Math.ceil(size / totalModules));
    const canvasSize = totalModules * scale;

    const canvas = document.createElement('canvas');
    canvas.width = canvasSize;
    canvas.height = canvasSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return generateQrSvgDataUrl(text, { size, margin, darkColor, lightColor });
    }

    ctx.fillStyle = lightColor;
    ctx.fillRect(0, 0, canvasSize, canvasSize);

    ctx.fillStyle = darkColor;
    for (let r = 0; r < moduleCount; r++) {
      for (let c = 0; c < moduleCount; c++) {
        if (matrix[r][c]) {
          ctx.fillRect((c + margin) * scale, (r + margin) * scale, scale, scale);
        }
      }
    }

    return canvas.toDataURL('image/png');
  } catch {
    return generateQrSvgDataUrl(text, { size, margin, darkColor, lightColor });
  }
}

/**
 * React component that renders a crisp inline <svg> QR Code.
 */
export const QRCodeSVG = ({
  value,
  size = 76,
  margin = 2,
  fgColor = '#0A3B31',
  bgColor = '#ffffff',
  className = '',
  style = {},
}) => {
  const { matrix, viewBoxSize, pathData } = useMemo(() => {
    const mat = generateQrMatrix(value);
    const count = mat.length;
    const vbSize = count + margin * 2;
    const segments = [];
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (mat[r][c]) {
          segments.push(`M${c + margin},${r + margin}h1v1h-1z`);
        }
      }
    }
    return {
      matrix: mat,
      viewBoxSize: vbSize,
      pathData: segments.join(''),
    };
  }, [value, margin]);

  return React.createElement(
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox: `0 0 ${viewBoxSize} ${viewBoxSize}`,
      width: size,
      height: size,
      shapeRendering: 'crispEdges',
      className,
      style: { display: 'block', borderRadius: '8px', ...style },
      role: 'img',
      'aria-label': `Código QR de verificación (${matrix.length}x${matrix.length})`,
    },
    React.createElement('rect', {
      width: viewBoxSize,
      height: viewBoxSize,
      fill: bgColor,
      rx: '1.5',
      ry: '1.5',
    }),
    React.createElement('path', {
      d: pathData,
      fill: fgColor,
    })
  );
};

export default QRCodeSVG;
