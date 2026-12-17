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
  ];
  const themes = ['Рождество', 'Прованс', 'Лимонная Италия'];
  const tabNames = ['Сад', 'Кладовая', 'Интерьер'],
    binNames = ['Семена', 'Растения', 'Декор', 'Архив'],
    typeNames = ['Стили', 'На столе', 'Котик', 'Детали'];
  const tasks = [
    ['Брускетта с томатами и базиликом', 0],
    ['Китайские томаты с яйцом', 5],
    ['Рыба с лимоном и травами', 3],
  ];
  const bounds = [
    [22, 83, 391, 266],
    [433, 85, 392, 262],
    [836, 84, 402, 271],
    [11, 477, 407, 284],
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
  ];
  const host = parent.tableBookKitchen;
  const decorPrices = [0, 0, 0, 0, 35, 45, 40, 30, 0, 20, 25, 30, 35, 45, 45, 25, 40, 65],
    stylePrices = [0, 100, 100];
  const holiday = [17, 13, 14, 15, 16];
  const propWidths = [0, 0, 0, 25, 23, 22, 18.5, 22, 19, 17, 16, 22, 22, 19, 22, 19, 23, 23];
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
  const plant = (n, cls = '') =>
    '<span aria-hidden="true" class="sprite plant ' +
    cls +
    '" style="background-position:' +
    [1.422, 48.934, 96.801][n % 3] +
    '% ' +
    [0, 47.986, 96.564][Math.floor(n / 3)] +
    '%"></span>';
  function prop(n) {
    const [x, y, w, h] = bounds[n];
    const plates = n === 11 || n === 12;
    const [width, height] = plates ? [1064, 214] : [1254, 1254];
    return (
      '<span aria-hidden="true" class="sprite prop' + (plates ? ' tea-plate' : n >= 9 ? ' winter-item' : '') + '" style="--ratio:' +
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
  // Geometry uses the original 1080 × 810 painting. Combine only the selected
  // areas, with a soft seam. The window, worktops and furniture remain unchanged.
  const fittings = [
    {name: 'Посуда', cost: 25, names: ['Сервиз', 'Еловый лес', 'Сердечки']},
    {name: 'Сковородки', cost: 30, names: ['Медь', 'Чугун', 'Сталь']},
    {name: 'Чайник', cost: 20, names: ['Классика', 'Снежинка', 'Горошек']},
    {name: 'Шторы', cost: 35, names: ['Родные', 'Хвоя', 'Бархат']},
    {name: 'Полотенца', cost: 15, names: ['Полоска', 'Клетка', 'Горошек']},
  ];
  const areas = [
    [
      'M774 147V99L814 81L830 23H997L1072 44V147Z M771 161H1063V232H771Z',
      'M793 247H968V374L910 402L883 425H792Z',
      'M932 388L966 374V337H1066V472H948Z',
      'M22 436L42 173Q93 104 212 76L186 180L105 289L145 416Z M516 76Q607 94 681 172L707 434L584 420L607 290L542 176Z',
      'M380 500H503L511 646H381Z M-15 657L180 700L154 790L77 825H-15Z',
    ],
    [
      'M708 -15H1095V109H708Z',
      'M755 134H938V291L855 332H755Z',
      'M861 312H996V444H864Z',
      null, // The inner arch clips the fabric in the two summer kitchens.
      'M-15 628L148 658L132 786H-15Z',
    ],
    [
      'M767 -15H1095V136H765Z',
      'M815 157H1008V302L906 345H817Z',
      'M908 334H1045V455H909Z',
      null,
      'M606 504H743V640H606Z M-15 645L167 681L125 797H-15Z',
    ],
  ];
  // Tap targets are deliberately larger than the silhouettes. The foreground
  // plants, cat and table decorations keep priority over the painted objects.
  const targets = [
    [[756,17,321,221],[780,243,177,181],[934,339,146,153],[35,96,132,324],[370,494,156,149]],
    [[708,0,372,124],[750,125,198,200],[850,310,167,142],[0,0,126,403],[886,510,178,140]],
    [[753,0,327,154],[797,155,215,180],[896,329,163,143],[0,0,105,399],[597,493,164,151]],
  ];
  const leftCurtain = [[35,96,132,324],[62,84,108,279],[64,78,100,286]];
  const rightCurtain = [[580,106,120,310],[530,84,108,279],[580,78,100,286]];
  let fitting = 0, trial = null;
  const installed = k => s.furnishing?.[k] || 0;
  const finish = k => trial !== null && k === fitting ? trial : installed(k);
  const edition = (i, room = s.style) => './room' + room + (i ? '-' + i : '') + '.webp';
  // One continuous rail along the inside of the wooden arch. Both the
  // curtain clip and the rings use the same pair of cubic curves.
  function windowTrim(room) {
    const [left, top, mid, rise, handle, end] = [
      [61,176,364,75,105,193],
      [66,196,350,19,87,185],
      [71,194,372,8,83,205],
    ][room];
    const start = room ? left + 6 : 118;
    const right = 2 * mid - left;
    const arc = 'M' + left + ' ' + top + ' C' + start + ' ' + handle + ' ' + end + ' ' + rise +
      ' ' + mid + ' ' + rise + ' S' + (2*mid-start) + ' ' + handle + ' ' + right + ' ' + top;
    const at = (a,b,c,d,t,q) => a*q*q*q + 3*b*q*q*t + 3*c*q*t*t + d*t*t*t;
    const anchors = [[.07,.2,.33,.44,.53],[.12,.28,.42,.54,.64],[.11,.25,.37,.48,.56]];
    const rings = anchors[room].map(t => {
      const x = at(left,start,end,mid,t,1-t);
      const y = at(top,handle,rise,rise,t,1-t);
      return [x,2*mid-x].map(a =>
        '<g transform="translate(' + a + ' ' + y + ')">' +
          '<circle cy="13" r="4.3" fill="#43220e" stroke="#cf9957" stroke-width="2"/>' +
          '<path d="M-3 -2C-6 -9 6 -10 4 2L2 12Q0 15 -2 12Z" fill="url(#bronze)" stroke="#653211" stroke-width="1.5"/></g>'
      ).join('');
    }).join('');
    const cap = x => '<circle cx="' + x + '" cy="' + top + '" r="8" fill="url(#bronze)" stroke="#60340c" stroke-width="1.5"/>';
    const bow = '<clipPath id="bow"><path clip-rule="evenodd" d="M0 0H1080V810H0Z M330 38L308 107L337 107L359 38Z M369 38L393 106L424 106L392 38Z"/></clipPath>';
    const tracks = '<defs><radialGradient id="bronze" cx=".35" cy=".24" r=".74">' +
        '<stop stop-color="#fff3bc"/><stop offset=".35" stop-color="#eab45f"/>' +
        '<stop offset=".8" stop-color="#92511a"/><stop offset="1" stop-color="#623013"/></radialGradient>' +
        (room ? '' : bow) + '</defs>' +
        '<g opacity=".95"' + (room ? '' : ' clip-path="url(#bow)"') + '>' +
        '<g stroke-linecap="round" fill="none">' +
        '<path d="' + arc + '" stroke="#542909" stroke-width="8"/>' +
        '<path d="' + arc + '" stroke="#c28844" stroke-width="5"/>' +
        '<path d="' + arc + '" transform="translate(0,-1.4)" stroke="#ffdb8d" stroke-width="1.8"/></g>' +
        cap(left) + cap(right) + rings + '</g>';
    if (!room) return tracks;

    // Reveal the previously covered frame. Reuse the painted left drape on
    // both sides so that the edges, tiebacks and hang length line up.
    const cloth = finish(3);
    const edge = [
      ['M0 0H174Q130 172 49 224L53 235L81 359L6 402H0Z',
       'M0 0H174Q125 176 49 224L54 234L82 357L5 402H0Z',
       'M0 0H173Q127 177 49 224L52 235L81 357L30 383L0 395Z'],
      ['M0 0H153Q130 156 44 229L48 239L59 381L1 397H0Z',
       'M0 0H147Q119 155 43 229L47 241L74 379L1 397H0Z',
       'M0 0H153Q123 154 44 226L46 237L77 371L0 395Z'],
    ][room-1][cloth];
    const frame = room === 1 ? 'M-16 -15H705V128L717 213L759 424H-16Z' :
      'M-16 -15H728L743 204L778 427H-16Z';
    const panel = '<image width="1080" height="810" href="' + edition(cloth, room) + '" clip-path="url(#hem)"/>';
    return '<defs><mask id="reveal"><path d="' + frame + '" fill="white" filter="url(#soft-edge)"/></mask>' +
      '<clipPath id="opening"><path d="' + arc + ' V380H' + left + 'Z"/></clipPath>' +
      '<clipPath id="hem"><path d="' + edge + '"/></clipPath></defs>' +
      '<image width="' + (room === 1 ? 761 : 777) + '" height="428" mask="url(#reveal)" href="./window' + room + '.webp"/>' +
      '<g clip-path="url(#opening)">' +
      '<g transform="translate(' + left + ' 0) scale(1 .92)">' + panel + '</g>' +
      '<g transform="translate(' + right + ' 0) scale(-1 .92)">' + panel + '</g></g>' + tracks;
  }
  // Clip just the fabric from the matching linen set. Leave the painted oven
  // handle exposed on the left and wrap the fold over its right side.
  function ovenTowel(i, id = 'linen') {
    const outline = [
      'M630 519Q631 513 638 516Q679 512 713 516Q718 516 719 522L724 627L708 628L707 632L641 635V622L624 621L616 618Z',
      'M630 519Q631 514 638 516Q672 513 714 516Q720 517 720 523L725 625L708 628V631L641 632V622L616 618Z',
      'M628 519Q630 513 642 516Q677 511 716 516L720 521L727 619Q719 626 709 623Q698 634 684 628Q670 633 659 628Q646 634 638 623Q623 626 616 619Z',
    ][i];
    return '<defs><clipPath id="' + id + '"><path d="' + outline + '"/></clipPath></defs>' +
      '<g transform="translate(983 546) scale(.86 .78) translate(-675 -523)" class="oven-towel">' +
      '<image width="1080" height="810" clip-path="url(#' + id + ')" href="' + edition(i, 2) + '"/></g>';
  }
  function provenceLinen() {
    // Continue the adjacent oak and drawer paint. The lower door is wider
    // than its neighbour, so align its inset separately from the brass pull.
    const paint = '<image width="1080" height="810" href="' + edition(0, 1) + '"/>';
    return '<defs><mask id="oak"><path fill="white" filter="url(#soft-edge)" d="M542 450H665V548L658 556V601H545Z"/></mask></defs>' +
      '<g mask="url(#oak)"><g transform="translate(-122 0)">' + paint + '</g>' +
      '<svg x="540" y="551" width="119" height="52" viewBox="695 551 88 52" preserveAspectRatio="none">' +
      paint + '</svg></g>' +
      ovenTowel(finish(4));
  }
  function paintedDetails(room = s.style, preview = '') {
    const layers = [1, 2].map(i => {
      const paths = areas[room].filter((path, k) => path && finish(k) === i);
      if (!paths.length) return '';
      return '<mask id="wash' + i + '">' +
        '<path filter="url(#soft-edge)" fill="white" d="' + paths.join(' ') + '"/></mask>' +
        '<image width="1080" height="810" href="' + edition(i, room) + '" mask="url(#wash' + i + ')"/>';
    }).join('');
    const base = preview ? '<image width="1080" height="810" href="' + edition(0, room) + '"/>' : '';
    const art = '<svg aria-hidden="true" class="' + (preview || 'wash') + '" viewBox="0 0 1080 810" preserveAspectRatio="none">' +
      '<defs><filter id="soft-edge"><feGaussianBlur stdDeviation="3"/></filter></defs>' +
      base + layers + windowTrim(room) + (room === 1 ? provenceLinen() : '') + '</svg>';
    // The catalog and confirmation sheet can display the same scene at once.
    const id = (preview === 'preview' ? 'sample' : 'detail') + room + '-';
    return preview ? art.replaceAll('id="', 'id="' + id).replaceAll('url(#', 'url(#' + id) : art;
  }
  function fittingTargets() {
    function target(k, [x, y, w, h], extra = false) {
      return button('fitting:' + k, '', 'fitting-target', 'Изменить. ' + fittings[k].name,
        (extra ? 'tabindex="-1" ' : '') + 'data-finish="' + finish(k) + '" style="left:' + x/10.8 +
        '%;top:' + y/8.1 + '%;width:' + w/10.8 + '%;height:' + h/8.1 + '%"');
    }
    // Keep the grab point on the visible upper fold above the candle.
    return targets[s.style].map((rect, k) => {
      if (k === 3) return target(k, leftCurtain[s.style]);
      return target(k, s.style === 0 && k === 4 ? [362, 467, 139, 131] : rect);
    }).join('') +
      target(3, rightCurtain[s.style], true) + target(4, [0,662,136,127], true);
  }
  function fittingPanel() {
    const {name, names, cost} = fittings[fitting];
    const chosen = finish(fitting);
    const owns = i => i === 0 || s.finishes?.includes(fitting * 2 + i);
    const switching = installed(fitting) !== chosen;
    const chips = fittings.map(({name}, k) =>
      button('fitting:' + k, name, 'fit-chip', '', press(k === fitting))).join('');
    const oven = s.style === 1 && fitting === 4;
    const rect = targets[s.style][fitting];
    const previews = names.map((label, i) => {
      const picture = '<svg aria-hidden="true" class="fit-picture" viewBox="' + rect.join(' ') +
        '" preserveAspectRatio="xMidYMid slice"><image width="1080" height="810" href="' +
        edition(oven ? 0 : i) + '"/>' + (oven ? ovenTowel(i, 'swatch-linen-' + i) : '') + '</svg>';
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
    r.setAttribute('aria-label', 'Кухня. ' + themes[s.style]);
    let html = button(
      'go:2:0',
      '',
      'painting',
      'Выбрать стиль кухни',
      'style="width:100%;background-image:var(--room' + s.style + ')"',
    );
    html += paintedDetails() + fittingTargets();
    const low = [52.5, 47.4, 48.1][s.style];
    const slots = s.pots.length;
    // Reserve the gap in the middle for the tap, which is in front of the sill.
    const centers = slots === 2 ? [[20,49], [18,47], [18,50]][s.style] :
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
    const catPosition = s.style === 1 ? [74.4, 95.4, 23.4] : [80, 94.7, 32];
    html += spot('go:2:2', 'Котик. ' + props[s.cat], prop(s.cat), ...catPosition);
    s.table.forEach((v, i) => {
      let w = v == null ? 20 : propWidths[v];
      html += spot(
        'table:' + i,
        v == null ? 'Поставить предмет на стол' : props[v] + '. Заменить или убрать',
        v == null ? '' : prop(v),
        i ? 51 : 26,
        i ? 92.5 : 96,
        w,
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
      const onTable = s.table.includes(i);
      return tile('thing:' + i, props[i], prop(i),
        onTable ? 'На столе' : s.decor.includes(i) ? 'В кладовой' : decorPrices[i] + ' монет', onTable);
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
      s.table.includes(i) ? 'На столе' : owned.includes(i) ? 'В кладовой' : decorPrices[i] + ' монет') +
      '</small></li>').join('');
    const note = complete ? 'Все украшения уже в коллекции.' :
      (owned.length ? (cost ? 'Осталось доплатить ' + cost + ' монет.' : 'Остальные украшения можно забрать бесплатно.') :
        'Вместе за 160 монет, по отдельности за 220.') +
      ' Новые предметы появятся в кладовой. На столе всё останется как есть.';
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
          ? empty('store', 'Верни декор из архива или выбери новый для кухни.', 'bin:3', 'Открыть архив')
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
        h +
        grid(
          themes.map((v, i) =>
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
        button('type:3', '<span class="fit-hint" style="background-image:var(--room' + s.style + ')"></span>' +
          '<span><b>Детали кухни</b><small class="small">Посуда, шторы и текстиль</small></span>' + ic('right'), 'gift festivities') +
        button('type:1', prop(10) + '<span><b>Посуда и украшения</b><small class="small">Зимняя коллекция</small></span>' + ic('right'), 'gift festivities')
      );
    if (ui.type === 1)
      return (
        h +
        (slot >= 0 ? prompt('Выбери предмет ' + (slot ? 'для правой' : 'для левой') + ' части стола.') : '') +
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
  function thingMenu(n) {
    const pos = s.table.indexOf(n),
      has = pos >= 0,
      free = s.table.indexOf(null),
      op = [],
      owned = s.decor.includes(n);
    const desc = has
      ? 'На столе ' + (pos ? 'справа' : 'слева')
      : owned
        ? 'В кладовой'
        : decorPrices[n] + ' монет';
    let info = 'Занимает одно место на столе.';
    const place = (index, label) =>
      owned
        ? btn('put:' + n + ':' + index, label, 'swap', 'alt')
        : btn('offer:' + n + ':' + index, label, 'plus', 'alt');
    if (has) {
      op.push(btn('untable:' + n, 'Убрать в кладовую', 'store'), btn('shift', 'Переставить', 'swap', 'alt'));
    } else if (slot >= 0 || free !== -1) {
      const p = slot >= 0 ? slot : free;
      op.push(place(p, (owned ? 'Поставить' : 'Купить и поставить') + (p ? ' справа' : ' слева')));
      if (s.table[p] != null) info = props[s.table[p]] + ' вернётся в кладовую.';
    } else {
      info = 'На столе два предмета. Выбери, что вернуть в кладовую.';
      op.push(...s.table.map((v, i) => place(i, 'Заменить · ' + props[v])));
    }
    if (owned) op.push(button('archive:' + n, 'Скрыть в архиве', 'link reset'));
    popup(props[n], detail(prop(n), desc, info) + stack(...op));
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
    put: 'Предмет на столе',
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
        if (s.table[i] != null) {
          slot = -1;
          return popup(
            props[s.table[i]],
            detail(prop(s.table[i]), 'На столе', i ? 'Справа' : 'Слева') +
              stack(
                btn('repl:' + i, 'Заменить', 'swap'),
                btn('untable:' + s.table[i], 'Убрать в кладовую', 'store', 'alt'),
                btn('shift', 'Переставить', 'swap', 'plain'),
              ),
          );
        }
        tab(2, 1);
        slot = i;
        break;
      case 'repl':
        tab(2, 1);
        slot = i;
        break;
      case 'thing':
        return thingMenu(i);
      case 'offer':
        return popup(
          'Купить декор?',
          detail(prop(i), props[i], 'На балансе ' + s.coins + ' монет. Предмет останется в коллекции.') +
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
