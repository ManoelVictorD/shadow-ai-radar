// Regressão auditoria quíntupla 15/12/2026: exposição opt-in sem
// autenticação (Host forjável) — boot recusa bind não-loopback.
import { describe, expect, it } from 'vitest';
import { assertLoopbackBind } from '../src/config';

describe('assertLoopbackBind', () => {
  it('aceita loopback', () => {
    expect(() => assertLoopbackBind('127.0.0.1')).not.toThrow();
    expect(() => assertLoopbackBind('localhost')).not.toThrow();
    expect(() => assertLoopbackBind('::1')).not.toThrow();
  });
  it('recusa exposição na rede', () => {
    expect(() => assertLoopbackBind('0.0.0.0')).toThrow(/recusado/);
    expect(() => assertLoopbackBind('192.168.1.10')).toThrow(/recusado/);
    expect(() => assertLoopbackBind('::')).toThrow(/recusado/);
  });
});
