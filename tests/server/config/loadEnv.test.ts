import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadEnvFiles, parseEnvFile } from '@/server/config/loadEnv';

describe('parseEnvFile', () => {
  it('đọc quote, comment, export, giá trị có dấu =', () => {
    expect(
      parseEnvFile(
        ['# c', 'A=1', 'export B="x y"', "C='z' # c", 'D=a=b # note', 'E=', 'F="l1\\nl2"', 'bad line'].join('\n'),
      ),
    ).toEqual({ A: '1', B: 'x y', C: 'z', D: 'a=b', E: '', F: 'l1\nl2' });
  });
});

describe('loadEnvFiles', () => {
  it('thứ tự ưu tiên như Vite và không đè biến có sẵn', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'env-'));
    fs.writeFileSync(path.join(dir, '.env'), 'A=env\nB=env\nC=env\nD=env');
    fs.writeFileSync(path.join(dir, '.env.local'), 'B=local\nC=local');
    fs.writeFileSync(path.join(dir, '.env.production'), 'C=prod');
    const target: NodeJS.ProcessEnv = { D: 'from-docker' };
    const loaded = loadEnvFiles(dir, 'production', target);
    expect(loaded).toEqual(['.env', '.env.local', '.env.production']);
    expect(target).toMatchObject({ A: 'env', B: 'local', C: 'prod', D: 'from-docker' });
  });
});
