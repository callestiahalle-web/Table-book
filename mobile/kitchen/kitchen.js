(() => {
  'use strict';
  const root = document.getElementById('tb-atelier'),
    $ = (q) => root.querySelector(q),
    app = $('.tb-app'),
    sheet = $('.sheet'),
    scrim = $('.scrim'),
    msg = $('.message');
  const icons = {
    moon: 'M20.5 14A9 9 0 0 1 10 3.5a9 9 0 1 0 10.5 10.5Z',
    sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42m0-14.14-1.42 1.42m-11.3 11.3-1.42 1.42M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
    wheat:
      'M5 19 17 7M7 17Q1 14 5 9q5 3 2 8Zm0 0q6-2 8 2-6 4-8-2Zm4-4Q5 10 9 5q5 3 2 8Zm0 0q6-2 8 2-6 4-8-2Zm3-3q-1-6 6-7 0 7-6 7Z',
    plant: 'M11 21v-5c0-6 3-10 10-10 0 7-4 9-10 9Zm0 2c0-6-3-9-9-9 0 7 3 9 9 9ZM7 21h9',
    pantry: 'M4 5h16v16H4ZM3 3h18M4 12h16M12 5v7M9 8v1m6-1v1M8 21v-5h3v5m3 0v-6h3v6',
    sofa: 'M4 11V8a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v3M5 18v2m14-2v2M7 14h10v-1a2.5 2.5 0 0 1 5 0v3a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-3a2.5 2.5 0 0 1 5 0Z',
    right: 'm9 6 6 6-6 6',
    close: 'm6 6 12 12M6 18 18 6',
    leaf: 'M20 3C16 7 4 2 4 13a7 7 0 0 0 7 7c10 0 10-12 9-17ZM3 21 15 10',
    more: 'M5 12h.05m6.95 0h.05m6.95 0h.05',
    check: 'm4 12 5 5L20 6',
    drop: 'M12 2c-2 4-7 9-7 13a7 7 0 0 0 14 0c0-4-5-9-7-13ZM8.5 15a4 4 0 0 0 3 3',
    basket: 'M2 10h20l-3 10H5ZM7 10l4-7m6 7-4-7m-3 11 .5 3m3.5-3-.5 3',
    skip: 'm3 5 9 7-9 7Zm10 0 9 7-9 7Z',
    plus: 'M12 5v14M5 12h14',
    gift: 'M5 11h14v10H5zM3 7h18v4H3ZM12 7v14M12 7Q5 7 5 4c0-3 6-3 7 3Zm0 0q7 0 7-3c0-3-6-3-7 3Z',
    info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.3',
    time: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
    store: 'M3 4h18v4H3zm2 4v12h14V8m-9 4h4',
    undo: 'M3 5v6h6M3 11a9 9 0 1 1 2 7',
    heart: 'M12 21 4 13C-3 6 7-1 12 6c5-7 15 0 8 7z',
    swap: 'M3 7h17l-4-4M21 17H4l4 4',
  };
  const ic = (k) =>
    k
      ? '<svg class="ic" aria-hidden="true" viewBox="0 0 24 24"><path d="' +
        icons[k] +
        '" ' +
        (k === 'more' ? 'style="stroke-width:3.3"' : '') +
        '/></svg>'
      : '';
  const button = (a, label, c = '', desc = '', extra = '') =>
    '<button type="button" class="' +
    c +
    '" data-do="' +
    a +
    '" ' +
    (desc ? 'aria-label="' + desc + '" ' : '') +
    extra +
    '>' +
    label +
    '</button>';
  const press = (v) => 'aria-pressed="' + !!v + '"';
  const btn = (a, t, i = '', style = '') => button(a, ic(i) + t, 'action ' + style);
  const coin = '<span class="gold">' + ic('wheat') + '</span>';
  const plants = ['Базилик', 'Клубника', 'Мята', 'Лимон', 'Зелёный лук', 'Черри', 'Ель', 'Мандарин'];
  const lengths = [3, 4, 3, 5, 2, 4, 5, 5],
    price = [8, 10, 8, 12, 0, 10, 12, 14],
    yields = [15, 20, 15, 25, 10, 20, 25, 25];
  const props = [
    'Рыжик',
    'Дымок',
    'Пломбир',
    'Книга',
    'Чайная пара',
    'Корзинка',
    'Лаванда',
    'Панкейки',
    'Свеча',
    'Земляничная кружка',
    'Какао с маршмеллоу',
    'Синий фарфор',
    'Имбирные звёзды',
    'Снежный шар',
    'Пряничный домик',
    'Подарки',
    'Мандарины',
    'Ёлка с гирляндой',
    'Пионы',
    'Кофейник',
    'Фонарь',
    'Блюдо с грушами',
    'Букет трав',
    'Песочные часы',
  ];
  const themes = ['Рождество', 'Прованс', 'Лимонная Италия', 'Современная', 'Средневековая таверна'];
  const tabNames = ['Сад', 'Кладовая', 'Интерьер'],
    binNames = ['Семена', 'Растения', 'Декор', 'Архив'],
    typeNames = ['Стили', 'Декор', 'Котик', 'Детали'];
  const tasks = [
    ['Брускетта с томатами и базиликом', 0],
    ['Китайские томаты с яйцом', 5],
    ['Рыба с лимоном и травами', 3],
  ];
  const bounds = [
    [22, 83, 391, 266],
    [433, 85, 392, 262],
    [836, 84, 402, 271],
    [35, 141, 1465, 401],
    [431, 457, 396, 303],
    [864, 437, 368, 344],
    [39, 816, 324, 405],
    [419, 863, 394, 339],
    [847, 850, 390, 359],
    [24, 58, 386, 312],
    [456, 58, 356, 318],
    [16, 9, 500, 201],
    [528, 2, 523, 209],
    [451, 393, 338, 401],
    [840, 395, 400, 388],
    [26, 800, 359, 438],
    [396, 825, 458, 389],
    [865, 784, 353, 455],
    [12, 31, 489, 457],
    [595, 17, 379, 462],
    [1135, 13, 274, 469],
    [41, 549, 439, 436],
    [563, 521, 414, 482],
    [1144, 532, 274, 455],
  ];
  // The farther worktop is seen at a lower angle. Both views use the
  // same inventory item and the original 1536 × 1024 sheet coordinates.
  const bookOnWorktop = [23, 707, 1486, 185];
  const host = parent.tableBookKitchen;
  const decorPrices = [0, 0, 0, 0, 35, 45, 40, 30, 0, 20, 25, 30, 35, 45, 45, 25, 40, 65, 25, 30, 35, 25, 30, 35],
    stylePrices = [0, 100, 100, 100, 100];
  const holiday = [17, 13, 14, 15, 16];
  const propWidths = [0, 0, 0, 25, 23, 22, 18.5, 22, 19, 17, 16, 22, 22, 19, 22, 19, 23, 23, 20, 17, 12, 20, 18, 12];
  const decorPlaces = ['Стол слева', 'Стол справа', 'Слева от мойки', 'Справа от мойки'];
  // The foreground table is shared. Each painting has its own counter height.
  const worktops = [
    [[10, 61.3], [64.5, 61.3]],
    [[10, 58.6], [64, 58.6]],
    [[11, 60.3], [65, 60.3]],
    [[10, 58.6], [64, 58.6]],
    [[10, 60], [60, 60]],
  ];
  const ui = { tab: 0, bin: 0, type: 0 };
  let s,
    expansionCosts = [],
    revision = -1,
    offline = false,
    busy = false,
    timer,
    focusFrom,
    slot = -1,
    plantSlot = -1,
    nextStage,
    lastRead = 0;
  app.classList.toggle('night', !!host?.dark);
  // Lighting belongs to this device, just like the app theme. Changing it
  // never spends coins or changes the account's room revision.
  const lightKey = 'tablebook:kitchen:light';
  const modes = [['auto', 'Авто', ''], ['day', 'День', 'sun'], ['night', 'Ночь', 'moon']];
  let lighting = 'auto';
  try {
    const stored = localStorage.getItem(lightKey);
    if (modes.some(([mode]) => mode === stored)) lighting = stored;
  } catch { /* The preference still works without storage. */ }
  const moonlit = () => lighting === 'auto' ? !!host?.dark : lighting === 'night';
  function lightPicker() {
    return '<div class="lights" role="group" aria-label="Освещение кухни">' +
      modes.map(([mode, label, icon]) =>
        button('light:' + mode, ic(icon) + label, 'tool', '', press(lighting === mode))).join('') +
      '</div>';
  }
  const plant = (n, cls = '') =>
    '<span aria-hidden="true" class="sprite plant ' +
    cls +
    '" style="background-position:' +
    [1.422, 48.934, 96.801][n % 3] +
    '% ' +
    [0, 47.986, 96.564][Math.floor(n / 3)] +
    '%"></span>';
  function prop(n, place = -1) {
    const book = n === 3;
    const [x, y, w, h] = book && place >= 2 ? bookOnWorktop : bounds[n];
    const plates = n === 11 || n === 12;
    const [width, height] = book || n >= 18 ? [1536, 1024] : plates ? [1064, 214] : [1254, 1254];
    const atlas = book ? ' book' : n >= 18 ? ' accent-item' : plates ? ' tea-plate' : n >= 9 ? ' winter-item' : '';
    return (
      '<span aria-hidden="true" class="sprite prop' + atlas + (n === 20 || n === 8 ? ' lit' : '') + '" style="--ratio:' +
      w / h +
      ';aspect-ratio:' +
      w +
      '/' +
      h +
      ';background-size:' +
      100 * width / w +
      '% ' +
      100 * height / h +
      '%;background-position:' +
      (100 * x) / (width - w) +
      '% ' +
      (100 * y) / (height - h) +
      '%"></span>'
    );
  }
  const mature = (v) => v.age >= lengths[v.id];
  const imageOf = (v) =>
    !v ? '' : !v.age ? plant(8, 'young') : v.age === 1 ? plant(8) : plant(v.id, mature(v) ? '' : 'young');
  const ready = (v) => mature(v) && !v.kept;
  const count = (n) =>
    s.seeds[n] === -1 ? 'Всегда есть' : s.seeds[n] === 0 ? 'Нет семян' : s.seeds[n] + ' шт.';
  const days = (n) => (n === 1 ? '1 день' : n < 5 ? n + ' дня' : n + ' дней');
  const status = (v) =>
    v.kept
      ? 'Украшение'
      : ready(v)
        ? 'Урожай готов'
        : v.age === 0
          ? 'Посажено'
          : v.age === 1
            ? 'Росток'
            : 'Набирает силу';
  function tab(t, sub = 0) {
    trial = null;
    ui.tab = t;
    if (t === 1) ui.bin = sub;
    if (t === 2) ui.type = sub;
    slot = -1;
  }
  function notice(text) {
    clearTimeout(timer);
    msg.textContent = text;
    msg.hidden = false;
    timer = setTimeout(() => {
      msg.hidden = true;
    }, 2600);
  }
  function close() {
    if (scrim.hidden) return;
    scrim.hidden = true;
    $('.tb-content').inert = false;
    sheet.innerHTML = '';
    if (focusFrom?.isConnected) focusFrom.focus({ preventScroll: true });
  }
  function popup(title, body) {
    if (scrim.hidden) focusFrom = document.activeElement;
    msg.hidden = true;
    scrim.hidden = false;
    $('.tb-content').inert = true;
    sheet.innerHTML =
      '<div class="handle"></div><header class="line"><h2 id="tb-sheet-title">' +
      title +
      '</h2>' +
      button('close', ic('close'), 'iconbtn', 'Закрыть') +
      '</header>' +
      body;
    sheet.scrollTop = 0;
    sheet.querySelector('button').focus({ preventScroll: true });
  }
  function detail(pic, title, caption) {
    return (
      '<div class="detail">' +
      pic +
      '<p><b>' +
      title +
      '</b><span class="small">' +
      caption +
      '</span></p></div>'
    );
  }
  function stack(...items) {
    return '<div class="stack">' + items.join('') + '</div>';
  }
  const prompt = (t) => '<p class="small" style="margin:5px 0 13px">' + t + '</p>';
  function tabs(names, sel, action) {
    return (
      '<div class="toolbar">' +
      names.map((a, i) => button(action + ':' + i, a, 'tool', '', press(sel === i))).join('') +
      '</div>'
    );
  }
  function spot(a, label, content, x, y, w, z = '') {
    return button(
      a,
      content || '<span class="emptyspot">' + ic('plus') + '</span>',
      'piece ' + (content ? '' : 'empty'),
      label,
      'style="left:' + (x - w / 2) + '%;bottom:' + (100 - y) + '%;width:' + w + '%;' + z + '"',
    );
  }
  // The 1448 × 1086 paintings share a 1080 × 810 coordinate system with
  // the tap targets and the close-ups in the fitting picker.
  const fittings = [
    {name: 'Посуда', cost: 25, names: ['Сервиз', 'Еловый лес', 'Сердечки']},
    {name: 'Сковородки', cost: 30, names: ['Медь', 'Чугун', 'Сталь']},
    {name: 'Чайник', cost: 20, names: ['Классика', 'Снежинка', 'Горошек']},
    {name: 'Шторы', cost: 35, names: ['Родные', 'Хвоя', 'Бархат']},
    {name: 'Полотенца', cost: 15, names: ['Полоска', 'Клетка', 'Горошек']},
  ];
  // Paint changes only inside these shapes. Each curtain pair shares one
  // finish, as do the hanging towel and the napkin on the table.
  const cottage = [
    'M686 -15H1095V119H686Z',
    'M746 137H939V307L858 348H746Z',
    'M854 370L897 325H1001V466H854Z',
    'M-15 408V196Q29 68 191 33Q160 164 83 234L112 382L47 410Z M520 33Q672 59 691 187L701 408L598 408L611 235Q548 163 520 33Z',
    'M942 539H1056V679H942Z M-15 657L155 697L144 762L85 825H-15Z',
  ];
  const areas = [
    [
      'M776 146V89L819 79L828 24H1070V146Z M766 162H1065V235H766Z',
      'M790 248H968V373L910 398L887 427H790Z',
      'M932 390L966 374V337H1066V478H946Z',
      'M26 435L45 159Q96 100 213 73Q175 215 107 286L135 419Z M514 74Q610 91 673 161L704 436L591 421L610 286Q548 210 514 74Z',
      'M383 500H514V642H383Z M-15 654L172 697L161 756L74 825H-15Z',
    ],
    cottage,
    [
      'M749 -15H1095V141H749Z',
      'M808 161H1010V319L931 329L917 355H808Z',
      'M902 378L935 345H1044V472H910Z',
      'M16 405V197Q47 75 198 43Q166 166 94 259L117 394Z M544 43Q675 70 709 196L717 405L621 395L644 260Q572 167 544 43Z',
      'M952 541H1061V665H952Z M-15 663L160 692L154 752L84 816H-15Z',
    ],
    cottage,
    [
      cottage[0],
      'M741 144H935V260L910 304H870L855 350H741Z',
      'M871 309H907L920 273H997V381H871Z',
      'M13 413L31 208Q49 111 195 54Q165 190 116 266L137 412Z M517 55Q641 101 664 203L684 417H567L581 266Q539 199 517 55Z',
      'M555 519H659V671H555Z M-15 657L155 697L144 762L85 825H-15Z',
    ],
  ];
  // Tap targets are deliberately larger than the silhouettes. The foreground
  // plants, cat and table decorations keep priority over the painted objects.
  const cottageTargets = [[700,0,380,128],[750,132,194,204],[851,329,162,140],[14,70,133,326],[904,535,173,149]];
  const targets = [
    [[756,17,321,221],[780,243,177,181],[934,339,146,153],[35,96,132,324],[370,494,156,149]],
    cottageTargets,
    [[753,0,327,154],[797,155,215,188],[896,345,163,135],[25,88,133,309],[904,530,173,145]],
    cottageTargets,
    [[695,0,385,124],[747,149,181,198],[876,272,124,111],[14,70,133,326],[544,515,129,161]],
  ];
  const rightCurtain = [[580,106,120,310],[559,70,133,326],[583,88,133,309],[559,70,133,326],[551,84,119,318]];
  let fitting = 0, trial = null;
  const installed = k => s.furnishing?.[k] || 0;
  const finish = k => trial !== null && k === fitting ? trial : installed(k);
  const edition = (i, room = s.style) => (moonlit() ? './night' : './room') + room + (i ? '-' + i : '') +
    '.webp?v=' + (room === 4 ? 'hearth' : 'atelier4');
  function paintedDetails(room = s.style, preview = '') {
    // The scene, catalog and purchase dialog may all show the same kitchen.
    const id = (preview || 'scene').replaceAll(' ', '-') + room;
    const layers = [1, 2].map(i => {
      const paths = areas[room].filter((_, k) => finish(k) === i);
      if (!paths.length) return '';
      return '<mask id="' + id + '-wash' + i + '">' +
        '<path filter="url(#' + id + '-edge)" fill="white" d="' + paths.join(' ') + '"/></mask>' +
        '<image width="1080" height="810" href="' + edition(i, room) + '" mask="url(#' + id + '-wash' + i + ')"/>';
    }).join('');
    return '<svg aria-hidden="true" class="' + (preview || 'wash') + '" viewBox="0 0 1080 810">' +
      '<defs><filter id="' + id + '-edge"><feGaussianBlur stdDeviation="2.5"/></filter></defs>' +
      '<image width="1080" height="810" href="' + edition(0, room) + '"/>' + layers + '</svg>';
  }
  function fittingTargets() {
    function target(k, [x, y, w, h], extra = false) {
      // Keep the tap center above the outer pots without cropping the swatch.
      if (k === 3 && s.pots.length > 2) h = Math.min(h, 300 - y);
      return button('fitting:' + k, '', 'fitting-target', 'Изменить. ' + fittings[k].name,
        (extra ? 'tabindex="-1" ' : '') + 'data-finish="' + finish(k) + '" style="left:' + x/10.8 +
        '%;top:' + y/8.1 + '%;width:' + w/10.8 + '%;height:' + h/8.1 + '%"');
    }
    // Keep the exposed upper fold accessible above the foreground decorations.
    const towel = s.style === 0 ? [362, 467, 139, 131] : s.style === 4 ? [561, 522, 98, 109] : null;
    return targets[s.style].map((rect, k) => target(k, k === 4 && towel ? towel : rect)).join('') +
      target(3, rightCurtain[s.style], true) + target(4, [0,662,136,127], true);
  }
  function fittingPanel() {
    const {name, names, cost} = fittings[fitting];
    const chosen = finish(fitting);
    const owns = i => i === 0 || s.finishes?.includes(fitting * 2 + i);
    const switching = installed(fitting) !== chosen;
    const chips = fittings.map(({name}, k) =>
      button('fitting:' + k, name, 'fit-chip', '', press(k === fitting))).join('');
    const rect = targets[s.style][fitting];
    // Keep towel hems and the arched handle of the tavern kettle in view.
    let crop = 'xMidYMid slice';
    if (fitting === 4) crop = s.style === 0 || s.style === 4 ? 'xMidYMid meet' : 'xMaxYMid meet';
    if (fitting === 2 && s.style === 4) crop = 'xMidYMid meet';
    const previews = names.map((label, i) => {
      const picture = '<svg aria-hidden="true" class="fit-picture" viewBox="' + rect.join(' ') +
        '" preserveAspectRatio="' + crop + '"><image width="1080" height="810" href="' +
        edition(i) + '"/></svg>';
      const sub = i === installed(fitting) ? 'На кухне' : owns(i) ? 'В наличии' : cost + ' монет';
      return button('try:' + i, picture + '<b>' + label + '</b><small class="small">' + sub + '</small>',
        'tile fit-choice' + (i === chosen ? ' chosen' : ''), '', press(i === chosen));
    }).join('');
    let apply = '';
    if (switching) {
      const owned = owns(chosen);
      const label = owned ? 'Применить' : 'Купить и применить · ' + cost + ' монет';
      apply = '<div class="fit-apply">' +
        (!owned && s.coins < cost ? btn('go:0', 'Не хватает монет · В сад', 'plant', 'alt') :
          button('furnish:' + chosen + ':' + fitting, label, 'action', '', offline ? 'disabled' : '')) +
        button('cancel-fit', ic('undo'), 'iconbtn', 'Отменить примерку') + '</div>';
    }
    return '<div class="fit-types" role="group" aria-label="Что поменять">' + chips +
      '</div><div class="shelf fit-choices" role="group" aria-label="' + name + '">' + previews + '</div>' +
      apply + '<p class="small help">' + (switching ? 'Примерка. ' : 'Нажми на образец для примерки. ') +
      'Покупка действует во всех стилях кухни.</p>';
  }
  function scenery() {
    let r = $('.tb-scene');
    r.classList.toggle('moonlit', moonlit());
    r.setAttribute('aria-label', 'Кухня. ' + themes[s.style] + (moonlit() ? '. Ночь' : '. День'));
    let html = button('go:2:0', '', 'painting', 'Выбрать стиль кухни');
    html += paintedDetails() + fittingTargets();
    const low = [53.1, 49.2, 50.0, 49.2, 49.8][s.style];
    const slots = s.pots.length;
    // Reserve the gap in the middle for the tap, which is in front of the sill.
    const centers = slots === 2 ? [[20,49], [18,47], [18,50], [18,47], [18,47]][s.style] :
      slots === 3 ? [11.5, 27, 50] : [11.5, 26.5, 43, 58];
    s.pots.forEach((v, i) => {
      const w = slots > 2 || !v ? 15 : mature(v) ? 18 : 17;
      html += spot(
        'plot:' + i,
        placeName(i) + '. ' + (v ? plants[v.id] + '. ' + status(v) : 'Посадить растение'),
        imageOf(v),
        centers[i],
        low,
        w,
      );
    });
    // Leave the oven handle and the towel accessible behind the sleeping cat.
    const catPosition = s.style === 0 ? [80, 94.7, 32] : [75, 95.4, 24];
    html += spot('go:2:2', 'Котик. ' + props[s.cat], prop(s.cat), ...catPosition);
    const arranging = ui.tab === 2 && ui.type === 1;
    const places = [[26, 96], [51, 92.5], ...worktops[s.style]];
    s.table.forEach((v, i) => {
      if (i >= 2 && v == null && !arranging) return;
      let [x, y] = places[i];
      let width = i >= 2 ? 14 : v == null ? 20 : propWidths[v];
      if (v === 3) {
        // Keep both covers entirely on the tabletop or the narrower worktop.
        y = i >= 2 ? y + 0.6 : 96;
        if (i >= 2) width = 17;
      } else if (s.style === 4 && i === 1) {
        // Leave the towel on the cabinet visible behind tall table decorations.
        x = 46.5;
        width = Math.min(width, 16);
      }
      html += spot(
        'table:' + i,
        decorPlaces[i] + '. ' + (v == null ? 'Поставить украшение' : props[v] + '. Переставить, заменить или убрать'),
        v == null ? '' : prop(v, i),
        x,
        y,
        width,
        arranging && i === slot ? '--picked:1' : '',
      );
    });
    r.innerHTML = html;
  }
  function grid(list) {
    return '<div class="shelf">' + list.join('') + '</div>';
  }
  function tile(a, name, pic, sub = '', chosen = false, isTheme = false) {
    return button(
      a,
      (isTheme ? pic : '<span class="tilepic">' + pic + '</span>') +
        '<b>' +
        name +
        '</b>' +
        (sub ? '<span class="small">' + sub + '</span>' : '') +
        (chosen ? '<span class="tick">' + ic('check') + '</span>' : ''),
      'tile' + (isTheme ? ' theme' : '') + (chosen ? ' chosen' : ''),
      '',
      chosen ? 'aria-pressed="true"' : '',
    );
  }
  function headline(title, right = '') {
    return '<div class="line headline"><h2>' + title + '</h2>' + right + '</div>';
  }
  function pill(a, i, text) {
    return button(a, '<span>' + ic(i) + text + '</span>', 'pill');
  }
  function gifts() {
    return button(
      'tasks',
      '<span class="goldpic">' +
        ic('gift') +
        '</span><span><b>Семена за блюда</b><small class="small">' +
        (s.claims.length === tasks.length ? 'Все три награды получены' : 'Приготовь блюдо и получи семена') +
        '</small></span>' +
        ic('right'),
      'gift',
    );
  }

  function untilRipe(v) {
    const minutes = Math.max(1, Math.ceil(v.remaining / 60));
    if (minutes < 60) return 'Ещё ' + minutes + ' мин';
    if (minutes <= 1440) return 'Ещё ' + Math.ceil(minutes / 60) + ' ч';
    return 'Ещё ' + days(Math.ceil(minutes / 1440));
  }
  const placeName = i => 'Место ' + (i + 1);
  const expansionPrice = () => expansionCosts[s.pots.length - 2];
  const expansionName = () => s.pots.length === 2 ? 'Третье место' : 'Четвёртое место';

  function expansionOffer() {
    const cost = expansionPrice();
    if (!cost) return '';
    return button('askexpand',
      plant(8) + '<span><b>' + expansionName() + '</b><small class="small">Расширить подоконник</small></span>' +
      '<span class="price">' + coin + cost + '</span>', 'expand-plot',
      expansionName() + ' на подоконнике за ' + cost + ' монет', offline ? 'disabled' : '');
  }
  function confirmExpansion() {
    const cost = expansionPrice();
    if (!cost || offline) return;
    const enough = s.coins >= cost;
    popup('Расширить подоконник?',
      detail(plant(8), expansionName() + ' · ' + cost + ' монет',
        'Место останется у тебя во всех стилях кухни. Семена выбираются отдельно.') +
      (enough
        ? prompt('Сейчас у тебя ' + s.coins + ' монет. После покупки останется ' + (s.coins - cost) + '.') +
          stack(btn('expand:-1:' + s.pots.length, 'Купить за ' + cost + ' монет', 'wheat'), btn('close', 'Отмена', '', 'alt'))
        : prompt('Не хватает монет. На балансе ' + s.coins + ' из ' + cost + '. Собери урожай, чтобы пополнить запас.') +
          btn('go:0', 'К подоконнику', 'plant', 'alt')));
  }
  function garden() {
    const hd = headline('Подоконник', pill('go:1:0', 'plant', 'Семена'));
    let plots = s.pots.map((v, i) => {
      if (!v)
        return (
          '<div class="plot" style="--glow:#d6e5c4">' +
          button(
            'plot:' + i,
            '<span class="plantview" style="align-items:center">' +
              ic('plus') +
              '</span><h3>Свободно</h3><span class="small">' + placeName(i) + '</span>',
            'plotpic',
          ) +
          btn('plot:' + i, 'Посадить', 'plant', 'alt') +
          '</div>'
        );
      const done = mature(v),
        z = v.id;
      const desc = v.kept ? 'Для красоты' : ready(v) ? 'Урожай готов' : untilRipe(v);
      let label = ic(done ? 'leaf' : 'time') + desc;
      return (
        '<div class="plot" style="--glow:' +
        (done ? '#f3d9b8' : '#cfe4c3') +
        '">' +
        button('options:' + i, ic('more'), 'iconbtn more', 'Действия. ' + plants[z]) +
        button(
          'plot:' + i,
          '<span class="plantview">' +
            imageOf(v) +
            '</span><h3>' +
            plants[z] +
            '</h3><span class="small ' +
            (done ? 'ready' : '') +
            '">' +
            label +
            '</span>',
          'plotpic',
        ) +
        (v.kept
          ? btn('stow:' + i, 'Убрать', 'store', 'alt')
          : done
            ? btn('collect:' + i, 'Собрать', 'basket')
            : v.bonus
              ? btn('plot:' + i, 'Полито', 'check', 'alt')
              : btn('water:' + i, 'Полить', 'drop', 'alt')) +
        '</div>'
      );
    });
    return (
      hd +
      '<div class="twins">' +
      plots.join('') + expansionOffer() +
      '</div>' +
      (s.purchased
        ? ''
        : button(
            'go:2:1',
            coin +
              '<span><b>Стартовые 120 монет</b><small class="small">Уже на балансе. Выбрать декор</small></span>' +
              ic('right'),
            'gift welcome',
          )) +
      gifts()
    );
  }
  function seeds(a) {
    return grid(plants.map((v, i) => tile(a + ':' + i, v, plant(i), count(i))));
  }
  function tabletop(items = s.decor, title = '') {
    const visible = items.filter(i => !s.hidden.includes(i));
    if (!visible.length) return '';
    return (title ? '<h3 class="collection">' + title + '</h3>' : '') + grid(visible.map(i => {
      const position = s.table.indexOf(i);
      return tile('thing:' + i, props[i], prop(i),
        position >= 0 ? decorPlaces[position] : s.decor.includes(i) ? 'В кладовой' : decorPrices[i] + ' монет', position >= 0);
    }));
  }
  function holidayOffer() {
    const owned = holiday.filter(i => s.decor.includes(i));
    const cost = Math.max(0, 160 - owned.reduce((sum, i) => sum + decorPrices[i], 0));
    return {owned, cost, complete: owned.length === holiday.length};
  }
  function holidayBanner() {
    const {owned, cost, complete} = holidayOffer();
    const subtitle = complete ? 'Все 5 предметов у тебя' :
      (owned.length ? 'Собрано ' + owned.length + ' из 5' : '5 украшений') +
      ' · ' + (cost ? cost + ' монет' : 'Забрать бесплатно');
    return button('holiday', '<span class="arrangement">' + prop(17) + prop(15) +
      '</span><span><b>Новогодний набор</b><small class="small">' + subtitle +
      '</small></span>' + ic('right'), 'gift festivities');
  }
  function showHoliday() {
    const {owned, cost, complete} = holidayOffer();
    const contents = holiday.map(i => '<li>' + prop(i) + '<span>' + props[i] +
      '</span><small class="small">' + (s.hidden.includes(i) ? 'В архиве' :
      s.table.includes(i) ? 'На кухне' : owned.includes(i) ? 'В кладовой' : decorPrices[i] + ' монет') +
      '</small></li>').join('');
    const note = complete ? 'Все украшения уже в коллекции.' :
      (owned.length ? (cost ? 'Осталось доплатить ' + cost + ' монет.' : 'Остальные украшения можно забрать бесплатно.') :
        'Вместе за 160 монет, по отдельности за 220.') +
      ' Новые предметы появятся в кладовой. Расстановка на кухне сохранится.';
    popup('Новогодний набор', '<ul class="bundle-list">' + contents + '</ul>' + prompt(note) +
      (complete ? btn('go:1:2', 'К моим украшениям', 'pantry') :
        cost === 0 ? btn('bundle', 'Забрать бесплатно', 'gift') :
        purchase('bundle', owned.length ? 'Дополнить набор' : 'Купить набор', cost)));
  }
  const empty = (icon, text, a, label) =>
    '<div class="noitems">' +
    ic(icon) +
    '<p class="small">' +
    text +
    '</p>' +
    button(a, label, 'link') +
    '</div>';
  function pantry() {
    let body = '';
    if (!ui.bin) body = seeds('seed') + gifts();
    if (ui.bin === 1) {
      let list = plants
        .map((n, i) => (s.owned[i] ? tile('kept:' + i, n, plant(i), s.owned[i] + ' шт.') : ''))
        .filter(Boolean);
      body = list.length
        ? grid(list)
        : empty(
            'leaf',
            'После созревания оставь растение для красоты. Его можно убрать сюда и снова поставить на окно.',
            'go:0',
            'К подоконнику',
          );
    }
    if (ui.bin === 2)
      body =
        s.hidden.length === s.decor.length
          ? empty('store', 'Верни украшения из архива или выбери новые для кухни.', 'bin:3', 'Открыть архив') +
            button('go:2:1', 'Выбрать декор', 'link reset')
          : tabletop() + button('go:2:1', 'Выбрать декор', 'link reset');
    if (ui.bin === 3)
      body = s.hidden.length
        ? grid(s.hidden.map((i) => tile('restore:' + i, props[i], prop(i), 'Вернуть')))
        : empty(
            'store',
            'В архив можно спрятать лишний декор. В любой момент его можно вернуть.',
            'bin:2',
            'К декору',
          );
    return headline('Кладовая') + tabs(binNames, ui.bin, 'bin') + body;
  }
  function interior() {
    let h = headline('Интерьер') + tabs(typeNames, ui.type, 'type');
    if (ui.type === 3) return h + fittingPanel();
    if (!ui.type)
      return (
        h + lightPicker() +
        grid(
          themes.slice(0, s.table.length === 4 ? 5 : 3).map((v, i) =>
            tile(
              'style:' + i,
              v,
              paintedDetails(i, 'preview'),
              s.styles.includes(i) ? (i === s.style ? 'Выбран' : 'В наличии') : stylePrices[i] + ' монет',
              i === s.style,
              true,
            ),
          ),
        ) +
        '<p class="small help">Растения и декор останутся на месте.</p>' +
        button('type:3', '<span class="fit-hint" style="background-image:url(' + edition(0) + ')"></span>' +
          '<span><b>Детали кухни</b><small class="small">Посуда, шторы и текстиль</small></span>' + ic('right'), 'gift festivities') +
        button('type:1', prop(s.table.length === 4 ? 18 : 10) + '<span><b>Расставить декор</b><small class="small">' +
          (s.table.length === 4 ? 'На столе и у мойки' : 'На столе') + '</small></span>' + ic('right'), 'gift festivities')
      );
    if (ui.type === 1)
      return (
        h +
        (slot >= 0 ? '<div class="line decor-selection"><span><b>' + decorPlaces[slot] +
          '</b><small class="small">Выбери украшение для этого места</small></span>' +
          button('unslot', ic('close'), 'iconbtn', 'Снять выбор места') + '</div>' :
          prompt(s.table.length === 4 ? 'Для декора есть два места на столе и два у мойки. Выбери место или украшение.' :
            'Выбери место на столе или украшение.')) +
        (s.table.length === 4 ? tabletop([18, 19, 20, 21, 22, 23], 'Цветы и находки') : '') +
        holidayBanner() +
        tabletop([...holiday, 8], 'Зимние украшения') +
        tabletop([10, 9, 11, 12, 4, 7], 'К чаепитию') +
        tabletop([3, 5, 6], 'Уютные мелочи') +
        button('go:1:3', 'Архив (' + s.hidden.length + ')', 'link reset')
      );
    return (
      h +
      grid(props.slice(0, 3).map((v, i) => tile('cat:' + i, v, prop(i), '', s.cat === i))) +
      '<p class="small help">Кого поселим на кухне?</p>'
    );
  }

  function draw() {
    $('.tb-scene').hidden = false;
    $('.tabs').hidden = false;
    $('#tb-utils').innerHTML =
      button('money', '<span>' + coin + s.coins + '</span>', 'balance', 'Монеты. Баланс ' + s.coins) +
      button('lighting', ic(moonlit() ? 'moon' : 'sun'), 'iconbtn light-toggle',
        'Освещение кухни. Сейчас ' + (moonlit() ? 'ночь' : 'день'), 'aria-haspopup="dialog"') +
      button('help', ic('info'), 'iconbtn', 'Как устроена кухня');
    $('.tabs').innerHTML = tabNames
      .map((t, i) =>
        button('go:' + i, ic(['plant', 'pantry', 'sofa'][i]) + t, 'tab', '', press(i === ui.tab)),
      )
      .join('');
    scenery();
    $('.panel').innerHTML = [garden, pantry, interior][ui.tab]();
    $('.sync').hidden = !offline;
    if (offline)
      $('.sync').innerHTML =
        'Сохранённая копия. Для изменений нужна сеть.' + button('refresh', 'Обновить', 'link');
  }
  function plotMenu(i) {
    let v = s.pots[i];
    if (!v) return choose(i);
    let n = v.id;
    let body = detail(
      imageOf(v),
      status(v),
      v.kept
        ? 'Сохраняет свой вид. Можно убрать в кладовую.'
        : ready(v)
          ? 'За урожай можно получить ' + yields[n] + ' монет. Или оставь растение для украшения.'
          : untilRipe(v) +
            ' до созревания. ' +
            (v.bonus ? 'Уже полито. Растение вырастет само.' : 'Один полив сократит ожидание на сутки.'),
    );
    if (!v.kept)
      body +=
        '<div class="steps">' +
        Array.from(
          { length: lengths[n] },
          (_, k) => '<i class="' + (k < v.age ? 'done' : '') + '"></i>',
        ).join('') +
        '</div>';
    const choices = v.kept
      ? [btn('stow:' + i, 'Убрать в кладовую', 'store')]
      : ready(v)
        ? [
            btn('pick:' + i, 'Собрать · +' + yields[n] + ' монет', 'basket'),
            btn('keep:' + i, 'Оставить для красоты', 'heart', 'alt'),
          ]
        : v.bonus
          ? []
          : [btn('water:' + i, 'Полить', 'drop')];
    if (s.pots.length === 2)
      choices.push(btn('swap:' + i + ':' + (1 - i), s.pots[1 - i] ? 'Поменять местами' : 'Переставить', 'swap', 'plain'));
    else choices.push(btn('move:' + i, 'Переставить', 'swap', 'plain'));
    if (!v.kept) choices.push(button('askclear:' + i, 'Убрать посадку', 'link reset'));
    popup(plants[n], body + stack(...choices));
  }
  function choose(i) {
    plantSlot = i;
    let has = s.owned.some(Boolean);
    popup(
      'Что посадим?',
      prompt(placeName(i) + ' на подоконнике. Выбери семена.') +
        seeds('from') +
        (has ? button('choose-kept:' + i, 'Выбрать взрослое растение', 'link reset') : ''),
    );
  }

  function purchase(action, label, cost) {
    if (s.coins < cost)
      return (
        prompt('Не хватает монет. На балансе ' + s.coins + '. Собери урожай на подоконнике.') +
        btn('go:0', 'К подоконнику', 'plant', 'alt')
      );
    return btn(action, label + ' · ' + cost + ' монет', 'wheat');
  }
  function placementChoices(action, n, chosen) {
    const verb = action === 'plant' ? 'Посадить' : 'Поставить на окно';
    const options = [];
    s.pots.forEach((pot, index) => {
      if (pot || (chosen >= 0 && chosen !== index)) return;
      const label = chosen >= 0 ? verb : verb + ' · ' + placeName(index).toLowerCase();
      options.push(btn(action + ':' + n + ':' + index, label, 'plant', options.length ? 'alt' : ''));
    });
    if (!options.length) {
      if (expansionPrice() && !offline)
        options.push(btn('askexpand', 'Ещё место · ' + expansionPrice() + ' монет', 'plus'));
      options.push(btn('go:0', 'К подоконнику', 'plant', options.length ? 'alt' : ''));
    }
    return options;
  }
  function seedMenu(n, i = -1) {
    const available = s.seeds[n] !== 0;
    const buttons = available ? placementChoices('plant', n, i) : [];
    let desc = 'Рост за ' + days(lengths[n]) + '. Урожай принесёт ' + yields[n] + ' монет.';
    if (available && !s.pots.includes(null)) desc += ' Все места на окне заняты.';
    if (tasks.some((task, k) => task[1] === n && !s.claims.includes(k)))
      buttons.push(btn('tasks', 'Получить за блюдо', 'gift', 'alt'));
    if (price[n] && s.seeds[n] < 999)
      buttons.push(
        btn(
          'askbuy:' + n + ':' + i,
          'Купить семена · ' + price[n] + ' монет',
          'plus',
          available ? 'plain' : '',
        ),
      );
    if (price[n] && available) buttons.push(button('discard:' + n, 'Убрать один пакетик', 'link reset'));
    popup(plants[n], detail(plant(n), count(n), desc) + stack(...buttons));
  }
  function thingMenu(n, destination = slot) {
    const source = s.table.indexOf(n);
    const placed = source >= 0, owned = s.decor.includes(n);
    const selected = destination >= 0 && destination < s.table.length && destination !== source;
    const desc = placed ? decorPlaces[source] : owned ? 'В кладовой' : decorPrices[n] + ' монет';
    const info = placed ? 'Куда переставить?' : owned ? 'Куда поставить? Заменённый предмет вернётся в кладовую.' :
      'Выбери место и подтверди покупку.';
    const options = [];
    s.table.forEach((v, i) => {
      if (i === source || (selected && i !== destination)) return;
      // Old servers swap the two table items without arguments.
      const move = s.table.length === 4 ? 'shift:' + source + ':' + i : 'shift';
      const action = placed ? move : (owned ? 'put:' : 'offer:') + n + ':' + i;
      const label = v == null ? (placed ? 'Переставить сюда' : owned ? 'Поставить сюда' : 'Свободно') :
        (placed ? 'Поменять местами · ' : 'Заменить · ') + props[v];
      options.push(button(action, (v == null ? ic('plus') : prop(v)) +
        '<span><b>' + decorPlaces[i] + '</b><small class="small">' + label + '</small></span>' +
        ic(v == null ? 'right' : 'swap'), 'decor-place'));
    });
    if (placed) {
      options.push(btn('repl:' + source, 'Заменить', 'swap', 'alt'),
        btn('untable:' + n, 'Убрать в кладовую', 'store', 'plain'));
    }
    if (owned) options.push(button('archive:' + n, 'Скрыть в архиве', 'link reset'));
    popup(props[n], detail(prop(n), desc, info) + stack(...options));
  }
  function taskMenu() {
    popup(
      'Семена за блюда',
      prompt(
        'Отметь все шаги в исходном рецепте и нажми кнопку получения семян. За каждое из этих блюд награда выдаётся один раз.',
      ) +
        tasks
          .map(([t, n], i) =>
            button(
              'dish:' + i,
              plant(n) +
                '<span><b>' +
                t +
                '</b><span class="small">' +
                plants[n] +
                ' · 1 пакетик</span></span><span class="operation">' +
                (s.claims.includes(i) ? 'Получено' : 'К рецепту') +
                '</span>',
              'receipt',
            ),
          )
          .join('') +
        btn('go:1:0', 'Открыть семена', 'pantry', 'alt'),
    );
  }
  function ask(t, body, a, label) {
    popup(t, prompt(body) + stack(btn(a, label, '', 'red'), btn('close', 'Отмена', '', 'alt')));
  }

  // The server owns the clock, the balance and the inventory. Never replay a
  // purchase after losing the response. A fresh snapshot resolves the outcome.
  function accept(data) {
    if (!data?.state || !Number.isInteger(data.revision) || !Number.isFinite(data.now))
      throw Error('kitchen_response');
    if (data.revision !== revision) trial = null;
    s = data.state;
    expansionCosts = data.expansionCosts || [];
    revision = data.revision;
    offline = !!data.offline;
    lastRead = Date.now();
    clearTimeout(nextStage);
    let wakeIn = Infinity;
    for (const pot of s.pots) {
      if (!pot) continue;
      const seconds = Math.max(0, data.now - pot.start);
      pot.age = pot.kept ? lengths[pot.id] : Math.floor(seconds / 86400) + (pot.bonus || 0);
      pot.remaining = 86400 * (lengths[pot.id] - (pot.bonus || 0)) - seconds;
      if (!mature(pot)) wakeIn = Math.min(wakeIn, 86400 - (seconds % 86400));
    }
    if (Number.isFinite(wakeIn) && !offline)
      nextStage = setTimeout(
        () => {
          if (!document.hidden) sync();
        },
        (wakeIn + 1) * 1000,
      );
  }
  function failure() {
    trial = null;
    offline = true;
    if (!s) {
      $('.panel').innerHTML = empty(
        'plant',
        'Не удалось открыть кухню. Проверь подключение и повтори попытку.',
        'refresh',
        'Попробовать ещё раз',
      );
    } else {
      close();
      draw();
      notice('Проверь соединение и обнови кухню перед следующим действием.');
    }
  }
  async function request(action = 'read', item = -1, position = -1) {
    if (busy) return false;
    if (offline && action !== 'read') {
      close();
      notice('Сначала обнови кухню через интернет');
      return false;
    }
    busy = true;
    app.setAttribute('aria-busy', 'true');
    let timeout;
    try {
      const response = await Promise.race([
        host.request(action, item, position, revision),
        new Promise((_, reject) => {
          timeout = setTimeout(() => reject(Error('timeout')), 13000);
        }),
      ]);
      const changed = s && revision !== response?.revision;
      accept(response);
      if (response.status === 'stale' || (action === 'read' && changed)) {
        close();
        slot = -1;
        draw();
        notice('Кухня обновлена. Проверь изменения.');
        return false;
      }
      return true;
    } catch {
      failure();
      return false;
    } finally {
      clearTimeout(timeout);
      busy = false;
      app.removeAttribute('aria-busy');
    }
  }
  async function sync() {
    if (await request()) draw();
  }
  const mutationMessages = {
    expand: 'Место на подоконнике открыто',
    swap: 'Растения переставлены',
    water: 'Растение полито',
    plant: 'Семена посажены',
    pick: 'Урожай собран',
    keep: 'Растение осталось на окне',
    stow: 'Растение в кладовой',
    minus: 'Пакетик убран',
    clear: 'Место свободно',
    untable: 'Предмет в кладовой',
    put: 'Украшение на месте',
    shift: 'Расстановка изменена',
    bundle: 'Набор в кладовой',
    furnish: 'Новый вид сохранён',
    archive: 'В архиве',
    restore: 'Снова в кладовой',
  };
  async function change(action) {
    let [a, b, c] = action.split(':'),
      i = b === undefined ? -1 : Number(b),
      j = c === undefined ? -1 : Number(c);
    if (a === 'back') {
      host.close();
      return;
    }
    if (busy) return;
    if (a === 'refresh') return sync();
    if (!s) return;
    const v = s.pots[i],
      free = s.pots.indexOf(null);
    let result = '',
      growth = false;
    switch (a) {
      case 'lighting':
        return popup('Освещение кухни', lightPicker() +
          prompt('В режиме «Авто» день и ночь меняются вместе с темой приложения. Выбор сохраняется на этом устройстве.'));
      case 'light':
        if (!modes.some(([mode]) => mode === b)) return;
        lighting = b;
        try { localStorage.setItem(lightKey, b); } catch { /* Session only. */ }
        break;
      case 'close':
        close();
        return;
      case 'go':
        tab(i, Math.max(j, 0));
        break;
      case 'bin':
        ui.bin = i;
        slot = -1;
        break;
      case 'type':
        trial = null;
        ui.type = i;
        slot = -1;
        break;
      case 'fitting':
        tab(2, 3);
        fitting = i;
        break;
      case 'try':
        trial = i === installed(fitting) ? null : i;
        break;
      case 'cancel-fit':
        trial = null;
        break;
      case 'money':
        return popup(
          'Мои монеты',
          detail(
            coin,
            s.coins + ' монет',
            'На старте ты получаешь 120 монет один раз. Пополняй запас за урожай. Зелёный лук всегда можно посадить бесплатно.',
          ) + stack(btn('go:2:1', 'Выбрать декор', 'sofa'), btn('go:1:0', 'Выбрать семена', 'plant', 'alt')),
        );
      case 'help':
        return popup(
          'Моя кухня',
          prompt(
            'Растения растут сами, даже когда приложение закрыто. Один раз за посадку можно полить растение и сократить ожидание на сутки.',
          ) +
            prompt(
              'Собери урожай за монеты или оставь взрослое растение для красоты. Его можно убрать в кладовую и поставить снова.',
            ) +
            (expansionCosts.length ? prompt('В саду можно открыть ещё два места за монеты. Места считаются слева направо.') : '') +
            prompt(
              'Коснись предмета в комнате, чтобы заменить его. Купленный декор остаётся у тебя. Виртуальные монеты нельзя купить за деньги.',
            ) +
            stack(btn('tasks', 'Семена за блюда', 'gift', 'alt'), btn('close', 'Понятно')),
        );
      case 'tasks':
        return taskMenu();
      case 'holiday':
        return showHoliday();
      case 'dish':
        return host.openDish(i);
      case 'seed':
        return seedMenu(i);
      case 'from':
        return seedMenu(i, plantSlot);
      case 'askbuy':
        return popup(
          'Купить семена?',
          detail(plant(i), plants[i] + ' · 1 пакетик', 'На балансе ' + s.coins + ' монет.') +
            purchase('buy:' + i + ':' + j, 'Купить', price[i]),
        );
      case 'discard':
        return ask(
          'Убрать пакетик?',
          'Будет удалён один пакетик семян «' + plants[i] + '». Монеты за него не возвращаются.',
          'minus:' + i,
          'Убрать пакетик',
        );
      case 'plot':
      case 'options':
      case 'collect':
        return plotMenu(i);
      case 'askexpand':
        return confirmExpansion();
      case 'move':
        return popup('Куда переставить?',
          prompt(plants[v.id] + ' · ' + placeName(i).toLowerCase() + '. Если место занято, растения поменяются местами.') +
          stack(...s.pots.map((pot, dest) => dest === i ? '' :
            btn('swap:' + i + ':' + dest, placeName(dest) + ' · ' + (pot ? plants[pot.id] : 'Свободно'), 'swap', 'plain'))));
      case 'askclear':
        return ask(
          'Освободить место?',
          'Посадка «' + plants[v.id] + '» пропадёт без урожая. Семена не вернутся.',
          'clear:' + i,
          'Убрать посадку',
        );
      case 'choose-kept':
        return popup('Растения из кладовой',
          prompt(placeName(i) + ' на подоконнике.') +
          grid(plants.map((name, n) => s.owned[n] ?
            tile('kept:' + n + ':' + i, name, plant(n), s.owned[n] + ' шт.') : '')));
      case 'kept':
        return popup(
          plants[i],
          detail(
            plant(i),
            'Взрослое растение',
            free < 0
              ? 'Все места на подоконнике заняты.'
              : 'Может украсить окно. Повторного урожая не даёт.',
          ) +
            stack(...placementChoices('return', i, j)),
        );
      case 'table':
        if (s.table[i] != null) return thingMenu(s.table[i], -1);
        // The vacant spot is now the selected destination.
      case 'repl':
        tab(2, 1);
        slot = i;
        break;
      case 'unslot':
        slot = -1;
        break;
      case 'thing':
        return thingMenu(i);
      case 'offer':
        return popup(
          'Купить декор?',
          detail(prop(i), props[i] + ' · ' + decorPlaces[j], 'На балансе ' + s.coins + ' монет. ' +
            (s.table[j] == null ? 'Предмет останется в коллекции.' :
              'В кладовую вернётся «' + props[s.table[j]] + '».')) +
            purchase('put:' + i + ':' + j, 'Купить и поставить', decorPrices[i]),
        );
      case 'style':
        if (i === s.style) return;
        if (!s.styles.includes(i))
          return popup(
            themes[i],
            paintedDetails(i, 'preview try-style') +
              prompt('На балансе ' + s.coins + ' монет. Купленный стиль можно включать в любое время.') +
              purchase('apply:' + i, 'Купить и применить', stylePrices[i]),
          );
      // Owned styles can be applied directly.
      case 'apply':
      case 'expand':
      case 'plant':
      case 'water':
      case 'pick':
      case 'keep':
      case 'stow':
      case 'clear':
      case 'return':
      case 'buy':
      case 'minus':
      case 'cat':
      case 'put':
      case 'furnish':
      case 'bundle':
      case 'untable':
      case 'shift':
      case 'swap':
      case 'restore':
      case 'archive': {
        if (a === 'cat' && s.cat === i) return;
        const coins = s.coins;
        if (!(await request(a === 'apply' ? 'style' : a, i, a === 'buy' ? -1 : j))) return;
        result = mutationMessages[a] || '';
        if (s.coins !== coins)
          result =
            (result ? result + ' · ' : '') +
            (s.coins > coins ? '+' : '−') +
            Math.abs(s.coins - coins) +
            ' монет';
        if (a === 'buy') {
          draw();
          seedMenu(i, j);
          notice('Пакетик в кладовой · ' + result);
          return;
        }
        if (['expand', 'plant', 'pick', 'stow', 'keep', 'return', 'water', 'clear', 'swap'].includes(a)) tab(0);
        if (a === 'restore') tab(1, 2);
        if (a === 'bundle') tab(1, 2);
        growth = a === 'plant' || a === 'water';
        slot = -1;
        break;
      }
      default:
        return;
    }
    close();
    draw();
    clearTimeout(timer);
    msg.hidden = true;
    if (
      [
        'go',
        'expand',
        'fitting',
        'style',
        'apply',
        'plant',
        'put',
        'bundle',
        'return',
        'cat',
        'pick',
        'shift',
        'table',
        'repl',
        'stow',
        'keep',
      ].includes(a)
    )
      window.scrollTo(0, 0);
    if (growth) {
      const scene = $('.tb-scene');
      scene.classList.add('newgrowth');
      setTimeout(() => scene.classList.remove('newgrowth'), 460);
    }
    if (result) notice(result);
  }
  root.addEventListener('click', (ev) => {
    const trigger = ev.target.closest('button[data-do]');
    if (trigger && !trigger.disabled) {
      change(trigger.dataset.do).catch(failure);
      if (scrim.hidden && ev.detail === 0 && !trigger.isConnected)
        Array.from(root.querySelectorAll('button[data-do]'))
          .find((el) => el.dataset.do === trigger.dataset.do)
          ?.focus({ preventScroll: true });
    } else if (ev.target === scrim) close();
  });
  root.addEventListener('keydown', (ev) => {
    if (!scrim.hidden && ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      close();
    }
    if (!scrim.hidden && ev.key === 'Tab') {
      let buttons = Array.from(sheet.querySelectorAll('button:not(:disabled)')),
        first = buttons[0],
        last = buttons.at(-1);
      if (ev.shiftKey && document.activeElement === first) {
        last.focus();
        ev.preventDefault();
      }
      if (!ev.shiftKey && document.activeElement === last) {
        first.focus();
        ev.preventDefault();
      }
    }
  });

  window.kitchenBack = () => {
    if (scrim.hidden) return false;
    close();
    return true;
  };
  window.addEventListener('online', sync);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && (offline || Date.now() - lastRead > 60000)) sync();
  });
  sync();
})();
