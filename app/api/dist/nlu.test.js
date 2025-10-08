import { describe, expect, it } from 'vitest';
import { detectIntent, extractOrderKey } from './nlu.js';
describe('detectIntent', () => {
    it('detects order status intent', () => {
        expect(detectIntent('Where is my order status?')).toBe('order_status');
    });
    it('detects return intent', () => {
        expect(detectIntent('I need to return these shoes')).toBe('return_request');
    });
});
describe('extractOrderKey', () => {
    it('extracts order id from utterance', () => {
        const state = {
            callId: 'call',
            scenarioId: 'ecommerce',
            slots: {},
            history: []
        };
        const result = extractOrderKey('Order ID is ORD-12345', state);
        expect(result).toEqual({ by: 'order_id', value: 'ORD-12345' });
    });
    it('falls back to stored state', () => {
        const state = {
            callId: 'call',
            scenarioId: 'ecommerce',
            slots: { email: 'user@example.com' },
            history: []
        };
        const result = extractOrderKey('still waiting', state);
        expect(result).toEqual({ by: 'email', value: 'user@example.com' });
    });
});
