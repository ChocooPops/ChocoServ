import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { UpdateUser } from './update-user.interface';
import { Role } from './role.enum';
import { IsDateLike } from 'src/common-validation/validators';

export class UpdateUserDto implements UpdateUser {
    @IsOptional()
    @IsString()
    @MaxLength(50)
    pseudo: string | undefined;

    @IsOptional()
    @IsDateLike()
    date: string | undefined;

    @IsOptional()
    @IsString()
    @MaxLength(128)
    currentPassWord: string | undefined;

    @IsOptional()
    @IsString()
    @MaxLength(128)
    newPassWord: string | undefined;

    @IsOptional()
    @IsString()
    @MaxLength(128)
    reNewPassWord: string | undefined;
}

export class UpdateRoleDto {
    @IsEnum(Role)
    role: Role;
}
