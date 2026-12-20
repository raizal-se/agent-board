import type { PresentationDeck, PresentationMeta, Slide } from './slides';

const PPTX_MIME =
  'application/vnd.openxmlformats-officedocument.presentationml.presentation';

const encoder = new TextEncoder();

// ---------- Minimal standards-compliant ZIP writer (STORE, CRC-32) ----------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]!) & 0xff]! ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

interface ZipEntry {
  name: string;
  data: Uint8Array;
}

function buildZip(entries: ZipEntry[]): Uint8Array {
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const data = entry.data;
    const crc = crc32(data);
    const size = data.length;

    // Local file header (30 bytes + filename)
    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); // signature
    lv.setUint16(4, 20, true); // version needed (2.0)
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // compression: STORE
    lv.setUint16(10, 0, true); // mod time
    lv.setUint16(12, 0x5421, true); // mod date
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true); // extra length
    local.set(nameBytes, 30);

    localParts.push(local, data);

    // Central directory header (46 bytes + filename)
    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true); // signature
    cv.setUint16(4, 20, true); // version made by
    cv.setUint16(6, 20, true); // version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 flag
    cv.setUint16(10, 0, true); // STORE
    cv.setUint16(12, 0, true); // mod time
    cv.setUint16(14, 0x5421, true); // mod date
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true); // extra length
    cv.setUint16(32, 0, true); // comment length
    cv.setUint16(34, 0, true); // disk start
    cv.setUint16(36, 0, true); // internal attrs
    cv.setUint32(38, 0, true); // external attrs
    cv.setUint32(42, offset, true); // local header offset
    central.set(nameBytes, 46);

    centralParts.push(central);
    offset += local.length + data.length;
  }

  let centralSize = 0;
  for (const part of centralParts) centralSize += part.length;

  // End of Central Directory (22 bytes)
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const total = offset + centralSize + eocd.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of localParts) {
    out.set(p, pos);
    pos += p.length;
  }
  for (const p of centralParts) {
    out.set(p, pos);
    pos += p.length;
  }
  out.set(eocd, pos);
  return out;
}

// ---------- OOXML PresentationML templates (16:9 widescreen) ----------

function xmlEsc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    // Strip control chars illegal in XML 1.0
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
}

const SLIDE_W = 12192000; // 13.333 in
const SLIDE_H = 6858000; // 7.5 in

