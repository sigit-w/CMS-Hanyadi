import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { config } from './config.js';

const PDF_FONT = 'F1';
const PDF_PAGE_WIDTH = 595;
const PDF_PAGE_HEIGHT = 842;
const PDF_MARGIN = 48;
const PDF_FONT_SIZE = 10;
const PDF_LEADING = 14;
const PDF_MAX_CHARS = 88;
const PDF_INDENT = 3;
const PDF_LINES_PER_PAGE = Math.floor((PDF_PAGE_HEIGHT - 2 * PDF_MARGIN) / PDF_LEADING);
const PDF_CONTENT_WIDTH = PDF_PAGE_WIDTH - 2 * PDF_MARGIN;
const PDF_IMAGE_MAX_HEIGHT = PDF_LEADING * 16;

const HELVETICA_WIDTHS = new Uint16Array(128);
HELVETICA_WIDTHS.fill(556);
for (let code = 32; code < 127; code += 1) HELVETICA_WIDTHS[code] = 556;
for (const [characters, width] of [
  [' ', 278], ['!', 278], ['"', 355], ['#', 556], ['$', 556], ['%', 889], ['&', 667],
  ["'", 191], ['(', 333], [')', 333], ['*', 389], ['+', 584], [',', 278], ['-', 333],
  ['.', 278], ['/', 278], [':', 278], [';', 278], ['<', 584], ['=', 584], ['>', 584],
  ['?', 556], ['@', 1015], ['A', 667], ['B', 667], ['C', 722], ['D', 722], ['E', 667],
  ['F', 611], ['G', 778], ['H', 722], ['I', 278], ['J', 500], ['K', 667], ['L', 556],
  ['M', 833], ['N', 722], ['O', 778], ['P', 667], ['Q', 778], ['R', 722], ['S', 667],
  ['T', 611], ['U', 722], ['V', 667], ['W', 944], ['X', 667], ['Y', 667], ['Z', 611],
  ['[', 278], ['\\', 278], [']', 278], ['^', 469], ['_', 556], ['`', 333], ['a', 556],
  ['b', 556], ['c', 500], ['d', 556], ['e', 556], ['f', 278], ['g', 556], ['h', 556],
  ['i', 222], ['j', 222], ['k', 500], ['l', 222], ['m', 833], ['n', 556], ['o', 556],
  ['p', 556], ['q', 556], ['r', 333], ['s', 500], ['t', 278], ['u', 556], ['v', 500],
  ['w', 722], ['x', 500], ['y', 500], ['z', 500], ['{', 334], ['|', 260], ['}', 334], ['~', 584]
]) {
  HELVETICA_WIDTHS[characters.charCodeAt(0)] = width;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[index] = value >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function latin1(text) {
  return String(text ?? '')
    .replace(/[^\x20-\x7e]/g, (character) => {
      const code = character.codePointAt(0);
      return code < 256 ? String.fromCharCode(code) : '?';
    });
}

function pdfEscape(text) {
  return latin1(text)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text, maxChars = PDF_MAX_CHARS) {
  const source = latin1(text).replace(/\s+/g, ' ').trim();
  if (!source) return ['-'];
  const width = Math.max(12, Math.floor(maxChars));
  const words = source.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if (word.length > width) {
      if (line) lines.push(line);
      line = '';
      for (let index = 0; index < word.length; index += width) {
        lines.push(word.slice(index, index + width));
      }
      continue;
    }
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length <= width) {
      line = candidate;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : ['-'];
}

function textLine(text, justify = false) {
  return { type: 'text', text: latin1(text), justify };
}

function measureTextWidth(text) {
  let units = 0;
  for (const character of text) units += HELVETICA_WIDTHS[character.charCodeAt(0)] ?? 556;
  return units / 1000 * PDF_FONT_SIZE;
}

function justifiedCommand(text) {
  const match = /^( *)(.+)$/.exec(text);
  if (!match) return null;
  const [, prefix, body] = match;
  const words = body.split(' ').filter(Boolean);
  if (words.length < 2) return null;
  const extra = PDF_CONTENT_WIDTH - measureTextWidth(text);
  if (extra <= 1) return null;
  const gaps = words.length - 1;
  const totalUnits = Math.round(-extra / PDF_FONT_SIZE * 1000);
  const base = Math.trunc(totalUnits / gaps);
  const adjustments = Array.from({ length: gaps }, (_, index) =>
    index === gaps - 1 ? totalUnits - base * (gaps - 1) : base);
  const parts = [];
  for (let index = 0; index < words.length; index += 1) {
    const token = `${index === 0 ? prefix : ''}${words[index]}${index < gaps ? ' ' : ''}`;
    parts.push(`(${pdfEscape(token)})`);
    if (index < gaps) parts.push(String(adjustments[index]));
  }
  return `[${parts.join(' ')}] TJ`;
}

function pushLines(lines, text, options = {}) {
  const { indent = 0, justify = true } = options;
  const prefix = ' '.repeat(indent);
  const wrapped = wrapText(text, PDF_MAX_CHARS - indent);
  for (let index = 0; index < wrapped.length; index += 1) {
    lines.push(textLine(`${prefix}${wrapped[index]}`, justify && index < wrapped.length - 1));
  }
}

function normalizePdfLines(linesInput) {
  return linesInput.flatMap((entry) => {
    if (entry && entry.type === 'image') return [entry];
    if (entry && entry.type === 'text') return [entry];
    const source = latin1(entry);
    if (!source.trim()) return [textLine('', false)];
    const indent = source.length - source.trimStart().length;
    const wrapped = [];
    pushLines(wrapped, source, { indent });
    return wrapped;
  });
}

function lineCost(entry) {
  if (entry.type !== 'image') return 1;
  return Math.max(2, Math.min(PDF_LINES_PER_PAGE, Math.ceil(entry.displayHeight / PDF_LEADING)));
}

function paginateLines(entries) {
  if (entries.length === 0) return [[textLine('', false)]];
  const pages = [];
  let page = [];
  let used = 0;
  for (const entry of entries) {
    const cost = lineCost(entry);
    if (page.length > 0 && used + cost > PDF_LINES_PER_PAGE) {
      while (page.length > 1 && page[page.length - 1].text === '') page.pop();
      while (pages.length > 0 && page[0].text === '') page.shift();
      pages.push(page);
      page = [];
      used = 0;
    }
    page.push(entry);
    used += cost;
  }
  while (page.length > 1 && page[page.length - 1].text === '') page.pop();
  while (pages.length > 0 && page[0].text === '') page.shift();
  pages.push(page);
  return pages;
}

function parsePng(data) {
  const signature = Buffer.from([137, 78, 71, 13, 10, 26, 10, 31]);
  if (data.length < 8 || !data.subarray(0, 8).equals(signature)) return null;
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  let palette = null;
  let transparency = null;
  const idat = [];
  while (offset + 12 <= data.length) {
    const length = data.readUInt32BE(offset);
    if (offset + 12 + length > data.length) return null;
    const type = data.toString('latin1', offset + 4, offset + 8);
    const chunk = data.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = chunk.readUInt32BE(0);
      height = chunk.readUInt32BE(4);
      bitDepth = chunk[8];
      colorType = chunk[9];
      interlace = chunk[12];
    } else if (type === 'PLTE') {
      palette = chunk;
    } else if (type === 'tRNS') {
      transparency = chunk;
    } else if (type === 'IDAT') {
      idat.push(chunk);
    } else if (type === 'IEND') {
      break;
    }
    offset += 12 + length;
  }
  const channelsByType = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
  const channels = channelsByType[colorType];
  if (!width || !height || bitDepth !== 8 || !channels || interlace !== 0 || idat.length === 0) return null;
  if (colorType === 3 && (!palette || palette.length < 3)) return null;
  let inflated;
  try {
    inflated = zlib.inflateSync(Buffer.concat(idat));
  } catch {
    return null;
  }
  const stride = width * channels;
  if (inflated.length < height * (stride + 1)) return null;
  const reconstructed = Buffer.alloc(height * stride);
  let previous = Buffer.alloc(stride);
  let sourceOffset = 0;
  for (let rowIndex = 0; rowIndex < height; rowIndex += 1) {
    const filter = inflated[sourceOffset];
    sourceOffset += 1;
    const row = Buffer.alloc(stride);
    for (let column = 0; column < stride; column += 1) {
      const left = column >= channels ? row[column - channels] : 0;
      const up = previous[column];
      const upLeft = column >= channels ? previous[column - channels] : 0;
      let value = inflated[sourceOffset + column];
      if (filter === 1) value += left;
      else if (filter === 2) value += up;
      else if (filter === 3) value += Math.floor((left + up) / 2);
      else if (filter === 4) {
        const prediction = left + up - upLeft;
        const distanceLeft = Math.abs(prediction - left);
        const distanceUp = Math.abs(prediction - up);
        const distanceUpLeft = Math.abs(prediction - upLeft);
        value += distanceLeft <= distanceUp && distanceLeft <= distanceUpLeft
          ? left
          : distanceUp <= distanceUpLeft ? up : upLeft;
      } else if (filter !== 0) {
        return null;
      }
      row[column] = value & 0xff;
    }
    row.copy(reconstructed, rowIndex * stride);
    previous = row;
    sourceOffset += stride;
  }
  const pixelCount = width * height;
  const rgb = Buffer.alloc(pixelCount * 3);
  const alpha = Buffer.alloc(pixelCount);
  let hasAlpha = false;
  for (let pixel = 0; pixel < pixelCount; pixel += 1) {
    const source = pixel * channels;
    const target = pixel * 3;
    let red = 0;
    let green = 0;
    let blue = 0;
    let opacity = 255;
    if (colorType === 0) {
      red = green = blue = reconstructed[source];
      if (transparency && transparency.length >= 2 && transparency.readUInt16BE(0) === red) opacity = 0;
    } else if (colorType === 2) {
      red = reconstructed[source];
      green = reconstructed[source + 1];
      blue = reconstructed[source + 2];
      if (transparency && transparency.length >= 6
        && transparency.readUInt16BE(0) === red
        && transparency.readUInt16BE(2) === green
        && transparency.readUInt16BE(4) === blue) opacity = 0;
    } else if (colorType === 3) {
      const index = reconstructed[source];
      const paletteOffset = index * 3;
      red = palette[paletteOffset];
      green = palette[paletteOffset + 1];
      blue = palette[paletteOffset + 2];
      opacity = transparency && index < transparency.length ? transparency[index] : 255;
    } else if (colorType === 4) {
      red = green = blue = reconstructed[source];
      opacity = reconstructed[source + 1];
    } else {
      red = reconstructed[source];
      green = reconstructed[source + 1];
      blue = reconstructed[source + 2];
      opacity = reconstructed[source + 3];
    }
    rgb[target] = red;
    rgb[target + 1] = green;
    rgb[target + 2] = blue;
    alpha[pixel] = opacity;
    if (opacity < 255) hasAlpha = true;
  }
  return {
    width,
    height,
    data: zlib.deflateSync(rgb),
    filter: 'FlateDecode',
    colorSpace: 'DeviceRGB',
    bits: 8,
    smask: hasAlpha ? { data: zlib.deflateSync(alpha), filter: 'FlateDecode', bits: 8 } : null
  };
}

