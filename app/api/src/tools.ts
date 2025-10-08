import { db } from './db.js';
import { searchRAG } from './ragClient.js';
import { ToolGetOrderParams, Order } from './types.js';

export function getOrder(params: ToolGetOrderParams): Order | null {
  switch (params.by) {
    case 'order_id': {
      const stmt = db.prepare('SELECT * FROM orders WHERE id = ?');
      const row = stmt.get(params.value) as Order | undefined;
      return row ?? null;
    }
    case 'email': {
      const stmt = db.prepare(
        `SELECT o.* FROM orders o
         JOIN users u ON u.id = o.user_id
         WHERE lower(u.email) = lower(?) ORDER BY o.promised_date DESC LIMIT 1`
      );
      const row = stmt.get(params.value) as Order | undefined;
      return row ?? null;
    }
    case 'phone': {
      const stmt = db.prepare(
        `SELECT o.* FROM orders o
         JOIN users u ON u.id = o.user_id
         WHERE u.phone = ? ORDER BY o.promised_date DESC LIMIT 1`
      );
      const row = stmt.get(params.value) as Order | undefined;
      return row ?? null;
    }
    default:
      return null;
  }
}

export async function searchFAQ(query: string) {
  return searchRAG({
    namespace: 'faq',
    query
  });
}

export async function searchPolicy(query: string) {
  return searchRAG({
    namespace: 'policy',
    query
  });
}
