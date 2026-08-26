import { ASSETS, defsForRefs, symbolId } from './assets.js';
import { CC } from './comic-kit.js';
import { FORMAT_DIMENSIONS, PALETTES, panelRects } from './model.js';

const XML_ESCAPE = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
export function escapeXml(value = '') { return String(value).replace(/[&<>"']/g, (m) => XML_ESCAPE[m]); }

function wordsForLine(width, fontSize, weight = 1) {
  return Math.max(4, Math.floor((width / Math.max(fontSize, 1)) * 1.72 * weight));
}

export function wrapText(text, width, fontSize) {
  const maxChars = wordsForLine(width, fontSize);
  const paragraphs = String(text ?? '').split(/\n/);
  const lines = [];
  for (const paragraph of paragraphs) {
    if (!paragraph) { lines.push(''); continue; }
    const words = paragraph.split(/\s+/);
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (candidate.length <= maxChars || !line) line = candidate;
      else { lines.push(line); line = word; }
    }
    if (line) lines.push(line);
  }
  return lines.length ? lines : [''];
}

function textAnchor(align) {
  if (align === 'centre' || align === 'middle') return 'middle';
  if (align === 'right' || align === 'end') return 'end';
  return 'start';
}

function textStartX(layer) {
  if (layer.align === 'centre') return layer.x + (layer.width ?? 500) / 2;
  if (layer.align === 'right') return layer.x + (layer.width ?? 500);
  return layer.x;
}

function renderTextLines(layer) {
  const fontSize = layer.fontSize ?? 48;
  const width = layer.width ?? 500;
  const lineHeight = layer.lineHeight ?? Math.round(fontSize * 1.08);
  const lines = wrapText(layer.text, width, fontSize);
  const x = textStartX({ ...layer, width });
  const tspans = lines.map((line, index) => `<tspan x="${x}" dy="${index === 0 ? 0 : lineHeight}">${escapeXml(line)}</tspan>`).join('');
  return { tspans, lines, lineHeight, fontSize, width, height: Math.max(fontSize, lines.length * lineHeight) };
}

function layerColour(layer) {
  if (layer.ink === 'accent') return 'var(--accent)';
  if (layer.ink === 'green') return 'var(--green)';
  if (layer.ink === 'mustard') return 'var(--mustard)';
  if (layer.ink === 'white') return 'var(--white)';
  if (layer.ink === 'muted') return 'var(--muted)';
  if (layer.ink === 'paper') return 'var(--paper)';
  if (layer.ink === 'teal') return '#4A8B8C';
  return 'var(--ink)';
}

function paletteColour(role, palette) {
  if (!role) return palette.ink;
  if (role === 'accent') return palette.accent;
  if (role === 'green') return palette.green;
  if (role === 'mustard' || role === 'gold') return palette.mustard;
  if (role === 'white') return palette.white;
  if (role === 'muted') return palette.muted;
  if (role === 'paper') return palette.paper;
  if (role === 'teal') return '#4A8B8C';
  if (role === 'ink') return palette.ink;
  return role;
}

function v2TextStyle(layer) {
  if (layer.style === 'label') return { family: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace', weight: 700, italic: false, extra: 'letter-spacing:.11em;text-transform:uppercase' };
  if (layer.style === 'display') return { family: 'Georgia, Times New Roman, serif', weight: 700, italic: false, extra: 'letter-spacing:-.035em' };
  if (layer.style === 'plain') return { family: 'Georgia, Times New Roman, serif', weight: 400, italic: false, extra: '' };
  return { family: 'Georgia, Times New Roman, serif', weight: 400, italic: true, extra: '' };
}

function renderText(layer, assetSet) {
  const data = renderTextLines(layer);
  if (assetSet >= 2) {
    const s = v2TextStyle(layer);
    return `<g data-layer-id="${escapeXml(layer.id)}" data-layer-type="text" transform="rotate(${layer.rot ?? 0} ${layer.x} ${layer.y})" opacity="${layer.opacity ?? 1}">
      <text x="${layer.x}" y="${layer.y}" fill="${layerColour(layer)}" font-family="${s.family}" font-size="${data.fontSize}" font-weight="${s.weight}" font-style="${s.italic ? 'italic' : 'normal'}" text-anchor="${textAnchor(layer.align)}" style="${s.extra}">${data.tspans}</text>
    </g>`;
  }
  const style = layer.style === 'display' ? 'font-weight:900;letter-spacing:-.04em' : layer.style === 'label' ? 'font-weight:800;letter-spacing:.04em' : 'font-weight:800';
  return `<g data-layer-id="${escapeXml(layer.id)}" data-layer-type="text" transform="rotate(${layer.rot ?? 0} ${layer.x} ${layer.y})" opacity="${layer.opacity ?? 1}">
    <text x="${layer.x}" y="${layer.y}" fill="${layerColour(layer)}" font-family="Arial Rounded MT Bold, Trebuchet MS, Arial, sans-serif" font-size="${data.fontSize}" text-anchor="${textAnchor(layer.align)}" style="${style}">${data.tspans}</text>
  </g>`;
}

function shoutPolygon(x, y, w, h) {
  const pts = [[x,y+h*.18],[x+w*.12,y+h*.2],[x+w*.08,y],[x+w*.26,y+h*.16],[x+w*.36,y+h*.02],[x+w*.44,y+h*.18],[x+w*.58,y],[x+w*.63,y+h*.2],[x+w*.82,y+h*.08],[x+w*.78,y+h*.28],[x+w,y+h*.3],[x+w*.84,y+h*.48],[x+w*.98,y+h*.62],[x+w*.78,y+h*.68],[x+w*.86,y+h*.92],[x+w*.64,y+h*.8],[x+w*.56,y+h],[x+w*.45,y+h*.82],[x+w*.26,y+h*.98],[x+w*.22,y+h*.78],[x,y+h*.8],[x+w*.14,y+h*.58]];
  return pts.map((p) => p.join(',')).join(' ');
}

function renderLegacyBubble(layer, assetSet) {
  const padX = assetSet >= 2 ? 25 : 34;
  const padY = assetSet >= 2 ? 19 : 34;
  const fontSize = layer.fontSize ?? (assetSet >= 2 ? 30 : 42);
  const align = layer.align ?? (assetSet >= 2 ? 'centre' : 'left');
  const width = layer.width ?? (assetSet >= 2 ? 430 : 520);
  const textLayer = { ...layer, x: layer.x + padX, y: layer.y + padY + fontSize, width: Math.max(80, width - padX * 2), fontSize, align };
  const data = renderTextLines(textLayer);
  const height = Math.max(assetSet >= 2 ? 86 : 150, data.height + padY * 2 + 7);
  const tail = layer.tail ?? { x: layer.x + width * .5, y: layer.y + height + (assetSet >= 2 ? 55 : 90) };
  const sw = assetSet >= 2 ? 2.2 : 8;
  let shape = '';
  if (layer.kind === 'thought') {
    shape = `<rect x="${layer.x}" y="${layer.y}" width="${width}" height="${height}" rx="${assetSet>=2?22:72}" fill="var(--paper)" stroke="var(--ink)" stroke-width="${sw}"/><circle cx="${tail.x}" cy="${tail.y-22}" r="11" fill="var(--paper)" stroke="var(--ink)" stroke-width="${sw}"/>`;
  } else if (layer.kind === 'shout') {
    shape = `<polygon points="${shoutPolygon(layer.x,layer.y,width,height)}" fill="var(--paper)" stroke="var(--ink)" stroke-width="${sw}"/>`;
  } else {
    const baseX = Math.max(layer.x + 55, Math.min(layer.x + width - 55, tail.x));
    const baseY = layer.y + height;
    shape = `<path d="M${layer.x+20} ${layer.y} H${layer.x+width-20} Q${layer.x+width} ${layer.y} ${layer.x+width} ${layer.y+20} V${baseY-20} Q${layer.x+width} ${baseY} ${layer.x+width-20} ${baseY} H${baseX+22} L${tail.x} ${tail.y} L${baseX-8} ${baseY} H${layer.x+20} Q${layer.x} ${baseY} ${layer.x} ${baseY-20} V${layer.y+20} Q${layer.x} ${layer.y} ${layer.x+20} ${layer.y} Z" fill="var(--paper)" stroke="var(--ink)" stroke-width="${sw}"/>`;
  }
  return `<g data-layer-id="${escapeXml(layer.id)}" data-layer-type="bubble" opacity="${layer.opacity ?? 1}">${shape}<text x="${textLayer.x}" y="${textLayer.y}" fill="${layerColour(layer)}" font-family="Georgia, Times New Roman, serif" font-style="italic" font-size="${data.fontSize}" text-anchor="${textAnchor(textLayer.align)}">${data.tspans}</text></g>`;
}

function renderAsset(layer, assetSet) {
  const asset = ASSETS[layer.ref];
  if (!asset) return '';
  const scale = layer.scale ?? 2.5;
  const size = 100 * scale;
  const flip = layer.flipX ? `translate(${size} 0) scale(-1 1)` : '';
  return `<g data-layer-id="${escapeXml(layer.id)}" data-layer-type="asset" transform="translate(${layer.x} ${layer.y}) rotate(${layer.rot ?? 0} ${size/2} ${size/2})" opacity="${layer.opacity ?? 1}" style="color:${layerColour(layer)}"><g transform="${flip}"><use href="#${symbolId(layer.ref, assetSet)}" width="${size}" height="${size}" /></g></g>`;
}

function roleColour(role) {
  if (role === 'accent') return 'var(--accent)';
  if (role === 'green') return 'var(--green)';
  if (role === 'mustard') return 'var(--mustard)';
  if (role === 'white') return 'var(--white)';
  if (role === 'paper') return 'var(--paper)';
  if (role === 'muted') return 'var(--muted)';
  if (role === 'none') return 'none';
  return 'var(--ink)';
}

function renderShape(layer, assetSet) {
  const colour = layerColour(layer);
  const thin = assetSet >= 2;
  if (layer.kind === 'line') return `<line data-layer-id="${escapeXml(layer.id)}" x1="${layer.x}" y1="${layer.y}" x2="${layer.data?.x2 ?? layer.x+200}" y2="${layer.data?.y2 ?? layer.y}" stroke="${colour}" stroke-width="${layer.data?.width ?? (thin ? 2 : 8)}" stroke-linecap="round" ${layer.data?.dash ? `stroke-dasharray="${escapeXml(layer.data.dash)}"` : ''}/>`;
  if (layer.kind === 'box') return `<rect data-layer-id="${escapeXml(layer.id)}" x="${layer.x}" y="${layer.y}" width="${layer.data?.width ?? 250}" height="${layer.data?.height ?? 160}" rx="${layer.data?.radius ?? 0}" fill="${roleColour(layer.data?.fill ?? 'none')}" stroke="${colour}" stroke-width="${layer.data?.strokeWidth ?? (thin ? 2 : 8)}"/>`;
  return '';
}

const RENDER_SEMANTIC_TYPES = new Set(['figure','robot','bubble','desk','laptop','whiteboard','card','wasteland','hand','label']);

function semanticInput(layer, palette) {
  const part = { ...layer, kind: layer.type };
  delete part.id; delete part.type; delete part.x; delete part.y; delete part.rot; delete part.opacity; delete part.flipX; delete part.scale;
  if (layer.type === 'figure') part.shirt = paletteColour(layer.shirt ?? 'green', palette);
  if (layer.type === 'robot') part.color = paletteColour(layer.color ?? 'muted', palette);
  if (layer.type === 'label') part.color = paletteColour(layer.ink ?? 'ink', palette);
  if (layer.type === 'bubble') {
    part.lines = String(layer.text ?? '').split(/\n/);
    part.tail = layer.tail === 'none' ? 'none' : 'bottom';
  }
  return part;
}

function renderSemantic(layer, palette) {
  const part = semanticInput(layer, palette);
  const scale = Math.max(.05, Math.abs(layer.scale ?? 1));
  const sx = layer.flipX ? -scale : scale;
  const rot = layer.rot ?? 0;
  return `<g data-layer-id="${escapeXml(layer.id)}" data-layer-type="${escapeXml(layer.type)}" transform="translate(${layer.x} ${layer.y}) rotate(${rot}) scale(${sx} ${scale})" opacity="${layer.opacity ?? 1}">${CC.renderPart(part)}</g>`;
}

function renderLayer(layer, assetSet, palette) {
  if (assetSet >= 3 && RENDER_SEMANTIC_TYPES.has(layer.type)) return renderSemantic(layer, palette);
  if (layer.type === 'asset') return renderAsset(layer, assetSet);
  if (layer.type === 'text') return renderText(layer, assetSet);
  if (layer.type === 'bubble') return renderLegacyBubble(layer, assetSet);
  if (layer.type === 'shape') return renderShape(layer, assetSet);
  return '';
}

function refsFromStrip(strip) {
  const refs = [];
  for (const panel of strip.panels) {
    refs.push(panel.background);
    for (const layer of panel.layers) if (layer.type === 'asset') refs.push(layer.ref);
  }
  return refs;
}

function semanticBounds(layer) {
  const s = Math.max(.05, Math.abs(layer.scale ?? 1));
  if (layer.type === 'figure') return { x: layer.x-115*s, y: layer.y-58*s, width: 270*s, height: 330*s };
  if (layer.type === 'robot') return { x: layer.x-95*s, y: layer.y-75*s, width: 190*s, height: 290*s };
  if (layer.type === 'bubble') {
    const b = CC.bubble({ ...semanticInput(layer, PALETTES.cream), lines:String(layer.text??'').split(/\n/) });
    return { x: layer.x, y: layer.y, width: b.w*s, height: (b.h + (layer.tail==='none'?0:75))*s };
  }
  if (layer.type === 'desk') return { x: layer.x, y: layer.y-8*s, width:(layer.w??500)*s, height:((layer.groundY??80)+15)*s };
  if (layer.type === 'laptop') return { x: layer.x-85*s, y: layer.y-8*s, width:170*s, height:105*s };
  if (layer.type === 'whiteboard' || layer.type === 'card') return { x:layer.x, y:layer.y, width:(layer.w??500)*s, height:(layer.h??300)*s };
  if (layer.type === 'wasteland') return { x:layer.x, y:layer.y-260*s, width:(layer.w??900)*s, height:280*s };
  if (layer.type === 'label') {
    const lines=String(layer.text??'').split(/\n/); const fs=layer.size??20;
    const widths=lines.map(line=>CC.richWidth(line,fs,layer.font==='serif'?(layer.italic!==false):false,false,layer.font==='serif'?'Georgia, serif':'Courier New, monospace'));
    const w=Math.max(40,...widths)*s; const h=Math.max(fs,lines.length*fs*1.25)*s;
    const x=layer.align==='middle'?layer.x-w/2:layer.align==='end'?layer.x-w:layer.x;
    return {x,y:layer.y-fs*s,width:w,height:h+fs*s*.3};
  }
  return {x:layer.x,y:layer.y,width:180*s,height:120*s};
}

export function layerBounds(layer, assetSet = 3) {
  if (assetSet >= 3 && RENDER_SEMANTIC_TYPES.has(layer.type)) return semanticBounds(layer);
  if (layer.type === 'asset') { const size=100*(layer.scale??2.5); return {x:layer.x,y:layer.y,width:size,height:size}; }
  if (layer.type === 'text') { const data=renderTextLines(layer); return {x:layer.x,y:layer.y-data.fontSize,width:layer.width??500,height:data.height+data.fontSize*.3}; }
  if (layer.type === 'bubble') { const data=renderTextLines({...layer,width:(layer.width??430)-50}); return {x:layer.x,y:layer.y,width:layer.width??430,height:Math.max(86,data.height+50)}; }
  return {x:layer.x,y:layer.y,width:layer.data?.width??200,height:layer.data?.height??120};
}

function renderSelection(layer, assetSet) {
  if (!layer) return '';
  const b = layerBounds(layer, assetSet);
  return `<g data-selection-ui="true" pointer-events="none"><rect x="${b.x-10}" y="${b.y-10}" width="${b.width+20}" height="${b.height+20}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-dasharray="10 8" vector-effect="non-scaling-stroke"/><circle cx="${b.x+b.width+10}" cy="${b.y+b.height+10}" r="10" fill="var(--paper)" stroke="var(--accent)" stroke-width="3" vector-effect="non-scaling-stroke"/></g>`;
}

function renderPosterChrome(strip) {
  if (strip.assetSet < 2 || !strip.poster) return '';
  if (strip.assetSet >= 3) {
    const p=strip.poster;
    const issue=p.issue ?? `№ ${String(p.number??1).padStart(2,'0')} · ${String(p.title??'').toUpperCase()}`;
    const footer=p.footer ?? 'tomcw.xyz';
    const title=p.title ?? '';
    const caption=p.caption ?? '"Just f*cking AI it."';
    const rule=p.ruleY == null ? '' : `<line x1="100" y1="${p.ruleY}" x2="900" y2="${p.ruleY}" stroke="var(--ink)" stroke-width="1.25"/>`;
    return `<g data-poster-chrome="true" pointer-events="none" fill="var(--ink)">
      <text x="66.7" y="100" font-family="Courier New, ui-monospace, monospace" font-size="15" font-weight="700" letter-spacing="2.5">${escapeXml(issue)}</text>
      ${rule}
      <text x="500" y="${p.captionY ?? 866.7}" font-family="Georgia, Times New Roman, serif" font-size="33.3" text-anchor="middle">${CC.richTspans(caption,true,false)}</text>
      ${strip.credit ? `<text x="66.7" y="983.3" font-family="Courier New, ui-monospace, monospace" font-size="11.7" font-weight="700" letter-spacing="1.65">${escapeXml(footer)}</text>${title?`<text x="933.3" y="983.3" text-anchor="end" font-family="Courier New, ui-monospace, monospace" font-size="11.7" font-weight="700" letter-spacing="1.65">${escapeXml(title)}</text>`:''}` : ''}
    </g>`;
  }
  const number=String(strip.poster.number??1).padStart(2,'0'); const title=String(strip.poster.title??'').toUpperCase();
  return `<g data-poster-chrome="true" pointer-events="none" fill="var(--ink)"><text x="66" y="98" font-family="ui-monospace,monospace" font-size="15" font-weight="700" letter-spacing="5">№ ${escapeXml(number)} · ${escapeXml(title)}</text><line x1="100" y1="815" x2="900" y2="815" stroke="var(--ink)" stroke-width="1.35"/>${strip.credit?`<text x="66" y="982" font-family="ui-monospace,monospace" font-size="10" font-weight="700" letter-spacing="2.1">tomcw.xyz</text><text x="934" y="982" text-anchor="end" font-family="ui-monospace,monospace" font-size="10" font-weight="700" letter-spacing="1.8">${escapeXml(title)}</text>`:''}</g>`;
}

export function renderStripSvg(strip, options = {}) {
  const dims=FORMAT_DIMENSIONS[strip.format];
  const palette=PALETTES[strip.palette]??PALETTES.cream;
  if (strip.assetSet >= 3) CC.setPalette({bg:palette.paper,ink:palette.ink,red:palette.accent,green:palette.green,gold:palette.mustard,teal:'#4A8B8C',white:palette.white});
  const rects=panelRects(strip); const refs=refsFromStrip(strip); const defs=defsForRefs(refs,strip.assetSet);
  const selectedLayerId=options.selectedLayerId??null; const interactive=options.interactive!==false;
  const panels=strip.panels.map((panel,index)=>{
    const rect=rects[index]; const bgId=symbolId(panel.background,strip.assetSet);
    const layers=panel.layers.map(layer=>renderLayer(layer,strip.assetSet,palette)).join('');
    const selected=panel.layers.find(layer=>layer.id===selectedLayerId);
    const posterChrome=strip.panels.length===1?renderPosterChrome(strip):'';
    const legacyBorder=strip.assetSet===1?`<rect x="3" y="3" width="994" height="994" fill="none" stroke="var(--ink)" stroke-width="6"/>`:'';
    return `<svg data-panel-id="${escapeXml(panel.id)}" x="${rect.x}" y="${rect.y}" width="${rect.width}" height="${rect.height}" viewBox="0 0 1000 1000" overflow="hidden" preserveAspectRatio="none" ${interactive?'style="touch-action:none"':''}><rect width="1000" height="1000" fill="var(--paper)"/><use href="#${bgId}" width="1000" height="1000" style="color:var(--ink)"/>${layers}${posterChrome}${options.showSelection?renderSelection(selected,strip.assetSet):''}${legacyBorder}</svg>`;
  }).join('');
  const legacyFooter=strip.assetSet===1&&strip.credit?`<text x="${dims.width-18}" y="${dims.height-11}" text-anchor="end" fill="var(--ink)" opacity=".7" font-family="ui-monospace,monospace" font-size="${Math.max(12,Math.round(dims.height*.018))}">made with JUST F*CKING DRAW IT · tomcw.xyz</text>`:'';
  const vars=`--paper:${palette.paper};--ink:${palette.ink};--accent:${palette.accent};--green:${palette.green};--mustard:${palette.mustard};--white:${palette.white};--muted:${palette.muted}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${dims.width} ${dims.height}" role="img" aria-label="Cartoon strip" style="${vars};background:${palette.paper}"><defs>${defs}</defs><rect width="${dims.width}" height="${dims.height}" fill="var(--paper)"/>${panels}${legacyFooter}</svg>`;
}

export function exportSvgText(strip) { return `<?xml version="1.0" encoding="UTF-8"?>\n${renderStripSvg(strip,{interactive:false,showSelection:false})}`; }