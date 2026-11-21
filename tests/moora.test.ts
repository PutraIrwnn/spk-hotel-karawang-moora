import test from 'node:test';
import assert from 'node:assert/strict';
import {
  convertRoomRateToScale,
  convertTollDistanceToScale,
  convertRatingToScale,
  calculateFacilityIndex,
  convertFacilityIndexToScale,
  convertStarClassToScale,
  convertHotelToMatrixRow,
} from '../shared/rubric.ts';
import { PAPER_BASELINE_HOTELS, PAPER_DEFAULT_WEIGHTS } from '../shared/baseline.ts';

test('Table 3 conversion closes all boundary gaps deterministically', () => {
  assert.deepEqual(
    [349999, 350000, 500000, 500001, 700000, 700001, 900000, 900001].map(convertRoomRateToScale),
    [1, 2, 2, 3, 3, 4, 4, 5],
  );
  assert.deepEqual(
    [1.49, 1.5, 2.45, 2.5, 3.49, 3.5, 5.0, 5.01].map(convertTollDistanceToScale),
    [1, 2, 2, 3, 3, 4, 4, 5],
  );
  assert.deepEqual(
    [3.49, 3.5, 3.95, 4.0, 4.25, 4.3, 4.55, 4.6].map(convertRatingToScale),
    [1, 2, 2, 3, 3, 4, 4, 5],
  );
  assert.deepEqual(
    [0, 50, 51, 65, 66, 75, 76, 85, 86, 100].map(convertFacilityIndexToScale),
    [1, 1, 2, 2, 3, 3, 4, 4, 5, 5],
  );
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(convertStarClassToScale), [1, 1, 2, 3, 4, 5, 5]);
});

test('Baseline A1..A10 dataset yields exact paper C4 indices and Matrix X rows', () => {
  assert.equal(PAPER_BASELINE_HOTELS.length, 10);
  assert.equal(
    PAPER_DEFAULT_WEIGHTS.reduce((sum, w) => sum + w.weightPct, 0),
    100,
  );
  const byCode = new Map(PAPER_BASELINE_HOTELS.map((h) => [h.code, h]));
  assert.equal(calculateFacilityIndex(byCode.get('A1')!.facilities), 100);
  assert.equal(calculateFacilityIndex(byCode.get('A2')!.facilities), 90);
  assert.equal(calculateFacilityIndex(byCode.get('A3')!.facilities), 90);
  assert.equal(calculateFacilityIndex(byCode.get('A4')!.facilities), 80);
  assert.equal(calculateFacilityIndex(byCode.get('A5')!.facilities), 80);
  assert.equal(calculateFacilityIndex(byCode.get('A6')!.facilities), 80);
  assert.equal(calculateFacilityIndex(byCode.get('A7')!.facilities), 65);
  assert.equal(calculateFacilityIndex(byCode.get('A8')!.facilities), 100);
  assert.equal(calculateFacilityIndex(byCode.get('A9')!.facilities), 80);
  assert.equal(calculateFacilityIndex(byCode.get('A10')!.facilities), 35);

  assert.deepEqual(convertHotelToMatrixRow(byCode.get('A3')!), [3, 1, 5, 5, 4]);
  assert.deepEqual(convertHotelToMatrixRow(byCode.get('A6')!), [2, 2, 4, 4, 3]);
  assert.deepEqual(convertHotelToMatrixRow(byCode.get('A8')!), [4, 2, 4, 5, 4]);
  assert.deepEqual(convertHotelToMatrixRow(byCode.get('A4')!), [3, 4, 4, 4, 4]);
  assert.deepEqual(convertHotelToMatrixRow(byCode.get('A2')!), [4, 4, 4, 5, 4]);
  assert.deepEqual(convertHotelToMatrixRow(byCode.get('A5')!), [3, 5, 5, 4, 4]);
  assert.deepEqual(convertHotelToMatrixRow(byCode.get('A9')!), [3, 4, 4, 4, 3]);
  assert.deepEqual(convertHotelToMatrixRow(byCode.get('A10')!), [1, 3, 4, 1, 2]);
  assert.deepEqual(convertHotelToMatrixRow(byCode.get('A1')!), [5, 4, 5, 5, 4]);
  assert.deepEqual(convertHotelToMatrixRow(byCode.get('A7')!), [2, 5, 3, 2, 3]);
});
