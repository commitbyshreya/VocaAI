const intentMatchers = [
    { intent: 'order_status', pattern: /(order|package|delivery).*(status|arriv|ship|track)/i },
    { intent: 'return_request', pattern: /return|exchange|replace/i },
    { intent: 'refund_policy', pattern: /refund|policy/i },
    { intent: 'greeting', pattern: /\b(hi|hello|hey)\b/i }
];
export function detectIntent(utterance) {
    for (const matcher of intentMatchers) {
        if (matcher.pattern.test(utterance)) {
            return matcher.intent;
        }
    }
    return 'unknown';
}
export function extractOrderKey(utterance, state) {
    const orderId = matchOrderId(utterance) ?? state.slots.orderId;
    if (orderId) {
        state.slots.orderId = orderId;
        return { by: 'order_id', value: orderId };
    }
    const email = matchEmail(utterance) ?? state.slots.email;
    if (email) {
        state.slots.email = email;
        return { by: 'email', value: email };
    }
    const phone = matchPhone(utterance) ?? state.slots.phone;
    if (phone) {
        state.slots.phone = phone;
        return { by: 'phone', value: phone };
    }
    return null;
}
function matchOrderId(text) {
    const match = text.match(/(ORD[-\s]?\d{4,6})/i);
    return match ? match[1].replace(/\s/, '').toUpperCase() : undefined;
}
function matchEmail(text) {
    const match = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    return match ? match[0] : undefined;
}
function matchPhone(text) {
    const match = text.match(/\b(\+?1[-.\s]?)?(\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4})\b/);
    if (!match) {
        return undefined;
    }
    return match[0]
        .replace(/[()\s.-]/g, '')
        .replace(/^1/, '')
        .replace(/\+/, '');
}
