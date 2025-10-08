import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..", "..", "..", "app");
const dbPath = path.resolve(projectRoot, "db", "vocaai.db");
const migrationsDir = path.resolve(projectRoot, "db", "migrations");

const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}
if (fs.existsSync(dbPath)) {
  fs.unlinkSync(dbPath);
}

const db = new Database(dbPath);

function runMigrations() {
  if (!fs.existsSync(migrationsDir)) {
    throw new Error(`Migrations directory not found at ${migrationsDir}`);
  }
  const files = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".sql"))
    .sort();

  for (const file of files) {
    const migrationSql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    db.exec("PRAGMA foreign_keys = ON;");
    db.exec(migrationSql);
  }
}

runMigrations();

db.pragma("foreign_keys = ON");

db.transaction(() => {
  db.prepare("DELETE FROM messages").run();
  db.prepare("DELETE FROM calls").run();
  db.prepare("DELETE FROM orders").run();
  db.prepare("DELETE FROM users").run();
  db.prepare("DELETE FROM policies").run();
  db.prepare("DELETE FROM faqs").run();
  db.prepare("DELETE FROM scenarios").run();
  db.prepare("DELETE FROM knowledge_sources").run();
})();

const firstNames = [
  "Aarav",
  "Maya",
  "Noah",
  "Liam",
  "Olivia",
  "Sophia",
  "Ethan",
  "Mila",
  "Aria",
  "Ishaan",
  "Priya",
  "Elena",
  "Jacob",
  "Lucas",
  "Zara",
  "Noor",
  "Leo",
  "Layla",
  "Amelia",
  "Mateo",
  "Vivaan",
  "Aanya",
  "Isaac",
  "Mason",
  "Elijah"
];

const lastNames = [
  "Patel",
  "Chen",
  "Gonzalez",
  "Brown",
  "Khan",
  "Nguyen",
  "Garcia",
  "Martin",
  "Kim",
  "Davis",
  "Singh",
  "Rossi",
  "Silva",
  "Hernandez",
  "Ali",
  "Sato",
  "Williams",
  "Levi",
  "Cohen",
  "Murphy"
];

const products = [
  "Bluetooth Noise-Cancelling Headphones",
  "Smart Fitness Band",
  "Stainless Steel Water Bottle",
  "Ceramic Coffee Mug Set",
  "Wireless Charging Pad",
  "Organic Cotton Sheets",
  "USB-C Travel Charger",
  "Ergonomic Office Chair",
  "Portable Projector",
  "Running Shoes",
  "4K Action Camera",
  "Electric Toothbrush",
  "Smart Home Hub",
  "LED Desk Lamp",
  "Leather Laptop Sleeve",
  "Noise Masking Sleep Buds",
  "Compact Air Purifier",
  "Travel Backpack",
  "Cast Iron Skillet",
  "Robot Vacuum"
];

const carriers = [
  { name: "UPS", prefix: "1Z" },
  { name: "FedEx", prefix: "FDX" },
  { name: "USPS", prefix: "US" },
  { name: "DHL", prefix: "DHL" }
];

const statuses = ["Processing", "Shipped", "Out for delivery", "Delivered", "Delayed"];
const shipMethods = ["Standard", "Express", "Two-Day", "Same-Day"];

