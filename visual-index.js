(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const labels = {all: '全部图像', render: '效果图', photo: '摄影图'};
  const params = new URLSearchParams(location.search);
  let active = Object.hasOwn(labels, params.get('type')) ? params.get('type') : 'all';
  let items = [], ready = false;
  const search = $('visual-search'), project = $('visual-project'), space = $('visual-space');
  const text = (tag, value, className) => { const n = document.createElement(tag); n.textContent = value; if (className) n.className = className; return n; };
  function safeUrl(value, local = false) {
    if (typeof value !== 'string' || !value.trim()) return '';
    try { const u = new URL(value, location.href); return ['http:', 'https:'].includes(u.protocol) && (local || /^https?:\/\//i.test(value)) ? u.href : ''; } catch { return ''; }
  }
  function openDetail(item) {
    $('visual-detail-title').textContent = item.title;
    $('visual-detail-type').textContent = labels[item.type];
    $('visual-detail-description').textContent = item.description || '';
    $('visual-detail-image').src = safeUrl(item.image || item.thumbnail, true);
    $('visual-detail-image').alt = item.title;
    $('visual-credit').textContent = item.author ? '图像作者：' + item.author : '作者信息待补充';
    const properties = $('visual-detail-properties'); properties.replaceChildren();
    for (const [name, value] of [['项目', item.project], ['项目类型', item.projectType], ['空间类型', item.spaceType], ['年份', item.year], ['标签', (item.tags || []).join(' · ')]]) {
      if (!value) continue;
      const row = document.createElement('div'); row.append(text('dt', name), text('dd', value)); properties.append(row);
    }
    const url = safeUrl(item.sourceUrl); $('visual-source').hidden = !url;
    if (url) $('visual-source').href = url; else $('visual-source').removeAttribute('href');
    $('visual-detail').showModal();
  }
  function render() {
    for (const n of document.querySelectorAll('[data-type]')) {
      const selected = n.dataset.type === active;
      if (n.tagName === 'BUTTON') n.setAttribute('aria-pressed', String(selected));
      else if (selected) n.setAttribute('aria-current', 'page'); else n.removeAttribute('aria-current');
    }
    for (const key of Object.keys(labels)) {
      const count = items.filter(i => key === 'all' || i.type === key).length;
      document.querySelectorAll(`[data-count="${key}"]`).forEach(n => n.textContent = count);
      document.querySelectorAll(`[data-summary="${key}"]`).forEach(n => n.textContent = count ? `${count} 张图像` : '待收录');
    }
    const query = search.value.trim().toLocaleLowerCase();
    const matches = items.filter(i => (active === 'all' || i.type === active) && (!project.value || i.projectType === project.value) && (!space.value || i.spaceType === space.value) && (!query || [i.title, i.project, i.author, i.description, ...(i.tags || [])].filter(Boolean).join(' ').toLocaleLowerCase().includes(query)));
    $('visual-results-title').textContent = labels[active];
    $('visual-result-count').textContent = ready ? `${matches.length} 张图像` : '加载失败';
    $('visual-clear').disabled = !query && !project.value && !space.value;
    $('visual-grid').replaceChildren();
    for (const item of matches) {
      const card = document.createElement('button'); card.type = 'button'; card.className = 'visual-card'; card.setAttribute('aria-haspopup', 'dialog');
      const image = document.createElement('img'); image.src = safeUrl(item.thumbnail || item.image, true); image.alt = item.title; image.loading = 'lazy'; image.decoding = 'async';
      image.addEventListener('error', () => { image.removeAttribute('src'); image.alt = '图片暂不可用'; }, {once: true});
      const copy = document.createElement('div'); copy.className = 'visual-card-copy'; copy.append(text('h3', item.title), text('p', [labels[item.type], item.projectType, item.spaceType].filter(Boolean).join(' · ')));
      card.append(image, copy); card.addEventListener('click', () => openDetail(item)); $('visual-grid').append(card);
    }
    $('visual-empty').hidden = matches.length > 0;
    $('visual-empty-title').textContent = !ready ? '图像索引暂时无法加载' : items.length ? '没有找到符合条件的图像' : active === 'all' ? '图像索引已就位' : labels[active] + '即将收录';
    $('visual-empty-description').textContent = !ready ? '请刷新页面重试。' : items.length ? '试试其他关键词，或清除筛选条件。' : active === 'render' ? '这里将收录建筑、室内与景观效果图，聚焦构图、材质与光影表达。' : active === 'photo' ? '这里将收录建成项目摄影，记录真实空间、材料细节与使用场景。' : '后续收录的效果图与摄影图将在这里展示，可按项目、空间和关键词查找。';
  }
  function selectType(type, push = true) {
    active = Object.hasOwn(labels, type) ? type : 'all';
    if (push) { const url = new URL(location.href); active === 'all' ? url.searchParams.delete('type') : url.searchParams.set('type', active); history.pushState(null, '', url); }
    render();
  }
  document.querySelectorAll('[data-type]').forEach(n => n.addEventListener('click', e => {
    if (e.button > 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); selectType(n.dataset.type);
  }));
  addEventListener('popstate', () => selectType(new URLSearchParams(location.search).get('type'), false));
  search.addEventListener('input', render); project.addEventListener('change', render); space.addEventListener('change', render);
  $('visual-clear').addEventListener('click', () => { search.value = project.value = space.value = ''; render(); });
  $('visual-detail').addEventListener('click', e => { if (e.target === $('visual-detail')) { const r = e.target.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close(); } });
  async function load() {
    try {
      const response = await fetch('./data/visual-index.json', {cache: 'no-cache'}); if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = await response.json(); if (!Array.isArray(data.items)) throw new Error('Invalid index');
      items = data.items.filter(i => i.id && i.title && ['render', 'photo'].includes(i.type));
      for (const [select, list] of [[project, data.projectTypes], [space, data.spaceTypes]]) for (const value of list || []) select.add(new Option(value, value));
      ready = true;
    } catch (error) { console.error('图像索引加载失败', error); }
    render();
  }
  load();
})();