function contentTypesXml(slideCount: number): string {
  const overrides = Array.from(
    { length: slideCount },
    (_, i) =>
      `  <Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`,
  ).join('\n');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
${overrides}
</Types>`;
}

const ROOT_RELS_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`;

function corePropsXml(title: string): string {
  const iso = new Date().toISOString();
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>${xmlEsc(title)}</dc:title>
  <dc:creator>Agent Board</dc:creator>
  <dcterms:created xsi:type="dcterms:W3CDTF">${iso}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${iso}</dcterms:modified>
</cp:coreProperties>`;
}

function appPropsXml(slideCount: number): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">
  <Application>Agent Board</Application>
  <Slides>${slideCount}</Slides>
  <PresentationFormat>Widescreen</PresentationFormat>
</Properties>`;
}

function presentationXml(slideCount: number): string {
  const sldIds = Array.from(
    { length: slideCount },
    (_, i) => `    <p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`,
  ).join('\n');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst>
    <p:sldMasterId id="2147483648" r:id="rId1"/>
  </p:sldMasterIdLst>
  <p:sldIdLst>
${sldIds}
  </p:sldIdLst>
  <p:sldSz cx="${SLIDE_W}" cy="${SLIDE_H}"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`;
}

function presentationRelsXml(slideCount: number): string {
  const rels = Array.from(
    { length: slideCount },
    (_, i) =>
      `  <Relationship Id="rId${i + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`,
  ).join('\n');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
${rels}
</Relationships>`;
}

const SLIDE_MASTER_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg>
      <p:bgPr>
        <a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>
        <a:effectLst/>
      </p:bgPr>
    </p:bg>
    <p:spTree>
      <p:nvGrpSpPr>
        <p:cNvPr id="1" name=""/>
        <p:cNvGrpSpPr/>
        <p:nvPr/>
      </p:nvGrpSpPr>
      <p:grpSpPr>
        <a:xfrm>
          <a:off x="0" y="0"/><a:ext cx="0" cy="0"/>
          <a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/>
        </a:xfrm>
      </p:grpSpPr>
    </p:spTree>
  </p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst>
    <p:sldLayoutId id="2147483649" r:id="rId1"/>
  </p:sldLayoutIdLst>
</p:sldMaster>`;

const SLIDE_MASTER_RELS_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`;

const SLIDE_LAYOUT_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank" preserve="1">
  <p:cSld name="Blank">
    <p:spTree>
      <p:nvGrpSpPr>
        <p:cNvPr id="1" name=""/>
        <p:cNvGrpSpPr/>
        <p:nvPr/>
      </p:nvGrpSpPr>
      <p:grpSpPr>
        <a:xfrm>
          <a:off x="0" y="0"/><a:ext cx="0" cy="0"/>
          <a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/>
        </a:xfrm>
      </p:grpSpPr>
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sldLayout>`;

const SLIDE_LAYOUT_RELS_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`;

const THEME_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="AgentBoard">
  <a:themeElements>
    <a:clrScheme name="AgentBoard">
      <a:dk1><a:srgbClr val="20221F"/></a:dk1>
      <a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>
      <a:dk2><a:srgbClr val="5B615A"/></a:dk2>
      <a:lt2><a:srgbClr val="F7F8F5"/></a:lt2>
      <a:accent1><a:srgbClr val="185845"/></a:accent1>
      <a:accent2><a:srgbClr val="2F54C8"/></a:accent2>
      <a:accent3><a:srgbClr val="B4480D"/></a:accent3>
      <a:accent4><a:srgbClr val="0F6E5A"/></a:accent4>
      <a:accent5><a:srgbClr val="A11D34"/></a:accent5>
      <a:accent6><a:srgbClr val="3F4B5C"/></a:accent6>
      <a:hlink><a:srgbClr val="2F54C8"/></a:hlink>
      <a:folHlink><a:srgbClr val="1F3A99"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="AgentBoard">
      <a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>
      <a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="AgentBoard">
      <a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst>
      <a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst>
      <a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>
      <a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst>
    </a:fmtScheme>
  </a:themeElements>
</a:theme>`;

const SLIDE_RELS_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`;

function textBoxXml(opts: {
  id: number;
  name: string;
  x: number;
  y: number;
  cx: number;
  cy: number;
  paragraphs: string[];
}): string {
  return `      <p:sp>
        <p:nvSpPr>
          <p:cNvPr id="${opts.id}" name="${xmlEsc(opts.name)}"/>
          <p:cNvSpPr txBox="1"/>
          <p:nvPr/>
        </p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="${opts.x}" y="${opts.y}"/><a:ext cx="${opts.cx}" cy="${opts.cy}"/></a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
          <a:noFill/>
        </p:spPr>
        <p:txBody>
          <a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0"/>
          <a:lstStyle/>
${opts.paragraphs.join('\n')}
        </p:txBody>
      </p:sp>`;
}

function paragraphXml(
  text: string,
  opts: {
    sizePt: number;
    color: string;
    bold?: boolean;
    align?: 'l' | 'r';
    bullet?: boolean;
    spaceAfterPt?: number;
  },
): string {
  const sz = Math.round(opts.sizePt * 100);
  const b = opts.bold ? ' b="1"' : '';
  const algn = opts.align ? ` algn="${opts.align}"` : '';
  const marL = opts.bullet ? ' marL="285750" indent="-285750"' : '';
  const spcAft = opts.spaceAfterPt
    ? `<a:spcAft><a:spcPts val="${Math.round(opts.spaceAfterPt * 100)}"/></a:spcAft>`
    : '';
  const bu = opts.bullet ? '<a:buClr><a:srgbClr val="185845"/></a:buClr><a:buChar char="•"/>' : '';
  return `          <a:p>
            <a:pPr${algn}${marL}>${spcAft}${bu}</a:pPr>
            <a:r>
              <a:rPr lang="en-US" sz="${sz}"${b}><a:solidFill><a:srgbClr val="${opts.color}"/></a:solidFill></a:rPr>
              <a:t>${xmlEsc(text)}</a:t>
            </a:r>
          </a:p>`;
}

function rectShapeXml(opts: {
  id: number;
  name: string;
  x: number;
  y: number;
  cx: number;
  cy: number;
  fill: string;
}): string {
  return `      <p:sp>
        <p:nvSpPr>
          <p:cNvPr id="${opts.id}" name="${xmlEsc(opts.name)}"/>
          <p:cNvSpPr/>
          <p:nvPr/>
        </p:nvSpPr>
        <p:spPr>
          <a:xfrm><a:off x="${opts.x}" y="${opts.y}"/><a:ext cx="${opts.cx}" cy="${opts.cy}"/></a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
          <a:solidFill><a:srgbClr val="${opts.fill}"/></a:solidFill>
          <a:ln><a:noFill/></a:ln>
        </p:spPr>
      </p:sp>`;
}

function buildSlideXml(slide: Slide, meta: PresentationMeta, index: number, total: number): string {
  const marginX = 685800; // 0.75 in
  const contentW = SLIDE_W - marginX * 2;
  const shapes: string[] = [];
  let nextId = 2;

  // Top accent bar
  shapes.push(
    rectShapeXml({
      id: nextId++,
      name: 'Accent Bar',
      x: 0,
      y: 0,
      cx: SLIDE_W,
      cy: 73152, // 0.08 in
      fill: '185845',
    }),
  );

  // Kicker (top-left)
  if (slide.kicker) {
    shapes.push(
      textBoxXml({
        id: nextId++,
        name: 'Kicker',
        x: marginX,
        y: 365760,
        cx: Math.round(contentW * 0.7),
        cy: 274320,
        paragraphs: [
          paragraphXml(slide.kicker.toUpperCase(), {
            sizePt: 11,
            color: '185845',
            bold: true,
          }),
        ],
      }),
    );
  }

  // Status & open count (top-right, using only the 13 status words when present)
  const rightMeta = [
    slide.status ? slide.status : null,
    // The cover carries its open-question count in its status line instead.
    slide.kind === 'cover'
      ? null
      : `${slide.openCount} open question${slide.openCount === 1 ? '' : 's'}`,
  ]
    .filter(Boolean)
    .join(' · ');
  shapes.push(
    textBoxXml({
      id: nextId++,
      name: 'Slide Meta',
      x: marginX + Math.round(contentW * 0.65),
      y: 365760,
      cx: Math.round(contentW * 0.35),
      cy: 274320,
      paragraphs: [
        paragraphXml(rightMeta, {
          sizePt: 11,
          color: '5B615A',
          bold: true,
          align: 'r',
        }),
      ],
    }),
  );

  // Title
  shapes.push(
    textBoxXml({
      id: nextId++,
      name: 'Title',
      x: marginX,
      y: 685800,
      cx: contentW,
      cy: 731520,
      paragraphs: [
        paragraphXml(slide.title, {
          sizePt: slide.kind === 'cover' ? 32 : 26,
          color: '20221F',
          bold: true,
        }),
      ],
    }),
  );

  // Subtitle
  let bodyTop = 1463040;
  if (slide.subtitle) {
    shapes.push(
      textBoxXml({
        id: nextId++,
        name: 'Subtitle',
        x: marginX,
        y: 1371600,
        cx: contentW,
        cy: 411480,
        paragraphs: [
          paragraphXml(slide.subtitle, {
            sizePt: 14,
            color: '5B615A',
          }),
        ],
      }),
    );
    bodyTop = 1874520;
  }

  // Body prose + bullets
  const bodyParagraphs: string[] = [];
  if (slide.body) {
    bodyParagraphs.push(
      paragraphXml(slide.body, {
        sizePt: 16,
        color: '20221F',
        spaceAfterPt: 12,
      }),
    );
  }
  for (const bullet of slide.bullets) {
    bodyParagraphs.push(
      paragraphXml(bullet, {
        sizePt: 15,
        color: '20221F',
        bullet: true,
        spaceAfterPt: 8,
      }),
    );
  }
  if (bodyParagraphs.length > 0) {
    shapes.push(
      textBoxXml({
        id: nextId++,
        name: 'Body',
        x: marginX,
        y: bodyTop,
        cx: contentW,
        cy: 6035040 - bodyTop,
        paragraphs: bodyParagraphs,
      }),
    );
  }

  // Footer divider
  shapes.push(
    rectShapeXml({
      id: nextId++,
      name: 'Footer Line',
      x: marginX,
      y: 6172200,
      cx: contentW,
      cy: 12700,
      fill: 'E2E4DE',
    }),
  );

  // Footer left & right
  shapes.push(
    textBoxXml({
      id: nextId++,
      name: 'Footer Left',
      x: marginX,
      y: 6263640,
      cx: Math.round(contentW * 0.7),
      cy: 320040,
      paragraphs: [
        paragraphXml(`${meta.title} · Brief v${meta.briefVersion}`, {
          sizePt: 11,
          color: '5B615A',
        }),
      ],
    }),
  );
  shapes.push(
    textBoxXml({
      id: nextId++,
      name: 'Footer Right',
      x: marginX + Math.round(contentW * 0.7),
      y: 6263640,
      cx: Math.round(contentW * 0.3),
      cy: 320040,
      paragraphs: [
        paragraphXml(`Slide ${index + 1} / ${total}`, {
          sizePt: 11,
          color: '5B615A',
          align: 'r',
        }),
      ],
    }),
  );

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr>
        <p:cNvPr id="1" name=""/>
        <p:cNvGrpSpPr/>
        <p:nvPr/>
      </p:nvGrpSpPr>
      <p:grpSpPr>
        <a:xfrm>
          <a:off x="0" y="0"/><a:ext cx="0" cy="0"/>
          <a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/>
        </a:xfrm>
      </p:grpSpPr>
${shapes.join('\n')}
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>`;
}

