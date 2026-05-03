import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// Indian Payment Mock (Razorpay)
app.post("/api/payment/india", (req, res) => {
  const { amount, plan } = req.body;
  console.log(`Initializing Razorpay for ${plan} - ₹${amount}`);
  res.json({
    success: true,
    orderId: `order_in_${Math.random().toString(36).substring(7)}`,
    currency: "INR",
    amount: amount
  });
});

// International Payment Mock (Stripe)
app.post("/api/payment/global", (req, res) => {
  const { amount, plan } = req.body;
  console.log(`Initializing Stripe for ${plan} - $${amount}`);
  res.json({
    success: true,
    checkoutUrl: "https://checkout.stripe.com/mock-session",
    sessionId: `cs_test_${Math.random().toString(36).substring(7)}`
  });
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Babe AI Automation running on http://localhost:${PORT}`);
  });
}

startServer();
