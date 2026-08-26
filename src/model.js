export const FORMAT_DIMENSIONS = {
  square: { width: 1000, height: 1000 },
  wide: { width: 1200, height: 628 },
  story: { width: 900, height: 1600 },
};

export const PALETTES = {
  cream: { paper: '#EFE9D9', ink: '#1A1A1A', accent: '#C83E22', green: '#5A8A72', mustard: '#C9A84B', white: '#FFFFFF', muted: '#8B8577' },
  punk: { paper: '#F5EBD1', ink: '#111111', accent: '#E23B21', green: '#3F7D63', mustard: '#E0B941', white: '#FFFFFF', muted: '#6F695E' },
  mono: { paper: '#FFFFFF', ink: '#111111', accent: '#111111', green: '#D0D0D0', mustard: '#B0B0B0', white: '#FFFFFF', muted: '#777777' },
};

export function deepClone(value) {
  return structuredClone ? structuredClone(value) : JSON.parse(JSON.stringify(value));
}

export function uid(prefix = 'layer') {
  if (globalThis.crypto?.randomUUID) return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function normaliseStrip(strip) {
  const copy = deepClone(strip);
  copy.v ??= 1;
  copy.assetSet ??= 3;
  copy.format ??= 'square';
  copy.layout ??= copy.panels?.length > 1 ? `strip-${copy.panels.length}` : 'single';
  copy.palette ??= 'cream';
  copy.credit ??= true;
  copy.panels ??= [];
  copy.panels.forEach((panel, pIndex) => {
    panel.id ??= `panel-${pIndex + 1}`;
    panel.background ??= 'background/plain';
    panel.layers ??= [];
    panel.layers.forEach((layer, lIndex) => {
      layer.id ??= `${layer.type ?? 'layer'}-${pIndex + 1}-${lIndex + 1}`;
      layer.x ??= 0;
      layer.y ??= 0;
      layer.rot ??= 0;
      layer.opacity ??= 1;
      if (layer.type === 'bubble' && layer.text == null && Array.isArray(layer.lines)) layer.text = layer.lines.join('\n');
      if (['figure','robot','bubble','desk','laptop','whiteboard','card','wasteland','hand','label'].includes(layer.type)) layer.scale ??= 1;
    });
  });
  return copy;
}

export function validateStrip(strip) {
  if (!strip || typeof strip !== 'object') throw new Error('That strip is not valid.');
  if (strip.v !== 1) throw new Error(`Unsupported strip version: ${strip.v}`);
  if (!FORMAT_DIMENSIONS[strip.format]) throw new Error(`Unsupported format: ${strip.format}`);
  if (!Array.isArray(strip.panels) || strip.panels.length < 1 || strip.panels.length > 4) {
    throw new Error('A strip must have between one and four panels.');
  }
  return normaliseStrip(strip);
}

export function migrateStrip(strip) {
  // v1 is the first public schema. Keep the migration boundary explicit so
  // future links remain durable rather than coupling decoding to rendering.
  return strip;
}

export function panelRects(strip) {
  const { width, height } = FORMAT_DIMENSIONS[strip.format];
  const footer = strip.assetSet === 1 && strip.credit ? Math.max(28, Math.round(height * 0.038)) : 0;
  const artHeight = height - footer;
  const gap = Math.max(6, Math.round(Math.min(width, artHeight) * 0.012));
  const count = strip.panels.length;

  if (count === 1) return [{ x: 0, y: 0, width, height: artHeight }];

  if (count === 2) {
    if (strip.format === 'wide') {
      const w = (width - gap) / 2;
      return [
        { x: 0, y: 0, width: w, height: artHeight },
        { x: w + gap, y: 0, width: w, height: artHeight },
      ];
    }
    const h = (artHeight - gap) / 2;
    return [
      { x: 0, y: 0, width, height: h },
      { x: 0, y: h + gap, width, height: h },
    ];
  }

  if (count === 3) {
    if (strip.format === 'wide') {
      const w = (width - gap * 2) / 3;
      return Array.from({ length: 3 }, (_, i) => ({ x: i * (w + gap), y: 0, width: w, height: artHeight }));
    }
    const h = (artHeight - gap * 2) / 3;
    return Array.from({ length: 3 }, (_, i) => ({ x: 0, y: i * (h + gap), width, height: h }));
  }

  if (strip.format === 'wide') {
    const w = (width - gap * 3) / 4;
    return Array.from({ length: 4 }, (_, i) => ({ x: i * (w + gap), y: 0, width: w, height: artHeight }));
  }

  if (strip.format === 'story') {
    const h = (artHeight - gap * 3) / 4;
    return Array.from({ length: 4 }, (_, i) => ({ x: 0, y: i * (h + gap), width, height: h }));
  }

  const w = (width - gap) / 2;
  const h = (artHeight - gap) / 2;
  return [
    { x: 0, y: 0, width: w, height: h },
    { x: w + gap, y: 0, width: w, height: h },
    { x: 0, y: h + gap, width: w, height: h },
    { x: w + gap, y: h + gap, width: w, height: h },
  ];
}

export function findLayer(strip, layerId) {
  for (const panel of strip.panels) {
    const index = panel.layers.findIndex((layer) => layer.id === layerId);
    if (index !== -1) return { panel, layer: panel.layers[index], index };
  }
  return null;
}

export function findPanel(strip, panelId) {
  return strip.panels.find((panel) => panel.id === panelId) ?? null;
}

export function layerLabel(layer) {
  if (layer.type === 'asset') return layer.ref.split('/').at(-1).replaceAll('-', ' ');
  if (layer.type === 'text' || layer.type === 'bubble' || layer.type === 'label') return layer.text || layer.type;
  const names = { figure: 'person', robot: 'robot', desk: 'desk', laptop: 'laptop', whiteboard: 'whiteboard', card: 'slide / card', wasteland: 'wasteland', hand: 'raised hand' };
  return names[layer.type] || layer.kind || layer.type;
}