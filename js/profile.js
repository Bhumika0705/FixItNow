import { db } from "./firebase.js";

import {
  collection,
  query,
  where,
  getDocs
}
from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

/* =========================
   ELEMENTS
========================= */

const nameEl =
document.getElementById("name");

const areaEl =
document.getElementById("area");

const serviceEl =
document.getElementById("service");

const expEl =
document.getElementById("experience");

const emailEl =
document.getElementById("email");

const phoneEl =
document.getElementById("phone");

const imgEl =
document.getElementById("profileImage");

const stars =
document.querySelectorAll("#stars span");

const submitBtn =
document.getElementById("submitReview");

const reviewsList =
document.getElementById("reviewsList");

const avgRatingEl =
document.getElementById("avgRating");

const editBtn =
document.querySelector(".edit-btn");

const bookBtn =
document.getElementById("bookBtn");

/* =========================
   LOGGED USER
========================= */

const loggedUser =
JSON.parse(
  sessionStorage.getItem("loggedInUser")
);

if(!loggedUser){

  window.location.href =
  "login.html";

}

/* =========================
   URL PARAMS
========================= */

const params =
new URLSearchParams(window.location.search);

const profileEmail = 
decodeURIComponent( 
  params.get("email") || "" 
).trim();

const reviewMode =
  params.get("review") === "true";

let profileUser = null;

let selectedRating = 0;
/* =========================
   LOAD PROFILE
========================= */

async function loadProfile(){

  /* OWN PROFILE */

  if(!profileEmail){

    profileUser = loggedUser;

    renderProfile();

    return;
  }

  /* =========================
     INSTANT CACHE LOAD
  ========================= */

 const cachedProviders =
JSON.parse(
  localStorage.getItem("allProviders")
) || [];

profileUser =
cachedProviders.find(
  u =>
  u.email === profileEmail
);

if(profileUser){

  renderProfile();

  return;
}

  /* =========================
     FIREBASE FALLBACK
  ========================= */

  try{

    const q = query(
      collection(db,"users"),
      where("email","==",profileEmail),
      where("role","==","provider")
    );

    const snapshot =
    await getDocs(q);

    if(snapshot.empty){

      alert("Provider not found ❌");

      return;

    }

    snapshot.forEach((doc)=>{

      profileUser = {
        id: doc.id,
        ...doc.data()
      };

    });

    renderProfile();

  }

  catch(err){

    console.log(err);

    alert("Failed to load profile ❌");

  }

}

/* =========================
   RENDER PROFILE
========================= */

function renderProfile(){

  nameEl.textContent =
  profileUser.name || "";

  areaEl.textContent =
  "📍 " + (profileUser.area || "");

  emailEl.textContent =
  "📧 " + (profileUser.email || "");

  phoneEl.textContent =
  "📞 " + (profileUser.phone || "");

  if(profileUser.role === "provider"){

    serviceEl.style.display =
    "flex";

    expEl.style.display =
    "flex";

    serviceEl.textContent =
    "🛠 " + (profileUser.service || "");

    expEl.textContent =
    "💼 " +
    (profileUser.experience || 0) +
    " years experience";

  }

  else{

    serviceEl.style.display =
    "none";

    expEl.style.display =
    "none";

  }

  /* IMAGE */

  if(profileUser.image){

    imgEl.innerHTML = `
      <img src="${profileUser.image}">
    `;

  }

  else{

    imgEl.innerHTML =
    profileUser.name
    .charAt(0)
    .toUpperCase();

  }

  /* CALL */

  document.getElementById("callBtn")
  .href =
  `tel:${profileUser.phone}`;

  /* CHAT */

  document.getElementById("chatBtn")
  .href =
  `messages.html?email=${encodeURIComponent(profileUser.email)}&name=${encodeURIComponent(profileUser.name)}`;

  /* BUTTONS */

  if(
    String(loggedUser.email).trim() ===
    String(profileUser.email).trim()
  ){

    editBtn.style.display =
    "block";

    bookBtn.style.display =
    "none";

  }

  else{

    editBtn.style.display =
    "none";

    if(profileUser.role === "provider"){

      bookBtn.style.display =
      "block";

      bookBtn.onclick = () => {

        window.location.href =
        `booking.html?email=${encodeURIComponent(profileUser.email)}`;

      };

    }

    else{

      bookBtn.style.display =
      "none";

    }

  }

 loadReviews();

  /* =========================
     REVIEW MODE AFTER PAYMENT
  ========================= */

  if (reviewMode && profileUser.role === "provider") {

    const reviewSection =
      document.querySelector(".review-section");

    if (reviewSection) {

      /* Create message */

      const message =
        document.createElement("div");

      message.className =
        "payment-review-message";

      message.innerHTML = `
        <i class="fa-solid fa-heart"></i>
        <div>
          <strong>Thank you for choosing FixItNow!</strong>
          <p>Please rate and review your service experience.</p>
        </div>
      `;

      reviewSection.prepend(message);

      /* Scroll directly to Ratings & Reviews */

      setTimeout(() => {

        reviewSection.scrollIntoView({
          behavior: "smooth",
          block: "center"
        });

      }, 300);

      /* Highlight the review section */

      reviewSection.classList.add(
        "review-highlight"
      );

      setTimeout(() => {

        reviewSection.classList.remove(
          "review-highlight"
        );

      }, 3000);

    }

  }

}



