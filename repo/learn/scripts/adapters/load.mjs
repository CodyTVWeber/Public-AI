import * as chatTranscript from './chat-transcript.mjs';
import * as cursorCloud from './cursor-cloud.mjs';
import * as cursorPr from './cursor-pr.mjs';
import * as grokBot from './grok-bot.mjs';

const TABLE = {
  'chat-transcript': chatTranscript,
  'cursor-cloud': cursorCloud,
  'cursor-pr': cursorPr,
  'grok-bot': grokBot,
};

export function adapterNames() {
  return Object.keys(TABLE).sort();
}

export function loadAdapter(name) {
  const adapter = TABLE[name];
  if (!adapter) throw new Error(`Unknown source ${name}; known: ${adapterNames().join(', ')}`);
  return adapter;
}