import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import Groq from "groq-sdk";
import nodemailer from "nodemailer";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Razorpay from "razorpay";
import { Resend } from "resend";

import {
  initializeApp,
  applicationDefault,
  getApps
} from "firebase-admin/app";

import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

dotenv.config();

const app = express();
const resend = new Resend(process.env.RESEND_API_KEY);

app.use(cors());
app.use(express.json({ limit: "1mb" }));

// =====================================
// CONFIGURATION
// =====================================

const PORT = Number(process.env.PORT || 3001);
const FIREBASE_WEB_API_KEY = process.env.FIREBASE_WEB_API_KEY;

if (!FIREBASE_WEB_API_KEY) {
  throw new Error("FIREBASE_WEB_API_KEY is missing from .env");
}

if (!process.env.GROQ_API_KEY) {
  throw new Error("GROQ_API_KEY is missing from .env");
}

if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
  throw new Error("SMTP_USER or SMTP_PASS is missing from .env");
}

const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID;
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET;

if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
  throw new Error("Razorpay credentials are missing from .env");
}

// =====================================
// FIREBASE ADMIN
// =====================================

const firebaseAdminApp = getApps().length
  ? getApps()[0]
  : initializeApp({
      credential: applicationDefault()
    });

const auth = getAuth(firebaseAdminApp);
const db = getFirestore(firebaseAdminApp);

// =====================================
// RAZORPAY CONFIGURATION
// =====================================

const razorpay = new Razorpay({
  key_id: RAZORPAY_KEY_ID,
  key_secret: RAZORPAY_KEY_SECRET
});

// =====================================
// GROQ CHATBOT
// =====================================

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY
});

app.post("/chat", async (req, res) => {
  try {
    const userMessage = req.body.message;

    if (
      typeof userMessage !== "string" ||
      !userMessage.trim()
    ) {
      return res.status(400).json({
        reply: "Please enter a message."
      });
    }

    const completion = await groq.chat.completions.create({
      messages: [
        {
          role: "system",
          content:
            "You are a helpful customer support assistant for FixItNow service booking app. Reply shortly and professionally."
        },
        {
          role: "user",
          content: userMessage
        }
      ],
      model: "openai/gpt-oss-120b"
    });

    return res.json({
      reply: completion.choices[0].message.content
    });
  } catch (error) {
    console.error("GROQ ERROR:", error.message);

    return res.status(500).json({
      reply: "AI server error. Please try again later."
    });
  }
});

// =====================================
// EMAIL CONFIGURATION
// =====================================

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.gmail.com",
  port: Number(process.env.SMTP_PORT || 465),
  secure: process.env.SMTP_SECURE === "true",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

// =====================================
// OTP STORAGE AND RATE LIMITING
// Local development only
// =====================================

const challenges = new Map();
const requestLimits = new Map();

const OTP_TTL_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS = 10;

function hashOtp(otp) {
  return crypto
    .createHash("sha256")
    .update(otp)
    .digest("hex");
}

function allowRequest(key) {
  const now = Date.now();
  const previous = requestLimits.get(key);

  if (!previous || now - previous.time >= WINDOW_MS) {
    requestLimits.set(key, {
      time: now,
      count: 1
    });

    return true;
  }

  if (previous.count >= MAX_REQUESTS) {
    return false;
  }

  previous.count += 1;
  return true;
}

// =====================================
// FIREBASE ID TOKEN MIDDLEWARE HELPER
// =====================================

async function getAuthenticatedUser(req) {
  const authHeader = req.headers.authorization || "";

  if (!authHeader.startsWith("Bearer ")) {
    const error = new Error("Authentication required.");
    error.status = 401;
    throw error;
  }

  const idToken = authHeader.slice(7);

  if (!idToken) {
    const error = new Error("Authentication required.");
    error.status = 401;
    throw error;
  }

  return auth.verifyIdToken(idToken);
}

// =====================================
// STEP 1: VALIDATE PASSWORD AND SEND OTP
// POST /auth/login-start
// =====================================