/* =========================
   STARS
========================= */

stars.forEach((star)=>{

  star.addEventListener("click",()=>{

    selectedRating =
    parseInt(star.dataset.value);

    updateStars();

  });

});

function updateStars(){

  stars.forEach((star)=>{

    const value =
    parseInt(star.dataset.value);

    if(value <= selectedRating){

      star.classList.add("active");

    }

    else{

      star.classList.remove("active");

    }

  });

}

/* =========================
   SUBMIT REVIEW
========================= */

submitBtn.addEventListener("click",()=>{

  const text =
  document.getElementById("reviewText")
  .value.trim();

  if(!selectedRating){

    alert("Select rating ⭐");

    return;
  }

  let reviews =
  JSON.parse(
    localStorage.getItem("reviews")
  );

  if(!Array.isArray(reviews)){

    reviews = [];
  }

  reviews.unshift({

    profileEmail:
    profileUser.email,

    name:
    loggedUser.name,

    rating:
    selectedRating,

    text,

    time:
    new Date().toLocaleString()

  });

  localStorage.setItem(
    "reviews",
    JSON.stringify(reviews)
  );

  document.getElementById("reviewText")
  .value = "";

  selectedRating = 0;

  updateStars();

  loadReviews();
  loadAITrustScore();

});

/* =========================
   LOAD REVIEWS
========================= */

function loadReviews(){

  let reviews =
  JSON.parse(
    localStorage.getItem("reviews")
  );

  if(!Array.isArray(reviews)){

    reviews = [];
  }

  reviews =
  reviews.filter(
    r =>
    String(r.profileEmail).trim() ===
    String(profileUser.email).trim()
  );

  reviewsList.innerHTML = "";

  if(reviews.length > 0){

    const avg =
    reviews.reduce(
      (sum,r)=>sum+r.rating,
      0
    ) / reviews.length;

    avgRatingEl.textContent =
    avg.toFixed(1);

  }

  else{

    avgRatingEl.textContent =
    "0";
  }

  reviews.forEach((review)=>{

    reviewsList.innerHTML += `

      <div class="review-card">

        <div class="review-top">

          <div class="review-user">
            ${review.name}
          </div>

          <div class="review-rating">
            ${"⭐".repeat(review.rating)}
          </div>

        </div>

        <div class="review-text">
          ${review.text}
        </div>

        <div class="msg-time">
          ${review.time}
        </div>

      </div>

    `;

  });

}
function loadAITrustScore(){

  let reviews =
  JSON.parse(
    localStorage.getItem("reviews")
  );

  if(!Array.isArray(reviews)){

    reviews = [];
  }

  reviews =
  reviews.filter(
    r =>
    String(r.profileEmail).trim() ===
    String(profileUser.email).trim()
  );

  const avg =
  reviews.length > 0

  ?

  reviews.reduce(
    (sum,r)=>sum+r.rating,
    0
  ) / reviews.length

  :

  0;

  const completedJobs =
  parseInt(profileUser.completedJobs || 0);

  let trust = 50;

  trust += avg * 10;

  trust += completedJobs;

  if(trust > 100){

    trust = 100;

  }

  const trustEl =
  document.getElementById(
    "aiTrustScore"
  );

  if(trustEl){

    trustEl.innerHTML = `

      🤖 AI Trust Score:
      <span>${Math.floor(trust)}%</span>

    `;

  }

}
/* =========================
   EDIT
========================= */

window.goToEdit = function(){

  window.location.href =
  "edit-profile.html";

};

/* START */

loadProfile();