"use strict";

import { USERNAME_PATTERN, PASSWORD_PATTERN, INVALID_PASSWORD_MESSAGE, INVALID_USERNAME_MESSAGE } from "./config.js";

document.addEventListener("DOMContentLoaded", () => {
    const username = document.getElementById("username");
    username.pattern = USERNAME_PATTERN.source;
    const password = document.getElementById("password");
    password.pattern = PASSWORD_PATTERN.source;
    const passwordConfirm = document.getElementById("password-confirm");
    passwordConfirm.pattern = PASSWORD_PATTERN.source;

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
            passwordErrorElement.textContent = INVALID_PASSWORD_MESSAGE;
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
            usernameError.textContent = INVALID_USERNAME_MESSAGE;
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