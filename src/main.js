import { ASSETS, assetRefsForCategory, thumbnailSvg } from './assets.js';
import { deepClone, findLayer, findPanel, layerLabel, normaliseStrip, uid, validateStrip } from './model.js';
import { renderStripSvg } from './render.js';
import { loadTemplates } from './templates.js';
import { decodeStrip, encodeStrip } from './share.js';
import { clearDraft, loadDraft, loadRecents, rememberRecent, saveDraft } from './persistence.js';
import { copyPng, downloadPng, downloadSvg, nativeShare } from './export.js';

const app = document.querySelector('#app');

const state = {
  templates: [],
  currentTemplate: null,
  strip: null,
  mode: 'words',
  selectedLayerId: null,
  selectedPanelId: null,
  activeAssetTab: 'people',
  mobileSheet: null,
  history: { past: [], future: [] },
  drag: null,
  autosaveTimer: null,
  textEditBefore: new Map(),
};

const SEMANTIC_TYPES = new Set(['figure','robot','bubble','desk','laptop','whiteboard','card','wasteland','hand','label']);
const SEMANTIC_ADD = {
  people: [['figure','person'],['robot','robot']],
  objects: [['desk','desk'],['laptop','laptop'],['whiteboard','whiteboard'],['card','slide / card']],
  scenes: [['wasteland','wasteland']],
  marks: [['bubble','speech'],['label','label'],['rule','line']],
};
const ROLE_SWATCHES = ['accent','green','mustard','ink','paper','white','muted'];

function cloneStrip() { return deepClone(state.strip); }

function toast(message) {
  let stack = document.querySelector('.toast-stack');
  if (!stack) {
    stack = document.createElement('div');
    stack.className = 'toast-stack';
    document.body.appendChild(stack);
  }
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  stack.appendChild(el);
  setTimeout(() => el.remove(), 2400);
}

function setDocument(next, { push = true, render = true } = {}) {
  if (push && state.strip) {
    state.history.past.push(cloneStrip());
    if (state.history.past.length > 80) state.history.past.shift();
    state.history.future = [];
  }
  state.strip = normaliseStrip(next);
  scheduleAutosave();
  if (render) renderEditor();
}

function mutateDocument(mutator, options = {}) {
  const next = cloneStrip();
  mutator(next);
  setDocument(next, options);
}

function undo() {
  if (!state.history.past.length) return;
  state.history.future.unshift(cloneStrip());
  state.strip = state.history.past.pop();
  state.selectedLayerId = null;
  scheduleAutosave();
  renderEditor();
}

function redo() {
  if (!state.history.future.length) return;
  state.history.past.push(cloneStrip());
  state.strip = state.history.future.shift();
  state.selectedLayerId = null;
  scheduleAutosave();
  renderEditor();
}

function scheduleAutosave() {
  clearTimeout(state.autosaveTimer);
  state.autosaveTimer = setTimeout(() => {
    if (state.strip) saveDraft(state.strip, currentTitle());
  }, 450);
}

function currentTitle() {
  return state.currentTemplate?.template?.title ?? 'Untitled nonsense';
}

function formatClass(format) {
  return format === 'wide' ? 'is-wide' : format === 'story' ? 'is-story' : '';
}

