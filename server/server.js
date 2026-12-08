import express from "express";
import { db } from "./config/firebase.js";
import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import axios from "axios";
import * as cheerio from "cheerio";
import cors from "cors";

// const axios = require("axios");
// const cheerio = require("cheerio");
// const cors = require("cors");

const app = express();
const PORT = 3002;

app.use(cors());

app.get("/met-warnings", async (req, res) => {
  try {
    const response = await axios.get(
      "https://www.met.gov.my/data/IWR30002.html"
    );
    const html = response.data;
    const $ = cheerio.load(html);

    const warningBlocks = [];
    $("div.container").each((_, section) => {
      const text = $(section).text().trim();
      if (text.includes("AMARAN") || text.includes("WARNING")) {
        warningBlocks.push(text.replace(/\s+/g, " ").trim());
      }
    });

    if (warningBlocks.length === 0) {
      return res.json({ status: "ok", warnings: ["No warnings found"] });
    }

    res.json({ status: "ok", warnings: warningBlocks });
  } catch (err) {
    res.status(500).json({ status: "error", message: err.message });
  }
});

// app.listen(PORT, () => {
//   console.log(`MET Warning Scraper running on http://localhost:${PORT}`);
// });

app.use(express.json());

// Log all incoming requests
app.use((req, res, next) => {
  console.log(`${req.method} ${req.url}`);
  next();
});

