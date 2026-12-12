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
  };
  addControl('#extraLinks', 'Обновления', 'phone-only');
  addControl('#topAuthPanel', 'Проверить обновления', 'auth-mode');
})();
