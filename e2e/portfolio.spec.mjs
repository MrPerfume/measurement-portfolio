import { test, expect } from '@playwright/test';

const nav = (page, name) => page.locator('#scenario-nav').getByRole('button', { name, exact: true }).click();
const role = (page, name) => page.locator('#role-buttons').getByRole('button', { name, exact: true }).click();
const status = (page) => page.locator('#notice-region');
const form = (page, name) => page.getByRole('form', { name, exact: true });
const scope = (page) => page.locator('#scenario-content');
const reference = '2026-09-07';

async function pickOption(root, comboboxLabel, optionText) {
  const trigger = root.getByRole('combobox', { name: comboboxLabel, exact: true });
  await trigger.click();
  const listboxId = await trigger.getAttribute('aria-controls');
  await root.page().locator('#' + listboxId).getByRole('option', { name: optionText, exact: false }).first().click();
}

async function expectInWorkingViewport(locator) {
  await expect(locator).toBeInViewport();
  const box = await locator.boundingBox();
  expect(box.y).toBeGreaterThanOrEqual(72);
}

test.beforeEach(async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') errors.push(message.text());
  });
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== 'http://localhost:4187') errors.push('Unexpected request: ' + request.url());
  });
  await page.goto('/');
  await expect(page.locator('#workspace-title')).toHaveText('计划外收件');
  page._portfolioErrors = errors;
});

test.afterEach(async ({ page, context }) => {
  expect(page._portfolioErrors).toEqual([]);
  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.querySelectorAll('select, datalist, details').length)).toBe(0);
});

test('发布资源版本隔离旧脚本并覆盖整个模块依赖图', async ({ page }) => {
  const versions = [];
  await page.route('**/*.mjs*', async (route) => {
    const version = new URL(route.request().url()).searchParams.get('v');
    versions.push(version);
    if (!version) await route.fulfill({ contentType: 'text/javascript', body: 'throw new Error("stale module must not load")' });
    else await route.continue();
  });
  await page.reload();
  await expect(page.locator('#workspace-title')).toHaveText('计划外收件');
  expect(versions.length).toBeGreaterThanOrEqual(10);
  expect(new Set(versions).size).toBe(1);
  expect(versions[0]).toMatch(/^[a-f0-9]{16}$/);
  const styles = await page.locator('link[rel="stylesheet"]').getAttribute('href');
  expect(styles).toBe('styles.css?v=' + versions[0]);
});

test('8 场景直达、非法参数防注入回退、旧锚点与边界弹层', async ({ page }) => {
  for (const [id, label] of [
    ['weekly', '周报检'],
    ['intake', '计划外收件'],
    ['lab', '在检跟进'],
    ['returns', '取回与领取'],
    ['certificate', '连续复核'],
    ['audit', '审计闭环'],
    ['triage', '三灯分流'],
    ['baseline', '双层台账'],
  ]) {
    await page.goto('/?scenario=' + id + '#demo');
    await expect(page.locator('#workspace-title')).toHaveText(label);
    await expect(page.locator('#demo-title')).toBeFocused();
    await expect(page.locator('#event-count')).toHaveText('1 条事件');
  }
  await page.goto('/?scenario=%3Cscript%3Ealert(1)%3C%2Fscript%3E#demo');
  await expect(page.locator('#workspace-title')).toHaveText('计划外收件');
  expect(await page.evaluate(() => document.body.innerHTML.includes('<script>alert'))).toBe(false);

  for (const id of ['top', 'cases', 'demo', 'evidence', 'boundary']) {
    await page.goto('/#' + id);
    await expect(page.locator('#' + id)).toBeInViewport();
  }

  await page.getByRole('button', { name: '纯静态合成演示', exact: true }).click();
  await expect(page.locator('#boundary-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#boundary-dialog')).toBeHidden();
});