/** Build a real, standards-compliant .pptx archive (Uint8Array) from the generated slides. */
export function buildPptxBytes(deck: PresentationDeck): Uint8Array {
  const slides = deck.slides;
  const entries: ZipEntry[] = [
    { name: '[Content_Types].xml', data: encoder.encode(contentTypesXml(slides.length)) },
    { name: '_rels/.rels', data: encoder.encode(ROOT_RELS_XML) },
    { name: 'docProps/core.xml', data: encoder.encode(corePropsXml(deck.meta.title)) },
    { name: 'docProps/app.xml', data: encoder.encode(appPropsXml(slides.length)) },
    { name: 'ppt/presentation.xml', data: encoder.encode(presentationXml(slides.length)) },
    {
      name: 'ppt/_rels/presentation.xml.rels',
      data: encoder.encode(presentationRelsXml(slides.length)),
    },
    { name: 'ppt/slideMasters/slideMaster1.xml', data: encoder.encode(SLIDE_MASTER_XML) },
    {
      name: 'ppt/slideMasters/_rels/slideMaster1.xml.rels',
      data: encoder.encode(SLIDE_MASTER_RELS_XML),
    },
    { name: 'ppt/slideLayouts/slideLayout1.xml', data: encoder.encode(SLIDE_LAYOUT_XML) },
    {
      name: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
      data: encoder.encode(SLIDE_LAYOUT_RELS_XML),
    },
    { name: 'ppt/theme/theme1.xml', data: encoder.encode(THEME_XML) },
  ];

  slides.forEach((slide, idx) => {
    const num = idx + 1;
    entries.push({
      name: `ppt/slides/slide${num}.xml`,
      data: encoder.encode(buildSlideXml(slide, deck.meta, idx, slides.length)),
    });
    entries.push({
      name: `ppt/slides/_rels/slide${num}.xml.rels`,
      data: encoder.encode(SLIDE_RELS_XML),
    });
  });

  return buildZip(entries);
}

export function buildPptxBlob(deck: PresentationDeck): Blob {
  const bytes = buildPptxBytes(deck);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: PPTX_MIME });
}

export function pptxFilename(meta: PresentationMeta): string {
  const slug = meta.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${slug || 'brief'}-v${meta.briefVersion || 1}.pptx`;
}

/** Generate and download a real .pptx file in the browser. Returns the filename. */
export function downloadPptx(deck: PresentationDeck): string {
  const filename = pptxFilename(deck.meta);
  const blob = buildPptxBlob(deck);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
