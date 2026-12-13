(() => {
  const updates = window.Capacitor?.Plugins?.TableBookUpdates;
  if (!updates) return;

  const more = document.querySelector('#navMore');
  const menu = document.createElement('button');
  const profile = document.createElement('button');
  menu.className = 'phone-only';
  profile.className = 'auth-mode';
  document.querySelector('#extraLinks').append(menu);
  document.querySelector('#topAuthPanel').append(profile);

  const notice = document.createElement('section');
  notice.id = 'updateNotice';
  notice.hidden = true;
  notice.setAttribute('aria-label', 'Обновление приложения');
  notice.innerHTML = `
    <div class="update-message" role="status" aria-live="polite">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>
      </svg>
      <strong>Доступна версия <span></span></strong>
    </div>
    <div class="update-actions">
      <button type="button" id="updateLater">Позже</button>
      <button type="button" id="updateNow">Обновить</button>
    </div>`;
  document.querySelector('.book-header').append(notice);
  const number = notice.querySelector('span');
  const install = notice.querySelector('#updateNow');
  const storageKey = 'tablebook:update-reminder';
  const day = 24 * 60 * 60 * 1000;
  let later;
  try { later = JSON.parse(localStorage.getItem(storageKey)); } catch {}
  let version = '';
  let received = false;
  function showUpdate(info) {
    version = info?.version || '';
    more.classList.toggle('has-update', !!version);
    more.setAttribute('aria-label', version ? 'Ещё. Доступно обновление ' + version : 'Ещё');
    menu.textContent = version ? 'Обновить до ' + version : 'Обновления';
    profile.textContent = version ? 'Доступна версия ' + version + ' · Обновить' : 'Проверить обновления';
    const remaining = later?.until - Date.now();
    const hidden = !version || (version === later?.version && remaining > 0 && remaining <= day);
    if (number.textContent !== version) number.textContent = version;
    notice.hidden = hidden;
  }
  notice.querySelector('#updateLater').onclick = () => {
    later = {version, until: Date.now() + day};
    try { localStorage.setItem(storageKey, JSON.stringify(later)); } catch {}
    notice.hidden = true;
  };
  for (const button of [menu, profile, install]) {
    button.type = 'button';
    button.addEventListener('click', async () => {
      more.setAttribute('aria-expanded', 'false');
      try {
        await updates.check();
      } catch {
        button.textContent = 'Повторить проверку';
      }
    });
  }
  showUpdate({});
  updates.addListener('availability', info => {
    received = true;
    showUpdate(info);
  });
  // A slow cached read must not undo the newer result of a network check.
  updates.available().then(info => { if (!received) showUpdate(info); }).catch(() => {});
})();
