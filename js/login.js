
import { auth, db } from "./firebase.js";

import {
    signInWithCustomToken
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

import {
    doc,
    getDoc,
    updateDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// =====================================
// CONFIGURATION
// =====================================

const API_BASE = "http://localhost:3001";
const RESEND_DELAY_SECONDS = 120;

// =====================================
// DOM ELEMENTS
// =====================================

const form = document.getElementById("loginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");

const otpInputs = Array.from(
    document.querySelectorAll(".otp-digit")
);

const credentialsSection = document.getElementById("credentialsSection");
const otpSection = document.getElementById("otpSection");

const loginButton = document.getElementById("loginButton");
const verifyButton = document.getElementById("verifyButton");
const backButton = document.getElementById("backButton");

const resendButton = document.getElementById("resendButton");
const resendTimer = document.getElementById("resendTimer");

const formTitle = document.getElementById("formTitle");
const formDescription = document.getElementById("formDescription");
const statusMessage = document.getElementById("statusMessage");

// =====================================
// STATE
// =====================================

let challengeId = null;
let pendingEmail = null;
let countdownInterval = null;
let resendAvailableAt = 0;
let isResending = false;

// =====================================
// HELPERS
// =====================================

function showMessage(message) {
    statusMessage.textContent = message;
}

function setBusy(button, busy, normalText) {
    button.disabled = busy;
    button.textContent = busy ? "Please wait..." : normalText;
}

function clearOtp() {
    otpInputs.forEach((input) => {
        input.value = "";
    });
}

function getOtp() {
    return otpInputs.map((input) => input.value).join("");
}

async function requestJson(path, body) {
    let response;

    try {
        response = await fetch(`${API_BASE}${path}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(body)
        });
    } catch {
        throw new Error(
            "Cannot connect to FixItNow server. Make sure node server.js is running."
        );
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.message || "The request failed.");
    }

    return data;
}

// =====================================
// RESEND COUNTDOWN
// =====================================

function stopCountdown() {
    if (countdownInterval !== null) {
        clearInterval(countdownInterval);
        countdownInterval = null;
    }
}

function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    return (
        String(minutes).padStart(2, "0") +
        ":" +
        String(remainingSeconds).padStart(2, "0")
    );
}

function updateCountdown() {
    const remaining = Math.max(
        0,
        Math.ceil((resendAvailableAt - Date.now()) / 1000)
    );

    if (remaining > 0) {
        resendTimer.hidden = false;
        resendButton.hidden = true;

        resendTimer.textContent =
            `Resend OTP available in ${formatTime(remaining)}`;
    } else {
        stopCountdown();

        resendTimer.hidden = true;
        resendButton.hidden = false;
        resendButton.disabled = false;
    }
}

function startCountdown() {
    stopCountdown();

    resendAvailableAt =
        Date.now() + RESEND_DELAY_SECONDS * 1000;

    resendButton.hidden = true;
    resendButton.disabled = true;
    resendTimer.hidden = false;

    updateCountdown();

    countdownInterval = setInterval(updateCountdown, 250);
}

// =====================================
// OTP INPUT BOXES
// =====================================

otpInputs.forEach((input, index) => {
    input.addEventListener("input", () => {
        const digits = input.value.replace(/\D/g, "");

        // Handle a complete OTP pasted or autofilled into a box.
        if (digits.length > 1) {
            const values = digits
                .slice(0, otpInputs.length)
                .split("");

            otpInputs.forEach((box, boxIndex) => {
                box.value = values[boxIndex] || "";
            });

            const nextEmpty = otpInputs.findIndex(
                (box) => !box.value
            );

            otpInputs[
                nextEmpty === -1
                    ? otpInputs.length - 1
                    : nextEmpty
            ].focus();

            return;
        }

        input.value = digits.slice(0, 1);

        if (input.value && index < otpInputs.length - 1) {
            otpInputs[index + 1].focus();
        }
    });

    input.addEventListener("keydown", (event) => {
        if (event.key === "Backspace") {
            if (input.value) {
                input.value = "";
                event.preventDefault();
                return;
            }

            if (index > 0) {
                otpInputs[index - 1].value = "";
                otpInputs[index - 1].focus();
                event.preventDefault();
            }
        }

        if (event.key === "ArrowLeft" && index > 0) {
            otpInputs[index - 1].focus();
        }

        if (
            event.key === "ArrowRight" &&
            index < otpInputs.length - 1
        ) {
            otpInputs[index + 1].focus();
        }
    });

    input.addEventListener("paste", (event) => {
        event.preventDefault();

        const pasted = event.clipboardData
            .getData("text")
            .replace(/\D/g, "")
            .slice(0, otpInputs.length);

        otpInputs.forEach((box, boxIndex) => {
            box.value = pasted[boxIndex] || "";
        });

        const nextEmpty = otpInputs.findIndex(
            (box) => !box.value
        );

        otpInputs[
            nextEmpty === -1
                ? otpInputs.length - 1
                : nextEmpty
        ].focus();
    });
});

// =====================================
// SHOW LOGIN CREDENTIALS
// =====================================

function showCredentials() {
    stopCountdown();

    challengeId = null;
    pendingEmail = null;

    credentialsSection.hidden = false;
    otpSection.hidden = true;

    emailInput.disabled = false;
    passwordInput.disabled = false;

    otpInputs.forEach((input) => {
        input.required = false;
        input.disabled = false;
    });

    clearOtp();

    resendButton.hidden = true;
    resendTimer.hidden = true;

    formTitle.textContent = "Welcome Back 👋";
    formDescription.textContent = "Enter your details to login.";

    showMessage("");
}

backButton.addEventListener("click", showCredentials);

// =====================================
// STEP 1: SEND OTP
// =====================================

form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (credentialsSection.hidden) return;

    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;

    if (!email || !password) {
        showMessage("Please enter your email and password.");
        return;
    }

    setBusy(loginButton, true, "Verify & Send OTP");
    showMessage("");

    try {
        const result = await requestJson("/auth/login-start", {
            email,
            password
        });

        if (!result.challengeId) {
            throw new Error(
                "The server did not return a verification ID."
            );
        }

        challengeId = result.challengeId;
        pendingEmail = email;

        credentialsSection.hidden = true;
        otpSection.hidden = false;

        emailInput.disabled = true;
        passwordInput.disabled = true;

        otpInputs.forEach((input) => {
            input.required = true;
            input.disabled = false;
        });

        clearOtp();

        formTitle.textContent = "Verify Your Email";
        formDescription.textContent = "Check your inbox for the OTP.";

        showMessage(
            result.message || "OTP sent successfully. Check your email."
        );

        startCountdown();
        otpInputs[0].focus();

    } catch (error) {
        console.error("OTP REQUEST ERROR:", error);
        showMessage(error.message || "Unable to send OTP.");
    } finally {
        setBusy(loginButton, false, "Verify & Send OTP");
    }
});

// =====================================
// RESEND OTP
// =====================================

resendButton.addEventListener("click", async () => {
    if (isResending || !pendingEmail) return;

    // Do not allow another request before the countdown finishes.
    if (Date.now() < resendAvailableAt) {
        updateCountdown();
        return;
    }

    isResending = true;
    setBusy(resendButton, true, "Resend OTP");
    showMessage("");

    try {
        // Reuse the existing backend route.
        // It checks the password, invalidates the old challenge,
        // and emails a fresh OTP.
        const result = await requestJson("/auth/login-start", {
            email: pendingEmail,
            password: passwordInput.value
        });

        if (!result.challengeId) {
            throw new Error("The server did not return a new OTP request.");
        }

        challengeId = result.challengeId;

        clearOtp();
        startCountdown();

        showMessage(
            "A new OTP has been sent to your email."
        );

        otpInputs[0].focus();

    } catch (error) {
        console.error("RESEND OTP ERROR:", error);

        showMessage(
            error.message || "Unable to resend OTP. Please try again."
        );

        // If the resend request fails, allow retrying after a short delay.
        resendAvailableAt = Date.now() + 5000;
        updateCountdown();

    } finally {
        isResending = false;

        if (!resendButton.hidden) {
            setBusy(resendButton, false, "Resend OTP");
        }
    }
});

// =====================================
// STEP 2: VERIFY OTP AND LOGIN
// =====================================

verifyButton.addEventListener("click", async () => {
    const otp = getOtp();

    if (!challengeId || !pendingEmail) {
        showMessage(
            "Your verification request is missing. Please log in again."
        );
        return;
    }

    if (!/^\d{6}$/.test(otp)) {
        showMessage("Please enter all six digits of the OTP.");

        const firstEmpty = otpInputs.find(
            (input) => !input.value
        );

        if (firstEmpty) firstEmpty.focus();

        return;
    }

    setBusy(verifyButton, true, "Verify OTP & Login");
    showMessage("");

    try {
        const result = await requestJson("/auth/verify-otp", {
            challengeId,
            otp
        });

        if (
            result.verified !== true ||
            result.email !== pendingEmail ||
            !result.customToken ||
            !result.profileId
        ) {
            throw new Error(
                "OTP verification did not return valid login credentials."
            );
        }

        const credential = await signInWithCustomToken(
            auth,
            result.customToken
        );

        const profileRef = doc(db, "users", result.profileId);
        const profileSnapshot = await getDoc(profileRef);

        if (!profileSnapshot.exists()) {
            await auth.signOut();

            throw new Error(
                "Your FixItNow profile could not be found."
            );
        }

        const profile = profileSnapshot.data();

        if (
            profile.uid &&
            profile.uid !== credential.user.uid
        ) {
            await auth.signOut();

            throw new Error(
                "Your authentication account does not match this profile."
            );
        }

        if (
            profile.email &&
            profile.email.toLowerCase() !== pendingEmail
        ) {
            await auth.signOut();

            throw new Error(
                "The authenticated email does not match your profile."
            );
        }

        await updateDoc(profileRef, {
            online: true,
            lastSeen: serverTimestamp()
        });

        const userSession = {
            id: result.profileId,
            uid: credential.user.uid,
            name: profile.name || credential.user.displayName || "",
            email: profile.email || pendingEmail,
            phone: profile.phone || "",
            role: profile.role || "",
            area: profile.area || "",
            service: profile.service || "",
            experience: profile.experience || "",
            image: profile.image || "",
            completedJobs: profile.completedJobs || 0
        };

        sessionStorage.setItem(
            "loggedInUser",
            JSON.stringify(userSession)
        );

        stopCountdown();

        challengeId = null;
        pendingEmail = null;

        passwordInput.value = "";
        clearOtp();

        window.location.replace("index.html");

    } catch (error) {
        console.error("LOGIN ERROR:", error);

        showMessage(
            error.message || "Login failed. Please try again."
        );
    } finally {
        setBusy(verifyButton, false, "Verify OTP & Login");
    }
});
