// Playwright + Chrome. Run: node scripts/test-android-upgrade-storage.cjs
// UPGRADE_FROM, UPGRADE_VIA, UPGRADE_TO may point at extracted assets/public directories.
// Simulates replacing the web payload twice, not Android installation or key rotation.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { test } = require('node:test')
const fs = require('node:fs')
const path = require('node:path')

// Use the prepared mobile payload by default. Supply an extracted previous
// version for UPGRADE_FROM when testing an actual transition.
const fixtures = path.join(__dirname, '..', 'www')
const versions = [
  process.env.UPGRADE_FROM || fixtures,
  process.env.UPGRADE_VIA || fixtures,
  process.env.UPGRADE_TO || fixtures
].map(dir => path.resolve(dir))
const origin = 'https://localhost'
const user = { id: '00000000-0000-4000-8000-000000000051', email: 'offline@example.invalid' }

test('Android web storage survives two offline payload upgrades on the same origin', async t => {
  const documents = versions.map(dir => fs.readFileSync(path.join(dir, 'index.html')))
  const browser = await chromium.launch({ channel: 'chrome', headless: true,
    args: ['--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND'] })
  t.after(() => browser.close())
  const context = await browser.newContext({
    offline: true, serviceWorkers: 'block', reducedMotion: 'no-preference',
    isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 }
  })
  let version = 0
  const errors = []
  await context.routeWebSocket('**/*', socket => socket.close())
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin !== origin || route.request().method() !== 'GET') return route.abort()
    if (url.pathname === '/fixture') return route.fulfill({ contentType: 'text/html', body: '<!doctype html>' })
    const name = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1))
    if (!/^(?:index\.html$|site\.webmanifest$|android-updates\.js$|(?:assets|css|data|js|mobile)\/)/.test(name))
      return route.abort()
    const root = versions[version], file = path.resolve(root, name)
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return route.abort()
    return route.fulfill({ path: file, headers: { 'cache-control': 'no-store' } })
  })
  await context.addInitScript(() => { window.Capacitor = { isNativePlatform: () => true } })
  const page = await context.newPage()
  page.setDefaultTimeout(6000)
  page.on('pageerror', e => errors.push(e.message))

  // Create the session only once, in a clean, offline context. Never restore localStorage on reload.
  await page.goto(origin + '/fixture')
  await page.evaluate(user => {
    localStorage.setItem('tableBookSupabaseSession', JSON.stringify({ user, access_token: 'offline-test-only' }))
  }, user)

  async function load() {
    const response = version ? await page.reload() : await page.goto(origin + '/')
    assert.ok((await response.body()).equals(documents[version]), 'wrong web payload')
    await page.waitForSelector('#countryGrid button')
    await page.waitForFunction(id => typeof cloudUser !== 'undefined' && cloudUser?.id === id, user.id)
    assert.equal(await page.evaluate(() => location.origin), origin)
    assert.equal(await page.evaluate(() => navigator.onLine), false)
  }
  // Put a probe into the same IndexedDB store used for cached public barcode shards.
  const barcodeProbe = write => page.evaluate(async write => {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('table-book-public-gtin', 1)
      req.onupgradeneeded = () => req.result.createObjectStore('shards')
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction('shards', write ? 'readwrite' : 'readonly')
        const store = tx.objectStore('shards')
        if (write) store.put(Uint8Array.of(50, 51).buffer, 'offline-test')
        const result = store.get('offline-test')
        tx.oncomplete = () => resolve([...new Uint8Array(result.result)])
        tx.onabort = () => reject(tx.error)
      })
    } finally { db.close() }
  }, write)
  await load()
  assert.deepEqual(await barcodeProbe(true), [50, 51])
  const date = await page.evaluate(async () => {
    const date = localDateKey(new Date())
    const dish = { id: 'test-dish', title: 'Пробный гарнир', category: 'Гарниры', source: 'custom',
      servings: 1, ingredients: ['Картофель — 200 г'], steps: ['Отварить.'], weight: 200 }
    const product = { id: 'test-product', title: 'Пробная упаковка', source: 'custom',
      category: 'Закуски', productOnly: true, labelProduct: true, labelUnit: 'g', weight: 100,
      packageSize: 400, barcode: '0123456789012', ingredients: ['Пробная упаковка — 100 г'], steps: [],
      servings: 1, nutritionMode: 'manual', nutrition100: { kcal: 102, protein: 7, fat: 2, carbs: 14 } }
    persistLibraryEntry(dish)
    persistLibraryEntry(product)
    state.theme = 'dark'
    setTheme()
    state.pantryTags = ['рис']
    state.likedRecipes = [{ id: dish.id, source: dish.source }]
    state.shoppingWeekStart = localDateKey(startOfMealWeek(date))
    commitMealDay(date, { lunch: [{ source: dish.source, id: dish.id, servings: 1 }] })
    await renderShoppingList()
    document.querySelector('#shoppingList input[data-product]').click()
    return date
  })
  async function editDraft(title, seconds) {
    await page.fill('#myTitle', title)
    await page.fill('#mySteps', 'Смешать.\nПодать.')
    await page.evaluate(value => {
      const duration = document.querySelector('#wheelDuration')
      duration.value = value
      duration.dispatchEvent(new Event('input'))
    }, seconds)
    await page.waitForFunction(expected =>
      readLocalBook(localBookKey('draft', 'new'))?.fields.myTitle === expected &&
      readLocalBook(personalCacheKey(cloudUser))?.myRecipes?.length === 2, title)
  }
  async function inspect(title, seconds) {
    assert.deepEqual(await barcodeProbe(false), [50, 51])
    const snapshot = await page.evaluate(async date => {
      await renderShoppingList()
      const product = myRecipes.find(item => item.id === 'test-product')
      return {
        items: myRecipes.map(item => item.id).sort(),
        steps: myRecipes.find(item => item.id === 'test-dish')?.steps,
        barcode: product?.barcode, size: product?.packageSize, macros: product?.nutrition100,
        liked: state.likedRecipes, pantry: state.pantryTags, theme: document.body.classList.contains('dark'),
        wheel: document.querySelector('#wheelDuration').value,
        dirty: state.mealDirtyDays, lunch: state.mealPlan[date]?.lunch.map(x => x.id),
        checks: [...document.querySelectorAll('#shoppingList input[data-product]')].map(x => x.checked)
      }
    }, date)
    assert.deepEqual(snapshot, {
      items: ['test-dish', 'test-product'], steps: ['Отварить.'],
      barcode: '0123456789012', size: 400, macros: { kcal: 102, protein: 7, fat: 2, carbs: 14 },
      liked: [{ id: 'test-dish', source: 'custom' }], pantry: ['рис'], theme: true, wheel: seconds,
      dirty: [date], lunch: ['test-dish'], checks: [true]
    })
    await page.click('#myRecipesCard')
    await page.click('#showProducts')
    assert.match(await page.innerText('#myLibrary'), /Пробная упаковка/)
    await page.click('#showRecipes')
    await page.click('#createMyRecipe')
    assert.equal(await page.inputValue('#myTitle'), title)
    assert.equal(await page.inputValue('#mySteps'), 'Смешать.\nПодать.')
    assert.deepEqual(errors, [])
  }

  await page.click('#myRecipesCard')
  await page.click('#createMyRecipe')
  await editDraft('Черновик первого выпуска', '7')
  version = 1
  await load()
  await inspect('Черновик первого выпуска', '7')

  // A second edit distinguishes genuine persistence from replaying the initial fixture.
  await editDraft('Черновик второго выпуска', '4')
  // Kitchen first shipped in .51. Supply a synthetic server snapshot for its offline reader.
  await page.evaluate(id => {
    localStorage.setItem('tablebook:kitchen:' + id, JSON.stringify({
      revision: 1, now: Math.floor(Date.now() / 1000),
      state: {
        coins: 85, purchased: true, style: 0, styles: [0], cat: 0, table: [3, 4], decor: [3, 8, 4],
        seeds: [3, 2, 2, 1, -1, 1, 1, 0], owned: Array(8).fill(0), claims: [], hidden: [], pots: [null, null]
      }
    }))
  }, user.id)
  version = 2
  await load()
  await inspect('Черновик второго выпуска', '4')
  await page.tap('#navMore')
  await page.tap('#kitchenMenu')
  const room = page.frameLocator('#kitchenFrame')
  await room.locator('.sync').waitFor()
  assert.match(await room.locator('.sync').innerText(), /Сохранённая копия/)
  assert.equal(await room.locator('.balance').getAttribute('aria-label'), 'Монеты. Баланс 85')
  assert.deepEqual(errors, [])
})
