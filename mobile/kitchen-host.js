// Both editions use one account and the same kitchen ledger.
(() => {
  if (window.tableBookKitchen) return;
  const native = !!window.Capacitor?.isNativePlatform?.();
  const home = window.tableBookHomeHost;
  const title = () => home?.available ? 'Мой дом' : 'Моя кухня';

  const dishIds = ['it-bruschetta', 'cn-tomato-egg', 'med-fish'];
  const dialog = document.createElement('dialog');
  dialog.id = 'kitchenDialog';
  dialog.setAttribute('aria-label', title());
  document.body.append(dialog);
  let room = null;

  // Keep the browser Back button inside the site while the modal is open.
  // The Android activity already delegates its Back button to back().
  function rememberRoom() {
    if (native || history.state?.tableBookKitchen) return;
    try { history.pushState({...history.state, tableBookKitchen: true}, ''); }
    catch { /* The in-page Back button still works in a restricted webview. */ }
  }

  function close() {
    const leaveEntry = room && !native && history.state?.tableBookKitchen;
    home?.reset();
    room = null;
    dockNav();
    dialog.replaceChildren();
    if (dialog.open) dialog.close();
    if (leaveEntry) history.back();
  }

  function back() {
    if (!dialog.open) return false;
    if (more.getAttribute('aria-expanded') === 'true') {
      collapseMore();
      more.focus({preventScroll:true});
      return true;
    }
    const view = room?.frame.contentWindow;
    const consumed = room?.kind === 'home' ? view?.TableBookHome?.handleBack?.() : view?.kitchenBack?.();
    if (!consumed) close();
    return true;
  }

  if (!native) window.addEventListener('popstate', () => {
    if (!room || history.state?.tableBookKitchen) return;
    back();
    if (room) rememberRoom();
  });

  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    back();
  });
  dialog.addEventListener('close', () => {
    if (!dialog.open && room) close();
  });

  async function open(event) {
    // The global outside-click handler would otherwise dismiss the sign-in form.
    event.stopPropagation();
    const reading = event.currentTarget === cover;
    event.currentTarget.focus({preventScroll: true});
    collapseMore();
    if (!cloudUser?.id) {
      openTopAuth('login');
      setAuthPlaque(reading?'Войдите, чтобы увидеть свои достижения в кулинарной книге.':
        'Войдите, чтобы открыть «' + (home?.available ? 'Мой дом' : 'Мою кухню') + '» и сохранять растения и декор.', 'success');
      return;
    }
    if (dialog.open) return;
    closeTopAuth();
    const frame = document.createElement('iframe');
    frame.id = 'kitchenFrame';
    frame.addEventListener('load', () => {
      frame.contentDocument?.addEventListener('pointerdown',collapseMore,{passive:true});
    });
    const active = room = {uid: cloudUser.id, frame, kind: 'loading'};
    dialog.setAttribute('aria-label', reading?'Кулинарная книга':title());
    dialog.showModal();
    rememberRoom();
    const valid = () => room === active && dialog.open && cloudUser?.id === active.uid;
    if (home?.available) {
      const notice = document.createElement('p');
      notice.setAttribute('role','status');
      notice.textContent = reading?'Открываем книгу…':'Открываем дом…';
      const leave = document.createElement('button');
      leave.type = 'button';
      leave.className = 'btn';
      leave.textContent = 'К книге';
      leave.onclick = close;
      showContent(notice, leave);
      try {
        const supported = await home.begin(active.uid, valid);
        if (!valid()) return;
        if (supported) {
          active.kind = 'home';
          frame.title = reading?'Кулинарная книга':'Мой дом';
          frame.src = home.entry+(reading?'&book=1':'');
          frame.addEventListener('load', () => {
            if (!valid() || frame.contentWindow?.TableBookHome?.handleBack) return;
            notice.textContent = 'Не удалось загрузить дом. Вернитесь в книгу и попробуйте ещё раз.';
            showContent(notice,leave);
          });
          showContent(frame);
          return;
        }
        cover.disabled = true;
        menu.querySelector('.nav-label').textContent = title();
        dialog.setAttribute('aria-label',title());
        if (reading) {
          notice.textContent = 'Книга достижений пока недоступна.';
          return;
        }
      } catch (error) {
        if (!valid()) return;
        if (reading || error.message !== 'kitchen_offline') {
          notice.textContent = 'Не удалось получить данные дома. Сохранение не изменено.';
          return;
        }
        // Let v4 display an existing read-only offline snapshot.
        home.reset();
      }
    }
    active.kind = 'kitchen';
    frame.title = 'Моя кухня';
    frame.src = './mobile/kitchen/index.html?v=hearth-privacy1';
    frame.addEventListener('load', () => {
      frame.contentDocument?.addEventListener('keydown', e => {
        if (e.key === 'Escape' && !e.defaultPrevented && room?.frame === frame) {
          e.preventDefault();
          back();
        }
      });
    });
    showContent(frame);
  }

  // An open dialog makes the header inert. Keep one working navigation bar.
  const menu = document.getElementById('kitchenMenu');
  const cover = document.getElementById('cookbookCover');
  cover.disabled = !home?.available;
  cover.addEventListener('click',open);
  menu.querySelector('.nav-label').textContent = title();
  const nav = menu.closest('.book-nav');
  const more = document.getElementById('navMore');
  const anchor = document.createComment('Table Book navigation');
  nav.before(anchor);
  const mobile = matchMedia('(max-width:960px)');
  const collapseMore = () => more.setAttribute('aria-expanded','false');
  function dockNav() {
    collapseMore();
    const dock = mobile.matches && room && dialog.open;
    if (dock && !dialog.contains(nav)) dialog.append(nav);
    if (!dock && nav.parentNode !== anchor.parentNode) anchor.after(nav);
    if (dock) menu.setAttribute('aria-current','page');
    else menu.removeAttribute('aria-current');
    for (const button of nav.querySelectorAll('[data-page]')) {
      if (!dock && button.dataset.page === state.route) button.setAttribute('aria-current','page');
      else button.removeAttribute('aria-current');
    }
  }
  function showContent(...elements) {
    dialog.replaceChildren(...elements);
    dockNav();
  }
  mobile.addEventListener('change',dockNav);
  nav.addEventListener('click', event => {
    if (!dialog.open || !dialog.contains(nav)) return;
    const target = event.target.closest('button');
    if (!target || target === menu || target === more) return;
    close();
  },true);
  menu.addEventListener('click', open);

  function currentRoom(active) {
    return !!active && active.kind === 'kitchen' && room === active && dialog.open && active.frame.isConnected &&
      active.uid === cloudUser?.id;
  }

  function snapshot(uid) {
    // A previous release may have updated the same account. Prefer the
    // richest inventory at a given revision, without hiding newer changes.
    let newest = null;
    for (const prefix of ['v4:', 'v3:', 'v2:', '']) {
      try {
        const data = JSON.parse(localStorage.getItem('tablebook:kitchen:' + prefix + uid));
        if (data?.state && Number.isInteger(data.revision) && data.revision > (newest?.revision ?? -1))
          newest = data;
      } catch { /* Storage or an individual snapshot may be unavailable. */ }
    }
    return newest;
  }

  // Negotiate on reads only. An older server treats an unknown prefix as
  // a stale mutation or rejects it outright. Never retry a purchase.
  const version = data => data.decorSlots === 4 ? 'v4:' : data.expansionCosts ? 'v3:' : 'v2:';
  let protocol = 'v2:';
  async function rpc(uid, action, index, slot, rev) {
    if (!uid || uid !== cloudUser?.id) throw new Error('Войдите в свою учётную запись.');
    let response;
    const call = prefix => cloud.rpc('kitchen_action', {
      p_action: prefix + action, p_item: index, p_slot: slot, p_revision: rev, p_account: uid
    });
    try {
      if (action === 'read') {
        for (const prefix of ['v4:', 'v3:', 'v2:']) {
          response = await call(prefix);
          if (uid !== cloudUser?.id) throw new Error('Учётная запись изменилась.');
          if (response.data?.status !== 'stale' &&
              !/^kitchen_(reopen|invalid)$/.test(response.error?.message)) break;
        }
        if (response.data?.state) protocol = version(response.data);
      } else {
        response = await call(protocol);
      }
    } catch (error) {
      response = {error};
    }
    if (uid !== cloudUser?.id) throw new Error('Учётная запись изменилась.');
    const {data, error, status} = response;
    // Supabase reports fetch failures with status 0. The REST fallback returns
    // the original fetch exception. Never mask a server-side refusal.
    if (action === 'read' && error && (status === 0 || (status == null && !error.code &&
        /failed to fetch|fetch failed|networkerror|network request failed|load failed/i.test(error.message)))) {
      const cached = snapshot(uid);
      if (cached) return {...cached, offline: true};
    }
    if (error || !data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Не удалось обновить кухню. Попробуйте ещё раз.');
    }
    if (data.state && Number.isInteger(data.revision) && data.revision >= (snapshot(uid)?.revision ?? -1)) {
      const key = 'tablebook:kitchen:' + version(data);
      try { localStorage.setItem(key + uid, JSON.stringify(data)); }
      catch { /* A missing cache must not invalidate an accepted operation. */ }
    }
    return data;
  }

  async function request(action = 'read', index = -1, slot = -1, rev = -1) {
    const active = room;
    if (!currentRoom(active)) throw new Error('Откройте «Мою кухню» заново.');
    const page = active.frame.contentDocument;
    const data = await rpc(active.uid, action, index, slot, rev);
    if (!currentRoom(active) || page !== active.frame.contentDocument) {
      throw new Error('Окно кухни закрыто.');
    }
    return data;
  }

  function openDish(index) {
    if (!currentRoom(room) || !Number.isInteger(index) || !dishIds[index]) return false;
    close();
    return openRecipe(dishIds[index], 'base');
  }

  function clearReward() {
    document.getElementById('kitchenClaim')?.remove();
  }

  function ready() {
    const checks = document.querySelectorAll('#recipeSteps [data-check]');
    return checks.length > 0 && [...checks].every(check => check.checked);
  }
  document.getElementById('modalBody').addEventListener('change', event => {
    const claim = document.getElementById('kitchenClaim');
    if (claim && event.target.matches('#recipeSteps [data-check]')) claim.hidden = !ready();
  });

  // The host gives us a canonical ID only for an unmodified catalog recipe.
  function recipe(id) {
    clearReward();
    const uid = cloudUser?.id;
    const index = dishIds.indexOf(id);
    const steps = document.getElementById('recipeSteps');
    if (!uid || (index < 0 && !home?.eligible(id)) || !steps) return;
    if (!steps.querySelector('[data-check]')) return;
    const claim = document.createElement('div');
    claim.id = 'kitchenClaim';
    claim.innerHTML = '<button type="button" class="btn primary" id="kitchenReward">Получить награду</button><small role="status"></small>';
    steps.querySelector('.steps').after(claim);
    const button = claim.firstElementChild;
    const status = claim.lastElementChild;
    const current = () => claim.isConnected && uid === cloudUser?.id &&
      document.getElementById('modal').classList.contains('open');
    claim.hidden = !ready();
    button.onclick = async () => {
      if (!current() || !ready() || button.disabled) return;
      button.disabled = true;
      status.textContent = 'Проверяем награду…';
      try {
        let result = home?.available ? await home.cook(uid, id, () => current() && ready()) : null;
        if (!current()) return;
        if (!result) {
          if (index < 0) {
            status.textContent = 'Сервер пока поддерживает только награды «Моей кухни».';
            return;
          }
          result = await rpc(uid, 'recipe', index, -1, -1);
        }
        if (!current()) return;
        if (result.status !== 'ok' && result.status !== 'claimed') throw new Error();
        button.textContent = result.status === 'ok' ? 'Награда получена' : 'Награда уже получена';
        status.textContent = result.notice || 'Загляните в раздел «Моя кухня».';
      } catch {
        if (!current()) return;
        status.textContent = 'Не удалось проверить награду. Попробуйте ещё раз.';
        button.disabled = false;
      }
    };
  }

  window.tableBookKitchen = {
    get dark() { return document.body.classList.contains('dark'); },
    reset() { close(); clearReward(); },
    back, close, request, openDish, recipe
  };
})();
