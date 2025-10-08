export type Order = {
  id: string;
  user_id: string;
  product_name: string;
  ship_method: string;
  carrier: string;
  tracking_id: string;
  status: string;
  promised_date: string | null;
  ship_date: string | null;
  eta_date: string | null;
  address: string;
};

export type CallMessage = {
  call_id: string;
  role: 'customer' | 'agent' | 'system';
  text: string;
  timestamp: string;
};

export type CallRecord = {
  id: string;
  started_at: string;
  ended_at: string | null;
  scenario_id: string | null;
  scenario?: string | null;
  description?: string | null;
  customer_name: string | null;
  summary: string | null;
  sentiment: string | null;
};

export type ToolGetOrderParams =
  | { by: 'order_id'; value: string }
  | { by: 'email'; value: string }
  | { by: 'phone'; value: string };

export type Scenario = {
  id: string;
  name: string;
  description: string;
  persona: string;
  isDefault?: boolean;
};

export type ConversationState = {
  callId: string;
  scenarioId: string;
  customerName?: string;
  slots: {
    orderId?: string;
    email?: string;
    phone?: string;
  };
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
};