function parseJpeg(data) {
  if (data.length < 4 || data[0] !== 0xff || data[1] !== 0xd8) return null;
  const sofMarkers = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
  let offset = 2;
  while (offset + 3 < data.length) {
    while (offset < data.length && data[offset] === 0xff) offset += 1;
    const marker = data[offset];
    offset += 1;
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (marker === 0xd9 || marker === 0xda) break;
    if (offset + 2 > data.length) return null;
    const length = data.readUInt16BE(offset);
    if (length < 2) return null;
    if (sofMarkers.has(marker)) {
      const height = data.readUInt16BE(offset + 3);
      const width = data.readUInt16BE(offset + 5);
      const components = data[offset + 7];
      if (!width || !height || ![1, 3, 4].includes(components)) return null;
      return {
        width,
        height,
        data,
        filter: 'DCTDecode',
        colorSpace: components === 1 ? 'DeviceGray' : components === 4 ? 'DeviceCMYK' : 'DeviceRGB',
        bits: 8,
        smask: null
      };
    }
    offset += length;
  }
  return null;
}

function buildImageEntry(data) {
  const parsed = parsePng(data) ?? parseJpeg(data);
  if (!parsed) return null;
  const maxWidth = PDF_CONTENT_WIDTH - 8;
  const scale = Math.min(maxWidth / parsed.width, PDF_IMAGE_MAX_HEIGHT / parsed.height);
  const finalScale = parsed.width * scale < 96 && parsed.height * scale < 64
    ? Math.min(96 / parsed.width, 64 / parsed.height, scale * 4)
    : scale;
  return {
    ...parsed,
    displayWidth: Math.max(1, parsed.width * finalScale),
    displayHeight: Math.max(1, parsed.height * finalScale)
  };
}

