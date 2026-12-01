import { ValidateBy, ValidationOptions, buildMessage } from 'class-validator';

/** Max size of one base64 image (data URL) sent by the editor. */
export const MAX_IMAGE_DATA_URL_LENGTH: number = 30 * 1024 * 1024;
/** Max length of an existing image reference (URL / file name). */
export const MAX_IMAGE_URL_LENGTH: number = 2048;

// Any image subtype is accepted here: the poster services decide which formats they actually process
// (e.g. an svg logo coming from TMDB is ignored by the service instead of rejecting the whole edition).
const DATA_URL_IMAGE_REGEX = /^data:image\/[a-zA-Z0-9.+-]+(;[^,;]+=[^,;]+)*;base64,[A-Za-z0-9+/=]+$/;

/**
 * Image coming from the editor: either
 *  - a base64 data URL (new image) of type image/* limited to MAX_IMAGE_DATA_URL_LENGTH,
 *  - or a reference to an existing image (URL / file name) limited to MAX_IMAGE_URL_LENGTH.
 * null / undefined are accepted (no image / unchanged), use together with @IsOptional().
 */
export function IsImageSource(validationOptions?: ValidationOptions): PropertyDecorator {
    return ValidateBy(
        {
            name: 'isImageSource',
            validator: {
                validate: (value: unknown): boolean => {
                    if (value === null || value === undefined || value === '') return true;
                    if (typeof value !== 'string') return false;
                    if (value.startsWith('data:')) {
                        return value.length <= MAX_IMAGE_DATA_URL_LENGTH && DATA_URL_IMAGE_REGEX.test(value);
                    }
                    return value.length <= MAX_IMAGE_URL_LENGTH;
                },
                defaultMessage: buildMessage(
                    (eachPrefix) => `${eachPrefix}$property must be a base64 image or an image URL`,
                    validationOptions,
                ),
            },
        },
        validationOptions,
    );
}

/** Value that can be a finite number or a string of at most `maxLength` characters. */
export function IsStringOrNumber(maxLength: number = 255, validationOptions?: ValidationOptions): PropertyDecorator {
    return ValidateBy(
        {
            name: 'isStringOrNumber',
            constraints: [maxLength],
            validator: {
                validate: (value: unknown): boolean =>
                    (typeof value === 'number' && Number.isFinite(value)) ||
                    (typeof value === 'string' && value.length <= maxLength),
                defaultMessage: buildMessage(
                    (eachPrefix) => `${eachPrefix}$property must be a number or a string (max $constraint1 characters)`,
                    validationOptions,
                ),
            },
        },
        validationOptions,
    );
}

/**
 * Date sent by the client: ISO 8601 string (or anything `Date.parse` understands).
 * Empty string / null / undefined are tolerated (the services already fall back to a default date).
 */
export function IsDateLike(validationOptions?: ValidationOptions): PropertyDecorator {
    return ValidateBy(
        {
            name: 'isDateLike',
            validator: {
                validate: (value: unknown): boolean => {
                    if (value === null || value === undefined || value === '') return true;
                    if (value instanceof Date) return !isNaN(value.getTime());
                    return typeof value === 'string' && value.length <= 64 && !isNaN(Date.parse(value));
                },
                defaultMessage: buildMessage(
                    (eachPrefix) => `${eachPrefix}$property must be a valid date`,
                    validationOptions,
                ),
            },
        },
        validationOptions,
    );
}

/** 6-digit verification code, sent either as a number or as a string. */
export function IsVerificationCode(validationOptions?: ValidationOptions): PropertyDecorator {
    return ValidateBy(
        {
            name: 'isVerificationCode',
            validator: {
                validate: (value: unknown): boolean =>
                    (typeof value === 'number' || typeof value === 'string') && /^\d{6}$/.test(String(value)),
                defaultMessage: buildMessage(
                    (eachPrefix) => `${eachPrefix}$property must be a 6-digit code`,
                    validationOptions,
                ),
            },
        },
        validationOptions,
    );
}
