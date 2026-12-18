import express, { Request, Response } from "express";
const router = express.Router();
import db from "../lib/db";

router.post("/webhook", async (req: Request, res: Response): Promise<void> => {
  try {
    const { event } = req.body;
    const eventType = event?.type;

    if (eventType === "INITIAL_PURCHASE" || eventType === "RENEWAL") {
      const {
        app_user_id,
        product_id,
        purchased_at_ms,
        expiration_at_ms,
        environment,
        transaction_id,
        price,
        store,
        renewal_number,
        type,
      } = event;

      const existingSub = await db.userSubscription.findFirst({
        where: { appUserId: app_user_id },
      });

      let subscription;
      if (existingSub) {
        subscription = await db.userSubscription.update({
          where: { id: existingSub.id },
          data: {
            productId: product_id,
            purchasedAt: new Date(purchased_at_ms),
            expirationAt: new Date(expiration_at_ms),
            environment,
            transactionId: transaction_id,
            price,
            store,
            renewalNumber: renewal_number,
            type,
          },
        });
      } else {
        subscription = await db.userSubscription.create({
          data: {
            appUserId: app_user_id,
            productId: product_id,
            purchasedAt: new Date(purchased_at_ms),
            expirationAt: new Date(expiration_at_ms),
            environment,
            transactionId: transaction_id,
            price,
            store,
            renewalNumber: renewal_number,
            type,
          },
        });
      }

      await db.transaction.create({
        data: {
          appUserId: app_user_id,
          userSubscriptionId: subscription.id,
          productId: product_id,
          environment,
          transactionId: transaction_id,
          price,
          renewalNumber: renewal_number,
          type,
        },
      });

      res.status(200).send();
      return;
    }

    res.status(200).send();
  } catch (error: any) {
    console.log("❌ Error handling RevenueCat webhook:", error);
    res.status(500).send("Internal Server Error");
  }
});

export default router;
