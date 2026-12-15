import { describe, expect, it } from '@jest/globals';

import { aimHint, cpuHint } from '../aimHint';

describe('aimHint (issue #306)', () => {
  it('言うことがない普通の狙いではヒントを出さない（空のピルを描かない）', () => {
    expect(aimHint({ pitchOpen: false, inkast: false, advanced: false })).toBeNull();
  });

  it.each([
    [{ pitchOpen: true, inkast: false, advanced: false }, '扇形を閉じると投げられます'],
    [{ pitchOpen: true, inkast: true, advanced: true }, '扇形を閉じると投げられます'],
    [{ pitchOpen: false, inkast: true, advanced: false }, '相手陣へ投げ入れる'],
    [{ pitchOpen: false, inkast: true, advanced: true }, '相手陣へ投げ入れる'],
    [{ pitchOpen: false, inkast: false, advanced: true }, '黄線から投げられる'],
  ])('%o では「%s」', (state, text) => {
    expect(aimHint(state)).toBe(text);
  });
});

describe('cpuHint (issue #310)', () => {
  const PHASES = ['aiming', 'flying', 'placing', 'settled', 'turnOver', 'over'];

  it('CPUが狙う・投げる間は何も出さない：誰の番かはHUDの「CPUの番」だけ', () => {
    for (const phase of ['aiming', 'flying', 'settled']) {
      expect(cpuHint({ cpuPlaces: false, cpuTurn: true, phase })).toBeNull();
    }
  });

  it('HUDが言わないことだけを出す：CPUのペナルティクッブ置きとターン終了', () => {
    expect(cpuHint({ cpuPlaces: true, cpuTurn: false, phase: 'placing' })).toBe('CPUがペナルティクッブを置いています…');
    expect(cpuHint({ cpuPlaces: false, cpuTurn: true, phase: 'turnOver' })).toBe('CPUのターン終了');
  });

  it('「〜の番」と同じことは、どの場面でも言わない', () => {
    for (const phase of PHASES) {
      for (const cpuTurn of [true, false]) {
        for (const cpuPlaces of [true, false]) {
          const hint = cpuHint({ cpuPlaces, cpuTurn, phase });
          expect(hint ?? '').not.toMatch(/の番|狙って|投げ入れ中/);
          expect(hint).not.toBe('');
        }
      }
    }
  });

  it('CPUが関わらなければ何も出さない（オンライン・2人対戦・練習）', () => {
    for (const phase of PHASES) expect(cpuHint({ cpuPlaces: false, cpuTurn: false, phase })).toBeNull();
  });
});