app.post("/auth/login-start", async (req, res) => {
  try {
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();

    const password =
      typeof req.body.password === "string"
        ? req.body.password
        : "";

    if (
      !email ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !password
    ) {
      return res.status(400).json({
        message: "Enter a valid email and password."
      });
    }

    if (!allowRequest(email)) {
      return res.status(429).json({
        message: "Too many attempts. Please try again later."
      });
    }

    // Validate credentials using Firebase Authentication.
    const firebaseResponse = await fetch(
      "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" +
        encodeURIComponent(FIREBASE_WEB_API_KEY),
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email,
          password,
          returnSecureToken: true
        })
      }
    );

    const firebaseResult = await firebaseResponse.json();

    if (!firebaseResponse.ok) {
      console.error(
        "Firebase sign-in error:",
        firebaseResult.error?.message || "Unknown error"
      );

      return res.status(401).json({
        message: "Invalid email or password."
      });
    }

    const uid = firebaseResult.localId;
    const firebaseUser = await auth.getUser(uid);

    if (firebaseUser.disabled) {
      return res.status(403).json({
        message: "This account is disabled."
      });
    }

    // Find the FixItNow profile by Firebase UID first.
    let profileSnapshot = await db
      .collection("users")
      .where("uid", "==", uid)
      .limit(1)
      .get();

    // Backward compatibility for older profiles.
    if (profileSnapshot.empty) {
      profileSnapshot = await db
        .collection("users")
        .where("email", "==", email)
        .limit(1)
        .get();
    }

    if (profileSnapshot.empty) {
      return res.status(404).json({
        message:
          "Your authentication account exists, but its FixItNow profile was not found. Contact support."
      });
    }

    const profileDoc = profileSnapshot.docs[0];

    // Invalidate previous OTP challenges for this email.
    for (const [id, challenge] of challenges.entries()) {
      if (challenge.email === email) {
        challenges.delete(id);
      }
    }

    const otp = crypto
      .randomInt(0, 1000000)
      .toString()
      .padStart(6, "0");

    const challengeId = crypto.randomUUID();

    challenges.set(challengeId, {
      email,
      uid,
      profileId: profileDoc.id,
      otpHash: hashOtp(otp),
      expiresAt: Date.now() + OTP_TTL_MS,
      attempts: 0
    });

    try {
  const { data, error } = await resend.emails.send({
    from: "FixItNow <onboarding@resend.dev>",
    to: [email],
    subject: "Your FixItNow login verification code",
    text:
      `Your FixItNow verification code is ${otp}. ` +
      "It expires in 5 minutes. Do not share this code.",
    html: `
      <div style="font-family:Arial,sans-serif">
        <h2>FixItNow Login Verification</h2>
        <p>Your one-time verification code is:</p>
        <h1 style="letter-spacing:8px">${otp}</h1>
        <p>This code expires in 5 minutes.</p>
        <p>If you did not request this code, ignore this email.</p>
      </div>
    `
  });

  if (error) {
    throw new Error(error.message);
  }

} catch (emailError) {
  challenges.delete(challengeId);

  console.error("OTP EMAIL ERROR:", emailError.message);

  return res.status(502).json({
    message: "Unable to send the OTP email. Please try again."
  });
}

    return res.json({
      message: "Verification code sent to your email.",
      challengeId
    });
  } catch (error) {
    console.error("LOGIN START ERROR:", error.message);

    return res.status(500).json({
      message: "Unable to start login. Please try again."
    });
  }
});

// =====================================
// STEP 2: VERIFY OTP AND ISSUE TOKEN
// POST /auth/verify-otp
// =====================================

app.post("/auth/verify-otp", async (req, res) => {
  try {
    const challengeId = String(req.body.challengeId || "");
    const otp = String(req.body.otp || "").trim();

    if (!challengeId || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        message: "Enter a valid six-digit OTP."
      });
    }

    const challenge = challenges.get(challengeId);

    if (!challenge) {
      return res.status(400).json({
        message: "Invalid or expired verification request."
      });
    }

    if (Date.now() > challenge.expiresAt) {
      challenges.delete(challengeId);

      return res.status(400).json({
        message: "OTP expired. Please log in again."
      });
    }

    challenge.attempts += 1;

    if (challenge.attempts > MAX_ATTEMPTS) {
      challenges.delete(challengeId);

      return res.status(429).json({
        message: "Too many incorrect OTP attempts. Log in again."
      });
    }

    const submittedHash = hashOtp(otp);

    const expectedBuffer = Buffer.from(
      challenge.otpHash,
      "hex"
    );

    const submittedBuffer = Buffer.from(
      submittedHash,
      "hex"
    );

    if (
      expectedBuffer.length !== submittedBuffer.length ||
      !crypto.timingSafeEqual(
        expectedBuffer,
        submittedBuffer
      )
    ) {
      return res.status(400).json({
        message: "Incorrect verification code."
      });
    }

    const firebaseUser = await auth.getUser(challenge.uid);

    if (firebaseUser.disabled) {
      challenges.delete(challengeId);

      return res.status(403).json({
        message: "This account is disabled."
      });
    }

    // Consume the OTP before issuing the token.
    challenges.delete(challengeId);

    const customToken = await auth.createCustomToken(
      challenge.uid
    );

    return res.json({
      verified: true,
      email: challenge.email,
      userId: challenge.uid,
      profileId: challenge.profileId,
      customToken
    });
  } catch (error) {
    console.error("OTP VERIFY ERROR:", error.message);

    return res.status(500).json({
      message: "Unable to verify OTP. Please try again."
    });
  }
});

