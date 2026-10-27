/* =========================================================
   FIXITNOW - ADMIN PROFILE
========================================================= */

document.addEventListener("DOMContentLoaded", () => {

    /* =====================================================
       GET LOGGED-IN USER
    ===================================================== */

    const loggedUser = JSON.parse(
        sessionStorage.getItem("loggedInUser")
    );


    /* =====================================================
       SECURITY CHECK
    ===================================================== */

    if (!loggedUser) {

        window.location.replace("login.html");

        return;
    }


    /*
       IMPORTANT:

       Only an ADMIN can access this page.
    */

    if (
        String(loggedUser.role || "")
            .trim()
            .toLowerCase() !== "admin"
    ) {

        alert("Access denied. Admins only.");

        window.location.replace("index.html");

        return;
    }


    /* =====================================================
       GET ELEMENTS
    ===================================================== */

    const adminName =
        document.getElementById("adminName");

    const name =
        document.getElementById("name");

    const email =
        document.getElementById("email");

    const phone =
        document.getElementById("phone");

    const area =
        document.getElementById("area");

    const logoutBtn =
        document.getElementById("logoutBtn");


    /* =====================================================
       USER DATA
    ===================================================== */

    const userName =
        loggedUser.name ||
        loggedUser.fullName ||
        "Admin";

    const userEmail =
        loggedUser.email ||
        "Not provided";

    const userPhone =
        loggedUser.phone ||
        loggedUser.mobile ||
        "Not provided";

    const userArea =
        loggedUser.area ||
        loggedUser.location ||
        "Not provided";


    /* =====================================================
       DISPLAY DATA
    ===================================================== */

    adminName.textContent = userName;

    name.textContent = userName;

    email.textContent = userEmail;

    phone.textContent = userPhone;

    area.textContent = userArea;


    /* =====================================================
       LOGOUT
    ===================================================== */

    logoutBtn.addEventListener("click", () => {

        const confirmLogout =
            confirm(
                "Are you sure you want to logout?"
            );


        if (!confirmLogout) {
            return;
        }


        sessionStorage.removeItem(
            "loggedInUser"
        );


        window.location.replace(
            "index.html"
        );

    });

});