test('场景 7 ↔ 场景 8 ↔ 审计闭环跨场景串联与底板不可变', async ({ page }) => {
  await nav(page, '三灯分流');

  // 绿灯秒扫直通 → 联动活台账到期顺延
  await scope(page).getByRole('button', { name: '一键更新活台账', exact: true }).click();
  await expect(status(page)).toContainText('2026-09-30 → 2027-09-06');

  // 黄灯 L1 硬伤拦停 + 展开静态档案同步后仍严禁直出
  await scope(page).getByRole('button', { name: '尝试直出入账', exact: true }).click();
  await expect(status(page)).toContainText('L1 硬伤拦截');
  await scope(page).getByRole('button', { name: /静态档案差异/ }).click();
  await scope(page).getByRole('button', { name: '独立同步静态档案', exact: true }).click();
  await expect(status(page)).toContainText('L1 硬伤仍严格锁死');
  await scope(page).getByRole('button', { name: '尝试直出入账', exact: true }).click();
  await expect(status(page)).toContainText('静态档案同步不核销 L1 硬伤');

  // 紫灯 AI 视觉按需补扫转人工核对
  await scope(page).getByRole('button', { name: '模拟 AI 视觉补扫（含内页）', exact: true }).click();
  await expect(status(page)).toContainText('人工核对态');
  await expect(scope(page).locator('[data-triage-lane="purple"]')).toContainText('DEMO-ZS-INNER-308');

  // 跳转双层台账 → 变动对比实时列出绿灯顺延与静态档案同步
  await scope(page).getByRole('button', { name: '前往双层台账核对', exact: true }).click();
  await expect(page.locator('#workspace-title')).toHaveText('双层台账');
  await expect(scope(page).getByRole('tab', { name: /变动对比/ })).toContainText('(2)');
  await expect(scope(page)).toContainText('2027-09-06');
  await expect(scope(page)).toContainText('锅炉房控制柜');

  // 活台账调拨 + 新增年中设备
  await scope(page).getByRole('tab', { name: /现行活台账/ }).click();
  const transfer = form(page, '调拨车间（仅写活台账）');
  await pickOption(transfer, '目标设备', 'DEMO-BASE-004');
  await pickOption(transfer, '调入车间', '演示车间二');
  await transfer.getByRole('button', { name: '确认调拨', exact: true }).click();
  await expect(status(page)).toContainText('演示质检室 → 演示车间二');

  const addForm = form(page, '新增年中设备（仅写活台账）');
  await addForm.getByLabel('设备名称', { exact: true }).fill('数字微压计');
  await addForm.getByLabel('型号', { exact: true }).fill('DM-50');
  await addForm.getByLabel('测量量程', { exact: true }).fill('0~50kPa');
  await pickOption(addForm, '所属车间', '演示化验室');
  await addForm.getByRole('button', { name: '登记新增设备', exact: true }).click();
  await expect(scope(page).locator('[data-live-id="DEMO-BASE-NEW-01"]')).toContainText('数字微压计');

  // 年初原始底板（只读）：零编辑按钮且逐行值严格冻结
  await scope(page).getByRole('tab', { name: /年初原始底板/ }).click();
  await expect(scope(page).locator('[data-frozen-id="DEMO-BASE-001"]')).toContainText('2026-09-30');
  await expect(scope(page).locator('[data-frozen-id="DEMO-BASE-002"]')).toContainText('锅炉房二层');
  await expect(scope(page).locator('[data-frozen-id="DEMO-BASE-004"]')).toContainText('演示质检室');
  await expect(scope(page).locator('[data-frozen-id="DEMO-BASE-NEW-01"]')).toHaveCount(0);
  await expect(scope(page).locator('form, button[type="submit"]')).toHaveCount(0);

  // 审计闭环检索新事件
  await nav(page, '审计闭环');
  const search = scope(page).getByLabel('检索审计事件');
  await search.fill('triage.green_synced');
  await expect(scope(page).locator('.event-list li')).toHaveCount(1);
  await expect(scope(page).locator('.event-list li')).toContainText('DEMO-ZS-2026-101');
});

