import { WorkspaceFile, ProjectManifest } from '../types';

export const SAMPLE_WORKSPACE_FILES: WorkspaceFile[] = [
  {
    path: 'src/api/billing.ts',
    name: 'billing.ts',
    language: 'typescript',
    content: `import { Router, Request, Response } from 'express';
import { prisma } from '../db/client';
import { stripe } from '../services/stripe';
import { verifyAuth } from '../middleware/auth';

export const billingRouter = Router();

/**
 * POST /v1/billing/charge
 * Initiates an on-demand billing cycle or payment collection.
 * TARGET: Needs rate limiting and concurrency safeguards!
 */
billingRouter.post('/charge', verifyAuth, async (req: Request, res: Response) => {
  const { customerId, amountCents, currency = 'usd' } = req.body;

  if (!customerId || !amountCents) {
    return res.status(400).json({ error: 'Missing required billing parameters' });
  }

  try {
    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      include: { activeSubscriptions: true }
    });

    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    // Execute charge against payment processor
    const paymentIntent = await stripe.paymentIntents.create({
      amount: amountCents,
      currency,
      customer: customer.stripeCustomerId,
      confirm: true,
      automatic_payment_methods: { enabled: true }
    });

    // Record invoice ledger entry
    const invoice = await prisma.invoice.create({
      data: {
        customerId: customer.id,
        amountCents,
        status: paymentIntent.status === 'succeeded' ? 'PAID' : 'PENDING',
        stripePaymentIntentId: paymentIntent.id
      }
    });

    return res.status(200).json({ success: true, invoiceId: invoice.id });
  } catch (error: any) {
    console.error('[Billing Error]', error);
    return res.status(500).json({ error: error.message || 'Billing failed' });
  }
});

/**
 * GET /v1/billing/invoices/:customerId
 * Retrieves customer billing history.
 */
billingRouter.get('/invoices/:customerId', verifyAuth, async (req: Request, res: Response) => {
  const { customerId } = req.params;
  const invoices = await prisma.invoice.findMany({
    where: { customerId },
    orderBy: { createdAt: 'desc' },
    take: 50
  });
  return res.json({ invoices });
});
`
  },
  {
    path: 'package.json',
    name: 'package.json',
    language: 'json',
    content: `{
  "name": "saas-core-billing",
  "version": "2.4.0",
  "private": true,
  "scripts": {
    "dev": "tsx watch src/server.ts",
    "build": "tsc",
    "test": "vitest run",
    "lint": "eslint src --ext .ts"
  },
  "dependencies": {
    "express": "^4.21.2",
    "@prisma/client": "^5.12.0",
    "stripe": "^14.19.0",
    "zod": "^3.22.4",
    "ioredis": "^5.3.2",
    "dotenv": "^16.4.5"
  },
  "devDependencies": {
    "@types/express": "^4.17.21",
    "@types/node": "^20.11.0",
    "prisma": "^5.12.0",
    "typescript": "^5.3.3",
    "vitest": "^1.4.0"
  }
}
`
  },
  {
    path: 'src/services/stripe.ts',
    name: 'stripe.ts',
    language: 'typescript',
    content: `import Stripe from 'stripe';

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder', {
  apiVersion: '2023-10-16',
  typescript: true,
  maxNetworkRetries: 3
});

export async function verifyWebhookSignature(payload: Buffer, signature: string) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET!;
  return stripe.webhooks.constructEvent(payload, signature, secret);
}
`
  },
  {
    path: 'src/db/schema.prisma',
    name: 'schema.prisma',
    language: 'prisma',
    content: `datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

model Customer {
  id                String    @id @default(uuid())
  email             String    @unique
  stripeCustomerId  String    @unique
  createdAt         DateTime  @default(now())
  updatedAt         DateTime  @updatedAt
  invoices          Invoice[]
}

model Invoice {
  id                    String    @id @default(uuid())
  customerId            String
  customer              Customer  @relation(fields: [customerId], references: [id])
  amountCents           Int
  status                String    // PAID, PENDING, FAILED
  stripePaymentIntentId String?
  createdAt             DateTime  @default(now())
}
`
  },
  {
    path: 'src/middleware/auth.ts',
    name: 'auth.ts',
    language: 'typescript',
    content: `import { Request, Response, NextFunction } from 'express';

export function verifyAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid authorization token' });
  }
  // JWT verification logic...
  next();
}
`
  }
];

export const MOCK_PROJECT_MANIFEST: ProjectManifest = {
  type: 'node',
  manifestPath: 'package.json',
  frameworks: ['Express', 'Prisma', 'Stripe'],
  testFrameworks: ['Vitest'],
  keyDependencies: ['express', '@prisma/client', 'stripe', 'ioredis', 'zod'],
  rawSummary: 'Node/Express API with Prisma ORM, Stripe payments, ioredis, and Vitest suite'
};

export const SAMPLE_PROMPT_PRESETS = [
  {
    label: 'Add rate limiting to billing endpoint',
    prompt: 'Add rate limiting to the billing charge endpoint to prevent brute-force retries and replay attacks.',
    category: 'Security & Traffic',
    contextFile: 'src/api/billing.ts'
  },
  {
    label: 'Refactor auth to support OAuth2 + Passkeys',
    prompt: 'Refactor user authentication to support WebAuthn Passkeys alongside existing OAuth2 Google/GitHub logins without breaking active sessions.',
    category: 'Authentication',
    contextFile: 'src/middleware/auth.ts'
  },
  {
    label: 'Add retry with exponential backoff to Stripe webhooks',
    prompt: 'Implement idempotent webhook processing with exponential backoff retry and a dead-letter queue for failed payment intent webhooks.',
    category: 'Reliability',
    contextFile: 'src/services/stripe.ts'
  },
  {
    label: 'Database read replica failover & connection pooling',
    prompt: 'Configure Prisma connection management to route analytical queries to a read replica with automatic primary failover.',
    category: 'Database & Scale',
    contextFile: 'src/db/schema.prisma'
  }
];
