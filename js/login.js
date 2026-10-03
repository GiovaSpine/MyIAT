"use strict";

import { USERNAME_PATTERN, PASSWORD_PATTERN } from "./config.js";

document.addEventListener("DOMContentLoaded", () => {
    const username = document.getElementById("username");
    username.pattern = USERNAME_PATTERN.source;
    const password = document.getElementById("password");
    password.pattern = PASSWORD_PATTERN.source;
});