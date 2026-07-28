import { SerialNumber } from './serial-number';
import { ValidationError } from '../../../common/errors/domain-error';

describe('SerialNumber', () => {
  it.each(['SKY-1234-5678', 'SKY-AB12-CD34', 'SKY-0000-0000', 'SKY-ZZZZ-9999'])(
    'accepts valid serial %s',
    (value) => {
      expect(SerialNumber.create(value).value).toBe(value);
    },
  );

  it('normalizes case and trims whitespace', () => {
    expect(SerialNumber.create('  sky-ab12-cd34 ').value).toBe('SKY-AB12-CD34');
  });

  it.each([
    ['ABC-1234-5678', 'wrong prefix'],
    ['SKY-123-5678', 'too few chars in group'],
    ['SKY-12345-678', 'wrong group boundaries'],
    ['SKY-12_4-5678', 'non-alphanumeric char'],
    ['SKY-1234-5678-9', 'extra group'],
    ['', 'empty'],
    ['SKY12345678', 'no dashes'],
  ])('rejects invalid serial %s (%s)', (value) => {
    expect(() => SerialNumber.create(value)).toThrow(ValidationError);
  });

  it('is equal by value', () => {
    expect(SerialNumber.create('SKY-1234-5678').equals(SerialNumber.create('SKY-1234-5678'))).toBe(
      true,
    );
    expect(SerialNumber.create('SKY-1234-5678').equals(SerialNumber.create('SKY-0000-0000'))).toBe(
      false,
    );
  });
});
