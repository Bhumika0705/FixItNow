import { db } from "./firebase.js";

import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  updateDoc,
  addDoc
}
from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

/* =========================
   USER CHECK
========================= */

const loggedUser =
JSON.parse(
  sessionStorage.getItem("loggedInUser")
);

if(!loggedUser){

  window.location.href =
  "login.html";

}

if(loggedUser.role !== "provider"){

  alert(
    "Only providers can access this page ❌"
  );

  window.location.href =
  "index.html";

}
/* =========================
   PROVIDER LIVE LOCATION
========================= */

function startProviderLiveLocation(){

  if(!navigator.geolocation){

    console.log("Geolocation not supported");

    return;
  }

  navigator.geolocation.watchPosition(

    async(position)=>{

      const providerLat =
      position.coords.latitude;

      const providerLng =
      position.coords.longitude;

      console.log(
        "Provider Live:",
        providerLat,
        providerLng
      );

      try{

        currentBookings.forEach(async(booking)=>{

          await updateDoc(

            doc(db,"bookings",booking.docId),

            {

              providerLatitude:
              providerLat,

              providerLongitude:
              providerLng

            }

          );

        });

      }

      catch(err){

        console.log(err);

      }

    },

    (err)=>{

      console.log(
        "Provider location error",
        err
      );

    },

    {

      enableHighAccuracy:true,
      maximumAge:0,
      timeout:10000

    }

  );

}
/* =========================
   GLOBAL BOOKINGS
========================= */

let currentBookings = [];/* =========================
   LIVE PROVIDER LOCATION
========================= */

function startLiveTracking(){

  if(!navigator.geolocation) return;

  navigator.geolocation.watchPosition(

    async(position)=>{

      const lat =
      position.coords.latitude;

      const lng =
      position.coords.longitude;

      currentBookings.forEach(async(booking)=>{

        try{

          await updateDoc(

            doc(db,"bookings",booking.docId),

            {

              providerLatitude: lat,

              providerLongitude: lng

            }

          );

        }

        catch(err){

          console.log(err);

        }

      });

    },

    (err)=>{

      console.log(err);

    },

    {

      enableHighAccuracy:true,
      maximumAge:0,
      timeout:5000

    }

  );

}

/* =========================
   PROFILE INFO
========================= */

document.getElementById(
  "providerName"
).textContent =
loggedUser.name || "Professional";

document.getElementById(
  "providerService"
).textContent =
"🛠 " +
(loggedUser.service || "Service");

document.getElementById(
  "providerArea"
).textContent =
"📍 " +
(loggedUser.area || "Area");

const providerImage =
document.getElementById(
  "providerImage"
);

if(loggedUser.image){

  providerImage.innerHTML = `
    <img src="${loggedUser.image}">
  `;

}

else{

  providerImage.innerHTML =
  loggedUser.name
  .charAt(0)
  .toUpperCase();

}

const bookingContainer =
document.getElementById(
  "bookingList"
);

/* =========================
   RENDER BOOKINGS
========================= */

function renderBookings(myBookings){

  document.getElementById(
    "totalBookings"
  ).textContent =
  myBookings.length;

  document.getElementById(
    "pendingBookings"
  ).textContent =

  myBookings.filter(
    b => b.status !== "Completed"
  ).length;

  document.getElementById(
    "completedBookings"
  ).textContent =

  myBookings.filter(
    b => b.status === "Completed"
  ).length;

  if(myBookings.length === 0){

    bookingContainer.innerHTML = `

      <div class="empty-booking">

        <i class="fa-solid fa-box-open"></i>

        <p>
          No bookings yet 🚀
        </p>

      </div>

    `;

    return;
  }

  bookingContainer.innerHTML = "";

  myBookings.forEach((booking) => {

    bookingContainer.innerHTML += `

      <div class="booking-card">

        <div class="booking-top">

          <div class="booking-user">

            <div class="booking-avatar">

              ${(booking.customerName || "U")
                .charAt(0)
                .toUpperCase()}

            </div>

            <div>

              <h3>
                ${booking.customerName || "Customer"}
              </h3>

              <p class="service-label">
                🛠 ${booking.providerService || ""}
              </p>

            </div>

          </div>

          <div class="booking-badge">

            ${booking.status || "Pending"}

          </div>

        </div>

        <div class="booking-info">

          <p>
            📍 ${booking.address || ""}
          </p>

          <p>
            📅 ${booking.date || ""}
          </p>

          <p>
            ⏰ ${booking.time || ""}
          </p>

          <p>
            ⚡ ${booking.urgency || ""}
          </p>

        </div>

        <div class="booking-problem">

          🛠 ${booking.problem || ""}

        </div>

        <div class="booking-actions">

          <!-- CHAT -->

          <a
            href="messages.html?email=${encodeURIComponent(booking.userEmail)}&name=${encodeURIComponent(booking.customerName)}"
            class="chat-btn"
          >

            <i class="fa-solid fa-comments"></i>

          </a>

 <!-- LIVE MAP -->
<!-- LIVE MAP -->

${
  booking.status !== "Completed" &&
  booking.latitude != null &&
  booking.longitude != null

  ?

  `

  <a 
    href="live-map.html?bookingId=${booking.docId}&role=provider" 
    class="map-btn"
  >

    <i class="fa-solid fa-location-dot"></i>

    Live Map

  </a>

  `

  :

  ""
}

          <!-- ACCEPT -->

          ${
            booking.status === "Pending"

            ?

            `

            <button
              class="complete-btn"
              onclick="acceptBooking('${booking.docId}')"
            >

              Accept Booking

            </button>

            `

            :

            ""
          }

          <!-- SEND QUOTATION -->

          ${
            booking.status === "Accepted"

            ?

            `

            <div class="quotation-box">

              <input
                type="number"
                id="quote-${booking.docId}"
                placeholder="Enter amount ₹"
                class="quote-input"
              >

              <button
                class="complete-btn"
                onclick="sendQuotation('${booking.docId}')"
              >

                Send Quotation

              </button>

            </div>

            `

            :

            ""
          }

          <!-- WAITING -->

          ${
            booking.status === "Quotation Sent"

            ?

            `

            <div class="waiting-box">

              Waiting for payment 💳

            </div>

            `

            :

            ""
          }

          <!-- PAYMENT RECEIVED -->

          ${
            booking.paymentStatus === "Paid" &&
            booking.status !== "Completed"

            ?

            `

            <div class="paid-box">

              ✅ Payment Received

            </div>

            <button
              class="complete-btn"
              onclick="completeWork('${booking.docId}')"
            >

              Complete Work

            </button>

            `

            :

            ""
          }

          <!-- COMPLETED -->

          ${
            booking.status === "Completed"

            ?

            `

            <button class="completed-btn">

              ✅ Work Completed

            </button>

            `

            :

            ""
          }

        </div>

      </div>

    `;

  });

}

