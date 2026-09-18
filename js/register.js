"use strict";

import * as config from "./config.js";

document.addEventListener("DOMContentLoaded", () => {
    // Add the regexp pattern specified in the config file
    const username = document.getElementById("username");
    username.pattern = config.USERNAME_PATTERN.source;
    const password = document.getElementById("password");
    password.pattern = config.PASSWORD_PATTERN.source;
    const passwordConfirm = document.getElementById("password-confirm");
    passwordConfirm.pattern = config.PASSWORD_PATTERN.source;

    // Error message elements
    const usernameError = document.getElementById("username-error");
    const passwordError = document.getElementById("password-error");
    const passwordConfirmError =  document.getElementById("password-confirm-error");

    const form = document.getElementById("register-form");

    function validateEqualPasswords() {
        if (!password.validity.valid || !passwordConfirm.validity.valid) {
            return;
        }

        if (password.value !== passwordConfirm.value) {
            password.classList.add("wrong");
            passwordConfirm.classList.add("wrong");
            passwordConfirmError.textContent = "Passwords do not match";
        } else {
            password.classList.remove("wrong");
            passwordConfirm.classList.remove("wrong");
            passwordConfirmError.textContent = "";
        }
    }

    function validatePassword(passwordElement, passwordErrorElement) {
        if (!passwordElement.validity.valid) {
            passwordElement.classList.add("wrong");
            passwordErrorElement.textContent = config.INVALID_PASSWORD_MESSAGE;
        } else {
            passwordElement.classList.remove("wrong");
            passwordErrorElement.textContent = "";
            validateEqualPasswords();
        }
    }

    password.addEventListener("change", () => {
        validatePassword(password, passwordError);
    });

    passwordConfirm.addEventListener("change", () => {
        validatePassword(passwordConfirm, passwordConfirmError);
    });

    username.addEventListener("change", () => {
        if (!username.validity.valid) {
            username.classList.add("wrong");
            usernameError.textContent = config.INVALID_USERNAME_MESSAGE;
        } else {
            username.classList.remove("wrong");
            usernameError.textContent = "";
        }
    });

    form.addEventListener("submit", (e) => {
        if (password.value !== passwordConfirm.value) {
            e.preventDefault();
        }
    });

});