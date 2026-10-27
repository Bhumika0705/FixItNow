/* =========================================================
   FIXITNOW - MY PROFILE
========================================================= */

document.addEventListener("DOMContentLoaded", () => {

    /* =====================================================
       GET LOGGED-IN USER
    ===================================================== */

    const loggedUser = JSON.parse(
        sessionStorage.getItem("loggedInUser")
    );


    /* =====================================================
       IF NOT LOGGED IN
    ===================================================== */

    if (!loggedUser) {

        alert("Please login first.");

        window.location.href = "login.html";

        return;
    }


    /* =====================================================
       ELEMENTS
    ===================================================== */

    const profileName =
        document.getElementById("profileName");

    const profileRole =
        document.getElementById("profileRole");

    const profileImage =
        document.getElementById("profileImage");

    const name =
        document.getElementById("name");

    const area =
        document.getElementById("area");

    const email =
        document.getElementById("email");

    const phone =
        document.getElementById("phone");

    const role =
        document.getElementById("role");

    const service =
        document.getElementById("service");

    const experience =
        document.getElementById("experience");

    const providerInfo =
        document.getElementById("providerInfo");

    const experienceInfo =
        document.getElementById("experienceInfo");

    const bookingBtn =
        document.getElementById("bookingBtn");

    const logoutBtn =
        document.getElementById("logoutBtn");


    /* =====================================================
       BASIC INFORMATION
    ===================================================== */

    const userName =
        loggedUser.name ||
        loggedUser.fullName ||
        "User";

    const userArea =
        loggedUser.area ||
        loggedUser.location ||
        "Not provided";

    const userEmail =
        loggedUser.email ||
        "Not provided";

    const userPhone =
        loggedUser.phone ||
        loggedUser.mobile ||
        "Not provided";

    const userRole =
        loggedUser.role ||
        "user";


    /* =====================================================
       DISPLAY INFORMATION
    ===================================================== */

    profileName.textContent = userName;

    profileRole.textContent = userRole;

    name.textContent = userName;

    area.textContent = userArea;

    email.textContent = userEmail;

    phone.textContent = userPhone;

    role.textContent = userRole;


    /* =====================================================
       PROVIDER INFORMATION
    ===================================================== */

    if (userRole.toLowerCase() === "provider") {

        const userService =
            loggedUser.service ||
            loggedUser.category ||
            "Not provided";

        const userExperience =
            loggedUser.experience ||
            "Not provided";


        service.textContent = userService;

        experience.textContent =
            userExperience;


        providerInfo.style.display =
            "flex";

        experienceInfo.style.display =
            "flex";


        /* Provider doesn't need My Bookings */

        bookingBtn.style.display =
            "none";
    }


    /* =====================================================
       PROFILE IMAGE
    ===================================================== */

    const imageUrl =
        loggedUser.profileImage ||
        loggedUser.photoURL ||
        loggedUser.image;


    if (imageUrl) {

        profileImage.innerHTML = `
            <img src="${imageUrl}" alt="Profile">
        `;
    }


    /* =====================================================
       LOGOUT
    ===================================================== */

    logoutBtn.addEventListener("click", () => {

        const confirmLogout =
            confirm("Are you sure you want to logout?");


        if (!confirmLogout) {
            return;
        }


        sessionStorage.removeItem(
            "loggedInUser"
        );


        window.location.href =
            "index.html";
    });

});