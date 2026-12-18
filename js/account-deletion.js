// Only the account holder can queue or withdraw a request. The admin review
// takes place outside this client. No local data is cleared by this dialog.
(() => {
  const settings = document.getElementById('accountSettings');
  if (!settings || window.tableBookAccountDeletion) return;
  const trigger = document.createElement('button');
  trigger.id = 'accountDeleteBtn';
  trigger.type = 'button';
  trigger.textContent = 'Удалить аккаунт';
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-controls', 'accountDeletion');
  settings.append(trigger);

  const dialog = document.createElement('dialog');
  dialog.id = 'accountDeletion';
  dialog.setAttribute('aria-labelledby', 'accountDeletionTitle');
  dialog.innerHTML = `
    <header>
      <h2 id="accountDeletionTitle">Удаление аккаунта</h2>
      <button type="button" data-choice="close" aria-label="Закрыть" autofocus>×</button>
    </header>
    <strong class="account-owner"></strong>
    <div role="status" aria-live="polite"></div>
    <section data-step="intro">
      <p>Администратор проверит заявку и свяжется с вами для подтверждения. До начала обработки заявку можно отозвать здесь.</p>
      <p>После удаления исчезнут профиль, личные рецепты и продукты, ссылки на рецепты, меню, избранное и прогресс в «Моей кухне». Восстановить их будет нельзя.</p>
      <p>Заранее сохраните нужные данные. Черновики на устройстве и записи общего справочника останутся.</p>
      <button type="button" data-choice="continue">Продолжить</button>
    </section>
    <section data-step="confirm">
      <label for="accountDeletionWord">Чтобы подтвердить заявку, введите <b>УДАЛИТЬ</b></label>
      <input id="accountDeletionWord" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12">
      <button type="button" data-choice="request" disabled>Отправить заявку на удаление</button>
    </section>
    <section data-step="pending">
      <p>Заявка ожидает проверки. Аккаунт пока доступен. До начала обработки можно отозвать заявку.</p>
      <button type="button" data-choice="cancel">Отозвать заявку</button>
    </section>
    <section data-step="processing">
      <p>Администратор уже обрабатывает заявку. Чтобы уточнить статус, ответьте на письмо о подтверждении удаления.</p>
    </section>
    <section data-step="error">
      <button type="button" data-choice="status">Проверить статус</button>
    </section>
    <button type="button" data-choice="close">Закрыть</button>`;
  document.body.append(dialog);
  const owner = dialog.querySelector('.account-owner');
  const status = dialog.querySelector('[role=status]');
  const input = dialog.querySelector('input');
  const submit = dialog.querySelector('[data-choice=request]');
  const secondary = dialog.lastElementChild;
  let session = null;
  const word = () => input.value.trim().toUpperCase();

  function display(step, message = '') {
    status.textContent = message;
    for (const section of dialog.querySelectorAll('section')) section.hidden = section.dataset.step !== step;
    secondary.textContent = step === 'confirm' ? 'Отмена' : 'Закрыть';
    input.value = '';
    submit.disabled = true;
    dialog.scrollTop = 0;
    if (step === 'confirm') input.focus();
  }
  function reset() {
    session = null;
    if (dialog.open) dialog.close();
    owner.textContent = '';
    display('');
  }
  function back() {
    if (!dialog.open) return false;
    reset();
    return true;
  }
  async function send(action) {
    const active = session;
    if (!active || active.busy || active.uid !== cloudUser?.id || !dialog.open) return;
    if (action === 'request' && (submit.closest('section').hidden || word() !== 'УДАЛИТЬ')) return;
    if (action === 'cancel' && !active.ticket) return;
    active.busy = true;
    const confirmation = action === 'request' ? word() : null;
    display('', action === 'status' ? 'Проверяем статус заявки…' : 'Ждём подтверждения сервера…');
    let timer;
    try {
      const {data, error} = await Promise.race([
        cloud.rpc('account_deletion', {
          p_action: action, p_account: active.uid,
          p_request: action === 'cancel' ? active.ticket : null, p_confirm: confirmation
        }),
        new Promise((_, reject) => {timer = setTimeout(() => reject(new Error('timeout')), 15000);})
      ]);
      if (session !== active || active.uid !== cloudUser?.id) return;
      if (error || !['none', 'pending', 'processing'].includes(data?.status)) throw new Error('unconfirmed');
      if (data.status === 'none') {
        active.ticket = null;
        display('intro', action === 'cancel' ? 'Заявка отозвана.' : action === 'request' ? 'Активной заявки нет.' : '');
      } else {
        if (!data.request_id || !Number.isFinite(Date.parse(data.requested_at))) throw new Error('unconfirmed');
        active.ticket = data.request_id;
        display(data.status, 'Заявка зарегистрирована ' + new Date(data.requested_at).toLocaleDateString('ru-RU') + '.');
      }
    } catch {
      if (session === active && active.uid === cloudUser?.id) {
        display('error', 'Сервер не подтвердил статус заявки. Данные на устройстве сохранены. Проверьте подключение и статус перед повторной отправкой.');
      }
    } finally {
      clearTimeout(timer);
      active.busy = false;
    }
  }
  function open() {
    if (dialog.open) return;
    if (!cloudUser?.id) {
      openTopAuth('login');
      setAuthPlaque('Войдите в нужный аккаунт и откройте «Настройки» → «Удалить аккаунт».', 'success');
      return;
    }
    closeTopAuth();
    session = {uid: cloudUser.id};
    owner.textContent = cloudUser.email || userDisplayName();
    display('');
    dialog.showModal();
    return send('status');
  }
  input.addEventListener('input', () => { submit.disabled = word() !== 'УДАЛИТЬ'; });
  dialog.addEventListener('click', event => {
    const choice = event.target.closest('button')?.dataset.choice;
    if (choice === 'close') reset();
    else if (choice === 'continue') display('confirm');
    else if (['request', 'cancel', 'status'].includes(choice)) send(choice);
  });
  dialog.addEventListener('keydown', event => {
    if (event.key === 'Escape') event.stopPropagation();
  });
  dialog.addEventListener('cancel', event => {event.preventDefault(); reset();});
  trigger.addEventListener('click', open);
  window.tableBookAccountDeletion = {open, reset, back};
})();
