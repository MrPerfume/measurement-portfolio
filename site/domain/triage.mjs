import { event, requireRule } from './common.mjs';

export function triageAction(state, action) {
  const sample = state.triage.samples.find((item) => item.id === action.sampleId);
  requireRule(sample, '分流样例不存在。');

  switch (action.type) {
    case 'applyGreenTriage': {
      requireRule(sample.lane === 'green', '只有绿灯无硬伤样例允许直通更新活台账。');
      if (sample.status === 'synced') return '绿灯证此前已更新活台账，幂等防重未重复留痕。';
      const device = state.baseline.live.find((item) => item.id === sample.targetId);
      requireRule(device, '未在现行活台账找到对应设备。');
      const previousValidUntil = device.validUntil;
      device.validUntil = sample.nextValidUntil;
      device.lastCertId = sample.certNumber;
      device.lastSource = '场景 7 · 绿灯证秒扫直通';
      sample.status = 'synced';
      sample.syncedAt = state.data.meta.referenceDate;
      event(
        state,
        'triage.green_synced',
        device.id,
        '绿灯证秒扫更新活台账',
        sample.certNumber + '（' + sample.ledgerRange + ' ↔ ' + sample.certRange + '）已顺延有效期 ' + previousValidUntil + ' → ' + sample.nextValidUntil + '；年初原始底板未改动。',
      );
      return '绿灯证已同步至现行活台账：' + device.name + ' 到期日 ' + previousValidUntil + ' → ' + sample.nextValidUntil + '（年初底板未变）。';
    }
    case 'attemptAmberDirectSync': {
      requireRule(sample.lane === 'amber', '该样例不是黄灯硬伤拦停项。');
      const reasons = sample.hardDefects.join('；');
      const prefix = sample.archiveDiff?.synced ? '静态档案同步不核销 L1 硬伤：' : 'L1 硬伤拦截：';
      throw new Error(prefix + '严禁直出入账（' + reasons + '）。');
    }
    case 'syncAmberArchive': {
      requireRule(sample.lane === 'amber' && sample.archiveDiff, '该样例没有可同步的静态档案差异。');
      if (sample.archiveDiff.synced) return '静态档案差异已同步，未重复留痕；L1 硬伤仍锁死。';
      const device = state.baseline.live.find((item) => item.id === sample.targetId);
      requireRule(device, '未在现行活台账找到对应设备。');
      for (const change of sample.archiveDiff.fields) {
        if (change.field === '安装位置') device.location = change.after;
        if (change.field === '铭牌厂家') device.manufacturer = change.after;
      }
      device.archiveNote = '静态档案已同步（硬伤待处理，有效期未变）';
      sample.archiveDiff.synced = true;
      event(
        state,
        'triage.archive_synced',
        device.id,
        '独立同步静态档案（硬伤未核销）',
        sample.certNumber + ' 仅同步安装位置与铭牌厂家至活台账；委托方抬头开串与标准器超期等 L1 硬伤仍锁死，有效期未变。',
      );
      return '静态档案已独立同步至活台账；L1 硬伤仍严格锁死，不可直出入账。';
    }
    case 'runPurpleVisionScan': {
      requireRule(sample.lane === 'purple' && sample.visionState, '该样例不是紫灯无文字层扫描件。');
      if (sample.status === 'manual_review') return '已完成 AI 视觉补扫并处于人工核对态，未重复调用。';
      sample.status = 'manual_review';
      sample.certNumber = sample.visionState.extracted.certNumber;
      sample.certModel = sample.visionState.extracted.model;
      sample.certRange = sample.visionState.extracted.range;
      sample.calibratedOn = sample.visionState.extracted.calibratedOn;
      sample.resultLabel = sample.visionState.extracted.resultLabel;
      sample.visionState.scannedAt = state.data.meta.referenceDate;
      event(
        state,
        'triage.vision_extracted',
        sample.targetId,
        'AI 视觉按需补扫内页完成',
        sample.certNumber + '（含「见内页」多页扫描件）提取完成并转为人工核对态；未自动更新活台账。',
      );
      return '已模拟 AI 视觉补扫（含内页）并提取字段，当前转为「人工核对态」，未自动更新活台账。';
    }
    default:
      throw new Error('未知三灯分流动作。');
  }
}
