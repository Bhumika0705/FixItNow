import { db } from "./firebase.js";

import {
  doc,
  updateDoc
}
from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

/* =========================
GLOBAL
========================= */

let imageBase64 = "";

const previewBox =
document.getElementById("previewBox");

/* =========================
LOAD USER
========================= */

window.onload = function(){

  const user =
  JSON.parse(
    sessionStorage.getItem("loggedInUser")
  );

  if(!user){

    window.location.href =
    "login.html";

    return;

  }

  /* FILL DATA */

  document.getElementById("name").value =
  user.name || "";

  document.getElementById("area").value =
  user.area || "";

  document.getElementById("phone").value =
  user.phone || "";

  document.getElementById("email").value =
  user.email || "";

  document.getElementById("experience").value =
  user.experience || "";

  document.getElementById("service").value =
  user.service || "";

  /* LOCATION */

  document.getElementById("providerLat").value =
  user.latitude || "";

  document.getElementById("providerLng").value =
  user.longitude || "";

  /* HIDE PROVIDER FIELDS */

  if(user.role !== "provider"){

    document.getElementById("experience")
    .parentElement.style.display =
    "none";

    document.getElementById("service")
    .parentElement.style.display =
    "none";

  }

  /* IMAGE */

  if(user.image){

    previewBox.innerHTML = `
      <img src="${user.image}">
    `;

  }

  else{

    previewBox.innerHTML =
    user.name
    .charAt(0)
    .toUpperCase();

  }

};

/* =========================
IMAGE UPLOAD
========================= */

document
.getElementById("imageUpload")
.addEventListener("change",(e)=>{

  const file =
  e.target.files[0];

  if(!file) return;

  const reader =
  new FileReader();

  reader.onload = ()=>{

    imageBase64 =
    reader.result;

    previewBox.innerHTML = `
      <img src="${imageBase64}">
    `;

  };

  reader.readAsDataURL(file);

});

/* =========================
DETECT LOCATION
========================= */

const detectBtn =
document.getElementById(
  "detectLocationBtn"
);

const areaInput =
document.getElementById("area");

detectBtn.addEventListener(
  "click",
  ()=>{

    if(!navigator.geolocation){

      alert(
        "Geolocation not supported"
      );

      return;

    }

    detectBtn.disabled = true;

    detectBtn.innerHTML = `
      <i class="fa-solid fa-spinner fa-spin"></i>
      Detecting...
    `;

    navigator.geolocation.getCurrentPosition(

      async(position)=>{

        const lat =
        position.coords.latitude;

        const lng =
        position.coords.longitude;

        /* SAVE COORDINATES */

        document.getElementById(
          "providerLat"
        ).value = lat;

        document.getElementById(
          "providerLng"
        ).value = lng;

        try{

          /* FAST API */

          const response =
          await fetch(

            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`

          );

          const data =
          await response.json();

          const address = `
${data.city || ""}
${data.locality || ""}
${data.principalSubdivision || ""}
${data.countryName || ""}
          `;

          areaInput.value =
          address.trim();

          detectBtn.innerHTML = `
            <i class="fa-solid fa-check"></i>
            Location Added
          `;

        }

        catch(err){

          console.log(err);

          areaInput.value =
          `${lat}, ${lng}`;

          detectBtn.innerHTML = `
            <i class="fa-solid fa-check"></i>
            Coordinates Saved
          `;

        }

        detectBtn.disabled = false;

      },

      (error)=>{

        console.log(error);

        alert(
          "Unable to detect location"
        );

        detectBtn.innerHTML = `
          <i class="fa-solid fa-location-crosshairs"></i>
          Detect My Location
        `;

        detectBtn.disabled = false;

      },

      {
        enableHighAccuracy:true,
        timeout:10000,
        maximumAge:0
      }

    );

  }
);

/* =========================
SAVE CHANGES
========================= */

window.saveChanges = async function(){

  const user =
  JSON.parse(
    sessionStorage.getItem("loggedInUser")
  );

  const updatedUser = {

    ...user,

    name:
    document.getElementById("name")
    .value.trim(),

    area:
    document.getElementById("area")
    .value.trim(),

    phone:
    document.getElementById("phone")
    .value.trim(),

    experience:
    document.getElementById("experience")
    .value.trim(),

    service:
    document.getElementById("service")
    .value,

    latitude:
    parseFloat(
      document.getElementById("providerLat")
      .value
    ),

    longitude:
    parseFloat(
      document.getElementById("providerLng")
      .value
    ),

    ...(imageBase64 && {
      image:imageBase64
    })

  };

  try{

    /* FIREBASE UPDATE */

    await updateDoc(

      doc(
        db,
        "users",
        user.id
      ),

      updatedUser

    );

    /* SESSION UPDATE */

    sessionStorage.setItem(

      "loggedInUser",

      JSON.stringify(updatedUser)

    );

    alert(
      "Profile Updated ✅"
    );

    window.location.href =
    "profile.html";

  }

  catch(err){

    console.log(err);

    alert(
      "Error updating profile ❌"
    );

  }

};