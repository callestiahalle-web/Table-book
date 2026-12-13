(() => {
  const updates = window.Capacitor?.Plugins?.TableBookUpdates;
  if (!updates) return;
  const addControl = (parent, label, style) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = style;
    button.textContent = label;
    button.addEventListener('click', async () => {
      document.querySelector('#navMore').setAttribute('aria-expanded', 'false');
      try {
        await updates.check();
      } catch {
        button.textContent = 'Повторить проверку';
      }
    });
    document.querySelector(parent).append(button);
    return button;
  };
  const menu = addControl('#extraLinks', 'Обновления', 'phone-only');
  const profile = addControl('#topAuthPanel', 'Проверить обновления', 'auth-mode');
  const more = document.querySelector('#navMore');
  function showUpdate({version}) {
    more.classList.toggle('has-update', !!version);
    more.setAttribute('aria-label', version ? 'Ещё. Доступно обновление ' + version : 'Ещё');
    menu.textContent = version ? 'Обновить до ' + version : 'Обновления';
    profile.textContent = version ? 'Доступна версия ' + version + ' · Обновить' : 'Проверить обновления';
  }
  updates.addListener('availability', showUpdate);
  updates.available().then(showUpdate).catch(() => {});
})();
