import { dayNumber, event, requireRule } from './common.mjs';

export function computeBaselineDiffs(state) {
  const frozenById = new Map(state.baseline.frozen.map((item) => [item.id, item]));
  const diffs = [];

  for (const live of state.baseline.live) {
    const base = frozenById.get(live.id);
    if (!base) {
      diffs.push({
        id: live.id,
        name: live.name,
        kind: 'added',
        kindLabel: '年中新增',
        changes: [
          { field: '新增记录', before: '年初底板无', after: live.model + ' · ' + live.workshop + ' · 到期 ' + live.validUntil },
        ],
        source: live.lastSource || '场景 8 · 年中新增',
      });
      continue;
    }

    const changes = [];
    if (live.workshop !== base.workshop) {
      changes.push({ field: '所属车间', before: base.workshop, after: live.workshop });
    }
    if (live.validUntil !== base.validUntil) {
      changes.push({ field: '有效期至', before: base.validUntil, after: live.validUntil });
    }
    if (live.location !== base.location) {
      changes.push({ field: '安装位置', before: base.location, after: live.location });
    }
    if (live.manufacturer !== base.manufacturer) {
      changes.push({ field: '铭牌厂家', before: base.manufacturer, after: live.manufacturer });
    }
    if (changes.length === 0) continue;

    let kind = 'archive';
    let kindLabel = '档案同步';
    if (live.validUntil !== base.validUntil && live.workshop !== base.workshop) {
      kind = 'multiple';
      kindLabel = '顺延 + 调拨';
    } else if (live.validUntil !== base.validUntil) {
      kind = 'renewed';
      kindLabel = '到期顺延';
    } else if (live.workshop !== base.workshop) {
      kind = 'transferred';
      kindLabel = '车间调拨';
    }

    diffs.push({
      id: live.id,
      name: live.name,
      kind,
      kindLabel,
      changes,
      source: live.lastSource || (kind === 'archive' ? '场景 7 · 静态档案同步' : '场景 8 · 活台账操作'),
    });
  }

  return diffs;
}

export function baselineAction(state, action) {
  switch (action.type) {
    case 'transferBaselineDevice': {
      const device = state.baseline.live.find((item) => item.id === action.deviceId);
      requireRule(device, '请选择要调拨的活台账设备。');
      requireRule(state.data.baseline.workshops.includes(action.workshop), '请选择有效的目标车间。');
      if (device.workshop === action.workshop) return '设备已在' + action.workshop + '，未产生重复调拨。';
      const previous = device.workshop;
      device.workshop = action.workshop;
      device.lastSource = '场景 8 · 车间调拨';
      state.ui.forms.baselineTransfer = {};
      event(
        state,
        'baseline.transferred',
        device.id,
        '活台账车间调拨',
        device.name + '（' + device.id + '）从「' + previous + '」调拨至「' + action.workshop + '」；年初原始底板未改动。',
      );
      return '调拨完成：' + device.name + ' ' + previous + ' → ' + action.workshop + '（年初底板只读未变）。';
    }
    case 'addBaselineDevice': {
      const name = String(action.name ?? '').trim();
      const model = String(action.model ?? '').trim();
      const range = String(action.range ?? '').trim();
      const workshop = String(action.workshop ?? '').trim();
      const validUntil = String(action.validUntil ?? '').trim();
      requireRule(name.length >= 2 && name.length <= 32, '请填写 2～32 字的设备名称。');
      requireRule(model.length >= 1 && model.length <= 24, '请填写设备型号。');
      requireRule(range.length >= 1 && range.length <= 24, '请填写测量量程。');
      requireRule(state.data.baseline.workshops.includes(workshop), '请选择所属车间。');
      dayNumber(validUntil);
      const id = 'DEMO-BASE-NEW-' + String(state.baseline.nextSeq++).padStart(2, '0');
      state.baseline.live.push({
        id,
        name,
        model,
        range,
        workshop,
        location: '年中新登记',
        manufacturer: '合成登记厂家',
        validUntil,
        status: '在用',
        lastCertId: '待首检',
        lastSource: '场景 8 · 年中新增',
      });
      state.ui.forms.baselineAdd = {};
      event(
        state,
        'baseline.added',
        id,
        '活台账新增年中设备',
        name + '（' + model + '，' + range + '）登记入「' + workshop + '」，有效期至 ' + validUntil + '；年初原始底板未改动。',
      );
      return '新增成功：' + name + '（' + id + '）已写入现行活台账，年初底板锁定不变。';
    }
    default:
      throw new Error('未知双层台账动作。');
  }
}