function templateCard(item, index) {
  const { template, strip } = item;
  return `<button class="template-card ${strip.format}" data-open-template="${index}" type="button">
    <div class="template-thumb">${renderStripSvg(strip, { interactive: false })}</div>
    <h3>${escapeHtml(template.title)}</h3>
    <p>${escapeHtml(template.description)}</p>
    <div class="template-tags">${template.tags.map((tag) => `#${escapeHtml(tag)}`).join(' · ')}</div>
  </button>`;
}

function renderHome() {
  state.strip = null;
  state.currentTemplate = null;
  state.selectedLayerId = null;
  const draft = loadDraft();
  const recents = loadRecents();
  app.innerHTML = `<main class="home">
    <div class="brand-kicker">the good ship · tomcw.xyz</div>
    <section class="hero">
      <div><h1>JUST F*CKING<br>DRAW IT.</h1></div>
      <div class="hero-copy">
        <p>Cartoons for things that should have been <strong>obvious in words.</strong></p>
        <button class="button accent" type="button" data-random-template>make one</button>
      </div>
    </section>

    ${draft ? `<section class="recent-strip">
      <div class="section-title"><h2>your unfinished nonsense</h2><span>saved on this device</span></div>
      <div class="recent-card">
        <div><strong>${escapeHtml(draft.title || 'Untitled nonsense')}</strong><div class="tiny">last local draft</div></div>
        <div class="control-row"><button class="button small" data-open-draft>carry on</button><button class="button small secondary" data-clear-draft>bin it</button></div>
      </div>
    </section>` : ''}

    ${recents.length ? `<section class="recent-strip">
      <div class="section-title"><h2>recent nonsense</h2><span>local only</span></div>
      <div class="control-row">${recents.slice(0,4).map((r,i)=>`<button class="button small secondary" data-open-recent="${i}">${escapeHtml(r.title)}</button>`).join('')}</div>
    </section>` : ''}

    <section>
      <div class="section-title"><h2>pick the thing that annoys you</h2><span>${state.templates.length} starting points</span></div>
      <div class="template-grid">${state.templates.map(templateCard).join('')}</div>
    </section>

    <aside class="about-note"><p><strong>It is a cartoon arranger, not a drawing application.</strong> Pick one, change the words, move stuff if you need to, then send it to somebody.</p></aside>
    <footer class="footer">made by The Good Ship · code Apache-2.0 · illustrations/templates CC BY 4.0</footer>
  </main>`;

  bindHomeEvents();
}

function bindHomeEvents() {
  document.onkeydown = null;
  app.querySelectorAll('[data-open-template]').forEach((button) => button.addEventListener('click', () => openTemplate(Number(button.dataset.openTemplate))));
  app.querySelector('[data-random-template]')?.addEventListener('click', () => openTemplate(Math.floor(Math.random() * state.templates.length)));
  app.querySelector('[data-open-draft]')?.addEventListener('click', () => {
    const draft = loadDraft(); if (!draft) return;
    state.currentTemplate = { template: { title: draft.title || 'Untitled nonsense', id: 'draft' }, strip: draft.strip };
    openStrip(draft.strip);
  });
  app.querySelector('[data-clear-draft]')?.addEventListener('click', () => { clearDraft(); renderHome(); });
  const recents = loadRecents();
  app.querySelectorAll('[data-open-recent]').forEach((button) => button.addEventListener('click', () => {
    const recent = recents[Number(button.dataset.openRecent)];
    if (!recent) return;
    state.currentTemplate = { template: { title: recent.title || 'Remix', id: 'recent' }, strip: recent.strip };
    openStrip(recent.strip);
  }));
}

function openTemplate(index) {
  const item = state.templates[index];
  if (!item) return;
  state.currentTemplate = item;
  openStrip(item.strip);
}

function openStrip(strip) {
  state.strip = validateStrip(deepClone(strip));
  state.mode = 'words';
  state.selectedLayerId = null;
  state.selectedPanelId = state.strip.panels[0]?.id ?? null;
  state.history = { past: [], future: [] };
  state.mobileSheet = null;
  scheduleAutosave();
  renderEditor();
}

function topbar() {
  return `<header class="topbar">
    <div class="topbar-left">
      <button class="button ghost small" type="button" data-back>← all cartoons</button>
      <div class="editor-title"><div class="eyebrow">just f*cking draw it</div><h1>${escapeHtml(currentTitle())}</h1></div>
    </div>
    <div class="mode-switch" aria-label="Editing mode">
      <button class="${state.mode === 'words' ? 'active' : ''}" data-mode="words">words</button>
      <button class="${state.mode === 'arrange' ? 'active' : ''}" data-mode="arrange">move stuff</button>
    </div>
    <div class="topbar-right">
      <button class="button secondary small icon desktop-only" data-undo title="Undo" ${!state.history.past.length?'disabled':''}>↶</button>
      <button class="button secondary small icon desktop-only" data-redo title="Redo" ${!state.history.future.length?'disabled':''}>↷</button>
      <button class="button small desktop-only" data-share-link>share</button>
      <button class="button accent small desktop-only" data-download-png>png</button>
    </div>
  </header>`;
}

function wordField(layer, field, label, value, list = false) {
  return `<label class="word-card">
    <div class="tiny">${escapeHtml(label)}</div>
    <textarea data-edit-layer-field="${escapeHtml(layer.id)}" data-field="${escapeHtml(field)}" ${list?'data-list="true"':''}>${escapeHtml(value ?? '')}</textarea>
  </label>`;
}

function wordsPanel() {
  const entries = [];
  if (state.strip.assetSet >= 3 && state.strip.poster) {
    const p = state.strip.poster;
    for (const [field,label] of [['issue','issue label'],['caption','punchline'],['footer','footer left'],['title','footer title']]) {
      entries.push(`<label class="word-card poster-word"><div class="tiny">poster · ${label}</div><textarea data-edit-poster="${field}">${escapeHtml(p[field] ?? '')}</textarea></label>`);
    }
  }
  for (const panel of state.strip.panels) {
    for (const layer of panel.layers) {
      if (layer.type === 'text' || layer.type === 'bubble' || layer.type === 'label') entries.push(wordField(layer,'text',`${panel.id} · ${layer.type}`,layer.text));
      if (layer.type === 'laptop') entries.push(wordField(layer,'label',`${panel.id} · laptop screen`,layer.label));
      if (layer.type === 'whiteboard') {
        entries.push(wordField(layer,'header',`${panel.id} · whiteboard heading`,layer.header));
        entries.push(wordField(layer,'big',`${panel.id} · whiteboard big word`,layer.big));
        entries.push(wordField(layer,'crossed',`${panel.id} · crossed out — one per line`,(layer.crossed??[]).join('\n'),true));
      }
      if (layer.type === 'card') {
        entries.push(wordField(layer,'title',`${panel.id} · card heading`,layer.title));
        entries.push(wordField(layer,'body',`${panel.id} · card main text`,layer.body));
        entries.push(wordField(layer,'footer',`${panel.id} · card footer`,layer.footer));
      }
      if (layer.type === 'figure' && layer.chest) entries.push(wordField(layer,'chest',`${panel.id} · shirt text`,layer.chest));
    }
  }
  return `<section class="sidebar-section">
    <h2>change the words</h2>
    <p class="tiny panel-note">For speech and labels you can use <code>**bold**</code>, <code>*italic*</code>, <code>~~strike~~</code> and <code>__underline__</code>.</p>
    <div class="words-list">${entries.join('')}</div>
  </section>`;
}

function palettePanel() {
  return `<section class="sidebar-section">
    <label class="control-label" for="palette">palette</label>
    <select id="palette" data-palette>
      <option value="cream" ${state.strip.palette==='cream'?'selected':''}>cream</option>
      <option value="punk" ${state.strip.palette==='punk'?'selected':''}>punk</option>
      <option value="mono" ${state.strip.palette==='mono'?'selected':''}>mono</option>
    </select>
  </section>`;
}

function assetTabs() {
  const tabs = ['people','objects','scenes','marks'];
  return `<div class="tabs">${tabs.map((tab)=>`<button class="tab ${state.activeAssetTab===tab?'active':''}" data-asset-tab="${tab}">${tab}</button>`).join('')}</div>`;
}

function semanticAddButtons() {
  const items = SEMANTIC_ADD[state.activeAssetTab] ?? [];
  return items.length ? `<div class="semantic-add-grid">${items.map(([kind,label])=>`<button class="semantic-add" data-add-semantic="${kind}" type="button"><span class="semantic-add-icon">${kind==='figure'?'◯':kind==='bubble'?'◰':kind==='robot'?'▣':kind==='rule'?'—':'+'}</span><strong>${escapeHtml(label)}</strong></button>`).join('')}</div>` : '';
}

function assetPanel() {
  const refs = assetRefsForCategory(state.activeAssetTab);
  const showFixed = state.strip.assetSet < 3 || state.activeAssetTab !== 'people';
  return `<section class="sidebar-section">
    <div class="control-row" style="justify-content:space-between;margin-bottom:10px"><h2 style="margin:0">add stuff</h2><button class="button small secondary" data-add-text>+ plain words</button></div>
    ${assetTabs()}
    ${state.strip.assetSet>=3?semanticAddButtons():''}
    ${showFixed && refs.length ? `<div class="tiny asset-subhead">${state.strip.assetSet>=3?'extra fixed props':'assets'}</div><div class="asset-grid">${refs.map((asset)=>`<button class="asset-button" data-add-asset="${asset.id}" title="Add ${escapeHtml(asset.name)}"><div>${thumbnailSvg(asset.id)}<div class="asset-name">${escapeHtml(asset.name)}</div></div></button>`).join('')}</div>`:''}
  </section>`;
}

function selectControl(field, value, options, label) {
  return `<label class="property-control"><span class="control-label">${label}</span><select data-semantic-field="${field}">${options.map(opt=>`<option value="${escapeHtml(opt)}" ${value===opt?'selected':''}>${escapeHtml(opt)}</option>`).join('')}</select></label>`;
}
function numberControl(field, value, min, max, step, label) {
  return `<label class="property-control"><span class="control-label">${label} <b>${Number(value??0).toFixed(step<1?2:0)}</b></span><input type="range" min="${min}" max="${max}" step="${step}" value="${value??min}" data-semantic-number="${field}"></label>`;
}
function textControl(field, value, label, list=false, multiline=false) {
  const body=list?`<textarea rows="3" data-semantic-list="${field}">${escapeHtml(Array.isArray(value)?value.join('\n'):value??'')}</textarea>`:multiline?`<textarea rows="3" data-semantic-field="${field}">${escapeHtml(value??'')}</textarea>`:`<input type="text" value="${escapeHtml(value??'')}" data-semantic-field="${field}">`;
  return `<label class="property-control"><span class="control-label">${label}</span>${body}</label>`;
}
function boolControl(field, value, label) {
  return `<label class="check-control"><input type="checkbox" data-semantic-bool="${field}" ${value?'checked':''}> <span>${label}</span></label>`;
}
function colourControl(field, value, label) {
  return `<div class="property-control"><span class="control-label">${label}</span><div class="ink-swatches">${ROLE_SWATCHES.map(role=>`<button class="ink-swatch ${value===role?'active':''}" data-semantic-colour="${field}" data-value="${role}" data-role="${role}" title="${role}"><span></span></button>`).join('')}</div></div>`;
}

function semanticProperties(layer) {
  if (layer.type === 'figure') return colourControl('shirt',layer.shirt??'green','shirt') + selectControl('lower',layer.lower??'block',['block','suit'],'body') + selectControl('hair',layer.hair??'flat',['flat','spiky','side','none'],'hair') + selectControl('expression',layer.expression??'neutral',['neutral','smug','happy','sad','worried','surprised','glasses','zen','dead'],'face') + selectControl('arm',layer.arm??'down',['down','raised','point','facepalm','rub'],'arms') + textControl('chest',layer.chest??'','chest text') + numberControl('scale',layer.scale??.83,.2,1.5,.01,'size') + boolControl('flipX',layer.flipX,'flip horizontally');
  if (layer.type === 'robot') return colourControl('color',layer.color??'muted','body') + selectControl('expression',layer.expression??'happy',['happy','neutral','dead'],'face') + numberControl('scale',layer.scale??.7,.25,1.5,.01,'size') + boolControl('flipX',layer.flipX,'flip horizontally');
  if (layer.type === 'bubble') return textControl('text',layer.text??'','words',false,true) + numberControl('fontSize',layer.fontSize??30,16,48,1,'font size') + boolControl('bold',layer.bold,'bold') + selectControl('tail',layer.tail??'bottom',['bottom','none'],'tail') + numberControl('tailX',layer.tailX??120,0,600,5,'tail position') + numberControl('skew',layer.skew??0,-70,70,2,'tail angle') + numberControl('scale',layer.scale??.83,.35,1.4,.01,'size');
  if (layer.type === 'desk') return numberControl('w',layer.w??500,120,1000,10,'width') + numberControl('groundY',layer.groundY??80,30,260,5,'leg height') + numberControl('legInset',layer.legInset??40,10,140,2,'leg inset') + boolControl('books',layer.books,'stack of papers') + numberControl('scale',layer.scale??.83,.35,1.4,.01,'size');
  if (layer.type === 'laptop') return textControl('label',layer.label??'A.I.','screen label') + numberControl('scale',layer.scale??.83,.25,1.5,.01,'size') + boolControl('flipX',layer.flipX,'flip horizontally');
  if (layer.type === 'whiteboard') return textControl('header',layer.header??'HEADER','header') + textControl('big',layer.big??'A.I.','big word') + textControl('crossed',layer.crossed??[],'crossed out — one per line',true) + numberControl('bigSize',layer.bigSize??200,80,280,5,'big size') + numberControl('w',layer.w??680,300,1000,10,'width') + numberControl('h',layer.h??460,200,700,10,'height') + numberControl('scale',layer.scale??.83,.35,1.4,.01,'overall size');
  if (layer.type === 'card') return textControl('title',layer.title??'TITLE','title') + textControl('body',layer.body??'A.I.','main text') + textControl('footer',layer.footer??'','footer') + numberControl('bodySize',layer.bodySize??56,24,220,4,'main size') + numberControl('w',layer.w??300,120,900,10,'width') + numberControl('h',layer.h??200,120,460,10,'height') + boolControl('bold',layer.bold,'bold frame') + numberControl('scale',layer.scale??.83,.35,1.4,.01,'overall size');
  if (layer.type === 'wasteland') return numberControl('w',layer.w??1000,400,1100,10,'width') + numberControl('scale',layer.scale??.83,.35,1.4,.01,'overall size');
  if (layer.type === 'label') return textControl('text',layer.text??'text','text',false,true) + selectControl('font',layer.font??'serif',['serif','mono'],'font') + numberControl('size',layer.size??24,10,80,1,'size') + selectControl('align',layer.align??'start',['start','middle','end'],'align') + colourControl('ink',layer.ink??'ink','colour') + numberControl('scale',layer.scale??.83,.35,1.4,.01,'overall size');
  return '';
}

function selectedTools() {
  const found = state.selectedLayerId ? findLayer(state.strip, state.selectedLayerId) : null;
  if (!found) return `<section class="sidebar-section"><h2>selection</h2><div class="tiny">tap something on the cartoon</div></section>`;
  const layer = found.layer;
  const semantic = state.strip.assetSet>=3 && SEMANTIC_TYPES.has(layer.type);
  return `<section class="sidebar-section">
    <h2>${semantic?escapeHtml(layer.type):'selection'}</h2>
    <div class="selection-tools">
      <div><span class="control-label">${escapeHtml(layerLabel(layer))}</span></div>
      ${semantic?semanticProperties(layer):''}
      <div class="property-divider"></div>
      <div class="tool-grid"><button class="button secondary small" data-nudge="left">←</button><button class="button secondary small" data-nudge="up">↑</button><button class="button secondary small" data-nudge="down">↓</button><button class="button secondary small" data-nudge="right">→</button></div>
      <div class="control-row"><button class="button secondary small" data-rotate="-10">↶ 10°</button><button class="button secondary small" data-rotate="10">↷ 10°</button>${(layer.type==='asset'||semantic)?'<button class="button secondary small" data-flip>flip</button>':''}</div>
      ${layer.type==='asset'?`<div class="control-row"><button class="button secondary small" data-scale="-0.2">smaller</button><button class="button secondary small" data-scale="0.2">bigger</button></div><div><span class="control-label">colour</span><div class="ink-swatches">${['ink','green','mustard','accent','white'].map((role)=>`<button class="ink-swatch ${layer.ink===role?'active':''}" data-ink-role="${role}" data-role="${role}"><span></span></button>`).join('')}</div></div>`:''}
      <div class="control-row"><button class="button secondary small" data-duplicate>duplicate</button><button class="button danger small" data-delete>delete</button></div>
    </div>
  </section>`;
}

function layersPanel() {
  return `<section class="sidebar-section"><h2>layers</h2><div class="layers">${state.strip.panels.flatMap((panel)=>panel.layers.map((layer,index)=>`<div class="layer-row ${layer.id===state.selectedLayerId?'selected':''}">
    <button class="layer-main" data-select-layer="${escapeHtml(layer.id)}" data-panel="${escapeHtml(panel.id)}"><strong>${escapeHtml(layerLabel(layer))}</strong><span>${escapeHtml(panel.id)} · ${layer.type}</span></button>
    <div class="layer-actions"><button class="mini-button" data-layer-down="${escapeHtml(layer.id)}" title="Send backward">↓</button><button class="mini-button" data-layer-up="${escapeHtml(layer.id)}" title="Bring forward">↑</button></div>
  </div>`)).join('')}</div></section>`;
}

function exportPanel() {
  return `<section class="sidebar-section">
    <h2>send it out</h2>
    <div class="control-stack">
      <div class="control-row"><button class="button accent small" data-download-png>PNG</button><button class="button secondary small" data-download-hires>PNG 3×</button><button class="button secondary small" data-download-svg>SVG</button></div>
      <div class="control-row"><button class="button small" data-share-link>copy editable link</button><button class="button secondary small" data-copy-image>copy image</button></div>
      ${navigator.share ? '<button class="button secondary small" data-native-share>share image…</button>' : ''}
    </div>
  </section>`;
}

function sidebarContent() {
  return `${palettePanel()}${state.mode==='words'?wordsPanel():`${assetPanel()}${selectedTools()}${layersPanel()}`}${exportPanel()}`;
}

function mobileDock() {
  const sheet = state.mobileSheet ? `<div class="mobile-sheet">${mobileSheetContent()}</div>` : '';
  return `${sheet}<div class="mobile-dock"><div class="mobile-dock-row">
    <button class="button ${state.mode==='words'?'accent':'secondary'}" data-mobile-mode="words">words</button>
    <button class="button ${state.mode==='arrange'?'accent':'secondary'}" data-mobile-mode="arrange">move</button>
    <button class="button secondary" data-mobile-sheet="${state.mode==='words'?'words':'assets'}">${state.mode==='words'?'edit':'add'}</button>
    <button class="button secondary" data-mobile-sheet="${state.mode==='arrange'?'layers':'palette'}">${state.mode==='arrange'?'layers':'look'}</button>
    <button class="button" data-mobile-sheet="export">export</button>
  </div></div>`;
}

function mobileSheetContent() {
  if (state.mobileSheet === 'words') return wordsPanel();
  if (state.mobileSheet === 'palette') return palettePanel();
  if (state.mobileSheet === 'assets') return `${assetPanel()}${selectedTools()}`;
  if (state.mobileSheet === 'layers') return `${selectedTools()}${layersPanel()}`;
  if (state.mobileSheet === 'export') return exportPanel();
  return '';
}

function renderEditor() {
  if (!state.strip) return renderHome();
  const svg = renderStripSvg(state.strip, { selectedLayerId: state.selectedLayerId, showSelection: state.mode === 'arrange' });
  app.innerHTML = `<div class="editor-shell">
    ${topbar()}
    <div class="workspace">
      <main class="canvas-column">
        <div class="canvas-stage ${formatClass(state.strip.format)}">
          <div class="canvas-wrap ${state.mode}" data-canvas-wrap>${svg}</div>
        </div>
      </main>
      <aside class="sidebar">${sidebarContent()}</aside>
    </div>
    ${mobileDock()}
  </div>`;
  bindEditorEvents();
}

function bindEditorEvents() {
  app.querySelectorAll('[data-back]').forEach((button)=>button.addEventListener('click', ()=>{
    rememberRecent(state.strip, currentTitle());
    history.replaceState(null, '', location.pathname + location.search);
    renderHome();
  }));
  app.querySelectorAll('[data-mode]').forEach((button)=>button.addEventListener('click', ()=>{ state.mode=button.dataset.mode; state.mobileSheet=null; renderEditor(); }));
  app.querySelectorAll('[data-mobile-mode]').forEach((button)=>button.addEventListener('click', ()=>{ state.mode=button.dataset.mobileMode; state.mobileSheet=null; renderEditor(); }));
  app.querySelectorAll('[data-mobile-sheet]').forEach((button)=>button.addEventListener('click', ()=>{ state.mobileSheet = state.mobileSheet===button.dataset.mobileSheet ? null : button.dataset.mobileSheet; renderEditor(); }));
  app.querySelectorAll('[data-undo]').forEach((button)=>button.addEventListener('click', undo));
  app.querySelectorAll('[data-redo]').forEach((button)=>button.addEventListener('click', redo));

  app.querySelectorAll('[data-edit-poster]').forEach((textarea)=>{
    const field=textarea.dataset.editPoster; const key=`poster:${field}`;
    textarea.addEventListener('focus',()=>{ if(!state.textEditBefore.has(key)) state.textEditBefore.set(key,cloneStrip()); });
    textarea.addEventListener('input',()=>{ state.strip.poster[field]=textarea.value; scheduleAutosave(); refreshCanvasOnly(); });
    textarea.addEventListener('blur',()=>{ const before=state.textEditBefore.get(key); state.textEditBefore.delete(key); if(!before)return; if(before.poster?.[field]!==state.strip.poster?.[field]){state.history.past.push(before);state.history.future=[];} });
  });

  app.querySelectorAll('[data-edit-layer-field]').forEach((textarea)=>{
    const id=textarea.dataset.editLayerField; const field=textarea.dataset.field; const key=`${id}:${field}`;
    textarea.addEventListener('focus',()=>{ state.selectedLayerId=id; const found=findLayer(state.strip,id); state.selectedPanelId=found?.panel.id??state.selectedPanelId; if(!state.textEditBefore.has(key)) state.textEditBefore.set(key,cloneStrip()); refreshCanvasOnly(); });
    textarea.addEventListener('input',()=>{ const found=findLayer(state.strip,id); if(!found)return; found.layer[field]=textarea.dataset.list==='true'?textarea.value.split(/\n/).map(v=>v.trim()).filter(Boolean):textarea.value; scheduleAutosave(); refreshCanvasOnly(); });
    textarea.addEventListener('blur',()=>{ const before=state.textEditBefore.get(key); state.textEditBefore.delete(key); if(!before)return; const a=findLayer(before,id)?.layer?.[field]; const b=findLayer(state.strip,id)?.layer?.[field]; if(JSON.stringify(a)!==JSON.stringify(b)){state.history.past.push(before);state.history.future=[];} });
  });

  app.querySelectorAll('[data-palette]').forEach((select)=>select.addEventListener('change', ()=>mutateDocument((strip)=>{ strip.palette=select.value; })));

  app.querySelectorAll('[data-asset-tab]').forEach((button)=>button.addEventListener('click', ()=>{ state.activeAssetTab=button.dataset.assetTab; renderEditor(); }));
  app.querySelectorAll('[data-add-asset]').forEach((button)=>button.addEventListener('click', ()=>addAsset(button.dataset.addAsset)));
  app.querySelectorAll('[data-add-semantic]').forEach((button)=>button.addEventListener('click', ()=>addSemantic(button.dataset.addSemantic)));
  app.querySelectorAll('[data-add-text]').forEach((button)=>button.addEventListener('click', addText));

  app.querySelectorAll('[data-select-layer]').forEach((button)=>button.addEventListener('click', ()=>{ state.selectedLayerId=button.dataset.selectLayer; state.selectedPanelId=button.dataset.panel; renderEditor(); }));
  app.querySelectorAll('[data-layer-up]').forEach((button)=>button.addEventListener('click', ()=>reorderLayer(button.dataset.layerUp, 1)));
  app.querySelectorAll('[data-layer-down]').forEach((button)=>button.addEventListener('click', ()=>reorderLayer(button.dataset.layerDown, -1)));

  app.querySelectorAll('[data-nudge]').forEach((button)=>button.addEventListener('click', ()=>nudge(button.dataset.nudge)));
  app.querySelectorAll('[data-rotate]').forEach((button)=>button.addEventListener('click', ()=>transformSelected((layer)=>{ layer.rot=(layer.rot??0)+Number(button.dataset.rotate); })));
  app.querySelectorAll('[data-scale]').forEach((button)=>button.addEventListener('click', ()=>transformSelected((layer)=>{ layer.scale=Math.max(.15,(layer.scale??(layer.type==='asset'?2.5:1))+Number(button.dataset.scale)); })));
  app.querySelectorAll('[data-flip]').forEach((button)=>button.addEventListener('click', ()=>transformSelected((layer)=>{ if(layer.type==='asset'||SEMANTIC_TYPES.has(layer.type)) layer.flipX=!layer.flipX; })));
  app.querySelectorAll('[data-ink-role]').forEach((button)=>button.addEventListener('click', ()=>transformSelected((layer)=>{ if(layer.type==='asset') layer.ink=button.dataset.inkRole; })));
  app.querySelectorAll('[data-semantic-field]').forEach((input)=>input.addEventListener('change',()=>transformSelected((layer)=>{layer[input.dataset.semanticField]=input.value;})));
  app.querySelectorAll('[data-semantic-number]').forEach((input)=>input.addEventListener('change',()=>transformSelected((layer)=>{layer[input.dataset.semanticNumber]=Number(input.value);})));
  app.querySelectorAll('[data-semantic-bool]').forEach((input)=>input.addEventListener('change',()=>transformSelected((layer)=>{layer[input.dataset.semanticBool]=input.checked;})));
  app.querySelectorAll('[data-semantic-list]').forEach((input)=>input.addEventListener('change',()=>transformSelected((layer)=>{layer[input.dataset.semanticList]=input.value.split(/\n|,/).map(v=>v.trim()).filter(Boolean);})));
  app.querySelectorAll('[data-semantic-colour]').forEach((button)=>button.addEventListener('click',()=>transformSelected((layer)=>{layer[button.dataset.semanticColour]=button.dataset.value;})));
  app.querySelectorAll('[data-duplicate]').forEach((button)=>button.addEventListener('click', duplicateSelected));
  app.querySelectorAll('[data-delete]').forEach((button)=>button.addEventListener('click', deleteSelected));

  app.querySelectorAll('[data-download-png]').forEach((button)=>button.addEventListener('click', async()=>withBusy(button, async()=>{ await downloadPng(state.strip,currentTitle(),1); rememberRecent(state.strip,currentTitle()); toast('PNG downloaded'); })));
  app.querySelectorAll('[data-download-hires]').forEach((button)=>button.addEventListener('click', async()=>withBusy(button, async()=>{ await downloadPng(state.strip,currentTitle(),3); rememberRecent(state.strip,currentTitle()); toast('High-res PNG downloaded'); })));
  app.querySelectorAll('[data-download-svg]').forEach((button)=>button.addEventListener('click', ()=>{ downloadSvg(state.strip,currentTitle()); rememberRecent(state.strip,currentTitle()); toast('SVG downloaded'); }));
  app.querySelectorAll('[data-share-link]').forEach((button)=>button.addEventListener('click', async()=>withBusy(button, shareLink)));
  app.querySelectorAll('[data-copy-image]').forEach((button)=>button.addEventListener('click', async()=>withBusy(button, async()=>{ await copyPng(state.strip); toast('Image copied'); })));
  app.querySelectorAll('[data-native-share]').forEach((button)=>button.addEventListener('click', async()=>withBusy(button, async()=>{ await nativeShare(state.strip,currentTitle()); })));

  const canvas = app.querySelector('[data-canvas-wrap]');
  canvas?.addEventListener('dblclick', onCanvasDoubleClick);
  canvas?.addEventListener('pointerdown', onCanvasPointerDown);
  canvas?.addEventListener('click', onCanvasClick);

  document.onkeydown = keyboardHandler;
}

function refreshCanvasOnly() {
  const wrap = app.querySelector('[data-canvas-wrap]');
  if (!wrap || !state.strip) return;
  wrap.innerHTML = renderStripSvg(state.strip, { selectedLayerId: state.selectedLayerId, showSelection: state.mode==='arrange' });
}

function addAsset(ref) {
  const panelId = state.selectedPanelId ?? state.strip.panels[0].id;
  if (ASSETS[ref]?.category === 'scenes') {
    mutateDocument((strip)=>{ findPanel(strip,panelId).background=ref; });
    toast('Scene changed');
    return;
  }
  const id=uid('asset');
  mutateDocument((strip)=>{
    const panel=findPanel(strip,panelId)??strip.panels[0];
    panel.layers.push({id,type:'asset',ref,x:360,y:360,scale:2.6,rot:0,flipX:false,ink:'ink'});
  });
  state.selectedLayerId=id; state.selectedPanelId=panelId; renderEditor();
}

function addSemantic(kind) {
  const panelId=state.selectedPanelId??state.strip.panels[0].id;
  const id=uid(kind);
  const defs={
    figure:{id,type:'figure',x:500,y:470,scale:.83,shirt:'accent',hair:'flat',expression:'neutral',arm:'down',lower:'block',chest:'',flipX:false},
    robot:{id,type:'robot',x:500,y:470,scale:.72,color:'muted',expression:'happy',flipX:false},
    bubble:{id,type:'bubble',x:355,y:235,scale:.83,text:'"new line"',fontSize:30,tailX:120,skew:0,tail:'bottom',bold:false},
    desk:{id,type:'desk',x:290,y:680,scale:.83,w:500,groundY:80,legInset:40,books:false},
    laptop:{id,type:'laptop',x:500,y:600,scale:.83,label:'A.I.',flipX:false},
    whiteboard:{id,type:'whiteboard',x:215,y:170,scale:.83,w:680,h:460,header:'HEADER',big:'A.I.',bigSize:200,crossed:[]},
    card:{id,type:'card',x:375,y:250,scale:.83,w:300,h:200,title:'TITLE',body:'A.I.',bodySize:56,footer:'',bold:false},
    wasteland:{id,type:'wasteland',x:85,y:735,scale:.83,w:1000},
    label:{id,type:'label',x:500,y:420,scale:.83,text:'text',font:'serif',size:24,align:'middle',italic:true,ink:'ink'},
  };
  if(kind==='rule'){
    mutateDocument((strip)=>{const panel=findPanel(strip,panelId)??strip.panels[0];panel.layers.push({id,type:'shape',kind:'line',x:100,y:750,ink:'ink',data:{x2:900,y2:750,width:1.5}});});
  } else {
    const layer=defs[kind]; if(!layer)return; mutateDocument((strip)=>{const panel=findPanel(strip,panelId)??strip.panels[0];panel.layers.push(layer);});
  }
  state.selectedLayerId=id;state.selectedPanelId=panelId;renderEditor();
}

function addText() {
  const panelId=state.selectedPanelId??state.strip.panels[0].id;
  const id=uid('text');
  mutateDocument((strip)=>{ const panel=findPanel(strip,panelId)??strip.panels[0]; panel.layers.push({id,type:'text',text:'TYPE SOMETHING',x:220,y:260,width:560,fontSize:54,align:'centre',style:'display',ink:'ink'}); });
  state.selectedLayerId=id; state.selectedPanelId=panelId; renderEditor();
}

function transformSelected(fn) {
  if(!state.selectedLayerId) return;
  mutateDocument((strip)=>{ const found=findLayer(strip,state.selectedLayerId); if(found) fn(found.layer); });
}

function nudge(direction) {
  const d={left:[-20,0],right:[20,0],up:[0,-20],down:[0,20]}[direction]; if(!d)return;
  transformSelected((layer)=>{layer.x=Math.max(-200,Math.min(1100,layer.x+d[0]));layer.y=Math.max(-200,Math.min(1100,layer.y+d[1]));});
}

function duplicateSelected() {
  if(!state.selectedLayerId)return;
  const newId=uid('layer');
  mutateDocument((strip)=>{ const found=findLayer(strip,state.selectedLayerId); if(!found)return; const copy=deepClone(found.layer); copy.id=newId; copy.x+=30; copy.y+=30; found.panel.layers.splice(found.index+1,0,copy); });
  state.selectedLayerId=newId; renderEditor();
}

function deleteSelected() {
  if(!state.selectedLayerId)return;
  mutateDocument((strip)=>{ const found=findLayer(strip,state.selectedLayerId); if(found) found.panel.layers.splice(found.index,1); });
  state.selectedLayerId=null; renderEditor();
}

function reorderLayer(layerId, delta) {
  mutateDocument((strip)=>{ const found=findLayer(strip,layerId); if(!found)return; const next=Math.max(0,Math.min(found.panel.layers.length-1,found.index+delta)); if(next===found.index)return; const [item]=found.panel.layers.splice(found.index,1); found.panel.layers.splice(next,0,item); });
}

function panelPoint(panelSvg, clientX, clientY) {
  const point = new DOMPoint(clientX, clientY);
  const matrix = panelSvg.getScreenCTM();
  if (!matrix) return { x: 0, y: 0 };
  return point.matrixTransform(matrix.inverse());
}

function onCanvasClick(event) {
  const panelSvg=event.target.closest('[data-panel-id]');
  if(panelSvg) state.selectedPanelId=panelSvg.dataset.panelId;
  const layerEl=event.target.closest('[data-layer-id]');
  if(state.mode==='arrange' && layerEl){state.selectedLayerId=layerEl.dataset.layerId; renderEditor();}
}

function onCanvasDoubleClick(event) {
  const layerEl=event.target.closest('[data-layer-id]');
  if(!layerEl)return;
  const found=findLayer(state.strip,layerEl.dataset.layerId);
  if(!found || !['text','bubble','label'].includes(found.layer.type))return;
  startInlineEditor(layerEl,found.layer);
}

function applyInlineFormat(textarea, marker) {
  const pair={bold:['**','**'],italic:['*','*'],strike:['~~','~~'],underline:['__','__']}[marker];
  if(!pair)return;
  const [pre,post]=pair; const a=textarea.selectionStart,b=textarea.selectionEnd,v=textarea.value; const selected=v.slice(a,b)||'text';
  textarea.value=v.slice(0,a)+pre+selected+post+v.slice(b); textarea.selectionStart=a+pre.length;textarea.selectionEnd=a+pre.length+selected.length;textarea.focus();
}

function startInlineEditor(layerEl,layer) {
  document.querySelector('.inline-editor-shell')?.remove();
  const wrap=app.querySelector('[data-canvas-wrap]');
  const rect=layerEl.getBoundingClientRect(); const wrapRect=wrap.getBoundingClientRect();
  const shell=document.createElement('div');shell.className='inline-editor-shell';
  shell.style.left=`${Math.max(0,rect.left-wrapRect.left)}px`; shell.style.top=`${Math.max(0,rect.top-wrapRect.top)}px`; shell.style.width=`${Math.max(160,rect.width)}px`;
  const rich=state.strip.assetSet>=3 && ['bubble','label'].includes(layer.type);
  if(rich){
    const bar=document.createElement('div');bar.className='inline-fmtbar';bar.innerHTML='<button type="button" data-inline-fmt="bold"><b>B</b></button><button type="button" data-inline-fmt="italic"><i>I</i></button><button type="button" data-inline-fmt="strike"><s>S</s></button><button type="button" data-inline-fmt="underline"><u>U</u></button>';
    bar.addEventListener('mousedown',(e)=>{const button=e.target.closest('[data-inline-fmt]');if(!button)return;e.preventDefault();applyInlineFormat(textarea,button.dataset.inlineFmt);});
    shell.appendChild(bar);
  }
  const textarea=document.createElement('textarea'); textarea.className='inline-editor';textarea.value=layer.text??''; textarea.style.width='100%';textarea.style.height=`${Math.max(70,rect.height)}px`;shell.appendChild(textarea);wrap.appendChild(shell);textarea.focus();textarea.select();
  const before=cloneStrip(); let done=false;
  const commit=()=>{if(done)return;done=true;const found=findLayer(state.strip,layer.id);if(found&&found.layer.text!==textarea.value){state.history.past.push(before);state.history.future=[];found.layer.text=textarea.value;scheduleAutosave();}shell.remove();renderEditor();};
  textarea.addEventListener('keydown',(e)=>{if((e.metaKey||e.ctrlKey)&&['b','i','u'].includes(e.key.toLowerCase())&&rich){e.preventDefault();applyInlineFormat(textarea,{b:'bold',i:'italic',u:'underline'}[e.key.toLowerCase()]);return;}if((e.metaKey||e.ctrlKey)&&e.key==='Enter')commit();if(e.key==='Escape'){done=true;shell.remove();renderEditor();}});
  textarea.addEventListener('blur',()=>setTimeout(()=>{if(!shell.matches(':focus-within'))commit();},0),{once:true});
}

function onCanvasPointerDown(event) {
  if(state.mode!=='arrange' || event.button!==0)return;
  const layerEl=event.target.closest('[data-layer-id]');
  const panelSvg=event.target.closest('[data-panel-id]');
  if(!layerEl||!panelSvg)return;
  const found=findLayer(state.strip,layerEl.dataset.layerId); if(!found)return;
  event.preventDefault();
  state.selectedLayerId=found.layer.id; state.selectedPanelId=found.panel.id;
  const start=panelPoint(panelSvg,event.clientX,event.clientY);
  state.drag={pointerId:event.pointerId,panelSvg,layerId:found.layer.id,start,startX:found.layer.x,startY:found.layer.y,before:cloneStrip(),moved:false};
  layerEl.setPointerCapture?.(event.pointerId);
  window.addEventListener('pointermove',onDragMove);
  window.addEventListener('pointerup',onDragEnd,{once:true});
  window.addEventListener('pointercancel',onDragEnd,{once:true});
}

function onDragMove(event) {
  const drag=state.drag; if(!drag||drag.pointerId!==event.pointerId)return;
  const found=findLayer(state.strip,drag.layerId); if(!found)return;
  const point=panelPoint(drag.panelSvg,event.clientX,event.clientY);
  let x=drag.startX+(point.x-drag.start.x); let y=drag.startY+(point.y-drag.start.y);
  if(!event.altKey){x=Math.round(x/20)*20;y=Math.round(y/20)*20;}
  found.layer.x=Math.max(-250,Math.min(1150,x)); found.layer.y=Math.max(-250,Math.min(1150,y));
  drag.moved=true; refreshCanvasOnly(); scheduleAutosave();
}

function onDragEnd(event) {
  const drag=state.drag; if(!drag)return;
  window.removeEventListener('pointermove',onDragMove);
  if(drag.moved){state.history.past.push(drag.before);state.history.future=[];}
  state.drag=null; renderEditor();
}

function keyboardHandler(event) {
  if(!state.strip)return;
  const target=event.target;
  if(target?.matches('textarea,input,select')) return;
  const mod=event.metaKey||event.ctrlKey;
  if(mod&&event.key.toLowerCase()==='z'){event.preventDefault();event.shiftKey?redo():undo();return;}
  if(mod&&event.key.toLowerCase()==='d'&&state.selectedLayerId){event.preventDefault();duplicateSelected();return;}
  if((event.key==='Delete'||event.key==='Backspace')&&state.selectedLayerId){event.preventDefault();deleteSelected();return;}
  if(state.selectedLayerId&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){event.preventDefault();nudge(event.key.replace('Arrow','').toLowerCase());return;}
  if(state.selectedLayerId&&event.key.toLowerCase()==='f'){event.preventDefault();transformSelected((layer)=>{if(layer.type==='asset'||SEMANTIC_TYPES.has(layer.type))layer.flipX=!layer.flipX;});return;}
}


async function shareLink() {
  const fragment=await encodeStrip(state.strip);
  const url=`${location.origin}${location.pathname}${location.search}${fragment}`;
  try{await navigator.clipboard.writeText(url);toast('Editable link copied');}
  catch{history.replaceState(null,'',fragment);prompt('Copy this editable link:',url);}
  rememberRecent(state.strip,currentTitle());
}

async function withBusy(button,fn) {
  const old=button.textContent;button.disabled=true;button.textContent='…';
  try{await fn();}
  catch(error){console.error(error);toast(error.message||'That did not work');}
  finally{button.disabled=false;button.textContent=old;}
}

function escapeHtml(value='') {
  return String(value).replace(/[&<>'"]/g,(char)=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
}

async function boot() {
  app.innerHTML='<main class="home"><div class="brand-kicker">loading the nonsense…</div></main>';
  try {
    state.templates=await loadTemplates();
    const shared=await decodeStrip(location.hash);
    if(shared){state.currentTemplate={template:{id:'shared',title:'Shared cartoon'},strip:shared};openStrip(shared);toast('Shared cartoon loaded — remix away');return;}
    renderHome();
  } catch(error) {
    console.error(error);
    app.innerHTML=`<main class="home"><h1>Well, shit.</h1><p>${escapeHtml(error.message)}</p><button class="button" onclick="location.reload()">try again</button></main>`;
  }
}

boot();