// Route to fetch all states
app.get("/states", async (req, res) => {
  try {
    const statesRef = collection(db, "states");
    const statesSnapshot = await getDocs(statesRef);
    const states = statesSnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));
    res.json(states);
  } catch (error) {
    console.error("Error fetching states:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// Route to fetch cities under a specific state
app.get("/states/:stateId/cities", async (req, res) => {
  const { stateId } = req.params;
  try {
    const citiesRef = collection(db, `states/${stateId}/cities`);
    const citiesSnapshot = await getDocs(citiesRef);
    const cities = citiesSnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));
    res.json(cities);
  } catch (error) {
    console.error("Error fetching cities:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// Case 1: No selections → Fetches all contacts for the matched category
app.get("/contacts", async (req, res) => {
  const { category } = req.query;
  console.log(`No selected states & cities, Category filter: ${category}`);

  try {
    const statesRef = collection(db, "states");
    const statesSnapshot = await getDocs(statesRef);
    const allContacts = [];

    for (const stateDoc of statesSnapshot.docs) {
      const stateId = stateDoc.id;
      const citiesRef = collection(db, `states/${stateId}/cities`);
      const citiesSnapshot = await getDocs(citiesRef);

      for (const cityDoc of citiesSnapshot.docs) {
        const cityId = cityDoc.id;
        const contactsRef = collection(
          db,
          `states/${stateId}/cities/${cityId}/contacts`
        );
        const contactsSnapshot = await getDocs(contactsRef);

        contactsSnapshot.forEach((contactDoc) => {
          const data = contactDoc.data();
          if (!category || data.category === category) {
            allContacts.push({
              id: contactDoc.id,
              ...data,
              stateId,
              cityId,
            });
          }
        });
      }
    }

    // Sort contacts alphabetically by name
    const sortedContacts = allContacts.sort((a, b) =>
      a.name.localeCompare(b.name)
    );

    console.log(`Returning ${sortedContacts.length} contacts`);
    res.json(sortedContacts);
  } catch (error) {
    console.error("Error fetching all contacts:", error);
    res.status(500).json({
      error: "Failed to fetch contacts",
      details: error.message,
    });
  }
});

// Case 2: Selected state only → Fetches state-specific contacts and the matched category
app.get("/states/:stateId/contacts", async (req, res) => {
  const { stateId } = req.params;
  const { category } = req.query;

  console.log("Request received for state contacts:");
  console.log("- State ID:", stateId);
  console.log("- Category:", category);
  console.log("- Full URL:", req.originalUrl);

  try {
    // 1. First verify state exists
    const stateRef = doc(db, "states", stateId);
    console.log("Checking state document path:", `states/${stateId}`);

    let stateSnap;
    try {
      stateSnap = await getDoc(stateRef);
      console.log("State document exists:", stateSnap.exists());
      if (stateSnap.exists()) {
        console.log("State data:", stateSnap.data());
      }
    } catch (stateError) {
      console.error("Error fetching state document:", stateError);
      return res.status(500).json({
        error: "Failed to fetch state document",
        details: stateError.message,
      });
    }

    if (!stateSnap.exists()) {
      console.log("State not found:", stateId);
      return res.status(404).json({
        error: "State not found",
        stateId: stateId,
        path: `states/${stateId}`,
      });
    }

    // 2. Get all cities for this state
    const citiesRef = collection(db, `states/${stateId}/cities`);
    console.log("Fetching cities from path:", `states/${stateId}/cities`);

    let citiesSnapshot;
    try {
      citiesSnapshot = await getDocs(citiesRef);
      console.log("Number of cities found:", citiesSnapshot.size);
      console.log(
        "Cities:",
        citiesSnapshot.docs.map((doc) => doc.id)
      );
    } catch (citiesError) {
      console.error("Error fetching cities:", citiesError);
      return res.status(500).json({
        error: "Failed to fetch cities",
        details: citiesError.message,
      });
    }

    const allContacts = [];

    // 3. For each city, get its contacts
    try {
      await Promise.all(
        citiesSnapshot.docs.map(async (cityDoc) => {
          const cityId = cityDoc.id;
          const contactsPath = `states/${stateId}/cities/${cityId}/contacts`;
          console.log("Fetching contacts from path:", contactsPath);

          const contactsRef = collection(db, contactsPath);
          const contactsSnapshot = await getDocs(contactsRef);
          console.log(
            `Found ${contactsSnapshot.size} contacts in city ${cityId}`
          );

          contactsSnapshot.forEach((contactDoc) => {
            const data = contactDoc.data();
            if (!category || data.category === category) {
              allContacts.push({
                id: contactDoc.id,
                ...data,
                stateId,
                cityId,
              });
            }
          });
        })
      );

      // Sort contacts alphabetically by name
      const sortedContacts = allContacts.sort((a, b) =>
        a.name.localeCompare(b.name)
      );

      console.log(
        `Returning ${sortedContacts.length} contacts for state ${stateId}`
      );
      return res.json(sortedContacts);
    } catch (contactsError) {
      console.error("Error fetching contacts:", contactsError);
      return res.status(500).json({
        error: "Failed to fetch contacts",
        details: contactsError.message,
      });
    }
  } catch (error) {
    console.error("Unexpected error:", error);
    console.error("Error stack:", error.stack);
    return res.status(500).json({
      error: "Unexpected error occurred",
      details: error.message,
      stack: error.stack,
    });
  }
});

// Case 3: State + City → Fetches city-specific contacts
app.get("/states/:stateId/cities/:cityId/contacts", async (req, res) => {
  const { stateId, cityId } = req.params;
  const { category } = req.query;

  console.log(
    `Received request for: states/${stateId}/cities/${cityId}/contacts`
  );
  console.log(`Category filter: ${category}`);

  try {
    const contactsRef = collection(
      db,
      `states/${stateId}/cities/${cityId}/contacts`
    );
    const snapshot = await getDocs(contactsRef);

    console.log(`Fetched ${snapshot.size} documents from Firestore`);

    const contacts = [];
    snapshot.forEach((doc) => {
      const data = doc.data();
      console.log(`Document ${doc.id}:`, data);
      if (!category || data.category === category) {
        contacts.push({
          id: doc.id,
          ...data,
        });
      }
    });

    // Sort contacts alphabetically by name
    const sortedContacts = contacts.sort((a, b) =>
      a.name.localeCompare(b.name)
    );

    console.log(`Returning ${sortedContacts.length} contacts`);
    res.json(sortedContacts);
  } catch (error) {
    console.error("Firestore error:", error);
    res.status(500).json({
      error: "Failed to fetch contacts",
      details: error.message,
    });
  }
});

// Start Server
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log("Registered routes:");
  console.log("- GET /states");
  console.log("- GET /states/:stateId/cities");
  console.log("- GET /contacts");
  console.log("- GET /states/:stateId/contacts");
  console.log("- GET /states/:stateId/cities/:cityId/contacts");
});
