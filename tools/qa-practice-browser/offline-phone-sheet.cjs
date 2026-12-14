// 用本機網頁測試手機未配對時的紀錄單，以及輸入配對碼後仍無法連線的情況。
// 用法：node offline-phone-sheet.cjs <遙控器網址> <截圖資料夾>
const assert = require('node:assert/strict');
const { mkdir } = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.PW_CORE || 'playwright-core');

const remoteURL = new URL(process.argv[2] || 'http://127.0.0.1:9071/modes/remote.html');
remoteURL.search = '?role=remote';
const shotDir = process.argv[3] || 'E:/主控台/報告/sheet截圖/offline';

async function verifyLayout(page) {
  const layout = await page.evaluate(() => {
    const ids = ['#ps-tab', '#link-code-input', '#link-join button'];
    return {
      fits: document.documentElement.scrollWidth <= innerWidth,
      reachable: ids.map(selector => {
        const el = document.querySelector(selector);
        const rect = el.getBoundingClientRect();
        const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
        return rect.width > 0 && rect.height > 0 && !el.disabled && el.contains(hit);
      }),
    };
  });
  assert.deepEqual(layout, { fits: true, reachable: [true, true, true] });
}

async function main() {
  await mkdir(shotDir, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROME });
  const errors = [];
  const watch = page => {
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  };
  try {
    const desktop = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    watch(desktop);
    await desktop.goto(remoteURL.href);
    await desktop.locator('#ps-tab').waitFor();
    await verifyLayout(desktop);
    await desktop.locator('#ps-tab').click();
    await desktop.getByRole('dialog', { name: '期末考紀錄單' }).waitFor();

    const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    phone.setDefaultTimeout(5000);
    watch(phone);
    let peerLoads = 0;
    await phone.route('**/vendor/peerjs-1.5.5.min.js', route => {
      peerLoads++;
      return route.fulfill({ contentType: 'application/javascript', body: '// 模擬配對服務無法使用' });
    });
    await phone.goto(remoteURL.href);
    const tab = phone.locator('#ps-tab');
    const panel = phone.getByRole('dialog', { name: '期末考紀錄單' });
    const cell = id => phone.locator(`.ps-cell[data-id="${id}"]`);
    const key = action => phone.locator(`#ps-keys [data-a="${action}"]`).tap();
    const minimize = () => phone.locator('#ps-min').tap();
    await tab.waitFor();
    await verifyLayout(phone);
    assert.equal(peerLoads, 0, '未輸入配對碼時無須載入配對元件');
    await phone.screenshot({ path: path.join(shotDir, '01-未連線遙控器.png') });

    await tab.tap();
    await panel.waitFor();
    const expected = { name: '練習同學', subj: '測試受測者' };
    await phone.getByRole('textbox', { name: '姓名', exact: true }).fill(expected.name);
    await phone.getByRole('textbox', { name: '受測者', exact: true }).fill(expected.subj);
    const fields = await phone.locator('.ps-cell').evaluateAll(cells => cells.map(el => [el.dataset.id, el.dataset.kind]));
    assert.equal(fields.length + 2, 50);
    const samples = {
      wd: ['set:67', '67'], dom: ['set:OD', 'OD'],
      s: ['set:PL', 'PL'], c: ['dec:25', '0.25'], a: ['set:90', '90'], va: ['set:1.0', '1.0'],
    };
    const headerNumbers = { sid: '123456', pd: '62', date: '2026/12/14' };
    for (const [id, kind] of fields) {
      await cell(id).tap();
      if (kind === 'num') {
        for (const digit of headerNumbers[id]) await key(digit);
        expected[id] = headerNumbers[id];
      } else {
        const [action, value] = samples[kind];
        if (kind === 'c') await key('-');
        await key(action);
        expected[id] = kind === 'c' ? '-0.25' : value;
      }
    }
    await cell('OD.net.va').tap();
    await key('n:1');
    await key('n:1');
    expected['OD.net.va'] = '1.0+2';
    await key('next');
    assert.equal(await phone.locator('.ps-active').getAttribute('data-id'), 'OS.net.s');
    await key('prev');
    assert.equal(await phone.locator('.ps-active').getAttribute('data-id'), 'OD.net.va');
    await phone.locator('#ps-body').evaluate(el => { el.scrollTop = 0; });
    await phone.screenshot({ path: path.join(shotDir, '02-未連線填寫紀錄單.png') });

    await minimize();
    await panel.waitFor({ state: 'hidden' });
    await phone.reload();
    await tab.waitFor();
    assert.equal(await panel.isVisible(), false);
    await tab.tap();
    await panel.waitFor();
    assert.deepEqual(await phone.evaluate(() => PhoneSheet.sheet.cells), expected);
    assert.equal(await phone.getByRole('textbox', { name: '姓名', exact: true }).inputValue(), expected.name);
    assert.equal(await cell('OD.net.va').locator('.ps-v').textContent(), '1.0+2');
    assert.equal(await cell('ou.va').locator('.ps-v').textContent(), '1.0');

    const checkOffline = async () => {
      await phone.locator('#ps-check').tap();
      const note = phone.locator('#ps-note');
      await note.waitFor();
      assert.equal(await note.textContent(), '目前未連線到電腦，連線配對後即可對答案。');
      assert.equal(await phone.evaluate(() => PhoneSheet.answer), null);
    };
    await checkOffline();
    await phone.screenshot({ path: path.join(shotDir, '03-離線對答案提示.png') });

    await minimize();
    await phone.locator('#link-code-input').fill('123456');
    await phone.getByRole('button', { name: '連線', exact: true }).tap();
    await phone.waitForURL('**/*?role=remote&code=123456');
    await phone.waitForFunction(() => window.remoteLink?.netState === 'unsupported');
    assert.equal(peerLoads, 1);
    await tab.tap();
    await checkOffline();
    assert.deepEqual(await phone.evaluate(() => PhoneSheet.sheet.cells), expected);

    const clear = phone.getByRole('button', { name: '新紀錄單（清空）' });
    phone.once('dialog', dialog => dialog.dismiss());
    await clear.tap();
    assert.deepEqual(await phone.evaluate(() => PhoneSheet.sheet.cells), expected);
    phone.once('dialog', dialog => dialog.accept());
    await clear.tap();
    await phone.reload();
    await panel.waitFor();
    assert.deepEqual(await phone.evaluate(() => PhoneSheet.sheet.cells), {});
    assert.deepEqual(errors, []);
    console.log(`通過：390×844 與 1366×768 入口可點、${fields.length + 2} 個欄位離線填寫與重整保存、縮放、清空確認、離線對答案，console/page errors 皆為 0。`);
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