// =====================================
// RAZORPAY: CREATE PAYMENT ORDER
// POST /payments/create-order
// =====================================

app.post("/payments/create-order", async (req, res) => {
  try {
    const decoded = await getAuthenticatedUser(req);

    const bookingId = String(req.body.bookingId || "").trim();

    if (!bookingId) {
      return res.status(400).json({
        message: "Booking ID is required."
      });
    }

    const bookingRef = db.collection("bookings").doc(bookingId);
    const bookingSnap = await bookingRef.get();

    if (!bookingSnap.exists) {
      return res.status(404).json({
        message: "Booking not found."
      });
    }

    const booking = bookingSnap.data();

    // FIX: Normalize both emails before comparing them.
    // Ownership validation remains mandatory.
    const bookingEmail = String(booking.userEmail || "")
      .trim()
      .toLowerCase();

    const authenticatedEmail = String(decoded.email || "")
      .trim()
      .toLowerCase();

    if (
      !bookingEmail ||
      !authenticatedEmail ||
      bookingEmail !== authenticatedEmail
    ) {
      console.warn("Payment ownership check failed:", {
        bookingId,
        hasBookingEmail: Boolean(bookingEmail),
        hasAuthenticatedEmail: Boolean(authenticatedEmail),
        emailsMatch: bookingEmail === authenticatedEmail
      });

      return res.status(403).json({
        message:
          "This booking does not belong to your logged-in account. Please sign in with the account used to create the booking."
      });
    }

    // A quotation must have been sent, and the booking must not be paid.
    if (
      String(booking.status || "").trim().toLowerCase() !==
        "quotation sent" ||
      String(booking.paymentStatus || "").trim().toLowerCase() ===
        "paid"
    ) {
      return res.status(400).json({
        message: "This booking is not available for payment."
      });
    }

    if (
      String(booking.status || "").trim().toLowerCase() ===
      "cancelled"
    ) {
      return res.status(400).json({
        message: "Cancelled bookings cannot be paid."
      });
    }

    const amount = Number(booking.quotation);

    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({
        message: "Invalid booking amount."
      });
    }

    const amountInPaise = Math.round(amount * 100);

    let order = null;

    // Reuse an existing unprocessed Razorpay order when possible.
    if (booking.razorpayOrderId) {
      try {
        const existingOrder = await razorpay.orders.fetch(
          booking.razorpayOrderId
        );

        if (
          existingOrder.status === "created" &&
          Number(existingOrder.amount) === amountInPaise &&
          existingOrder.currency === "INR"
        ) {
          order = existingOrder;
        }
      } catch (error) {
        console.warn(
          "Could not reuse previous Razorpay order:",
          error.message
        );
      }
    }

    if (!order) {
      order = await razorpay.orders.create({
        amount: amountInPaise,
        currency: "INR",
        receipt: bookingId.slice(0, 40),
        notes: {
          bookingId,
          userId: decoded.uid
        }
      });

      await bookingRef.update({
        razorpayOrderId: order.id,
        paymentStatus: "Pending"
      });
    }

    return res.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: RAZORPAY_KEY_ID
    });
  } catch (error) {
    console.error("RAZORPAY CREATE ORDER ERROR:", error);

    return res.status(error.status || 500).json({
      message:
        error.status === 401
          ? "Please log in again."
          : "Unable to create payment order."
    });
  }
});