test('原 6 场景回归：收件→送出→混合取回→自定义下拉键盘支持→审计闭环', async ({ page }) => {
  await page.getByRole('button', { name: '接收正常设备', exact: true }).click();
  await page.getByRole('button', { name: '形成送出轮次', exact: true }).click();
  await nav(page, '在检跟进');
  await role(page, '检测方');
  await expect(page.locator('[data-round-id="DEMO-ROUND-NEW-1"]')).toContainText('在检 2 台');
  await role(page, '计量管理员');
  const execution = form(page, '登记实际校验结果');
  await execution.getByLabel('数字压力表', { exact: false }).check();
  await execution.getByLabel('温度变送器', { exact: false }).check();
  // 键盘操作自定义下拉
  const resultTrigger = execution.getByRole('combobox', { name: '校验结论', exact: true });
  await resultTrigger.focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await execution.getByLabel('我确认所选设备已实际完成校验（合成演示事实）').check();
  await execution.getByRole('button', { name: '确认登记结果' }).click();
  await page.getByRole('button', { name: '载入合成证书', exact: true }).click();
  await nav(page, '取回与领取');
  let transfer = form(page, '登记交接');
  await transfer.getByLabel('数字压力表', { exact: false }).check();
  await pickOption(transfer, '交接方式', '取回计量室');
  await transfer.getByRole('button', { name: '登记取回', exact: true }).click();
  await expect(scope(page).locator('[data-object-id="DEMO-EQ-0001"]')).toContainText('待领取');
  await expectInWorkingViewport(status(page));
  transfer = form(page, '登记交接');
  await transfer.getByLabel('温度变送器', { exact: false }).check();
  await pickOption(transfer, '交接方式', '部门在检测单位直领');
  await pickOption(transfer, '实际领取人（直领或领取必选）', '演示领取人甲');
  await pickOption(transfer, '使用部门（直领或领取必选）', '演示使用部门一');
  await transfer.getByRole('button', { name: '登记取回', exact: true }).click();
  const pickup = form(page, '确认计量室领取');
  await pickup.getByLabel('数字压力表', { exact: false }).check();
  await pickOption(pickup, '实际领取人（直领或领取必选）', '演示领取人乙');
  await pickOption(pickup, '使用部门（直领或领取必选）', '演示使用部门二');
  await pickup.getByRole('button', { name: '确认计量室领取' }).click();
  await expect(scope(page)).toContainText('本轮实物已全部领取');
  await nav(page, '审计闭环');
  await expect(scope(page)).toContainText('检测单位直领完成');
  await expect(scope(page)).toContainText('计量室领取完成');
});

test('周单发布、排期版本、分次到场和连续复核完整闭环', async ({ page }) => {
  await nav(page, '周报检');
  const create = form(page, '从计划组建立周单');
  await create.getByLabel('压力仪表组', { exact: false }).check();
  await create.getByRole('button', { name: '建立周单草稿' }).click();
  await page.getByRole('button', { name: '发布并冻结范围' }).click();
  await role(page, '检测方');
  const proposal = form(page, '提出排期或改期建议');
  await pickOption(proposal, '计划组', '压力仪表组');
  await proposal.getByRole('button', { name: '提交排期建议' }).click();
  await role(page, '计量管理员');
  await page.getByRole('button', { name: '接受此建议' }).click();
  for (const name of ['现场压力表 A', '现场压力表 B']) {
    const attendance = form(page, '核对实际到场 · 压力仪表组');
    await attendance.getByLabel(name, { exact: false }).check();
    await attendance.getByRole('button', { name: '确认本次到场' }).click();
  }
  const execution = form(page, '登记实际校验结果');
  await execution.getByLabel('现场压力表 A', { exact: false }).check();
  await execution.getByLabel('现场压力表 B', { exact: false }).check();
  await pickOption(execution, '校验结论', '合格');
  await execution.getByLabel('我确认所选设备已实际完成校验（合成演示事实）').check();
  await execution.getByRole('button', { name: '确认登记结果' }).click();
  await page.getByRole('button', { name: '载入合成证书', exact: true }).click();
  await nav(page, '连续复核');
  for (const id of ['DEMO-CERT-AUTO-1', 'DEMO-CERT-AUTO-2']) {
    await page.locator('.certificate-queue').getByRole('button', { name: new RegExp(id) }).click();
    await page.getByRole('button', { name: '执行匹配检查', exact: true }).click();
    await page.getByLabel('我已人工核对日期、结论与证据（合成演示）').check();
    await page.getByRole('button', { name: '确认复核并推进结果', exact: true }).click();
  }
  await nav(page, '周报检');
  await expect(scope(page)).toContainText('已闭环 · 只读');
});

test('角色草稿保留、减少动效、刷新重置与全场景零溢出', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto');
  for (const label of ['周报检', '计划外收件', '在检跟进', '取回与领取', '连续复核', '审计闭环', '三灯分流', '双层台账']) {
    await nav(page, label);
    await expect(page.locator('#workspace-title')).toHaveText(label);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  }
  await nav(page, '取回与领取');
  const transfer = form(page, '登记交接');
  await transfer.getByLabel('实际交接时间（北京时间）').fill(reference + 'T12:30');
  await role(page, '管理者');
  await expect(transfer.getByRole('button', { name: '登记取回', exact: true })).toBeDisabled();
  await role(page, '计量管理员');
  await expect(transfer.getByLabel('实际交接时间（北京时间）')).toHaveValue(reference + 'T12:30');
  await page.getByRole('button', { name: '重置演示', exact: true }).click();
  await expect(page.locator('#workspace-title')).toHaveText('计划外收件');
  await expect(page.locator('#event-count')).toHaveText('1 条事件');
});
