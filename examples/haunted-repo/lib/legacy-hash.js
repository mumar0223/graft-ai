// Haunted on purpose: new Buffer() has been deprecated since Node.js 10 (DEP0005)
// because it can return uninitialized memory. Graft flags it with `node/new-buffer`.
const { v4: uuidv4 } = require("uuid");

function toBase64(text) {
  return new Buffer(text, "utf8").toString("base64");
}

function newSessionId() {
  return uuidv4();
}

module.exports = { toBase64, newSessionId };
