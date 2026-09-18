"use strict";

import * as config from "./config.js";

document.addEventListener("DOMContentLoaded", () => {
    // Add the regexp pattern specified in the config file
    const username = document.getElementById("username");
    username.pattern = config.USERNAME_PATTERN.source;
    const password = document.getElementById("password");
    password.pattern = config.PASSWORD_PATTERN.source;
});