// =====================================
// RAZORPAY: VERIFY PAYMENT
// POST /payments/verify
// =====================================

app.post("/payments/verify", async (req, res) => {
  try {
    const decoded = await getAuthenticatedUser(req);

    const {
      bookingId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    } = req.body;

    if (
      !bookingId ||
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature
    ) {
      return res.status(400).json({
        message: "Payment details are incomplete."
      });
    }

    const bookingRef = db
      .collection("bookings")
      .doc(String(bookingId));

    const bookingSnap = await bookingRef.get();

    if (!bookingSnap.exists) {
      return res.status(404).json({
        message: "Booking not found."
      });
    }

    const booking = bookingSnap.data();

    // Keep ownership validation during payment verification too.
    const bookingEmail = String(booking.userEmail || "")
      .trim()
      .toLowerCase();

    const authenticatedEmail = String(decoded.email || "")
      .trim()
      .toLowerCase();

    if (
      !bookingEmail ||
      !authenticatedEmail ||
      bookingEmail !== authenticatedEmail
    ) {
      return res.status(403).json({
        message: "You cannot update this booking."
      });
    }

    if (
      String(booking.razorpayOrderId || "") !==
      String(razorpay_order_id)
    ) {
      return res.status(400).json({
        message: "Order does not match this booking."
      });
    }

    // Verify Razorpay checkout signature using the server secret.
    const expectedSignature = crypto
      .createHmac("sha256", RAZORPAY_KEY_SECRET)
      .update(
        `${razorpay_order_id}|${razorpay_payment_id}`
      )
      .digest("hex");

    const expectedBuffer = Buffer.from(
      expectedSignature,
      "hex"
    );

    const receivedBuffer = Buffer.from(
      String(razorpay_signature),
      "hex"
    );

    if (
      expectedBuffer.length !== receivedBuffer.length ||
      !crypto.timingSafeEqual(
        expectedBuffer,
        receivedBuffer
      )
    ) {
      return res.status(400).json({
        message: "Payment signature is invalid."
      });
    }

    // Confirm payment details directly with Razorpay.
    const payment = await razorpay.payments.fetch(
      razorpay_payment_id
    );

    if (
      payment.order_id !== razorpay_order_id ||
      payment.currency !== "INR" ||
      Number(payment.amount) !==
        Math.round(Number(booking.quotation) * 100)
    ) {
      return res.status(400).json({
        message: "Payment details do not match the booking."
      });
    }

    // Do not mark an authorized-but-uncaptured payment as paid.
    if (payment.status !== "captured") {
      return res.status(409).json({
        message:
          "Payment has not been captured yet. Check your Razorpay dashboard."
      });
    }

    await bookingRef.update({
      paymentStatus: "Paid",
      status: "In Progress",
      razorpayPaymentId: razorpay_payment_id,
      paidAt: Date.now()
    });

    return res.json({
      verified: true,
      message: "Payment verified successfully."
    });
  } catch (error) {
    console.error("RAZORPAY VERIFY ERROR:", error);

    return res.status(error.status || 500).json({
      message:
        error.status === 401
          ? "Please log in again."
          : "Unable to verify payment."
    });
  }
});


// =====================================
// SERVE FIXITNOW FRONTEND
// =====================================

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Serve frontend folders
app.use("/assets", express.static(path.join(__dirname, "assets")));
app.use("/css", express.static(path.join(__dirname, "css")));
app.use("/js", express.static(path.join(__dirname, "js")));
app.use("/services", express.static(path.join(__dirname, "services")));

// Serve homepage
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// Allow only existing frontend HTML pages
const allowedPages = [
  "admin-dashboard.html",
  "admin-profile.html",
  "ai-assistant.html",
  "booking.html",
  "community.html",
  "edit-profile.html",
  "index.html",
  "live-map.html",
  "location.html",
  "login.html",
  "messages.html",
  "my-profile.html",
  "notifications.html",
  "profile.html",
  "provider-dashboard.html",
  "reviews.html",
  "signup.html",
  "user.html"
];

app.get("/:page", (req, res, next) => {
  if (!allowedPages.includes(req.params.page)) {
    return next();
  }

  res.sendFile(path.join(__dirname, req.params.page));
});
// =====================================
// START SERVER
// =====================================

app.listen(PORT, () => {
  console.log(`FixItNow server running on port ${PORT}`);
});