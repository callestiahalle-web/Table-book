// Both editions use one account and the same kitchen ledger.
(() => {
  if (window.tableBookKitchen) return;
  const native = !!window.Capacitor?.isNativePlatform?.();

  const dishIds = ['it-bruschetta', 'cn-tomato-egg', 'med-fish'];
  const dialog = document.createElement('dialog');
  dialog.id = 'kitchenDialog';
  dialog.setAttribute('aria-label', 'Моя кухня');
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
    room = null;
    dialog.replaceChildren();
    if (dialog.open) dialog.close();
    if (leaveEntry) history.back();
  }

  function back() {
    if (!dialog.open) return false;
    if (!room?.frame.contentWindow?.kitchenBack?.()) close();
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

  function open(event) {
    // The global outside-click handler would otherwise dismiss the sign-in form.
    event.stopPropagation();
    const more = document.getElementById('navMore');
    if (event.currentTarget.id === 'kitchenMenu' && more.offsetWidth) more.focus({preventScroll: true});
    more.setAttribute('aria-expanded', 'false');
    if (!cloudUser?.id) {
      openTopAuth('login');
      setAuthPlaque('Войдите, чтобы открыть «Мою кухню» и сохранять растения и декор.', 'success');
      return;
    }
    if (dialog.open) return;
    closeTopAuth();
    const frame = document.createElement('iframe');
    frame.id = 'kitchenFrame';
    frame.title = 'Моя кухня';
    frame.src = './mobile/kitchen/index.html?v=garden3';
    room = {uid: cloudUser.id, frame};
    frame.addEventListener('load', () => {
      frame.contentDocument?.addEventListener('keydown', e => {
        if (e.key === 'Escape' && !e.defaultPrevented && room?.frame === frame) {
          e.preventDefault();
          back();
        }
      });
    });
    dialog.append(frame);
    dialog.showModal();
    rememberRoom();
  }

  function entry(id) {
    const button = document.createElement('button');
    button.id = id;
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', dialog.id);
    button.addEventListener('click', open);
    return button;
  }
  const menu = entry('kitchenMenu');
  if (native) menu.className = 'phone-only';
  menu.textContent = 'Моя кухня';
  document.getElementById('extraLinks').prepend(menu);
  const home = entry('kitchenOpen');
  home.innerHTML = `
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path d="M24 28Q23 15 32 10M24 26Q22 19 14 15"/>
      <path d="M24 19Q23 7 39 5Q39 20 24 19ZM22 21Q10 24 7 11Q21 10 22 21Z" fill="var(--sage)"/>
      <path d="M14 30h20l-3 12H17Z" fill="var(--rose)" stroke="var(--berry)"/>
      <rect x="11" y="25" width="26" height="6" rx="2" fill="var(--tb-field)"/>
    </svg>
    <span><strong>Моя кухня</strong>Растения и декор</span>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>`;
  document.getElementById('cuisineCarouselShell').after(home);

  function currentRoom(active) {
    return !!active && room === active && dialog.open && active.frame.isConnected &&
      active.uid === cloudUser?.id;
  }

  function snapshot(uid) {
    try {
      // Old clients cannot render the new inventory. Only read their cache as a fallback.
      const data = JSON.parse(localStorage.getItem('tablebook:kitchen:v3:' + uid) ??
        localStorage.getItem('tablebook:kitchen:v2:' + uid) ??
        localStorage.getItem('tablebook:kitchen:' + uid));
      if (data?.state && Number.isInteger(data.revision)) return data;
    } catch { /* Storage is optional. */ }
    return null;
  }

  // Until the server update lands, older deployments still support the
  // original two pots. Negotiate on reads only. Never retry a purchase.
  let protocol = 'v2:';
  async function rpc(uid, action, index, slot, rev) {
    if (!uid || uid !== cloudUser?.id) throw new Error('Войдите в свою учётную запись.');
    let response;
    const call = prefix => cloud.rpc('kitchen_action', {
      p_action: prefix + action, p_item: index, p_slot: slot, p_revision: rev, p_account: uid
    });
    try {
      if (action === 'read') {
        response = await call('v3:');
        if (uid !== cloudUser?.id) throw new Error('Учётная запись изменилась.');
        if ((response.data?.status === 'stale' && !response.data.expansionCosts) ||
            /^kitchen_(reopen|invalid)$/.test(response.error?.message)) {
          response = await call('v2:');
        }
        if (response.data?.state) protocol = response.data.expansionCosts ? 'v3:' : 'v2:';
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
      const key = data.expansionCosts ? 'tablebook:kitchen:v3:' : 'tablebook:kitchen:v2:';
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
    if (!uid || index < 0 || !steps) return;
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
        const result = await rpc(uid, 'recipe', index, -1, -1);
        if (!current()) return;
        if (result.status !== 'ok' && result.status !== 'claimed') throw new Error();
        button.textContent = result.status === 'ok' ? 'Награда получена' : 'Награда уже получена';
        status.textContent = 'Загляните в раздел «Моя кухня».';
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
