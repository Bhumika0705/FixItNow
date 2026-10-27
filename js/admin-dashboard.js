import { db } from "./firebase.js";

import {
    collection,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";


document.addEventListener("DOMContentLoaded", () => {

    const loggedUser = JSON.parse(
        sessionStorage.getItem("loggedInUser")
    );

    // =========================
    // ADMIN LOGIN CHECK
    // =========================

    if (!loggedUser) {
        window.location.replace("login.html");
        return;
    }

    const role = String(loggedUser.role || "")
        .trim()
        .toLowerCase();

    if (role !== "admin") {
        alert("Access denied. Admins only.");
        window.location.replace("index.html");
        return;
    }


    // =========================
    // ADMIN NAME
    // =========================

    const adminName =
        loggedUser.name ||
        loggedUser.fullName ||
        "Admin";

    const nameElement =
        document.getElementById("adminName");

    const topNameElement =
        document.getElementById("adminNameTop");

    const avatarElement =
        document.getElementById("adminAvatar");


    if (nameElement) {
        nameElement.textContent = adminName;
    }

    if (topNameElement) {
        topNameElement.textContent = adminName;
    }

    if (avatarElement) {
        avatarElement.textContent =
            adminName.charAt(0).toUpperCase();
    }


    // =========================
    // LOAD REAL FIRESTORE DATA
    // =========================

    loadUsers();

    loadBookings();


    // =========================
    // LOGOUT
    // =========================

    const logoutBtn =
        document.getElementById("logoutBtn");

    if (logoutBtn) {

        logoutBtn.addEventListener("click", () => {

            const confirmLogout =
                confirm("Are you sure you want to logout?");

            if (!confirmLogout) return;

            sessionStorage.removeItem("loggedInUser");

            window.location.replace("index.html");
        });
    }

});


// =====================================================
// USERS
// =====================================================

function loadUsers() {

    const usersRef =
        collection(db, "users");


    onSnapshot(
        usersRef,

        (snapshot) => {

            console.log(
                "USERS SNAPSHOT:",
                snapshot.size
            );


            let totalUsers = 0;
            let totalProviders = 0;


            snapshot.forEach((docSnap) => {

                const user =
                    docSnap.data();

                console.log(
                    "USER DOCUMENT:",
                    docSnap.id,
                    user
                );


                const role =
                    String(user.role || "")
                        .trim()
                        .toLowerCase();


                // Provider
                if (
                    role === "provider" ||
                    role === "service provider" ||
                    role === "service_provider" ||
                    role === "service-provider"
                ) {

                    totalProviders++;

                }

                // Normal user
                else if (
                    role === "user" ||
                    role === "customer"
                ) {

                    totalUsers++;

                }

            });


            console.log(
                "TOTAL USERS:",
                totalUsers
            );

            console.log(
                "TOTAL PROVIDERS:",
                totalProviders
            );


            const usersElement =
                document.getElementById("totalUsers");

            const providersElement =
                document.getElementById("totalProviders");


            if (usersElement) {
                usersElement.textContent =
                    totalUsers;
            }

            if (providersElement) {
                providersElement.textContent =
                    totalProviders;
            }

        },

        (error) => {

            console.error(
                "Users Firestore error:",
                error
            );

            showFirestoreError(
                "Unable to read users from Firestore."
            );

        }
    );

}


// =====================================================
// BOOKINGS
// =====================================================

function loadBookings() {

    const bookingsRef =
        collection(db, "bookings");


    onSnapshot(
        bookingsRef,

        (snapshot) => {

            console.log(
                "BOOKINGS SNAPSHOT:",
                snapshot.size
            );


            const bookings = [];


            snapshot.forEach((docSnap) => {

                const booking =
                    docSnap.data();

                console.log(
                    "BOOKING DOCUMENT:",
                    docSnap.id,
                    booking
                );


                bookings.push({

                    docId: docSnap.id,

                    ...booking

                });

            });


            // =========================
            // TOTAL BOOKINGS
            // =========================

            const totalBookingsElement =
                document.getElementById(
                    "totalBookings"
                );


            if (totalBookingsElement) {

                totalBookingsElement.textContent =
                    bookings.length;

            }


            // =========================
            // BOOKING STATUS
            // =========================

            let pending = 0;
            let progress = 0;
            let completed = 0;
            let cancelled = 0;


            // =========================
            // REVENUE
            // =========================

            let revenue = 0;


            bookings.forEach((booking) => {

                const status =
                    String(
                        booking.status || ""
                    )
                        .trim()
                        .toLowerCase();


                const paymentStatus =
                    String(
                        booking.paymentStatus || ""
                    )
                        .trim()
                        .toLowerCase();


                // -------------------------
                // STATUS
                // -------------------------

                if (
                    status === "cancelled" ||
                    status === "canceled"
                ) {

                    cancelled++;

                }

                else if (
                    status === "completed"
                ) {

                    completed++;

                }

                else if (
                    status === "in progress" ||
                    status === "in-progress"
                ) {

                    progress++;

                }

                else {

                    // Pending includes:
                    // Pending
                    // Quotation Sent
                    // Accepted
                    // etc.

                    pending++;

                }


                // -------------------------
                // REVENUE
                // -------------------------

                if (
                    paymentStatus === "paid" ||
                    paymentStatus === "success" ||
                    paymentStatus === "successful"
                ) {

                    // YOUR user.js uses quotation
                    // as the payment amount.

                    const amount =
                        Number(
                            booking.quotation ||
                            booking.amount ||
                            booking.price ||
                            booking.finalAmount ||
                            booking.quotationAmount ||
                            0
                        );


                    if (!isNaN(amount)) {

                        revenue += amount;

                    }

                }

            });


            console.log(
                "PENDING:",
                pending
            );

            console.log(
                "IN PROGRESS:",
                progress
            );

            console.log(
                "COMPLETED:",
                completed
            );

            console.log(
                "CANCELLED:",
                cancelled
            );

            console.log(
                "REVENUE:",
                revenue
            );


            // =========================
            // UPDATE STATUS CARDS
            // =========================

            const pendingElement =
                document.getElementById(
                    "pendingBookings"
                );

            const progressElement =
                document.getElementById(
                    "progressBookings"
                );

            const completedElement =
                document.getElementById(
                    "completedBookings"
                );

            const cancelledElement =
                document.getElementById(
                    "cancelledBookings"
                );

            const revenueElement =
                document.getElementById(
                    "totalRevenue"
                );


            if (pendingElement) {

                pendingElement.textContent =
                    pending;

            }


            if (progressElement) {

                progressElement.textContent =
                    progress;

            }


            if (completedElement) {

                completedElement.textContent =
                    completed;

            }


            if (cancelledElement) {

                cancelledElement.textContent =
                    cancelled;

            }


            if (revenueElement) {

                revenueElement.textContent =
                    "₹" +
                    revenue.toLocaleString("en-IN");

            }


            // =========================
            // SORT RECENT BOOKINGS
            // =========================

            bookings.sort((a, b) => {

                const dateA =
                    getTimestamp(
                        a.createdAt ||
                        a.timestamp ||
                        a.bookedAt ||
                        a.date
                    );


                const dateB =
                    getTimestamp(
                        b.createdAt ||
                        b.timestamp ||
                        b.bookedAt ||
                        b.date
                    );


                return dateB - dateA;

            });


            // =========================
            // SHOW RECENT BOOKINGS
            // =========================

            renderRecentBookings(
                bookings.slice(0, 7)
            );

        },

        (error) => {

            console.error(
                "Bookings Firestore error:",
                error
            );

            showFirestoreError(
                "Unable to read bookings from Firestore."
            );

        }
    );

}


// =====================================================
// RECENT BOOKINGS TABLE
// =====================================================

function renderRecentBookings(bookings) {

    const table =
        document.getElementById(
            "recentBookingsTable"
        );


    if (!table) return;


    if (!bookings.length) {

        table.innerHTML = `
            <tr>
                <td colspan="6" class="loading">
                    No bookings found.
                </td>
            </tr>
        `;

        return;

    }


    table.innerHTML = "";


    bookings.forEach((booking) => {

        // -------------------------
        // CUSTOMER
        // -------------------------

        const customer =
            booking.userName ||
            booking.name ||
            booking.customerName ||
            booking.userEmail ||
            "User";


        // -------------------------
        // PROVIDER
        // -------------------------

        const provider =
            booking.providerName ||
            "Provider";


        // -------------------------
        // SERVICE
        // -------------------------

        const service =
            booking.providerService ||
            booking.service ||
            booking.serviceName ||
            booking.category ||
            "Service";


        // -------------------------
        // AMOUNT
        // -------------------------

        const amount =
            Number(
                booking.quotation ||
                booking.amount ||
                booking.price ||
                booking.finalAmount ||
                booking.quotationAmount ||
                0
            );


        // -------------------------
        // DATE
        // -------------------------

        const date =
            formatDate(
                booking.date ||
                booking.bookingDate ||
                booking.createdAt
            );


        // -------------------------
        // STATUS
        // -------------------------

        const status =
            String(
                booking.status ||
                "Pending"
            );


        const statusClass =
            getStatusClass(status);


        // -------------------------
        // ROW
        // -------------------------

        const row =
            document.createElement("tr");


        row.innerHTML = `

            <td>
                <span class="customer-name">
                    ${escapeHtml(customer)}
                </span>
            </td>

            <td>
                ${escapeHtml(provider)}
            </td>

            <td>
                <span class="service-name">
                    ${escapeHtml(service)}
                </span>
            </td>

            <td>
                ${date}
            </td>

            <td>
                <span class="amount">
                    ${
                        amount > 0
                            ? "₹" +
                              amount.toLocaleString("en-IN")
                            : "—"
                    }
                </span>
            </td>

            <td>
                <span class="booking-status ${statusClass}">
                    ${escapeHtml(status)}
                </span>
            </td>

        `;


        table.appendChild(row);

    });

}


// =====================================================
// STATUS CLASS
// =====================================================

function getStatusClass(status) {

    const value =
        String(status)
            .trim()
            .toLowerCase();


    if (value === "completed") {

        return "completed";

    }


    if (
        value.includes("cancel")
    ) {

        return "cancelled";

    }


    if (
        value.includes("progress")
    ) {

        return "progress";

    }


    return "pending";

}


// =====================================================
// DATE
// =====================================================

function formatDate(value) {

    if (!value) {

        return "—";

    }


    try {

        let date;


        // Firestore Timestamp

        if (
            typeof value === "object" &&
            value.seconds
        ) {

            date =
                new Date(
                    value.seconds * 1000
                );

        }

        // Number timestamp

        else if (
            typeof value === "number"
        ) {

            date =
                new Date(value);

        }

        // String

        else {

            date =
                new Date(value);

        }


        if (
            isNaN(
                date.getTime()
            )
        ) {

            return String(value);

        }


        return date.toLocaleDateString(
            "en-IN",
            {
                day: "2-digit",
                month: "short",
                year: "numeric"
            }
        );

    }

    catch {

        return "—";

    }

}


// =====================================================
// TIMESTAMP HELPER
// =====================================================

function getTimestamp(value) {

    if (!value) {

        return 0;

    }


    if (
        typeof value === "object" &&
        value.seconds
    ) {

        return (
            Number(value.seconds) * 1000
        );

    }


    if (
        typeof value === "number"
    ) {

        return value;

    }


    const parsed =
        new Date(value).getTime();


    return isNaN(parsed)
        ? 0
        : parsed;

}


// =====================================================
// FIRESTORE ERROR
// =====================================================

function showFirestoreError(message) {

    console.error(message);


    const table =
        document.getElementById(
            "recentBookingsTable"
        );


    if (table) {

        table.innerHTML = `
            <tr>
                <td colspan="6" class="loading">
                    ${escapeHtml(message)}
                </td>
            </tr>
        `;

    }


    const elements = [

        "totalUsers",
        "totalProviders",
        "totalBookings",
        "totalRevenue",
        "pendingBookings",
        "progressBookings",
        "completedBookings",
        "cancelledBookings"

    ];


    elements.forEach((id) => {

        const element =
            document.getElementById(id);


        if (element) {

            element.textContent = "—";

        }

    });

}


// =====================================================
// ESCAPE HTML
// =====================================================

function escapeHtml(value) {

    return String(value)

        .replace(
            /&/g,
            "&amp;"
        )

        .replace(
            /</g,
            "&lt;"
        )

        .replace(
            />/g,
            "&gt;"
        )

        .replace(
            /"/g,
            "&quot;"
        )

        .replace(
            /'/g,
            "&#039;"
        );

}