
import { auth, db } from "./firebase.js";

import {
    createUserWithEmailAndPassword,
    updateProfile
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

import {
    collection,
    addDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

import {
    getStorage,
    ref,
    uploadBytes,
    getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-storage.js";

/* =========================================
   FIREBASE STORAGE
========================================= */

const storage = getStorage(auth.app);

/* =========================================
   SIGNUP
========================================= */

window.signup = async function (event) {
    event.preventDefault();

    const form = event.currentTarget;
    const btn = form.querySelector('button[type="submit"]');

    const originalButtonText = btn
        ? btn.textContent
        : "Sign Up";

    if (btn) {
        btn.disabled = true;
        btn.textContent = "Creating account...";
    }

    try {
        /* =====================================
           READ INPUTS
        ===================================== */

        const name = document.getElementById("name").value.trim();
        const area = document.getElementById("area").value.trim();
        const phone = document.getElementById("phone").value.trim();

        const email = document.getElementById("email")
            .value.trim()
            .toLowerCase();

        const role = document.getElementById("role").value;
        const password = document.getElementById("password").value;

        const service =
            document.getElementById("service")?.value || "";

        const experience =
            document.getElementById("experience")?.value.trim() || "";

        const file =
            document.getElementById("profileImage")?.files?.[0] || null;

        /* =====================================
           VALIDATION
        ===================================== */

        if (!name || !area || !phone || !email || !role || !password) {
            throw new Error("Please fill in all required fields.");
        }

        if (password.length < 6) {
            throw new Error("Password must contain at least 6 characters.");
        }

        if (!["user", "provider"].includes(role)) {
            throw new Error("Please select a valid account role.");
        }

        if (role === "provider" && (!service || !experience)) {
            throw new Error("Please select a service and enter your experience.");
        }

        if (
            file &&
            (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024)
        ) {
            throw new Error("Select an image smaller than 5 MB.");
        }

        /* =====================================
           CREATE FIREBASE AUTH ACCOUNT
        ===================================== */

        const credential = await createUserWithEmailAndPassword(
            auth,
            email,
            password
        );

        const firebaseUser = credential.user;

        await updateProfile(firebaseUser, {
            displayName: name
        });

        /* =====================================
           UPLOAD OPTIONAL PROFILE IMAGE
        ===================================== */

        let imageUrl = "";

        if (file) {
            const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");

            const imageRef = ref(
                storage,
                `profileImages/${firebaseUser.uid}/${Date.now()}_${safeFileName}`
            );

            await uploadBytes(imageRef, file);
            imageUrl = await getDownloadURL(imageRef);
        }

        /* =====================================
           SAVE PROFILE TO FIRESTORE
           Never store the password here.
        ===================================== */

        const profile = {
            uid: firebaseUser.uid,
            name,
            area,
            phone,
            email,
            role,

            service: role === "provider" ? service : "",
            experience: role === "provider" ? experience : "",

            image: imageUrl,

            online: false,
            completedJobs: 0,

            createdAt: serverTimestamp()
        };

        const profileRef = await addDoc(
            collection(db, "users"),
            profile
        );

        /* =====================================
           CLEAR ANY OLD APPLICATION SESSION
        ===================================== */

        sessionStorage.removeItem("loggedInUser");
        localStorage.removeItem("loggedInUser");

        /* =====================================
           REDIRECT TO LOGIN
        ===================================== */

        alert("Account created successfully! Please log in to verify your email OTP.");

        window.location.replace("login.html");

    } catch (error) {
        console.error("SIGNUP ERROR:", error);

        if (error.code === "auth/email-already-in-use") {
            alert(
                "This email already has a Firebase Authentication account. Please log in instead."
            );
        } else if (error.code === "auth/weak-password") {
            alert("Please choose a stronger password.");
        } else if (
            error.code === "storage/unauthorized" ||
            error.code === "storage/unknown"
        ) {
            alert(
                "Profile image upload failed. Check Firebase Storage setup and rules."
            );
        } else {
            alert(error.message || "Signup failed. Please try again.");
        }

    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = originalButtonText;
        }
    }
};
