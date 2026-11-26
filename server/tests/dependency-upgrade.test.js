const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const express = require("express");
const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer");
const User = require("../models/User");
const { sendOtpEmail } = require("../services/emailService");

test("OTP emails render through the upgraded mail transport", async (t) => {
  const values = {
    SMTP_HOST: "smtp.example.invalid", SMTP_PORT: "587",
    SMTP_USER: "sender@example.invalid", SMTP_PASS: "fixture-password",
  };
  const original = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));
  Object.assign(process.env, values);
  t.after(() => {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  const createTransport = nodemailer.createTransport;
  const messages = [];
  t.mock.method(nodemailer, "createTransport", (options) => {
    const smtp = createTransport(options);
    assert.equal(typeof smtp.sendMail, "function");
    smtp.close();
    const stream = createTransport({ streamTransport: true, buffer: true });
    return {
      async sendMail(message) {
        const result = await stream.sendMail(message);
        messages.push(result.message.toString());
        return result;
      },
    };
  });
  const result = await sendOtpEmail({ to: "guest@example.invalid", code: "123456", purpose: "email" });
  assert.equal(result.delivered, true);
  assert.ok(result.messageId);
  assert.match(messages[0], /Subject: Verify your DineFor email/);
  assert.match(messages[0], /123456/);
});

test("authenticated media uploads accept images and reject unsupported files", async (t) => {
  const secret = randomUUID();
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = secret;
  t.after(() => {
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  });
  const user = { _id: "507f1f77bcf86cd799439011", role: "customer", isActive: true };
  t.mock.method(User, "findById", () => ({ select: async () => user }));
  const app = express();
  app.use("/uploads", require("../routes/uploadRoutes"));
  const server = await new Promise((resolve, reject) => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
    listener.once("error", reject);
  });
  t.after(() => server.close());
  const headers = { Authorization: `Bearer ${jwt.sign({ id: user._id }, secret)}` };
  const endpoint = `http://127.0.0.1:${server.address().port}/uploads`;

  const image = new FormData();
  image.append("media", new Blob([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])], { type: "image/png" }), "fixture.png");
  const uploaded = await fetch(endpoint, { method: "POST", headers, body: image });
  const payload = await uploaded.json();
  if (payload.filename) t.after(() => fs.rmSync(path.join(__dirname, "..", "uploads", payload.filename), { force: true }));
  assert.equal(uploaded.status, 201);
  assert.equal(payload.mediaType, "image");
  assert.equal(payload.size, 8);

  const unsupported = new FormData();
  unsupported.append("media", new Blob(["fixture"], { type: "text/plain" }), "fixture.txt");
  const rejected = await fetch(endpoint, { method: "POST", headers, body: unsupported });
  assert.equal(rejected.status, 400);
  assert.match((await rejected.json()).message, /Only JPG/);
});

test("model update casting keeps prototype paths out of shared objects", async (t) => {
  const keys = ["$fullPath", "$parentSchemaDocArray"];
  t.after(() => keys.forEach((key) => delete Object.prototype[key]));
  t.mock.method(User.collection, "updateOne", async () => ({ acknowledged: true, matchedCount: 0 }));
  try {
    await User.updateOne({}, JSON.parse('{"$set":{"__proto__.x":"fixture"}}'));
  } catch (error) {
    assert.match(error.name, /StrictModeError|CastError/);
  }
  for (const key of keys) assert.equal(Object.hasOwn(Object.prototype, key), false);
});
