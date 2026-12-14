import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseTargetAudience } from '../src/routes/community.routes';

describe('Announcement Recipient Targeting', () => {
  it('parses ALL targeting mode by default', () => {
    assert.deepEqual(parseTargetAudience('ALL'), { mode: 'ALL' });
    assert.deepEqual(parseTargetAudience(''), { mode: 'ALL' });
  });

  it('parses GROUP:<id> targeting mode', () => {
    assert.deepEqual(parseTargetAudience('GROUP:5'), { mode: 'GROUP', groupId: 5 });
    assert.deepEqual(parseTargetAudience('GROUP:invalid'), { mode: 'ALL' });
  });

  it('parses INDIVIDUAL:<ids> targeting mode', () => {
    assert.deepEqual(parseTargetAudience('INDIVIDUAL:10, 20,30'), {
      mode: 'INDIVIDUAL',
      memberIds: [10, 20, 30],
    });
    assert.deepEqual(parseTargetAudience('INDIVIDUAL:'), { mode: 'ALL' });
  });
});
