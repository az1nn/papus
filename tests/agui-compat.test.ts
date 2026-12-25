// Compatibility guard for the narrowly scoped security override of @ag-ui/core.
// The upstream react-headless release pins 0.0.x; Papus does not enable a remote
// chat transport. Exercise its event contract locally without any network access.
import { describe, expect, it } from 'vitest';
import { EventType, agUIAdapter } from '@openuidev/react-headless';

describe('SECURITY: AG-UI core override compatibility', () => {
  it('preserves event identifiers consumed by the installed headless adapters', () => {
    const names = [
      'CUSTOM', 'RUN_ERROR', 'STEP_FINISHED', 'STEP_STARTED',
      'TEXT_MESSAGE_CHUNK', 'TEXT_MESSAGE_CONTENT', 'TEXT_MESSAGE_END', 'TEXT_MESSAGE_START',
      'TOOL_CALL_ARGS', 'TOOL_CALL_CHUNK', 'TOOL_CALL_END', 'TOOL_CALL_RESULT', 'TOOL_CALL_START'
    ] as const;
    for (const name of names) expect(EventType[name]).toBe(name);
  });

  it('parses a local SSE text sequence through the real adapter', async () => {
    const events = [
      { type: EventType.TEXT_MESSAGE_START, messageId: 'm1', role: 'assistant' },
      { type: EventType.TEXT_MESSAGE_CONTENT, messageId: 'm1', delta: 'local' },
      { type: EventType.TEXT_MESSAGE_END, messageId: 'm1' }
    ];
    const response = new Response(events.map(event => 'data: ' + JSON.stringify(event) + '\n\n').join('') + 'data: [DONE]\n\n');
    const actual = [];
    for await (const event of agUIAdapter().parse(response)) actual.push(event);
    expect(actual).toEqual(events);
  });
});
