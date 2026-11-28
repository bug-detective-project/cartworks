import { describe, expect, it } from 'vitest';
import { messages } from '../messages.ts';

describe('what the QA says when Gate 2 fails', () => {
  it('follows the type of the ticket, in both languages', () => {
    expect(messages.en.results.gate2Failed('fix')).toContain('the reported bug is still unresolved');
    expect(messages.en.results.gate2Failed('build')).toContain('the ticket is not delivered yet');
    expect(messages.en.results.gate2Failed('refactor')).toContain('the behavior is intact, but the code has not reached the goal of the ticket');
    expect(messages.pt.results.gate2Failed('fix')).toContain('o bug reportado ainda não foi resolvido');
    expect(messages.pt.results.gate2Failed('build')).toContain('o ticket ainda não foi entregue');
    expect(messages.pt.results.gate2Failed('refactor')).toContain('o comportamento está intacto, mas o código não atingiu a meta do ticket');
  });

  it('says a type it does not know as a bug still unresolved', () => {
    expect(messages.en.results.gate2Failed(undefined)).toBe(messages.en.results.gate2Failed('fix'));
  });
});
