
require("dotenv").config();

const { google } = require("googleapis");

async function testCalendar() {
  try {
    const auth = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.GOOGLE_REDIRECT_URI
    );

    auth.setCredentials({
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
    });

    const calendar = google.calendar({
      version: "v3",
      auth,
    });

    console.log("Testing Google Calendar event permission...");

    const result = await calendar.events.list({
      calendarId: "primary",
      maxResults: 1,
    });

    console.log("\nGoogle Calendar API connection successful!");
    console.log("Event permission verified.");
    console.log(
      "Existing events retrieved:",
      result.data.items?.length || 0
    );

    console.log("\nGoogle Calendar is ready!");
  } catch (error) {
    console.error("\nGoogle Calendar test failed:");
    console.error(error.message);

    if (error.response?.data) {
      console.error(
        JSON.stringify(error.response.data, null, 2)
      );
    }
  }
}

testCalendar();
