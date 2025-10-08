import { detectIntent, extractOrderKey } from './nlu.js';
import { getOrder, searchFAQ, searchPolicy } from './tools.js';
import { callLLM } from './llmClient.js';
import { systemPrompt } from './prompts/systemPrompt.js';
import { ConversationState, Scenario } from './types.js';
import { logger } from './logger.js';

type ContextPack = {
  order?: unknown;
  faqs?: Array<{ text: string; score: number }>;
  policies?: Array<{ text: string; score: number }>;
  intent: string;
};

export async function respond(
  utterance: string,
  state: ConversationState,
  scenario: Scenario
): Promise<{ reply: string; shouldSpeak: boolean; context: ContextPack }> {
  const intent = detectIntent(utterance);
  const context: ContextPack = { intent };

  const key = extractOrderKey(utterance, state);
  if (key) {
    const order = getOrder({ by: key.by, value: key.value });
    if (order) {
      context.order = order;
    }
  }

  if (intent === 'order_status' || intent === 'return_request') {
    const [faqs, policies] = await Promise.all([
      searchFAQ(intent === 'order_status' ? 'delivery status' : 'returns process'),
      searchPolicy(intent === 'order_status' ? 'shipping' : 'returns')
    ]);
    context.faqs = faqs.map((item) => ({ text: item.text, score: item.score }));
    context.policies = policies.map((item) => ({ text: item.text, score: item.score }));
  }

  const prompt = buildPrompt(utterance, state, scenario, context);
  const llmResponse = await callLLM({
    prompt,
    maxTokens: 120,
    temperature: 0.2
  });

  state.history.push({ role: 'user', text: utterance });
  state.history.push({ role: 'assistant', text: llmResponse.reply });

  logger.debug({ intent, context }, 'LLM response generated');

  return { ...llmResponse, context };
}

function buildPrompt(
  utterance: string,
  state: ConversationState,
  scenario: Scenario,
  context: ContextPack
): string {
  const history = state.history.slice(-6);

  const faissContext = [
    ...(context.faqs?.map((faq) => `${faq.text}`) ?? []),
    ...(context.policies?.map((policy) => `${policy.text}`) ?? [])
  ].join('\n\n');

  const orderBlock = context.order
    ? JSON.stringify(context.order, null, 2)
    : 'null';

  const convoHistory = history
    .map((turn) => `${turn.role === 'user' ? 'Customer' : 'Agent'}: ${turn.text}`)
    .join('\n');

  const scenarioBlock = scenario
    ? `Scenario: ${scenario.name}. Persona: ${scenario.persona}.`
    : '';

  return `
${systemPrompt}

${scenarioBlock}

Relevant info (may be empty):
${faissContext || 'None'}

Known order (may be null):
${orderBlock}

Recent conversation:
${convoHistory || 'None'}

Customer just said: "${utterance}"

Produce a single short human reply only (no lists, no headings, no tool names, no examples).
If order details are missing, politely ask for order id/email/phone.
If unclear, use the clarification line from SYSTEM.
`.trim();
}