/* =========================
   FIREBASE LIVE BOOKINGS
========================= */

const q = query(

  collection(db,"bookings"),

  where(
    "providerEmail",
    "==",
    loggedUser.email
  )

);

onSnapshot(q,(snapshot)=>{

  currentBookings = [];

  snapshot.forEach((docSnap)=>{

    currentBookings.push({

      docId: docSnap.id,

      ...docSnap.data()

    });

  });

  renderBookings(currentBookings);
startLiveTracking();

});

/* =========================
   ACCEPT BOOKING
========================= */

window.acceptBooking =
async function(docId){

  try{

    const booking =
    currentBookings.find(
      b => b.docId === docId
    );

    await updateDoc(

      doc(db,"bookings",docId),

      {
        status:"Accepted"
      }

    );

    /* USER NOTIFICATION */

    await addDoc(

      collection(db,"notifications"),

      {

        to:
        booking.userEmail
        .toLowerCase()
        .trim(),

        type:"accepted",

        text:
        `${booking.providerName} accepted your booking request ✅`,

        createdAt:new Date(),

        read:false,

        link:"user.html"

      }

    );

    alert(
      "Booking Accepted ✅"
    );

  }

  catch(err){

    console.log(err);

    alert(
      "Failed ❌"
    );

  }

};

/* =========================
   SEND QUOTATION
========================= */

window.sendQuotation =
async function(docId){

  const amount =
  document.getElementById(
    `quote-${docId}`
  ).value;

  if(!amount){

    alert(
      "Enter amount ❌"
    );

    return;
  }

  try{

    const booking =
    currentBookings.find(
      b => b.docId === docId
    );

    await updateDoc(

      doc(db,"bookings",docId),

      {
        quotation:Number(amount),

        status:"Quotation Sent",

        paymentStatus:"Pending"
      }

    );

    /* USER NOTIFICATION */

    await addDoc(

      collection(db,"notifications"),

      {

        to:
        booking.userEmail
        .toLowerCase()
        .trim(),

        type:"quotation",

        text:
        `${booking.providerName} sent quotation ₹${amount}`,

        createdAt:new Date(),

        read:false,

        link:"user.html"

      }

    );

    alert(
      "Quotation Sent ✅"
    );

  }

  catch(err){

    console.log(err);

    alert(
      "Failed ❌"
    );

  }

};

/* =========================
   COMPLETE WORK
========================= */

window.completeWork =
async function(docId){

  try{

    const booking =
    currentBookings.find(
      b => b.docId === docId
    );

    await updateDoc(

      doc(db,"bookings",docId),

      {
        status:"Completed"
      }

    );

    /* USER NOTIFICATION */

    await addDoc(

      collection(db,"notifications"),

      {

        to:
        booking.userEmail
        .toLowerCase()
        .trim(),

        type:"completed",

        text:
        `${booking.providerName} marked your work as completed 🎉`,

        createdAt:new Date(),

        read:false,

        link:"user.html"

      }

    );

    alert(
      "Work Completed ✅"
    );

  }

  catch(err){

    console.log(err);

    alert(
      "Failed ❌"
    );

  }

};