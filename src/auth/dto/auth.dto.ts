import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { AuthModel } from './auth.interface';
import { RegisterUser } from 'src/user/dto/register-user.interface';
import { IsDateLike, IsVerificationCode } from 'src/common-validation/validators';

/*
 * Only types and sizes are validated here.
 * Business rules (email format, pseudo length, empty fields...) stay in AuthService,
 * which returns translated messages displayed by the front.
 */

export class LoginDto implements AuthModel {
    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    email: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(128)
    password: string;
}

export class RegisterUserDto implements RegisterUser {
    @IsOptional()
    @IsString()
    @MaxLength(50)
    pseudo: string;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    firstName: string;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    lastName: string;

    @IsOptional()
    @IsDateLike()
    dateBorn: Date;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    email: string;
}

export class VerifyCodeDto {
    @IsVerificationCode()
    verificationCode: number | string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    email: string;
}

export class EmailDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    email: string;
}
