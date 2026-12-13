const express = require("express");
const fs = require("fs");
const app = express.Router();

const { verifyToken, verifyClient } = require("../tokenManager/tokenVerify.js");
const config = JSON.parse(fs.readFileSync("./Config/config.json").toString());
const advertisedVersion = String(config.bGameVersion || "27.11");

app.get("/fortnite/api/version", (req, res) => {
    res.json({
      "app": "fortnite",
      "serverDate": new Date().toISOString(),
      "overridePropertiesVersion": "unknown",
  "cln": "0",
      "build": "444",
      "moduleName": "Fortnite-Core",
      "buildDate": "2021-10-27T21:00:51.697Z",
  "version": advertisedVersion,
  "branch": `Release-${advertisedVersion}`,
      "modules": {
        "Epic-LightSwitch-AccessControlCore": {
          "cln": "17237679",
          "build": "b2130",
          "buildDate": "2021-08-19T18:56:08.144Z",
          "version": "1.0.0",
          "branch": "trunk"
        },
        "epic-xmpp-api-v1-base": {
          "cln": "5131a23c1470acbd9c94fae695ef7d899c1a41d6",
          "build": "b3595",
          "buildDate": "2019-07-30T09:11:06.587Z",
          "version": "0.0.1",
          "branch": "master"
        },
        "epic-common-core": {
          "cln": "17909521",
          "build": "3217",
          "buildDate": "2021-10-25T18:41:12.486Z",
          "version": "3.0",
          "branch": "TRUNK"
        }
      }
    });
});

app.get("/fortnite/api*/versioncheck*", (req, res) => {
    res.json({
        "type": "NO_UPDATE"
    });
});

app.get("/fortnite/api/v2/versioncheck/*", async (req, res) => {
  res.json({
      "type": "NO_UPDATE"
  })
})

app.get("/fortnite/api/v2/versioncheck*", async (req, res) => {
  res.json({
      "type": "NO_UPDATE"
  })
})

app.get("/fortnite/api/versioncheck*", async (req, res) => {
  res.json({
      "type": "NO_UPDATE"
  })
})

module.exports = app;