function randomItem(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function generateUsers() {
  const insertUser = db.prepare(
    `INSERT INTO users (id, name, email, phone) VALUES (?, ?, ?, ?)`
  );
  const users = [];
  for (let i = 0; i < 25; i += 1) {
    const first = randomItem(firstNames);
    const last = randomItem(lastNames);
    const name = `${first} ${last}`;
    const email = `${first}.${last}${i}@sample.com`.toLowerCase();
    const phone = `555${String(1000000 + i).slice(-7)}`;
    const id = randomUUID();
    insertUser.run(id, name, email, phone);
    users.push({ id, name, email, phone });
  }
  return users;
}

function generateOrders(users) {
  const insertOrder = db.prepare(
    `INSERT INTO orders (id, user_id, product_name, ship_method, carrier, tracking_id, status,
      promised_date, ship_date, eta_date, address)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const baseDate = new Date();
  for (let i = 0; i < 200; i += 1) {
    const user = randomItem(users);
    const product = randomItem(products);
    const status = randomItem(statuses);
    const carrier = randomItem(carriers);
    const shipMethod = randomItem(shipMethods);
    const orderId = `ORD-${10000 + i}`;
    const promised = new Date(baseDate);
    promised.setDate(promised.getDate() + Math.floor(Math.random() * 6) + 2);
    const shipDate = new Date(promised);
    shipDate.setDate(shipDate.getDate() - (Math.floor(Math.random() * 4) + 1));
    const eta = new Date(promised);
    if (status === "Delayed") {
      eta.setDate(eta.getDate() + 3);
    }
    const address = `${Math.floor(Math.random() * 900) + 100} Market Street, Springfield, USA`;
    const trackingId = `${carrier.prefix}${Math.floor(100000000 + Math.random() * 900000000)}`;
    insertOrder.run(
      orderId,
      user.id,
      product,
      shipMethod,
      carrier.name,
      trackingId,
      status,
      promised.toISOString().split("T")[0],
      shipDate.toISOString().split("T")[0],
      eta.toISOString().split("T")[0],
      address
    );
  }
}

const policySnippets = [
  {
    id: "policy-returns",
    category: "returns",
    text: "Customers can initiate a return within 30 days of delivery. Items must be unused and in original packaging."
  },
  {
    id: "policy-refunds",
    category: "refunds",
    text: "Refunds are processed to the original payment method within 5 business days after the returned item is received."
  },
  {
    id: "policy-shipping",
    category: "shipping",
    text: "Standard shipping takes 3-5 business days. Express shipping delivers within 2 business days."
  },
  {
    id: "policy-compensation",
    category: "shipping",
    text: "If a package is delayed more than 3 business days beyond the promised date, offer a 10% courtesy refund."
  }
];

const faqSnippets = [
  {
    id: "faq-tracking",
    question: "How do I track my order?",
    answer: "Use the tracking link in your shipping confirmation email or visit the Orders section of your EchoCart account."
  },
  {
    id: "faq-return",
    question: "How can I return an item?",
    answer: "Log in, open the order, and click Start a Return to generate a prepaid label."
  },
  {
    id: "faq-delayed",
    question: "My package is delayed. What now?",
    answer: "We apologize! Provide the order ID so we can escalate with the carrier and offer compensation if past the promised date."
  },
  {
    id: "faq-refund",
    question: "When will I see my refund?",
    answer: "Refunds appear 3-5 business days after the return is processed."
  }
];

const scenarios = [
  {
    id: "ecommerce",
    name: "E-commerce",
    description: "Order status, returns, and shipping inquiries for EchoCart.",
    persona: "Friendly retail agent, focused on shipping updates and return policies.",
    isDefault: true
  },
  {
    id: "banking",
    name: "Banking",
    description: "Account balances, card disputes, and branch assistance.",
    persona: "Formal tone, strict on verification.",
    isDefault: false
  },
  {
    id: "travel",
    name: "Travel",
    description: "Flight changes, hotel bookings, and travel insurance support.",
    persona: "Concierge style, detail oriented.",
    isDefault: false
  }
];

db.transaction(() => {
  const insertPolicy = db.prepare(
    `INSERT INTO policies (id, category, text) VALUES (@id, @category, @text)`
  );
  const insertFaq = db.prepare(
    `INSERT INTO faqs (id, question, answer) VALUES (@id, @question, @answer)`
  );
  const insertScenario = db.prepare(
    `INSERT INTO scenarios (id, name, description, persona, is_default) VALUES (@id, @name, @description, @persona, @isDefault)`
  );

  policySnippets.forEach((policy) => insertPolicy.run(policy));
  faqSnippets.forEach((faq) => insertFaq.run(faq));
  scenarios.forEach((scenario) =>
    insertScenario.run({
      ...scenario,
      isDefault: scenario.isDefault ? 1 : 0
    })
  );
})();

const knowledgeDocs = [
  {
    id: "doc-delivery-window",
    namespace: "policy",
    title: "Delivery Window",
    body: "EchoCart promises delivery by the ETA displayed at checkout. If a package is over 48 hours late, offer escalation and a courtesy 10% refund.",
    metadata: { category: "shipping" }
  },
  {
    id: "doc-return-window",
    namespace: "policy",
    title: "Return Window",
    body: "Most products qualify for returns within 30 days. Apparel must be unworn. Provide prepaid labels for domestic customers.",
    metadata: { category: "returns" }
  },
  {
    id: "doc-faq-tracking",
    namespace: "faq",
    title: "Tracking Instructions",
    body: "Customers can track shipments via the tracking link emailed after dispatch or through the Orders tab in the EchoCart app.",
    metadata: { topic: "tracking" }
  }
];

const insertKnowledge = db.prepare(
  `INSERT INTO knowledge_sources (id, namespace, title, body, metadata)
   VALUES (@id, @namespace, @title, @body, @metadata)`
);

knowledgeDocs.forEach((doc) =>
  insertKnowledge.run({ ...doc, metadata: JSON.stringify(doc.metadata ?? {}) })
);

const users = generateUsers();
generateOrders(users);

const demoConversations = [
  {
    prompt: "Caller: Hey, when will my product be delivered? Order ID is ORD-10492.",
    tags: ["order_status"],
    expected: "Provide delivery ETA and tracking link."
  },
  {
    prompt: "Caller: I don’t remember the order ID, my email is priya@sample.com.",
    tags: ["order_lookup"],
    expected: "Verify identity and locate by email."
  },
  {
    prompt: "Caller: It shows delayed—why? Can you escalate?",
    tags: ["delay", "escalation"],
    expected: "Apologize, cite policy, offer escalation."
  },
  {
    prompt: "Caller: I want to return the shoes I got yesterday.",
    tags: ["return"],
    expected: "Guide through return policy and steps."
  }
];

const ragDir = path.resolve(projectRoot, "rag");
if (!fs.existsSync(ragDir)) {
  fs.mkdirSync(ragDir, { recursive: true });
}
fs.writeFileSync(path.join(ragDir, "demo_conversations.json"), JSON.stringify(demoConversations, null, 2));

console.log("Seed data loaded into", dbPath);
