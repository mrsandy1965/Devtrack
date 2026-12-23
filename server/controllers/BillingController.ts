import BillingService from '../services/BillingService';
import asyncHandler from '../utils/asyncHandler';
import { FREE_LIMITS, billingEnabled } from '../config/plans';

class BillingController {
  /** For the pricing page. The price itself lives in Dodo; this label has to match it. */
  plans = asyncHandler(async (_req, res) => {
    res.json({
      success: true,
      billingEnabled: billingEnabled(),
      freeLimits: FREE_LIMITS,
      proPrice: process.env.PRO_PRICE_LABEL || null,
      supportEmail: process.env.SUPPORT_EMAIL || null,
    });
  });

  checkout = asyncHandler(async (req, res) => {
    res.json({ success: true, url: await BillingService.checkout(req.user) });
  });

  portal = asyncHandler(async (req, res) => {
    res.json({ success: true, url: await BillingService.portal(req.user) });
  });

  webhook = asyncHandler(async (req, res) => {
    await BillingService.handleWebhook(req.headers, req.body as Buffer);
    res.json({ received: true });
  });
}

export default new BillingController();
