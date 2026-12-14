import { describe, expect, it } from 'vitest';
import { serializeCsv } from './csv';

describe('serializeCsv', () => {
  it('quotes and escapes values consistently', () => {
    expect(serializeCsv([['a,b', 'say "hi"'], ['plain', 4]])).toBe('"a,b","say ""hi"""\r\n"plain","4"');
  });

  it.each(['=1+1', '+cmd', '-2+3', '@SUM(A1:A2)', '\t@SUM(A:A)'])('neutralizes formula prefix %j', value => {
    expect(serializeCsv([[value]])).toBe(`"'${value}"`);
  });

  it('escapes embedded quotes in a neutralized formula', () => {
    expect(serializeCsv([['  =HYPERLINK("x")']])).toBe('"\'  =HYPERLINK(""x"")"');
  });

  it('preserves ordinary business values', () => {
    expect(serializeCsv([['-10 Main Road', 'A&B', '']])).toBe('"-10 Main Road","A&B",""');
  });
});
