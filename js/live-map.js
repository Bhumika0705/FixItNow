import { db } from "./firebase.js";

import {
    doc,
    onSnapshot,
    updateDoc
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";


/* =========================
   PARAMS
========================= */

const params =
    new URLSearchParams(window.location.search);

const bookingId =
    params.get("bookingId");

const role =
    params.get("role");


/* =========================
   USER
========================= */

const loggedUser =
    JSON.parse(
        sessionStorage.getItem("loggedInUser")
    );

if (!loggedUser) {

    window.location.href = "login.html";

}


/* =========================
   BOOKING ID
========================= */

if (!bookingId) {

    alert("Booking ID missing ❌");

    throw new Error(
        "Booking ID missing"
    );

}


/* =========================
   MAP
========================= */

const map =
    L.map("map");

L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
        attribution:
            "&copy; OpenStreetMap contributors"
    }
).addTo(map);


/* =========================
   VARIABLES
========================= */

let customerMarker = null;

let providerMarker = null;

let routeLine = null;


/* =========================
   BOOKING REFERENCE
========================= */

const bookingRef =
    doc(
        db,
        "bookings",
        bookingId
    );


/* =========================
   FIRESTORE LISTENER
========================= */

onSnapshot(

    bookingRef,

    async (snapshot) => {

        if (!snapshot.exists()) {

            alert(
                "Booking not found ❌"
            );

            return;

        }


        const booking =
            snapshot.data();


        console.log(
            "Booking data:",
            booking
        );


        /* =========================
           CUSTOMER LOCATION
        ========================= */

        const customerLat =
            Number(
                booking.latitude
            );

        const customerLng =
            Number(
                booking.longitude
            );


        if (
            !Number.isFinite(customerLat) ||
            !Number.isFinite(customerLng)
        ) {

            console.log(
                "Customer location missing"
            );

            return;

        }


        /* =========================
           PROVIDER LOCATION
        ========================= */

        const providerLat =
            Number(
                booking.providerLatitude
            );

        const providerLng =
            Number(
                booking.providerLongitude
            );


        if (
            !Number.isFinite(providerLat) ||
            !Number.isFinite(providerLng)
        ) {

            console.log(
                "Provider location not available yet"
            );

            document.getElementById(
                "distance"
            ).innerText =
                "Waiting for provider location...";

            /*
             * If provider is opening this page,
             * start GPS tracking.
             */

            if (role === "provider") {

                startProviderTracking(
                    bookingRef
                );

            }

            return;

        }


        /* =========================
           SHOW MAP
        ========================= */

        await showMap(

            customerLat,
            customerLng,

            providerLat,
            providerLng

        );


        /* =========================
           PROVIDER GPS
        ========================= */

        if (role === "provider") {

            startProviderTracking(
                bookingRef
            );

        }

    },

    (error) => {

        console.error(
            "Firestore listener error:",
            error
        );

        alert(
            "Unable to load booking ❌"
        );

    }

);


/* =========================
   PROVIDER GPS TRACKING
========================= */

let watchId = null;


function startProviderTracking(
    bookingRef
) {

    /* Prevent multiple watchers */

    if (watchId !== null) {

        return;

    }


    if (!navigator.geolocation) {

        alert(
            "Geolocation is not supported by this browser ❌"
        );

        return;

    }


    console.log(
        "Starting provider GPS..."
    );


    watchId =
        navigator.geolocation.watchPosition(

            async (position) => {

                const providerLat =
                    position.coords.latitude;

                const providerLng =
                    position.coords.longitude;


                console.log(
                    "Provider GPS:",
                    providerLat,
                    providerLng
                );


                try {

                    await updateDoc(

                        bookingRef,

                        {

                            providerLatitude:
                                providerLat,

                            providerLongitude:
                                providerLng,

                            providerLocationUpdatedAt:
                                new Date()

                        }

                    );


                    console.log(
                        "Provider location updated"
                    );

                }

                catch (error) {

                    console.error(
                        "Firestore update failed:",
                        error
                    );

                }

            },

            (error) => {

                console.error(
                    "GPS error:",
                    error
                );


                if (error.code === 1) {

                    alert(
                        "Location permission denied ❌\n\nPlease allow location access and reload the page."
                    );

                }

                else if (error.code === 2) {

                    alert(
                        "Unable to determine your location ❌"
                    );

                }

                else if (error.code === 3) {

                    alert(
                        "Location request timed out ❌"
                    );

                }

                else {

                    alert(
                        "Unable to get your location ❌"
                    );

                }

            },

            {

                enableHighAccuracy: true,

                timeout: 10000,

                maximumAge: 5000

            }

        );

}


/* =========================
   SHOW MAP
========================= */

async function showMap(

    customerLat,
    customerLng,

    providerLat,
    providerLng

) {

    console.log(
        "Customer:",
        customerLat,
        customerLng
    );

    console.log(
        "Provider:",
        providerLat,
        providerLng
    );


    /* =========================
       CUSTOMER MARKER
    ========================= */

    if (!customerMarker) {

        customerMarker =

            L.marker([
                customerLat,
                customerLng
            ])

                .addTo(map)

                .bindPopup(
                    "Customer Location"
                );

    }

    else {

        customerMarker.setLatLng([

            customerLat,
            customerLng

        ]);

    }


    /* =========================
       PROVIDER MARKER
    ========================= */

    if (!providerMarker) {

        providerMarker =

            L.marker([
                providerLat,
                providerLng
            ])

                .addTo(map)

                .bindPopup(
                    "Provider Location"
                );

    }

    else {

        providerMarker.setLatLng([

            providerLat,
            providerLng

        ]);

    }


    /* =========================
       DISTANCE
    ========================= */

    const distanceKm =

        (

            map.distance(

                [
                    customerLat,
                    customerLng
                ],

                [
                    providerLat,
                    providerLng
                ]

            ) / 1000

        ).toFixed(2);


    const distanceElement =
        document.getElementById(
            "distance"
        );


    if (distanceElement) {

        distanceElement.innerText =
            distanceKm + " km";

    }


    /* =========================
       MAP BOUNDS
    ========================= */

    const bounds =

        L.latLngBounds(

            [
                customerLat,
                customerLng
            ],

            [
                providerLat,
                providerLng
            ]

        );


    map.fitBounds(

        bounds,

        {
            padding: [
                80,
                80
            ]
        }

    );


    /* =========================
       ROUTE
    ========================= */

    await updateRoute(

        customerLat,
        customerLng,

        providerLat,
        providerLng

    );

}


/* =========================
   UPDATE ROUTE
========================= */

async function updateRoute(

    customerLat,
    customerLng,

    providerLat,
    providerLng

) {

    try {

        const routeRes =

            await fetch(

                `https://router.project-osrm.org/route/v1/driving/${providerLng},${providerLat};${customerLng},${customerLat}?overview=full&geometries=geojson`

            );


        const routeData =
            await routeRes.json();


        if (
            routeData.routes &&
            routeData.routes.length > 0
        ) {


            /* Remove old route */

            if (routeLine) {

                map.removeLayer(
                    routeLine
                );

            }


            const routeCoords =

                routeData.routes[0]
                    .geometry
                    .coordinates
                    .map(
                        coord => [

                            coord[1],
                            coord[0]

                        ]
                    );


            routeLine =

                L.polyline(

                    routeCoords,

                    {

                        color: "blue",

                        weight: 5

                    }

                ).addTo(map);

        }

    }

    catch (error) {

        console.error(
            "Route error:",
            error
        );

    }

}