function uploadFilename(imageUrl) {
  const match = /\/api\/v1\/uploads\/([^/?#]+)/.exec(String(imageUrl ?? ''));
  if (!match) return null;
  let name;
  try {
    name = path.basename(decodeURIComponent(match[1]));
  } catch {
    return null;
  }
  return /^[A-Za-z0-9._-]+$/.test(name) && name !== '..' ? name : null;
}

export async function loadQuestionImages(questions) {
  const images = new Map();
  for (const question of questions) {
    const filename = uploadFilename(question.image_url);
    if (!filename) continue;
    try {
      const data = await fs.readFile(path.join(config.uploadDir, filename));
      const entry = buildImageEntry(data);
      if (entry) images.set(Number(question.id), { ...entry, key: filename });
    } catch {
      continue;
    }
  }
  return images;
}

function pdfNumber(value) {
  return Number(value.toFixed(2));
}

function renderPageContent(entries) {
  const xobjects = [];
  const namesByEntry = new Map();
  for (const entry of entries) {
    if (entry.type !== 'image' || namesByEntry.has(entry)) continue;
    const name = `Im${xobjects.length}`;
    namesByEntry.set(entry, name);
    xobjects.push({ name, entry });
  }
  const commands = [];
  let y = PDF_PAGE_HEIGHT - PDF_MARGIN;
  let textOpen = false;
  const startText = () => {
    commands.push(
      'BT',
      `/${PDF_FONT} ${PDF_FONT_SIZE} Tf`,
      `${PDF_LEADING} TL`,
      `${PDF_MARGIN} ${pdfNumber(y)} Td`
    );
    textOpen = true;
  };
  for (const entry of entries) {
    if (entry.type === 'text') {
      if (!textOpen) startText();
      const justified = entry.justify ? justifiedCommand(entry.text) : null;
      commands.push(justified ?? `(${pdfEscape(entry.text)}) Tj`, 'T*');
      y -= PDF_LEADING;
      continue;
    }
    if (textOpen) {
      commands.push('ET');
      textOpen = false;
    }
    const x = (PDF_PAGE_WIDTH - entry.displayWidth) / 2;
    commands.push(
      'q',
      `${pdfNumber(entry.displayWidth)} 0 0 ${pdfNumber(entry.displayHeight)} ${pdfNumber(x)} ${pdfNumber(y - entry.displayHeight)} cm`,
      `/${namesByEntry.get(entry)} Do`,
      'Q'
    );
    y -= entry.displayHeight + PDF_LEADING;
  }
  if (textOpen) commands.push('ET');
  return { content: Buffer.from(commands.join('\n'), 'latin1'), xobjects };
}

function buildPdf(linesInput) {
  const entries = normalizePdfLines(linesInput);
  const pages = paginateLines(entries);
  const pageCount = pages.length;
  const pageIds = [];
  const contentIds = [];
  let nextId = 4;
  for (let index = 0; index < pageCount; index += 1) {
    pageIds.push(nextId);
    contentIds.push(nextId + 1);
    nextId += 2;
  }
  const renderedPages = pages.map(renderPageContent);
  const imageObjects = new Map();
  for (const rendered of renderedPages) {
    for (const xobject of rendered.xobjects) {
      const key = xobject.entry.key ?? xobject.entry;
      if (!imageObjects.has(key)) {
        const id = nextId;
        nextId += 1;
        const smaskId = xobject.entry.smask ? nextId : null;
        if (smaskId) nextId += 1;
        imageObjects.set(key, { ...xobject.entry, id, smaskId });
      }
      xobject.id = imageObjects.get(key).id;
    }
  }
  const objects = new Map();
  objects.set(1, Buffer.from('<< /Type /Catalog /Pages 2 0 R >>', 'latin1'));
  objects.set(2, Buffer.from(
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageCount} >>`,
    'latin1'
  ));
  objects.set(3, Buffer.from(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    'latin1'
  ));
  for (let index = 0; index < pageCount; index += 1) {
    const rendered = renderedPages[index];
    const xobjectResources = rendered.xobjects
      .map(({ name, id }) => `/${name} ${id} 0 R`)
      .join(' ');
    const resources = `/Font << /${PDF_FONT} 3 0 R >>`
      + (xobjectResources ? ` /XObject << ${xobjectResources} >>` : '');
    objects.set(pageIds[index], Buffer.from(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PDF_PAGE_WIDTH} ${PDF_PAGE_HEIGHT}] `
      + `/Resources << ${resources} >> /Contents ${contentIds[index]} 0 R >>`,
      'latin1'
    ));
    objects.set(contentIds[index], Buffer.concat([
      Buffer.from(`<< /Length ${rendered.content.length} >>\nstream\n`, 'latin1'),
      rendered.content,
      Buffer.from('\nendstream', 'latin1')
    ]));
  }
  for (const image of imageObjects.values()) {
    const decode = image.colorSpace === 'DeviceCMYK'
      ? ' /Decode [1 0 1 0 1 0 1 0]'
      : '';
    const smask = image.smaskId ? ` /SMask ${image.smaskId} 0 R` : '';
    objects.set(image.id, Buffer.concat([
      Buffer.from(
        `<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} `
        + `/ColorSpace /${image.colorSpace} /BitsPerComponent ${image.bits} `
        + `/Filter /${image.filter} /Length ${image.data.length}${smask}${decode} >>\nstream\n`,
        'latin1'
      ),
      image.data,
      Buffer.from('\nendstream', 'latin1')
    ]));
    if (image.smaskId) {
      objects.set(image.smaskId, Buffer.concat([
        Buffer.from(
          `<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} `
          + `/ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /${image.smask.filter} `
          + `/Length ${image.smask.data.length} >>\nstream\n`,
          'latin1'
        ),
        image.smask.data,
        Buffer.from('\nendstream', 'latin1')
      ]));
    }
  }
  const parts = [Buffer.from('%PDF-1.4\n', 'latin1')];
  let length = parts[0].length;
  const offsets = new Map();
  for (let number = 1; number < nextId; number += 1) {
    offsets.set(number, length);
    const prefix = Buffer.from(`${number} 0 obj\n`, 'latin1');
    const suffix = Buffer.from('\nendobj\n', 'latin1');
    parts.push(prefix, objects.get(number), suffix);
    length += prefix.length + objects.get(number).length + suffix.length;
  }
  const xrefOffset = length;
  let xref = `xref\n0 ${nextId}\n0000000000 65535 f \n`;
  for (let number = 1; number < nextId; number += 1) {
    xref += `${String(offsets.get(number)).padStart(10, '0')} 00000 n \n`;
  }
  xref += `trailer\n<< /Size ${nextId} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  parts.push(Buffer.from(xref, 'latin1'));
  return Buffer.concat(parts);
}

function dosDateTime(date = new Date()) {
  const jakarta = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return {
    time: (jakarta.getUTCHours() << 11) | (jakarta.getUTCMinutes() << 5) | (jakarta.getUTCSeconds() >> 1),
    date: ((jakarta.getUTCFullYear() - 1980) << 9) | ((jakarta.getUTCMonth() + 1) << 5) | jakarta.getUTCDate()
  };
}

function safeFileName(value) {
  return latin1(String(value ?? 'soal'))
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'soal';
}

function buildZip(entries) {
  const { time, date } = dosDateTime();
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'latin1');
    const data = entry.data;
    const checksum = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(date, 12);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, name, data);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(time, 12);
    central.writeUInt16LE(date, 14);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, name);
    offset += local.length + name.length + data.length;
  }
  const centralSize = centrals.reduce((total, part) => total + part.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);
  return Buffer.concat([...locals, ...centrals, end]);
}

function sheetHeader(sheet, mapel) {
  const lines = [];
  pushLines(lines, `Nama lembar soal: ${sheet?.name || '-'}`);
  pushLines(lines, `Kode lembar soal: ${sheet?.code || '-'}`);
  pushLines(lines, `Mapel: ${mapel?.name || mapel?.code || '-'} (${mapel?.code || '-'})`);
  pushLines(lines, `Keterangan: ${sheet?.description || '-'}`);
  return lines;
}

function questionLines(question, includeKeys, options, answerKey, statements, correctKeys, images = new Map()) {
  const lines = [];
  if (question.stimulus) pushLines(lines, `Stimulus: ${question.stimulus}`);
  pushLines(lines, `Soal ${question.number}. [${question.question_type}] ${question.stem}`);
  const image = images.get(Number(question.id));
  if (image) lines.push({ type: 'image', ...image });
  else if (question.image_url) pushLines(lines, `Gambar: ${question.image_url}`);
  if (question.question_type === 'true_false') {
    for (const statement of statements) {
      pushLines(lines, `${statement.position}. ${statement.statement_text}`, { indent: PDF_INDENT });
      if (includeKeys) {
        pushLines(lines, `Kunci: ${statement.is_correct ? 'Benar' : 'Salah'}`, { indent: PDF_INDENT * 2 });
      }
    }
  } else {
    for (const option of options) {
      pushLines(lines, `${option.option_key}. ${option.content}`, { indent: PDF_INDENT });
    }
  }
  if (includeKeys) {
    const keys = correctKeys.length > 0
      ? correctKeys
      : [answerKey?.correct_option_key || answerKey?.answer_text || '-'];
    pushLines(lines, `Kunci jawaban: ${keys.join(', ')}`);
    if (answerKey?.explanation) pushLines(lines, `Pembahasan: ${answerKey.explanation}`);
    if (statements.some((statement) => statement.explanation)) {
      for (const statement of statements) {
        if (statement.explanation) {
          pushLines(lines, `Pembahasan pernyataan ${statement.position}: ${statement.explanation}`);
        }
      }
    }
  }
  return lines;
}

export async function buildQuestionsZip({ event, sessionData, includeKeys }) {
  const variant = includeKeys ? 'soal-dan-kunci' : 'soal';
  const images = await loadQuestionImages(sessionData.flatMap(({ questions }) => questions));
  const entries = sessionData.map(({ session, sheets, questions, optionsByQuestion, answerKeysByQuestion, statementsByQuestion }) => {
    const correctKeysByQuestion = new Map(
      [...optionsByQuestion.entries()].map(([questionId, opts]) => [
        questionId,
        opts.filter((option) => Boolean(option.is_correct)).map((option) => option.option_key)
      ])
    );
    const lines = [
      `HASIL EKSPOR SOAL TRYOUT: ${event.name}`,
      `Jadwal: ${event.starts_at} s.d. ${event.ends_at}`,
      `Sesi: ${session.name || '-'} (${session.slug || '-'})`,
      `Varian: ${includeKeys ? 'Soal dan Kunci Jawaban' : 'Soal Tanpa Kunci'}`,
      ''
    ];
    if (sheets.length === 0) {
      pushLines(lines, 'Nama lembar soal: -');
      pushLines(lines, 'Kode lembar soal: -');
      pushLines(lines, `Mapel: ${session.mapel_name || session.mapel_code || '-'}`);
      pushLines(lines, 'Keterangan: -');
    } else {
      for (const sheet of sheets) {
        lines.push(...sheetHeader(sheet, session));
        lines.push('');
      }
    }
    lines.push(`Jumlah soal: ${questions.length}`, '');
    for (const question of questions) {
      const correctKeys = correctKeysByQuestion.get(question.id) ?? [];
      lines.push(...questionLines(
        question,
        includeKeys,
        optionsByQuestion.get(question.id) ?? [],
        answerKeysByQuestion.get(question.id),
        statementsByQuestion.get(question.id) ?? [],
        correctKeys,
        images
      ));
      lines.push('');
    }
    const name = safeFileName(`${event.slug || event.name}-${session.slug || session.name}-${variant}.pdf`);
    return { name, data: buildPdf(lines) };
  });
  return buildZip(entries);
}

export function groupByQuestionId(rows) {
  const grouped = new Map();
  for (const row of rows) {
    const id = Number(row.question_id);
    if (!grouped.has(id)) grouped.set(id, []);
    grouped.get(id).push(row);
  }
  return grouped;
}

export async function loadSessionExportData(query, sessionIds) {
  const [sessions, sheetRows, questionRows, optionRows, keyRows, statementRows] = await Promise.all([
    query(
      `SELECT s.id, s.name, s.slug, s.mapel_id,
              m.code AS mapel_code, m.name AS mapel_name
       FROM tryout_sessions s
       LEFT JOIN mapels m ON m.id = s.mapel_id
       WHERE s.id = ANY($1::bigint[]) ORDER BY s.id`,
      [sessionIds]
    ),
    query(
      `SELECT tss.session_id, sh.id, sh.name, sh.code, sh.description
       FROM tryout_session_sheets tss
       JOIN question_sheets sh ON sh.id = tss.sheet_id
       WHERE tss.session_id = ANY($1::bigint[])
       ORDER BY tss.session_id, sh.code`,
      [sessionIds]
    ),
    query(
      `SELECT tq.session_id, tq.position, q.id, q.stem, q.image_url, q.question_type, q.stimulus
       FROM tryout_session_questions tq
       JOIN questions q ON q.id = tq.question_id
       WHERE tq.session_id = ANY($1::bigint[])
       ORDER BY tq.session_id, tq.position, q.id`,
      [sessionIds]
    ),
    query(
      `SELECT qo.question_id, qo.option_key, qo.content, qo.is_correct
       FROM question_options qo
       WHERE qo.question_id IN (
         SELECT tq.question_id FROM tryout_session_questions tq WHERE tq.session_id = ANY($1::bigint[])
       )
       ORDER BY qo.question_id, qo.position, qo.option_key`,
      [sessionIds]
    ),
    query(
      `SELECT ak.question_id, ak.answer_text, ak.explanation, qo.option_key AS correct_option_key
       FROM answer_keys ak
       LEFT JOIN question_options qo ON qo.id = ak.correct_option_id
       WHERE ak.question_id IN (
         SELECT tq.question_id FROM tryout_session_questions tq WHERE tq.session_id = ANY($1::bigint[])
       )`,
      [sessionIds]
    ),
    query(
      `SELECT question_id, position, statement_text, is_correct, explanation
       FROM question_statements
       WHERE question_id IN (
         SELECT tq.question_id FROM tryout_session_questions tq WHERE tq.session_id = ANY($1::bigint[])
       )
       ORDER BY question_id, position`,
      [sessionIds]
    )
  ]);

  const sheetsBySession = new Map();
  for (const row of sheetRows.rows) {
    const id = Number(row.session_id);
    if (!sheetsBySession.has(id)) sheetsBySession.set(id, []);
    sheetsBySession.get(id).push(row);
  }
  const optionsByQuestion = groupByQuestionId(optionRows.rows);
  const answerKeysByQuestion = new Map(
    keyRows.rows.map((row) => [Number(row.question_id), row])
  );
  const statementsByQuestion = groupByQuestionId(statementRows.rows);
  const questionsBySession = new Map();
  for (const row of questionRows.rows) {
    const id = Number(row.session_id);
    if (!questionsBySession.has(id)) questionsBySession.set(id, []);
    questionsBySession.get(id).push({
      ...row,
      id: Number(row.id),
      number: questionsBySession.get(id).length + 1
    });
  }
  return sessions.rows.map((session) => ({
    session: {
      ...session,
      id: Number(session.id),
      mapel_id: session.mapel_id === null ? null : Number(session.mapel_id)
    },
    sheets: sheetsBySession.get(Number(session.id)) ?? [],
    questions: questionsBySession.get(Number(session.id)) ?? [],
    optionsByQuestion,
    answerKeysByQuestion,
    statementsByQuestion
  }));
}

export function zipFilename(event, includeKeys) {
  return `${safeFileName(event.slug || event.name)}-${includeKeys ? 'soal-dan-kunci' : 'soal'}.zip`;
}

export function zipResponse(res, buffer, event, includeKeys) {
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${zipFilename(event, includeKeys)}"`
  );
  res.setHeader('Content-Length', String(buffer.length));
  return res.send(buffer);
}

export async function buildQuestionSheetPdf({ sheet, questions, optionsByQuestion, statementsByQuestion }) {
  const images = await loadQuestionImages(questions);
  const lines = [...sheetHeader(sheet, { code: sheet?.mapel_code, name: sheet?.mapel_name }), ''];
  for (const question of questions) {
    lines.push(...questionLines(
      question,
      false,
      optionsByQuestion.get(question.id) ?? [],
      null,
      statementsByQuestion.get(question.id) ?? [],
      [],
      images
    ));
    lines.push('');
  }
  return buildPdf(lines);
}

export function questionSheetPdfFilename(sheet) {
  return `${safeFileName(sheet?.slug ?? sheet?.code ?? sheet?.name ?? 'lembar-soal')}.pdf`;
}

export function questionSheetPdfResponse(res, buffer, sheet) {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${questionSheetPdfFilename(sheet)}"`);
  res.setHeader('Content-Length', String(buffer.length));
  return res.send(buffer);
}

export const exportHelpers = {
  buildPdf, buildZip, crc32, wrapText, pushLines, sheetHeader, questionLines,
  safeFileName, paginateLines, parsePng, parseJpeg, buildImageEntry,
  loadQuestionImages
};
