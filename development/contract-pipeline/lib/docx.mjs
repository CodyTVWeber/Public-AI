import { parseBlocks } from "./markdown.mjs";
import { zip } from "./zip.mjs";

const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const REL_NS = "http://schemas.openxmlformats.org/package/2006/relationships";
const OFFICE_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const MAX_HEADING_LEVEL = 4;
const HEADING_SIZES = [32, 28, 26, 24];

const xmlEscape = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

export function markdownToDocx(markdown) {
  const body = parseBlocks(markdown).map(blockXml).join("");
  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${body}</w:body></w:document>`;
  return zip([
    ["[Content_Types].xml", contentTypes()],
    ["_rels/.rels", rels([["rId1", "officeDocument", "word/document.xml"]])],
    ["word/_rels/document.xml.rels", rels([["rId1", "styles", "styles.xml"]])],
    ["word/styles.xml", styles()],
    ["word/document.xml", document],
  ]);
}

function blockXml(block) {
  if (block.type === "heading") return paragraph(block.text, `Heading${Math.min(block.level, MAX_HEADING_LEVEL)}`);
  if (block.type === "paragraph") return paragraph(block.text);
  if (block.type === "list") return block.items.map((item, i) => paragraph((block.ordered ? `${i + 1}. ` : "\u2022 ") + item, "ListItem")).join("");
  return table(block.rows);
}

function paragraph(text, style) {
  const props = style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : "";
  return `<w:p>${props}${runs(text)}</w:p>`;
}

function runs(text) {
  return text.split(/(\*\*.+?\*\*|\*.+?\*)/).filter(Boolean).map(run).join("");
}

function run(part) {
  const bold = part.startsWith("**") && part.endsWith("**") && part.length > 4;
  const italic = !bold && part.startsWith("*") && part.endsWith("*") && part.length > 2;
  const text = bold ? part.slice(2, -2) : italic ? part.slice(1, -1) : part;
  const props = bold ? "<w:rPr><w:b/></w:rPr>" : italic ? "<w:rPr><w:i/></w:rPr>" : "";
  return `<w:r>${props}<w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r>`;
}

function table(rows) {
  const border = ["top", "left", "bottom", "right", "insideH", "insideV"].map((s) => `<w:${s} w:val="single" w:sz="4"/>`).join("");
  const cells = (row, head) => row.map((c) => `<w:tc><w:p>${runs(head ? `**${c}**` : c)}</w:p></w:tc>`).join("");
  const body = rows.map((row, i) => `<w:tr>${cells(row, i === 0)}</w:tr>`).join("");
  return `<w:tbl><w:tblPr><w:tblBorders>${border}</w:tblBorders></w:tblPr>${body}</w:tbl>`;
}

function styles() {
  const heading = (level, size) => `<w:style w:type="paragraph" w:styleId="Heading${level}"><w:name w:val="heading ${level}"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/></w:pPr><w:rPr><w:b/><w:sz w:val="${size}"/></w:rPr></w:style>`;
  const normal = '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:pPr><w:spacing w:after="120"/></w:pPr></w:style>';
  const item = '<w:style w:type="paragraph" w:styleId="ListItem"><w:name w:val="List Item"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:style>';
  const headings = HEADING_SIZES.map((size, i) => heading(i + 1, size)).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${NS}>${normal}${headings}${item}</w:styles>`;
}

function contentTypes() {
  const word = "application/vnd.openxmlformats-officedocument.wordprocessingml";
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    `<Override PartName="/word/document.xml" ContentType="${word}.document.main+xml"/>` +
    `<Override PartName="/word/styles.xml" ContentType="${word}.styles+xml"/></Types>`;
}

function rels(entries) {
  const items = entries.map(([id, type, target]) => `<Relationship Id="${id}" Type="${OFFICE_REL}/${type}" Target="${target}"/>`).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${REL_NS}">${items}</Relationships>`;
}
