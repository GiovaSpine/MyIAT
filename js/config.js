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
export const CLASS_NAME_PATTERN = /^[\w\-]{1,10}$/;


export const COLORS = {
    highlight: "#ffff00",
    constructionPoint: "#969696",
    line: "#f08c00",
    textBorderColor: "#000000"
};

export const ANNOTATION_LIMITS = {
    boundingBoxes: 5,
    keypointDetections: 5,
    keypoints: 5,
    constructionPoints: 5,
    lines: 5
}