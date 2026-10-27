
import { auth, db } from "./firebase.js";

import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  updateDoc,
  addDoc
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// =====================================
// LOAD RAZORPAY
// =====================================

const razorScript = document.createElement("script");
razorScript.src = "https://checkout.razorpay.com/v1/checkout.js";
razorScript.async = true;
document.head.appendChild(razorScript);

// =====================================
// START
// =====================================

document.addEventListener("DOMContentLoaded", () => {
  let currentBookings = [];

  const bookingContainer = document.getElementById("bookingList");
  const totalBookings = document.getElementById("totalBookings");
  const pendingBookings = document.getElementById("pendingBookings");
  const completedBookings = document.getElementById("completedBookings");

  const currentUser = JSON.parse(
    sessionStorage.getItem("loggedInUser") || "null"
  );

  if (!currentUser) {
    window.location.href = "login.html";
    return;
  }

  if (!bookingContainer) {
    console.error("Booking container #bookingList was not found.");
    return;
  }

  // =====================================
  // BUTTON CLICK HANDLER
  // =====================================

  bookingContainer.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");

    if (!button || !bookingContainer.contains(button)) return;

    const bookingId = button.dataset.bookingId;
    const providerEmail = button.dataset.providerEmail || "";
    const providerName = button.dataset.providerName || "Provider";

    if (button.dataset.action === "cancel") {
      window.cancelBooking(bookingId, providerEmail, providerName);
    }

    if (button.dataset.action === "review") {
      window.openReviewModal(bookingId, providerEmail, providerName);
    }
  });

  // =====================================
  // HTML ESCAPING
  // =====================================

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function escapeAttribute(value) {
    return escapeHTML(value);
  }

  // =====================================
  // STYLED TOAST NOTIFICATIONS
  // =====================================

  function showFixitToast(message, type = "success") {
    let container = document.querySelector(".fixit-toast-container");

    if (!container) {
      container = document.createElement("div");
      container.className = "fixit-toast-container";
      document.body.appendChild(container);
    }

    const toast = document.createElement("div");

    toast.className =
      `fixit-toast ${type === "error" ? "error" : ""}`;

    const icon = document.createElement("div");
    icon.className = "fixit-toast-icon";

    icon.innerHTML = type === "error"
      ? '<i class="fa-solid fa-circle-exclamation"></i>'
      : '<i class="fa-solid fa-circle-check"></i>';

    const text = document.createElement("div");
    text.className = "fixit-toast-text";
    text.textContent = message;

    toast.append(icon, text);
    container.appendChild(toast);

    window.setTimeout(() => {
      toast.remove();

      if (container && container.children.length === 0) {
        container.remove();
      }
    }, 3500);
  }

  // =====================================
  // UPDATE STATISTICS
  // =====================================

  function updateStats(list) {
    if (totalBookings) {
      totalBookings.innerText = list.length;
    }

    if (pendingBookings) {
      pendingBookings.innerText = list.filter((booking) => {
        const status = String(booking.status || "").trim().toLowerCase();

        return status !== "completed" && status !== "cancelled";
      }).length;
    }

    if (completedBookings) {
      completedBookings.innerText = list.filter(
        (booking) =>
          String(booking.status || "").trim().toLowerCase() === "completed"
      ).length;
    }
  }

  // =====================================
  // STATUS CSS CLASS
  // =====================================

  function getStatusClass(status) {
    const value = String(status || "").trim().toLowerCase();

    if (value === "completed") return "completed";
    if (value === "cancelled") return "cancelled";

    return "pending";
  }

  // =====================================
  // RENDER BOOKINGS
  // =====================================

  function renderBookings(list) {
    updateStats(currentBookings);

    if (list.length === 0) {
      bookingContainer.innerHTML = `
        <div class="empty">
          ${
            currentBookings.length === 0
              ? "No Bookings Yet 🚀"
              : "No bookings match your search."
          }
        </div>
      `;
      return;
    }

    bookingContainer.innerHTML = list.map((booking) => {
      const status = String(booking.status || "").trim().toLowerCase();

      const paymentStatus = String(
        booking.paymentStatus || ""
      ).trim().toLowerCase();

      const isCancelled = status === "cancelled";
      const isCompleted = status === "completed";
      const isPaid = paymentStatus === "paid";
      const quotationSent = status === "quotation sent";

      const bookingId = escapeAttribute(booking.docId);
      const providerEmail = escapeAttribute(booking.providerEmail || "");
      const providerName = escapeAttribute(
        booking.providerName || "Provider"
      );

      return `
        <div class="booking-card">

          <h3>
            ${escapeHTML(booking.providerName || "Provider")}
          </h3>

          <p>
            🛠 ${escapeHTML(booking.providerService || "")}
          </p>

          <p>
            📍 ${escapeHTML(booking.address || "")}
          </p>

          <p>
            📅 ${escapeHTML(booking.date || "")}
          </p>

          <p>
            ⏰ ${escapeHTML(booking.time || "")}
          </p>

          <div class="status ${getStatusClass(booking.status)}">
            ${escapeHTML(booking.status || "Pending")}
          </div>

          <!-- QUOTATION -->

          ${
            quotationSent && !isCancelled
              ? `
                <div class="quotation-user-box">

                  <h4>💰 Quotation Received</h4>

                  <p class="quotation-price">
                    ₹${Number(booking.quotation || 0)}
                  </p>

                  ${
                    !isPaid
                      ? `
                        <button
                          type="button"
                          class="pay-btn"
                          onclick="payNow('${booking.docId}')"
                        >
                          Pay Now
                        </button>
                      `
                      : `
                        <div class="paid-box">
                          ✅ Payment Completed
                        </div>
                      `
                  }

                </div>
              `
              : ""
          }

          <!-- PAYMENT COMPLETED -->

          ${
            isPaid && !isCancelled
              ? `
                <div class="paid-box">
                  ✅ Payment Completed
                </div>
              `
              : ""
          }

          <!-- LIVE TRACKING -->

          ${
            !isPaid &&
            !isCancelled &&
            booking.latitude != null &&
            booking.longitude != null
              ? `
                <a
                  href="live-map.html?bookingId=${encodeURIComponent(
                    booking.docId
                  )}&role=user"
                  class="map-btn"
                >
                  <i class="fa-solid fa-location-dot"></i>
                  Live Tracking
                </a>
              `
              : ""
          }

          <!-- RATE AND REVIEW -->

          ${
            isCompleted && !booking.reviewSubmitted
              ? `
                <button
                  type="button"
                  class="review-btn"
                  data-action="review"
                  data-booking-id="${bookingId}"
                  data-provider-email="${providerEmail}"
                  data-provider-name="${providerName}"
                >
                  ⭐ Rate & Review
                </button>
              `
              : ""
          }

          <!-- CANCEL BOOKING -->

          ${
            !isCancelled && !isCompleted && !isPaid
              ? `
                <button
                  type="button"
                  class="cancel-booking-btn"
                  data-action="cancel"
                  data-booking-id="${bookingId}"
                  data-provider-email="${providerEmail}"
                  data-provider-name="${providerName}"
                >
                  <i class="fa-solid fa-xmark"></i>
                  Cancel Booking
                </button>
              `
              : ""
          }

          <!-- Only ONE cancelled status badge is displayed.
               The duplicate "Booking Cancelled" block is removed. -->

        </div>
      `;
    }).join("");
  }

  // =====================================
  // CUSTOM CANCELLATION CONFIRMATION MODAL
  // =====================================

  function showCancelConfirmation() {
    return new Promise((resolve) => {
      const overlay = document.createElement("div");

      overlay.className = "fixit-modal-overlay";

      overlay.innerHTML = `
        <div
          class="fixit-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="fixitConfirmTitle"
        >

          <div class="fixit-modal-icon">
            <i class="fa-solid fa-calendar-xmark"></i>
          </div>

          <h2 id="fixitConfirmTitle">
            Cancel this booking?
          </h2>

          <p>
            Are you sure you want to cancel this service booking?
            This action will update your booking status.
          </p>

          <div class="fixit-modal-actions">

            <button
              type="button"
              class="fixit-modal-cancel"
            >
              Keep Booking
            </button>

            <button
              type="button"
              class="fixit-modal-confirm"
            >
              <i class="fa-solid fa-xmark"></i>
              Yes, Cancel
            </button>

          </div>

        </div>
      `;

      let closed = false;

      function close(result) {
        if (closed) return;

        closed = true;

        document.removeEventListener("keydown", handleKey);
        overlay.remove();

        resolve(result);
      }

      function handleKey(event) {
        if (event.key === "Escape") {
          close(false);
        }
      }

      overlay.querySelector(".fixit-modal-cancel")
        .addEventListener("click", () => close(false));

      overlay.querySelector(".fixit-modal-confirm")
        .addEventListener("click", () => close(true));

      overlay.addEventListener("click", (event) => {
        if (event.target === overlay) {
          close(false);
        }
      });

      document.addEventListener("keydown", handleKey);
      document.body.appendChild(overlay);

      overlay.querySelector(".fixit-modal-cancel").focus();
    });
  }

  // =====================================
  // REVIEW MODAL
  // =====================================

  window.openReviewModal = function (
    bookingId,
    providerEmail,
    providerName
  ) {
    const stars = prompt(`Rate ${providerName} (1-5 stars)`);

    if (stars === null || stars.trim() === "") return;

    const rating = Number(stars);

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      showFixitToast("Please enter a rating between 1 and 5.", "error");
      return;
    }

    const review = prompt("Write your review");

    if (review === null || !review.trim()) return;

    submitReview(
      bookingId,
      providerEmail,
      providerName,
      rating,
      review.trim()
    );
  };

  // =====================================
  // PAY NOW — RAZORPAY
  // =====================================

  window.payNow = async function (bookingId) {
    try {
      const booking = currentBookings.find(
        (item) => item.docId === bookingId
      );

      if (!booking) {
        showFixitToast(
          "Booking not found. Please refresh the page.",
          "error"
        );
        return;
      }

      if (
        String(booking.paymentStatus || "").toLowerCase() === "paid"
      ) {
        showFixitToast("This booking has already been paid.", "error");
        return;
      }

      if (
        String(booking.status || "").toLowerCase() !== "quotation sent"
      ) {
        showFixitToast(
          "This booking is not currently available for payment.",
          "error"
        );
        return;
      }

      if (!auth.currentUser) {
        showFixitToast(
          "Your Firebase login session is missing. Please log in again.",
          "error"
        );

        window.location.href = "login.html";
        return;
      }

      if (typeof window.Razorpay === "undefined") {
        showFixitToast(
          "Razorpay is still loading. Please try again.",
          "error"
        );
        return;
      }

      const idToken = await auth.currentUser.getIdToken();

      const orderResponse = await fetch(
        "http://localhost:3001/payments/create-order",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`
          },
          body: JSON.stringify({ bookingId })
        }
      );

      const orderData = await orderResponse.json();

      if (!orderResponse.ok) {
        throw new Error(
          orderData.message || "Unable to create Razorpay order."
        );
      }

      if (
        !orderData.orderId ||
        !orderData.keyId ||
        !Number(orderData.amount)
      ) {
        throw new Error(
          "The server returned incomplete payment details."
        );
      }

      const options = {
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency || "INR",
        name: "FixItNow",
        description: "Service Payment",
        order_id: orderData.orderId,

        prefill: {
          name: currentUser.name || "",
          email: currentUser.email || "",
          contact: currentUser.phone || ""
        },

        theme: {
          color: "#111827"
        },

        handler: async function (response) {
          try {
            if (!auth.currentUser) {
              throw new Error(
                "Please log in again to verify your payment."
              );
            }

            const latestToken = await auth.currentUser.getIdToken();

            const verifyResponse = await fetch(
              "http://localhost:3001/payments/verify",
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${latestToken}`
                },
                body: JSON.stringify({
                  bookingId,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature
                })
              }
            );

            const verifyData = await verifyResponse.json();

            if (!verifyResponse.ok || !verifyData.verified) {
              throw new Error(
                verifyData.message ||
                "Payment verification was unsuccessful."
              );
            }

            showFixitToast(
              "Payment successful! Your booking has been updated."
            );

            const paidBooking = currentBookings.find(
              (item) => item.docId === bookingId
            );

            if (paidBooking?.providerEmail) {
              window.location.href =
                `profile.html?email=${encodeURIComponent(
                  paidBooking.providerEmail
                )}&review=true`;
            } else {
              window.location.href = "index.html";
            }
          } catch (error) {
            console.error("PAYMENT VERIFICATION ERROR:", error);

            showFixitToast(
              "Payment verification could not be completed. Do not pay again immediately; check your payment and booking status.",
              "error"
            );
          }
        },

        modal: {
          ondismiss: () => {
            console.log("Razorpay Checkout closed.");
          }
        }
      };

      const checkout = new window.Razorpay(options);

      checkout.on("payment.failed", (response) => {
        console.error("RAZORPAY PAYMENT FAILED:", response.error);

        showFixitToast(
          `Payment failed: ${
            response.error?.description ||
            response.error?.reason ||
            "Please try again."
          }`,
          "error"
        );
      });

      checkout.open();
    } catch (error) {
      console.error("PAY NOW ERROR:", error);

      showFixitToast(
        error.message || "Unable to start payment. Please try again.",
        "error"
      );
    }
  };

  // =====================================
  // SUBMIT REVIEW
  // =====================================

  async function submitReview(
    bookingId,
    providerEmail,
    providerName,
    stars,
    review
  ) {
    try {
      await addDoc(collection(db, "reviews"), {
        bookingId,
        providerEmail,
        providerName,
        userName: currentUser.name || "User",
        userEmail: currentUser.email,
        stars: Number(stars),
        review,
        createdAt: Date.now()
      });

      await updateDoc(doc(db, "bookings", bookingId), {
        reviewSubmitted: true
      });

      showFixitToast("Review submitted successfully!");
    } catch (error) {
      console.error("SUBMIT REVIEW ERROR:", error);

      showFixitToast(
        `Review failed: ${error.message || "Please try again."}`,
        "error"
      );
    }
  }

  // =====================================
  // CANCEL BOOKING
  // =====================================

  const cancellingBookings = new Set();

  window.cancelBooking = async function (
    bookingId,
    providerEmail,
    providerName
  ) {
    console.log("Cancel booking clicked:", bookingId);

    if (cancellingBookings.has(bookingId)) {
      return;
    }

    const booking = currentBookings.find(
      (item) => item.docId === bookingId
    );

    if (!booking) {
      showFixitToast(
        "Booking not found. Please refresh the page.",
        "error"
      );
      return;
    }

    const status = String(booking.status || "").trim().toLowerCase();

    const paymentStatus = String(
      booking.paymentStatus || ""
    ).trim().toLowerCase();

    if (status === "cancelled") {
      showFixitToast("This booking is already cancelled.", "error");
      return;
    }

    if (status === "completed") {
      showFixitToast(
        "A completed booking cannot be cancelled.",
        "error"
      );
      return;
    }

    if (paymentStatus === "paid") {
      showFixitToast(
        "This booking has already been paid and cannot be cancelled here.",
        "error"
      );
      return;
    }

    // Show the custom modal.
    const confirmed = await showCancelConfirmation();

    if (!confirmed) return;

    cancellingBookings.add(bookingId);

    const buttons = bookingContainer.querySelectorAll(
      'button[data-action="cancel"]'
    );

    buttons.forEach((button) => {
      if (button.dataset.bookingId === bookingId) {
        button.disabled = true;
        button.textContent = "Cancelling...";
      }
    });

    try {
      const cancelledAt = Date.now();

      // Update Firestore first.
      await updateDoc(doc(db, "bookings", bookingId), {
        status: "Cancelled",
        cancelledBy: "user",
        cancelledAt
      });

      // Update the local state.
      currentBookings = currentBookings.map((item) =>
        item.docId === bookingId
          ? {
              ...item,
              status: "Cancelled",
              cancelledBy: "user",
              cancelledAt
            }
          : item
      );

      // Display the single cancelled badge.
      renderBookings(currentBookings);

      // Show success only after Firestore confirms the update.
      showFixitToast(
        "Your booking has been cancelled successfully!"
      );

      // Provider notification is a separate operation.
      if (providerEmail) {
        try {
          await addDoc(collection(db, "notifications"), {
            to: String(providerEmail).trim(),
            type: "booking_cancelled",
            title: "Booking Cancelled",
            message:
              `${currentUser.name || "A user"} cancelled the booking with you.`,
            bookingId,
            providerEmail: String(providerEmail).trim(),
            providerName: providerName || "Provider",
            userName: currentUser.name || "User",
            userEmail: currentUser.email,
            read: false,
            createdAt: Date.now()
          });
        } catch (notificationError) {
          console.error(
            "PROVIDER NOTIFICATION ERROR:",
            notificationError
          );

          showFixitToast(
            "Booking cancelled, but the provider notification could not be saved.",
            "error"
          );
        }
      }
    } catch (error) {
      console.error("CANCEL BOOKING ERROR:", error);

      if (error.code === "permission-denied") {
        showFixitToast(
          "Firebase denied the cancellation. Please check your Firestore permissions.",
          "error"
        );
      } else {
        showFixitToast(
          `Cancellation failed: ${
            error.message || "Please try again."
          }`,
          "error"
        );
      }
    } finally {
      cancellingBookings.delete(bookingId);

      const remainingButtons = bookingContainer.querySelectorAll(
        'button[data-action="cancel"]'
      );

      remainingButtons.forEach((button) => {
        if (button.dataset.bookingId === bookingId) {
          button.disabled = false;
          button.innerHTML =
            '<i class="fa-solid fa-xmark"></i> Cancel Booking';
        }
      });
    }
  };

  // =====================================
  // FIRESTORE BOOKINGS LISTENER
  // =====================================

  const bookingsQuery = query(
    collection(db, "bookings"),
    where("userEmail", "==", currentUser.email)
  );

  onSnapshot(
    bookingsQuery,
    (snapshot) => {
      currentBookings = [];

      snapshot.forEach((docSnap) => {
        currentBookings.push({
          docId: docSnap.id,
          ...docSnap.data()
        });
      });

      renderBookings(currentBookings);
    },
    (error) => {
      console.error("BOOKINGS LISTENER ERROR:", error);

      bookingContainer.innerHTML = `
        <div class="empty">
          Unable to load bookings. Please refresh the page.
        </div>
      `;
    }
  );
});
