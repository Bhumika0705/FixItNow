// js/app.js

/* =========================
   CHECK AUTH
========================= */

function checkAuth() {

  const user =
  sessionStorage.getItem("loggedInUser");

  if (!user) {

    if (
      window.location.pathname.includes("services")
    ) {

      window.location.href =
      "../login.html";

    }

    else {

      window.location.href =
      "login.html";

    }

  }

}

/* =========================
   NAVBAR AUTH CONTROL
========================= */

function setupAuthButton() {

  const loginLink =
  document.getElementById("loginLink");

  const signupLink =
  document.getElementById("signupLink");

  const logoutBtn =
  document.getElementById("logoutBtn");

  const dashboardLink =
  document.getElementById("dashboardLink");

  const user =
  JSON.parse(
    sessionStorage.getItem("loggedInUser")
  );

  if (
    !loginLink ||
    !signupLink ||
    !logoutBtn
  ) return;

  /* =========================
     USER LOGGED IN
  ========================= */

  if (user) {

    loginLink.style.display =
    "none";

    signupLink.style.display =
    "none";

    logoutBtn.style.display =
    "inline-block";

    /* DASHBOARD ICON */

    if(dashboardLink){

      dashboardLink.style.display =
      "inline-block";

      if(user.role === "provider"){

        dashboardLink.href =
        "provider-dashboard.html";

      }

      else{

        dashboardLink.href =
        "user.html";

      }

    }

    logoutBtn.innerText =
    `Logout (${user.name})`;

    logoutBtn.onclick = () => {

      sessionStorage.removeItem(
        "loggedInUser"
      );

      window.location.href =
      "login.html";

    };

  }

  /* =========================
     USER LOGGED OUT
  ========================= */

  else {

    loginLink.style.display =
    "inline-block";

    signupLink.style.display =
    "inline-block";

    logoutBtn.style.display =
    "none";

    if(dashboardLink){

      dashboardLink.style.display =
      "none";

    }

  }

}

/* =========================
   INIT
========================= */

window.addEventListener(
  "DOMContentLoaded",
  () => {

    setupAuthButton();

  }
);

/* =========================
   EXPORT
========================= */

export {
  checkAuth,
  setupAuthButton
};