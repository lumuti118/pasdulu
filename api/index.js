"use strict";

const handler = require("../server");

// Vercel rewrites every path to this function; vercel.json passes the
// original path as __path so the server handler can route on it.
module.exports = (req, res) => {
  const url = new URL(req.url, "http://localhost");
  let originalPath = url.searchParams.get("__path");
  if (!originalPath && req.query && req.query.__path) {
    originalPath = Array.isArray(req.query.__path)
      ? req.query.__path.join("/")
      : req.query.__path;
  }
  if (!originalPath) {
    const matched = req.headers && req.headers["x-matched-path"];
    if (matched && matched !== "/api/index.js") originalPath = matched.replace(/^\//, "");
  }
  if (originalPath !== null && originalPath !== undefined) {
    url.searchParams.delete("__path");
    const query = url.searchParams.toString();
    req.url = "/" + String(originalPath).replace(/^\//, "") + (query ? "?" + query : "");
  }
  return handler(req, res);
};
