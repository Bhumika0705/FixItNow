import { db } from "./firebase.js";

import {
  collection,
  query,
  where,
  getDocs,
  doc,
  setDoc,
  addDoc
}
from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";


/* =========================
   CURRENT USER
========================= */

const loggedUser =
  JSON.parse(
    sessionStorage.getItem("loggedInUser")
  );

if (!loggedUser) {

  window.location.href =
    "login.html";

}


/* =========================
   URL PARAMS
========================= */

const params =
  new URLSearchParams(
    window.location.search
  );

const email =
  decodeURIComponent(
    params.get("email") || ""
  ).trim();


/* =========================
   ELEMENTS
========================= */

const providerName =
  document.getElementById(
    "providerName"
  );

const providerService =
  document.getElementById(
    "providerService"
  );

const providerArea =
  document.getElementById(
    "providerArea"
  );

const providerImage =
  document.getElementById(
    "providerImage"
  );

const confirmBooking =
  document.getElementById(
    "confirmBooking"
  );

const customerAddress =
  document.getElementById(
    "customerAddress"
  );

const detectLocationBtn =
  document.getElementById(
    "detectLocationBtn"
  );

const locationStatus =
  document.getElementById(
    "locationStatus"
  );


/* =========================
   STATE
========================= */

let provider = null;

let userLatitude = null;

let userLongitude = null;

/*
   manual = customer typed/selected address
   live   = customer used current GPS
*/

let userLocationType = "manual";


/* =========================
   AUTO FILL USER INFO
========================= */

document.getElementById(
  "customerName"
).value =
  loggedUser.name || "";

document.getElementById(
  "customerPhone"
).value =
  loggedUser.phone || "";


/* =========================
   LOAD PROVIDER
========================= */

async function loadProvider() {

  try {

    const q =
      query(

        collection(
          db,
          "users"
        ),

        where(
          "email",
          "==",
          email
        ),

        where(
          "role",
          "==",
          "provider"
        )

      );


    const snapshot =
      await getDocs(q);


    snapshot.forEach(
      (docSnap) => {

        provider =
          docSnap.data();

      }
    );


    if (!provider) {

      alert(
        "Provider not found ❌"
      );

      return;

    }


    /* =========================
       PROVIDER INFORMATION
    ========================= */

    providerName.textContent =
      provider.name || "Provider";

    providerService.textContent =
      provider.service || "Service";

    providerArea.textContent =
      provider.area || "Area";


    /* =========================
       PROVIDER IMAGE
    ========================= */

    if (provider.image) {

      providerImage.innerHTML = `

        <img
          src="${provider.image}"
          alt="Provider"
        >

      `;

    }

    else {

      providerImage.textContent =
        (provider.name || "P")
          .charAt(0)
          .toUpperCase();

    }

  }

  catch (err) {

    console.log(
      "Provider loading error:",
      err
    );

  }

}


/* =========================
   CUSTOMER MANUAL ADDRESS
========================= */

/*
   If customer starts typing an address
   after using live location,
   switch back to manual mode.
*/

customerAddress.addEventListener(
  "input",
  () => {

    userLocationType =
      "manual";

    userLatitude =
      null;

    userLongitude =
      null;

    locationStatus.innerText =
      "Manual address selected";

  }
);


/* =========================
   DETECT CURRENT LOCATION
========================= */

