/* Lecteur KRONOS · WEENAV. Scripts classiques, WebP locaux ou hébergés. */
(function (global) {
  'use strict';

  const FRAMES = 666;
  const FIRST = 80; // Native +X starboard profile, azimuth +0.82°.
  const ORBIT_END = 140, ORBIT_TICKS = 18;
  const BAY_START = 237, BAY_END = 333;
  const COLORS = {
    'ral-9003': 'Blanc de sécurité · RAL 9003',
    'ral-9005': 'Noir foncé · RAL 9005',
    'ral-6003': 'Vert olive · RAL 6003',
    'ral-3002': 'Rouge carmin · RAL 3002',
    'ral-5013': 'Bleu cobalt · RAL 5013',
    'ral-5026': 'Bleu nuit nacré · RAL 5026'
  };
  const SCREENS = {
    standard: 'Garmin GPSMAP 1223, 12 pouces',
    gpsmap15: 'Garmin GPSMAP 1523xsv, 15 pouces Ultra Wide',
    gpsmap16: 'Garmin GPSMAP 1623xsv, 16 pouces'
  };
  const CHAPTERS = [
    [FIRST, 'Profil tribord du moteur'], [149, 'Pose du moteur'], [255, 'Les 12 batteries'],
    [370, 'Branchement CCS2'], [526, 'Aux commandes'], [645, 'Le bateau à quai']
  ];
  const EN_CHAPTERS = ['Starboard motor profile', 'Motor installation', 'The 12 batteries', 'CCS2 charging', 'At the helm', 'Boat at the dock'];
  const EN_COLORS = {
    'ral-9003': 'Signal white', 'ral-9005': 'Jet black', 'ral-6003': 'Olive green',
    'ral-3002': 'Carmine red', 'ral-5013': 'Cobalt blue', 'ral-5026': 'Pearl night blue'
  };
  const DEFAULTS = { power: 300, color: 'ral-9003', motors: 1, screen: 'standard', dual: false, batteries: true };
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const pad = number => String(number).padStart(3, '0');

  // Vertical limits in the original portrait, measured on the single and quadruple rigs.
  // A smooth interpolation keeps the same optical framing through the chapter joins.
  const SHOTS = [
    [0, 0, 1], [149, 0, 1], [168, .03, .99], [191, .04, .98],
    [216, 0, 1], [252, 0, 1], [275, .19, .83], [309, .19, .83],
    [329, 0, 1], [375, 0, 1], [393, .07, 1], [443, .07, 1],
    [463, 0, 1], [514, 0, 1], [546, .15, .88], [581, .15, .88],
    [604, 0, 1], [630, 0, 1], [635, .05, 1], [640, .1125, .93],
    [645, .175, .86], [650, .208, .81], [655, .235, .772], [660, .238, .762], [665, .238, .762]
  ];
  const slopes = SHOTS.map((b, i) => [1, 2].map(k => {
    if (i === 0 || i === SHOTS.length - 1) return 0;
    const a = SHOTS[i - 1], c = SHOTS[i + 1];
    const before = (b[k] - a[k]) / (b[0] - a[0]);
    const after = (c[k] - b[k]) / (c[0] - b[0]);
    return before * after > 0 ? 2 / (1 / before + 1 / after) : 0;
  }));
  function framing({ frame }) {
    let right = 1;
    while (SHOTS[right][0] < frame) right++;
    const a = SHOTS[right - 1], b = SHOTS[right];
    const interval = b[0] - a[0], f = (frame - a[0]) / interval;
    const t = f * f * (3 - 2 * f);
    return [1, 2].map(k => a[k] + (b[k] - a[k]) * t + interval * f * (1 - f) *
      ((1 - f) * slopes[right - 1][k - 1] - f * slopes[right][k - 1]));
  }

  function sectionStops({ sections, offset = 0, end, scrollRoot = global }) {
    const nodes = Array.from(sections || []);
    if (nodes.length !== CHAPTERS.length || nodes.some(node => !node || !node.getBoundingClientRect)) return [];
    const page = scrollRoot === global;
    const root = page ? document.scrollingElement || document.documentElement : scrollRoot;
    const y = page ? global.scrollY : root.scrollTop;
    const origin = page ? 0 : root.getBoundingClientRect().top + root.clientTop;
    const gap = Number(typeof offset === 'function' ? offset() : offset) || 0;
    const toPage = edge => y + edge - origin - gap;
    const positions = nodes.map(node => toPage(node.getBoundingClientRect().top));
    positions.push(toPage((end || nodes[nodes.length - 1]).getBoundingClientRect().bottom));
    const limit = Math.max(0, root.scrollHeight - root.clientHeight);
    const first = clamp(positions[0], 0, limit), last = clamp(positions[6], first, limit);
    if (last <= first) return [];
    const minGap = Math.min(24, (last - first) / 12);
    positions[0] = first;
    positions[6] = last;
    for (let i = 1; i < 6; i++) {
      positions[i] = clamp(positions[i], positions[i - 1] + minGap, last - (6 - i) * minGap);
    }
    return positions.map((top, i) => ({ frame: i < 6 ? CHAPTERS[i][0] : FRAMES - 1, top }));
  }

  function optionsFrom(previous, patch) {
    const next = Object.assign({}, previous);
    for (const key of Object.keys(patch)) {
      if (!own(DEFAULTS, key)) throw new TypeError('Option KRONOS inconnue : ' + key);
      const value = key === 'power' || key === 'motors' ? Number(patch[key]) : patch[key];
      if ((key === 'power' && ![250, 300].includes(value)) ||
          ((key === 'dual' || key === 'batteries') && typeof value !== 'boolean') ||
          (key === 'motors' && ![1, 2, 3, 4].includes(value)) ||
          (key === 'color' && !own(COLORS, value)) || (key === 'screen' && !own(SCREENS, value))) {
        throw new RangeError('Valeur incorrecte pour ' + key + ' : ' + value);
      }
      next[key] = value;
    }
    return next;
  }

  function nativePowerView(assets, { frame, color, motors }) {
    const row = assets && assets.frames && assets.frames[motors] && assets.frames[motors][color];
    if (!row || !own(row, frame)) return null;
    const entry = row[frame];
    if (entry === null) return { layers: [] };
    if (typeof entry === 'string') return { path: 'power250/' + entry, painted: true };
    if (!entry || !entry.path) return null;
    if (!entry.rect) return { path: 'power250/' + entry.path, painted: true };
    return { layers: [{ path: 'power250/' + entry.path, rect: entry.rect }] };
  }

  function mount(config) {
    const { canvas, track } = config;
    if (!canvas || !track) throw new TypeError('Le canevas et la zone de défilement sont requis.');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Le canevas 2D est indisponible.');
    const variants = config.variants || global.WEENAV_VARIANTES;
    const paints = config.paints || global.WEENAV_TEINTES;
    if (!variants || !paints || !paints.patches || !paints.overlays) throw new Error('Les manifestes des vues et des teintes doivent être chargés avant le lecteur.');
    const cabin = config.consoleV2 || global.KRONOS_CONSOLE_V2;
    const batteriesV2 = config.batteriesV2 || global.WEENAV_BATTERIES_V2;
    const garmin = config.garmin || global.WEENAV_GARMIN;
    const hatch = config.hatch || global.WEENAV_TRAPPE;
    const mediaURL = config.resolveImageURL || global.WEENAV_KRONOS_MEDIA_URL;
    const url = new URL(config.baseURL || './', document.baseURI);
    if (!url.pathname.endsWith('/')) url.pathname += '/';
    const motion = global.matchMedia('(prefers-reduced-motion: reduce)');
    const scrollRoot = config.scrollRoot || global;
    const pageScroll = scrollRoot === global;
    const anchorStyle = track.style && track.style.overflowAnchor;
    if (track.style) track.style.overflowAnchor = 'none';
    const english = /^en(?:-|$)/i.test(config.locale || document.documentElement.lang || 'fr');
    const panorama = config.stageFit === 'panorama';
    const currentY = () => pageScroll ? global.scrollY : scrollRoot.scrollTop;
    const viewportHeight = () => pageScroll ? document.documentElement.clientHeight : scrollRoot.clientHeight;
    let choices = optionsFrom(DEFAULTS, config.initial || {});
    let poseAnchor = null;
    // Compress the short turn from the measured starboard profile and bypass the
    // complete battery installation when the supply comes from the boat owner.
    function filmTime(frame, supplied = choices.batteries) {
      const n = clamp(frame, FIRST, FRAMES - 1);
      if (n <= ORBIT_END) return (n - FIRST) * ORBIT_TICKS / (ORBIT_END - FIRST);
      const skip = supplied ? 0 : clamp(n - (BAY_START - 1), 0, BAY_END - (BAY_START - 1));
      return ORBIT_TICKS + n - ORBIT_END - skip;
    }
    function filmFrame(time, backwards = false) {
      if (time <= ORBIT_TICKS) return clamp(FIRST + time * (ORBIT_END - FIRST) / ORBIT_TICKS, FIRST, ORBIT_END);
      const frame = ORBIT_END + time - ORBIT_TICKS;
      const split = BAY_START - 1;
      return clamp(!choices.batteries && (frame > split || frame === split && !backwards)
        ? frame + BAY_END - split : frame, FIRST, FRAMES - 1);
    }
    function timelineStops(physical) {
      const first = physical[0], last = physical[physical.length - 1];
      const rest = physical.slice(1).filter(p => p.frame > 149 &&
        (choices.batteries || p.frame < BAY_START || p.frame >= BAY_END));
      const after = rest[0] || last;
      const transom = physical.find(p => p.frame === 149);
      const reach = Math.min(global.innerWidth <= 760 ? 76 : 112,
        (after.top - first.top) * .72, transom ? transom.top - first.top : Infinity);
      if (reach <= 0) return [];
      const built = [{frame:FIRST, top:first.top}, {frame:ORBIT_END, top:first.top + reach * 2 / 3},
        {frame:149, top:first.top + reach}, ...rest];
      const points = built.map(p => ({ frame: filmTime(p.frame), top: p.top }))
        .filter((p, i, all) => i === 0 || p.frame > all[i - 1].frame);
      // Preserve the visible pose under the pointer when a selection changes the
      // battery timeline or an exact image is still being decoded.
      if (!poseAnchor) return points;
      const before = points.filter(p => p.top < poseAnchor.top && p.frame < poseAnchor.frame);
      const afterAnchor = points.filter(p => p.top > poseAnchor.top && p.frame > poseAnchor.frame);
      return before.length && afterAnchor.length ? [...before, poseAnchor, ...afterAnchor] : points;
    }
    function computeStops() {
      if (config.getScrollStops) {
        const custom = config.getScrollStops();
        if (Array.isArray(custom) && custom.length >= 2 && (custom[0].frame === 0 || custom[0].frame === FIRST) && custom[custom.length - 1].frame === FRAMES - 1 &&
            custom.every((p, i) => Number.isFinite(p.top) && Number.isInteger(p.frame) &&
              (i === 0 || p.frame > custom[i - 1].frame && p.top > custom[i - 1].top))) return timelineStops(custom);
      }
      const stickyTop = Number(typeof config.stickyTop === 'function' ? config.stickyTop() : config.stickyTop) || 0;
      const area = track.getBoundingClientRect();
      const rootTop = pageScroll ? 0 : scrollRoot.getBoundingClientRect().top + scrollRoot.clientTop;
      const start = currentY() + area.top - rootTop - stickyTop;
      return timelineStops([{ frame: FIRST, top: start }, { frame: FRAMES - 1, top: start + Math.max(1, area.height - viewportHeight() + stickyTop) }]);
    }
    let stops = computeStops();
    function interpolate(value, from, to) {
      if (value <= stops[0][from]) return stops[0][to];
      for (let i = 1; i < stops.length; i++) {
        const a = stops[i - 1], b = stops[i];
        if (value <= b[from]) return a[to] + (b[to] - a[to]) * (value - a[from]) / (b[from] - a[from]);
      }
      return stops[stops.length - 1][to];
    }

    let index = FIRST, direction = 1, closed = false, current, candidates = [];
    let paintedView = null, requireExact = true, paintedState = '';
    let lastY = currentY(), scrollRaf = 0, renderRaf = 0, tweenRaf = 0;
    const sources = new Map(), pending = new Map(), failures = new Map(), recent = new Map();
    const neededNow = new Set(), requestedAhead = new Set();
    let bytes = 0, lastError = '', retryTimer = 0, playing = false, playRaf = 0;
    let clockStarted = 0, clockFrame = FIRST;
    let shown = null, nextImage = null, fromImage = null, blendStart = 0, duration = 0, lastPaint = -Infinity;
    let bayBlend = false;
    const makeSurface = () => document.createElement('canvas');
    const target = makeSurface(), previous = makeSurface();
    const targetCtx = target.getContext('2d'), previousCtx = previous.getContext('2d');
    const photo = panorama ? makeSurface() : null;
    const photoCtx = photo && photo.getContext('2d');

    function resolve(frame) {
      const { motors, screen, color, power, dual, batteries } = choices;
      const variant = variants[motors + '-' + screen];
      const path = variant && variant[frame] || 'systeme/' + pad(frame) + '.webp';
      const row = paints.patches[paints.overlays[path]];
      const colorLayer = row && row[color];
      const request = { frame, path, preview: null, power, color, motors, screen, dual, batteries };
      const powerView = power === 300 ? null : config.resolvePower ? config.resolvePower(request) :
        nativePowerView(config.power250 || global.KRONOS_POWER_250, request);
      const representedPower = power === 300 || powerView ? power : 300;
      const base = powerView && powerView.path || path;
      const layers = colorLayer && !(powerView && powerView.painted) ? [colorLayer] : [];
      if (powerView && powerView.layers) layers.push(...powerView.layers);
      const supply = batteriesV2 && batteriesV2[batteries ? 'with' : 'without'];
      const batteryFrames = supply && supply.frames;
      const byMotor = batteryFrames && batteryFrames[motors];
      const battery = byMotor && own(byMotor, frame) ? byMotor[frame] : batteryFrames && batteryFrames.commun && batteryFrames.commun[frame];
      if (battery) layers.push(battery);
      const worldLayers = layers.length;
      const consoleKey = motors + '-' + screen + '-' + (dual ? 'double' : 'simple');
      const consoles = cabin && cabin.frames && cabin.frames[consoleKey];
      const equipment = consoles && consoles[frame];
      if (equipment) {
        layers.push({ path: 'options/console-v2/' + equipment.path, rect: equipment.rect });
        const bayAtHelm = equipment.batteryLayers && equipment.batteryLayers[batteries ? 'with' : 'without'];
        if (bayAtHelm) layers.push({ path: 'options/console-v2/' + bayAtHelm.path, rect: bayAtHelm.rect });
      }
      const fringeByPower = cabin && cabin.motorFringe && cabin.motorFringe[motors];
      const fringeByColor = fringeByPower && fringeByPower[power] && fringeByPower[power][color];
      const fringe = fringeByColor && fringeByColor[frame];
      if (fringe) layers.push({ path: 'options/console-v2/' + fringe.path, rect: fringe.rect });
      // All three passes use the final camera. The hull shown inside the
      // Garmin app is painted last when it overlaps the former roof hatch.
      const bezelLayers = garmin?.frames?.[consoleKey]?.[frame]?.filter(
        layer => layer.batteries === undefined || layer.batteries === batteries
      );
      if (bezelLayers) layers.push(...bezelLayers.filter(layer => !layer.overHatch));
      const roofLayer = hatch?.frames?.[consoleKey + (batteries ? '-with' : '-without')]?.[frame];
      if (roofLayer) layers.push(roofLayer);
      if (bezelLayers) layers.push(...bezelLayers.filter(layer => layer.overHatch));
      const key = [base, ...layers.map(layer => layer.path + '@' + layer.rect.join(','))].join('|') +
        (equipment && equipment.baseRect ? '/lens:' + equipment.baseRect.join(',') : '') + (panorama ? '/' + frame : '');
      return { frame, base, layers, worldLayers, baseRect: equipment && equipment.baseRect, key, representedPower, choices,
        group: [power, color, motors, screen, dual, batteries].join('/') };
    }

    function stateFor(view) {
      const selected = view ? view.choices : choices, frame = view ? view.frame : index;
      let chapterIndex = CHAPTERS.length - 1;
      while (chapterIndex > 0 && CHAPTERS[chapterIndex][0] > frame) chapterIndex--;
      const emptyBay = !selected.batteries && frame >= BAY_START && frame < BAY_END;
      if (emptyBay) chapterIndex = 2;
      else if (!selected.batteries && chapterIndex === 2) chapterIndex = 1;
      const chapter = emptyBay ? (english ? 'Empty forward battery bay' : 'Cale avant sans batteries ZYONIX') :
        english ? EN_CHAPTERS[chapterIndex] : chapterIndex === 1 && selected.motors > 1 ? 'Pose des moteurs' : CHAPTERS[chapterIndex][1];
      const representedPower = view ? view.representedPower : selected.power;
      const note = representedPower === selected.power ? '' : (english ? 'KRONOS ' + representedPower + ' shown in this view.' : 'Vue du KRONOS ' + representedPower + ' pour cette étape.');
      return Object.assign({}, selected, { frame, firstFrame: FIRST, progress: filmTime(frame, selected.batteries) / filmTime(FRAMES - 1, selected.batteries),
        chapter, chapterIndex, preview: null, playing, doris: selected.motors === 1 ? 'simple' : 'double',
        representedPower, representationNote: note });
    }
    const getState = () => stateFor(current);

    function announcePaint(view) {
      paintedView = view;
      const code = view.group + ':' + view.frame;
      if (paintedState === code) return;
      paintedState = code;
      const s = stateFor(view);
      const paint = english ? EN_COLORS[s.color] + ' · ' + s.color.toUpperCase().replace('-', ' ') : COLORS[s.color];
      const count = s.motors + (english ? (s.motors === 1 ? ' motor' : ' motors') : (s.motors === 1 ? ' moteur' : ' moteurs'));
      let label = 'KRONOS ' + s.representedPower + ', ' + paint + '. ' + count + '. ' + s.chapter + '.';
      if (s.chapterIndex === 4) {
        label += ' ' + (s.dual ? '2 × ' : '') + SCREENS[s.screen].replace(' pouces', english ? ' inches' : ' pouces') +
          ', DORIS ' + (english ? (s.motors === 1 ? 'single' : 'dual') : s.doris) + '.';
      }
      canvas.setAttribute('aria-label', label);
      if (config.onPaint) config.onPaint(s);
    }
    function describe() { if (config.onChange) config.onChange(getState()); }

    function imageReady(path) {
      return sources.get(path);
    }
    function ready(view) {
      return imageReady(view.base) && view.layers.every(layer => imageReady(layer.path));
    }
    function imageFor(path) {
      const hit = sources.get(path);
      if (hit) { sources.delete(path); sources.set(path, hit); }
      return hit.image;
    }
    function storeImage(path, image) {
      const cost = image.naturalWidth * image.naturalHeight * 4;
      sources.set(path, { image, cost }); bytes += cost;
      const limit = (global.innerWidth <= 760 ? 48 : 96) * 1024 * 1024;
      if (bytes > limit) {
        // One Retina view may require several images before its first paint.
        // Keep that complete set until a different pose is requested.
        for (const [name, item] of sources) {
          if (bytes <= limit) break;
          if (neededNow.has(name)) continue;
          bytes -= item.cost;
          sources.delete(name);
        }
      }
    }

    function load(path, exact) {
      const image = new Image();
      image.decoding = 'async';
      if ('fetchPriority' in image) image.fetchPriority = exact ? 'high' : 'low';
      const record = { image };
      pending.set(path, record);
      const finish = ok => {
        if (closed || pending.get(path) !== record) return;
        pending.delete(path);
        if (ok) { failures.delete(path); storeImage(path, image); }
        else {
          const tries = (failures.get(path) || {}).tries || 0;
          failures.set(path, { tries: tries + 1, at: performance.now() });
          if (tries < 2) { clearTimeout(retryTimer); retryTimer = setTimeout(schedule, 1200); }
        }
        schedule();
      };
      image.onerror = () => finish(false);
      image.onload = () => {
        if (image.decode) image.decode().then(() => finish(true), () => finish(image.naturalWidth > 0));
        else finish(true);
      };
      image.src = mediaURL ? mediaURL(path) : new URL(path, url).href;
    }

    // Préchargement en tâche de fond (Weenav, 29/11/2026) : sur un serveur distant, l'anticipation de 4 images
    // ne suffit pas. On remplit le cache HTTP avec les images des WARM_AHEAD frames suivantes de la configuration
    // affichée, dans le sens du défilement, avec WARM_PARALLEL téléchargements à la fois.
    const WARM_AHEAD = config.warmAhead || (global.innerWidth <= 760 ? 240 : FRAMES), WARM_BACK = 12, WARM_PARALLEL = config.warmParallel || 10;
    const warmed = new Set(); let warmQueue = [], warmActive = 0, warmKey = '';
    function urlOf(path) { return mediaURL ? mediaURL(path) : new URL(path, url).href; }
    function warmPump() {
      while (!closed && warmActive < WARM_PARALLEL && warmQueue.length) {
        const path = warmQueue.shift();
        if (warmed.has(path) || sources.has(path) || pending.has(path)) continue;
        warmed.add(path); warmActive++;
        const img = new Image(); img.decoding = 'async';
        if ('fetchPriority' in img) img.fetchPriority = 'low';
        img.onload = img.onerror = () => { warmActive--; warmPump(); };
        img.src = urlOf(path);
      }
    }
    // Liste des fichiers de chaque frame, calculée une seule fois par configuration (évite ~600 resolve() pendant le scroll).
    let warmGroup = '', warmPaths = null;
    function pathsFor(f) {
      if (!warmPaths[f]) { const v = resolve(f); warmPaths[f] = [v.base, ...v.layers.map(l => l.path)]; }
      return warmPaths[f];
    }
    function warmFrom(frame) {
      if (closed || !current) return;
      if (current.group !== warmGroup) { warmGroup = current.group; warmPaths = []; warmKey = ''; }
      const key = Math.round(frame / 8) + ':' + direction;
      if (key === warmKey) return;
      warmKey = key;
      // D'abord le voisinage immédiat dans les deux sens (après un changement d'option, on peut repartir en arrière),
      // puis la suite du parcours dans le sens du défilement.
      const order = [];
      for (let k = 1; k <= 24; k++) { order.push(frame + k * direction, frame - k * direction); }
      for (let k = 25; k <= WARM_AHEAD; k++) order.push(frame + k * direction);
      for (let k = 25; k <= WARM_BACK + 24; k++) order.push(frame - k * direction);
      const list = [];
      const stepF = config.filmStep || 2;
      for (const f of order) if (f >= FIRST && f < FRAMES && (f % stepF === 0 || Math.abs(f - frame) <= 3)) for (const p of pathsFor(f)) if (!warmed.has(p) && !sources.has(p)) list.push(p);
      warmQueue = list;
      warmPump();
    }
    function fit(surface) {
      const box = canvas.getBoundingClientRect();
      const ratio = Math.min(global.devicePixelRatio || 1, 3);
      const physical = Math.min(box.width || 900, (box.height || 1200) * .75);
      let width = clamp(Math.ceil(physical * ratio), 120, 900);
      let height = Math.round(width * 4 / 3);
      if (panorama) {
        const w = Math.max(1, box.width), h = Math.max(1, box.height);
        const pixelBudget = global.innerWidth <= 760 ? 2600000 : 4400000;
        const scale = Math.min(ratio, 2880 / w, 2400 / h, Math.sqrt(pixelBudget / (w * h)));
        width = Math.max(1, Math.round(w * scale));
        height = Math.max(1, Math.round(h * scale));
      }
      if (surface.width === width && surface.height === height) return false;
      surface.width = width; surface.height = height;
      return true;
    }
    function compose(context, view, base, w, h) {
      context.imageSmoothingQuality = 'high';
      context.clearRect(0, 0, w, h);
      const b = view.baseRect;
      const dx = b ? b[0] * w / 900 : 0, dy = b ? b[1] * h / 1200 : 0;
      const dw = b ? b[2] * w / 900 : w, dh = b ? b[3] * h / 1200 : h;
      context.drawImage(base, dx, dy, dw, dh);
      for (let i = 0; i < view.layers.length; i++) {
        const layer = view.layers[i];
        const [x, y, pw, ph] = layer.rect;
        if (b && i < view.worldLayers) {
          context.drawImage(imageFor(layer.path), dx + x * dw / 900, dy + y * dh / 1200, pw * dw / 900, ph * dh / 1200);
        } else {
          context.drawImage(imageFor(layer.path), x * w / 900, y * h / 1200, pw * w / 900, ph * h / 1200);
        }
      }
    }

    function studioFill(y, height) {
      // Sample the gradient used in the original CAD studio at the portrait's perimeter.
      const gradient = targetCtx.createLinearGradient(0, y, 0, y + height);
      for (const fraction of [0, .25, .5, .75, 1]) {
        const light = .745 - .18 * fraction - .12 * (fraction - .28) ** 2;
        const rgb = [219 + 36 * light, 230 + 27 * light, 232 + 25 * light].map(Math.round);
        gradient.addColorStop(fraction, 'rgb(' + rgb.join(',') + ')');
      }
      return gradient;
    }
    function softenCrop(width) {
      if (width < 1) return;
      // Only the extreme cropped edge of the original can fade. No scene pixel is
      // sampled or stretched into the empty studio, including the opposite edge.
      const edge = photoCtx.createLinearGradient(0, 0, photo.width, 0);
      const span = width / photo.width;
      for (const [at, alpha] of [[0, 1], [.25, .844], [.5, .5], [.75, .156], [1, 0]]) {
        const colour = 'rgba(0,0,0,' + alpha + ')';
        edge.addColorStop(at * span, colour);
        edge.addColorStop(1 - at * span, colour);
      }
      photoCtx.globalCompositeOperation = 'destination-out';
      photoCtx.fillStyle = edge;
      photoCtx.fillRect(0, 0, photo.width, photo.height);
      photoCtx.globalCompositeOperation = 'source-over';
    }
    function drawTarget(view) {
      const base = imageFor(view.base), w = target.width, h = target.height;
      if (!panorama) { compose(targetCtx, view, base, w, h); return; }
      const nw = Math.max(900, base.naturalWidth), nh = Math.round(nw * 4 / 3);
      if (photo.width !== nw || photo.height !== nh) { photo.width = nw; photo.height = nh; }
      compose(photoCtx, view, base, nw, nh);
      const [top, bottom] = framing(view);
      const scale = Math.min(w / nw, h / ((bottom - top) * nh));
      const pw = scale * nw, ph = scale * nh;
      const x = (w - pw) / 2, y = h / 2 - (top + bottom) * ph / 2;
      targetCtx.fillStyle = studioFill(y, ph);
      targetCtx.fillRect(0, 0, w, h);
      softenCrop(Math.min(nw * .04, x / scale));
      targetCtx.imageSmoothingQuality = 'high';
      targetCtx.drawImage(photo, x, y, pw, ph);
    }
    function drawBlend(now) {
      tweenRaf = 0;
      if (closed || !nextImage) return;
      const t = !duration || motion.matches ? 1 : clamp((now - blendStart) / duration, 0, 1);
      ctx.globalCompositeOperation = 'copy'; ctx.globalAlpha = t === 1 ? 1 : 1 - t;
      ctx.drawImage(t === 1 ? target : previous, 0, 0);
      if (t > 0 && t < 1) {
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = t;
        ctx.drawImage(target, 0, 0);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      if (t < 1) {
        announcePaint(t < .5 && fromImage ? fromImage : nextImage);
        tweenRaf = requestAnimationFrame(drawBlend);
      }
      else { const finished = nextImage; nextImage = null; bayBlend = false; announcePaint(finished); }
    }
    function sideOfBayCut(frame) {
      if (frame >= BAY_START - 6 && frame < BAY_START) return -1;
      if (frame >= BAY_END && frame <= BAY_END + 6) return 1;
      return 0;
    }
    function paint(view) {
      const resized = fit(canvas);
      if (!resized && shown && shown.key === view.key) {
        shown = view;
        if (nextImage) nextImage = view;
        else announcePaint(view);
        return;
      }
      const now = performance.now();
      const continuous = !resized && shown && shown.group === view.group && !motion.matches;
      const side = view.choices.batteries ? 0 : sideOfBayCut(view.frame);
      // With the bay omitted, the same camera sees two different deck opacities.
      // Retain one clean source while the new side advances, including in reverse.
      const cross = continuous && side && sideOfBayCut(shown.frame) === -side &&
        Math.abs(filmTime(view.frame, false) - filmTime(shown.frame, false)) < 6;
      const activeBayBlend = continuous && bayBlend && now < blendStart + duration;
      const continueBay = activeBayBlend && side && sideOfBayCut(shown.frame) === side;
      const adjacent = continuous && Math.abs(shown.frame - view.frame) <= 2 * (config.filmStep || 2) && now - lastPaint < 160;
      const blend = cross || continueBay || adjacent;
      if (tweenRaf) cancelAnimationFrame(tweenRaf);
      if (blend && !continueBay) {
        fit(previous);
        previousCtx.globalCompositeOperation = 'copy';
        previousCtx.drawImage(target, 0, 0);
        fromImage = shown;
      }
      fit(target); drawTarget(view);
      if (!continueBay) {
        const reverse = cross && activeBayBlend ? 1 - clamp((now - blendStart) / duration, 0, 1) : 0;
        duration = cross ? 200 : adjacent ? 45 : 0;
        blendStart = now - reverse * duration;
        bayBlend = Boolean(cross);
        if (!blend) fromImage = null;
      }
      lastPaint = now;
      nextImage = view; shown = view; drawBlend(now);
    }

    // ===== Film assemblé (Weenav, 29/11/2026), principe des pages Apple =====
    // En tâche de fond, chaque image paire du parcours est composée une fois (fond + calques) dans un canvas de taille
    // modérée puis compressée en WebP. Pendant le mouvement, le lecteur ne dessine plus qu'UNE image prête par position.
    const BAKE = config.bake !== false;
    const BAKE_BUDGET = global.innerWidth <= 760 ? 900000 : 1600000;
    let bakeGroup = '', bakeSizeKey = '', baked = new Map(), bakeGen = 0, bakedShown = false;
    const bitmaps = new Map(), decoding = new Set();
    global.__kronosBake = () => ({ prets: [...baked.values()].filter(Boolean).length, decodes: bitmaps.size, groupe: bakeGroup, taille: bakeSizeKey });
    function bakeDims() {
      const box = canvas.getBoundingClientRect(), w = Math.max(1, box.width), h = Math.max(1, box.height);
      const sc = Math.min(global.devicePixelRatio || 1, Math.sqrt(BAKE_BUDGET / (w * h)));
      return [Math.max(1, Math.round(w * sc)), Math.max(1, Math.round(h * sc))];
    }
    function loadDecoded(path) {
      return new Promise(res => { const im = new Image(); im.crossOrigin = 'anonymous'; im.decoding = 'async'; im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => res(im)); im.onerror = () => res(null); im.src = urlOf(path); });
    }
    function drawInto(c2, ph0, view, imgs, w, h) {
      const base = imgs.get(view.base);
      const nw = Math.max(900, base.naturalWidth), nh = Math.round(nw * 4 / 3);
      if (ph0.width !== nw || ph0.height !== nh) { ph0.width = nw; ph0.height = nh; } 
      const pc = ph0.getContext('2d'); pc.clearRect(0, 0, nw, nh); pc.imageSmoothingQuality = 'high';
      const b = view.baseRect;
      const dx = b ? b[0] * nw / 900 : 0, dy = b ? b[1] * nh / 1200 : 0, dw = b ? b[2] * nw / 900 : nw, dh = b ? b[3] * nh / 1200 : nh;
      pc.drawImage(base, dx, dy, dw, dh);
      view.layers.forEach((layer, i) => {
        const im = imgs.get(layer.path); if (!im) return;
        const [x, y, lw, lh] = layer.rect;
        if (b && i < view.worldLayers) pc.drawImage(im, dx + x * dw / 900, dy + y * dh / 1200, lw * dw / 900, lh * dh / 1200);
        else pc.drawImage(im, x * nw / 900, y * nh / 1200, lw * nw / 900, lh * nh / 1200);
      });
      const [top, bottom] = framing(view);
      const scale = Math.min(w / nw, h / ((bottom - top) * nh));
      const pw = scale * nw, ph = scale * nh, x = (w - pw) / 2, y = h / 2 - (top + bottom) * ph / 2;
      const g = c2.createLinearGradient(0, y, 0, y + ph);
      for (const fraction of [0, .25, .5, .75, 1]) {
        const light = .745 - .18 * fraction - .12 * (fraction - .28) ** 2;
        g.addColorStop(fraction, 'rgb(' + [219 + 36 * light, 230 + 27 * light, 232 + 25 * light].map(Math.round).join(',') + ')');
      }
      c2.fillStyle = g; c2.fillRect(0, 0, w, h);
      const fade = Math.min(nw * .04, x / scale);
      if (fade >= 1) {
        const edge = pc.createLinearGradient(0, 0, nw, 0), span = fade / nw;
        for (const [at, alpha] of [[0, 1], [.25, .844], [.5, .5], [.75, .156], [1, 0]]) { const col = 'rgba(0,0,0,' + alpha + ')'; edge.addColorStop(at * span, col); edge.addColorStop(1 - at * span, col); }
        pc.globalCompositeOperation = 'destination-out'; pc.fillStyle = edge; pc.fillRect(0, 0, nw, nh); pc.globalCompositeOperation = 'source-over';
      }
      c2.imageSmoothingQuality = 'high'; c2.drawImage(ph0, x, y, pw, ph);
    }
    function nextToBake() {
      // Image paire la plus proche de la position, en privilégiant le sens du défilement.
      const from = Math.round(index / 2) * 2;
      for (let k = 0; k < FRAMES; k += 2) for (const f of [from + k * direction, from - k * direction]) {
        if (f < FIRST || f >= FRAMES || baked.has(f)) continue;
        if (!choices.batteries && f >= BAY_START && f < BAY_END) continue;
        return f;
      }
      return undefined;
    }
    const BAKE_WORKERS = 4, inBake = new Set();
    let bakeRunning = 0;
    function nextFree() {
      const from = index;
      for (let k = 0; k < FRAMES; k++) for (const f of [from + k * direction, from - k * direction]) {
        if (f < FIRST || f >= FRAMES || baked.has(f) || inBake.has(f)) continue;
        if (!choices.batteries && f >= BAY_START && f < BAY_END) continue;
        return f;
      }
      return undefined;
    }
    async function bakeWorker() {
      const gen = bakeGen, out = document.createElement('canvas'), oc = out.getContext('2d'), ph0 = document.createElement('canvas');
      bakeRunning++;
      try {
        while (!closed && gen === bakeGen) {
          const next = nextFree();
          if (next === undefined) break;
          inBake.add(next);
          const view = resolve(next), paths = [view.base, ...view.layers.map(l => l.path)];
          const imgs = new Map((await Promise.all(paths.map(p => loadDecoded(p).then(im => [p, im])))).filter(e => e[1]));
          if (gen !== bakeGen) break;
          if (!imgs.get(view.base)) { baked.set(next, null); inBake.delete(next); continue; }
          const [w, h] = bakeDims(); if (out.width !== w || out.height !== h) { out.width = w; out.height = h; }
          drawInto(oc, ph0, view, imgs, w, h);
          let blob = null;
          try { blob = await new Promise(r => out.toBlob(r, 'image/jpeg', .86)); } catch (e) { baked.set(next, null); }
          inBake.delete(next);
          if (gen === bakeGen && blob) baked.set(next, blob);
        }
      } finally { bakeRunning--; }
    }
    function bakeLoop() {
      if (!BAKE || closed || !current) return;
      if (nextFree() === undefined) return;
      for (let i = bakeRunning; i < BAKE_WORKERS; i++) bakeWorker();
    }
    function bakeSync() {
      if (!BAKE || !current) return;
      const [w, h] = bakeDims(), size = w + 'x' + h;
      if (current.group !== bakeGroup || size !== bakeSizeKey) {
        bakeGroup = current.group; bakeSizeKey = size; bakeGen++;
        baked = new Map(); inBake.clear(); for (const bm of bitmaps.values()) bm.close && bm.close(); bitmaps.clear(); decoding.clear();
      }
      bakeLoop();
    }
    function bitmapNear(f) {
      // Décode à l'avance quelques images prêtes autour de la position, dans le sens du mouvement.
      for (let k = 0; k <= 14; k++) {
        const g = Math.round(f) + k * direction, blob = baked.get(g);
        if (blob && !bitmaps.has(g) && !decoding.has(g) && global.createImageBitmap) {
          decoding.add(g); const gen = bakeGen;
          createImageBitmap(blob).then(bm => { decoding.delete(g); if (gen === bakeGen) { bitmaps.set(g, bm); schedule(); } else bm.close && bm.close(); }, () => decoding.delete(g));
        }
      }
      for (const key of [...bitmaps.keys()]) if (Math.abs(key - f) > 30) { const bm = bitmaps.get(key); bm.close && bm.close(); bitmaps.delete(key); }
      let best = null, dist = 1e9;
      for (const [key, bm] of bitmaps) { const d = Math.abs(key - f); if (d < dist && d <= 4) { best = [key, bm]; dist = d; } }
      return best;
    }
    function paintBaked(f) {
      const hit = bitmapNear(f);
      if (!hit) return false;
      fit(canvas);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'copy'; ctx.imageSmoothingQuality = 'low';
      ctx.drawImage(hit[1], 0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = 'source-over';
      bakedShown = true; shown = null;
      announcePaint(resolve(hit[0]));
      return true;
    }
    function flush() {
      renderRaf = 0;
      if (closed || !current) return;
      const now = performance.now();
      const usable = path => {
        const prior = failures.get(path);
        return !prior || (now - prior.at > 1100 && prior.tries < 3);
      };
      // The current frame has priority over any speculative request.
      const work = new Set();
      for (const v of candidates) { work.add(v.base); for (const l of v.layers) work.add(l.path); }
      for (const path of work) {
        const exactAsset = neededNow.has(path);
        if (pending.size >= (exactAsset ? 16 : 10)) continue; // Weenav 29/11 : 6/4 trop bas quand le film défile vite
        if (!exactAsset && requestedAhead.has(path)) continue;
        if (!sources.has(path) && !pending.has(path) && usable(path)) {
          if (!exactAsset) requestedAhead.add(path);
          load(path, exactAsset);
        }
      }
      bakeSync();
      if (BAKE && moving() && paintBaked(current.frame)) return;
      let best = ready(current) ? current : null;
      if (!best && !requireExact) {
        let distance = shown && shown.group === current.group ? Math.abs(shown.frame - current.frame) : Infinity;
        for (const v of recent.values()) {
          const delta = Math.abs(v.frame - current.frame);
          if (v.group === current.group && delta < distance && ready(v)) { best = v; distance = delta; }
        }
      }
      if (best) { paint(best); lastError = ''; }
      const failedPath = [current.base, ...current.layers.map(l => l.path)].find(p => failures.has(p));
      if (failedPath && lastError !== failedPath && config.onError) {
        lastError = failedPath;
        config.onError(new Error((english ? 'Image unavailable: ' : 'Image indisponible : ') + failedPath), getState());
      }
    }
    function schedule() {
      if (!closed && !renderRaf) renderRaf = requestAnimationFrame(flush);
    }
    function refresh(emit = true) {
      if (closed) return;
      current = resolve(index);
      neededNow.clear();
      neededNow.add(current.base);
      for (const layer of current.layers) neededNow.add(layer.path);
      requestedAhead.clear();
      candidates = [current];
      const offsets = motion.matches ? [1, -1] : [1, -1, 2, 3, -2, 4];
      const local = filmTime(index);
      for (const step of offsets) {
        const value = local + step * direction;
        if (value >= 0 && value <= filmTime(FRAMES - 1)) {
          const f = Math.round(filmFrame(value, step * direction < 0));
          if (f !== index) candidates.push(resolve(f));
        }
      }
      for (const view of candidates) {
        const key = view.group + ':' + view.frame;
        recent.delete(key); recent.set(key, view);
      }
      while (recent.size > 120) recent.delete(recent.keys().next().value); // Weenav 29/11 : plus de vues de repli
      schedule();
      warmFrom(index);
      if (emit) describe();
    }
    function setIndex(value) {
      const n = clamp(Math.round(value), FIRST, FRAMES - 1);
      if (n === index) return;
      direction = n > index ? 1 : -1;
      requireExact = false; index = n; refresh();
    }
    // Weenav 29/11/2026 : lissage du défilement. Une molette avance par crans (~10 images d'un coup) : au lieu de sauter,
    // l'image rejoint la position du scroll en glissant (constante de temps GLIDE_MS). En mouvement rapide, le lecteur
    // n'affiche qu'une image sur 2 ou 4 pour tenir le rythme de décodage, puis l'image exacte à l'arrivée.
    function moving() { try { return glideRaf !== 0 || glideCur !== glideTarget; } catch (e) { return false; } }
    const GLIDE_MS = config.glideMs || 140, GLIDE_MAX = config.glideMax || 110, FILM_STEP = config.filmStep || 2;
    let glideTarget = FIRST, glideCur = FIRST, glideRaf = 0, glideT = 0, glideBack = false;
    function glide(now) {
      glideRaf = 0;
      if (closed) return;
      const dt = Math.min(64, Math.max(1, now - (glideT || now - 16)));
      glideT = now;
      const before = glideCur;
      // Glissement exponentiel, vitesse plafonnée à GLIDE_MAX images/s pour éviter les sauts au départ d'un cran de molette.
      let move = (glideTarget - glideCur) * (1 - Math.exp(-dt / GLIDE_MS));
      const cap = GLIDE_MAX * dt / 1000;
      if (Math.abs(move) > cap) move = Math.sign(move) * cap;
      glideCur += move;
      if (Math.abs(glideTarget - glideCur) < .5) glideCur = glideTarget;
      const speed = Math.abs(glideCur - before) * 1000 / dt;
      // Une image sur FILM_STEP pendant le mouvement (fondu court entre elles), image exacte à l'arrêt.
      const step = glideCur === glideTarget || bitmaps.size ? 1 : speed > 160 ? FILM_STEP * 2 : FILM_STEP;
      const f = step > 1 ? Math.round(glideCur / step) * step : Math.round(glideCur);
      if (Math.round(f) !== index) { direction = f > index ? 1 : -1; requireExact = false; index = clamp(Math.round(f), FIRST, FRAMES - 1); refresh(); }
      if (BAKE && glideCur !== glideTarget && current) paintBaked(glideCur);
      if (glideCur !== glideTarget) glideRaf = requestAnimationFrame(glide);
      else { glideT = 0; bakedShown = false; shown = null; schedule(); }
    }
    function syncScroll() {
      const y = currentY(), delta = y - lastY;
      if (Math.abs(delta) <= .01) return;
      lastY = y;
      if (playing) pause();
      glideBack = delta < 0;
      glideTarget = clamp(filmFrame(interpolate(y, 'top', 'frame'), glideBack), FIRST, FRAMES - 1);
      if (!glideRaf) { if (!glideT) glideCur = index; glideRaf = requestAnimationFrame(glide); }
    }
    function onScroll() {
      if (!scrollRaf) scrollRaf = requestAnimationFrame(() => { scrollRaf = 0; if (!closed) syncScroll(); });
    }
    function positionFrame(frame, movePage) {
      const n = clamp(Math.round(frame), FIRST, FRAMES - 1);
      if (glideRaf) { cancelAnimationFrame(glideRaf); glideRaf = 0; glideT = 0; }
      glideCur = glideTarget = n;
      setIndex(n);
      if (movePage) {
        scrollRoot.scrollTo({ top: interpolate(filmTime(n), 'frame', 'top'), behavior: 'instant' });
        lastY = currentY();
      }
    }
    function seekFrame(frame, { scroll = true } = {}) {
      if (closed || !Number.isFinite(frame)) return;
      pause();
      positionFrame(frame, scroll);
    }
    function pause() {
      if (nextImage && !closed) { cancelAnimationFrame(tweenRaf); drawBlend(blendStart + duration); }
      if (!playing) return;
      cancelAnimationFrame(playRaf); playRaf = 0; playing = false;
      if (!closed) describe();
    }
    function play() {
      if (playing || closed) return;
      if (index === FRAMES - 1) positionFrame(FIRST, true);
      clockStarted = performance.now(); clockFrame = index;
      playing = true; describe();
      function tick(time) {
        if (closed || !playing) return;
        const elapsed = Math.floor((time - clockStarted) * 30 / 1000);
        const next = elapsed ? Math.round(filmFrame(filmTime(clockFrame) + elapsed)) : clockFrame;
        if (next !== index) positionFrame(next, true);
        if (next < FRAMES - 1) playRaf = requestAnimationFrame(tick);
        else pause();
      }
      playRaf = requestAnimationFrame(tick);
    }
    function freezeVisible() {
      if (!paintedView) return index;
      if (nextImage) {
        cancelAnimationFrame(tweenRaf); tweenRaf = 0;
        if (fromImage && paintedView.key === fromImage.key) {
          targetCtx.globalCompositeOperation = 'copy';
          targetCtx.drawImage(previous, 0, 0);
          targetCtx.globalCompositeOperation = 'source-over';
        }
        ctx.globalCompositeOperation = 'copy';
        ctx.drawImage(target, 0, 0);
        ctx.globalCompositeOperation = 'source-over';
        shown = paintedView; nextImage = null; fromImage = null; bayBlend = false;
      }
      return paintedView.frame;
    }
    function setOptions(patch) {
      if (closed) return;
      const next = optionsFrom(choices, patch);
      // A click belongs to the image the visitor can see, even if scrolling already
      // requested an undecoded pose. Re-selecting an active control obeys the same rule.
      lastY = currentY(); requireExact = true;
      const requested = index, visible = freezeVisible();
      const movedBack = visible !== requested;
      const changed = Object.keys(DEFAULTS).some(key => next[key] !== choices[key]);
      if (!changed && !movedBack) return;
      const supplyChanged = next.batteries !== choices.batteries;
      const atScrollPose = Math.abs(lastY - interpolate(filmTime(requested), 'frame', 'top')) <= 2;
      choices = next; index = visible;
      if (supplyChanged || movedBack) {
        poseAnchor = atScrollPose ? { frame: filmTime(index), top: lastY } : null;
        stops = computeStops();
        if (playing) { clockStarted = performance.now(); clockFrame = index; }
      }
      refresh();
    }
    // Kept as a compatibility entry point for older integration pages.
    function clearPreview() {}
    function onKey(e) {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, PageDown: 24, PageUp: -24 };
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      let to = e.key === 'Home' ? FIRST : e.key === 'End' ? FRAMES - 1 : own(step, e.key) ? index + step[e.key] : null;
      if (!choices.batteries && to !== null && to >= BAY_START && to < BAY_END) to = step[e.key] < 0 ? BAY_START - 1 : BAY_END;
      if (to !== null) { e.preventDefault(); seekFrame(to); }
    }
    function layout() { if (!closed) { stops = computeStops(); syncScroll(); refresh(false); } }
    function motionChanged() { if (motion.matches) pause(); layout(); }
    function visibilityChanged() { if (document.hidden) pause(); }
    function scrollGesture() { if (playing) pause(); }
    const observer = global.ResizeObserver ? new ResizeObserver(layout) : null;
    if (observer) { observer.observe(track); observer.observe(canvas); }
    scrollRoot.addEventListener('scroll', onScroll, { passive: true });
    global.addEventListener('resize', layout);
    scrollRoot.addEventListener('wheel', scrollGesture, { passive: true });
    scrollRoot.addEventListener('touchmove', scrollGesture, { passive: true });
    document.addEventListener('visibilitychange', visibilityChanged);
    canvas.addEventListener('keydown', onKey);
    if (motion.addEventListener) motion.addEventListener('change', motionChanged);
    else motion.addListener(motionChanged);
    canvas.setAttribute('role', 'img');
    if (!canvas.hasAttribute('tabindex')) canvas.tabIndex = 0;
    index = Math.round(filmFrame(interpolate(lastY, 'top', 'frame')));
    refresh();
    function destroy() {
      if (closed) return;
      closed = true;
      if (observer) observer.disconnect();
      if (track.style) track.style.overflowAnchor = anchorStyle;
      scrollRoot.removeEventListener('scroll', onScroll);
      global.removeEventListener('resize', layout);
      scrollRoot.removeEventListener('wheel', scrollGesture);
      scrollRoot.removeEventListener('touchmove', scrollGesture);
      document.removeEventListener('visibilitychange', visibilityChanged);
      clearTimeout(retryTimer); pause();
      canvas.removeEventListener('keydown', onKey);
      if (motion.removeEventListener) motion.removeEventListener('change', motionChanged);
      else motion.removeListener(motionChanged);
      for (const id of [renderRaf, scrollRaf, tweenRaf]) if (id) cancelAnimationFrame(id);
      for (const {image} of pending.values()) { image.onload = null; image.onerror = null; }
      pending.clear(); sources.clear(); recent.clear(); failures.clear(); candidates = [];
    }
    return Object.freeze({ setOptions, seekFrame, getState, clearPreview, play, pause, resize: layout, destroy });
  }
  global.WeenavKronos = Object.freeze({ mount, sectionStops });
})(window);
