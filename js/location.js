const detectBtn =
document.getElementById("detectBtn");

const loader =
document.getElementById("loader");

const coords =
document.getElementById("coords");

const locationResult =
document.getElementById("locationResult");

const errorBox =
document.getElementById("errorBox");

const selectedAddress =
document.getElementById("selectedAddress");

const confirmLocation =
document.getElementById("confirmLocation");

/* =========================
MAP VARIABLES
========================= */

let map;

let marker;

/* =========================
DETECT LOCATION
========================= */

detectBtn.addEventListener(

  "click",

  ()=>{

    if(!navigator.geolocation){

      showError(
        "Geolocation not supported"
      );

      return;

    }

    loader.classList.remove("hidden");

    navigator.geolocation.getCurrentPosition(

      async(position)=>{

        loader.classList.add("hidden");

        const lat =
        position.coords.latitude;

        const lon =
        position.coords.longitude;

        /* SHOW COORDS */

        locationResult.classList.remove("hidden");

        coords.innerHTML =

        `
          Latitude: ${lat.toFixed(5)}
          <br>
          Longitude: ${lon.toFixed(5)}
        `;

        /* CREATE MAP */

        createMap(lat,lon);

        /* GET ADDRESS */

        updateAddress(lat,lon);

      },

      ()=>{

        loader.classList.add("hidden");

        showError(
          "Unable to fetch location"
        );

      }

    );

  }

);

/* =========================
CREATE MAP
========================= */

function createMap(lat,lon){

  /* REMOVE OLD MAP */

  if(map){

    map.remove();

  }

  /* INIT */

  map = L.map("map")
  .setView([lat,lon],15);

  /* TILES */

  L.tileLayer(

    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",

    {
      attribution:"© OpenStreetMap"
    }

  ).addTo(map);

  /* MARKER */

  marker = L.marker(

    [lat,lon],

    {
      draggable:true
    }

  ).addTo(map);

  /* DRAG EVENT */

  marker.on(

    "dragend",

    ()=>{

      const pos =
      marker.getLatLng();

      updateAddress(
        pos.lat,
        pos.lng
      );

    }

  );

}

/* =========================
UPDATE ADDRESS
========================= */

async function updateAddress(lat,lon){

  try{

    const response =
    await fetch(

      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`

    );

    const data =
    await response.json();

    const address =
    data.display_name;

    selectedAddress.innerText =
    address;

    /* SAVE */

    localStorage.setItem(

      "selectedLocation",

      JSON.stringify({

        latitude:lat,

        longitude:lon,

        address

      })

    );

  }

  catch(err){

    console.log(err);

  }

}

/* =========================
CONFIRM
========================= */

confirmLocation.addEventListener(

  "click",

  ()=>{

    const saved =
    localStorage.getItem(
      "selectedLocation"
    );

    if(!saved){

      alert(
        "Please detect location first"
      );

      return;

    }

    alert(
      "Location Saved Successfully"
    );

    window.location.href =
    "booking.html";

  }

);

/* =========================
ERROR
========================= */

function showError(msg){

  errorBox.classList.remove("hidden");

  errorBox.innerText = msg;

}