detectLocationBtn.addEventListener(
  "click",
  () => {

    if (!navigator.geolocation) {

      locationStatus.innerText =
        "Geolocation not supported ❌";

      return;

    }


    detectLocationBtn.disabled =
      true;


    detectLocationBtn.innerHTML = `

      <i class="fa-solid fa-spinner fa-spin"></i>

      Detecting...

    `;


    locationStatus.innerText =
      "Fetching your live location...";


    navigator.geolocation.getCurrentPosition(

      async (position) => {

        /* =========================
           GET GPS COORDINATES
        ========================= */

        userLatitude =
          position.coords.latitude;

        userLongitude =
          position.coords.longitude;


        /* =========================
           MARK AS LIVE LOCATION
        ========================= */

        userLocationType =
          "live";


        console.log(
          "Customer Latitude:",
          userLatitude
        );

        console.log(
          "Customer Longitude:",
          userLongitude
        );


        /* =========================
           REVERSE GEOCODING
        ========================= */

        try {

          const response =
            await fetch(

              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${userLatitude}&lon=${userLongitude}`

            );


          const data =
            await response.json();


          customerAddress.value =
            data.display_name || "";


          locationStatus.innerText =
            "Current location detected successfully";


          detectLocationBtn.innerHTML = `

            <i class="fa-solid fa-check"></i>

            Location Added

          `;

        }

        catch (err) {

          console.log(
            "Reverse geocoding failed:",
            err
          );


          locationStatus.innerText =
            "Location detected but address fetch failed";


          detectLocationBtn.innerHTML = `

            <i class="fa-solid fa-check"></i>

            Location Added

          `;

        }


        detectLocationBtn.disabled =
          false;

      },


      /* =========================
         GPS ERROR
      ========================= */

      (error) => {

        console.log(
          "Location error:",
          error
        );


        if (error.code === 1) {

          locationStatus.innerText =
            "Location permission denied ❌";

        }

        else if (error.code === 2) {

          locationStatus.innerText =
            "Unable to determine your location ❌";

        }

        else if (error.code === 3) {

          locationStatus.innerText =
            "Location request timed out ❌";

        }

        else {

          locationStatus.innerText =
            "Unable to get your location ❌";

        }


        detectLocationBtn.innerHTML = `

          <i class="fa-solid fa-location-crosshairs"></i>

          Use Current Location

        `;


        detectLocationBtn.disabled =
          false;

      },


      /* =========================
         GPS OPTIONS
      ========================= */

      {

        enableHighAccuracy: true,

        timeout: 10000,

        maximumAge: 0

      }

    );

  }
);


/* =========================
   BOOK SERVICE
========================= */

confirmBooking.addEventListener(
  "click",
  async () => {

    /* =========================
       FORM VALUES
    ========================= */

    const customerName =
      document.getElementById(
        "customerName"
      ).value.trim();


    const customerPhone =
      document.getElementById(
        "customerPhone"
      ).value.trim();


    const address =
      customerAddress.value.trim();


    const date =
      document.getElementById(
        "bookingDate"
      ).value;


    const time =
      document.getElementById(
        "bookingTime"
      ).value;


    const urgency =
      document.getElementById(
        "urgency"
      ).value;


    const problem =
      document.getElementById(
        "problem"
      ).value.trim();


    /* =========================
       VALIDATION
    ========================= */

    if (
      !customerName ||
      !customerPhone ||
      !address ||
      !date ||
      !time ||
      !problem
    ) {

      alert(
        "Please fill all fields ❌"
      );

      return;

    }


    /* =========================
       DISABLE BUTTON
    ========================= */

    confirmBooking.disabled =
      true;


    confirmBooking.innerHTML = `

      <i class="fa-solid fa-spinner fa-spin"></i>

      Booking...

    `;


    /* =========================
       MANUAL ADDRESS GEOCODING
    ========================= */

    if (
      userLatitude === null ||
      userLongitude === null
    ) {

      try {

        console.log(
          "Geocoding manual address..."
        );


        const geoResponse =
          await fetch(

            `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}`

          );


        const geoData =
          await geoResponse.json();


        if (
          geoData &&
          geoData.length > 0
        ) {

          userLatitude =
            parseFloat(
              geoData[0].lat
            );


          userLongitude =
            parseFloat(
              geoData[0].lon
            );


          userLocationType =
            "manual";


          console.log(
            "Manual Latitude:",
            userLatitude
          );

          console.log(
            "Manual Longitude:",
            userLongitude
          );

        }

        else {

          alert(
            "Could not find this address on map ❌"
          );


          confirmBooking.disabled =
            false;


          confirmBooking.innerHTML = `

            <i class="fa-solid fa-calendar-check"></i>

            Confirm Booking

          `;


          return;

        }

      }

      catch (err) {

        console.log(
          "Geocoding failed:",
          err
        );


        alert(
          "Unable to find address location ❌"
        );


        confirmBooking.disabled =
          false;


        confirmBooking.innerHTML = `

          <i class="fa-solid fa-calendar-check"></i>

          Confirm Booking

        `;


        return;

      }

    }


    /* =========================
       CHECK CUSTOMER LOCATION
    ========================= */

    if (
      !Number.isFinite(
        Number(userLatitude)
      ) ||
      !Number.isFinite(
        Number(userLongitude)
      )
    ) {

      alert(
        "Customer location could not be determined ❌"
      );


      confirmBooking.disabled =
        false;


      confirmBooking.innerHTML = `

        <i class="fa-solid fa-calendar-check"></i>

        Confirm Booking

      `;


      return;

    }


    /* =========================
       CREATE BOOKING ID
    ========================= */

    const bookingId =
      String(Date.now());


    /* =========================
       CREATE BOOKING
    ========================= */

    const booking = {

      /*
         IMPORTANT:
         This ID is now also used
         as the Firestore document ID.
      */

      id:
        bookingId,


      /* =========================
         CUSTOMER
      ========================= */

      userPhone:
        loggedUser.phone || "",

      userEmail:
        loggedUser.email || "",

      userName:
        loggedUser.name || "",


      /* =========================
         PROVIDER
      ========================= */

      providerPhone:
        provider.phone || "",

      providerEmail:
        provider.email || "",

      providerName:
        provider.name || "",

      providerImage:
        provider.image || "",

      providerService:
        provider.service || "",


      /* =========================
         CUSTOMER ADDRESS
      ========================= */

      address:
        address,

      latitude:
        Number(userLatitude),

      longitude:
        Number(userLongitude),


      /*
         manual = manually entered address
         live   = browser GPS
      */

      locationType:
        userLocationType,


      /* =========================
         PROVIDER LOCATION
      ========================= */

      providerLatitude:
        provider.latitude != null
          ? Number(provider.latitude)
          : null,

      providerLongitude:
        provider.longitude != null
          ? Number(provider.longitude)
          : null,


      /*
         ORIGINAL PROVIDER PROFILE
         LOCATION

         This is preserved so that
         provider live GPS does not
         destroy the original location.
      */

      profileProviderLatitude:
        provider.latitude != null
          ? Number(provider.latitude)
          : null,

      profileProviderLongitude:
        provider.longitude != null
          ? Number(provider.longitude)
          : null,


      /*
         Initial provider location
         comes from profile.
      */

      providerLocationType:
        "profile",


      /* =========================
         BOOKING INFORMATION
      ========================= */

      customerName:
        customerName,

      customerPhone:
        customerPhone,

      date:
        date,

      time:
        time,

      urgency:
        urgency,

      problem:
        problem,


      /* =========================
         STATUS
      ========================= */

      status:
        "Pending",

      quotationStatus:
        "Not Sent",

      quotation:
        0,

      paymentStatus:
        "Pending",


      /* =========================
         CREATED
      ========================= */

      createdAt:
        Date.now()

    };


    console.log(
      "Final Booking:",
      booking
    );


    /* =========================
       SAVE BOOKING
       
       IMPORTANT:
       We use setDoc instead of
       addDoc so booking.id is
       exactly the Firestore ID.
    ========================= */

    try {

      await setDoc(

        doc(
          db,
          "bookings",
          bookingId
        ),

        booking

      );


      console.log(
        "Booking saved with ID:",
        bookingId
      );


      /* =========================
         PROVIDER NOTIFICATION
      ========================= */

      await addDoc(

        collection(
          db,
          "notifications"
        ),

        {

          to:
            provider.email
              .toLowerCase()
              .trim(),

          type:
            "booking",

          text:
            `${loggedUser.name} booked your ${provider.service} service`,

          bookingId:
            bookingId,

          createdAt:
            new Date(),

          read:
            false,

          link:
            "provider-dashboard.html"

        }

      );


      /* =========================
         SUCCESS
      ========================= */

      alert(
        "Booking Confirmed ✅"
      );


      window.location.href =
        "user.html";

    }


    catch (err) {

      console.log(
        "Booking failed:",
        err
      );


      alert(
        "Booking Failed ❌"
      );


      confirmBooking.disabled =
        false;


      confirmBooking.innerHTML = `

        <i class="fa-solid fa-calendar-check"></i>

        Confirm Booking

      `;

    }

  }
);


/* =========================
   START
========================= */

window.addEventListener(
  "DOMContentLoaded",
  () => {

    loadProvider();

  }
);