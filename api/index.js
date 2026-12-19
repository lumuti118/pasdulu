"use strict";

const handler = require("../server");

// Vercel rewrites every path to this function; vercel.json passes the
// original path as __path so the server handler can route on it.
module.exports = (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const originalPath = url.searchParams.get("__path");
  if (originalPath !== null) {
    url.searchParams.delete("__path");
    const query = url.searchParams.toString();
    req.url = "/" + originalPath + (query ? "?" + query : "");
  }
  return handler(req, res);
};
