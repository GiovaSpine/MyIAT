"use strict";

// Class limits
export const MAX_CLASSES = 20;
export const MIN_ID = 0;
export const MAX_ID = 19;


// Regular Expressions for validation
export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 20;
export const USERNAME_PATTERN = /^[\w\-]{3,20}$/;
export const INVALID_USERNAME_MESSAGE =
    `Username must be ${USERNAME_MIN_LENGTH}-${USERNAME_MAX_LENGTH} characters long,
    and contain only letters, numbers, underscores and dashes.`;

export const PASSWORD_MIN_LENGTH = 5;
export const PASSWORD_MAX_LENGTH = 64;
export const PASSWORD_PATTERN = /^.{5,64}$/;
export const INVALID_PASSWORD_MESSAGE =
    `Password must be ${PASSWORD_MIN_LENGTH}-${PASSWORD_MAX_LENGTH} characters long.`;

export const WORK_NAME_PATTERN = /^[\w\-]{1,30}$/;
export const CLASS_NAME_PATTERN = /^[\w\-]{1,20}$/;


export const COLORS = {
    highlight: "rgb(255, 255, 0)",
    construction_point: "rgb(100, 100, 100)",
    line: "rgb(240, 140, 0)",
    x_axis: "rgb(255, 0, 0)",
    y_axis: "rgb(0, 220, 0)",
    z_axis: "rgb(0, 0, 255)"
}
